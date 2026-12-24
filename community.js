/* Official links only. No social SDK, tracking pixel, automatic follow or rating. */
(function(){
'use strict';
var REMOTE_ROOT='https://prayagi-store-and-services.github.io/netra-eco/';
function resolveRoot(){
 var loc=window.location||{hostname:'',pathname:'/'};
 if(loc.hostname==='prayagi-store-and-services.github.io'&&loc.pathname.indexOf('/netra-eco/')!==0)return REMOTE_ROOT;
 if(/\/app\/[a-z0-9]+\/?(?:index\.html)?$/i.test(loc.pathname))return '../../';
 return './';
}
var ROOT=resolveRoot();
var SOCIAL=[['YouTube','Subscribe','https://www.youtube.com/@NetraEcosystem','▶'],['Instagram','Follow','https://www.instagram.com/netraecosystem/','◎'],['Facebook','Follow','https://www.facebook.com/netraecosystem','f'],['X','Follow','https://x.com/netraecosystem','𝕏'],['Telegram','Join channel','https://t.me/Netraecosystem','➤']];
function el(t,text){var n=document.createElement(t);if(text)n.textContent=text;return n}
function link(text,url){var a=el('a',text);a.href=url;a.rel='noopener noreferrer';return a}
function day(now){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)}
function socialRow(where){
 var row=el('nav');row.className='netra-logo-row';row.setAttribute('aria-label','Official social profiles '+where);
 SOCIAL.forEach(function(x){var key=x[0].toLowerCase(),a=link('',x[2]),img=el('img');img.src=ROOT+'assets/social/'+key+'.svg';img.alt='';img.width=24;img.height=24;a.className='netra-logo-button';a.dataset.platform=key;a.setAttribute('aria-label',x[0]);img.setAttribute('aria-hidden','true');a.appendChild(img);row.appendChild(a)});return row;
}
function badges(data){
 document.querySelectorAll('.netra-logo-badge').forEach(function(n){n.remove()});
 document.querySelectorAll('.netra-logo-button').forEach(function(a){var key=a.dataset.platform;a.setAttribute('aria-label',SOCIAL.find(function(x){return x[0].toLowerCase()===key})[0])});
 if(!navigator.onLine||!data||data.schemaVersion!==1||data.timezone!=='Asia/Kolkata'||data.date!==day(new Date())||!Number.isFinite(Date.parse(data.generatedAt))||day(new Date(data.generatedAt))!==data.date||Date.parse(data.generatedAt)>Date.now()+300000)return;
 document.querySelectorAll('.netra-logo-button').forEach(function(a){var n=data.counts&&data.counts[a.dataset.platform];if(!Number.isInteger(n)||n<=0||n>9999)return;var badge=el('span',n>99?'99+':String(n));badge.className='netra-logo-badge';badge.setAttribute('aria-hidden','true');a.appendChild(badge);a.setAttribute('aria-label',a.getAttribute('aria-label')+': '+n+' posts today')});
}
var currentFeed=null;
async function refresh(){currentFeed=null;badges(null);if(!navigator.onLine)return;try{var r=await fetch(ROOT+'data/social-posts.json',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)return;var text=await r.text();if(text.length>32768)return;currentFeed=JSON.parse(text);badges(currentFeed)}catch(e){badges(null)}}
function mountSocial(){
 if(document.querySelector('.netra-logo-row'))return;
 var st=el('style');st.textContent='.netra-logo-row{position:static!important;display:flex!important;scroll-snap-type:none!important;justify-content:center!important;gap:18px!important;overflow-x:auto;overflow-y:hidden;flex-wrap:nowrap;padding:12px 16px!important;margin:0 auto!important;width:100%;max-width:1200px;box-sizing:border-box;scrollbar-width:thin}.netra-logo-button{position:relative;display:grid;place-items:center;flex:0 0 44px;width:44px;height:44px;border-radius:10px;padding:0!important;scroll-snap-align:none!important;background:#fff;border:1px solid var(--line,#d6dfe9);text-decoration:none;transition:transform 150ms ease,border-color 150ms ease}.netra-logo-button:hover{transform:translateY(-1px);border-color:var(--accent,#2bb5a0)}.netra-logo-button img{display:block;object-fit:contain}.netra-logo-button:focus-visible{outline:2px solid var(--accent2,#55a6e0);outline-offset:2px}.netra-logo-badge{position:absolute;right:-4px;top:-4px;min-width:18px;height:18px;padding:0 4px;display:grid;place-items:center;box-sizing:border-box;border:2px solid var(--card,#fff);border-radius:10px;background:#b3261e;color:#fff;font:700 10px system-ui,sans-serif}';document.head.appendChild(st);
 var footer=document.querySelector('footer');if(footer)footer.before(socialRow('footer'));else document.body.appendChild(socialRow('footer'));
 refresh();window.addEventListener('offline',function(){currentFeed=null;badges(null)});window.addEventListener('online',refresh);document.addEventListener('visibilitychange',function(){if(!document.hidden)refresh()});setInterval(function(){badges(currentFeed)},60000);
}
function mount(){
 if(document.getElementById('netra-community'))return;
 var host=document.querySelector('main');if(!host)return;
 var s=el('section');s.id='netra-community';s.setAttribute('aria-label','Netra community and support');
 var st=el('style');st.textContent='#netra-community{margin:24px 0;padding:22px;border:1px solid var(--line,#23344c);border-radius:18px;background:var(--card,#111b2a);color:var(--text,#edf2f7);overflow-wrap:anywhere}#netra-community h2{font-size:1.35rem;margin:0 0 8px}#netra-community h3{font-size:1.1rem;margin:18px 0 6px}#netra-community a{color:var(--accent,#2bb5a0);font-weight:500}#netra-community p{line-height:1.6;color:var(--mute,#9fb0c4);margin:6px 0 12px}#netra-community .netra-community-actions{display:flex;flex-wrap:wrap;gap:10px;margin:12px 0 6px}#netra-community .netra-community-actions a{display:inline-flex;align-items:center;min-height:42px;padding:8px 16px;border-radius:8px;border:1px solid var(--line-strong,#314868);text-decoration:none;color:var(--text,#edf2f7);background:var(--card2,#172438)}#netra-community .netra-community-actions a:hover{border-color:var(--accent,#2bb5a0)}#netra-community iframe{width:100%;min-height:760px;border:1px solid var(--line,#23344c);border-radius:12px;margin-top:12px;background:var(--bg,#0a111c)}';document.head.appendChild(st);
 s.appendChild(el('h2','Reviews and feedback'));
 s.appendChild(el('p','Nothing is followed, liked or posted automatically.'));
 var config=window.NETRA_SITE||{},app=document.getElementById('app'),code=app&&app.getAttribute('data-code');
 var ids={bspn:'battery-sentinel',kbc:'kbc',hub:'netra-hub',privacy:'prayagi-privacy',trikaal:'netra-trikaal',player:'netra-player',eco:'netra-eco',charge:'netra-charge',guardian:'netra-battery-guardian'};
 var id=config.appId||ids[code]||'netra-eco';
 var acts=el('div');acts.className='netra-community-actions';
 acts.appendChild(link('Rate this app, read reviews or send feedback',ROOT+'embed.html?app='+encodeURIComponent(id)));
 acts.appendChild(link('Open private contact form',ROOT+'contact.html?app='+encodeURIComponent(id)));
 s.appendChild(acts);
 s.appendChild(el('p','Honest ratings are welcome, positive or critical. No reward, forced follow or five-star request. Reviews are community submissions, not verified purchases.'));
 s.appendChild(el('h3','Contact us privately'));
 s.appendChild(el('p','For a complaint or feedback you do not want to publish, use the private contact form. Only what you enter is sent after you agree.'));
 host.appendChild(s);
}
function start(){mountSocial();mount()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
