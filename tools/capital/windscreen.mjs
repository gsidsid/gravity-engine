// Hosted camera adapter only. Preserve the original route, dynamic selection,
// draw and exported image. Use on the OUT file from coachdepth.mjs:
// node windscreen.mjs depthfield.mjs windfield.mjs
// PICK=coach-cab OBSERVER=1 PREFETCH=1 MODEL_LOG=1 SETTLE=1 node windfield.mjs snowport snowport
// The driver's pane is the same model in all three cities. The calibrated
// Frost pixel coordinates also have local-frame probes for the other two.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const [source,destination]=process.argv.slice(2)
if(!source||!destination||resolve(source)===resolve(destination))throw Error('Specify depthfield input and separate output')
let field=readFileSync(source,'utf8')
function replace(anchor,value){
  if(field.split(anchor).length!==2)throw Error('Unrecognized coachdepth seam '+anchor)
  field=field.replace(anchor,()=>value)
}

// Reproject the exact submitted carriage triangles with the same one-bend
// pose as the shader. Retain the nearest non-laminate surface along each
// requested ray as well as the expected glass. No engine edits or retiming.
function chartScreen(proof,chosen,bends){
  const {gpu}=proof,[u,v,W,H]=gpu.viewport
  const dots=[],round=p=>p.map(a=>+a.toFixed(6))
  function probe(id,x,y){
    x=Math.floor(x);y=Math.floor(y)
    if(x>=u&&x<u+W&&y>=v&&y<v+H)dots.push({id,dot:[x,y]})
  }
  if(proof.id===0&&Math.abs(proof.eye[0]-1.618)<.002){
    for(const [id,x,y]of [
      ['right-dark',686,267],['right-high',722,240],['right-tip',644,298],
      ['right-above',686,233],['right-below',686,304],
      ['left-dark',490,307],['left-above',490,286],['left-below',490,324]
    ])probe(id,u+W*x/1152,v+H-1-H*y/648)
  }
  for(const s of [-1,1])for(const [i,a,b]of [[0,.493,2.866],[1,1.215,3.194],[2,1.576,3.652]]){
    const p=[s*a,b,13.807+.041*Math.SQRT2-b]
    const [x,y,,k]=bends(p)[1]
    if(k>.14)probe(s+'-pane-'+i,u+W*.5*(1+x/k),v+H*.5*(1+y/k))
  }
  const indices=chosen.getIndices()
  const pos=chosen.getVerticesData('position'),uv=chosen.getVerticesData('uv')
  const projected=new Map()
  function screen(i){
    if(projected.has(i))return projected.get(i)
    const j=i*3
    const point=[pos[j],pos[j+1],pos[j+2]],clip=bends(point)[1],w=clip[3]
    const x=u+W*.5*(1+clip[0]/w),y=v+H*.5*(1+clip[1]/w)
    const out={x,y,w,point,uv:[uv[2*i],uv[2*i+1]]}
    projected.set(i,out)
    return out
  }
  const span=(p,q,r)=>(p.x-r.x)*(q.y-r.y)-(p.y-r.y)*(q.x-r.x)
  for(let k=0;k<indices.length;k+=3){
    const i=indices[k],j=indices[k+1],h=indices[k+2]
    if(Math.max(pos[i*3+2],pos[j*3+2],pos[h*3+2])<7.8)continue
    const a=screen(i),b=screen(j),c=screen(h)
    if(Math.min(a.w,b.w,c.w)<.06)continue
    const area=span(a,b,c)
    if(area>=-1e-7)continue
    const kind=[a,b,c].every(q=>q.uv[0]>.984375&&q.uv[0]<.98828125&&q.uv[1]<-10&&q.uv[1]>-11)?'glass':'opaque'
    for(const t of dots){
      const p={x:t.dot[0]+.5,y:t.dot[1]+.5}
      const A=span(b,c,p)/area,B=span(c,a,p)/area,C=1-A-B
      if(Math.min(A,B,C)<-1e-6)continue
      const metres=1/(A/a.w+B/b.w+C/c.w)
      if(t[kind]&&t[kind].metres<=metres)continue
      const project=key=>round(a[key].map((q,o)=>metres*(A*q/a.w+B*b[key][o]/b.w+C*c[key][o]/c.w)))
      t[kind]={index:k,metres,uv:project('uv'),point:project('point')}
    }
  }
  return dots
}

// Read HDR or normalized colour attachment zero under its own native
// WebGL2 readable format. The standard sampler saves/restores GL state.
function colour(gl){
  gl.readBuffer(gl.COLOR_ATTACHMENT0)
  const format=gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_FORMAT)
  const type=gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE)
  const data=type===gl.UNSIGNED_BYTE?new Uint8Array(4):type===gl.FLOAT?new Float32Array(4):
    type===gl.HALF_FLOAT?new Uint16Array(4):null
  if(!data||format!==gl.RGBA)return {format,type}
  return {format,type,data}
}

// Snapshot the *finished* canvas before the normal field transfer.
// All taps are rounded in framebuffer space, including scaled viewports.
function display(gl,gpu,dots){
  const canvas=document.createElement('canvas')
  const [x,y,w,h]=gpu.viewport
  canvas.width=gl.drawingBufferWidth;canvas.height=gl.drawingBufferHeight
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(gl.canvas,0,0)
  const result=[]
  for(const {id,dot}of dots){
    const a=Math.floor((dot[0]-x+.5)*canvas.width/w)
    const b=canvas.height-1-Math.floor((dot[1]-y+.5)*canvas.height/h)
    const tile=ctx.getImageData(a-2,b-2,5,5).data
    const rgb=Array.from(tile.slice(48,51))
    let dark=0
    for(let i=0;i<tile.length;i+=4)if(Math.max(tile[i],tile[i+1],tile[i+2])<33)dark++
    result.push({id,pixel:[a,b],rgb,dark})
  }
  return result
}
const sampler='function sample(gl,fbo,dot,project){'
replace(sampler,chartScreen.toString()+'\n  '+colour.toString()+'\n  '+display.toString()+'\n  '+sampler)
const attachment='const att=field=>gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,gl.DEPTH_ATTACHMENT,field)'
replace(attachment,`if(gl.getFramebufferAttachmentParameter(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE)!==gl.NONE){
        const a=colour(gl)
        if(a.data){
          gl.readPixels(...dot,1,1,a.format,a.type,a.data)
          result.radiance=Array.from(a.data)
        }
        result.radianceType=a.type
      }
      `+attachment)
const inspection='const inspect=()=>sample(gl,fbo,choice.dot,choice)'
replace(inspection,inspection+`
    const cab=proof.id===0&&proof.detail===2
    const readScreen=()=>depth.chart.map(({id,dot,glass,opaque})=>{
      const s=sample(gl,fbo,dot,choice)
      return {id,glassGap:glass?s.metres-glass.metres:null,
        shellGap:opaque?s.metres-opaque.metres:null,...s}
    })`)
const commit="stage('after',inspect)"
replace(commit,commit+`
      if(cab){
        stage('chart',()=>chartScreen(proof,chosen,bends))
        if(Array.isArray(depth.chart))stage('atDraw',readScreen)
      }`)
const finished="if(!depth.pending)stage('completed',inspect)"
replace(finished,finished+`
      if(!depth.pending&&cab&&Array.isArray(depth.chart)){
        stage('atFinish',readScreen)
        stage('display',()=>display(gl,proof.gpu,depth.chart))
      }`)
writeFileSync(destination,field)

