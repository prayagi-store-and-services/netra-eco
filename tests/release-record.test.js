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
