// 🎬 Nollywood movies — the morning YouTube check (new uploads + fresh numbers + AI tags), a minute or two.
// Netlify runs "-background" functions for up to 15 minutes. Only runs a job that nolly.js started (it needs the job's secret).
import * as netlifyBlobs from '@netlify/blobs';
import v2 from './studio-lib/v2.js';
import nolly from './studio-lib/nolly.js';

v2.useBlobs(netlifyBlobs);

export default async (req) => {
  try { const b = await req.json(); await nolly.jobRun(b.job, b.t); } catch (e) { console.error('nolly job', e && e.message); }
  return new Response('', { status: 202 });
};
