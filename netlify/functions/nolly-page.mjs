// 🎬 /ytnollywood-movies — what Nollywood movie to watch (website + app). Logic in studio-lib/handlers/nollypage.js.
import * as netlifyBlobs from '@netlify/blobs';
import v2 from './studio-lib/v2.js';
import mod from './studio-lib/handlers/nollypage.js';

v2.useBlobs(netlifyBlobs);

export default v2.toV2(mod.handler);
