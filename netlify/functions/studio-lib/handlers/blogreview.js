'use strict';
/*
 * 📤 /blog-review/<token> — a Business Club member checks the blog post Auntie Tobi wrote about them.
 * They either ✅ approve it, or ✏️ edit it themselves — either way it goes live on the website straight away
 * (seoblog.reviewAct). The link is private, works once, and expires after 14 days. Not shown to search engines.
 *   GET  /blog-review/<token>                     → the page
 *   POST /.netlify/functions/blog-review {token, act: 'approve'|'edit', edits: {title, summary, body}}
 */
const core = require('../core');
const seoblog = require('../seoblog');
const apppub = require('../apppub');

const CSP = "default-src 'none'; img-src 'self' data: https:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const HEAD = { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };

const CSS = `*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#F6F4EE;color:#0F1E36;line-height:1.6}
.top{background:#102A43;color:#fff;padding:14px 18px;display:flex;align-items:center;gap:10px}.top img{width:38px;height:38px;border-radius:50%}.top b{font-size:17px}
.wrap{max-width:760px;margin:0 auto;padding:18px 16px 120px}.note{background:#FFFBEB;border:2px solid #D4AF37;border-radius:16px;padding:16px 18px;margin-bottom:18px}.note h1{margin:0 0 6px;font-size:21px}.note p{margin:0}
.sheet{background:#fff;border-radius:18px;padding:22px;box-shadow:0 10px 30px -18px rgba(2,8,23,.35)}.sheet .cov{width:100%;max-height:340px;object-fit:cover;border-radius:12px;margin-bottom:14px}.sheet h2.t{font-size:26px;line-height:1.25;margin:0 0 8px}.sheet .sum{color:#475569;margin:0 0 14px;font-size:16px}
.sheet h3,.sheet h2{font-size:19px;margin:20px 0 6px}.bar{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid #E2E8F0;padding:12px 16px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap;box-shadow:0 -10px 24px -16px rgba(2,8,23,.3)}
button{font:inherit;font-weight:800;border:0;border-radius:12px;padding:13px 20px;cursor:pointer;font-size:15.5px}.ok{background:#059669;color:#fff}.ed{background:#fff;color:#102A43;border:2px solid #102A43}.ghost{background:#F1F5F9;color:#334155}button:disabled{opacity:.6;cursor:default}
label{display:block;font-weight:800;margin:14px 0 6px;font-size:14px}input,textarea{width:100%;font:inherit;font-size:15.5px;border:1.5px solid #CBD5E1;border-radius:10px;padding:11px 12px;background:#fff;color:#0F1E36}textarea{min-height:420px;line-height:1.55}
.pic{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.pic img{width:120px;height:90px;object-fit:cover;border-radius:10px;border:1px solid #E2E8F0}.up{display:inline-flex!important;align-items:center;margin:0!important;background:#ECFDF5;color:#047857;border:1.5px dashed #059669;border-radius:10px;padding:9px 14px;cursor:pointer;font-size:14.5px}.up input{display:none}
.gl{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:6px 0 10px}.gi{position:relative}.gi img{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:10px;border:1px solid #E2E8F0;display:block}.gi button{position:absolute;top:6px;right:6px;width:30px;height:30px;border-radius:50%;padding:0;background:rgba(2,8,23,.7);color:#fff;font-size:14px}.gi input{margin-top:6px;font-size:13px;padding:7px 8px}.gi small{display:block;font-size:13px;color:#64748B;margin-top:4px}
.hint{color:#64748B;font-size:13.5px;margin:4px 0 0}.err{background:#FEF2F2;color:#991B1B;border-radius:10px;padding:10px 12px;margin-top:10px;display:none}.done{text-align:center;padding:40px 18px}.done h1{font-size:26px}.done a{color:#059669;font-weight:800}
[hidden]{display:none!important}`;

function shell(title, main, script) {
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&display=swap" rel="stylesheet"><style>${CSS}</style></head>
<body><div class="top"><img src="/tobi-face-128.png" alt=""><b>Auntie Tobi</b></div>${main}${script || ''}</body></html>`;
}
function errorPage(msg) { return { statusCode: 200, headers: HEAD, body: shell('Auntie Tobi', `<div class="wrap"><div class="done"><h1>💚</h1><p>${esc(msg)}</p><p><a href="/directory">Go to Auntie Tobi →</a></p></div></div>`) }; }

function pageFor(token, p, b) {
  const img = p.imgId ? `/.netlify/functions/app-content?img=${encodeURIComponent(p.imgId)}` : '';
  const name = b ? b.name : 'your business';
  const main = `<div class="wrap">
<div class="note"><h1>Hi ${esc(name)} 💚</h1><p>Auntie Tobi has written this blog post about your business for <b>www.auntietobi.co.uk</b>. Please check it. You can <b>approve it as it is</b>, or <b>edit it yourself</b> and add your own photos — either way it goes live on our website straight away.</p></div>
<div id="view" class="sheet">${img ? `<img class="cov" src="${esc(img)}" alt="">` : ''}<h2 class="t">${esc(p.title)}</h2><p class="sum">${esc(p.summary)}</p>${p.html || apppub.toHtml(p.body)}<div id="gview"></div></div>
<div id="edit" class="sheet" hidden>
<label>Picture</label><div class="pic"><img id="pv" src="${esc(img)}" alt=""${img ? '' : ' hidden'}><label class="up">📷 ${img ? 'Change picture' : 'Add a picture'}<input type="file" id="pf" accept="image/*"></label><span class="hint" id="ps">A photo of your food, work or team — it goes at the top of the post.</span></div>
<label>More photos <span class="hint" style="font-weight:500">(up to 6 — your food, work, events or team)</span></label><div class="gl" id="gl"></div><label class="up" id="gup">➕ Add photos<input type="file" id="gf" accept="image/*" multiple></label><span class="hint" id="gs"></span>
<label for="t">Title</label><input id="t" maxlength="160" value="${esc(p.title)}">
<label for="s">Short summary</label><textarea id="s" style="min-height:0" rows="3" maxlength="400">${esc(p.summary)}</textarea><p class="hint">Shown on Google and on the article cards.</p>
<label for="b">The post</label><textarea id="b">${esc(p.body)}</textarea><p class="hint">Keep each heading on its own line. Lines starting with “• ” become bullet points. Please don’t add new web links.</p>
<div class="err" id="err"></div></div>
<div class="err" id="err2" style="max-width:760px;margin:10px auto"></div>
</div>
<div class="bar" id="bar1"><button class="ok" id="ap">✅ Approve & publish</button><button class="ed" id="eb">✏️ Edit it myself</button></div>
<div class="bar" id="bar2" hidden><button class="ok" id="sv">💾 Save my changes & publish</button><button class="ghost" id="cx">Cancel</button></div>`;
  const script = `<script>(function(){var T=${JSON.stringify(token)};function $(i){return document.getElementById(i)}
function go(act,edits,btn){btn.disabled=true;var o=btn.textContent;btn.textContent='Publishing…';
fetch('/.netlify/functions/blog-review',{method:'POST',headers:{'Content-Type':'application/json','X-Studio':'1'},body:JSON.stringify({token:T,act:act,edits:edits})}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error((j&&(j.message||j.error))||'Something went wrong — please try again.');return j})})
.then(function(j){document.body.innerHTML='<div class="top"><img src="/tobi-face-128.png" alt=""><b>Auntie Tobi</b></div><div class="wrap"><div class="done"><h1>🎉 Thank you!</h1><p>Your post is now live on Auntie Tobi.</p><p><a href="'+j.url+'">See it here →</a></p><p class="hint">Share the link with your customers 💚</p></div></div>'})
.catch(function(e){btn.disabled=false;btn.textContent=o;var x=$(act==='edit'?'err':'err2');x.textContent=e.message;x.style.display='block'})}
$('ap').onclick=function(){if(confirm('Publish this post on Auntie Tobi now?'))go('approve',null,this)};
$('eb').onclick=function(){$('view').hidden=true;$('edit').hidden=false;$('bar1').hidden=true;$('bar2').hidden=false;scrollTo(0,0)};
$('cx').onclick=function(){$('view').hidden=false;$('edit').hidden=true;$('bar1').hidden=false;$('bar2').hidden=true};
function shrink(f,cb){var r=new FileReader();r.onload=function(){var im=new Image();im.onload=function(){var m=1600,s=Math.min(1,m/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);cb(c.toDataURL('image/jpeg',.86))};im.onerror=function(){cb(null)};im.src=r.result};r.readAsDataURL(f)}
$('pf').onchange=function(){var f=this.files&&this.files[0];if(!f)return;var st=$('ps');st.textContent='Uploading…';shrink(f,function(d){if(!d){st.textContent='That file isn’t a picture — please try another.';return}
fetch('/.netlify/functions/blog-review',{method:'POST',headers:{'Content-Type':'application/json','X-Studio':'1'},body:JSON.stringify({token:T,act:'img',dataUrl:d})}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error((j&&(j.message||j.error))||'The picture couldn’t be uploaded.');return j})})
.then(function(){$('pv').src=d;$('pv').hidden=false;var c=document.querySelector('.cov');if(c)c.src=d;st.textContent='✅ Picture changed — press “Save my changes & publish” when you’re ready.'}).catch(function(e){st.textContent=e.message})})};
var G=${JSON.stringify((p.gallery || []).map(g => ({ imgId: g.imgId, cap: g.cap || '' })))};
function src(id){return '/.netlify/functions/app-content?img='+encodeURIComponent(id)}
function h(s){return String(s||'').replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function post(o){o.token=T;return fetch('/.netlify/functions/blog-review',{method:'POST',headers:{'Content-Type':'application/json','X-Studio':'1'},body:JSON.stringify(o)}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error((j&&(j.message||j.error))||'Something went wrong — please try again.');return j})})}
function drawG(){$('gl').innerHTML=G.map(function(g){return '<div class="gi"><img src="'+src(g.imgId)+'" alt=""><button type="button" data-del="'+g.imgId+'" title="Remove">✕</button><input data-cap="'+g.imgId+'" maxlength="120" placeholder="Caption (optional)" value="'+h(g.cap)+'"></div>'}).join('');
$('gup').hidden=G.length>=6;$('gview').innerHTML=G.length?'<h3>📷 Photos</h3><div class="gl">'+G.map(function(g){return '<div class="gi"><img src="'+src(g.imgId)+'" alt="">'+(g.cap?'<small>'+h(g.cap)+'</small>':'')+'</div>'}).join('')+'</div>':'';
[].forEach.call(document.querySelectorAll('[data-del]'),function(b){b.onclick=function(){if(!confirm('Remove this photo?'))return;post({act:'gal',op:'del',imgId:b.dataset.del}).then(function(j){G=j.gallery;drawG()}).catch(function(e){$('gs').textContent=e.message})}});
[].forEach.call(document.querySelectorAll('[data-cap]'),function(i){i.onchange=function(){post({act:'gal',op:'cap',imgId:i.dataset.cap,cap:i.value}).then(function(j){G=j.gallery;$('gs').textContent='✅ Caption saved';drawG()}).catch(function(e){$('gs').textContent=e.message})}})}
$('gf').onchange=function(){var fs=[].slice.call(this.files||[]).slice(0,6-G.length),st=$('gs'),n=0;this.value='';if(!fs.length)return;
(function next(){if(!fs.length){st.textContent='✅ '+n+' photo'+(n===1?'':'s')+' added';return}var f=fs.shift();st.textContent='Uploading photo '+(n+1)+'…';shrink(f,function(d){if(!d){st.textContent='One file wasn’t a picture — skipped.';next();return}post({act:'gal',op:'add',dataUrl:d}).then(function(j){G=j.gallery;n++;drawG();next()}).catch(function(e){st.textContent=e.message})})})()};
drawG();
$('sv').onclick=function(){go('edit',{title:$('t').value,summary:$('s').value,body:$('b').value},this)};})();</script>`;
  return shell(`Check your post — ${name}`, main, script);
}

exports.handler = core.handler(async (ctx) => {
  const ev = ctx.event;
  if (ev.httpMethod === 'POST') {
    const b = ctx.body || {};
    await core.rateLimit('blog-review', String(b.token || '').slice(0, 40), 30, 60 * 60 * 1000, 'Too many tries — please wait a little.');
    if (b.act === 'img') return seoblog.reviewImg(String(b.token || ''), String(b.dataUrl || ''));
    if (b.act === 'gal') return seoblog.reviewGallery(String(b.token || ''), String(b.op || ''), b);   // 📷 their extra photos   // 🖼️ their own picture
    return seoblog.reviewAct(String(b.token || ''), b.act === 'edit' ? 'edit' : 'approve', b.edits);
  }
  const token = ((String(ev.path || '').match(/\/blog-review\/([a-f0-9]+)/) || [])[1]) || String((ev.queryStringParameters || {}).t || '');
  try {
    const { p, b } = await seoblog.reviewLoad(token);
    if (p.status === 'live') return errorPage('This post is already live on Auntie Tobi — thank you! 💚');
    return { statusCode: 200, headers: HEAD, body: pageFor(token, p, b) };
  } catch (e) { return errorPage((e && e.message) || 'This link isn’t working — please ask Auntie Tobi to send it again.'); }
}, { allowGet: true, maxBody: 5 * 1024 * 1024 });
