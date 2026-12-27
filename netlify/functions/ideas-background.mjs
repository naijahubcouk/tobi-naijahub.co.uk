// ⏰ Weekly ideas — the 6am run: writes today's ideas (one per switched-on series). Netlify runs "-background" functions
// for up to 15 minutes and answers the caller straight away (202). Only runs a job ideas.js started (it needs the job's secret).
import * as netlifyBlobs from '@netlify/blobs';
import v2 from './studio-lib/v2.js';
import ideas from './studio-lib/ideas.js';

v2.useBlobs(netlifyBlobs);

export default async (req) => {
  try { const b = await req.json(); await ideas.autoRun(b.t); } catch (e) { console.error('ideas 6am job', e && e.message); }
  return new Response('', { status: 202 });
};
