// node scripts/flight-study/suite-film.mjs SUITE_DIR [--baseline] [--out DIR]
// Final displayed RGB only. Capture, motion and GPU timings remain separate.
// Keep a single current and preceding quartet in memory, no resized scoring.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,relative,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {framing} from './suite-plan.mjs'

const check=(ok,msg)=>{if(!ok)throw Error(msg)}
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const read=file=>JSON.parse(readFileSync(file+'.json','utf8'))
const finite=Number.isFinite
const near=(a,b,tol)=>finite(a)&&finite(b)&&Math.abs(a-b)<=tol
// Review thresholds in full-scale sRGB, not perceptual guarantees. A score
// beyond a threshold alone cannot attribute a change to the candidate.
export const limits={
  spatial:{frame:.004,patch:.04,small:.08,edge:.035},
  temporal:{frame:.006,patch:.06,small:.11},
  margin:.35,
}

// A, B, B, A (or their relabeling in a reversed run). Require a separation
// between the two *ranges*, including the sign, per channel. Changing clouds
// or asynchronous terrain can still invalidate a numerical comparison.
function gap(a,b,c,d){
  return Math.max(0,Math.min(b,c)-Math.max(a,d),Math.min(a,d)-Math.max(b,c))
}
function add(data,i,a,b,c,d){
  data[i]+=Math.abs(a-b)
  data[i+1]+=Math.abs(c-d)
  data[i+2]+=Math.abs(a-d)
  data[i+3]+=Math.abs(b-c)
  data[i+4]+=gap(a,b,c,d)
}
function edge(raw,i,left,above){
  const y=raw[i]*.2126+raw[i+1]*.7152+raw[i+2]*.0722
  return Math.max(Math.abs(y-(raw[left]*.2126+raw[left+1]*.7152+raw[left+2]*.0722)),
    Math.abs(y-(raw[above]*.2126+raw[above+1]*.7152+raw[above+2]*.0722)))
}
export function filmHealth(raw){
  const n=raw.length/3
  let low=255,high=0,sum=0,squared=0,movement=0,edges=0
  for(let i=0;i<raw.length;i+=3){
    const y=raw[i]*.2126+raw[i+1]*.7152+raw[i+2]*.0722
    low=Math.min(low,y);high=Math.max(high,y)
    sum+=y;squared+=y*y
    if(i){
      const contrast=Math.abs(raw[i]-raw[i-3])+Math.abs(raw[i+1]-raw[i-2])+Math.abs(raw[i+2]-raw[i-1])
      movement+=contrast
      if(contrast>36)edges++
    }
  }
  const mean=sum/n,sd=Math.sqrt(Math.max(0,squared/n-mean*mean)),detail=movement/(3*n)
  return {mean:mean/255,sd:sd/255,detail:detail/255,edges:edges/n,
    blank:high-low<2&&detail<.2,flat:sd<4&&detail<2||edges/n<.0001}
}

// Each accumulator covers a 4×4 group. Aggregate overlapping 8- and 16-pixel
// windows at half-size strides and include partial groups at image borders.
// The local loss is directional: edges in both originals exceeding both trials.
export function scoreQuartet(images,width,height,previous){
  const size=width*height*3
  for(const group of [images,...(previous?[previous]:[])])
    check(group.length===4&&group.every(a=>a?.length===size)&&width>=16&&height>=16,'Need four registered RGB images')
  const [a,b,c,d]=images,[p,q,r,s]=previous??[]
  const cols=Math.ceil(width/4),rows=Math.ceil(height/4),stride=previous?11:6
  const data=new Float64Array(cols*rows*stride)
  for(let y=0,i=0;y<height;y++)for(let x=0;x<width;x++){
    const j=((y>>2)*cols+(x>>2))*stride,left=x?i-3:i,above=y?i-3*width:i
    data[j+5]+=3*Math.max(0,Math.min(edge(a,i,left,above),edge(d,i,left,above))-
      Math.max(edge(b,i,left,above),edge(c,i,left,above)))
    for(let k=0;k<3;k++,i++){
      add(data,j,a[i],b[i],c[i],d[i])
      if(previous)add(data,j+6,a[i]-p[i],b[i]-q[i],c[i]-r[i],d[i]-s[i])
    }
  }
  // Summed areas with an implicit zero row/column.
  const row=cols*stride
  for(let y=0;y<rows;y++)for(let j=y*row;j<(y+1)*row;j++){
    if(j%row>=stride)data[j]+=data[j-stride]
    if(y)data[j]+=data[j-row]
    if(y&&j%row>=stride)data[j]-=data[j-row-stride]
  }
  function collect(key,offset){
    const gates=limits[key],summary={status:'clear'}
    let highest=-1,alert=-1,loss=-1,raw=-1,noise=-1
    function visit(x,y,u,v,kind){
      const end=((v-1)*cols+u-1)*stride+offset,top=end-(v-y)*row,left=end-(u-x)*stride
      const w=Math.min(width,4*u)-4*x,h=Math.min(height,4*v)-4*y
      const f=1/(w*h*3*255)
      function value(k){
        return (data[end+k]-(x?data[left+k]:0)-(y?data[top+k]:0)+(x&&y?data[top-(u-x)*stride+k]:0))*f
      }
      const ab=value(0),ba=value(1),aa=value(2),bb=value(3),stable=value(4),edgeLoss=offset?0:value(5)
      const margin=Math.min(ab,ba)-Math.max(aa,bb)
      const stableScore=stable/gates[kind],rawScore=Math.max(ab,ba)/gates[kind],control=Math.max(aa,bb)/gates[kind]
      const edgeScore=offset||kind==='frame'?0:edgeLoss/(gates.edge*(kind==='small'?2:1))
      const score=Math.max(stableScore,edgeScore)
      // Do not subtract the global maximum noise from a different area.
      // Both orders must exceed the *local* control for a repeatable change.
      const changed=score>=1&&margin>=gates[kind]*limits.margin
      if(changed)summary.status='changed'
      else if(summary.status==='clear'&&Math.max(score,rawScore,control)>=1)summary.status='review'
      if(kind!=='frame'&&stableScore<=highest&&edgeScore<=loss&&rawScore<=raw&&control<=noise&&(!changed||score<=alert))return
      const detail={x:4*x,y:4*y,w,h,kind,ab,ba,aa,bb,stable,edgeLoss,margin}
      if(kind==='frame')summary.full=detail
      if(stableScore>highest){highest=stableScore;summary.separation={...detail,score:highest}}
      if(rawScore>raw){raw=rawScore;summary.cross={...detail,score:raw}}
      if(control>noise){noise=control;summary.control={...detail,score:noise}}
      if(!offset&&edgeScore>loss){loss=edgeScore;summary.edge={...detail,score:loss}}
      if(changed&&score>alert){alert=score;summary.change={...detail,score}}
    }
    visit(0,0,cols,rows,'frame')
    for(const n of [2,4]){
      // Always overlap by half. Align the final window to the final group.
      const step=n/2
      for(let y=0;y<rows-n+step;y+=step)for(let x=0;x<cols-n+step;x+=step){
        const xx=Math.min(cols-n,x),yy=Math.min(rows-n,y)
        visit(xx,yy,xx+n,yy+n,n===2?'small':'patch')
      }
    }
    return summary
  }
  return {spatial:collect('spatial',0),temporal:previous?collect('temporal',6):null}
}

// Check every submitted pose, including the intervening frames that enter
// temporal history. Never align by choosing a visually nearest shot.
export function registeredFilm(o,c,rows,i){
  const a=rows[0],step=c.speed?i/o.rate:0,target=framing(c.view,i/o.steps,.38).level
  const need=(ok,key)=>check(ok,key+' mismatch at '+i)
  for(const r of rows){
    need(r?.i===i&&near(r.seconds,step,1e-6)&&near(r.time,r.expected,1e-5)&&near(r.time,a.time,1e-5),'Clock')
    need(near(r.requested,target,1e-6)&&near(r.level,target,1e-6)&&near(r.fov,a.fov,1e-6)&&
      near(r.range,a.range,.001)&&near(r.seat,a.seat,1e-6)&&near(r.orbit,a.orbit,1e-6),'Lens')
    need(equal(r.output,[o.width,o.height])&&equal(r.render,a.render)&&r.render?.length===2&&
      r.render.every(v=>Number.isInteger(v)&&v>0),'Framebuffer')
    for(const [key,n,tol] of [['view',16,1e-5],['projection',16,1e-6],['eye',3,.001],['position',3,.001],
      ['pose',3,.001],['observer',3,.001],['sun',3,1e-5]]){
      if(key==='pose'&&['space','launch'].includes(c.route)||key==='observer'&&a.observer==null&&r.observer==null)continue
      need(r[key]?.length===n&&r[key].every((v,j)=>near(v,a[key][j],tol)),key)
    }
    for(const k of ['band','mode','deck','scene'])need(a[k]===r[k],k)
    need(Number.isInteger(r.phase)&&r.phase>=0&&r.phase<32&&r.jitter?.length===2&&r.jitter.every(finite),'Jitter')
    const expected=i%o.film===0||i===o.steps
    need(expected?r.image===[c.id,c.pass,i].join('-')+'.png':r.image==null,'Capture')
  }
  return {phase:rows.every(r=>r.phase===a.phase&&equal(r.jitter,a.jitter)),ready:rows.every(r=>r.ready===true)}
}

function readRuns(root,m,o,round,baseline){
  const arms=m.arms
  check(baseline?equal(arms,['A']):['ABBA','BAAB'].includes(arms.join(''))&&m.trial,'Expected '+(baseline?'A':'ABBA or BAAB')+' film')
  const selected=m.entries.filter(e=>e.site===o.site&&e.round===round).sort((a,b)=>a.index-b.index)
  check(selected.length===arms.length,'Missing repeat')
  const runs=selected.map(({site,arm,index,key},k)=>{
    check(index===k&&arm===arms[k]&&key===[site,round,index,arm].join('-'),'Wrong run identity')
    const dir=join(root,key),run=read(join(dir,'run')),host=read(join(dir,'host'))
    check(host.build===(arm==='A'?m.build:m.trial)&&equal(host.options,o),'Wrong build or recording options in '+key)
    check(run.launch?.mission===(o.mission?.actual??site)&&run.done&&run.completed===o.schedule.length&&
      equal(run.files,o.schedule.map(c=>c.id+'-'+c.pass))&&run.errors?.length===0&&run.issues?.length===0,
      'Unsuccessful recording in '+key+' '+[...(run.errors??[]),...(run.issues??[])].join(' ').slice(0,200))
    const {mission,world,place,seed,time}=run.launch
    // The orbital "raise" mission has no procedural ground seed.
    check((o.mission?.space||world&&seed!=null)&&finite(time)&&run.device?.renderer,'Missing run identity '+key)
    return {key,dir,identity:{mission,world,place,seed,time,renderer:run.device.renderer,browser:host.browser,software:host.software}}
  })
  check(runs.every(r=>equal(r.identity,runs[0].identity)),'Different launch state or renderer')
  return arms[0]==='B'?[runs[1],runs[0],runs[3],runs[2]]:runs
}
async function readPng(sharp,file,o){
  const png=sharp(file,{limitInputPixels:o.width*o.height})
  const meta=await png.metadata()
  check(meta.format==='png'&&meta.width===o.width&&meta.height===o.height,'Unexpected image shape '+file)
  const {data,info}=await png.flatten({background:'#000'}).removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true})
  check(info.channels===3&&data.length===o.width*o.height*3,'Unexpected decoded RGB '+file)
  return data
}

function worstSpot(record){
  if(record.change)return record.change
  return [record.separation,record.edge,record.cross,record.control].filter(Boolean).sort((a,b)=>b.score-a.score)[0]
}
// Retain context around the exact worst location, with no resampling. For
// temporal changes, keep the prior quartet and a signed-change residual too.
async function proof(sharp,root,out,o,name,spot){
  const {i,point:p,files,prior}=spot
  const size=Math.min(192,o.width,o.height)
  const x=Math.max(0,Math.min(o.width-size,Math.round(p.x+(p.w-size)/2)))
  const y=Math.max(0,Math.min(o.height-size,Math.round(p.y+(p.h-size)/2)))
  const n=size*size*3,w=size*5,bytes=Buffer.alloc(w*size*(prior?2:1)*3)
  const groups=prior?[prior,files]:[files]
  let before
  for(const [row,group] of groups.entries()){
    const images=await Promise.all(group.map(file=>sharp(join(root,file)).extract({left:x,top:y,width:size,height:size})
      .flatten({background:'#000'}).removeAlpha().toColourspace('srgb').raw().toBuffer()))
    for(let k=0;k<n;k++){
      const line=row*size+Math.floor(k/(size*3)),at=line*w*3+k%(size*3)
      for(let c=0;c<4;c++)bytes[at+c*size*3]=images[c][k]
      const a=images[0][k],b=images[1][k],c=images[2][k],d=images[3][k]
      // Raw A1 versus B1 includes noise. The fifth column below the first
      // row shows the absolute difference of their signed frame changes.
      bytes[at+4*size*3]=Math.min(255,4*Math.abs((b-a)-(before?before[1][k]-before[0][k]:0)))
    }
    before=images
  }
  const file=name+'-'+i+'.png'
  await sharp(bytes,{raw:{width:w,height:size*groups.length,channels:3}}).png().toFile(join(out,file))
  return {file,i,x,y,size,point:p,files,prior}
}

async function reviewCell(sharp,root,out,o,c,runs,record){
  const baseline=runs.length===1
  const cells=runs.map(r=>{
    const cell=read(join(r.dir,c.id+'-'+c.pass))
    check(Object.keys(c).every(k=>cell[k]===c[k])&&cell.frames?.length===o.steps+1,'Unexpected cell '+r.key)
    return cell
  })
  let previous,prior,phaseDiff=0,unready=0
  const warnings=new Set()
  if(cells.some(v=>!v.warm?.ready))warnings.add('Warm-up missed its readiness check')
  let changed=false
  for(let i=0;i<=o.steps;i++){
    const rows=cells.map(cell=>cell.frames[i])
    const registration=registeredFilm(o,c,rows,i)
    if(!registration.phase)phaseDiff++
    if(!registration.ready)unready++
    if(i%o.film!==0&&i!==o.steps)continue
    const files=rows.map((r,k)=>runs[k].key+'/'+r.image)
    const images=await Promise.all(files.map(f=>readPng(sharp,join(root,f),o)))
    const health=images.map(filmHealth)
    const current={i,files,phase:rows.map(v=>v.phase),history:rows.map(v=>v.history),ready:rows.map(v=>v.ready),
      level:rows[0].level,range:rows[0].range,health}
    record.samples.push(current)
    if(health.some(h=>h.blank||h.flat||h.detail<.002))warnings.add('Blank or nearly featureless output at '+i)
    if(!baseline&&health[1].blank&&health[2].blank&&!health[0].blank&&!health[3].blank)changed=true
    if(previous&&(c.speed||['zoom','drag','switch','orbit','return','seam','aloft'].includes(c.view))&&
      images.some((b,k)=>b.equals(previous[k])))warnings.add('Identical captures during motion at '+i)
    if(!baseline){
      Object.assign(current,scoreQuartet(images,o.width,o.height,previous))
      for(const field of ['spatial','temporal']){
        const metrics=current[field]
        if(!metrics)continue
        if(metrics.status==='changed')changed=true
        if(metrics.status==='review')warnings.add('Unresolved '+field+' differences')
        const point=worstSpot(metrics),old=record.worst[field]
        const priority={clear:0,review:1,changed:2}
        if(!old||priority[metrics.status]>priority[old.status]||
          metrics.status===old.status&&point.score>old.point.score){
          record.worst[field]={i,status:metrics.status,point,files,prior:field==='temporal'?prior:undefined}
        }
      }
    }
    previous=images;prior=files
  }
  check(record.samples.length===Math.ceil(o.steps/o.film)+1,'Missing expected sample')
  if(unready)warnings.add('Unsettled scene on '+unready+' submitted poses')
  if(phaseDiff)warnings.add('Different temporal jitter on '+phaseDiff+' submitted poses')
  record.phaseDifferences=phaseDiff
  record.unready=unready
  record.warnings=[...warnings]
  for(const [key,spot] of Object.entries(record.worst)){
    const name=[o.site,record.round,c.id,c.pass,key].join('-')
    record.evidence[key]=await proof(sharp,root,out,o,name,spot)
  }
  record.status=changed?'changed':warnings.size?'review':baseline?'baseline':'clear'
}

function html(report,root,out){
  const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const src=file=>esc(relative(out,join(root,file)).split('/').map(encodeURIComponent).join('/'))
  const pct=x=>(100*x).toFixed(2)+'%'
  const lines=report.scenarios.map(s=>{
    const title=[s.site,s.id,'pass '+s.pass,'round '+s.round].map(esc).join(' · ')
    const proofs=Object.entries(s.evidence).map(([field,p])=>{
      const v=p.point
      return '<figure><figcaption>'+field+' · frame '+p.i+' · '+v.w+'×'+v.h+' at ('+v.x+', '+v.y+') · separation '+pct(v.stable)+
        ' · A repeat '+pct(v.aa)+' · B repeat '+pct(v.bb)+' · raw '+pct(v.ab)+' / '+pct(v.ba)+
        (field==='spatial'?' · edge loss '+pct(v.edgeLoss):'')+'</figcaption><a href="'+esc(p.file)+'"><img loading="lazy" src="'+esc(p.file)+'"></a></figure>'
    }).join('')
    const frames=s.samples.map(f=>'<figure><figcaption>Frame '+f.i+' · zoom '+f.level.toFixed(2)+' · '+f.range.toFixed(0)+' m</figcaption><div>'+
      f.files.map((file,k)=>'<a href="'+src(file)+'"><img loading="lazy" src="'+src(file)+'" alt="'+['A1','B1','B2','A2'][k]+'"></a>').join('')+'</div></figure>').join('')
    return '<section><h2><strong class="'+s.status+'">'+s.status+'</strong> '+title+'</h2><p>'+[...s.errors,...s.warnings].map(esc).join(' · ')+
      '</p>'+proofs+'<details'+(report.baseline?' open':'')+'><summary>Originals ('+s.samples.length+' sampled frames)</summary>'+frames+'</details></section>'
  })
  return '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Flight images</title>'+
    '<style>body{background:#0e1521;color:#e9eef8;font:15px/1.5 system-ui;max-width:1120px;margin:auto;padding:3vw}h2{font-size:17px}a{color:#9cd8ff}img{max-width:100%;display:block}figure{margin:14px 0}div{display:flex;gap:4px}div a{flex:1}figcaption,p{color:#bac9df}summary{cursor:pointer}section{border-top:1px solid #445266;padding:12px 0}strong{color:#93dcc5}.review,.baseline{color:#ffd68b}.changed,.invalid{color:#ff967a}</style>'+
    '<h1>Flight image review</h1><p>'+esc(report.scope)+'</p>'+
    (report.baseline?'':'<p>Crops show A1, B1, B2, A2 and absolute A1–B1 difference ×4. Temporal crops show the preceding sample above the current sample. The final lower tile shows the difference in frame changes ×4. Open any crop or original at full resolution.</p>')+
    '<p><a href="summary.json">Full measurements and thresholds</a></p>'+lines.join('')
}

export async function suiteFilm(root,{baseline=false,out=join(root,'film')}={}){
  const m=read(join(root,'manifest'))
  check(Array.isArray(m.opts)&&m.opts.length&&m.entries?.length&&Number.isSafeInteger(m.rounds)&&m.rounds>0,'Invalid suite manifest')
  check(baseline?equal(m.arms,['A']):['ABBA','BAAB'].includes(m.arms.join('')),'For A-only film use --baseline explicitly. Paired review needs both orders.')
  check(m.opts.every(o=>Number.isInteger(o.film)&&o.film>0&&o.film<=o.steps),'Expected a recording made with --film')
  const sharp=(await import('sharp')).default
  check(resolve(out)!==resolve(root),'Choose a separate film output folder')
  mkdirSync(out,{recursive:true})
  const report={schema:1,baseline,limits,scenarios:[],counts:{},scope:baseline?
    'Single-build visual review only. No comparison verdict.':
    'All recorded screenshots at native output size. Clear covers these samples only. Differences may reflect streaming or jitter. Temporal scores compare signed changes between sampled frames and cannot rule out flicker between them.'}
  for(const o of m.opts)for(let round=0;round<m.rounds;round++){
    check(/^[a-z0-9-]+$/.test(o.site)&&o.schedule?.length,'Invalid mission or schedule')
    let runs,failure
    try{runs=readRuns(root,m,o,round,baseline)}catch(e){failure=e}
    for(const c of o.schedule){
      const record={site:o.site,id:c.id,pass:c.pass,round,stride:o.film,status:'invalid',errors:[],warnings:[],samples:[],worst:{},evidence:{}}
      report.scenarios.push(record)
      try{
        if(failure)throw failure
        check(/^[a-z0-9-]+$/.test(c.id)&&Number.isSafeInteger(c.pass),'Invalid scenario name')
        await reviewCell(sharp,root,out,o,c,runs,record)
      }catch(e){record.errors.push(String(e?.message??e).slice(0,440))}
      report.counts[record.status]=(report.counts[record.status]??0)+1
    }
  }
  writeFileSync(join(out,'summary.json'),JSON.stringify(report))
  writeFileSync(join(out,'index.html'),html(report,root,out))
  return report
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const {values,positionals:[root]}=parseArgs({allowPositionals:true,options:{baseline:{type:'boolean'},out:{type:'string'}}})
  if(!root)throw Error('Expected SUITE_DIR [--baseline] [--out DIR]')
  const {counts,scenarios}=await suiteFilm(root,values)
  console.log(JSON.stringify({counts,results:scenarios.map(({site,round,id,pass,status,errors})=>({site,round,id,pass,status,errors}))}))
  if(counts.invalid||counts.changed)process.exitCode=1
}
