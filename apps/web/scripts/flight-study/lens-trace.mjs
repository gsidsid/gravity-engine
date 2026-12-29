// Diagnostic only. Preload with --import on both renderer-fixture --matrix
// and suite.mjs. Run directly on the suite directory for the text summary.
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

// Serialized into the fixture. Only retain seven scheduling snapshots.
// A report is generated only on a miss and only for the displayed parent's
// four children. Events between updates belong to the last scheduling turn.
export function lensWatch(){
  const ring=[],tails=[]
  let current,choices=new Map()
  const when=()=>Math.round(performance.now()*10)/10
  function event(type,name){
    if(!current)return
    const at=when(),row=[name,type,at]
    current.events.push(row)
    for(const r of tails){
      const i=r.children.indexOf(name)
      if(i!==-1)r.tail.push([current.step,i,type,at])
    }
  }
  function capture(marker,eye,stages,nodes,wanted,later,waiting,issued,stitched,fast){
    if(!marker){choices.clear();return}
    const {run,step}=marker
    if(!current||run!==current.run||step<current.step)ring.length=tails.length=0
    while(tails.length&&tails[0].step+2<step)tails.shift()
    const mesh=new Set(),asked=new Set()
    for(const n of nodes.values()){
      if(n.mesh)mesh.add(n.name)
      if(n.asked)asked.add(n.name)
    }
    const path=stages.map(stage=>{
      for(const n of stage)if(Math.floor(eye.x/n.size)===n.x&&Math.floor(eye.z/n.size)===n.z)return n.name
      return null
    })
    current={run,step,path,mesh,asked,waiting,issued,stitched,fast,choices,at:when(),
      wanted:wanted.slice(),later:later.slice(),events:[]}
    choices=new Map()
    ring.push(current)
    if(ring.length>7)ring.shift()
  }
  function report(marker){
    if(!current||current.run!==marker?.run||current.step!==marker.step)return {reason:'no fresh selection'}
    const {path,step,stitched,fast}=current
    const parent=path.at(-1)
    if(!parent)return {reason:'no displayed parent',path}
    const [level,x,z]=parent.split(':').map(Number)
    const children=Array.from({length:4},(_,k)=>[level-1,2*x+(k&1),2*z+(k>>1)].join(':'))
    const history=ring.map(s=>{
      const pending=children.map(key=>{
        if(s.mesh.has(key))return 'M'
        if(s.asked.has(key))return 'I'
        const i=s.wanted.findIndex(r=>r.n.name===key)
        if(i>=0)return 'Q'+i+'@'+(+s.wanted[i].rank.toFixed(3))
        const j=s.later.findIndex(n=>n.name===key)
        return j<0?'-':'L'+j
      })
      const events=[]
      for(const [name,type,at] of s.events){
        const i=children.indexOf(name)
        if(i!==-1)events.push([i,type,at])
      }
      return {step:s.step,at:s.at,waiting:s.waiting,issued:s.issued,queued:s.wanted.length,
        urgent:s.wanted.findIndex(r=>r.rank>-.15),choice:s.choices.get(parent),pending,events}
    })
    const record={step,path,stitched,fast,children,history,tail:[]}
    tails.push(record)
    return record
  }
  return {event,capture,report,mark(n,choice){choices.set(n.name,choice)}}
}

function change(code,from,to){
  if(!code.includes(from)||code.indexOf(from)!==code.lastIndexOf(from))throw Error('Missing or ambiguous '+from)
  return code.replace(from,()=>to)
}
export function traceSource(source){
  if(source.includes('dolly.prioritize('))throw Error('Use the baseline source without lens queue changes')
  let code=change(source,'const wanted: Request[] = []',
    'const wanted: Request[] = []\n  const lensProbe=('+lensWatch+')()')
  const args=source.includes('refine(found, eye, !stitched && !fast)')?'found, eye, !stitched && !fast':'found, eye'
  code=change(code,'const out = covered ? stepped(refine('+args+'),',
    'const lensRefined = covered ? refine('+args+') : []\n    const out = covered ? stepped(lensRefined,')
  code=change(code,'    stale = false',`    lensProbe.capture(globalThis.__lensStep, eye, [found,lensRefined,out,shown],
      nodes,wanted,later,waiting,issued,arriving || sprint || horizon > 1,fast)
    stale = false`)
  code=change(code,'      const at = out.length\n      // The child',
    "      lensProbe.mark(n,'split')\n      const at = out.length\n      // The child")
  code=change(code,'    function consider(n: Node) {',
    "    function consider(n: Node) {\n      lensProbe.mark(n,'outside')")
  code=change(code,'      if (standby && !Number.isFinite(planned))',
    "      lensProbe.mark(n,'deferred')\n      if (standby && !Number.isFinite(planned))")
  code=change(code,'      candidates.push({ n, rank:',
    "      lensProbe.mark(n,'family-cap')\n      candidates.push({ n, rank:")
  code=change(code,'      if (cost && room < cost) continue',
    "      if (cost && room < cost) {lensProbe.mark(n,'room');continue}\n      lensProbe.mark(n,standby?'standby':'admitted')")
  code=change(code,'      ask({ level: n.level, x: n.x, z: n.z })',
    "      lensProbe.event(ahead?'p':'s',n.name)\n      ask({ level: n.level, x: n.x, z: n.z })")
  code=change(code,'      nodes.delete(n.name)\n      dispatch()',
    "      lensProbe.event('x',n.name)\n      nodes.delete(n.name)\n      dispatch()")
  code=change(code,'    install(n, d)\n    dispatch()',
    "    install(n, d)\n    lensProbe.event(n.mesh?'r':'b',n.name)\n    dispatch()")
  code=change(code,'  function drop(n: Node) {',
    "  function drop(n: Node) {\n    if(n.mesh)lensProbe.event('e',n.name)")
  return change(code,'        lensReady,',
    '        lensReady, readLensTrace:()=>lensProbe.report(globalThis.__lensStep),')
}
export function tracePage(code){
  code=change(code,'      observer=undefined',
    '      observer=undefined\n      window.__lensStep={run:run.completed,step}\n      run.lensDiagnostic=true')
  return change(code,'      flight.frames.push(row)',`      if(!tiles?.readLensTrace)throw Error('Missing lens trace fixture')
      if(!tiles.lensReady||!tiles.focused)row.lensTrace=tiles.readLensTrace()
      flight.frames.push(row)`)
}
export function tracePlugin(){
  let seen=false
  return {name:'lens-diagnostic',enforce:'pre',transform(code,file){
    if(!file.replaceAll('\\','/').endsWith('/src/sandbox/land/tiles.ts'))return
    seen=true
    return traceSource(code)
  },buildEnd(error){if(!error&&!seen)throw Error('No terrain trace')}}
}
const fixture=new URL('../renderer-fixture.mjs',import.meta.url).href
const page=new URL('./suite-page.mjs',import.meta.url).href
registerHooks({load(url,context,next){
  const result=next(url,context)
  if(url!==fixture&&url!==page)return result
  const code=Buffer.from(result.source).toString()
  const source=url===page?tracePage(code):'import {tracePlugin} from "./flight-study/lens-trace.mjs"\n'+
    change(code,'plugins:[fixture]','plugins:[fixture,tracePlugin()]')
  return {...result,source}
}})

function summary(root){
  const read=(...parts)=>JSON.parse(readFileSync(join(root,...parts),'utf8'))
  console.log('Diagnostic only. Base / refined / stepped / displayed, in level:x:z. Child offsets 00,10,01,11.')
  console.log('Pose [waiting, urgent/queued] before dispatch, M resident, I in flight, Q offset@rank, L speculative, - absent.')
  console.log('Events child index + s start, p speculative start, r installed, x stale, b uninstalled, e evicted. Times relative to miss selection, ms.')
  for(const {key} of read('manifest.json').entries){
    if(!/^[a-z0-9-]+-[AB]$/.test(key))throw Error('Invalid entry')
    const run=read(key,'run.json')
    if(!run.lensDiagnostic||!run.done||run.errors.length||run.issues.length)throw Error('Missing or failed trace '+key)
    for(const id of run.files){
      if(!/^[a-z0-9-]+$/.test(id))throw Error('Invalid case')
      for(const {i,lensTrace:r} of read(key,id+'.json').frames){
        if(!r)continue
        if(r.reason){console.log(key,id,i,r.reason);continue}
        const at=r.history.at(-1).at
        const event=([n,t,ms])=>n+t+Math.round(ms-at)
        console.log(key,id,i,r.path.join(' / '),'stitched',r.stitched,'fast',r.fast)
        for(const s of r.history)console.log(' ',s.step,'['+s.waiting+','+(s.urgent<0?s.queued:s.urgent)+'/'+s.queued+']',
          s.choice??'-',s.pending.join(' '),s.events.map(event).join(' '))
        if(r.tail.length)console.log('  later',r.tail.map(a=>a[0]+':'+event(a.slice(1))).join(' '))
      }
    }
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)summary(process.argv[2])
