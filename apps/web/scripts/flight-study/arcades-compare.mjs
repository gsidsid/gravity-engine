// node scripts/flight-study/arcades-compare.mjs BASE TRIAL [pictures|zoomPictures] > comparison.json
// Overlay depth support on the unmodified registered output. Never infer a
// depth hit from a nearby colour change, a bounding box or a previous frame.
import { readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import sharp from 'sharp'
import { matchRoutes } from './route.mjs'
import { summarizeArcades } from './arcades.mjs'

const [base,trial,mode='pictures']=process.argv.slice(2)
const check=(ok,why)=>{if(!ok)throw Error(why)}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
check(base&&trial&&['pictures','zoomPictures'].includes(mode),'Expected BASE TRIAL [pictures|zoomPictures]')
function load(folder){
  const read=file=>JSON.parse(readFileSync(join(folder,file+'.json'),'utf8'))
  const log=read(mode), trace=read('arcades')
  check(log.site==='city'&&log.mode===mode&&log.syncPhase&&!log.timed,'Expected --syncPhase city photos')
  check(!trace.errors.length,trace.errors.join(', '))
  const frames=trace.frames.filter(f=>f.mode===mode)
  check(frames.length===log.frames.length&&log.shots.length===log.steps+1,'Need every route frame and PNG')
  const summary=summarizeArcades({...trace,frames})
  check(summary.exact>0,'No exact depth hits in '+folder)
  return {folder,log,frames,summary}
}
const a=load(base), b=load(trial)
const errors=matchRoutes(a.log,b.log)
check(!errors.length,errors.join(', '))
const [W,H]=a.log.launch.output
async function decode({log,frames,folder},i){
  const f=frames[i], row=log.frames[i],shot=log.shots[i]
  check(f.index===i&&shot.index===i&&f.phase===row.phase&&same(f.chart,row.chart)&&
    f.survey===row.survey&&same(f.output,row.output)&&same(f.render,row.render),'Unmatched depth frame '+i)
  check(shot.file===basename(shot.file)&&shot.file.endsWith('.png'),'Invalid PNG filename')
  const {data,info}=await sharp(join(folder,shot.file)).toColourspace('srgb').removeAlpha()
    .raw().toBuffer({resolveWithObject:true})
  check(info.width===W&&info.height===H&&info.channels===3&&
    !data.subarray(3).equals(data.subarray(0,-3)),'Invalid or uniform output '+i)
  const [w,h]=f.render, ids=new Uint8Array(w*h), wards=new Map()
  const counts=new Uint32Array(f.parts.length+1), forms=[0,0,0]
  check((f.depth||!f.parts.length)&&f.submitted>=f.parts.length,'Missing near pass '+i)
  for(const [j,p] of f.parts.entries()){
    check(p.id===j+1&&p.id<=255&&[0,1,2].includes(p.lod)&&p.matrix.length===16&&
      p.ward.length>=11&&!wards.has(p.i),'Invalid or duplicate ward at '+i)
    wards.set(p.i,p)
    forms[p.lod]++
  }
  if(f.nearLod)check(same(forms,f.nearLod)&&f.byLod.reduce((x,y)=>x+y,0)===f.submitted&&
    forms.every((n,k)=>n<=f.byLod[k]),'Inconsistent LOD counts at '+i)
  for(const [y,x,end,id] of f.runs){
    check(y>=0&&y<h&&x>=0&&x<end&&end<=w&&id>0&&id<=f.parts.length,'Invalid depth run at '+i)
    for(let k=y*w+x;k<y*w+end;k++){
      check(!ids[k],'Overlapping depth runs at '+i)
      ids[k]=id
      counts[id]++
    }
  }
  for(const p of f.parts)check(counts[p.id]===p.exact+p.adjacent,'Depth totals disagree at '+i)
  const hit=(x,y)=>f.parts[ids[Math.floor((y+.5)*h/H)*w+Math.floor((x+.5)*w/W)]-1]
  return {f,row,data,wards,hit}
}

const table=()=>({all:{},corridor:{}})
const result={mode,lowStreet:!!a.log.lowStreet,output:[W,H],base:a.summary,trial:b.summary,
  method:'RGB bytes from synchronized final images, no image scaling or masking. Hot means mean absolute channel change > 25.5. Corridor is [140,221) × [145,270) at 480×270. Depth lookup uses the internal pixel containing the output pixel centre. Each hit is within 2 float32 steps of live geometry depth. Occlusion, reconstruction, temporal history and effects prevent causal attribution.',
  classes:'Both requires the same submitted ward at depth on both sides. One requires only one depth hit and tracks the same ward in the other draw list. Different wards and unpaired submissions remain separate. A changed form refers to the submitted mesh, not the desired setting.',
  totals:table(),frames:[]}
function add(table,key,d){
  const r=table[key]??={pixels:0,changed:0,hot:0,absoluteRGB:0}
  r.pixels++
  if(d)r.changed++
  if(d>3*25.5)r.hot++
  r.absoluteRGB+=d
}
for(let i=0;i<=a.log.steps;i++){
  const [left,right]=await Promise.all([decode(a,i),decode(b,i)])
  const f=left.f,g=right.f
  check(same(f.chart,g.chart)&&same(f.survey,g.survey)&&same(left.row.projection,right.row.projection),
    'Survey or projection mismatch at '+i)
  const shifts=[], forms=new Map(), unmatched=[]
  for(const index of new Set([...left.wards.keys(),...right.wards.keys()])){
    const p=left.wards.get(index),q=right.wards.get(index)
    if(!p||!q){unmatched.push({index,base:p?.lod,trial:q?.lod});continue}
    check(same(p.ward,q.ward)&&same(p.matrix,q.matrix),'Different survey placement for ward '+index)
    forms.set(index,p.lod+'→'+q.lod)
    if(p.lod!==q.lod)shifts.push({index,from:p.lod,to:q.lod,desired:[p.desired,q.desired],
      distance:[p.distance,q.distance],depthPixels:[p.exact+p.adjacent,q.exact+q.adjacent]})
  }
  const frame={index:i,render:[f.render,g.render],phase:f.phase,shifts,unmatched,
    history:[left.row.historyAge,right.row.historyAge],grain:[left.row.count%61,right.row.count%61],
    issues:[left.row.issues,right.row.issues],...table()}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const p=left.hit(x,y),q=right.hit(x,y),ward=(p??q)?.i
    const key=!p&&!q?'neither':p&&q&&p.i!==q.i?'different wards':!forms.has(ward)?'unpaired':
      (p&&q?'both ':'one ')+forms.get(ward)
    const k=3*(y*W+x)
    let d=0
    for(let j=k;j<k+3;j++)d+=Math.abs(left.data[j]-right.data[j])
    const corridor=x*480/W>=140&&x*480/W<221&&y*270/H>=145
    for(const t of [frame,result.totals]){
      add(t.all,'total',d);add(t.all,key,d)
      if(corridor){add(t.corridor,'total',d);add(t.corridor,key,d)}
    }
  }
  result.frames.push(frame)
}
for(const entry of [result.totals,...result.frames]){
  for(const rows of [entry.all,entry.corridor])for(const row of Object.values(rows)){
    row.mae=row.absoluteRGB/(row.pixels*3*255)
    row.hotShare=rows.total.hot?row.hot/rows.total.hot:null
    row.deltaShare=rows.total.absoluteRGB?row.absoluteRGB/rows.total.absoluteRGB:null
  }
}
console.log(JSON.stringify(result,null,2))
