// 🎯 Job Hunter — runs one job search (Reed + Adzuna + scoring against the CV), or writes one tailored CV + cover letter. Netlify "-background" functions run up to 15 minutes
// and answer straight away (202). Only runs a search that jobs.js started (it needs that search's secret).
import * as netlifyBlobs from '@netlify/blobs';
import v2 from './studio-lib/v2.js';
import jobs from './studio-lib/jobs.js';

v2.useBlobs(netlifyBlobs);

export default async (req) => {
  try { const b = await req.json(); if (b.k === 'tl') await jobs.runTailor(b.e, b.t); else await jobs.runJob(b.e, b.t); } catch (e) { console.error('jobs search', e && e.message); }
  return new Response('', { status: 202 });
};
