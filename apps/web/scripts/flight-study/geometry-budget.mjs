// node scripts/flight-study/geometry-budget.mjs VISTA_DIR [...] [--json | --report NEW_FILE]
import {existsSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {screenBucket} from './screen-page.mjs'

// Names are recorded by observeSubmissions. A name cannot distinguish a
// paired atlas from an ordinary distant shape, nor identify a shader variant.
function family(label) {
  const at=label.lastIndexOf(' / '), name=label.slice(0,at), material=label.slice(at+3)
  if (name==='Contact surface')return 'contact'
  if (name.startsWith('Ground '))return 'terrain'
  if (name==='Geological surface')return 'geology'
  if (name==='Canopy')return 'canopy'
  if (name==='Branch layers')return 'branches'
  if (name==='Understory')return 'understory'
  if (name.startsWith('Woods ')||material==='Trees from branches')return 'woods'
  if (/^(Grown trees|Spruce|Fir\b|Larch|Aspen|Juniper|Sagebrush)/.test(name))return 'trees'
  if (/^(Grown plants|Meadow |Wildflower |Sedge and sage)/.test(name))return 'plants'
  if (/^(Fallen wood|Distant dead wood)/.test(name))return 'deadwood'
  if (name==='Lawn field'||material.startsWith('Lawn afar '))return 'grassFar'
  if (/^(Lawn |Sward|Close tussocks|Grass blades)/.test(name)||material==='Litter')return 'grass'
  if (/^(Loose rock |Talus|Tumbled stone|Bedrock|Eroded outcrop)/.test(name))return 'rocks'
  if (/^(Open water|Entrained water|Sea spray)/.test(name))return 'water'
  if (/^(Dust layer|Flying grit)/.test(name))return 'dust'
  if (name==='Banks and drifts of snow')return 'snow'
  if (name.startsWith('Kestrel • '))return 'ship'
  if (name==='sky')return 'sky'
  if (name.startsWith('Urban • profile '))return 'profile'
  if (name.startsWith('Urban • street wall '))return 'walls'
  if (name.startsWith('Urban • distant '))return 'distant'
  if (name.startsWith('Urban • '))return 'urban'
  if (name.startsWith('District ')||material==='Industrial finishes')return 'district'
  if (name.endsWith(' apron')||name.endsWith(' • pavement'))return 'apron'
  if (material==='Terminal • shell and glazing'||name.includes(' • launch facilities'))return 'terminal'
  return 'unknown'
}

const fields=['calls','triangles','instances','asked','empty','rejected']
const bins=Object.keys(screenBucket())
const overlaps=new Set(['short','area','central'])
const counter=v=>Number.isSafeInteger(v)&&v>=0
const compact=n=>Math.round(n*1e5)/1e5
function dimensions(size) {
  return Array.isArray(size)&&size.length===2&&size.every(n=>counter(n)&&n>0)&&size[0]*size[1]
}
function bucket(screen=false) {
  return {calls:0,triangles:0,instances:0,asked:0,empty:0,rejected:0,screen:screen?screenBucket():null}
}
function add(target,source) {
  for(const k of fields)target[k]+=source[k]
  if(target.screen&&source.screen)for(const k of bins)target.screen[k]+=source.screen[k]
}

/** The optional requirements distinguish an intentionally cheaper workload
 * capture from an instrumented screenshot with missing feedback or queries.
 * A partial main histogram is invalid even when no options are passed. */
export function geometryFrame(frame,{screen,queries}={}) {
  const {index,draw}=frame
  const pixels=dimensions(frame.output), viewport=dimensions(frame.render)
  const fail=why=>{throw Error('Frame '+index+' '+why)}
  if(!pixels||!draw?.total||!draw.passes?.main?.triangles||!draw.meshes)fail('missing draw or output')
  const projected=screen||Object.values(draw.meshes).some(r=>r?.screen!=null)
  if(projected&&!viewport)fail('missing measured viewport')
  if(queries&&!draw.passes.main.asked)fail('missing samples queries')
  const total=bucket(),passes={},classes={},unknownLabels=[]
  for(const [label,r] of Object.entries(draw.meshes)){
    const pivot=label.indexOf(' / '), pass=label.slice(0,pivot)
    if(!['main','cube','aux','display'].includes(pass)||pivot===label.lastIndexOf(' / '))fail('unknown pass or malformed label '+label)
    if(!r||fields.some(k=>!counter(r[k]))||!r.calls||r.asked>r.calls||r.empty>r.asked||
        r.rejected>r.triangles||r.rejected<r.empty||!!r.empty!==!!r.rejected||
        pass!=='main'&&(r.asked||r.screen!=null))fail('invalid draw counters '+label)
    if(pass==='main'){
      const s=r.screen
      if(projected&&r.triangles&&!s)fail('missing screen bins '+label)
      if(s){
        if(bins.some(k=>k==='area'?!(Number.isFinite(s[k])&&s[k]>=0):!counter(s[k]))||
           bins.reduce((n,k)=>overlaps.has(k)?n:n+s[k],0)!==r.triangles||
           s.short>s.quarter+s.fraction||s.central>s.quarter+s.fraction+s.few+s.larger)
          fail('invalid screen bins '+label)
      }
      const key=family(label.slice(pivot+3))
      if(key==='unknown'&&unknownLabels.length<4)unknownLabels.push(label)
      add(classes[key]??=bucket(projected),r)
    }
    add(passes[pass]??=bucket(projected&&pass==='main'),r)
    add(total,r)
  }
  function finish(item,record,name) {
    if(!record||fields.some(k=>!counter(item[k])||item[k]!==record[k]))fail('counter mismatch '+name)
    item.perPixel=compact(item.triangles/pixels)
    const s=item.screen
    if(s){
      s.known=item.triangles-s.unknown
      s.front=s.quarter+s.fraction+s.few+s.larger
      s.subpixel=s.quarter+s.fraction
      s.areaOverViewport=compact(s.area/viewport)
    }
  }
  if(Object.keys(passes).length!==Object.keys(draw.passes).length)fail('missing pass')
  finish(total,draw.total,'total')
  for(const [key,g] of Object.entries(passes))finish(g,draw.passes[key],key)
  for(const g of Object.values(classes))finish(g,g)
  if(projected&&!passes.main?.screen?.known)fail('no measured positions')
  // Investigation markers only. A single class reaching one quarter of
  // the output-pixel count or a full pass reaching parity merits inspection.
  const flags=[]
  for(const [scope,list,threshold] of [['pass',passes,1],['class',classes,.25]]){
    for(const [name,g] of Object.entries(list))if(g.triangles>=threshold*pixels)
      flags.push({scope,name,threshold,perPixel:g.perPixel})
  }
  return {index,pixels,total,passes,classes,flags,unknownLabels}
}

const notes=[
  'Submission counts include repeated draws and instances. Classes partition the main pass only. A missing screen measurement is null.',
  'Flags compare submitted triangles with output pixel count. They are leads for investigation, never correctness or timing thresholds.',
  'Area bins use post-vertex positions at the rendering viewport. Front includes all in-frame nondegenerate triangles remaining after face culling. Subpixel counts area below one pixel. Long edges can survive.',
  'Projected area sums overlapping triangles before depth testing. It excludes crossing, outside, culled, flat and unknown triangles. Short and central overlap the area bins.',
  'Asked counts samples queries. Empty counts draws that passed no samples. Rejected counts their triangles. Queries cover the main pass only. Other calls may include zero triangles.',
  'A positive query does not prove final visibility. Never add query rejections to screen bins, extrapolate across camera phases, or infer GPU time or safe removals.'
]

export function geometryReport(log,opts={}) {
  if(!log?.done||log.errors?.length||!Array.isArray(log.frames))throw Error('Incomplete Vista capture')
  const selected=log.frames.filter(f=>f.requested?.shot)
  if(!selected.length)throw Error('No matched Vista shots')
  if(opts.plan){
    const expected=opts.plan.flatMap((s,i)=>s.shot?[i]:[])
    if(expected.length!==selected.length||expected.some((n,i)=>n!==selected[i].index||
       opts.plan[n].key!==selected[i].requested.key))throw Error('Missing matched Vista shot')
  }
  const frames=selected.map(f=>({
    key:f.requested.key,range:f.range,output:f.output,render:f.render,
    ...geometryFrame(f,{queries:opts.queries,screen:opts.screen?.includes(f.requested.key)})
  }))
  if(opts.screen?.some(k=>!frames.some(f=>f.key===k&&f.passes.main.screen)))throw Error('Missing requested screen view')
  return {site:opts.site??log.launch?.mission,frames}
}

function brief(dir,report) {
  console.log(dir,'key / frame / all triangles / main / per output pixel / queried / empty / zero-sample triangles / unknown positions / subpixel / leading classes')
  for(const f of report.frames){
    const g=f.passes.main, s=g.screen
    const top=Object.entries(f.classes).sort(([,a],[,b])=>b.triangles-a.triangles).slice(0,5)
    console.log(f.key,f.index,f.total.triangles,g.triangles,g.perPixel,g.asked,g.empty,g.rejected,
      s?.unknown??'-',s?.subpixel??'-',top.map(([name,a])=>name+'='+a.triangles).join(' '))
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {positionals:dirs,values:v}=parseArgs({allowPositionals:true,options:{json:{type:'boolean'},report:{type:'string'}}})
  if(!dirs.length)throw Error('Pass one or more Vista directories')
  const reports=dirs.map(dir=>{
    const read=name=>JSON.parse(readFileSync(join(dir,name),'utf8'))
    const opts=existsSync(join(dir,'host.json'))?read('host.json').opts:{}
    return {dir,...geometryReport(read('vista.json'),opts)}
  })
  const json=JSON.stringify({notes,reports})
  if(v.report)writeFileSync(v.report,json+'\n',{flag:'wx'})
  if(v.json)console.log(json)
  else for(const r of reports)brief(r.dir,r)
}
