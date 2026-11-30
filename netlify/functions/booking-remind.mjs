// 📅 Booking reminders — every morning, email clients whose appointment is tomorrow; plus Bookings plan renewal reminders (14 and 3 days before) (scheduled; not callable from the web).
import * as netlifyBlobs from '@netlify/blobs';
import v2 from './studio-lib/v2.js';
import bk from './studio-lib/booking.js';
import bookplan from './studio-lib/bookplan.js';

v2.useBlobs(netlifyBlobs);

export default async () => {
  const r = await bk.sendReminders();
  const p = await bookplan.remind().catch(e => ({ error: e && e.message }));
  console.log('[booking] plan renewal reminders', JSON.stringify(p));
  console.log('[booking] reminders', JSON.stringify(r));
  return new Response('ok');
};
export const config = { schedule: '7 10 * * *' };
