import { createHash, createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { SimpleError, TimeoutError, TimeoutReadError } from '@redis/client';
import { ipKeyGenerator } from 'express-rate-limit';
import { ArenaError } from './http.js';
import { consumeQuotas, createLocalQuotaStore } from './rate-limit-store.js';
import { createValkeyConnection, traceValkey } from './valkey.js';

const minute = 60000;
const quotaScriptHash = createHash('sha1').update(consumeQuotas).digest('hex');
const policies = {
  ingress: { capacity: 150, refill: 400, period: minute, fallbackCapacity: 75 },
  guest: { capacity: 60, refill: 400, period: minute, fallbackCapacity: 30 },
  account: { capacity: 60, refill: 400, period: minute, fallbackCapacity: 30 },
  auth: { capacity: 100, refill: 0, period: 15 * minute },
  login: { capacity: 5, refill: 1, period: minute },
  recovery: { capacity: 8, refill: 0, period: 15 * minute },
  recipient: { capacity: 1, refill: 1, period: minute },
  review: { capacity: 2, refill: 6, period: minute },
  coach: { capacity: 3, refill: 10, period: minute },
};
export const rateLimitPolicies = Object.keys(policies);

function clientIp(req) {
  const ip = isIP(req.ip ?? '') ? req.ip : req.socket.remoteAddress;
  return ip ? ipKeyGenerator(ip) : 'unknown';
}

function retryAfter(res, milliseconds) {
  res.set('Retry-After', String(Math.max(1, Math.ceil(milliseconds / 1000))));
  res.set('Cache-Control', 'no-store');
}

async function consumeShared(client, checks) {
  const options = {
    keys: checks.map(({ key }) => key),
    arguments: checks.flatMap(({ capacity, refill, period }) => [capacity, refill, period].map(String)),
  };
  try {
    return await traceValkey('EVALSHA', () => client.evalSha(quotaScriptHash, options));
  } catch (error) {
    if (!(error instanceof SimpleError) || !error.message.startsWith('NOSCRIPT ')) throw error;
    return traceValkey('EVAL', () => client.eval(consumeQuotas, options));
  }
}

export function createRateLimits(config, telemetry) {
  const connection = createValkeyConnection(config.VALKEY_URL, { timeout: 150, connectTimeout: 450, queueLimit: 256 });
  const consumeLocal = createLocalQuotaStore();
  const digest = value => createHmac('sha256', config.JWT_SECRET).update(value).digest('hex');
  const prefix = `arena:limit:v1:${digest(config.RATE_LIMIT_NAMESPACE ?? config.origins[0]).slice(0, 24)}`;
  const guestCharged = new WeakSet();

  async function check(entries, sharedOnly = false) {
    const checks = entries.map(([policy, identity]) => ({
      policy, key: `${prefix}:${policy}:${digest(identity)}`, ...policies[policy],
    }));
    let decision;
    let fallback = false;
    if (connection.configured) {
      const client = await connection.waitForClient();
      if (client) {
        const started = performance.now();
        try {
          decision = await consumeShared(client, checks);
        } catch (error) {
          connection.reset();
          telemetry.count('rate_limit_valkey_errors');
          if (error instanceof TimeoutError || error instanceof TimeoutReadError) {
            telemetry.count('rate_limit_valkey_timeouts');
          }
        } finally {
          telemetry.observe('rate_limit_valkey_latency', performance.now() - started);
        }
      }
      if (!decision) {
        if (sharedOnly) return { unavailable: true };
        fallback = true;
        telemetry.count('rate_limit_fallback');
      }
    }
    if (!decision) {
      const localChecks = fallback ? checks.map(check => ({
        ...check, capacity: check.fallbackCapacity ?? check.capacity,
      })) : checks;
      decision = consumeLocal(localChecks);
    }
    const [denied, wait] = decision;
    if (denied) telemetry.count(`rate_limit_denied_${checks[denied - 1].policy}`);
    return { denied, wait, fallback };
  }

  async function enforce(res, ...entries) {
    const { denied, wait, fallback } = await check(entries);
    if (fallback) res.locals.rateLimitFallback = true;
    if (denied) {
      retryAfter(res, wait);
      throw new ArenaError(429, 'RATE_LIMITED', 'Too many requests. Try again shortly.');
    }
  }

  async function guest(req, res, next) {
    if (!guestCharged.has(req)) {
      await enforce(res, ['guest', clientIp(req)]);
      guestCharged.add(req);
    }
    next();
  }

  return {
    async ingress(req, res, next) {
      const ip = clientIp(req);
      if (req.headers.authorization === undefined) {
        await enforce(res, ['ingress', ip], ['guest', ip]);
        guestCharged.add(req);
      } else {
        await enforce(res, ['ingress', ip]);
      }
      next();
    },
    guest,
    byIp: (...names) => async (req, res, next) => {
      const ip = clientIp(req);
      const namesToCharge = guestCharged.has(req) ? names : ['guest', ...names];
      await enforce(res, ...namesToCharge.map(name => [name, ip]));
      guestCharged.add(req);
      next();
    },
    login: (req, res, email) => enforce(res, ['login', `${clientIp(req)}\0${email}`]),
    async recoveryEmail(res, email) {
      const result = await check([['recipient', email]], true);
      if (result.unavailable) {
        telemetry.count('rate_limit_recovery_unavailable');
        retryAfter(res, 5000);
        throw new ArenaError(503, 'RECOVERY_EMAIL_UNAVAILABLE', 'Recovery email is temporarily unavailable. Try again shortly or use a saved recovery code.');
      }
      return !result.denied;
    },
    enforce,
    close: connection.close,
  };
}
