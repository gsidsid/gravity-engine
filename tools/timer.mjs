// A small, disposable conformance oracle. No imports from the expected cases.
// It only models whole-microsecond, constant, integral draws and one loss.
import {isDeepStrictEqual} from 'node:util';
const requireThat=(b,field)=>{if(!b)throw new Error('invalid '+field)};
function decimal(v,name) {
  requireThat(typeof v==='string' && /^(0|[1-9][0-9]{0,18})$/.test(v) && BigInt(v)<2n**63n,name);
  return BigInt(v);
}
export function simulate(r) {
  requireThat(r && typeof r==='object' && !Array.isArray(r),'request');
  const keys=['id','epoch_us','initial_units','units_per_us','start_us','end_us','loss_us','loss_units','stop_us','cut_us'];
  requireThat(Object.keys(r).length===keys.length && keys.every(k=>Object.hasOwn(r,k)),'fields');
  requireThat(typeof r.id==='string' && r.id.length>0 && r.id.length<=128,'id');
  const epoch=decimal(r.epoch_us,'epoch_us');
  const a=decimal(r.start_us,'start_us'), b=decimal(r.end_us,'end_us'), stop=decimal(r.stop_us,'stop_us');
  const loss=r.loss_us===null?null:decimal(r.loss_us,'loss_us');
  const cut=r.cut_us===null?null:decimal(r.cut_us,'cut_us');
  requireThat(a>0n && a<b && b<=stop && epoch+stop<2n**63n,'interval');
  requireThat(cut===null || cut<=stop,'cut_us');
  requireThat(loss===null || (loss>0n && loss<=stop),'loss_us');
  for(const k of ['units_per_us','initial_units','loss_units'])
    requireThat(Number.isSafeInteger(r[k]) && r[k]>=0,k);
  const rate=r.units_per_us;
  requireThat(rate>0 && r.initial_units%rate===0 && r.loss_units%rate===0,'quantum');
  requireThat((loss===null)===(r.loss_units===0),'loss_units');
  const need=(b-a)*BigInt(rate);
  let s={t:'0',units:r.initial_units,mode:'idle',events:[]};
  const emit=(t,kind)=>s.events.push([String(t),kind]);
  function advance(target) {
    // Edges at the saved cut have already fired. All times are relative to epoch.
    const edges=new Set([a,b,target]); if(loss!==null)edges.add(loss);
    for(const t of [...edges].sort((x,y)=>x<y?-1:x>y?1:0)){
      const from=BigInt(s.t);
      if(t<=from || t>target) continue;
      if(s.mode==='running'){
        const empty=from+BigInt(s.units/rate);
        if(empty<=t && empty<b){
          s.units=0;s.mode='interrupted';emit(empty,'interrupt');
        }else{
          s.units-=Number((t-from)*BigInt(rate));
          if(t===b){s.mode='complete';emit(t,'finish')}
        }
      }
      if(t===loss){
        requireThat(s.units>=r.loss_units,'loss exceeds available units');
        s.units-=r.loss_units;emit(t,'loss');
        if(s.units===0 && s.mode==='running'){s.mode='interrupted';emit(t,'interrupt')}
      }
      if(t===a){
        if(BigInt(s.units)>=need){s.mode='running';emit(t,'start')}
        else{s.mode='skipped';emit(t,'skip')}
      }
      s.t=String(t);
    }
  }
  if(cut!==null){advance(cut);s=JSON.parse(JSON.stringify(s))}
  advance(stop);
  return {id:r.id,at_us:String(epoch+stop),events:s.events,remaining_units:s.units,mode:s.mode};
}
export function firstDifference(a,b){
 for(let i=0;i<Math.max(a.events.length,b.events.length);i++){
  const left=a.events[i]??null,right=b.events[i]??null;
  if(!isDeepStrictEqual(left,right))return {field:'events',index:i,left,right};
 }
 for(const field of ['remaining_units','mode','at_us'])
   if(a[field]!==b[field])return {field,left:a[field],right:b[field]};
 return null;
}
