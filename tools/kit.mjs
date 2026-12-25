// Disposable handoff utilities. One invocation is independent of all earlier ones.
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {isDeepStrictEqual} from 'node:util';
import {simulate,firstDifference} from './timer.mjs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const load=path=>JSON.parse(read(path));
const [op,...args]=process.argv.slice(2);
function task(id) {
 const p=load('work/packages.json').find(x=>x.id===id);
 if(!p)throw new Error('use a package ID from G01 through G26');
 const spec=read('Gravity-Engine-Spec-v1.0.md');
 const sections=Object.fromEntries(spec.split(/^### /m).slice(1).map(s=>[s.split(' ')[0],s.split(/^<a id=|^## /m)[0].trim()]));
 const refs=load('work/sections.json')[id];
 const parts=refs.map(k=>{if(!sections[k]) throw new Error('missing section '+k);return sections[k]});
 return {...p,guide:'Use the full specification for shared invariants, §3.7, §14.5 and acceptance. This extract does not mark prerequisites complete.',sections:parts};
}
function requests(t){
 return t.cases.flatMap(c=>[null,...t.cuts_to_check_us].map(cut=>({
   id:c.id+'@'+(cut??'direct'),epoch_us:t.epoch_us,initial_units:t.initial_units,units_per_us:t.units_per_us,start_us:t.start_offset_us,end_us:t.end_offset_us,loss_us:c.loss_offset_us,loss_units:c.loss_units,stop_us:'20801',cut_us:cut
 })));
}
function verify(){
 const t=load('architecture/time-cases.json'),inputs=requests(t);
 let got;
 if(args.length){
   if(args[0]!=='--'||args.length<2) throw new Error('verify [-- executable args...]');
   const out=spawnSync(args[1],args.slice(2),{shell:false,encoding:'utf8',input:JSON.stringify(inputs),timeout:10000,maxBuffer:1024*1024});
   if(out.error)throw out.error;
   if(out.status!==0)throw new Error('adapter failed '+out.status+' '+out.stderr.slice(0,512));
   got=JSON.parse(out.stdout);
 } else got=inputs.map(simulate);
 if(!Array.isArray(got)||got.length!==inputs.length)throw new Error('wrong count');
 for(const [i,input] of inputs.entries()){
   const c=t.cases.find(c=>input.id.startsWith(c.id+'@'));
   const expected={id:input.id,at_us:String(BigInt(t.epoch_us)+BigInt(input.stop_us)),events:c.events,remaining_units:c.remaining_units,mode:({finish:'complete',interrupt:'interrupted',skip:'skipped'})[c.events.filter(e=>e[1]!=='loss').at(-1)[1]]};
   if(!isDeepStrictEqual(got[i],expected)){
     process.exitCode=1;return {ok:false,error:'mismatch',input,expected,actual:got[i]};
   }
 }
 return {ok:true,backend:args.length?'external':'js-reference',runs:got.length,scenarios:t.cases.length,restores:got.length-t.cases.length};
}
function run(){
 if(args.length!==1)throw new Error('run <file or ->');
 const raw=readFileSync(args[0]==='-'?0:args[0],'utf8');
 if(raw.length>4*1024*1024)throw new Error('oversize input');
 const inputs=JSON.parse(raw);
 if(!Array.isArray(inputs)||inputs.length===0||inputs.length>4096)throw new Error('expected 1..4096 cases');
 const results=inputs.map(simulate);
 return {ok:true,backend:'js-reference',results,first_difference_from_baseline:results.slice(1).map(row=>({id:row.id,difference:firstDifference(results[0],row)}))};
}
try{
 let result;
 switch(op){
 case 'task':result=task(args[0]);break;
 case 'run':result=run();break;
 case 'verify':result=verify();break;
 case 'list':result=load('work/packages.json');break;
 default:throw new Error('use list | task Gxx | run <file or -> | verify [-- executable args...]');
 }
 console.log(JSON.stringify(result,null,2));
}catch(e){process.exitCode=2;console.log(JSON.stringify({ok:false,error:e.message}))}
