// 📅 Public booking pages — /.netlify/functions/booking (logic in studio-lib/handlers/booking-public.js)
import * as netlifyBlobs from '@netlify/blobs';
import v2 from './studio-lib/v2.js';
import mod from './studio-lib/handlers/booking-public.js';

v2.useBlobs(netlifyBlobs);

export default v2.toV2(mod.handler);
