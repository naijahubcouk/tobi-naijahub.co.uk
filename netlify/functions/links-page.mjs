// 🔗 /links — one easy page for new visitors (the Instagram bio link). Logic in studio-lib/handlers/linkspage.js.
import * as netlifyBlobs from '@netlify/blobs';
import v2 from './studio-lib/v2.js';
import mod from './studio-lib/handlers/linkspage.js';

v2.useBlobs(netlifyBlobs);

export default v2.toV2(mod.handler);
