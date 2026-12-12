import { createClient } from '@redis/client';
import { SpanKind, SpanStatusCode, trace } from '@opentelemetry/api';

const tracer = trace.getTracer('chess-arena.valkey');

export function traceValkey(name, run) {
  return tracer.startActiveSpan(name, {
    kind: SpanKind.CLIENT,
    attributes: { 'db.system.name': 'redis', 'db.operation.name': name },
  }, async span => {
    try {
      return await run();
    } catch (error) {
      span.setStatus({ code: SpanStatusCode.ERROR });
      throw error;
    } finally {
      span.end();
    }
  });
}

export function createValkeyConnection(url, { timeout = 75, connectTimeout = 1000, queueLimit = 32, onFailure } = {}) {
  const client = url ? createClient({
    url,
    disableOfflineQueue: true,
    commandsQueueMaxLength: queueLimit,
    commandOptions: { timeout, rejectInFlight: true },
    socket: { connectTimeout, reconnectStrategy: false },
  }) : undefined;
  let retryAt = 0;
  let connecting;
  let closed = false;

  function backoff() {
    retryAt = performance.now() + 5000;
  }
  client?.on('error', () => {
    backoff();
    if (!connecting && !closed) onFailure?.('socket_error');
  });

  function readyClient() {
    if (!client || closed || performance.now() < retryAt) return null;
    if (client.isReady) return client;
    if (!connecting && !client.isOpen) {
      let timedOut = false;
      const timeout = setTimeout(() => {
        timedOut = true;
        backoff();
        onFailure?.('connect_timeout');
        if (client.isOpen) client.destroy();
      }, connectTimeout);
      timeout.unref();
      connecting = client.connect().catch(() => {
        backoff();
        if (!timedOut && !closed) onFailure?.('connect_error');
      }).finally(() => {
        clearTimeout(timeout);
        connecting = undefined;
      });
    }
    return null;
  }

  return {
    configured: Boolean(client),
    get backingOff() { return performance.now() < retryAt; },
    readyClient,
    async waitForClient() {
      const ready = readyClient();
      if (ready || !connecting) return ready;
      await connecting;
      return readyClient();
    },
    backoff,
    reset() {
      backoff();
      if (client?.isOpen) client.destroy();
    },
    close() {
      closed = true;
      if (client?.isOpen) client.destroy();
    },
  };
}
