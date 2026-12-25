// Launch with no args to verify the supplied JS adapter, or after -- to test
// any local adapter implementing the JSON conformance interface.
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {cases} from '../acceptance/cases.mjs';
const casesIn=cases();
const file=p=>fileURLToPath(new URL(p,import.meta.url));
const args=process.argv.slice(2);
if(args[0]==='--')args.shift();
const [exe,...cmd]=args.length?args:[process.execPath,file('../acceptance/adapter.mjs')];
const out=spawnSync(exe,cmd,{input:JSON.stringify(casesIn),encoding:'utf8',timeout:30000,maxBuffer:4194304,shell:false});
if(out.error)throw out.error;
assert.equal(out.status,0,out.stderr);
const got=JSON.parse(out.stdout);
const gold=JSON.parse(readFileSync(file('../acceptance/expected.json'),'utf8'));
assert.equal(got.length,casesIn.length);assert.equal(gold.length,casesIn.length);
function checkVec(a,b,tol,field,caseId){
 assert.ok(Array.isArray(a)&&a.length===3&&a.every(Number.isFinite),caseId+' vector '+field);
 const error=Math.hypot(...a.map((x,i)=>x-b[i]));
 assert.ok(error<=tol,caseId+' '+field+' mismatch '+error);
}
for(const [i,{id}] of casesIn.entries()){
 const a=got[i],b=gold[i];
 assert.equal(a.id,id);assert.equal(b.id,id);
 assert.equal(a.status,b.status,id);
 assert.deepEqual(a.events,b.events,id);
 assert.equal(a.propellant_mg,b.propellant_mg,id);
 if(b.status==='SCHEDULED'){
  checkVec(a.r_m,b.r_m,.1,'position_m',id);
  checkVec(a.v_m_s,b.v_m_s,.001,'velocity_m_s',id);
 }
 console.log('PASS',id);
}
console.log(got.length+' contract vectors passed');
