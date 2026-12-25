import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {simulate,firstDifference} from '../tools/timer.mjs';
const local=p=>fileURLToPath(new URL('../'+p,import.meta.url));
const read=p=>readFileSync(local(p),'utf8');
const [a,b]=JSON.parse(read('architecture/edits.json'));
const cli=(args,input)=>spawnSync(process.execPath,[local('tools/kit.mjs'),...args],{input,encoding:'utf8',timeout:15000});
test('all work items resolve to unique live sections and internal links resolve',()=>{
 const map=JSON.parse(read('work/sections.json'));
 const ids=JSON.parse(read('work/packages.json')).map(p=>p.id);
 assert.deepEqual(Object.keys(map),ids);
 const spec=read('Gravity-Engine-Spec-v1.0.md');
 const refs=spec.split(/^### /m).slice(1).map(s=>s.split(' ')[0]);
 for(const rr of Object.values(map))for(const r of rr)assert.equal(refs.filter(x=>x===r).length,1,r);
 for(const [,anchor] of spec.matchAll(/\]\(#([\w-]+)\)/g))assert.ok(spec.includes('<a id="'+anchor+'"></a>'),anchor);
 const task=cli(['task','G25']);assert.equal(task.status,0);
 assert.match(JSON.parse(task.stdout).sections.at(-1),/^14.5 Iteration/);
});
test('first differing event is explicit, no state carryover, epochs are exact',()=>{
 const one=simulate(a),two=simulate(b);
 assert.deepEqual(firstDifference(one,two),{field:'events',index:2,left:['20500','interrupt'],right:['20800','finish']});
 assert.equal(firstDifference(one,simulate(a)),null);
 assert.equal(two.at_us,'9007199254761794');assert.equal(two.remaining_units,1000);
});
test('invalid value, unknown field, bad cut, fractional quantum and overflow are refused',()=>{
 for(const patch of [{epoch_us:1},{typo:1},{units_per_us:-1},{cut_us:'99999'},{units_per_us:3},{loss_units:9000},{epoch_us:'9223372036854775807'}]){
  assert.throws(()=>simulate({...a,...patch}),/invalid/);
 }
 assert.equal(cli(['run','-'],'[]').status,2);
});
test('one changed loss at each boundary and an exact depletion at cutoff agree across cuts',()=>{
 for(const loss of ['19999','20000','20001','20400','20799','20800','20801']){
   const run={...a,loss_us:loss,loss_units:2000,cut_us:null};
   const expected=simulate(run);
   assert.equal(expected.mode,'complete');
   assert.equal(expected.remaining_units,0);
   for(const cut of ['0','19999','20000','20001','20400','20799','20800','20801'])
      assert.deepEqual(simulate({...run,cut_us:cut}),expected);
 }
});
test('tape comparison exposes extra events and changed balances, with identical batches isolated',()=>{
 const x=simulate(a),y=simulate({...a,loss_units:8000}),z=simulate(b);
 assert.deepEqual(y.events.at(-1),['20200','interrupt']);
 assert.equal(firstDifference({...x,events:x.events.slice(0,2)},x).left,null);
 assert.equal(firstDifference(z,simulate({...b,loss_units:4500})).field,'remaining_units');
 const p=cli(['run','-'],JSON.stringify([a,b,a]));
 assert.equal(p.status,0,p.stderr);assert.equal(JSON.parse(p.stdout).first_difference_from_baseline.at(-1).difference,null);
});
test('four traces pass direct and through each of seven serialized checkpoints',()=>{
 const p=cli(['verify']);assert.equal(p.status,0,p.stderr);
 assert.deepEqual(JSON.parse(p.stdout),{ok:true,backend:'js-reference',runs:32,scenarios:4,restores:28});
});
test('adapter sees inputs only and a wrong answer fails the comparison',()=>{
 const code="const rows=JSON.parse(require('fs').readFileSync(0,'utf8'));if(rows.some(x=>'events' in x||'remaining_units' in x))process.exit(9);console.log(JSON.stringify(rows))";
 const r=cli(['verify','--',process.execPath,'-e',code]);assert.equal(r.status,1,r.stderr);
 assert.equal(JSON.parse(r.stdout).error,'mismatch');
});
