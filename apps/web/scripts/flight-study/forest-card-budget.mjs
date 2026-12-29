// Disposable held forest camera. Use only in place of forest-depth-budget.
// CARD_CUT=outside node --import ./scripts/flight-study/forest-card-budget.mjs scripts/flight-study/hidden-cost.mjs BUILD forest NEWDIR --headed --settle --at 60 --rounds 6
// same copies every pick into the alternate VAO as a no-op control.
// outside, centres, before and final are cumulative ceilings. The latter
// two depend on a depth oracle. No feedback, readback, list preparation
// or upload is charged in the comparison. None belongs in the game.
import {registerHooks} from 'node:module'
import './forest-depth-budget.mjs'
import {forestProbe} from './forest-page.mjs'

// 0 keep, 1 outside one common clip plane, 2 no padded sample centre,
// 3 behind pre-canopy depth, 4 behind only the final opaque depth.
// The whole padded enclosing rectangle must be in front of the card,
// including empty corners and gaps between leaves. Ties stay in order.
export function cardClass(points,i,w,h,before,final){
  let mask=63,left=Infinity,right=-Infinity,low=Infinity,high=-Infinity,z0=Infinity,front=true
  for(let k=i;k<i+16;k+=4){
    const x=points[k],y=points[k+1],z=points[k+2],t=points[k+3]
    if(!Number.isFinite(x+y+z+t))throw Error('Invalid canopy position')
    const guard=t+1e-5*Math.max(1,Math.abs(t))
    mask&=(x>guard?1:0)|(x< -guard?2:0)|(y>guard?4:0)|(y< -guard?8:0)|
      (z>guard?16:0)|(z< -guard?32:0)
    if(t<=1e-4){front=false;continue}
    const px=(x/t+1)*w*.5,py=(y/t+1)*h*.5
    left=Math.min(left,px);right=Math.max(right,px)
    low=Math.min(low,py);high=Math.max(high,py)
    z0=Math.min(z0,(z/t+1)*.5)
  }
  if(mask)return 1
  if(!front)return 0
  const x0=Math.max(0,Math.ceil(left-.625)),x1=Math.min(w-1,Math.floor(right-.375))
  const y0=Math.max(0,Math.ceil(low-.625)),y1=Math.min(h-1,Math.floor(high-.375))
  if(x1<x0||y1<y0)return 2
  if(!(z0>0&&z0<=1))return 0
  const bound=z0-8*2**-24
  let prior=true,complete=true
  for(let y=y0;y<=y1;y++)for(let j=y*w+x0;j<=y*w+x1;j++){
    prior&&=before[j]<bound
    complete&&=final[j]<bound
    if(!prior&&!complete)return 0
  }
  return prior?3:4
}

function observePanels(){
  const api=WebGL2RenderingContext.prototype,source=api.shaderSource,attach=api.attachShader
  const stages=new WeakMap(),programs=window.__cardSources=new WeakMap()
  api.shaderSource=function(shader,text){
    if(text.includes('crownTree=crownBare'))stages.set(shader,text)
    return source.call(this,shader,text)
  }
  api.attachShader=function(p,shader){
    if(stages.has(shader))programs.set(p,stages.get(shader))
    return attach.call(this,p,shader)
  }
}

// Serialized with setup() and replay() from forest-page. Feedback is
// confined to the initial untimed draw. Keep the stock VAO untouched.
function panels(gl,report,w,h,cut,check,cardClass){
  const shader=gl.shaderSource,attach=gl.attachShader,programs=window.__cardSources
  const trace=report.canopyBudget={cut,programs:[],rows:[],samples:[]}
  const draws=[],limit=['same','outside','centres','before','final'].indexOf(cut)
  check(programs&&limit>=0,'Missing canopy study')
  // feedback helpers
  let index=0,trial=false,row
  function capture(p,args,pack){
    const [mode,count,type,offset,n]=args,v=programs.get(p)
    check(mode===gl.TRIANGLES&&count===6&&offset===0&&n>0&&
      (type===gl.UNSIGNED_SHORT||type===gl.UNSIGNED_INT)&&
      gl.getParameter(gl.CURRENT_PROGRAM)===p&&!gl.isEnabled(gl.RASTERIZER_DISCARD)&&
      !gl.isEnabled(gl.BLEND)&&!gl.isEnabled(gl.POLYGON_OFFSET_FILL)&&
      gl.getParameter(gl.DEPTH_RANGE).join()==='0,1'&&gl.getParameter(gl.DEPTH_FUNC)===gl.LEQUAL&&
      gl.getParameter(gl.DEPTH_WRITEMASK)&&gl.isEnabled(gl.DEPTH_TEST)&&
      !v.includes('gl_InstanceID')&&gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES)===2,'Unexpected canopy draw')
    const indices=type===gl.UNSIGNED_SHORT?new Uint16Array(6):new Uint32Array(6)
    gl.getBufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,indices)
    check(indices.join()==='0,1,2,0,2,3','Unexpected card indices')
    const vao=gl.getParameter(gl.VERTEX_ARRAY_BINDING),array=gl.getParameter(gl.ARRAY_BUFFER_BINDING)
    const element=gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING)
    const feedback=gl.getParameter(gl.TRANSFORM_FEEDBACK_BINDING),buffer=gl.getParameter(gl.TRANSFORM_FEEDBACK_BUFFER_BINDING)
    const attr=(name,size,step)=>{
      const i=gl.getAttribLocation(p,name),get=k=>gl.getVertexAttrib(i,k)
      check(i>=0&&get(gl.VERTEX_ATTRIB_ARRAY_ENABLED)&&!get(gl.VERTEX_ATTRIB_ARRAY_NORMALIZED)&&
        [0,size*4].includes(get(gl.VERTEX_ATTRIB_ARRAY_STRIDE))&&get(gl.VERTEX_ATTRIB_ARRAY_SIZE)===size&&
        get(gl.VERTEX_ATTRIB_ARRAY_DIVISOR)===step&&get(gl.VERTEX_ATTRIB_ARRAY_TYPE)===gl.FLOAT,'Unknown card input '+name)
      return {i,size,step,buffer:get(gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING),offset:gl.getVertexAttribOffset(i,gl.VERTEX_ATTRIB_ARRAY_POINTER)}
    }
    const position=attr('position',3,0),pick=attr('pick',1,1)
    const before=new Float32Array(w*h),ids=new Float32Array(n)
    pack(new Uint8Array(before.buffer))
    const panel=(input)=>{
      const privateVAO=gl.createVertexArray(),picks=gl.createBuffer()
      check(privateVAO&&picks,'Missing panel resources')
      gl.bindVertexArray(privateVAO)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,element)
      gl.bindBuffer(gl.ARRAY_BUFFER,picks)
      gl.bufferData(gl.ARRAY_BUFFER,input.byteLength?input:new Float32Array(1),gl.STATIC_DRAW)
      for(const {i,size,step,buffer,offset} of [position,{...pick,buffer:picks,offset:0}]){
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
        gl.enableVertexAttribArray(i)
        gl.vertexAttribPointer(i,size,gl.FLOAT,false,size*4,offset)
        gl.vertexAttribDivisor(i,step)
      }
      return {vao:privateVAO,n:input.length}
    }
    try{
      gl.bindBuffer(gl.ARRAY_BUFFER,pick.buffer)
      gl.getBufferSubData(gl.ARRAY_BUFFER,pick.offset,ids)
      check(ids.every(i=>Number.isSafeInteger(i)&&i>=0),'Invalid pick')
      const a=panel(ids),probe=setup(gl,p,{v,category:'Position'})
      check(probe.stride===4,'Unknown position layout')
      const points=replay(gl,probe,4,n)
      draws.push({p,a,points,ids,before,panel})
    }finally{
      gl.disable(gl.RASTERIZER_DISCARD)
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,feedback)
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,buffer)
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER,array)
      gl.useProgram(p)
    }
  }
  function finish(depth){
    check(draws.length,'No canopy in this held pose')
    const vao=gl.getParameter(gl.VERTEX_ARRAY_BINDING),array=gl.getParameter(gl.ARRAY_BUFFER_BINDING)
    const final=new Float32Array(depth.buffer)
    try{
      for(const d of draws){
        const keep=new Float32Array(d.ids.length),bins=[0,0,0,0,0]
        let n=0
        for(let i=0;i<d.ids.length;i++){
          const k=cardClass(d.points,16*i,w,h,d.before,final)
          bins[k]++
          if(!k||k>limit)keep[n++]=d.ids[i]
        }
        d.b=d.panel(keep.subarray(0,n))
        d.points=d.ids=d.before=null
        const [possible,outside,noCentres,behindBefore,behindFinalOnly]=bins
        trace.rows.push({stock:d.a.n,retained:n,possible,outside,noCentres,behindBefore,behindFinalOnly})
      }
    }finally{
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER,array)
    }
    if(limit===0)check(trace.rows.every(r=>r.retained===r.stock),'Control dropped canopy cards')
    else check(trace.rows.some(r=>r.retained<r.stock),'No removable cards')
  }
  return {
    has:p=>programs.has(p),capture,finish,
    begin(arm){index=0;trial=arm==='primed';trace.samples.push(row={arm,actualInstances:[]})},
    draw(raw,p,args,prior){
      const d=draws[index++]
      check(d&&d.p===p&&args[4]===d.a.n,'Canopy changed during hold')
      const selected=trial?d.b:d.a
      row.actualInstances.push(selected.n)
      gl.bindVertexArray(selected.vao)
      try{return raw.call(gl,args[0],args[1],args[2],args[3],selected.n)}
      finally{gl.bindVertexArray(prior)}
    },
    end(){check(index===draws.length,'Skipped canopy stream')}
  }
}

export function cardSource(name,source,cut='outside'){
  if(!['same','outside','centres','before','final'].includes(cut))throw Error('Unknown CARD_CUT')
  function change(from,to){
    if(source.split(from).length!==2)throw Error('Missing or ambiguous canopy hook '+from)
    source=source.replace(from,()=>to)
  }
  if(name==='hidden-cost.mjs'){
    const init='    await page.addInitScript({content:source(options,at,rounds)})'
    change(init,`    if(v.prepass)throw Error('No tile seed in a card comparison')
    await page.addInitScript(${observePanels})
${init}`)
    return source
  }
  const src=forestProbe.toString()
  function section(a,b){
    const first=src.indexOf(a),last=src.indexOf(b,first)
    if(first<0||last<first)throw Error('Forest probe changed at '+a)
    return src.slice(first,last)
  }
  const helpers=section('  function setup(gl','  // Eliminate height')+
    section('  function replay(gl','  glp.drawElementsInstanced=')
  const body=panels.toString().replace('// feedback helpers',()=>helpers)
  const tap="    tap('useProgram',value=>program=value)"
  change(tap,`    const cards=(${body})(gl,report,w,h,${JSON.stringify(cut)},check,${cardClass})
    let panelVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
    tap('bindVertexArray',value=>panelVAO=value)
${tap}`)
  // The original-argument gate still validates the complete Babylon
  // stream. Record actual submitted instance counts separately, below it.
  change('gl[name]=function(...args){observe(...args);return original.apply(this,args)}',`gl[name]=function(...args){
        observe(...args)
        if(name==='drawElementsInstanced'&&tracking&&cards.has(program)){
          if(!reference)return cards.draw(original,program,args,panelVAO)
          tracking=false
          try{cards.capture(program,args,pack)}finally{tracking=true}
        }
        return original.apply(this,args)
      }`)
  change('    read(original)','    read(original)\n    cards.finish(original[4])')
  change("kind:prepass?'paid-tiles':'perfect-depth'",cut==='same'?"kind:'same-cards'":"kind:'compacted-cards'")
  change("clear(!prepass&&!liveWalls&&arm==='primed')",'clear(false)\n      cards.begin(arm)')
  change('      const expected=ordinary.slice()','      cards.end()\n      const expected=ordinary.slice()')
  return source
}

const targets=new Map(['hidden-cost.mjs','hidden-page.mjs'].map(name=>[new URL(name,import.meta.url).href,name]))
registerHooks({load(url,context,next){
  const result=next(url,context),name=targets.get(url)
  if(!name)return result
  return {...result,source:cardSource(name,Buffer.from(result.source).toString(),process.env.CARD_CUT)}
}})
