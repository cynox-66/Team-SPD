// Vercel entry for the hosted public GitHub scanner. Same-origin only. See src/server/hosted.ts.
import {
  allowedHostsFromEnv,
  createHostedHandler,
} from '../dist/src/server/hosted.js';

const env = process.env;
// Off unless explicitly switched on AND a durable shared gate is wired in. There is no env
// switch for a per-instance gate: until the Neon-backed gate is wired, the scanner stays off.
const githubEnabled = env.FAULTLINE_HOSTED_GITHUB === 'on';

const handler = createHostedHandler({
  githubEnabled,
  allowedHosts: allowedHostsFromEnv(env),
  gate: undefined, // TODO(PR11): durable Neon-backed gate (store.checkScanRate) before enabling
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
