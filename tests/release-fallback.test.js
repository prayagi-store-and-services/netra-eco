const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
assert(!html.includes('Not released yet'),'absence of release data must never imply unreleased');
const start=html.indexOf('  var rel=row('),end=html.indexOf('/*LIVE-END*/',start);
assert(start>0&&end>start);
const code=html.slice(start,end).trim();

function makeEl(){
 const e={children:[],attrs:{},textContent:'',hidden:false,firstChild:null,href:null,
  appendChild(c){e.children.push(c);return c},
  insertBefore(c){e.children.unshift(c);return c},
  setAttribute(k,v){e.attrs[k]=v},
  removeAttribute(k){delete e.attrs[k]},
  hasAttribute(k){return k in e.attrs}};
 return e;
}
async function test(response,extra){
 const fields=[];let task=null;
 const context={
  row(k,v){const dd={textContent:v,hidden:false,previousElementSibling:{hidden:false}};fields.push(dd);return dd},
  el(){return makeEl()},
  p:Object.assign({repo:'owner/repo',site:null,name:'test',id:'x'},extra&&extra.p),
  b:makeEl(),w:makeEl(),s:makeEl(),box:makeEl(),
  gh(){
   return {
    then(fn){
     const chain=Promise.resolve(response).then(fn);
     task=chain;
     return {catch(cb){task=chain.catch(cb);return {then(){return this},catch(){return this}}}};
    }
   };
  },
  when(v){return 'date:'+v},
  INT:(extra&&extra.INT)||{pins:{},served:{}},
  getJ(){return Promise.resolve(null)}
 };
 vm.runInNewContext('(function(){\n'+code+'\n})()',context);
 if(task) await task;
 const act=context.b.children.find(c=>c.children&&c.children.length&&typeof c.children[0].setAttribute==='function');
 const button=act?act.children[0]:null;
 const paused=!!button&&button.textContent==='Download paused'&&!button.href;
 return {fields,context,paused,button};
}

(async()=>{
 for(const response of [null,{},[]]){
  const r=await test(response);
  assert(r.fields.every(d=>d.hidden&&d.previousElementSibling.hidden),'release fields stay hidden without data');
  assert(r.fields.every(d=>d.textContent===''));
  assert(r.paused,'a failed lookup must pause the download, never fall back to an unverified APK');
 }
 const asset={name:'app-release.apk',size:1048576,digest:'sha256:'+'a'.repeat(64),browser_download_url:'https://github.com/prayagi-store-and-services/netra-eco-app/releases/download/v1.2.3/app-release.apk'};
 const ok=await test({tag_name:'v1.2.3',published_at:'2026-10-15',assets:[asset]});
 assert.equal(ok.fields[0].textContent,'v1.2.3');
 assert.equal(ok.fields[2].textContent,'1.0 MB');
 assert(!ok.paused,'a verified release with a checksum stays downloadable');

 const partial=await test({tag_name:'v1.2.3',assets:[]});
 assert(!partial.fields[0].hidden);
 assert(partial.fields[1].hidden&&partial.fields[2].hidden);
 assert(partial.paused,'a release without an APK asset stays paused');

 const noDigest=await test({tag_name:'v1.2.3',assets:[Object.assign({},asset,{digest:null})]});
 assert(noDigest.paused,'a release without a published SHA-256 stays paused');

 const foreign=await test({tag_name:'v1.2.3',assets:[Object.assign({},asset,{browser_download_url:'https://example.invalid/a.apk'})]});
 assert(foreign.paused,'an APK link outside the Netra release host stays paused');

 const blocked=await test({tag_name:'v1.2.3',assets:[asset]},{p:{repo:'',site:null,name:'test',id:'netra-charge',code:'charge',latestJson:'latest.json'},INT:{pins:{},served:{charge:{status:'blocked',reason:'mismatch'}}}});
 assert(blocked.paused,'a served file that fails its checksum is blocked before any record is read');


// Download integrity: a served file must match its published record, and the approved Hub
// release may only be pinned in one place (data/download-integrity.json).
const crypto=require('node:crypto');
const data=JSON.parse(fs.readFileSync('data/download-integrity.json','utf8'));
assert.equal(data.schema,1,'download-integrity.json must carry schema 1');
for(const [id,entry] of Object.entries(data.served||{})){
 const bytes=fs.readFileSync(entry.file);
 assert.equal(bytes.length,entry.size,'size mismatch for '+id);
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),entry.sha256,'sha256 mismatch for '+id);
 const record=JSON.parse(fs.readFileSync(entry.record,'utf8'));
 assert.equal(record.tag,entry.recordTag,'record tag drifted for '+id);
 assert.equal(record.sha256,entry.recordSha256,'record sha256 drifted for '+id);
 if(entry.sha256===entry.recordSha256){assert.notEqual(entry.status,'blocked','a matching file must not be blocked: '+id)}
 else{assert.equal(entry.status,'blocked','a served file that does not match its record must be blocked: '+id);assert(entry.reason&&entry.reason.length>30,'a blocked download needs a readable reason: '+id)}
}
assert(Object.keys(data.served||{}).length>=1,'at least one served APK must be tracked');
const appjs=fs.readFileSync('app/app.js','utf8');
assert(appjs.includes('download-integrity.json'),'app.js must read the integrity file');
assert(appjs.includes('pauseDownload'),'app.js must be able to pause a download');
assert(!/still downloads the latest APK/.test(appjs),'app.js must not keep the unverified latest fallback');
assert(!/releases\/latest\/download/.test(appjs),'app.js must not link releases/latest/download');
assert(!/releases\/latest\/download/.test(html),'index.html must not link releases/latest/download');
assert(!/v1\.5\.\d/.test(html),'index.html must not pin a Hub version of its own');
const pin=data.pins&&data.pins['netra-hub'];
assert(pin,'the approved Hub release pin is missing');
for(const key of ['tag','asset','size','digest','url']) assert(pin[key],'Hub pin is missing '+key);
assert(/^v\d+\.\d+\.\d+$/.test(pin.tag),'Hub pin tag must be a release tag');
assert(/^sha256:[0-9a-f]{64}$/.test(pin.digest),'Hub pin digest must be a sha256');
assert(pin.url.startsWith('https://github.com/prayagi-store-and-services/netra-hub/releases/download/'+pin.tag+'/'),'Hub pin URL must be the matching release asset');
for(const file of ['app/app.js','downloads.js']){
 const source=fs.readFileSync(file,'utf8');
 const hard=source.match(/tag_name!=="(v\d+\.\d+\.\d+)"/);
 assert(!hard,'a hardcoded Hub version is still pinned in '+file+': '+hard);
}
console.log('download integrity PASS:',Object.keys(data.served||{}).length,'served APK(s) hashed, blocked state honoured, one Hub pin');
 console.log('release fallback tests PASS: missing/failed/partial/valid data, no unverified download');
})().catch(e=>{console.error(e);process.exit(1)});
