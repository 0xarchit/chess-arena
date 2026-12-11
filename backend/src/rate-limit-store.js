// Refill credits in integer units so a fractional token is never lost between requests.
// Each command checks the ordered policies and charges the ones it passes.
export const consumeQuotas = `
local clock = redis.call('TIME')
local now = tonumber(clock[1]) * 1000 + math.floor(tonumber(clock[2]) / 1000)
for i, key in ipairs(KEYS) do
  local offset = (i - 1) * 3
  local capacity = tonumber(ARGV[offset + 1])
  local refill = tonumber(ARGV[offset + 2])
  local period = tonumber(ARGV[offset + 3])
  local saved = redis.call('GET', key)
  local balance, at
  if saved then
    balance, at = string.match(saved, '^(%d+):(%d+)$')
    balance, at = tonumber(balance), tonumber(at)
  end

  local ttl
  if refill > 0 then
    local full = capacity * period
    local updated = math.max(now, at or now)
    balance = math.min(full, (balance or full) + (updated - (at or now)) * refill)
    if balance < period then
      return {i, updated - now + math.ceil((period - balance) / refill)}
    end
    balance, at = balance - period, updated
    ttl = at - now + math.ceil((full - balance) / refill)
  else
    if not at or at <= now then balance, at = capacity, now + period end
    if balance < 1 then return {i, at - now} end
    balance, ttl = balance - 1, at - now
  end

  redis.call('SET', key, string.format('%.0f:%.0f', balance, at), 'PX', ttl)
end
return {0, 0}
`;

export function createLocalQuotaStore({ now = () => performance.now(), maxEntries = 10000 } = {}) {
  const entries = new Map();
  let sweepAt = 0;

  return function consume(checks) {
    const time = now();
    if (time >= sweepAt) {
      for (const [key, entry] of entries) {
        if (entry.expiresAt <= time) entries.delete(key);
      }
      sweepAt = time + 1000;
    }

    for (const [index, { key, capacity, refill, period }] of checks.entries()) {
      const previous = entries.get(key);
      const entry = previous?.expiresAt > time ? previous : undefined;
      if (!previous && entries.size >= maxEntries) return [index + 1, 1000];

      if (refill) {
        const full = capacity * period;
        const balance = entry ? Math.min(full, entry.balance + (time - entry.at) * refill) : full;
        if (balance < period) return [index + 1, Math.ceil((period - balance) / refill)];
        entries.set(key, {
          balance: balance - period, at: time,
          expiresAt: time + Math.ceil((full - balance + period) / refill),
        });
      } else {
        const balance = entry?.balance ?? capacity;
        const expiresAt = entry?.expiresAt ?? time + period;
        if (!balance) return [index + 1, Math.ceil(expiresAt - time)];
        entries.set(key, { balance: balance - 1, expiresAt });
      }
    }
    return [0, 0];
  };
}
