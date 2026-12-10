import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';

const prefix = process.env.B2_BACKUP_PREFIX ?? 'chess-arena/';
const budget = 8_000_000_000;
const copies = 7;

async function sha1(path) {
  const hash = createHash('sha1');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}

async function checked(url, options) {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(180_000), ...options });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`B2 returned HTTP ${response.status}.`);
  }
  return response;
}

async function main() {
  const [mode, path] = process.argv.slice(2);
  const { B2_KEY_ID: keyId, B2_APPLICATION_KEY: keySecret, B2_BUCKET_NAME: bucketName } = process.env;
  if (!path || !['upload', 'download'].includes(mode)) throw new Error('Use upload or download with an archive path.');
  if (!keyId || !keySecret || !bucketName) throw new Error('Configure the B2 bucket and application key.');
  const basic = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const auth = await (await checked('https://api.backblazeb2.com/b2api/v4/b2_authorize_account', {
    headers: { Authorization: `Basic ${basic}` },
  })).json();
  const { apiUrl, downloadUrl, allowed } = auth.apiInfo.storageApi;
  const bucket = allowed?.buckets?.[0];
  if (allowed?.buckets?.length !== 1 || bucket?.name !== bucketName || allowed.namePrefix !== prefix) {
    throw new Error('Use a single-bucket B2 application key scoped to the backup prefix.');
  }
  const bucketId = bucket.id;
  async function api(name, body) {
    return (await checked(`${apiUrl}/b2api/v3/${name}`, {
      method: 'POST', headers: { Authorization: auth.authorizationToken, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })).json();
  }
  const { buckets } = await api('b2_list_buckets', { accountId: auth.accountId, bucketId });
  if (buckets.length !== 1 || buckets[0].bucketType !== 'allPrivate') throw new Error('Use a private B2 bucket.');

  let cursor = {};
  const versions = [];
  do {
    const result = await api('b2_list_file_versions', { bucketId, prefix, maxFileCount: 1000, ...cursor });
    versions.push(...result.files.filter(file => file.fileName.startsWith(prefix)));
    cursor = result.nextFileName ? { startFileName: result.nextFileName, startFileId: result.nextFileId } : null;
  } while (cursor);
  const archives = versions.filter(file => file.action === 'upload' &&
    /^\d{8}T\d{6}Z-[a-f0-9]{8}\.gz\.age$/.test(file.fileName.slice(prefix.length)))
    .sort((a, b) => b.uploadTimestamp - a.uploadTimestamp);
  if (mode === 'download') {
    const latest = archives[0];
    if (!latest) throw new Error('No encrypted snapshots found.');
    const response = await checked(`${downloadUrl}/b2api/v3/b2_download_file_by_id`, {
      method: 'POST', headers: { Authorization: auth.authorizationToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileId: latest.fileId }),
    });
    await pipeline(response.body, createWriteStream(path, { flags: 'wx', mode: 0o600 }));
    if (await sha1(path) !== latest.contentSha1) throw new Error('Downloaded checksum differs from the saved copy.');
    return;
  }

  const { size } = await stat(path);
  if (size <= 0 || size > 1_000_000_000) throw new Error('Encrypted archive exceeds the expected Atlas M0 size.');
  const unknown = versions.filter(file => !archives.includes(file));
  const retained = new Set();
  let bytes = size + unknown.reduce((sum, file) => sum + (file.contentLength ?? 0), 0);
  for (const file of archives.slice(0, copies - 1)) {
    if (bytes + file.contentLength > budget) break;
    retained.add(file.fileId);
    bytes += file.contentLength;
  }
  if (bytes > budget || (archives.length && !retained.size)) throw new Error('Cannot keep a verified backup within the storage budget.');
  for (const file of archives) {
    if (!retained.has(file.fileId)) {
      await api('b2_delete_file_version', { fileName: file.fileName, fileId: file.fileId });
    }
  }
  const checksum = await sha1(path);
  const date = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const key = prefix + date + '-' + checksum.slice(0, 8) + '.gz.age';
  const { uploadUrl, authorizationToken } = await api('b2_get_upload_url', { bucketId });
  const uploaded = await (await checked(uploadUrl, {
    method: 'POST', duplex: 'half', body: createReadStream(path),
    headers: {
      Authorization: authorizationToken, 'X-Bz-File-Name': encodeURIComponent(key),
      'X-Bz-Content-Sha1': checksum, 'Content-Length': String(size), 'Content-Type': 'application/age',
    },
  })).json();
  if (uploaded.contentSha1 !== checksum || uploaded.contentLength !== size) throw new Error('Uploaded checksum or length differs.');
  console.log(`B2 verified the encrypted archive. Stored backup data totals ${bytes} bytes.`);
}

try {
  await main();
} catch (error) {
  console.error('Backup storage failed:', error instanceof TypeError ? error.name : error.message);
  process.exitCode = 1;
}
