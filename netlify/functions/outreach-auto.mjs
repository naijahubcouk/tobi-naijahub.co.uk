// 📨 Business email series: every morning, sends the follow-up emails that are due for businesses Auntie Tobi added to a series by hand.
import * as netlifyBlobs from '@netlify/blobs';
import v2 from './studio-lib/v2.js';
import outreach from './studio-lib/outreach.js';

v2.useBlobs(netlifyBlobs);

export default async () => {
  const out = await outreach.autoSend(22000);
  console.log('[outreach-auto]', JSON.stringify(out));
  return new Response('ok');
};
export const config = { schedule: '41 8 * * *' };
