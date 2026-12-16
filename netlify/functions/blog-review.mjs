// 📤 /blog-review/<token> — a Business Club member approves or edits the blog post about them (goes live straight away).
// Logic lives in studio-lib/handlers/blogreview.js and studio-lib/seoblog.js.
import * as netlifyBlobs from '@netlify/blobs';
import v2 from './studio-lib/v2.js';
import mod from './studio-lib/handlers/blogreview.js';

v2.useBlobs(netlifyBlobs);

export default v2.toV2(mod.handler);
