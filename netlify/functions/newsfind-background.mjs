// 📰 Daily UK News — reads the news feeds, picks and writes the stories (a few minutes). Netlify runs "-background"
// functions for up to 15 minutes and answers the caller straight away (202). Only runs a job that newsfind.js started (it needs the job's secret).
import * as netlifyBlobs from '@netlify/blobs';
import v2 from './studio-lib/v2.js';
import newsfind from './studio-lib/newsfind.js';

v2.useBlobs(netlifyBlobs);

export default async (req) => {
  try { const b = await req.json(); await newsfind.jobRun(b.job, b.t); } catch (e) { console.error('newsfind job', e && e.message); }
  return new Response('', { status: 202 });
};
