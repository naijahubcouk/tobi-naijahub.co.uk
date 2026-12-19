// 💬 Article comments (website + app) — logic in studio-lib/artcomments.js
import * as netlifyBlobs from '@netlify/blobs';
import v2 from './studio-lib/v2.js';
import mod from './studio-lib/handlers/artcomments.js';

v2.useBlobs(netlifyBlobs);

export default v2.toV2(mod.handler);
