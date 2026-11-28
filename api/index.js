// Vercel entry for the hosted public GitHub scanner. Same-origin only. See src/server/hosted.ts.
import {
  allowedHostsFromEnv,
  createHostedHandler,
} from '../dist/src/server/hosted.js';

const env = process.env;
// Off unless explicitly switched on, and even then only with a durable shared gate.
// There is no non-durable escape hatch in this entry point.
const githubEnabled = env.FAULTLINE_HOSTED_GITHUB === 'on';
let gate;
// TODO(neon): construct the durable Neon gate here when the store patch is integrated.

const handler = createHostedHandler({
  githubEnabled,
  allowedHosts: allowedHostsFromEnv(env),
  gate,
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
