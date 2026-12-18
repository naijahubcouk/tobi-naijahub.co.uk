// 🔎 Daily Event Finder — searches the web and reads each event's page (a few minutes). Netlify runs "-background"
// functions for up to 15 minutes and answers the caller straight away (202). Only runs a job that evfind.js started (it needs the job's secret).
import * as netlifyBlobs from '@netlify/blobs';
import v2 from './studio-lib/v2.js';
import evfind from './studio-lib/evfind.js';

v2.useBlobs(netlifyBlobs);

export default async (req) => {
  try { const b = await req.json(); await evfind.jobRun(b.job, b.t); } catch (e) { console.error('evfind job', e && e.message); }
  return new Response('', { status: 202 });
};
