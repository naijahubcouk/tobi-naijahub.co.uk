// 📅 Booking reminders — every morning, email clients whose appointment is tomorrow (scheduled; not callable from the web).
import * as netlifyBlobs from '@netlify/blobs';
import v2 from './studio-lib/v2.js';
import bk from './studio-lib/booking.js';

v2.useBlobs(netlifyBlobs);

export default async () => {
  const r = await bk.sendReminders();
  console.log('[booking] reminders', JSON.stringify(r));
  return new Response('ok');
};
export const config = { schedule: '7 10 * * *' };
