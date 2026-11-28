// Vercel entry for the hosted public GitHub scanner. Same-origin only. See src/server/hosted.ts.
import {
  allowedHostsFromEnv,
  createHostedHandler,
  createMemoryGate,
} from '../dist/src/server/hosted.js';

const env = process.env;
// Off unless explicitly switched on. A durable shared counter is required unless the
// operator also sets FAULTLINE_ALLOW_NONDURABLE=1 (best effort, per instance only).
const githubEnabled = env.FAULTLINE_HOSTED_GITHUB === 'on';
const allowNonDurableGate = env.FAULTLINE_ALLOW_NONDURABLE === '1';

const handler = createHostedHandler({
  githubEnabled,
  allowedHosts: allowedHostsFromEnv(env),
  gate: allowNonDurableGate ? createMemoryGate(3) : undefined,
  allowNonDurableGate,
  version: '0.1.0',
});

export default function entry(req, res) {
  return handler(req, res).catch(() => {
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify({ error: { code: 'INTERNAL', message: 'Unexpected server error.' } }));
    } else {
      res.end();
    }
  });
}
