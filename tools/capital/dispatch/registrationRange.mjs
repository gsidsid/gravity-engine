// Hosted Node 24. PAINT_GL=1 adds the real vertex coating and moving
// car surface shader in WebGL 2. No game scene, changes to the timers
// or hand-drawn substrate values are necessary for the upload check.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {Works,root,library} from '../terrace/load.mjs'
const {pigments,roadDye,registerDye,coachDye}=await library('mobility/workshop/dyes.ts')
const {roadLot,roadDemand,trafficPaint}=await library('mobility/trafficPaint.ts')
const {chassis,coachSlot}=await library('mobility/workshop/identity.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {fleet,spec,rolling,axles}=await library('../urban/fleet.ts')
const {fleetGLSL}=await library('../light/vehicles.ts')
const {forecourt}=await library('garages/parking.ts')
const read=file=>readFileSync(new URL(file,root),'utf8')
const finish=it=>{for(;;){const step=it.next();if(step.done)return step.value}}
const city=read('urban/carriageways.ts'), port=read('light/port.ts')
assert.match(read('port/finish.ts'),/fitted=portFace;\s*\$\{coachDye\}/)
assert.match(city,/fleet\(g, theme, id, lod\)\s*registerDye\(g,id\)/)
assert.match(city,/phase\[i \+ 2\] = roadDye\(id, number\)/)
assert.match(city,/phase\[i\+2\]=roadDye\(id,number,car.showroom===true\)/)
assert.match(city,/roadLot\(theme,gauge\)/)
assert.match(city,/contact\.place\(matrix, 16 \* index, gauge, p\.bend, range, id\)/)
assert.match(city,/patch\.place\(matrix,k\*16,gauge,0,range,id\)/)

const keys=[10,11,12,13,14,15,16,17],names=['ROTHE','SEN','HARROW','ROTHE Consul','SEN Mica','HARROW D2','HARROW H82','SEN Sumi']
const appointment=[0x968f83,0xb09073,0x48423e,0xdeb570,0xc1ced7]
const hex=n=>n.toString(16).padStart(6,'0')
const rgb=n=>[n>>>16,n>>>8&255,n&255]
const raw=(a,i)=>(Math.round(255*a[i*4])<<16)+(Math.round(255*a[i*4+1])<<8)+Math.round(255*a[4*i+2])
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const plate=forecourt(),identity=Float32Array.from([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
for(const id of [...keys.slice(0,3),17]){
  const family=id===17?100:id+89
  plate.begin()
  plate.offer(identity,0,family,id===17?3:2)
  const parked=plate.visible({x:0,y:0,z:0})
  const cars=parked.filter(car=>car.id===id&&car.showroom)
  assert.equal(cars.length,1,'display car missing '+family)
  assert.equal(roadDye(id,cars[0].number,cars[0].showroom),0)
  assert(!parked.some(c=>c.y>3.9&&c.showroom),'ordinary parking on display')
  // Reuse the same records across cells. A real display flag must be
  // cleared on the next forecourt, even if the address did not move.
  plate.begin()
  plate.offer(identity,0,family,1)
  assert(!plate.visible({x:0,y:0,z:0}).some(c=>c.showroom))
}
for(let id=0;id<10;id++){
  const kit=new Works()
  registerDye(kit,id)
  assert.equal(kit.chartStock,undefined)
  for(let n=0;n<128;n++)assert.equal(roadDye(id,n),0)
}
const promised=[0x752631,0x376963,0x485050,0x262930,0x9a9d8b,0x953f2d,0x727a6a,0x325483]
const roughness=[.213,.286,.332,.203,.292,.328,.344,.223]
const probes=[],models=new Map()
const sheet=process.env.SHEET==='1'
const encode=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
for(const id of keys){
  const p=pigments[id],gauge=chassis(id)
  assert.equal(p[0],promised[id-10])
  assert.equal(new Set(p).size,5)
  const counts=[0,0,0,0,0], bays=[...counts]
  for(let n=0;n<8192;n++){
    assert.equal(roadDye(id,n,true),0)
    const k=roadDye(id,n)
    assert(k>=0&&k<p.length)
    if(coachSlot(gauge,n,true)===id)counts[k]++
    bays[roadDye(id,n*128+id)]++
  }
  for(const samples of [counts,bays]){
    const sum=samples.reduce((a,b)=>a+b)
    assert(samples.every(x=>x>.10*sum),'starved colour '+id+' '+samples)
    assert(samples[0]>.33*sum&&samples[0]<.5*sum)
  }
  console.log(names[id-10],p.map(hex),{moving:counts,parking:bays})
  for(const theme of themes)for(const level of [0,1,2]){
    const w=new Works()
    fleet(w,theme,id,level)
    const {tint,finish:coats}=w.g.content()
    registerDye(w,id)
    const {panel,data}=finish(prepareWorks(w,false,true))
    const {position,normal,color,uv,indices}=data
    if(sheet&&level===2){
      if(!models.has(theme))models.set(theme,[])
      const [l,w]=spec[gauge],[r,t]=rolling[gauge],[rear,front,leading=front]=axles[gauge]
      const item={id,wheels:[w/2,id===17?2.21:l/2,t,r],stations:[rear,front,leading,0],tones:p.map(hex),
        lot:roadDemand(roadLot(theme,gauge),16,0),indices:encode(Uint32Array.from(indices))}
      for(const [k,a] of Object.entries({position,normal,color,uv,panel}))item[k]=encode(a)
      models.get(theme).push(item)
    }
    const label=[id,theme,level].join('/')
    let main=0,wheels=0,glass=0,mark=0,protectedCount=0,ceramics=0
    let good=-1,weight=0,line=-1,brass=0
    const controls=new Map()
    for(let i=0;i<position.length/3;i++){
      const j=4*i,stock=panel[j+2],tag=panel[j]
      const dye=raw(tint,i)===p[0]&&stock===69
      const v=uv[i*2+1],rolling=v< -23.5&&v> -43
      if(coats[2*i+1]>=64){
        assert.equal(panel[j+3],Math.fround(coats[i*2]),label+' roughness')
        assert.equal(stock,coats[i*2+1],label+' substrate')
      }
      assert.equal(tag===100+id,!rolling&&stock===64,label+' fixed ceramic '+i)
      if(tag===100+id)ceramics++
      if(rolling)wheels++
      if(v< -9.9&&v> -11.95)glass++
      if(stock===72&&position[3*i+2]< -(id===17?2.21:spec[gauge][0]*.5)+.06)mark++
      if(tag===213){
        assert(id===13&&stock===69&&!rolling&&v> -1.5&&raw(tint,i)===appointment[0],label+' invalid license')
        if(color[j]>brass){brass=color[j];line=i}
      }else if(tag===id){
        assert(dye&&!rolling&&v> -1.5,label+' invalid panel')
        assert(Math.abs(panel[j+3]-roughness[id-10])<.00001,label+' varnish')
        main++
        const w=color[j+1]*Math.abs(normal[i*3])
        if(w>weight){weight=w;good=i}
      }else{
        assert(!dye||rolling,label+' partial panel '+i)
        if(stock===69)protectedCount++
        if(stock===72||rolling||v< -4||stock===69||stock===65||stock===64){
          const key=rolling?'hub':v< -4?'optics':stock
          if(!controls.has(key))controls.set(key,i)
        }
      }
    }
    for(let i=0;i<indices.length;i+=3){
      const v=panel[4*indices[i]]
      for(const j of [1,2])assert.equal(v===id,panel[4*indices[i+j]]===id,label+' split triangle')
    }
    if(id===13)assert(line>=0&&brass>0,label+' missing inlay')
    assert(main>100&&good>=0&&wheels&&mark&&glass,label+' missing feature')
    console.log(label,{main,protectedCount,glass,wheels,mark,ceramics})
    const add=(j,k,brake,stopped=false,positive=false)=>{
      const lot=roadLot(theme,gauge)
      const code=positive?2:roadDemand(lot,16,brake)
      const relief=panel[4*j]===213,range=relief?appointment:p
      const factor=Number((relief||panel[4*j]===id)&&code<0&&uv[2*j+1]> -1.5)
      const input=Array.from(color.slice(j*4,j*4+4))
      const bytes=input.slice(0,3).map((v,c)=>255*v*rgb(range[factor*k])[c]/rgb(range[0])[c])
      probes.push({id:relief?213:id,theme,level,k,brake,stopped,positive,cap:panel[4*j]===100+id,body:factor===1,bytes,line:
        [...panel.slice(4*j,4*j+4),...input,...uv.slice(2*j,2*j+2),k,code,
          ...position.slice(3*j,3*j+3),stopped?3:0,...normal.slice(3*j,3*j+3),0]})
    }
    for(const k of [0,1,2,3,4])for(const brake of [0,.5,1])add(good,k,brake)
    if(id===13)for(const k of [0,1,2,3,4])for(const brake of [0,.5,1])add(line,k,brake)
    add(good,0,0,true)
    add(good,3,0,false,true)
    for(const j of controls.values()){
      add(j,2,0)
      if(panel[4*j]===100+id)for(const k of [0,1,3,4])add(j,k,0,k===0)
    }
    if(id===17&&level===2){
      // Use an actual uploaded rear-facing plate, with the measured
      // lacquer, normal and atlas chart. Exercise both seven-segment
      // dies at 3 mm/pixel on a road trip and on the dry launch stand.
      const j=Array.from(indices).find(j=>panel[4*j+2]===72&&normal[j*3+2]<-.999&&
        Math.abs(position[3*j+2]+2.176)<1e-5&&uv[2*j+1]<0)
      assert.notEqual(j,undefined,'missing Sumi license plate')
      const columns=[[0,.034],[.017,.017],[.017,-.017],[0,-.034],[-.017,-.017],[-.017,.017],[0,0]]
      const glyphs=[63,6,91,79,102,109,125,7,127,111]
      const road=Array.from({length:230},(_,i)=>i+1).filter(i=>coachSlot(0,i,true)===17)
      for(const [number,signal] of [[road[0],0],[road.at(-1),0],[17,4]]){
        const unit=number%21
        for(const [digit,code] of [Math.trunc(unit/10),unit%10].entries()){
          for(const [k,[x,y]] of columns.entries())for(const mm of [3,10,13]){
            add(j,0,0)
            const v=probes.at(-1)
            v.line[11]=roadDemand(roadLot(theme,0),number,0)
            v.line[12]=(digit?-.03:.03)-x
            v.line[13]=.452+y
            v.line[15]=signal
            v.line[19]=mm*.001
            v.stamp=[theme,number,signal,(glyphs[code]>>k)&1,mm]
          }
        }
      }
    }
  }
}
console.log('real upload and receiver checks passed',probes.length)
if(process.env.PAINT_GL==='1')await proof()

// A vertex is one measured lacquer, badge, panel or tyre sample.
// Follow with the real cityCoat / roadPress handoff for that point.
async function proof(){
  const {chromium}=await import('../../../apps/web/node_modules/playwright/index.mjs')
  const between=(a,b)=>{
    const i=port.indexOf(a),j=port.indexOf(b,i+a.length)
    assert(i>=0&&j>=0)
    return port.slice(i,j)
  }
  const handoff=(between('// Negative lots are','else fleetWear(')+between('else fleetWear(',';')+';')
    .replace('$'+'{layers.enamel}','1').replace('$'+'{layers.rubber}','5')
  assert(handoff.includes('fitted.xw,albedo')&&handoff.includes('!fixedCap'))
  // A second reference path disables fleet dye while admitting the same
  // weather and tooling functions. All authored heater paint must match.
  const withReference=handoff.replace('float deposits=cityCoat(', 'if(mode==2)roadBody=false;float deposits=cityCoat(')
  assert.notEqual(withReference,handoff)
  const headers=[
    '#version 300 es','precision highp float;precision highp int;',
    '#define THIN_INSTANCES','#define MOTOR_TRACTION','#define PORT_FACE',
    '#define DIFFUSE','#define UV1','#define VERTEXCOLOR',
  ]
  const vertex=[...headers,
    'uniform highp sampler2D samples;out vec4 vColor,fitted,p0,p1;out vec2 motorLights,vDiffuseUV;',
    'void main(){int ix=gl_VertexID;',
    'vec4 portFace=texelFetch(samples,ivec2(0,ix),0);',
    'vColor=texelFetch(samples,ivec2(1,ix),0);',
    'vec4 params=texelFetch(samples,ivec2(2,ix),0);',
    'p0=texelFetch(samples,ivec2(3,ix),0);p1=texelFetch(samples,ivec2(4,ix),0);',
    'vec2 uv=params.xy;vDiffuseUV=uv;',
    'vec4 motorDemand=vec4(0.,0.,p0.w,params.w),motorPhase=vec4(0.,0.,params.z,0.);',
    'motorLights=motorDemand.zw;fitted=portFace;',coachDye,
    'gl_Position=vec4((float(ix)+.5)*2./float(textureSize(samples,0).y)-1.,0.,0.,1.);gl_PointSize=1.;}',
  ].join('\n')
  const fragment=[...headers,
    'in vec4 vColor,fitted,p0,p1;in vec2 motorLights,vDiffuseUV;out vec4 result;uniform int mode;',
    between('float lumenHash(','void lumenTap('),fleetGLSL,trafficPaint,
    'void main(){if(mode==0){result=vColor;return;}',
    'vec3 lumenP=p0.xyz,n=p1.xyz,albedo=pow(vColor.rgb,vec3(2.2)),bump=vec3(0.),glow=vec3(0.);',
    'float pitchMetres=max(.003,p1.w);vec3 dpx=vec3(pitchMetres,0.,0.),dpy=vec3(0.,pitchMetres,0.);',
    'float rough=fitted.w,metal=0.,kindOut=1.,ao=1.;int stock=int(fitted.z+.5),layer=1;',
    withReference,
    'if(any(isnan(albedo))||any(isinf(albedo))||isnan(rough)||isinf(rough)){result=vec4(0.);return;}',
    'result=vec4(pow(max(vec3(0.),albedo),vec3(1./2.2)),rough);}',
  ].join('\n')
  const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  try{
    const page=await browser.newPage()
    const pixels=await page.evaluate(({vertex,fragment,rows})=>{
      const canvas=document.createElement('canvas')
      canvas.width=rows.length;canvas.height=1
      const gl=canvas.getContext('webgl2',{antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:true})
      if(!gl)throw Error('missing WebGL2')
      gl.disable(gl.DITHER)
      const p=gl.createProgram()
      for(const [stage,text] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
        const s=gl.createShader(stage)
        gl.shaderSource(s,text);gl.compileShader(s)
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
        gl.attachShader(p,s)
      }
      gl.linkProgram(p)
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
      gl.useProgram(p)
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,5,rows.length,0,gl.RGBA,gl.FLOAT,new Float32Array(rows.flat()))
      gl.uniform1i(gl.getUniformLocation(p,'samples'),0)
      gl.viewport(0,0,rows.length,1)
      return [0,1,2].map(mode=>{
        gl.uniform1i(gl.getUniformLocation(p,'mode'),mode)
        gl.drawArrays(gl.POINTS,0,rows.length)
        const data=new Uint8Array(rows.length*4)
        gl.readPixels(0,0,rows.length,1,gl.RGBA,gl.UNSIGNED_BYTE,data)
        if(gl.getError()!==0)throw Error('readback')
        return Array.from(data)
      })
    },{vertex,fragment,rows:probes.map(p=>p.line)})
    const chart={},fixed={},reading={}
    for(const [i,p] of probes.entries()){
      const first=pixels[0].slice(4*i,4*i+3)
      const final=pixels[1].slice(4*i,4*i+4)
      if(p.stamp){
        const [theme,number,signal,dark,mm]=p.stamp,key=[theme,number,signal,mm].join('/')
        const row=reading[key]??=[[],[]]
        row[dark].push((final[0]+final[1]+final[2])/3)
      }
      assert(first.every((v,c)=>Math.abs(v-p.bytes[c])<1.15),
        'wrong coating '+JSON.stringify({id:p.id,k:p.k,input:p.line,first,expected:p.bytes}))
      const key=[p.theme,p.id,p.level].join('/')
      if(p.cap){
        assert.deepEqual(final,pixels[2].slice(4*i,4*i+4),key+' inherited chassis dye on heater')
        assert(final[3]>34,key+' invalid ceramic')
        fixed[key]??=final
        assert.deepEqual(final,fixed[key],key+' altered ceramic under dye')
      }
      if(!p.body)continue
      const data=chart[key]??=[]
      if(!data[p.k])data[p.k]=final
      assert.deepEqual(final,data[p.k],key+' stop, brake or motion changed finish')
      assert(final[3]>34&&final[3]<177,key+' abnormal clear coat '+final)
    }
    for(const [key,[light,ink]] of Object.entries(reading)){
      const delta=Math.min(...light)-Math.max(...ink)
      console.log('Sumi registration contrast',key,'digits',+key.split('/')[1]%21,'RGB separation',delta)
      assert(light.length+ink.length===14&&ink.length>0&&light.length>0&&delta>(key.endsWith('/3')?52:key.endsWith('/10')?38:24),'plate '+key)
    }
    assert.equal(Object.keys(reading).length,9*themes.length)
    for(const [key,data] of Object.entries(chart)){
      assert.equal(new Set(data.map(c=>c.slice(0,3).join('/'))).size,5,key+' repeated shade')
      assert(data.every(c=>c[3]===data[0][3]),key+' pigment changed roughness')
      if(key.endsWith('/2'))console.log('GL coatings, roughness',key,data)
    }
    if(themes.includes('ice'))assert(Object.keys(fixed).some(k=>k.startsWith('ice/')),'no ceramic sample')
    console.log('WebGL ceramic colour and roughness',fixed)
    console.log('WebGL preserved controls, display and road finishes',Object.keys(chart).length,'models,',probes.length,'points')
    writeFileSync('coupepaint.json',JSON.stringify(chart))
    if(sheet)await comparison(page,models,chart,headers,between('float lumenHash(','void lumenTap('),handoff)
  }finally{await browser.close()}
}


// Optional model comparison. Render the actual GPU uploads against one
// neutral surround, with no city density, environment or sky differences
// between samples. Windows are neutral diagnostic glass here. Only the
// panel records, running gear, registration and shader controls are live.
async function comparison(page,models,chart,headers,noise,handoff){
  const { contactFragment }=await library('mobility/motor/contactShader.ts')
  const { steerLock }=await library('../motorpool/chassis.ts')
  const shadow=contactFragment(Math.tan(steerLock)).replaceAll('varying ','in ').replace('void main(){','out vec4 result;void main(){').replace('gl_FragColor','result')
  const pose=[
    'uniform float level;',
    'const vec3 eye=vec3(-7.63,2.09,5.39);',
    'vec4 positionOf(vec3 p){vec3 v=p-eye;',
    'vec3 f=normalize(vec3(0.,level,0.)-eye),r=normalize(cross(f,vec3(0.,1.,0.)));',
    'float t=dot(f,v);return vec4(2.55*dot(r,v),4.574*dot(cross(r,f),v),1.1*t-2.1,t);}'
  ].join('\n')
  const under=[...headers,pose,
    'out vec2 localPoint;out vec4 body,steering;out float depth;',
    'uniform vec4 wheels,stations;',
    'void main(){vec2 corner=vec2(gl_VertexID%2==0?-1.:1.,gl_VertexID<2?-1.:1.);',
    'body=wheels;steering=stations;localPoint=corner*(body.xy+.68);depth=9.;',
    'gl_Position=positionOf(vec3(localPoint.x,.008,localPoint.y));}'].join('\n')
  const vertex=[...headers,pose,
    'layout(location=0)in vec3 position;layout(location=1)in vec3 normal;',
    'layout(location=2)in vec4 colour;layout(location=3)in vec2 uv;layout(location=4)in vec4 portFace;',
    'uniform vec4 motorPhase,motorDemand;',
    'out vec4 vColor,fitted;out vec2 vDiffuseUV,motorLights;out vec3 P,N;',
    'void main(){P=position;N=normal;gl_Position=positionOf(position);',
    'vColor=colour;fitted=portFace;vDiffuseUV=uv;motorLights=motorDemand.zw;',coachDye,'}'].join('\n')
  const fragment=[...headers,
    'in vec4 vColor,fitted;in vec2 vDiffuseUV,motorLights;in vec3 P,N;out vec4 result;',
    'const vec3 eye=vec3(-7.63,2.09,5.39);',
    noise,fleetGLSL,trafficPaint,
    'void main(){',
    'vec3 lumenP=P,n=normalize(N),albedo=pow(vColor.rgb,vec3(2.2)),bump=vec3(0.),glow=vec3(0.);',
    'vec3 dpx=dFdx(P),dpy=dFdy(P),v=normalize(eye-P);',
    'int stock=int(fitted.z+.5);',
    'int layer=(stock==65||stock==66)?2:(stock==67||stock==73)?5:1;',
    'float metal=stock==65?.85:stock==66?.95:0.;',
    'float rough=stock>=64?fitted.w:.44,kindOut=1.,ao=1.;',
    'bool window=(vDiffuseUV.y< -9.96&&vDiffuseUV.y> -11.99)||stock==71;',
    'if(window){kindOut=2.;albedo=vec3(.018,.034,.043);rough=.114;}',
    'if(vDiffuseUV.y< -12.&&vDiffuseUV.y> -23.5){',
    '  float cell=floor((-4.-vDiffuseUV.y)*.5);glow=cell==5.?vec3(.673,.838,.907):cell==6.?vec3(.57,.026,.014):vec3(.65,.284,.044);',
    '  albedo*=.08;',
    '}',
    handoff,
    'n=normalize(n+bump);if(dot(n,v)<0.)n=-n;',
    'vec3 L=normalize(vec3(-.67,.924,.486)),R=reflect(-v,n);',
    'float high=clamp(.5+.5*n.y,0.,1.),sun=max(0.,dot(n,L));',
    'float sheen=pow(1.-max(0.,dot(n,v)),4.);',
    'float lit=.38+.51*high+sun*.847;',
    'float arc=pow(max(0.,dot(R,L)),mix(133.,6.,rough));',
    'float sky=smoothstep(.04-rough*.3,.15+rough*.45,R.y);',
    'float card=1.-smoothstep(.049,.072+.611*rough,abs(R.y-.541));',
    'float film=window?.14:mix(.017,.35,metal);',
    'float studio=(film+.259*sheen)*(.114+.611*sky+card*(.864-.58*rough)+1.231*arc);',
    'vec3 s=albedo*lit*ao+vec3(.925,.953,1.)*studio*ao+glow;',
    'result=vec4(pow(clamp(s,0.,1.),vec3(1./2.2)),1.);',
    '}'].join('\n')
  for(const [theme,rows] of models){
    const jpg=await page.evaluate(({rows,vertex,fragment,under,shadow,theme,measured})=>{
      const step=472,h=263,scale=2
      const canvas=document.createElement('canvas')
      canvas.width=step*scale;canvas.height=h*scale
      const gl=canvas.getContext('webgl2',{preserveDrawingBuffer:true,alpha:false,antialias:true})
      if(!gl)throw Error('no WebGL2')
      const install=(a,b)=>{
        const program=gl.createProgram()
        for(const [kind,code] of [[gl.VERTEX_SHADER,a],[gl.FRAGMENT_SHADER,b]]){
          const s=gl.createShader(kind);gl.shaderSource(s,code);gl.compileShader(s)
          if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
          gl.attachShader(program,s)
        }
        gl.linkProgram(program)
        if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
        return program
      }
      const contact=install(under,'#version 300 es\n'+shadow),program=install(vertex,fragment)
      const tuple=(p,key,data)=>gl.uniform4fv(gl.getUniformLocation(p,key),data)
      const block=(key,type)=>{
        const bytes=Uint8Array.from(atob(key),c=>c.charCodeAt(0))
        return new type(bytes.buffer)
      }
      const out=document.createElement('canvas'),margin=34,top=76
      const height=h+51
      out.width=5*step+2*margin;out.height=rows.length*height+top+22
      const ink=out.getContext('2d')
      ink.fillStyle='#d7dadc';ink.fillRect(0,0,out.width,out.height)
      ink.fillStyle='#213136';ink.font='bold 24px sans-serif';ink.fillText('Body finishes     /     '+theme,margin,37)
      ink.font='16px sans-serif';ink.textAlign='right'
      ink.fillText('Neutral lighting    ·    Production mesh and paint shaders    ·    Display colour at left',out.width-margin,36)
      ink.textAlign='left'
      ink.imageSmoothingQuality='high'
      const values=['ROTHE   /   Vesper','SEN   /   Nami','HARROW   /   D7','ROTHE   /   Consul','SEN   /   Mica','HARROW   /   D2','HARROW   /   H82','SEN   /   Sumi']
      for(const [row,m] of rows.entries()){
        const vao=gl.createVertexArray();gl.bindVertexArray(vao)
        for(const [k,key,size] of [[0,'position',3],[1,'normal',3],[2,'color',4],[3,'uv',2],[4,'panel',4]]){
          gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
          gl.bufferData(gl.ARRAY_BUFFER,block(m[key],Float32Array),gl.STATIC_DRAW)
          gl.vertexAttribPointer(k,size,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(k)
        }
        const ids=block(m.indices,Uint32Array)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ids,gl.STATIC_DRAW)
        gl.bindVertexArray(null)
        const y=top+row*height
        ink.fillStyle='#899398';ink.fillRect(margin,y-13,5*step,1)
        for(let j=0;j<5;j++){
          const level=m.id===16?1.386:(m.id===10||m.id===17)?.734:.857
          gl.disable(gl.DITHER);gl.disable(gl.DEPTH_TEST)
          gl.clearColor(215/255,218/255,220/255,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
          gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
          gl.useProgram(contact)
          gl.uniform1f(gl.getUniformLocation(contact,'level'),level)
          gl.uniform1f(gl.getUniformLocation(contact,'air'),0)
          tuple(contact,'wheels',m.wheels);tuple(contact,'stations',m.stations)
          gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
          gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.useProgram(program)
          gl.uniform1f(gl.getUniformLocation(program,'level'),level)
          tuple(program,'motorDemand',[m.wheels[2],0,0,m.lot])
          tuple(program,'motorPhase',[0,0,j,0])
          gl.bindVertexArray(vao)
          gl.drawElements(gl.TRIANGLES,ids.length,gl.UNSIGNED_INT,0)
          gl.bindVertexArray(null)
          if(gl.getError()!==0)throw Error('comparison draw')
          const x=margin+j*step
          ink.drawImage(canvas,x,y,step,h)
          const sample=measured[theme+'/'+m.id+'/2'][j]
          ink.fillStyle='rgb('+sample.slice(0,3).join(',')+')'
          ink.fillRect(x+24,y+h+5,56,14)
          ink.fillStyle='#26343a';ink.font='600 17px sans-serif'
          ink.fillText(j===0?values[row]:'0'+j+'      '+m.tones[j],x+97,y+h+18)
          ink.fillStyle='#57666a';ink.font='14px sans-serif'
          if(j===0)ink.fillText('Launch',x+303,y+h+18)
        }
      }
      return out.toDataURL('image/jpeg',.96).split(',')[1]
    },{rows,vertex,fragment,under,shadow,theme,measured:chart})
    writeFileSync('coupepaint-'+theme+'.jpg',Buffer.from(jpg,'base64'))
  }
}
