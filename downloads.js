/* Netra sites - Downloads section. One file for every Netra site and the Eco site.
   Integrity rule: a download is offered only when the published release carries a SHA-256 and the
   APK link is on the Netra release host. Until that is confirmed the button stays paused; if the
   lookup fails it stays paused. Nothing is typed by hand, so a new release shows up by itself.
   The approved Hub release is pinned in netra-eco's data/download-integrity.json, never here. */
(function(){
"use strict";
var me=document.currentScript,repo=me&&me.getAttribute("data-repo"),name=me&&me.getAttribute("data-name")||"this app",mode=me&&me.getAttribute("data-mode")||"full";
if(!repo||!/^prayagi-store-and-services\/[A-Za-z0-9._-]+$/.test(repo))return;
var INTEGRITY="https://prayagi-store-and-services.github.io/netra-eco/data/download-integrity.json";
function mk(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function validSha(s){return /^[0-9a-f]{64}$/i.test(String(s||"").replace(/^sha256:/,""))}
function netraUrl(u){return /^https:\/\/github\.com\/prayagi-store-and-services\//.test(String(u||""))}
function pause(button,note,reason){if(button){button.removeAttribute("href");button.setAttribute("aria-disabled","true");button.textContent="Download paused"}if(note)note.textContent=reason}
/* Human Safety uses one approved release only. The tag, size and digest come from the shared pin. */
if(repo==="prayagi-store-and-services/netra-hub"){
 var hold=document.getElementById("netra-downloads");
 if(!hold){hold=mk("section");hold.id="netra-downloads";(document.querySelector("main")||document.body).appendChild(hold)}
 hold.textContent="";
 hold.appendChild(mk("h2","","Netra Human Safety"));
 var status=mk("p","sub","Checking the approved release. Older held builds are not offered.");hold.appendChild(status);
 fetch(INTEGRITY,{cache:"no-store"}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(d){
  var pin=d&&d.schema===1&&d.pins&&d.pins["netra-hub"];if(!pin)throw 0;
  return fetch("https://api.github.com/repos/"+repo+"/releases/tags/"+encodeURIComponent(pin.tag),{cache:"no-store"}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(x){
   if(x.tag_name!==pin.tag||x.draft||x.prerelease||!x.published_at||isNaN(Date.parse(x.published_at)))throw 0;
   var a=(x.assets||[]).filter(function(y){return y.name===pin.asset&&y.state==="uploaded"&&y.size===pin.size&&y.digest===pin.digest&&y.browser_download_url===pin.url})[0];
   if(!a)throw 0;
   status.textContent="Approved release "+pin.tag+". Updates through Netra Ecosystem only.";
   var link=mk("a","btn","Download "+pin.tag+" APK");link.href=a.browser_download_url;hold.appendChild(link);
   hold.appendChild(mk("p","sub","SHA-256: "+a.digest.slice(7)));
  });
 }).catch(function(){status.textContent="The approved release could not be verified right now, so no download is offered.";});
 return;
}
var main=null,fab=null,box=null,note=null;
if(mode==="full"){
 box=document.getElementById("netra-downloads");
 if(!box){box=mk("section");box.id="netra-downloads";var m=document.querySelector("main")||document.body;m.insertBefore(box,m.children[1]||null)}
 box.innerHTML="";
 box.appendChild(mk("h2","","Download "+name+" (APK)"));
 main=mk("a","btn","Checking the release...");main.setAttribute("aria-disabled","true");box.appendChild(main);
 note=mk("p","sub","Android only. Allow installs from your browser once if Android asks. Check the SHA-256 below if you want to verify the file.");box.appendChild(note);
}
if(mode==="full"||mode==="fab"){
 fab=mk("a","netra-fab");fab.setAttribute("aria-disabled","true");fab.setAttribute("aria-label","Download "+name+" APK");fab.title="Download "+name+" APK";fab.textContent="\u2B07 APK";
 fab.style.cssText="position:fixed;right:14px;bottom:76px;z-index:9999;background:#157347;color:#fff;font:700 14px system-ui,sans-serif;padding:12px 16px;border-radius:999px;text-decoration:none;box-shadow:0 4px 14px rgba(0,0,0,.35)";(document.querySelector("main")||document.body).appendChild(fab);
}
/* Offer the newest release's own named APK, read live. Without a published checksum the button stays paused. */
function offer(url,label){
 if(main){main.href=url;main.removeAttribute("aria-disabled");main.textContent=label}
 if(fab){fab.href=url;fab.removeAttribute("aria-disabled");fab.title=label}
}
fetch("https://api.github.com/repos/"+repo+"/releases/latest",{cache:"no-store"}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(x){
 var al=(x.assets||[]).filter(function(y){return /\.apk$/i.test(y.name)&&y.state!=="starter"});
 var a=al.filter(function(y){return y.name!=="app-release.apk"})[0]||al[0];
 if(!a||!validSha(a.digest)||!netraUrl(a.browser_download_url))throw 0;
 offer(a.browser_download_url,"Download "+x.tag_name+" APK");
}).catch(function(){
 pause(main,note,"Release not verified right now, so the download stays paused. Nothing is offered in its place.");
 if(fab){fab.removeAttribute("href");fab.setAttribute("aria-disabled","true");fab.title="Download paused"}
});
if(mode!=="full")return;
var list=mk("div","");list.id="netra-dl-list";list.textContent="Loading versions...";box.appendChild(list);
function fmt(d){try{return new Date(d).toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"})}catch(e){return "Unavailable"}}
function render(rel){
 list.innerHTML="";var shown=0;
 rel.filter(function(r){return !r.draft&&!r.prerelease}).slice(0,5).forEach(function(r,i){
  var al=(r.assets||[]).filter(function(a){return /\.apk$/i.test(a.name)});
  var a=al.filter(function(x){return x.name!=="app-release.apk"})[0]||al[0];if(!a)return;shown++;
  var row=mk("div","rv");row.style.minWidth="0";row.style.overflowWrap="anywhere";var t=mk("b","",r.tag_name+(i===0?" (latest)":""));row.appendChild(t);
  row.appendChild(mk("span","dv"," "+fmt(r.published_at)+" - "+(a.size/1048576).toFixed(1)+" MB"));
  if(validSha(a.digest)&&netraUrl(a.browser_download_url)){var l=mk("a","","  Download");l.href=a.browser_download_url;row.appendChild(l)}
  else{row.appendChild(mk("span","dv","  Download unavailable (no verified checksum)"))}
  var sha=String(a.digest||"").replace(/^sha256:/,"");row.appendChild(mk("div","dv","SHA-256: "+(validSha(sha)?sha:"Unavailable")));
  list.appendChild(row)});
 if(!shown)list.textContent="No release has been published yet.";
}
var key="netra-dl-"+repo,cached=null;
try{cached=JSON.parse(sessionStorage.getItem(key)||"null")}catch(e){}
if(cached&&Date.now()-cached.t<600000){render(cached.d)}else{
 fetch("https://api.github.com/repos/"+repo+"/releases?per_page=6").then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(d){try{sessionStorage.setItem(key,JSON.stringify({t:Date.now(),d:d}))}catch(e){}render(d)}).catch(function(){list.textContent="Version list Unavailable right now."});
}
})();
