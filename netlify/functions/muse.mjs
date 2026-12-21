// 🤖 Muse bridge (Meta's AI assistant) — /api/muse/*  — logic in studio-lib/musebridge.js
// Bearer token + Idempotency-Key; only approved 📅 Scheduled posts. Videos are streamed piece by piece from Finished videos.
import * as netlifyBlobs from '@netlify/blobs';
import v2 from './studio-lib/v2.js';
import core from './studio-lib/core.js';
import bridge from './studio-lib/musebridge.js';

v2.useBlobs(netlifyBlobs);

const JSONH = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

export default async (req, context) => {
  const url = new URL(req.url);
  const headers = {}; req.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });
  try {
    const out = await bridge.handle({ method: req.method, path: url.pathname, headers, query: Object.fromEntries(url.searchParams),
      body: req.method === 'POST' ? await req.text() : '', ip: (context && context.ip) || headers['x-nf-client-connection-ip'] || '', base: core.siteBase() });
    if (out.media) {
      const m = out.media;
      if (m.kind === 'image') return new Response(Buffer.from(m.b64, 'base64'), { headers: { 'Content-Type': m.mime, 'Cache-Control': 'private, max-age=3600', 'X-Robots-Tag': 'noindex' } });
      let i = 0;
      const stream = new ReadableStream({ async pull(ctrl) {
        if (i >= m.parts) return ctrl.close();
        const rec = await m.part(i++); if (!rec) return ctrl.error(new Error('missing part'));
        ctrl.enqueue(new Uint8Array(Buffer.from(rec.b64, 'base64')));
      } });
      return new Response(stream, { headers: Object.assign({ 'Content-Type': m.mime, 'Cache-Control': 'private, max-age=3600', 'X-Robots-Tag': 'noindex', 'Content-Disposition': 'inline; filename="auntie-tobi.mp4"' }) });
    }
    if (out.status) return new Response(null, { status: out.status, headers: JSONH });
    return new Response(JSON.stringify(out.json), { status: 200, headers: JSONH });
  } catch (e) {
    const status = (e && e.status) || (e && e.statusCode) || 500;
    if (status >= 500) console.error('[muse]', e && e.message);
    return new Response(JSON.stringify({ error: { code: (e && e.code) || 'error', message: status >= 500 ? 'Something went wrong.' : e.message } }), { status, headers: JSONH });
  }
};

export const config = { path: ['/api/muse', '/api/muse/*'] };
