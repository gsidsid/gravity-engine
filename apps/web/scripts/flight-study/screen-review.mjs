// Node 24, apps/web. Pass downloaded report folders and a fresh offline output directory.
// node scripts/flight-study/screen-review.mjs PARENT OUT
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, lstatSync } from 'node:fs'
import { join, basename } from 'node:path'
import sharp from 'sharp'
import { compareRoutes, matchRoutes } from './route.mjs'
import { reviewDetail } from './visible-detail.mjs'

const [parent, out] = process.argv.slice(2)
if (!parent || !out) throw Error('Expected PARENT OUT')
const groups = new Map()
for (const dir of readdirSync(parent, {withFileTypes:true})) {
  const m = /^reports-([\w-]+)-([\w]+)-(base|trial|repeat)$/.exec(dir.name)
  if (!m || !dir.isDirectory()) continue
  const [, platform, site, side] = m, key = platform+'-'+site
  if (!groups.has(key)) groups.set(key, {platform,site})
  groups.get(key)[side] = dir.name
}
if (!groups.size) throw Error('No CI picture folders in '+parent)
mkdirSync(out)
mkdirSync(join(out,'media'))

const same = (a,b) => JSON.stringify(a) === JSON.stringify(b)
const label = (side,reason) => side+' · '+reason
const message = e => String(e.message ?? e).replaceAll(parent,'reports')
const model = {approved:false, pairs:[], errors:[],
  method:'Full output sRGB. No registration, masking, rescaling, temporal smoothing or repeat subtraction. Motion differences require adjacent indices. Display differences clip at 255. Numerical scores do not clip.'}

function collect(group, side, mode) {
  const folder = group[side], source = {folder, errors:[], images:[], issues:[]}
  const fail = reason => source.errors.push(label(side,reason))
  let log
  try {
    if (!folder) throw Error('Missing report directory')
    log = JSON.parse(readFileSync(join(parent,folder,mode+'.json'),'utf8'))
    if (log.timed || log.mode!==mode || log.site!==group.site) fail('Wrong capture site or mode')
    for (const e of log.errors ?? []) fail(String(e))
    if (!log.done || !Array.isArray(log.frames) || log.frames.length!==log.steps+1) fail('Incomplete replay')
    if (!Array.isArray(log.shots) || !log.shots.length) throw Error('Missing shots')
    source.gpu=log.gpu
    source.output=log.launch?.output
    source.issues=(log.frames??[]).filter(f=>f?.issues?.length).map(f=>({index:f.index,issues:f.issues}))
    const step=log.every||log.steps/4
    if (!Number.isInteger(step)||step<1||log.shots.length!==log.steps/step+1||
        log.shots.some((s,i)=>s?.index!==i*step)) fail('Unexpected readback sequence')
    const files=new Set()
    for (const [j,shot] of log.shots.entries()) {
      const index=shot?.index, file=shot?.file
      const image={index,file}
      source.images.push(image)
      try {
        if(!Number.isInteger(index)||index<0||index>log.steps)throw Error('Invalid index')
        if(!file||file!==basename(file)||!file.endsWith('.png')||files.has(file))throw Error('Missing, reused or invalid PNG filename')
        files.add(file)
        const path=join(parent,folder,file)
        if(!lstatSync(path).isFile())throw Error('Expected a regular file')
        const data=readFileSync(path)
        if(data.readBigUInt64BE(0)!==0x89504e470d0a1a0an)throw Error('Invalid PNG header')
        const asset='media/'+folder+'-'+mode+'-'+j+'.png'
        writeFileSync(join(out,asset), data)
        image.asset=asset
        image.size=[data.readUInt32BE(16),data.readUInt32BE(20)]
        if(!same(image.size,source.output))throw Error('Incorrect PNG dimensions')
      } catch(e) {fail('Frame '+index+' · '+message(e))}
    }
  } catch(e) {fail(message(e))}
  return {log,source}
}

// The metric uses the original sRGB bytes. Display gain is applied only
// in the viewer. Never smooth a temporal difference across a missing step.
async function deltaImages(pair, name) {
  let previous
  const [width,height]=pair.base.output
  const raw={width,height,channels:3}
  const rgba=asset=>sharp(join(out,asset)).toColourspace('srgb').ensureAlpha().raw().toBuffer()
  for(const f of pair.frames) {
    if(!f.left||!f.right||!Number.isFinite(f.mae)){previous=null;continue}
    try{
      const [a,b]=await Promise.all([rgba(f.left),rgba(f.right)])
      if(a.length!==width*height*4||b.length!==a.length)throw Error('Invalid output channels')
      const prior=previous?.index===f.index-1 ? previous : null
      const d=Buffer.allocUnsafe(width*height*3), t=prior?Buffer.allocUnsafe(d.length):null
      let sum=0,motion=0,changed=0,peak=0,nonOpaque=0,alphaMismatch=0
      for(let i=0,j=0;i<a.length;i++){
        if((i&3)===3){
          if(a[i]!==255||b[i]!==255)nonOpaque++
          if(a[i]!==b[i])alphaMismatch++
          continue
        }
        const signed=b[i]-a[i], v=Math.abs(signed)
        d[j]=v
        sum+=v
        peak=Math.max(peak,v)
        if((i&3)===2 && (d[j]||d[j-1]||d[j-2]))changed++
        if(t){
          const gap=Math.abs(signed-(prior.b[i]-prior.a[i]))
          motion+=gap
          t[j]=Math.min(255,gap)
        }
        j++
      }
      if(Math.abs(f.mae-sum/(255*d.length))>1e-12 ||
         (t && Math.abs(f.temporal-motion/(255*d.length))>1e-12))throw Error('Inconsistent image measurements')
      const save=async (buf,key)=>{
        const asset='media/'+name+'-'+f.index+'-'+key+'.png'
        await sharp(buf,{raw}).png({compressionLevel:2}).toFile(join(out,asset))
        f[key]=asset
      }
      f.changed=changed
      f.peak=peak
      f.nonOpaque=nonOpaque
      f.alphaMismatch=alphaMismatch
      await save(d,'delta')
      if(t)await save(t,'motion')
      previous={index:f.index,a,b}
    }catch(e){pair.errors.push('Difference image '+f.index+' · '+message(e));previous=null}
  }
}

function camera(f) {
  if(!f)return null
  const {level,range,fov,eye,phase,render,sun,issues}=f
  return {level,range,fov,eye,phase,render,sun,issues,lensReady:f.tiles?.lensReady,metres:f.tiles?.metres}
}

async function review(group,mode,kind,a,b) {
  const {site,platform}=group, id=[platform,site,mode,kind].join('-')
  const pair={id,site,platform,mode,kind,base:a.source,other:b.source,
    errors:[...a.source.errors,...b.source.errors],frames:[],summary:null}
  const left=a.log, right=b.log
  let measured=[]
  try {
    if(!left||!right)throw Error('No complete report pair')
    const alignment=matchRoutes(left,right)
    pair.errors.push(...alignment)
    if(!alignment.length && !pair.errors.length) {
      const result=await compareRoutes(left,right,{readShot:(shot,log)=>{
        const {source}=log===left?a:b
        const image=source.images.find(s=>s.index===shot.index)
        return image?.asset&&join(out,image.asset)
      }})
      pair.errors.push(...result.errors)
      measured=result.frames
      pair.summary=result.summary
    }
  }catch(e){pair.errors.push(message(e))}
  const scores=new Map(measured.map(f=>[f.index,f]))
  const indices=new Set([...a.source.images,...b.source.images].map(s=>s.index).filter(Number.isInteger))
  for(const index of [...indices].sort((a,b)=>a-b)) {
    const f=left?.frames?.[index],g=right?.frames?.[index]
    pair.frames.push({index,...scores.get(index),
      left:a.source.images.find(s=>s.index===index)?.asset,right:b.source.images.find(s=>s.index===index)?.asset,
      camera:[camera(f),camera(g)],projectionMismatch:!same(f?.projection,g?.projection),sunMismatch:!same(f?.sun,g?.sun)})
  }
  if(measured.length)await deltaImages(pair,id)
  if(!pair.summary&&!pair.errors.length)pair.errors.push('No measured pairs')
  pair.complete=!pair.errors.length&&pair.summary?.n===pair.frames.length
  if(!pair.complete)model.errors.push({id,errors:pair.errors})
  console.log(id,pair.frames.length,'pairs',pair.complete?'measured':pair.errors)
  model.pairs.push(pair)
}

for (const key of [...groups.keys()].sort()) {
  const group=groups.get(key)
  const modes=['pictures','zoomPictures']
  const available=modes.filter(mode=>['base','trial','repeat'].some(k=>group[k]&&existsSync(join(parent,group[k],mode+'.json'))))
  for (const mode of available.length?available:modes) {
    const a=collect(group,'base',mode)
    const trial=collect(group,'trial',mode)
    await review(group,mode,'trial',a,trial)
    const pair=model.pairs.at(-1)
    const repeat=group.repeat?collect(group,'repeat',mode):null
    if(repeat)await review(group,mode,'repeat',a,repeat)
    const complete=pair.complete&&repeat&&model.pairs.at(-1).complete
    const sides=[a,repeat,trial]
    pair.detail=complete?await reviewDetail(a.log,repeat.log,trial.log,(shot,side)=>{
      const source=sides[side].source.images[shot.index]
      return sharp(join(out,source.asset)).toColourspace('srgb').removeAlpha().raw().toBuffer()
    }):{complete:false,errors:['Missing or invalid comparison or repeat'],frames:[]}
    console.log(pair.id,'local review',pair.detail.peak??pair.detail.errors)
  }
}
writeFileSync(join(out,'summary.json'),JSON.stringify(model,null,2))
writeFileSync(join(out,'index.html'),page())
if(model.errors.length)process.exitCode=2

function page(){
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Flight study · Screen comparison</title>
<style>
*{box-sizing:border-box}
:root{color-scheme:dark;--bg:#101517;--card:#182123;--edge:#344345;--muted:#abc0c1;--ink:#eef6f3;--mint:#9cf4cf;--sand:#ffd598}
body{margin:0;background:var(--bg);font:15px/1.46 system-ui,sans-serif;color:var(--ink);font-variant-numeric:tabular-nums}
main{width:min(96%,1640px);margin:0 auto;padding:25px 0 46px}
h1{font-size:clamp(25px,3vw,36px);margin:0;letter-spacing:-1.3px;font-weight:560}
header,.row,nav,.bar,figcaption{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
header,figcaption,.bar{justify-content:space-between}
header{margin:7px 0 13px}
.eyebrow,.small,small,label{font-size:12px;color:var(--muted)}
.eyebrow{text-transform:uppercase;font-weight:680;letter-spacing:2px;color:var(--mint)}
a{color:var(--mint);text-underline-offset:4px}
button,select,.badge{font:inherit;font-size:14px;color:inherit;border:1px solid var(--edge);background:var(--card);padding:8px 12px;border-radius:7px;cursor:pointer}
button:hover,select:hover,.mode[aria-pressed=true]{border-color:var(--mint);color:var(--mint)}
button:disabled{opacity:.44;cursor:default}
button:focus-visible,select:focus-visible{outline:2px solid var(--mint)}
label{display:grid;gap:3px}
select{color:var(--ink);min-height:36px}
strong{font-weight:620}
.badge{color:var(--mint);cursor:default;font-size:12px}
.warn{color:var(--sand)}
#status{line-height:1.6;margin-bottom:10px}
#status:empty,#messages:empty,[hidden]{display:none!important}
nav{border-top:1px solid var(--edge);padding:16px 0 12px;gap:7px}
input{flex:1;min-width:110px;accent-color:var(--mint);cursor:pointer}
#position{min-width:118px;text-align:right}
#play{background:var(--mint);color:#10271e;min-width:78px;font-weight:640}
.bar{padding:0 0 12px}
.bar .row{gap:6px}
#board,#crops,.metrics{display:grid;gap:10px}
#board{grid-template-columns:repeat(2,minmax(0,1fr))}
#board.single{grid-template-columns:minmax(0,1fr)}
#board.single figure{max-width:100%;width:100%;margin:auto}
figure,.metric{margin:0;min-width:0;background:var(--card);border:1px solid var(--edge);border-radius:10px;overflow:hidden}
figcaption{padding:8px 12px;font-size:13px;font-weight:570}
figcaption a{font-size:12px}
.screen{position:relative;overflow:auto;background:#080d0e;max-height:68vh;overscroll-behavior:contain;scrollbar-color:#536568 #0e1415}
.screen img{display:block;max-width:none;cursor:crosshair;margin:auto}
.screen.fit img{width:100%;max-height:65vh;object-fit:contain;height:auto}
.screen:not(.fit) img{image-rendering:pixelated}
.empty{display:grid;place-items:center;min-height:155px;padding:15px;color:var(--muted)}
.metrics{grid-template-columns:repeat(5,minmax(0,1fr));margin:12px 0}
.metric{padding:10px 13px}
.metric b{display:block;font-weight:540;font-size:clamp(19px,2vw,26px);line-height:1.4}
.metric small{display:block}
#messages{font-size:14px;white-space:pre-wrap;overflow-wrap:anywhere;padding:9px 12px;background:#2e281f;border-radius:6px;margin:8px 0}
#crops{grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:16px}
canvas{display:block;width:100%;image-rendering:pixelated;background:#090d0e}
#inspection{padding:7px 0 11px}
details{border-top:1px solid var(--edge);padding:13px 0;color:var(--muted)}
summary{cursor:pointer;color:var(--ink)}
p{margin:8px 0;max-width:98ch}
#qa{white-space:pre-wrap;overflow-wrap:anywhere;margin:12px 0 0}
kbd{border-radius:4px;background:var(--card);padding:2px 5px}
@media(max-width:800px){main{width:94%}.metrics{grid-template-columns:repeat(2,1fr)}#board{grid-template-columns:1fr}#crops{grid-template-columns:repeat(2,1fr)}nav input{order:5;flex-basis:100%}#position{margin-left:auto}.row{gap:6px}button,select{padding:7px 9px}}
</style>
<main>
<div class="bar"><div class="eyebrow">Gravity · Flight study</div><a href="summary.json">Measurements ↗</a></div>
<header><h1>Screen comparison</h1><div class="row">
<label>Capture<select id="site"></select></label><label>Camera<select id="path"></select></label>
<label>Compare baseline with<select id="kind"></select></label></div></header>
<div id="status" class="small"></div>
<div id="messages" class="warn" role="status"></div>
<nav>
<button id="prev" aria-label="Previous picture">←</button><button id="play">Play</button><button id="next" aria-label="Next picture">→</button>
<input id="slider" aria-label="Picture" type="range" min="0" step="1" value="0"><strong id="position"></strong>
</nav>
<div class="bar"><div class="row" id="tabs"></div><div class="row">
<select id="scale" aria-label="Image scale"><option value="0">Fit</option><option value="1">Actual pixels</option><option value="2">2×</option><option value="4">4×</option></select>
<select id="gain" aria-label="Difference gain"><option value="1">Difference 1×</option><option value="4" selected>Difference 4×</option><option value="12">Difference 12×</option></select></div></div>
<div id="board"></div>
<div id="camera" class="small" style="margin-top:7px"></div>
<div class="bar"><span class="small" id="detail"></span><div class="row">
<button id="loss">Largest tree shortfall</button><button id="softening">Largest edge loss</button>
<button id="difference">Largest change against both</button></div></div>
<div class="metrics" id="numbers"></div>
<div class="bar" id="inspection"><div><strong>Pixel inspection</strong> <span id="coords" class="small"></span></div>
<div class="row"><button id="hotspot">Worst local area</button><button id="change">Worst motion area</button>
<button id="jump">Largest frame difference</button><button id="jumpMotion">Largest motion difference</button></div></div>
<div id="crops"></div>
<details id="evidence"><summary id="qaTitle">Capture checks</summary><div id="qa"></div></details>
<details open><summary>Reading these pictures</summary>
<p>Use <kbd>←</kbd> <kbd>→</kbd> to step, <kbd>Space</kbd> to play, and <kbd>A</kbd> or <kbd>B</kbd> to swap full frames. Click a picture to pin the inspection area. At actual size or above, scroll either picture to pan both. Open the source PNG for an unscaled view.</p>
<p>Each frame is the complete final output including the ship. Error is the mean absolute sRGB channel difference divided by 255. Local error uses the largest mean in a 16 × 16 tile, including smaller edge tiles. Hot pixels exceed 10% mean error. Near black counts pixels whose largest channel fell from at least 55 to below 6.</p>
<p>Motion error compares the signed RGB change from the previous frame in each run. It needs consecutive frame indices. The motion image shows the absolute difference of those changes. Both difference images clip at white after the selected gain. Gain never affects the measurements.</p>
<p>When present, repeat is a separate baseline replay. Its differences show run-to-run variation and stay in the report. They are never subtracted. Internal resolution, lighting, temporal phase and unfinished scenery can change the result. Passing the capture checks establishes a usable pair, without certifying visual equivalence.</p>
<p>Readback pauses the diagnostic replay. Playback steps through saved pictures at a review pace and cannot establish responsiveness or reveal changes between skipped frames. The launch camera tracks the craft. This study does not cover other camera modes.</p>
<p>The three-way check requires an independent repeat and synchronized pictures of every step. Tree counts refer to detailed trees submitted to the renderer. Occlusion can hide them. The shortfall is relative to the smaller control count at the same pose. Compare all three pictures before attributing a change to the trial. The edge check finds the tile that lost the most adjacent-pixel RGB contrast against both controls. The change check finds the tile with the largest minimum error against the controls. Neither substitutes for looking at the original pictures.</p>
</details>
</main><script>(${viewer.toString()})(${JSON.stringify(model).replaceAll('<','\\u003c')})</script></html>`
}

function viewer(data){
  const $=k=>document.getElementById(k)
  const make=(tag,text,cls)=>{
    const n=document.createElement(tag)
    if(text!==undefined)n.textContent=text
    if(cls)n.className=cls
    return n
  }
  const select=(id,entries)=>{
    const s=$(id),before=s.value
    s.replaceChildren(...entries.map(([v,t])=>new Option(t,v)))
    if(entries.some(([v])=>v===before))s.value=before
  }
  const pct=v=>Number.isFinite(v)?v===0?'0%':v<.00001?'<0.001%':(100*v).toFixed(3)+'%':'—'
  const fmt=(v,n=1)=>Number.isFinite(v)?v.toFixed(n):'—'
  const title=s=>s[0].toUpperCase()+s.slice(1)
  const platform=p=>p.site+' / '+p.platform
  const labels=['Baseline','Trial','Difference','Motion difference']
  const keys=['left','right','delta','motion']
  let pair,repeat,frames=[],i=0,mode=0,active=false,timer,version=0,centre,focus=2,cache=[]
  const board=$('board'),cards=[],crops=[]
  const components=['Pair','Baseline','Trial','Difference','Motion']
  const tabs=components.map((label,j)=>{
    const button=make('button',label,'mode')
    button.onclick=()=>{mode=j;layout()}
    $('tabs').append(button)
    return button
  })
  for(const [j,key] of keys.entries()){
    const figure=make('figure'),head=make('figcaption'),name=make('span'),link=make('a','Open PNG ↗')
    link.target='_blank'
    link.rel='noopener'
    const pane=make('div',undefined,'screen')
    head.append(name,link)
    figure.append(head,pane)
    board.append(figure)
    const crop=make('figure'),cap=make('figcaption'),canvas=make('canvas')
    crop.append(cap,canvas)
    $('crops').append(crop)
    pane.onscroll=()=>{
      if(j>1||mode||!+$('scale').value)return
      const other=cards[1-j].pane
      if(other.scrollLeft!==pane.scrollLeft)other.scrollLeft=pane.scrollLeft
      if(other.scrollTop!==pane.scrollTop)other.scrollTop=pane.scrollTop
    }
    cards.push({figure,head,name,link,pane,key})
    crops.push({cap,canvas})
  }
  function layout(){
    const gain=+$('gain').value,scale=+$('scale').value
    tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(mode===j)))
    board.classList.toggle('single',!!mode)
    cards.forEach(({figure,pane,img,name},j)=>{
      figure.hidden=mode?mode!==j+1:j>1
      pane.classList.toggle('fit',!scale)
      const label=labels[j]+(j>=2?' · '+gain+'×':'')
      name.textContent=label
      crops[j].cap.textContent=label
      if(!img)return
      img.style.width=scale?img.naturalWidth*scale+'px':''
      img.style.filter=j>=2?'brightness('+gain+')':''
      crops[j].canvas.style.filter=img.style.filter
    })
    inspect()
  }
  function inspect(){
    const f=frames[i],point=focus===3?f?.gapLocation:f?.location
    const img=cards[0].img??cards[1].img
    const w=img?.naturalWidth||320,h=img?.naturalHeight||180
    const [x,y]=centre??(point?[Math.min(w-1,point[0]+8),Math.min(h-1,point[1]+8)]:[w>>1,h>>1])
    const cw=Math.min(w,64),ch=Math.min(h,48)
    const u=Math.min(w-cw,Math.max(0,x-(cw>>1))),v=Math.min(h-ch,Math.max(0,y-(ch>>1)))
    $('coords').textContent=cw+' × '+ch+' at '+u+', '+v+(centre?' · pinned':point?focus===3?' · motion':' · spatial':' · centre')
    crops.forEach(({canvas},j)=>{
      canvas.width=cw
      canvas.height=ch
      const src=cards[j].img
      if(src)canvas.getContext('2d').drawImage(src,u,v,cw,ch,0,0,cw,ch)
      else crops[j].cap.textContent=labels[j]+' · unavailable'
    })
  }
  function stop(){
    clearTimeout(timer)
    active=false
    $('play').textContent='Play'
  }
  const read=async url=>{
    if(!url)return
    const img=new Image()
    img.src=url
    try{await img.decode();return img}catch{return null}
  }
  async function show(next){
    clearTimeout(timer)
    const token=++version
    i=Math.min(Math.max(0,next),Math.max(0,frames.length-1))
    const f=frames[i]??{}
    $('slider').value=i
    const imgs=await Promise.all(keys.map(k=>read(f[k])))
    if(token!==version)return
    const notes=[]
    if(pair.errors.length)notes.push('Invalid capture · '+pair.errors.slice(0,3).join(' · ')+(pair.errors.length>3?' · See all capture checks':''))
    if(f.nonOpaque)notes.push(f.nonOpaque+' pixels have transparency · '+f.alphaMismatch+' alpha values differ · RGB scores exclude alpha')
    if(!frames.length)notes.push('No pictures available')
    const poses=f.camera??[]
    for(const [j,c] of poses.entries())if(c?.issues?.length)notes.push(labels[j]+' · '+c.issues.join(', '))
    if(f.projectionMismatch)notes.push('Projection matrices differ')
    if(f.sunMismatch)notes.push('Sun inputs differ')
    if(poses[0]?.phase!==poses[1]?.phase)notes.push('Temporal phase differs')
    if(String(poses[0]?.render)!==String(poses[1]?.render))notes.push('Internal resolution differs')
    $('position').textContent=frames.length?'Step '+f.index+' · '+(i+1)+' / '+frames.length:'No frames'
    $('prev').disabled=i===0
    $('next').disabled=i>=frames.length-1
    $('play').disabled=frames.length<2
    $('hotspot').disabled=!f.location
    $('change').disabled=!f.gapLocation
    $('jump').disabled=!pair.summary?.mae
    $('jumpMotion').disabled=!pair.summary?.temporal
    const saved=cards.map(c=>[c.pane.scrollLeft,c.pane.scrollTop])
    for(const [j,c] of cards.entries()){
      const img=c.img=imgs[j]
      c.link.hidden=!img
      const placeholder=j===3 && !f.motion?'No adjacent pair':j>=2?'No valid score':'No picture'
      if(img===null)notes.push('Cannot open '+f[c.key])
      if(!img){c.pane.replaceChildren(make('div',placeholder,'empty'));continue}
      img.alt=labels[j]+' at step '+f.index
      img.draggable=false
      img.onclick=e=>{
        const r=img.getBoundingClientRect()
        const ratio=Math.min(r.width/img.naturalWidth,r.height/img.naturalHeight)
        const x=Math.floor((e.clientX-r.x-r.width/2)/ratio+img.naturalWidth/2)
        const y=Math.floor((e.clientY-r.y-r.height/2)/ratio+img.naturalHeight/2)
        if(x>=0&&y>=0&&x<img.naturalWidth&&y<img.naturalHeight){centre=[x,y];inspect()}
      }
      c.link.href=f[c.key]
      c.pane.replaceChildren(img)
    }
    $('messages').textContent=notes.join('\n')
    $('camera').textContent=poses.map((c,k)=>labels[k]+' · zoom '+fmt(c?.level,3)+' · '+fmt(c?.range)+' m · phase '+(c?.phase??'—')+' · render '+(c?.render?.join(' × ')??'—')+' · lens '+(c?.lensReady===true?'ready':c?.lensReady===false?'pending':'unknown')).join('     /     ')
    const noise=repeat?.frames.find(g=>g.index===f.index)
    const d=pair.detail
    const evidence=d?.complete?d.frames[f.index]:undefined
    for(const key of ['loss','softening','difference']){
      const b=$(key)
      b.hidden=!d?.complete||d.peak[key]==null
      b.onclick=()=>{
        const step=d.peak[key]
        const tile=d.frames[step][key==='softening'?'softest':'most']
        centre=tile.at.map((x,k)=>x+Math.floor(tile.size[k]/2))
        go(step)
      }
    }
    $('detail').textContent=evidence?[
      ...(evidence.branches?['Detailed trees · baseline, repeat, trial   '+evidence.branches.values.join(' / '),
        'shortfall '+evidence.branches.lost]:[]),
      'peak change against both '+pct(evidence.most.score),
      'peak edge loss '+pct(Math.max(0,evidence.softest.contrast)),
      ...evidence.issues.map(x=>'check '+x)
    ].join('  ·  '):d?'Three-way check unavailable · '+d.errors.join(' · '):'Baseline repeat'
    $('numbers').replaceChildren()
    for(const [key,name] of Object.entries({mae:'Frame error',worstTile:'Worst local area',temporal:'Motion error',worstTemporalTile:'Worst motion area',hot:'Hot pixels'})){
      const cell=make('div',undefined,'metric')
      cell.append(make('small',name),make('b',pct(f[key])),make('small',repeat?'Repeat '+pct(noise?.[key]):'Peak '+pct(pair.summary?.[key]?.max)))
      $('numbers').append(cell)
    }
    $('camera').textContent+=' · '+(f.changed??'—')+' changed pixels · near black '+pct(f.dark)
    layout()
    cards.forEach((c,j)=>c.pane.scrollTo(...saved[j]))
    cache=keys.map(k=>{const img=new Image();if(frames[i+1]?.[k])img.src=frames[i+1][k];return img})
    if(active){
      if(i>=frames.length-1)stop()
      else timer=setTimeout(()=>show(i+1),210)
    }
  }
  function go(next){stop();show(next)}
  function choose(keep=false){
    const index=keep?frames[i]?.index:undefined
    const group=data.pairs.filter(p=>platform(p)===$('site').value)
    select('path',[...new Set(group.map(p=>p.mode))].map(v=>[v,v==='pictures'?'Fly-through':'Zoom sweep']))
    const options=group.filter(p=>p.mode===$('path').value)
    select('kind',options.map(p=>[p.kind,p.kind==='trial'?'Trial':'Repeat control']))
    pair=options.find(p=>p.kind===$('kind').value)
    repeat=pair.kind==='trial'?options.find(p=>p.kind==='repeat'):null
    labels[1]=pair.kind==='trial'?'Trial':'Repeat'
    tabs[2].textContent=labels[1]
    frames=pair.frames
    centre=null
    $('slider').max=Math.max(0,frames.length-1)
    $('slider').disabled=frames.length<2
    const s=pair.summary, w=pair.base.output?.join(' × ')??'Unknown output'
    const mismatches=frames.filter(f=>f.projectionMismatch).length
    const details=[w, (s?.n??0)+' measured pairs',(s?.adjacent??0)+' adjacent steps',
      'Mean error '+pct(s?.mae?.mean),'Peak local '+pct(s?.worstTile?.max),
      pair.kind==='repeat'?'Baseline repeat control':repeat?repeat.complete?'Repeat available':'Invalid repeat':'No repeat supplied']
    $('status').textContent=details.join('   ·   ')
    const n=pair.base.issues.length+pair.other.issues.length
    $('qaTitle').textContent='Capture checks · '+data.errors.length+' invalid comparisons in report · '+n+' frames with issues in this pair'
    $('qa').textContent=[
      'Baseline · '+(pair.base.folder??'missing')+' · '+(pair.base.gpu??'unknown renderer'),
      labels[1]+' · '+(pair.other.folder??'missing')+' · '+(pair.other.gpu??'unknown renderer'),
      'Mismatches · projection '+mismatches+' · phase '+(s?.phaseMismatch??'—')+' · render size '+(s?.renderMismatch??'—'),
      ...[pair.base,pair.other].flatMap((src,j)=>src.issues.map(f=>labels[j]+' step '+f.index+' · '+f.issues.join(', '))),
      ...data.errors.flatMap(p=>p.errors.map(e=>p.id+' · '+e))
    ].join('\n')
    $('evidence').open=!!(pair.errors.length||repeat?.errors.length)
    go(Math.max(0,frames.findIndex(f=>f.index===index)))
  }
  $('prev').onclick=()=>go(i-1)
  $('next').onclick=()=>go(i+1)
  $('play').onclick=()=>{
    if(active){stop();return}
    active=true
    $('play').textContent='Pause'
    show(i===frames.length-1?0:i+1)
  }
  $('gain').onchange=$('scale').onchange=layout
  $('slider').oninput=e=>go(+e.target.value)
  $('hotspot').onclick=()=>{centre=null;focus=2;layout()}
  $('change').onclick=()=>{centre=null;focus=3;layout()}
  const jump=(key,which)=>{
    centre=null;focus=which
    go(frames.findIndex(f=>f.index===pair.summary[key].at))
  }
  $('jump').onclick=()=>jump('mae',2)
  $('jumpMotion').onclick=()=>jump('worstTemporalTile',3)
  $('site').onchange=()=>choose()
  $('path').onchange=$('kind').onchange=()=>choose(true)
  document.addEventListener('keydown',e=>{
    if(e.target.matches('select,input')||e.metaKey||e.ctrlKey||e.altKey)return
    const key=e.key.toLowerCase()
    if(key==='arrowleft')go(i-1)
    else if(key==='arrowright')go(i+1)
    else if(key===' '){e.preventDefault();$('play').click()}
    else if('abdt'.includes(key))tabs['abdt'.indexOf(key)+1]?.click()
  })
  select('site',[...new Set(data.pairs.map(platform))].map(k=>[k,title(k)]))
  choose()
}
