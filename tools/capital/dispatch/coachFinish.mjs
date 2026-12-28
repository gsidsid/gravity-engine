// Hosted Node 24 + Playwright. Keep surfaceFinish for the generic grids.
// Here every row is a real face in a mobile model, after prepareWorks.
// Measure substrate, deposited film and tint before environment lighting.
// Use neutral grain height/roughness, no lettering, no luminaires or wheels.
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {Works,root,library} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {coachworks,coachSlot,chassis}=await library('mobility/workshop/identity.ts')
const {trafficPaint,roadLot,roadDemand}=await library('mobility/trafficPaint.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {fleetGLSL}=await library('../light/vehicles.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const read=file=>readFileSync(new URL(file,root),'utf8')
const source=read('light/port.ts'),stockFile=read('port/stockShader.ts')
const between=(s,start,end)=>{
  const a=s.indexOf(start),b=s.indexOf(end,a+start.length)
  assert.ok(a>=0&&b>a,'missing production shader section '+start)
  return s.slice(a,b)
}
const substrate=between(read('light/substance.ts'),'export const layers = {','} as const')
const layers=Object.fromEntries([...substrate.matchAll(/(\w+): *(\d+)/g)].map(([,k,v])=>[k,v]))
const replaceLayers=s=>s.replace(/\$\{(?:L|layers)\.(\w+)\}/g,(_,key)=>layers[key])
const stockCode=name=>replaceLayers(between(stockFile,'export const '+name+' = String.raw\x60','\x60\n')
  .split('\x60')[1].replace('$'+'{streetWear}',''))
const handoff=replaceLayers(between(source,'// Negative lots are','else fleetWear(')+
  between(source,'else fleetWear(',';')+';')
assert.match(handoff,/roadPress\(/)
assert.match(read('port/finish.ts'),/PORT_FACE: mesh\.isVerticesDataPresent\('portFace'\)/)
assert.match(read('urban/carriageways.ts'),/thinInstanceSetBuffer\('motorPhase'/)
const shader=[
  '#define PORT_FACE','#define DIFFUSE','#define THIN_INSTANCES','#define MOTOR_TRACTION',
  'uniform highp sampler2D rows;uniform int mode;out vec4 result;',
  'vec4 legendFor(vec2 p,vec2 q,bool activeCard){return vec4(0.);}',
  between(source,'float lumenHash(','void lumenTap('),fleetGLSL,trafficPaint,
  'struct Skin{float rough;};',
  'void main(){',
  'int row=int(gl_FragCoord.y), column=int(gl_FragCoord.x);',
  'vec4 p=texelFetch(rows,ivec2(0,row),0),N=texelFetch(rows,ivec2(1,row),0);',
  'vec4 coat=texelFetch(rows,ivec2(2,row),0),batch=texelFetch(rows,ivec2(3,row),0);',
  'float dx=column<21?.003:.081;',
  'vec2 vDiffuseUV=vec2(p.w,N.w),motorLights=vec2(0.,texelFetch(rows,ivec2(4+column%21,row),0).x);',
  'vec3 dpx=vec3(dx,0,0),dpy=vec3(0,dx,0),lumenP=p.xyz,n=normalize(N.xyz),paint=coat.rgb;',
  'vec4 fitted=vec4(0.,0.,coat.w,batch.x);',
  'int layer='+layers.enamel+';Skin skin=Skin(.5);',
  'float rough=.6,metal=0.,ao=1.,kindOut=1.,stockRough=-1.,finishMix=1.,scale=1.,worn=0.;',
  'vec3 albedo=vec3(0.),bump=vec3(0.),glow=vec3(0.);',
  stockCode('readStock'),'{}',stockCode('finishStock'),
  'float measured=-1.;',
  handoff.replace('float deposits=cityCoat(','float deposits=measured=cityCoat('),
  'bool invalid=any(isnan(albedo))||any(isinf(albedo))||any(isnan(bump))||any(isinf(bump))||',
  '  !(measured>=0. && measured<1. && ao>0. && ao<=1. && rough>0. && rough<=1. && metal>=0. && metal<=1.);',
  'result=invalid?vec4(0.):mode==0?vec4(rough,metal,ao,measured):vec4(sqrt(max(albedo,vec3(0.))),1.);',
  '}'
].join('\n')
assert(!shader.includes('$'+'{'))
const finish=it=>{for(;;){const q=it.next();if(q.done)return q.value}}
const models=[]
for(const theme of themes)for(const [k,name] of coachworks.entries()){
  const body=6+k,id=chassis(body),lot=roadLot(theme,id)
  const demands=Array.from({length:21},(_,d)=>{
    for(let number=21+d;number<5000;number+=21)
      if(coachSlot(id,number)===body)return roadDemand(lot,number,0)
    throw Error('unavailable actual registration '+body+' '+d)
  })
  for(const level of [0,1,2]){
    const g=new Works(),tag=[theme,name,level].join('/')
    fleet(g,theme,body,level)
    const {panel,data:{indices:a,position:p,normal:n,uv,color:c}}=finish(prepareWorks(g))
    assert.ok(panel,tag+' missing portFace')
    const samples=new Map(),coverage={}
    for(let i=0;i<a.length;i+=3){
      const j=a[i],l=a[i+1],m=a[i+2],stock=panel[4*j+2]
      if(stock<64||stock>74||stock===70||stock===71||uv[j*2+1]< -23.5||uv[j*2+1]>=0)continue
      if(panel[4*l+2]!==stock||panel[4*m+2]!==stock)throw Error(tag+' mixed substrate triangle '+i)
      const average=(b,stride,t)=>(b[stride*j+t]+b[stride*l+t]+b[stride*m+t])/3
      const y=average(p,3,1),z=average(p,3,2),ny=average(n,3,1),nz=average(n,3,2)
      const region=y<.51?'sill':y<.93?'waist':y<1.54?'door':'top'
      const face=Math.abs(ny)>.62?(ny<0?'under':'roof'):Math.abs(nz)>.66?(nz<0?'back':'nose'):'side'
      const key=stock+'/'+face+'/'+region+'/'+(z<0?0:1)
      const x=3*j,u=3*l,v=3*m
      const ax=p[u]-p[x],ay=p[u+1]-p[x+1],az=p[u+2]-p[x+2]
      const bx=p[v]-p[x],by=p[v+1]-p[x+1],bz=p[v+2]-p[x+2]
      const area=Math.hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)*.5
      if(area<1e-9)continue
      coverage[stock]=(coverage[stock]??0)+area
      if((samples.get(key)?.area??0)>=area)continue
      const row=[average(p,3,0),y,z,average(uv,2,0),average(n,3,0),ny,nz,average(uv,2,1),
        average(c,4,0),average(c,4,1),average(c,4,2),stock,panel[4*j+3],0,0,0]
      for(const demand of demands)row.push(demand,0,0,0)
      samples.set(key,{row,stock,area,face,region,key})
    }
    assert.ok(coverage[72]>0,tag+' missing enamel')
    if(level===2)for(const stock of [65,66,67,68])assert.ok(coverage[stock]>0,tag+' missing '+stock)
    models.push({tag,level,coverage,samples:[...samples.values()]})
  }
}

const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  // Bind the stock, coatings and local metric coordinates from the upload.
  // Use two footprints per registration. No screen derivatives are inferred
  // across rows because neighbouring samples can describe unrelated parts.
  const results=await page.evaluate(({shader,models})=>{
    const canvas=document.createElement('canvas')
    canvas.width=42;canvas.height=Math.max(...models.map(m=>m.length))
    const gl=canvas.getContext('webgl2',{antialias:false,premultipliedAlpha:false})
    if(!gl)throw Error('missing webgl2')
    gl.disable(gl.DITHER)
    const program=gl.createProgram()
    function compile(type,s){
      const q=gl.createShader(type)
      gl.shaderSource(q,'#version 300 es\nprecision highp float;precision highp int;\n'+s)
      gl.compileShader(q)
      if(!gl.getShaderParameter(q,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(q))
      gl.attachShader(program,q)
    }
    compile(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}')
    compile(gl.FRAGMENT_SHADER,shader)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
    gl.uniform1i(gl.getUniformLocation(program,'rows'),0)
    return models.map(samples=>{
      const count=samples.length
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,25,count,0,gl.RGBA,gl.FLOAT,new Float32Array(samples.flat()))
      gl.viewport(0,0,42,count)
      return [0,1].map(mode=>{
        gl.uniform1i(gl.getUniformLocation(program,'mode'),mode)
        gl.drawArrays(gl.TRIANGLES,0,3)
        const bytes=new Uint8Array(42*count*4)
        gl.readPixels(0,0,42,count,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
        if(gl.getError()!==gl.NO_ERROR)throw Error('bad coach readback')
        return Array.from(bytes)
      })
    })
  },{shader,models:models.map(m=>m.samples.map(s=>s.row))})
  let tests=0
  const stats=a=>(a.reduce((x,y)=>x+y,0)/a.length).toFixed(3)
  for(const [i,{tag,samples,coverage,level}] of models.entries()){
    const [bsdf,colour]=results[i],sill=[],high=[],polish=[],satin=[]
    let tint=0
    for(const [k,s] of samples.entries()){
      const panel=s.stock===72||s.stock===64
      const red=[],green=[],blue=[]
      for(let j=0;j<42;j++){
        const off=(42*k+j)*4,r=bsdf[off]/255,m=bsdf[off+1]/255,film=bsdf[off+3]/255
        const id=tag+'/'+s.key+'/'+j
        assert(colour[off+3]===255&&r>0&&bsdf[off+2]>0,'invalid output '+id)
        if(panel||s.stock===68)assert(m<.12,'metallic paint '+id)
        if(s.stock===67||s.stock===73)assert(m<.01&&r>.61,'seal response '+id)
        if(s.stock===65||s.stock===66){
          assert(m>.46,'lost alloy '+id)
          ;(s.stock===66?polish:satin).push(r)
        }
        if(j<21&&panel){
          red.push(colour[off]);green.push(colour[off+1]);blue.push(colour[off+2])
        }
        if(j<21&&s.face!=='under'&&s.face!=='roof'){
          if(s.region==='sill')sill.push(film)
          if(s.region==='top'||s.region==='door')high.push(film)
        }
        tests++
      }
      if(panel)for(const channel of [red,green,blue])tint=Math.max(tint,Math.max(...channel)-Math.min(...channel))
    }
    assert(tint>20,tag+' no visible paint variety')
    if(level===2){
      assert(+stats(polish)<+stats(satin),tag+' polished steel')
      assert(+stats(sill)>+stats(high),tag+' missing low deposits')
    }
    console.log(tag,samples.length,'faces / stocks',Object.keys(coverage).join(','),
      'alloy R turned/satin',stats(polish),stats(satin),'sill/upper film',stats(sill),stats(high),'tint span',tint)
  }
  console.log(models.length,'uploads',tests,'actual registration and footprint samples')
}finally{await browser.close()}
