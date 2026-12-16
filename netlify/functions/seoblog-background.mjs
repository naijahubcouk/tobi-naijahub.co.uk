// 📝 SEO Blog — writes one article (official-site checks + cover picture take a minute or two). Netlify runs "-background"
// functions for up to 15 minutes and answers the caller straight away (202). Only runs a job that seoblog.js started (it needs the job's secret).
import * as netlifyBlobs from '@netlify/blobs';
import v2 from './studio-lib/v2.js';
import seoblog from './studio-lib/seoblog.js';

v2.useBlobs(netlifyBlobs);

export default async (req) => {
  try { const b = await req.json(); await seoblog.jobRun(b.job, b.t); } catch (e) { console.error('seoblog job', e && e.message); }
  return new Response('', { status: 202 });
};
