// Disposable --matrix replay only. SURVEY_SEED_DELAY=0 is the instrumented
// control. A delay of 15 skips offsets 0..14 of each incoming survey.
import {registerHooks} from 'node:module'
import {appendFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

const delay=Number(process.env.SURVEY_SEED_DELAY??0)
if(!Number.isSafeInteger(delay)||delay<0)throw Error('Invalid SURVEY_SEED_DELAY')

// Serialized into the page. Count the same frames as suite-progress, but
// notice the incoming survey *before* scene.render. The builder can already
// have changed ownership by the time the previous picture is inspected.
export function seedProbe(delay,emit){
  let frame=0,survey,i,change
  const attached=new WeakSet()
  const record=(event,data={})=>emit({event,delay,frame,survey,i,offset:change&&frame-change.at,...data})
  function before(id,index){
    i=index
    if(id==null||id===survey)return
    const previous=survey
    survey=id
    if(previous==null)return
    change={at:frame,held:0}
    record('swap',{previous})
  }
  function after({lumen}){
    const depth=lumen.contactDepth
    if(!attached.has(depth)){
      const seed=depth?.seed
      if(typeof seed!=='function')throw Error('Expected contactDepth.seed in the renderer fixture')
      depth.seed=function(...args){
        if(!change)return seed.apply(this,args)
        if(!change.attempted){
          change.attempted=true
          record('attempt')
        }
        if(frame-change.at<delay){change.held++;return}
        if(!change.allowed){
          change.allowed=true
          record('allow',{held:change.held})
        }
        // The scene calls seed even with no eligible contact mesh in the
        // opaque queue. Distinguish that from a real priming draw.
        const from=this.draws
        const result=seed.apply(this,args)
        if(this.draws>from){
          record('draw',{count:this.draws-from})
          change=undefined
        }
        return result
      }
      attached.add(depth)
      record('attached')
    }
    frame++
  }
  return {before,after}
}

globalThis[Symbol.for('flight.survey-seed')]=(page,out)=>{
  const file=join(out,'seed.jsonl'),tag='[survey-seed] '
  writeFileSync(file,'',{flag:'wx'})
  page.on('console',message=>{
    const text=message.text()
    if(text.startsWith(tag))appendFileSync(file,text.slice(tag.length)+'\n')
  })
  return 'window.__surveySeed=('+seedProbe+')('+delay+',row=>console.debug('+JSON.stringify(tag)+
    '+JSON.stringify({...row,ms:performance.now(),phase:window.__matrix?.phase,cell:window.__matrix?.completed})))'
}

registerHooks({load(url,ctx,next){
  const part=next(url,ctx)
  if(!/\/flight-study\/suite(?:-page)?\.mjs$/.test(url))return part
  let source=Buffer.from(part.source).toString('utf8')
  function insert(needle,extra){
    if(source.split(needle).length!==2)throw Error('Unexpected survey-seed hook '+needle)
    source=source.replace(needle,()=>extra+needle)
  }
  if(url.endsWith('/suite.mjs')){
    insert('host.browser=browser.version()','host.seedDelay='+delay+';')
    insert('await page.goto(',"await page.addInitScript({content:globalThis[Symbol.for('flight.survey-seed')](page,out)})\n    ")
  }else{
    insert('if(!armed||run.done)return','window.__surveySeed.before(f.survey,armed?.i);')
    insert('if(gl.isContextLost())','window.__surveySeed.after(f);')
  }
  return {...part,source}
}})
