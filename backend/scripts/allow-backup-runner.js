import { isIPv4 } from 'node:net';

async function checked(url, options) {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20_000), ...options });
  if (!response.ok) throw new Error(`Atlas backup access request returned HTTP ${response.status}.`);
  return response;
}

try {
  const { ATLAS_PROJECT_ID: project, ATLAS_CLIENT_ID: client, ATLAS_CLIENT_SECRET: secret } = process.env;
  if (!/^[a-f0-9]{24}$/i.test(project ?? '') || !client || !secret) throw new Error('Configure Atlas backup access.');
  const ip = (await (await checked('https://api.ipify.org')).text()).trim();
  if (!isIPv4(ip)) throw new Error('Could not determine the backup runner IPv4 address.');
  const authorization = Buffer.from(`${client}:${secret}`).toString('base64');
  const { access_token: token } = await (await checked('https://cloud.mongodb.com/api/oauth/token', {
    method: 'POST',
    headers: { Authorization: `Basic ${authorization}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  })).json();
  await checked(`https://cloud.mongodb.com/api/atlas/v2/groups/${project}/accessList`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`, Accept: 'application/vnd.atlas.2023-01-01+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify([{
      ipAddress: ip, deleteAfterDate: new Date(Date.now() + 2_400_000).toISOString(),
      comment: 'Chess Arena nightly backup',
    }]),
  });
  console.log('Requested Atlas access for this runner for 40 minutes.');
} catch (error) {
  console.error(error instanceof TypeError ? error.name : error.message);
  process.exitCode = 1;
}
