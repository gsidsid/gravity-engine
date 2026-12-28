// node scripts/flight-study/terrain-viewer.mjs artifacts/terrain-01
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { initSync,ground_tile } from '../../src/pkg/gravity.js'
import { goTo } from '../../src/sandbox/simulation/body.ts'
import { gridTile, woodland } from '../../src/sandbox/land/tile.ts'
import { compare, screen, pct } from './terrain-screen.mjs'
import { handoff } from './terrain.mjs'

const dir=process.argv[2]
if(!dir)throw Error('Supply a completed study directory')
const {approved,studies,topology}=JSON.parse(readFileSync(join(dir,'terrain.json'),'utf8'))
if(approved!==false || !studies.length)throw Error('Invalid terrain study')
initSync({module:readFileSync(new URL('../../src/pkg/gravity_bg.wasm',import.meta.url))})
const equal=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error('Inputs differ from original terrain study')}
const images=[]
async function image(draw) {
  // One directional light on actual sampled normals, no texture or fog.
  const img=Buffer.alloc(draw.depth.length,17), n=draw.normale
  for(let i=0;i<draw.depth.length;i++)if(draw.depth[i]) {
    const j=i*3, x=n[j],y=n[j+1],z=n[j+2]
    const incident=(-.8*x+.48*y+.36*z)/Math.hypot(x,y,z)
    img[i]=Math.round(42+210*Math.max(0,incident))
  }
  const png=await sharp(img,{raw:{width:480,height:270,channels:1}}).greyscale().png({compressionLevel:2}).toBuffer()
  return png.toString('base64')
}
const mid=(rows,key)=>pct(rows.map(key).filter(Number.isFinite),.5)
const sum=(a,f)=>a.reduce((s,v)=>s+f(v),0)
const summaries=[]
for(const {world,patches} of studies) {
  goTo(world)
  const woods=woodland(world), raw=JSON.stringify(world)
  const tile=(level,x,z)=>{
    const key={level,x,z}
    return {...key,...gridTile(ground_tile(raw,level,x,z),key,woods)}
  }
  const views=patches.flatMap(p=>p.views)
  const visible=sum(views,v=>v.work.footprint)
  const summary={site:patches[0].site,patches:patches.length,views:views.length,
    coarseMax:Math.max(...views.map(v=>v.parent.edgeMax)),thinMax:Math.max(...views.map(v=>v.thin.edgeMax)),
    coarseOver1:views.filter(v=>v.parent.edgeMax>1).length,thinOver1:views.filter(v=>v.thin.edgeMax>1).length,
    coarseNormal:mid(views,v=>v.parent.normalP95Deg),thinNormal:mid(views,v=>v.thin.normalP95Deg),
    raw:sum(views,v=>v.work.fragments)/visible,depth:sum(views,v=>v.work.writes)/visible,
    swapped:sum(views,v=>v.work.reverseWrites)/visible,back:sum(views,v=>v.work.backVisible)/visible,
    warm:sum(patches,p=>p.handoff.warm),dry:sum(patches,p=>p.handoff.dry),both:sum(patches,p=>p.handoff.both),
    tiles:4*patches.length,siblingMismatches:sum(patches,p=>p.handoff.siblingMismatches)}
  summaries.push(summary)
  console.log(JSON.stringify(summary))
  for(const p of patches){
    const parent=tile(p.level,p.x,p.z)
    const children=[0,1,2,3].map(i=>tile(p.level-1,p.x*2+(i&1),p.z*2+(i>>1)))
    equal(handoff(parent,children),p.handoff)
    for(const v of p.views) {
      const parts=[...children].sort((a,b)=>v.camera.sign*(a.z-b.z))
      const fine=screen(parts,v.camera), coarse=screen([parent],v.camera), thin=screen(parts,v.camera,true)
      equal(fine.work,v.work)
      equal(compare(fine,coarse),v.parent)
      equal(compare(fine,thin),v.thin)
      const [reference,regular,fan]=await Promise.all([fine,coarse,thin].map(image))
      images.push({reference,regular,fan})
    }
  }
}
writeFileSync(join(dir,'terrain-summary.json'),JSON.stringify(summaries,null,2))
writeFileSync(join(dir,'index.html'),`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Flight · Terrain handoffs</title>
<style>
*{box-sizing:border-box}body{background:#0c1117;color:#ecf3f6;font:16px/1.5 system-ui;margin:0}
main{max-width:1340px;margin:auto;padding:28px 4vw 60px}
header,nav{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px}
header{font-size:14px;border-bottom:1px solid #283440;padding-bottom:14px}
h1{font-size:clamp(28px,4vw,46px);line-height:1.1;margin:20px 0 4px}h2{font-size:20px;margin:26px 0 0}
b,a{color:#86e1cb}strong{color:#f6c68f}p,figcaption,label{color:#b6c8d2}p{margin:8px 0 14px;max-width:930px}
nav{justify-content:start}button,select{font:inherit;color:inherit;background:#1b2631;border:1px solid #394856;border-radius:6px;padding:6px 10px;cursor:pointer}
label{font-size:14px}select{display:block;text-transform:capitalize}
.pair{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-top:16px}
figure{margin:0}img,canvas{display:block;width:100%;image-rendering:pixelated;border-radius:6px;margin-top:5px}
.scroll{overflow:auto;border-radius:10px;border:1px solid #283440;margin:12px 0}
table{width:100%;border-collapse:collapse;font-size:14px;white-space:nowrap;font-variant-numeric:tabular-nums}
td,th{padding:9px;text-align:right;border-bottom:1px solid #283440}td:first-child,th:first-child{text-align:left}
th{background:#1b2631;color:#b6c8d2;font-weight:550}
@media(max-width:800px){.pair{grid-template-columns:1fr}}
</style>
<main><header><b>GRAVITY ENGINE &nbsp; / &nbsp; FLIGHT</b><strong>Offline geometry screen · No automatic approvals</strong></header>
<h1>Where does the ridge move?</h1>
<p>Four finer terrain tiles share one lens and one footprint with their parent. The alternative keeps every edge knot but skips interior samples using the reflection grid. Compare actual geometry before the game blends levels.</p>
<nav id="controls"></nav>
<div class="pair">
<figure><figcaption>Reference · Four children</figcaption><img id="a" alt="Fine mesh"></figure>
<figure><figcaption id="caption"></figcaption><img id="b" alt="Selected comparison"></figure>
<figure><figcaption>Absolute change · 5×</figcaption><canvas width="480" height="270" id="delta"></canvas></figure>
</div>
<p>Diffuse light from raw vertex normals at one sample per 4 × 4 output pixels. Textures, fog, water, plants, neighbouring draws and contact surfaces are omitted. Diagnose edge motion at 1080 lines with the measurements below.</p>
<div id="measures" class="scroll"></div>
<p id="patch"></p>
<h2>What would change across the sampled views?</h2>
<div id="summary" class="scroll"></div>
<p>Edge counts show views with at least one common contour column drifting more than one pixel. The contour includes the far boundary of this patch. Each preset includes the origin and the largest relief among its eight neighbours at each scale. These stress views do not establish a distance cutoff.</p>
<h2>Where could work fall without changing geometry?</h2>
<div id="work" class="scroll"></div>
<p>Raw layers count two-sided fragments per covered sample. Depth passes estimate ideal opaque work in regular and reversed triangle order within each child. The last columns count packets eligible for existing material specializations including inherited covers. Eligibility does not mean a shader ran. Timings require GPU measurements.</p>
<a href="terrain.json">Per-camera data</a> · <a href="terrain-summary.json">Totals by preset</a>
</main><script>
const data=${JSON.stringify({studies,summaries,topology}).replaceAll('<','\\u003c')}
const imgs=${JSON.stringify(images)}
const el=id=>document.getElementById(id), num=(x,n=2)=>x==null?'—':x.toFixed(n), percent=x=>num(x*100,3)+'%'
const rows=data.studies.flatMap(s=>s.patches.flatMap(p=>p.views.map(v=>({p,v})) ))
function table(id,headers,body){
 const t=document.createElement('table'),h=t.createTHead().insertRow()
 for(const name of headers){const th=document.createElement('th');th.textContent=name;h.append(th)}
 const tbody=t.createTBody()
 for(const row of body){const r=tbody.insertRow();for(const val of row)r.insertCell().textContent=val}
 el(id).replaceChildren(t)
}
const axes={site:['Flight',r=>r.p.site],sample:['Patch',r=>r.p.sample],cell:['Fine cell (m)',r=>r.p.cell],path:['Camera',r=>r.v.path],fov:['FOV (rad)',r=>r.v.camera.fov]}
for(const [id,[name,get]] of Object.entries({...axes,form:['Compare',null]})){
 const label=document.createElement('label'),s=document.createElement('select')
 s.id=id;label.append(name,s);el('controls').append(label)
 if(get)for(const key of new Set(rows.map(get)))s.add(new Option(key,key))
 else for(const [key,text] of [['parent','Parent'],['thin','Thin interior']])s.add(new Option(text,key))
 s.onchange=show
}
table('summary',['Flight','Views','Parent >1 px','Worst px','Thin >1 px','Worst px','Sibling height gaps'],
 data.summaries.map(s=>[s.site,s.views,s.coarseOver1,num(s.coarseMax),s.thinOver1,num(s.thinMax),s.siblingMismatches]))
table('work',['Flight','Raw layers','Depth passes','Reversed','Back-facing nearest','Tiles','Warm','No desert','Both'],
 data.summaries.map(s=>[s.site,num(s.raw,3),num(s.depth,3),num(s.swapped,3),percent(s.back),s.tiles,s.warm,s.dry,s.both]))
let ticket=0
async function show(){
 const serial=++ticket
 const i=rows.findIndex(r=>Object.entries(axes).every(([k,[,get]])=>String(get(r))===el(k).value))
 const {p,v}=rows[i], t=el('form').value,pre=t==='parent', a=el('a'), b=el('b')
 el('caption').textContent=pre?'Parent · Twice the spacing':'Thin interior · Full rim'
 const lines=['parent','thin'].map(k=>{
   const q=v[k]
   return [k==='parent'?'Parent':'Thin interior',k==='parent'?data.topology.full:4*data.topology.thin,
     num(q.edgeP95),num(q.edgeMax),q.columns,q.unmatched,percent(q.mask),num(q.normalP95Deg),num(q.depthP95m)]
 })
 table('measures',['Form','Triangles','P95 edge px','Max px','Columns','Unpaired','Mask error','P95 normal °','P95 depth m'],lines)
 el('patch').textContent='Reference '+(4*data.topology.full)+' triangles · Tile '+p.level+'/'+p.x+'/'+p.z+' · '+num(v.cellPx)+' px per horizontal cell at centre. Before stitching, maximum child-to-parent height change is '+num(p.handoff.heightMaxM,3)+' m across the patch and '+num(p.handoff.rawBoundaryMaxM,3)+' m along child boundaries. Face slope changes by '+num(p.handoff.faceSlopeP95Deg)+'° at P95.'
 const ctx=el('delta').getContext('2d',{willReadFrequently:true})
 ctx.clearRect(0,0,480,270)
 a.src='data:image/png;base64,'+imgs[i].reference
 b.src='data:image/png;base64,'+(pre?imgs[i].regular:imgs[i].fan)
 try{await Promise.all([a.decode(),b.decode()])}catch(e){if(serial===ticket)throw e;return}
 if(serial!==ticket)return
 function read(img){ctx.drawImage(img,0,0);return ctx.getImageData(0,0,480,270)}
 const ref=read(a), other=read(b)
 for(let j=0;j<ref.data.length;j++)if(j%4!==3)ref.data[j]=5*Math.abs(ref.data[j]-other.data[j])
 ctx.putImageData(ref,0,0)
}
const worst=rows.reduce((a,b)=>a.v.parent.edgeMax>b.v.parent.edgeMax?a:b)
for(const [id,[,get]] of Object.entries(axes))el(id).value=get(worst)
show()
</script></html>`)
