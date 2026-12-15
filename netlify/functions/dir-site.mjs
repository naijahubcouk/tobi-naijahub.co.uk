// 🏠 Auntie Tobi's own business directory website — /directory, /biz/<slug>, sitemap and old DirectoryEasy addresses.
// Logic lives in studio-lib/handlers/dirsite.js.
import * as netlifyBlobs from '@netlify/blobs';
import v2 from './studio-lib/v2.js';
import mod from './studio-lib/handlers/dirsite.js';

v2.useBlobs(netlifyBlobs);

export default v2.toV2(mod.handler);
