import { NodeSDK } from '@opentelemetry/sdk-node';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { ExpressInstrumentation } from '@opentelemetry/instrumentation-express';
import { MongoDBInstrumentation } from '@opentelemetry/instrumentation-mongodb';
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici';

let sdk;

if (process.env.ARENA_TRACING_ENABLED === 'true') {
  sdk = new NodeSDK({
    metricReaders: [],
    logRecordProcessors: [],
    instrumentations: [
      new HttpInstrumentation({
        applyCustomAttributesOnSpan(span, request) {
          if (!request.url) return;
          const [pathname] = request.url.split('?');
          const path = pathname.replace(/(\/challenges?\/)[^/]+/g, '$1:token');
          span.setAttributes({ 'http.target': path, 'http.url': path, 'url.path': path, 'url.query': '' });
        },
      }),
      new ExpressInstrumentation({ ignoreLayersType: ['middleware', 'router'] }),
      new MongoDBInstrumentation({ dbStatementSerializer: () => '' }),
      new UndiciInstrumentation({
        ignoreRequestHook: request => /\/v1\/(?:logs|metrics|traces)$/.test(request.path),
      }),
    ],
  });
  sdk.start();
}

export async function stopTracing() {
  await sdk?.shutdown();
}
