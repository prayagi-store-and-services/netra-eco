// Release records hosted on this site are validated before use (charge, guardian).
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app/app.js','utf8');
const m=src.match(/function validRecord\(x, code\) \{[\s\S]*?\n  \}/);
assert(m,'validRecord() missing from app/app.js');
const validRecord=vm.runInNewContext(m[0]+'\nvalidRecord;',{});
const guardian=JSON.parse(fs.readFileSync('guardian-release.json','utf8'));
assert(validRecord(guardian,'guardian'),'the live guardian record must validate');
const charge=JSON.parse(fs.readFileSync('downloads/netra-charge/latest.json','utf8'));
assert(validRecord(charge,'charge'),'the live charge record must validate');
for(const bad of [
 Object.assign({},guardian,{tag:'1.0.3'}),
 Object.assign({},guardian,{sha256:'abc'}),
 Object.assign({},guardian,{releaseUrl:'https://github.com/evil/Netra-Battery-Guardian/releases/tag/v1.0.3'}),
 Object.assign({},guardian,{download:'https://example.invalid/Guardian.apk'}),
 Object.assign({},guardian,{download:guardian.download.replace('.apk','.zip')}),
 Object.assign({},guardian,{size:5}),
 Object.assign({},guardian,{publishedAt:'not a date'}),
 Object.assign({},charge,{sha256:''}),
 null, {}, []
]) assert.equal(validRecord(bad, bad&&bad.releaseUrl?'guardian':'charge'),null,'a bad record must be refused: '+JSON.stringify(bad).slice(0,60));
console.log('release record validation PASS: charge and guardian records validated, tampered records refused');

// APK analysis data: manifest facts only, and the page must never call a file safe.
const analysis=JSON.parse(fs.readFileSync('data/apk-analysis.json','utf8'));
const meanings=JSON.parse(fs.readFileSync('data/permission-meanings.json','utf8'));
assert.equal(analysis.schema,1);
assert(analysis.apps&&Object.keys(analysis.apps).length>=8,'every released app needs an entry');
for(const [code,e] of Object.entries(analysis.apps)){
 assert(e.analysis,'missing analysis for '+code);
 const a=e.analysis;
 assert(/^[0-9a-f]{64}$/.test(a.sha256),'sha256 must be a real hash: '+code);
 assert.equal(a.manifestParsed,true);
 assert.equal(a.malwareScan,'not scanned','no entry may claim a malware scan: '+code);
 assert.equal(typeof a.debuggable,'boolean');
 assert(Array.isArray(a.permissions));
 assert(Number.isInteger(a.exportedComponents));
 for(const p of a.permissions) assert(/^[a-z0-9_.]+$/i.test(p),'permission name looks wrong: '+p);
 if(e.digestMatchesRelease) assert(e.releaseUrl,'a matching entry needs its release URL: '+code);
}
const page=fs.readFileSync('app/app.js','utf8');
assert(page.includes('apk-analysis.json'),'app.js must read the analysis data');
assert(page.includes('NOT SCANNED'),'the page must show NOT SCANNED where no scan exists');
assert(!/malware[- ]free|virus[- ]free/i.test(page),'the page must not call an APK malware-free');
assert(page.includes('UNKNOWN on this page'),'required/optional must stay UNKNOWN without evidence');
const names=Object.keys(meanings.permissions||{});
assert(names.length>=30,'plain-language entries are missing');
for(const n of names){const m=meanings.permissions[n];assert(m.title&&m.meaning&&m.protection&&m.category,'incomplete meaning for '+n);assert(m.meaning.length>20,'meaning too short for '+n);}
console.log('APK analysis PASS:',Object.keys(analysis.apps).length,'apps, manifest facts only, NOT SCANNED kept,',names.length,'plain-language permission entries');
