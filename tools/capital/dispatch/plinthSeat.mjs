// Hosted, Node 24. Rebuild the geometry depth of flight 254, with the
// production GT and analytical tyre draw, plus the actual lighting kernels.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
const {streetRelief}=await library('roadlights/streetReturn.ts')
const {contactFragment}=await library('mobility/motor/contactShader.ts')
const {camera}=await library('../light/glsl.ts')
const {fleet,spec,rolling,axles}=await library('../urban/fleet.ts')
const {steerLock}=await library('../motorpool/chassis.ts')
const {coupeHalf}=await library('mobility/workshop/coupePlan.ts')
const draw=new Works()
fleet(draw,'alpine',17,2)
const {pos,norm,tint,idx}=draw.g
const body=[spec[0][1]/2,coupeHalf,rolling[0][1],rolling[0][0]]
const stations=[...axles[0],axles[0][1],0]
const views=[
  ['liftback',[-2.792,1.834,-4.26],[0,.738,-.152],.792],
  ['side',[-3.918,.831,-.178],[0,.653,0],.902],
  ['stand',[2.346,1.277,4.049],[0,.613,.163],.831],
  ['contact',[2.081,.213,1.152],[.751,.332,1.435],.728],
]
const sole=contactFragment(Math.tan(steerLock)).replaceAll('varying ','')
  .replace('void main(){','float tyre(){').replace('gl_FragColor=vec4(.009,.012,.016,amount*fade);','return amount*fade;')
const depth=camera.slice(0,camera.indexOf('vec3 octDecode('))
const field=streetRelief.slice(streetRelief.indexOf('float streetContact('))
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  const {results,png}=await page.evaluate(probe,{pos,norm,tint,idx,views,sole,depth,field,body,stations})
  writeFileSync('plinthSeat.png',Buffer.from(png,'base64'))
  writeFileSync('plinthSeat.json',JSON.stringify(results,null,2))
  console.log(results)
  for(const r of results){
    assert.equal(r.staticDiff,0,'changed unmarked surfaces')
    assert.equal(r.bright,0,'negative or unstable attenuation')
    assert.equal(r.damage,0,'gap at projected tread or sill')
    assert.equal(r.floorFaults,0,'gap at visible floor')
    assert(r.residual<9,'deck lift displaced the visible contact')
    assert(r.opaque>0,'missing analytical contact')
    assert(r.drift<=1,'unstable static sample')
  }
  const over=results[0]
  assert(over.before>30,'could not reproduce stepped shadow')
  assert(over.after<.12*over.before,'contours still visible')
  assert(over.maxNew<=.08&&over.maxOld>.08,'lost broad contact')
  assert(results.some(r=>r.axlePixels>100),'missing tyre bearing')
  assert(results.reduce((n,r)=>n+r.deckSamples,0)>100,'missing deck shadow')
  assert(results.reduce((n,r)=>n+r.sillSamples,0)>100,'missing sill shadow')
}finally{await browser.close()}

function probe({pos,norm,tint,idx,views,sole,depth,field,body,stations}){
  const w=1360,h=765,base=document.createElement('canvas')
  base.width=w;base.height=h
  const gl=base.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,alpha:true,premultipliedAlpha:false})
  if(!gl)throw Error('WebGL2')
  gl.disable(gl.DITHER)
  const header='#version 300 es\nprecision highp float;precision highp sampler2D;\n'
  const program=(v,f)=>{
    const p=gl.createProgram()
    for(const [kind,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
      const s=gl.createShader(kind)
      gl.shaderSource(s,header+src);gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
      gl.attachShader(p,s)
    }
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    return p
  }
  const geometry=program([
    'layout(location=0) in vec3 vertex;layout(location=1) in vec3 normal;layout(location=2) in vec4 tint;',
    'uniform mat4 observer;uniform vec2 clip; uniform vec4 lens; out vec3 paint;',
    'void main(){ vec3 p=transpose(mat3(observer))*(vertex-observer[3].xyz);',
    'float z=-p.z,n=clip.x,f=clip.y; gl_Position=vec4(p.xy/lens.xy,((f+n)*z-2.*n*f)/(f-n),z);',
    'paint=.013+tint.rgb*(.54+.52*dot(normal,normalize(vec3(.14,.64,-.57))));}'
  ].join('\n'),'uniform float marker;in vec3 paint;out vec4 col;void main(){col=vec4(paint,marker/255.);}')
  const readout=program(
    'void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}',
    ['uniform sampler2D surfaceMeta,depthMap;uniform vec2 full;uniform vec4 hull,axle;out vec4 result;',
      depth,field,sole,
      'void main(){ivec2 q=ivec2(gl_FragCoord.xy);vec4 m=texelFetch(surfaceMeta,q,0);',
      'float z=metres(texelFetch(depthMap,q,0).r);vec3 p=worldAt(gl_FragCoord.xy/full,z);',
      'vec3 foot=observer[3].xyz;float k=(foot.y-.008)/max(.0001,foot.y-p.y);',
      'localPoint=mix(foot.xz,p.xz,k);depth=z;body=hull;steering=axle;',
      'float ao=tyre();int code=int(m.a*255.+.5);',
      'if(code!=7){result=vec4(m.rgb,0.);return;}',
      'float old=streetContact(q,vec3(0,1,0),z);',
      'float next=streetContact(q,vec3(0,1,0),z,code,surfaceMeta);',
      'result=vec4(old,next,ao,1.);}'
    ].join('\n'))
  const fb=gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
  const tex=(unit,attach,internal,format,type)=>{
    const t=gl.createTexture()
    gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t)
    gl.texImage2D(gl.TEXTURE_2D,0,internal,w,h,0,format,type,null)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,attach,gl.TEXTURE_2D,t,0)
  }
  tex(0,gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT)
  tex(1,gl.COLOR_ATTACHMENT0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE)
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('depth target')
  const batch=(points,normals,paint,indices)=>{
    const vao=gl.createVertexArray()
    gl.bindVertexArray(vao)
    for(const [i,data] of [points,normals,paint].entries()){
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW)
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,i===2?4:3,gl.FLOAT,false,0,0)
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(indices),gl.STATIC_DRAW)
    return marker=>{
      gl.bindVertexArray(vao)
      gl.uniform1f(gl.getUniformLocation(geometry,'marker'),marker)
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0)
    }
  }
  // Lower bound independent of perspective. The tray reaches through
  // the axle centre. The lifted contact draw cannot leave the true
  // ground footprint brighter than the tray plus this much penumbra.
  function minimumAt(tread,u,z,dx,dz){
    const smooth=(l,h,x)=>{
      const t=Math.max(0,Math.min(1,(x-l)/(h-l)))
      return t*t*(3-2*t)
    }
    const x=Math.abs(u)+Math.abs(dx),y=Math.abs(z)+Math.abs(dz),r=body[3]
    const edge=x+.29-body[0]+.067
    const skirt=.706*(1-smooth(-.105,.563,edge))*(1-.29*smooth(body[1]-.865,body[1]+.13,y))
    if(!tread)return skirt
    const toe=Math.max(0,.065+Math.abs(dx)-.213*r)
    const roll=Math.max(0,.042+Math.abs(dz)-.087*r)
    const foot=1-smooth(.011,.488*r,Math.hypot(1.34*toe,.73*roll))
    return skirt+(1-skirt)*.318*foot
  }
  const floor=batch([-24,0,-24,24,0,-24,24,0,24,-24,0,24],Array(4).fill([0,1,0]).flat(),
    Array(16).fill(1),[0,2,1,0,3,2])
  const car=batch(pos,norm,tint,idx)
  const unit=a=>a.map(x=>x/Math.hypot(...a))
  const sub=(a,b)=>a.map((x,i)=>x-b[i])
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const out=document.createElement('canvas'),image=document.createElement('canvas')
  out.width=2*896;out.height=views.length*504
  image.width=w;image.height=h
  const ctx=out.getContext('2d'),src=image.getContext('2d'),results=[]
  ctx.imageSmoothingQuality='high'
  for(const [j,[view,eye,aim,fov]] of views.entries()){
    const forward=unit(sub(aim,eye)),right=unit(cross(forward,[0,1,0])),up=unit(cross(right,forward))
    const matrix=[...right,0,...up,0,...forward.map(v=>-v),0,...eye,1]
    const ly=Math.tan(fov*.5),lens=[ly*w/h,ly,0,0]
    function bind(p){
      gl.useProgram(p)
      gl.uniform4fv(gl.getUniformLocation(p,'lens'),lens)
      gl.uniform2f(gl.getUniformLocation(p,'clip'),.04,530000)
      gl.uniformMatrix4fv(gl.getUniformLocation(p,'observer'),false,matrix)
    }
    const draw=marker=>{
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
      gl.enable(gl.DEPTH_TEST);gl.clearColor(.56,.59,.61,0)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      bind(geometry);floor(7);car(marker)
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST)
      bind(readout)
      const u=k=>gl.getUniformLocation(readout,k)
      gl.uniform2f(u('full'),w,h);gl.uniform1i(u('depthMap'),0);gl.uniform1i(u('surfaceMeta'),1)
      gl.uniform4fv(u('hull'),body);gl.uniform4fv(u('axle'),stations);gl.uniform1f(u('air'),0)
      gl.drawArrays(gl.TRIANGLES,0,3)
      const data=new Uint8Array(w*h*4)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data)
      if(gl.getError()!==0)throw Error('readback')
      return data
    }
    const a=draw(255),s=draw(249),b=draw(255)
    const plates=[ctx.createImageData(w,h),ctx.createImageData(w,h)]
    let before=0,after=0,staticDiff=0,bright=0,damage=0,drift=0,opaque=0,axlePixels=0,maxOld=0,maxNew=0
    let floorFaults=0,deckSamples=0,sillSamples=0,priorMismatch=0
    let minFloor=255,shift=0,residual=0
    const first=Array(w).fill(-1)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=4*(y*w+x)
      if(a[i+3]===0&&first[x]===-1)first[x]=y
    }
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=4*(y*w+x),k=4*((h-1-y)*w+x)
      const deck=a[i+3]===255
      if(deck){
        staticDiff+=Math.abs(s[i]-s[i+1])
        drift=Math.max(drift,Math.abs(a[i+1]-b[i+1]))
        if(a[i+1]<a[i])bright++
        const tx=(x+.5-w*.5)*2*ly/h,ty=(y+.5-h*.5)*2*ly/h
        const ray=u=>forward[u]+right[u]*tx+up[u]*ty
        const d=-eye[1]/ray(1)
        const u=eye[0]+d*ray(0),z=eye[2]+d*ray(2)
        // The visible floor and the anti-z-fight tyre draw are 8 mm
        // apart. A close grazing camera resolves both intersections.
        // Test each under the ray landing there, plus a conservative
        // lower bound at the actual, unshifted ground bearing.
        const axleDist=t=>Math.min(Math.abs(stations[0]-t),Math.abs(stations[1]-t))
        const rim=t=>Math.abs(Math.abs(t)-body[2])
        const near=axleDist(z),oldTread=near<.042&&rim(u)<.065
        const oldSill=Math.abs(u)<.695&&Math.abs(z)<1.22
        const move=.008/ray(1)
        const dx=ray(0)*move,dz=ray(2)*move,shoeX=u+dx,shoeZ=z+dz
        const tread=axleDist(shoeZ)<.042&&rim(shoeX)<.065
        const sill=Math.abs(shoeX)<.695&&Math.abs(shoeZ)<1.22
        const value=a[i+2]
        if(value>87)opaque++
        if(oldSill&&value<129||oldTread&&value<184)priorMismatch++
        if(sill)sillSamples++
        if(sill&&value<129||tread&&value<184)damage++
        if(oldSill||oldTread){
          deckSamples++
          const floorLight=minimumAt(oldTread,u,z,dx,dz)
          if(value+1<255*floorLight)floorFaults++
          minFloor=Math.min(minFloor,value)
          shift=Math.max(shift,Math.hypot(dx,dz))
          // Project the physical contact, then its point on the
          // raised footprint. Matches the independent soleSight camera.
          const f=d+.008*forward[1]
          const gx=.008*(right[1]-tx*forward[1])/f
          const gy=.008*(up[1]-ty*forward[1])/f
          residual=Math.max(residual,Math.hypot(gx,gy)*h/(2*ly))
        }
        if(near<.34&&Math.abs(Math.abs(u)-body[2])<.15&&a[i+2]>118)axlePixels++
        const distance=first[x]-y
        if(near>.312&&distance>=4&&distance<=46&&a[i+4*w+3]===255){
          const v=Math.abs(a[i]-a[i+4*w]),e=Math.abs(a[i+1]-a[i+4*w+1])
          if(v>=6)before++
          if(e>=6)after++
          maxOld=Math.max(maxOld,v/255);maxNew=Math.max(maxNew,e/255)
        }
      }
      for(let side=0;side<2;side++){
        const data=plates[side].data
        if(!deck){data[k]=a[i];data[k+1]=a[i+1];data[k+2]=a[i+2]}
        else {
          const field=a[i+side]/255,shoe=a[i+2]/255
          const level=field*(1.-shoe)
          data[k]=13+183*level;data[k+1]=15+190*level;data[k+2]=19+182*level
        }
        data[k+3]=255
      }
    }
    for(const [side,plate] of plates.entries()){
      src.putImageData(plate,0,0)
      ctx.drawImage(image,side*896,j*504,896,504)
    }
    results.push({view,before,after,staticDiff,drift,bright,damage,opaque,axlePixels,maxOld,maxNew,
      deckSamples,sillSamples,floorFaults,priorMismatch,shiftMM:shift*1000,residual,minFloor})
  }
  return {png:out.toDataURL().split(',')[1],results}
}
