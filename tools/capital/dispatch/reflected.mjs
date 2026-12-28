// Hosted Node 24 and Chromium. Use the drydock lenses and active bodies.
// node tools/capital/dispatch/reflected.mjs seatplan/live.json tools/capital/dispatch/drydock-snowport.json reflected.jpg
// The contact sheet isolates gallery light before the deferred environment,
// reflections, frost grading or haze. Use the same field poses for final art.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {Works,library,root} from '../terrace/load.mjs'
const [file,lenses,outfile]=process.argv.slice(2)
const text=file=>readFileSync(new URL(file,root),'utf8')
const data=JSON.parse(readFileSync(file,'utf8'))
const city=data.capital??data.site.capital
const theme=['alpine','badlands','ice'][city.gate[6]]
const plan=JSON.parse(readFileSync(lenses,'utf8'))
const {showroomPlan}=await library('showrooms/survey.ts')
const {soundings}=await library('showrooms/soundings.ts')
const {drawing}=await library('showrooms/stock.ts')
const {dais}=await library('showrooms/paving.ts')
const {explorer}=await library('products/explorers.ts')
const {station}=await library('fabric/local.ts')
const {exposure}=await library('showrooms/lights.ts')
const {response}=await library('../light/glsl.ts')
const {sites}=showroomPlan(city)
assert.equal(sites.length,3)
const shading=text('urban/daylight/shading.ts')
const begin=shading.indexOf('if(uv.y< -51.')
const end=shading.indexOf('if(art.y>=0.',begin)
assert(begin>0&&end>begin)
const branches=shading.slice(begin,end)
assert.match(branches,/if\(uv\.y< -43\./)
assert.match(branches,/max\(1\.,citySun\.w\)/)

// Audit every use, not just the new branch. A read of the entire vec4,
// an alternate swizzle or a second writer would invalidate this contract.
const paths=execFileSync('git',['grep','-l','-F','citySun','--','apps/web/src/sandbox/*.ts'],{
  cwd:new URL('../../../../',root),encoding:'utf8'
}).trim().split('\n')
const other=[],fourth=[],setters=[]
for(const path of paths){
  const name=path.slice('apps/web/src/sandbox/'.length)
  for(const line of text(name).split('\n')){
    if(!line.includes('citySun'))continue
    if(line.includes("updateFloat4('citySun'")){setters.push(name);continue}
    if(line.includes('citySun.w'))fourth.push(name)
    const uses=line.replaceAll(/\bcitySun\.(?:xyz|x|y|z|w)\b/g,'')
      .replaceAll(/['"]?citySun['"]?,\s*['"]?cityFrame['"]?/g,'')
    if(/\bcitySun\b/.test(uses))other.push([name,line])
  }
}
assert.deepEqual(fourth,['urban/daylight/shading.ts'])
assert.deepEqual(setters,['urban/daylight/contact.ts'])
assert.deepEqual(other,[])
const bind=text('urban/daylight/contact.ts')
assert.match(bind,/import \{ pipelineOf \} from '\.\.\/\.\.\/light\/pipeline'/)
assert.match(bind,/const scene = root\.getScene\(\)/)
assert.match(bind,/updateFloat4\('citySun', \.\.\.direction, pipelineOf\(scene\)\?\.frame\.kindled \?\? 1\)/)
assert.match(text('light/pipeline.ts'),/export const pipelineOf = \(scene: Scene\) => pipelines\.get\(scene\)/)
assert.match(text('light/passes.ts'),/unpack\(drawn\.rgb\)\*\(kind==4\?\.04:kindled\)/)
assert.match(text('light/haze.ts'),/kindled: Math\.pow\(lamp, 0\.6\)/)
console.log('citySun readers',paths.length,'w',fourth,'writer',setters)

// Preserve the former commissioning light and tint as a numerical
// reference. The old fragment path is still live on rooms and galleries.
function original(h,x,y,z,nx,up,nz,stock,maximum){
  const pg=h.id===3,arc=h.id===5
  const u=pg?x:z,v=pg?z:x,nu=pg?nx:nz,nv=pg?nz:nx
  const distance=pg?17.68:arc?17.23:16.67,reach=pg?14.23:arc?19.44:12.85
  const height=h.soffit-(pg?7.17:arc?10.91:6.59)-y-h.floor-.301
  const dv=Math.max(-reach,Math.min(v,reach))-v
  let light=0
  for(const s of [-1,1]){
    const delta=distance*s-u
    light+=Math.max(0,(delta*nu+height*up+dv*nv)/Math.sqrt(Math.max(1,delta*delta+height*height+dv*dv)))*(s<0?.451:.529)
    const arm=(pg?15.286:15.981)*s-u
    const side=arm*nu+(1.191-y)*up+dv*nv
    const r=arm*arm+(1.191-y)**2+dv*dv
    light+=Math.max(0,side)*.53/Math.sqrt(Math.max(1,r))/(1+r/157)
  }
  const rim=Math.min(1,Math.abs(nv)*.628+Math.max(0,nu)*.291)
  const shadow=Math.max(0,1-y*.39)
  const dark=stock===67||stock===71,lit=stock===65||stock===66
  const key=(.194+.771*light+.328*rim-.158*shadow)*(dark?.49:1)
  const lift=(1-maximum)*(dark?.071:lit?.451:.336)
  const paint=(.919+lift*(.47+light+.33*rim)+.078*rim-.23*shadow)*(stock===64?.944:1)
  return [-(pg?43:arc?44:45)-Math.max(.052,Math.min(.968,key)),paint]
}
const enc=data=>Buffer.from(data.buffer,data.byteOffset,data.byteLength).toString('base64')
function article({hall:h,lot},detail){
  const w=new Works(),d=drawing(w,theme,h,detail)
  // Keep a pre-existing vertex run in the same Works. Confirm that the
  // authoring call owns only the new range, even for a partial gallery.
  w.box(0x423c38,[0,h.floor-.25,0],[1,.5,1])
  const first=w.g.pos.length/3,startIndex=w.g.idx.length
  station(w,0,h.floor+dais,0,h.turn,()=>{
    explorer(w,theme,h.id,detail)
    if(h.id===3)soundings(d)
  })
  const {pos,norm,tint,uv,finish}=w.g.content()
  const before=Float64Array.from(uv),colors=Float64Array.from(tint)
  const time=performance.now()
  exposure(d,first,'article')
  const ms=performance.now()-time
  const n=pos.length/3,bank=h.id===3?0:h.id===5?1:2
  const threshold=v=>v< -51&&v> -52
  const normal=detail===2?new Float32Array((n-first)*14):null
  let eligible=0,lamps=0,tagged=0,peak=0,dark=0,stockSum=0,stockCount=0
  for(let i=0;i<n;i++){
    const j=3*i,k=2*i,f=i*4,m=finish[k+1],v=uv[k+1],mark=threshold(v)
    if(uv[k]!==before[k])throw Error('U was repurposed')
    if(i<first||m===70||before[k]>-.5||before[k+1]<-1.01){
      if(v!==before[k+1])throw Error('foreign tag touched at '+i)
    }else eligible++
    if(m===70)lamps++
    if(i<first)continue
    if(mark){
      const code=(-51-Math.fround(v))*3
      assert.equal(Math.floor(code),bank,'lamp bank lost during upload')
      const key=code-bank
      assert.ok(key>=.0559&&key<=.9621)
      peak=Math.max(peak,key)
      dark+=key<.19
      if(m===65||m===66){stockSum+=key;stockCount++}
      tagged++
    }
    for(let p=f;p<f+4;p++)if(tint[p]!==colors[p])throw Error('coating changed')
    if(!normal)continue
    const x=pos[j],y=pos[j+1]-h.floor,z=pos[j+2]
    const [legacy,paint]=original(h,x,y,z,norm[j],norm[j+1],norm[j+2],m,
      Math.max(tint[f],tint[f+1],tint[f+2]))
    normal.set([x,y,z,norm[j],norm[j+1],norm[j+2],tint[f],tint[f+1],tint[f+2],
      m,finish[k],mark?v:0,mark?legacy:0,mark?paint:1],(i-first)*14)
  }
  for(let j=startIndex;j<w.g.idx.length;j+=3){
    const a=w.g.idx[j],b=w.g.idx[j+1],c=w.g.idx[j+2]
    const mask=threshold(uv[2*a+1])
    assert.equal(mask,threshold(uv[2*b+1]),'split tag on triangle')
    assert.equal(mask,threshold(uv[2*c+1]),'split tag on triangle')
  }
  assert.ok(tagged>eligible*.6&&peak>.42&&dark/tagged>.005&&stockCount>0)
  console.log(h.id,theme,detail,{eligible,tagged,lamps,peak,dark:dark/tagged,alloyKey:stockSum/stockCount,ms})
  if(!normal)return
  const [x,z,,,y,,c,s]=lot
  const local=([u,a,v])=>[(u-x)*c-(v-z)*s,a-y-h.floor,(u-x)*s+(v-z)*c]
  const line=['pelagos','longarc','solstice'][bank]
  const shots=plan.filter(p=>p.name.includes(line)).map(({name,from,at,fov})=>({name,eye:local(from),target:local(at),fov}))
  return {normal:enc(normal),idx:enc(Uint32Array.from(w.g.idx.slice(startIndex),v=>v-first)),shots,bank}
}

const chromiumPath=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await chromiumPath.newPage()
  await page.evaluate(({branches,response,theme})=>{
    const W=492,H=277
    const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
    const view=canvas(W,H),sheet=canvas(2*W+30,5*(H+26)+38)
    const ctx=sheet.getContext('2d')
    ctx.fillStyle='#10151a';ctx.fillRect(0,0,sheet.width,sheet.height)
    ctx.fillStyle='#c7d0d5';ctx.font='13px monospace'
    ctx.fillText(theme+'  /  gallery radiance only, max gain • before',11,20)
    ctx.fillText('same exposure  /  corrected article light',W+21,20)
    const gl=view.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false})
    if(!gl)throw Error('WebGL2 required')
    gl.disable(gl.DITHER)
    const program=gl.createProgram()
    function attach(kind,source){
      const shader=gl.createShader(kind)
      gl.shaderSource(shader,`#version 300 es
        precision highp float;
        precision highp int;
        ${source}`)
      gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program,shader)
    }
    attach(gl.VERTEX_SHADER,`
      layout(location=0) in vec3 position;
      layout(location=1) in vec3 normal;
      layout(location=2) in vec3 tint;
      layout(location=3) in vec2 stock;
      layout(location=4) in vec3 marks;
      uniform vec3 eye,target;
      uniform float aperture;
      uniform bool legacy,strip;
      out vec3 vNormalW,viewRay,paint;
      out vec2 finish;
      out float tag;
      void main(){
        if(strip){
          // The lower left coupon is polished metal. Rows above it
          // change only roughness, then stock and occlusion.
          vec2 at=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
          gl_Position=vec4(at,.0,1.);
          vNormalW=vec3(.0,1.,.0);viewRay=vec3(.652,.758,.0);
          tag=-51.;finish=vec2(66.,.12);paint=vec3(.56);
        }else{
          vec3 front=normalize(target-eye);
          vec3 side=normalize(cross(vec3(0.,1.,0.),front)),up=cross(front,side);
          vec3 p=position-eye;
          float z=dot(front,p);
          float h=1./tan(.5*aperture);
          gl_Position=vec4(dot(side,p)*h*${H}./${W}.,dot(up,p)*h,1.00125*z-.1000625,z);
          viewRay=-p;
          vNormalW=normal;
          tag=legacy?marks.y:marks.x;
          paint=legacy?min(vec3(.974),tint*marks.z):tint;
          finish=stock;
        }
      }`)
    attach(gl.FRAGMENT_SHADER,`
      in vec3 vNormalW,viewRay,paint;
      in vec2 finish;
      in float tag;
      uniform vec4 citySun;
      uniform float bankId;
      uniform bool strip;
      out vec4 result;
      vec4 lumenBase,lumenMeta;
      ${response}
      void cityTop(vec2 uv,vec3 look,inout vec3 radiance){
        ${branches}
      }
      void main(){
        vec3 look=normalize(viewRay);
        vec3 base=pow(paint,vec3(2.2));
        int stock=int(floor(finish.x+.5));
        float metal=stock==65?.85:stock==66?.95:.0;
        float rough=finish.y,code=tag,ao=.941;
        if(strip){
          float column=gl_FragCoord.x/${W}.;
          float key=.057+.903*column;
          code=-51.-(bankId+key)/3.;
          float row=floor(gl_FragCoord.y*5./${H}.);
          metal=row<2.?.94:.0;
          rough=row<1.?.136:.764;
          if(row==3.)ao=.297;
          if(row==4.)base=vec3(.018);
        }
        lumenBase=vec4(sqrt(base),rough);
        lumenMeta=vec4(metal,1.,ao,1.);
        vec3 encoded=vec3(0.);
        cityTop(vec2(-1.,code),look,encoded);
        vec3 outputLight=citySun.w*unpack(encoded);
        if(any(isnan(outputLight))||any(isinf(outputLight))){
          result=vec4(1.,.0,1.,.0);
          return;
        }
        vec3 shown=pack(toneCurve(outputLight));
        result=vec4(shown,code< -43.?1.:.0);
      }`)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    const vertices=gl.createBuffer(),indices=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,vertices)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices)
    let offset=0
    ;[3,3,3,2,3].forEach((n,i)=>{
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,n,gl.FLOAT,false,56,offset)
      offset+=4*n
    })
    const u=name=>gl.getUniformLocation(program,name)
    const decode=str=>{
      const raw=atob(str),bytes=new Uint8Array(raw.length)
      for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i)
      return bytes
    }
    let index=0
    const read=()=>{
      const pixels=new Uint8Array(W*H*4)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      if(gl.getError())throw Error('WebGL draw failed')
      for(let i=0;i<pixels.length;i+=4)
        if(pixels[i]===255&&pixels[i+1]===0&&pixels[i+2]===255)throw Error('nonfinite gallery response')
      return pixels
    }
    const light=(p,i)=>(p[i]+2*p[i+1]+p[i+2])*.25
    const maximum=Math.pow(24,.6)
    const uniform=(gain,legacy,strip)=>{
      gl.uniform4f(u('citySun'),.1,.2,.4,gain)
      gl.uniform1i(u('legacy'),+legacy)
      gl.uniform1i(u('strip'),+strip)
    }
    globalThis.sheet=()=>sheet.toDataURL('image/jpeg',.957).split(',')[1]
    globalThis.inspect=({normal,idx,shots,bank})=>{
      const el=decode(idx),report=[]
      gl.bufferData(gl.ARRAY_BUFFER,decode(normal),gl.STREAM_DRAW)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,el,gl.STREAM_DRAW)
      gl.uniform1f(u('bankId'),bank)
      gl.disable(gl.DEPTH_TEST)
      // Use the actual active fragment block on an exact ramp of keys,
      // with the same exposure multiplier as the final shader.
      const coupon=gain=>{
        uniform(gain,false,true)
        gl.drawArrays(gl.TRIANGLES,0,3)
        return read()
      }
      const day=coupon(1),storm=coupon(2.479),dark=coupon(maximum)
      let maxDiff=0
      for(let i=0;i<day.length;i++)
        maxDiff=Math.max(maxDiff,Math.abs(day[i]-dark[i]),Math.abs(day[i]-storm[i]))
      function point(x,y){return light(day,(Math.floor(H*(y+.5)/5)*W+Math.floor(x*(W-1)))*4)}
      const sample=Array.from({length:5},(_,i)=>[point(.1,i),point(.5,i),point(.95,i)])
      if(maxDiff>1||sample.some(c=>c[0]>=c[1]||c[1]>=c[2]))throw Error('gain or monotonicity '+JSON.stringify({maxDiff,sample}))
      if(sample[0][2]<sample[1][2]+16||sample[2][2]<sample[3][2]+12||sample[4][2]>sample[2][2]*.52)
        throw Error('lost stock contrast '+JSON.stringify(sample))
      gl.enable(gl.DEPTH_TEST)
      for(const {name,eye,target,fov} of shots){
        const run=(gain,legacy,column)=>{
          gl.clearColor(.046,.061,.076,0)
          gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
          uniform(gain,legacy,false)
          gl.uniform3fv(u('eye'),eye)
          gl.uniform3fv(u('target'),target)
          gl.uniform1f(u('aperture'),fov)
          gl.drawElements(gl.TRIANGLES,el.byteLength/4,gl.UNSIGNED_INT,0)
          const pixels=read()
          if(column>=0){
            const x=10+column*(W+10),y=49+index*(H+26)
            ctx.fillText(name,x,y-5)
            ctx.drawImage(view,x,y)
          }
          return pixels
        }
        const before=run(maximum,true,0),after=run(maximum,false,1),plain=run(1,false,-1)
        index++
        let was=0,avg=0,q=0,n=0,hot=0,drift=0
        for(let i=0;i<after.length;i+=4){
          if(after[i+3]!==255)continue
          const value=light(after,i)
          n++;avg+=value;was+=light(before,i);q+=value*value
          drift=Math.max(drift,Math.abs(value-light(plain,i)))
          hot+=Number(value>222)
        }
        const sigma=Math.sqrt(Math.max(0,q/n-avg*avg/n/n))
        report.push({name,pixels:n,before:was/n,after:avg/n,sigma,hot,drift})
      }
      return {sample,maxDiff,report}
    }
  },{branches,response,theme})
  const reports=[]
  for(const site of sites){
    for(const lod of [0,1])article(site,lod)
    const geometry=article(site,2)
    const test=await page.evaluate(input=>globalThis.inspect(input),geometry)
    console.log('stock ramp',test.sample,'maximum drift',test.maxDiff)
    reports.push(...test.report)
  }
  if(outfile)writeFileSync(outfile,Buffer.from(await page.evaluate(()=>globalThis.sheet()),'base64'))
  console.table(reports)
  assert.equal(reports.length,plan.length)
  for(const r of reports){
    assert(r.pixels>9000,r.name+' field coverage')
    assert(r.after<r.before*.69&&r.hot<.01*r.pixels,r.name+' retained luminous wash')
    assert(r.sigma>4&&r.after>6,r.name+' lost surface detail')
    assert(r.drift<=1,r.name+' gain drift')
  }
}finally{
  await chromiumPath.close()
}
