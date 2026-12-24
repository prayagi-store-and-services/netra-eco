const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const source=readFileSync(process.argv[2],'utf8');
function scenario(saved, action){
 const requests=[], nodes=[], store={netra_analytics_consent:saved};
 const createElement=tag=>({tag,style:{},children:[],setAttribute(){},appendChild(n){this.children.push(n);},addEventListener(k,fn){this[k]=fn;},remove(){}});
 const document={readyState:'complete',head:{appendChild(n){requests.push(n.src);}},body:{appendChild(n){nodes.push(n);}},createElement,getElementById(){return null;},querySelectorAll(){return []}};
 const window={};
 vm.runInNewContext(source,{window,document,localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v},Date,encodeURIComponent});
 function findText(n,t){if(!n)return null;if(n.textContent===t)return n;for(const c of (n.children||[])){const f=findText(c,t);if(f)return f;}return null;}
 if(action) findText(nodes[0],action).click();
 return {requests,nodes,window};
}
for(const [saved,action,count] of [[null,null,0],['no',null,0],[null,'No thanks',0],[null,'Accept',1],['yes',null,1]]){
 const r=scenario(saved,action);
 assert.equal(r.requests.length,count);
 assert(!r.requests.some(u=>/clarity/.test(u)));
 assert.equal(r.window.clarity,undefined);
 if(count)assert(r.requests[0].startsWith('https://www.googletagmanager.com/gtag/js?id=G-'));
 if(r.nodes.length)assert.equal(r.nodes[0].children[0].children[0].href,'https://prayagi-store-and-services.github.io/netra-eco/legal/data-safety.html');
}
console.log('PASS fresh/accept/decline/returning consent, absolute privacy URL, no Clarity on any page (including future forms)');

// counter.js must not send the GoatCounter pageview beacon without the saved consent.
{
 const counter=readFileSync('counter.js','utf8');
 function beacon(saved,dnt){
  const hits=[];
  function Image(){this.src='';hits.push(this);}
  const store={netra_analytics_consent:saved};
  const context={window:{},document:{title:'t'},location:{pathname:'/p',referrer:''},navigator:{doNotTrack:dnt||'0'},
   localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v},Image,encodeURIComponent,Math,Date,Promise,console};
  vm.runInNewContext(counter,context);
  return hits.filter(h=>/goatcounter/.test(h.src)).length;
 }
 assert.equal(beacon(null),0,'no beacon without a saved choice');
 assert.equal(beacon('no'),0,'no beacon after No thanks');
 assert.equal(beacon('yes'),1,'one beacon after Accept');
 assert.equal(beacon('yes','1'),0,'Do Not Track still wins over a saved yes');
}
console.log('PASS counter beacon follows the same consent, and never overrides Do Not Track');
