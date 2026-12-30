// Hosted. One paired material sheet at the projected widths in the
// Copper 13155/5512 flights. The shader uses the real plant chart, dust
// parameters and pigment floor, then a fixed sun/sky for controlled A/B.
// No atmospheric grading or shadows from neighbouring buildings.
import { registerHooks } from 'node:module'
import { readFileSync,writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'
import { Works,library,root } from '../terrace/load.mjs'
const src=rel=>readFileSync(new URL(rel,root),'utf8')
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i);return s.slice(i,j)}
const lap='citykit/landscape/',tree=new URL(lap+'coppice.ts',root).href
const bed=new URL(lap+'groundworks.ts',root).href
const shots=[]
let plot
globalThis.recordCoppice=(w,...args)=>{shots.push({plot,args})}
const hook=registerHooks({load(url,ctx,next){
  const result=next(url,ctx)
  if(url===tree+'?old'){
    const file=src(lap+'coppice.ts')
    const active=cut(file,'  // Copper acacias','  [0x1e2b26')
    const control='  [0x302f23,0x414736,0x5a6443,0x788252,0x979663],\n  [0x2a3125,0x3a4935,0x536543,0x768556,0x9a9c68],\n  [0x363326,0x494a33,0x676740,0x858153,0x999267],\n'
    const clean=file.replace(active,control).replace('*(c.exposure??1)','')
    assert.ok(!clean.includes('*(c.exposure??1)')&&clean.includes('0x979663'))
    return {...result,source:clean}
  }
  if(url===bed) {
    const file=src(lap+'groundworks.ts')
    const builder=file.replace('()=>coppice(w,','()=>globalThis.recordCoppice(w,')
    assert.notEqual(file,builder)
    return {...result,source:builder}
  }
  return result
}})
const {backlots}=await library('landscape/backlots.ts')
const {coppice}=await library('landscape/coppice.ts')
const {coppice:previous}=await library('landscape/coppice.ts?old')
hook.deregister()
const stock=backlots('badlands')
for(plot of [0,1,2,3,5,9,10,11]){
  stock[plot].far(new Works())
  stock[plot].build(new Works(),false)
}
delete globalThis.recordCoppice
const seeds=[...new Set(shots.map(s=>s.args[5]))]
assert.ok(seeds.length>=14&&shots.length===2*seeds.length)
const {prepareWorks}=await library('../port/prepared.ts')
const {finish}=await library('../view/slices.ts')
const encode=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
const models=[]
let compared=0
for(const {plot,args} of shots){
  const [theme,l,x,y,z,seed]=args
  assert.equal(theme,'badlands')
  const build=draw=>{const w=new Works();draw(w,...args);return finish(prepareWorks(w,false,true))}
  const a=build(previous),b=build(coppice)
  assert.deepEqual(b.panel,a.panel)
  for(const key of ['uv','indices','position','normal'])assert.deepEqual(b.data[key],a.data[key])
  const {uv,indices,position,normal,color}=b.data
  const out=new Float32Array(16*uv.length/2)
  let changed=0
  for(let i=0;i<uv.length/2;i++){
    out.set([position[3*i]-x,position[3*i+1]-y,position[3*i+2]-z],i*16)
    out.set(normal.subarray(3*i,3*i+3),i*16+3)
    out.set(color.subarray(4*i,4*i+3),i*16+6)
    out.set(a.data.color.subarray(4*i,4*i+3),i*16+9)
    out.set(uv.subarray(2*i,2*i+2),i*16+12)
    out.set(b.panel.subarray(4*i+2,4*i+4),i*16+14)
    const pair=out.subarray(i*16+6,i*16+12)
    if(pair[0]!==pair[3]||pair[1]!==pair[4]||pair[2]!==pair[5]){
      assert.ok(uv[2*i]<.102&&uv[2*i+1]<-61.6&&uv[2*i+1]>-62)
      changed++
    }
    compared++
  }
  assert.ok(changed>290&&indices instanceof Uint16Array)
  models.push({l,seed,plot,row:seeds.indexOf(seed),vertices:encode(out),indices:encode(indices)})
}
console.log({seeds,compared,draws:shots.length})
const {botanicalSubstrate:substrate,botanicalFinish:relief}=await library('arboretum/finish.ts')
const port=src('light/port.ts'),weather=src('port/weathering.ts')
const noise=cut(weather,'float siteHash(vec2','\x60')+'\n'+cut(weather,'float siteBand(','vec2 siteWind(')+cut(port,'float lumenHash(vec2','void lumenTap(')
const residue=cut(src('port/stockShader.ts'),'  float exposure=.18,ice=0.;','\x60')
const floor=cut(port,'  if(kindOut<1.5)albedo+=','  // Keep the ordinary')
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try {
  const page=await browser.newPage()
  const response=await page.evaluate(({models,seeds,substrate,relief,noise,residue,floor})=>{
    const W=64,H=50
    function slate(width,height){
      const c=document.createElement('canvas');c.width=width;c.height=height;return c
    }
    const cell=slate(W,H)
    const gl=cell.getContext('webgl2',{preserveDrawingBuffer:true,alpha:true,premultipliedAlpha:false,antialias:false})
    gl.disable(gl.DITHER)
    const require=(q,msg)=>{if(!q)throw Error(msg)}
    const pre='#version 300 es\nprecision highp float;\nprecision highp int;\n'
    const shader=(source,stage)=>{
      const item=gl.createShader(stage);gl.shaderSource(item,source);gl.compileShader(item)
      if(!gl.getShaderParameter(item,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(item)+' '+source)
      return item
    }
    const program=gl.createProgram()
    const vs=pre+`
      layout(location=0)in vec3 p;
      layout(location=1)in vec3 n;
      layout(location=2)in vec3 fresh;
      layout(location=3)in vec3 oldPaint;
      layout(location=4)in vec2 uv;
      layout(location=5)in vec2 panel;
      uniform bool activePaint;
      uniform float zoom,angle;
      out vec3 pt,normal,tint;
      out vec2 st,coat;
      void main(){
        pt=p;normal=n;tint=activePaint?fresh:oldPaint;st=uv;coat=panel;
        vec3 d=vec3(cos(angle),0.,sin(angle)),u=vec3(-d.z,0.,d.x);
        vec3 q=p-vec3(0.,4.4,0.);
        vec2 a=vec2(dot(q,u),q.y*.752-dot(q,d)*.659);
        gl_Position=vec4(a*zoom*vec2(2./64.,2./50.),-(q.y*.659+dot(q,d)*.752)*.093,1.);
      }`
    const fs=pre+'#define PORT_FACE\n#define DIFFUSE\n#define THIN_INSTANCES\n#define CITY_COVER\n'+noise+`
      in vec3 pt,normal,tint;
      in vec2 st,coat;
      out vec4 rgb;
      uniform float intensity;
      struct Surface {float height;};
      void main(){
        vec2 vDiffuseUV=st,duv=dFdx(st),duw=dFdy(st);
        vec3 dpx=dFdx(pt),dpy=dFdy(pt),siteP=pt,up=normalize(normal);
        float stockRough=coat.y,rough=stockRough,finishMix=.96,metal=0.,ao=1.;
        vec3 bump=vec3(0.),albedo=pow(tint,vec3(2.2));
        int stock=int(floor(coat.x+.5));
        if(stock==74){
${substrate}
}
        ${relief}
        vec4 portDust=vec4(.663,.436,.237,.317);
        Surface skin=Surface(.5);
        vec3 glow=vec3(0.);
        float heated=0.,ground=0.,minimumPaint=.025,kindOut=1.;
        {
${residue}
}
        ${floor}
        vec3 N=normalize(up+bump);
        vec3 sky=vec3(.518,.623,.746)*(.72+.22*N.y);
        float sun=clamp(dot(N,normalize(vec3(.529,.693,.473))),0.,1.);
        vec3 light=sky+intensity*sun*vec3(1.056,1.,.828);
        bool leaf=st.y< -61.6&&st.y> -62.;
        rgb=vec4(pow(max(vec3(0.),albedo*light),vec3(.45454545)),leaf?1.:.5);
      }`
    gl.attachShader(program,shader(vs,gl.VERTEX_SHADER))
    gl.attachShader(program,shader(fs,gl.FRAGMENT_SHADER))
    gl.linkProgram(program)
    require(gl.getProgramParameter(program,gl.LINK_STATUS),gl.getProgramInfoLog(program))
    gl.useProgram(program)
    const from64=text=>Uint8Array.from(atob(text),s=>s.charCodeAt(0)).buffer
    const uniform=k=>gl.getUniformLocation(program,k)
    const names=['14 px','24 px','40 px','24 low sun','24 mid']
    const sheet=slate(115+names.length*(2*W+8),H*seeds.length+26)
    const g=sheet.getContext('2d')
    g.fillStyle='#41302a';g.fillRect(0,0,sheet.width,sheet.height)
    g.fillStyle='#ddc4a7';g.font='12px sans-serif'
    for(const [i,title] of names.entries())g.fillText(title,116+i*(2*W+8),17)
    const buffer=gl.createBuffer(),order=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,order)
    gl.enable(gl.DEPTH_TEST)
    gl.viewport(0,0,W,H)
    const pairs=[]
    for(const model of models){
      const {row,plot,seed,l}=model
      const indices=new Uint16Array(from64(model.indices))
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(from64(model.vertices)),gl.STATIC_DRAW)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
      let at=0
      for(const [i,size] of [3,3,3,3,2,2].entries()){
        gl.vertexAttribPointer(i,size,gl.FLOAT,false,64,at)
        gl.enableVertexAttribArray(i);at+=4*size
      }
      if(!l){
        g.fillStyle='#ddc4a7'
        g.fillText('W'+plot+' / '+seed,6,26+(row+.58)*H)
      }
      for(const col of l?[4]:[0,1,2,3]){
        const samples=[]
        for(const [k,paint] of ['v4','new'].entries()){
          gl.uniform1i(uniform('activePaint'),k)
          gl.uniform1f(uniform('intensity'),col===3?.48:2.64)
          gl.uniform1f(uniform('zoom'),[1.4,2.4,4.,2.4,2.4][col])
          gl.uniform1f(uniform('angle'),row*2.39996323)
          gl.clearColor(.512,.367,.291,0)
          gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
          gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0)
          require(gl.getError()===gl.NO_ERROR,'render failed')
          const p=new Uint8Array(4*W*H)
          gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,p)
          const tone=[],green=[]
          const cellImage=g.createImageData(W,H)
          for(let y=0;y<H;y++)for(let x=0;x<W;x++){
            const a=(x+y*W)*4,b=(x+(H-1-y)*W)*4
            if(p[a+3]>245){
              tone.push(.3*p[a]+.6*p[a+1]+.1*p[a+2])
              green.push(p[a+1]-.5*(p[a]+p[a+2]))
            }
            cellImage.data.set([p[a],p[a+1],p[a+2],255],b)
          }
          g.putImageData(cellImage,115+col*(2*W+8)+k*W,26+row*H)
          require(tone.length>18,'missing canopy '+JSON.stringify({seed,plot,l,col}))
          const mean=a=>a.reduce((s,x)=>s+x,0)/a.length
          tone.sort((a,b)=>a-b)
          samples.push({paint,light:mean(tone),chroma:mean(green),peak:tone[Math.floor(.95*tone.length)],area:tone.length})
        }
        require(samples[0].area===samples[1].area,'geometry drift')
        pairs.push({col,seed,plot,l,samples})
      }
    }
    return {pairs,jpeg:sheet.toDataURL('image/jpeg',.98).split(',')[1]}
  },{models,seeds,substrate,relief,noise,residue,floor})
  writeFileSync('crownFlight.jpg',Buffer.from(response.jpeg,'base64'))
  writeFileSync('crownFlight.json',JSON.stringify(response.pairs))
  const mean=x=>+(x.reduce((a,b)=>a+b,0)/x.length).toFixed(2)
  const stat=(list,key)=>[0,1].map(i=>mean(list.map(x=>x.samples[i][key])))
  for(let col=0;col<5;col++){
    const rows=response.pairs.filter(x=>x.col===col)
    const light=stat(rows,'light'),peak=stat(rows,'peak'),chroma=stat(rows,'chroma')
    const ratio=light[1]/light[0]
    console.log({col,light,peak,chroma,ratio})
    assert.ok(ratio>.66&&ratio<.96&&peak[1]<peak[0]&&chroma[1]<chroma[0])
    assert.ok(rows.every(r=>r.samples[0].light>r.samples[1].light))
  }
  console.log(response.pairs.length+' pairs all clear')
}finally{await browser.close()}
