// Hosted Node 24 + WebGL 2. Compare the same dealer uploads, registrations,
// shuttered bulbs and shader handoff with and without the dry finish. The
// contact sheet uses controlled neutral illumination. It is not a game shot.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {root,library,Works} from '../terrace/load.mjs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {salesLayout}=await library('garages/salesPlan.ts')
const {registerDye,coachDye}=await library('mobility/workshop/dyes.ts')
const {trafficPaint,roadLot,roadDemand}=await library('mobility/trafficPaint.ts')
const {chassis}=await library('mobility/workshop/identity.ts')
const {fleetGLSL}=await library('../light/vehicles.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const read=p=>readFileSync(new URL(p+'.ts',root),'utf8')
const port=read('light/port'),stock=read('port/stockShader'),finish=read('port/finish')
const section=(text,start,end)=>{
  const i=text.indexOf(start),j=text.indexOf(end,i+start.length)
  assert(i>=0&&j>i,'shader seam '+start)
  return text.slice(i,j)
}
assert.match(finish,/fitted=portFace;\s*\$\{coachDye\}/)
assert.match(read('urban/carriageways'),/demand\[i\+2\]=car\.showroom\?4:3/)
assert(trafficPaint.includes('presentationPress('))
const handoff=(section(port,'// Negative lots are','else fleetWear(')+section(port,'else fleetWear(',';')+';')
  .replace('$'+'{layers.enamel}','1').replace('$'+'{layers.rubber}','5')
assert(!handoff.includes('$'+'{'))
// Generate real paint, rubber, steel textures from light/substance with
// the same seed, slope range and wrapping, downsampled for the runner.
const substance=section(read('light/substance'),'precision highp float;',String.fromCharCode(96))
  .replace('varying vec2 vUV;','in vec2 vUV;')
const skin=section(port,'float lumenHash(','// Frame of the panel')
const finishStock=section(stock,'if(stockRough>=0.)','$'+'{botanicalFinish}')+'}'
const mains=[]
const types=new Map()
for(const family of [99,100,101])for(const edition of [2,3])for(const q of salesLayout(family,edition).cars){
  types.set(q.id,q)
}
const images=process.env.SHEET==='1'
const pack=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
function inspect(it){for(;;){const step=it.next();if(step.done)return step.value}}
const unit=v=>{const d=Math.hypot(...v);return v.map(k=>k/d)}
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
const views=[
  {id:17,eye:[-3.79,1.73,6.429],aim:[0,.61,.15],zoom:3.04},
  {id:13,eye:[7.13,1.63,3.846],aim:[0,.89,.311],zoom:2.34},
  {id:17,eye:[-2.63,1.28,4.031],aim:[-.487,.59,1.819],zoom:2.56},
  {id:13,eye:[3.41,.637,2.572],aim:[.827,.494,1.854],zoom:2.36},
]
for(const theme of (process.env.THEMES??'ice').split(',')){
  const samples=[],models=[]
  for(const [id,q] of types){
    const works=new Works()
    fleet(works,theme,id,2)
    registerDye(works,id)
    const {data,panel}=inspect(prepareWorks(works,false,true))
    const {color,uv,position,normal,indices}=data
    const chart=roadDemand(roadLot(theme,chassis(id)),id,0)
    const model={id,chart}
    if(images&&views.some(v=>v.id===id)){
      for(const [k,v] of Object.entries({color,uv,position,normal,panel,indices:Uint32Array.from(indices)}))model[k]=pack(v)
      models.push(model)
    }
    const counts={}
    const top=[]
    const row=(i,role,pose={})=>{
      const p=pose.p??Array.from(position.slice(3*i,3*i+3)),n=pose.n??unit(Array.from(normal.slice(3*i,3*i+3)))
      const face=Array.from(panel.slice(4*i,4*i+4)),c=Array.from(color.slice(4*i,4*i+4))
      const tags=Array.from(uv.slice(2*i,2*i+2))
      samples.push({id,role,face,goal:pose.goal,j:pose.j,k:pose.k,line:[...p,...n,...c,...tags,...face,...(pose.eye??[.04,.6,.799]),chart]})
    }
    for(let i=0;i<position.length/3;i++){
      const s=panel[4*i+2],tag=panel[4*i],v=uv[2*i+1]
      const rolling=v< -23.5&&v> -43
      const band=rolling?s===74?'salt':s===67?'tyre':s===65||s===66?'wheel':'wheelcap':
        s===69&&tag===id?'paint':s===67||s===68||s===73?'trim':s===65||s===66?'alloy':
        v< -9.95&&v> -11.95?'glass':s===70?'optics':s===72?'enamel':'other'
      if(band==='paint'&&normal[3*i+1]>.946&&position[3*i+1]>.58)top.push(i)
      if(band!=='other'&&(counts[band]??0)<(band==='trim'?41:17)){
        row(i,band)
        counts[band]=(counts[band]??0)+1
      }
    }
    if([10,11,12,13,14,15,17].includes(id)){
      assert(top.length,'no lacquer '+id)
      const hits=id===10?[1.757,3.321,0]:id===13?[1.923,3.232,0]:
        id===17||id===11?[0,3.532-.049*Math.cos(1.56)-.3185,4*q.v/7]:
        id===14?[2*q.u/5,3.532-.049*Math.cos(.78)-.322,0]:
        [id===12?.85:0,3.135,.778*q.v]
      const [X,h,Z]=hits,target=[q.c*X-q.s*Z,h-q.y,q.s*X+q.c*Z]
      for(const j of [0,1,2]){
        const i=top[Math.floor((top.length-1)*(.186+j*.263))],n=[0,1,0]
        // A horizontal coupon tilted toward the actual fixture, with the
        // finish and position from the body. Invert the specular ray.
        const p=Array.from(position.slice(3*i,3*i+3))
        for(const goal of [true,false]){
          const at=goal?target:[0,h-q.y,0]
          const D=unit(at.map((x,k)=>x-p[k]))
          const eye=n.map((v,k)=>2*v*dot(n,D)-D[k])
          row(i,'focus',{eye,p,n,goal,j})
        }
      }
    }
    if(id===17){
      const i=Array.from(indices).find(j=>panel[4*j+2]===72&&normal[3*j+2]<-.999&&Math.abs(position[3*j+2]+2.176)<.00001)
      assert.notEqual(i,undefined)
      for(const [j,x] of [.03,-.03].entries()){
        for(const [k,[u,y]] of [[0,.034],[.017,.017],[.017,-.017],[0,-.034],[-.017,-.017],[-.017,.017],[0,0]].entries()){
          row(i,'stamp',{p:[x-u,.452+y,-2.176],j,k})
        }
      }
    }
    console.log(theme,id,'real samples',JSON.stringify(counts))
  }
  mains.push({theme,samples,models})
}
const header=[
  '#version 300 es','precision highp float;precision highp int;precision highp sampler2DArray;',
  '#define MOTOR_TRACTION','#define PORT_FACE','#define DIFFUSE','#define THIN_INSTANCES','#define UV1','#define VERTEXCOLOR',
  'uniform float yaw;uniform int scene;uniform float ticket;uniform vec3 observer,aim;uniform float zoom;',
  'mat3 rotation(){float c=cos(yaw),s=sin(yaw);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}'
].join('\n')
const vertex=[
  'layout(location=0)in vec3 position;layout(location=1)in vec3 normal;',
  'layout(location=2)in vec4 pigment;layout(location=3)in vec2 uv;layout(location=4)in vec4 portFace;',
  'layout(location=5)in vec3 viewSample;layout(location=6)in float chart;',
  'out vec4 fitted,vColor;out vec2 motorLights,vDiffuseUV;out vec3 componentP,P,N,look;',
  'uniform float total;',
  'void main(){',
  'mat4 finalWorld=mat4(rotation());',
  'float lot=scene==0?chart:ticket;',
  'vec4 motorDemand=vec4(0.,0.,signal,lot),motorPhase=vec4(0.,0.,dye,0.);',
  'if(signal>5.)motorDemand.w=5.;',
  'P=position;N=normal;componentP=position;vColor=pigment;fitted=portFace;vDiffuseUV=uv;motorLights=motorDemand.zw;',
  coachDye,
  'if(scene==0){gl_Position=vec4((float(gl_VertexID)+.5)*2./total-1.,0.,0.,1.);gl_PointSize=1.;look=viewSample;}',
  'else{look=observer-position;vec3 v=-look,f=normalize(aim-observer),r=normalize(cross(f,vec3(0.,1.,0.)));',
  'float z=dot(f,v);gl_Position=vec4(zoom*dot(v,r),1.75*zoom*dot(v,cross(r,f)),1.01*z-.46,z);}',
  '}',
].join('\n')
const fragment=[
  'in vec4 fitted,vColor;in vec2 motorLights,vDiffuseUV;in vec3 componentP,P,N,look;',
  'layout(location=0)out vec4 result;',
  'uniform int surface;',
  'uniform sampler2DArray grainMap,finishMap;',
  'const float tileMetres[8]=float[8](3.,2.3,1.7,1.9,3.,.9,.61,2.6);',
  'const float slopeRange[8]=float[8](.2,1.,1.,1.,.8,1.,1.,1.);',
  'struct Skin{vec3 tint;float height;vec3 bump;float rough;float metal;};',
  skin,fleetGLSL,trafficPaint,
  'void main(){',
  'vec3 lumenP=P,n=normalize(N),toView=normalize(look),viewDirectionW=rotation()*toView;',
  'vec3 dpx=scene==0?vec3(.002,0.,.0005):dFdx(P),dpy=scene==0?vec3(0.,.002,.001):dFdy(P);',
  'vec3 albedo=pow(vColor.rgb,vec3(2.2)),glow=vec3(0.),bump=vec3(0.);',
  'int stock=int(floor(fitted.z+.5));',
  'int layer=stock==65||stock==66?2:stock==67||stock==73?5:stock==74?0:1;',
  'float scale=stock==65?.52:stock==66?.31:stock==67?.34:stock==73?.17:stock==74?.86:.44;',
  'float finishMix=stock==65?.42:stock==66?.23:layer==5?.66:stock==68?.58:stock==74?.96:.41;',
  'float metal=stock==65?.85:stock==66?.95:0.,rough=.6,stockRough=fitted.w,ao=1.,kindOut=1.;',
  'Skin skin=lumenSkin(layer,lumenP,n,dpx,dpy,scale);',
  'albedo*=mix(vec3(1.),skin.tint,finishMix);',
  'metal=mix(metal,metal*(.4+.6*skin.metal),finishMix*.45);',
  finishStock,
  'bump+=finishMix*skin.bump*(1.-smoothstep(.02,.4,length(dpx)+length(dpy)));',
  'ao*=mix(1.,.72+.28*smoothstep(.1,.6,skin.height),finishMix);',
  'bool window=(vDiffuseUV.y< -9.96&&vDiffuseUV.y> -11.99)||stock==71;',
  'if(stock==70)glow=4.1*albedo;',
  'if(vDiffuseUV.y< -12.&&vDiffuseUV.y> -23.5){float cell=floor((-4.-vDiffuseUV.y)*.5);',
  'glow=cell==5.?vec3(.73,.879,.927):cell==6.?vec3(.529,.033,.022):vec3(.661,.223,.036);}',
  'if(window){kindOut=2.;albedo=vec3(.019,.036,.051);rough=.114;glow=vec3(.017);}',
  handoff,
  'if(any(isnan(albedo+glow+bump))||any(isinf(albedo+glow+bump))||isnan(rough+metal+ao)||isinf(rough+metal+ao)){result=vec4(1.,0.,1.,0.);return;}',
  'if(surface==1){result=vec4(sqrt(clamp(albedo,0.,1.)),rough);return;}',
  'if(surface==2){result=vec4(clamp(metal,0.,1.),ao,clamp(length(bump)*5.,0.,1.),float(stock)/255.);return;}',
  'if(surface==3){result=vec4(glow,1.);return;}',
  'if(surface==4){result=vec4(.5+.5*componentP,1.);return;}',
  'n=normalize(n+bump-n*dot(n,bump));if(dot(n,toView)<0.)n=-n;',
  'vec3 L=normalize(vec3(-.715,.8,.401)),R=reflect(-toView,n);',
  'float hemi=.5+.5*n.y,nd=max(0.,dot(n,L));',
  'float sheen=pow(1.-clamp(dot(n,toView),0.,1.),5.);',
  'float sky=smoothstep(-.19,.22+.3*rough,R.y);',
  'float arc=pow(max(0.,dot(R,L)),mix(182.,9.,rough));',
  'float rim=1.-smoothstep(.05,.09+.59*rough,abs(R.y-.418));',
  'vec3 spec=mix(vec3(.04),albedo,metal)+vec3(.56*sheen);',
  'vec3 reflected=spec*(.136+.61*sky+rim*(.69-.6*rough)+1.26*arc);',
  'if(stock==70||vDiffuseUV.y< -12.&&vDiffuseUV.y> -23.5)glow*=.018;',
  'vec3 c=albedo*(1.-metal)*(.342+.45*hemi+.763*nd)*ao+reflected*ao+glow;',
  'result=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);',
  '}',
].join('\n')

const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  for(const main of mains){
    const {samples,models,theme}=main
    const {capture,measure}=await page.evaluate(({header,vertex,fragment,substance,views,models,samples,theme})=>{
      const canvas=document.createElement('canvas'),W=686,H=392
      canvas.width=Math.max(W,samples.length);canvas.height=H
      const gl=canvas.getContext('webgl2',{antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:true})
      if(!gl)throw Error('missing WebGL2')
      gl.disable(gl.DITHER)
      const shader=(a,b)=>{
        const p=gl.createProgram()
        for(const [type,text] of [[gl.VERTEX_SHADER,a],[gl.FRAGMENT_SHADER,b]]){
          const s=gl.createShader(type)
          gl.shaderSource(s,text);gl.compileShader(s)
          if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){
            const log=gl.getShaderInfoLog(s),line=+(log.match(/0:(\d+):/)?.[1]??1)
            throw Error(log+'\n'+text.split('\n').map((v,i)=>(i+1)+' '+v).slice(Math.max(0,line-10),line+10).join('\n'))
          }
          gl.attachShader(p,s)
        }
        gl.linkProgram(p)
        if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
        return p
      }
      const loc=(p,k)=>gl.getUniformLocation(p,k)
      const scalar=(p,k,v)=>gl.uniform1f(loc(p,k),v)
      const number=(p,k,v)=>gl.uniform1i(loc(p,k),v)
      const gen=shader('#version 300 es\nout vec2 vUV;void main(){vUV=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(vUV*2.-1.,0.,1.);}',
        '#version 300 es\n'+substance)
      gl.useProgram(gen)
      const size=256,maps=[0,1].map(i=>{
        gl.activeTexture(gl.TEXTURE0+i)
        const t=gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D_ARRAY,t)
        gl.texStorage3D(gl.TEXTURE_2D_ARRAY,9,gl.RGBA8,size,size,8)
        gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
        return t
      })
      const fbo=gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,size,size)
      scalar(gen,'size',size)
      for(const i of [0,1,2,5]){
        scalar(gen,'range',i===0?.2:1)
        scalar(gen,'seed',100+i*977)
        scalar(gen,'layer',i)
        maps.forEach((t,k)=>gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+k,t,0,i))
        gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1])
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('tile target')
        gl.drawArrays(gl.TRIANGLES,0,3)
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      maps.forEach((t,k)=>{gl.activeTexture(gl.TEXTURE0+k);gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.generateMipmap(gl.TEXTURE_2D_ARRAY)})
      const requireClean=label=>{const code=gl.getError();if(code!==0)throw Error(label+' GPU error '+code)}
      requireClean('atlas')
      const programs=[0,1].map(update=>{
        const h=header+'\nuniform float signal,dye;\n'+(update?'#define LUMEN\n':'')
        const p=shader(h+vertex,h+fragment)
        gl.useProgram(p)
        number(p,'grainMap',0);number(p,'finishMap',1);scalar(p,'total',samples.length)
        return p
      })
      function attribute(i,size,data){
        gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
        gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
        gl.enableVertexAttribArray(i)
        gl.vertexAttribPointer(i,size,gl.FLOAT,false,0,0)
      }
      const dots=gl.createVertexArray()
      gl.bindVertexArray(dots)
      let start=0
      for(const [i,size] of [3,3,4,2,4,3,1].entries()){
        attribute(i,size,Float32Array.from(samples.flatMap(v=>v.line.slice(start,start+size))))
        start+=size
      }
      gl.viewport(0,0,samples.length,1)
      const get=(p,signal,yaw,dye)=>{
        gl.useProgram(p);number(p,'scene',0)
        scalar(p,'signal',signal);scalar(p,'yaw',yaw);scalar(p,'dye',dye)
        return [1,2,3,4].map(k=>{
          number(p,'surface',k)
          gl.clearColor(1.,0.,1.,0.);gl.clear(gl.COLOR_BUFFER_BIT)
          gl.drawArrays(gl.POINTS,0,samples.length)
          const data=new Uint8Array(4*samples.length)
          gl.readPixels(0,0,samples.length,1,gl.RGBA,gl.UNSIGNED_BYTE,data)
          requireClean('sample '+k)
          return data
        })
      }
      const difference=(a,b,i)=>Math.max(...a.map((x,k)=>Math.max(...x.slice(i*4,i*4+4).map((v,j)=>Math.abs(v-b[k][i*4+j])))))
      const controls=[]
      for(const [signal,yaw,dye] of [[-1,.75,2],[0,-.117,0],[1,1.314,3],[3,2.35,4],[6,-2.04,0]]){
        const [a,b]=programs.map(p=>get(p,signal,yaw,dye))
        controls.push({signal,yaw,dye,delta:Math.max(...samples.map((v,i)=>difference(a,b,i)))})
      }
      const [old,now]=programs.map(p=>get(p,4,.713,0))
      const yaw=get(programs[1],4,-2.296,0)
      const measure={controls,models:{},tyres:[],marks:[],stamp:[[],[]],protected:0,reoriented:0,invalid:0}
      for(const [i,v] of samples.entries()){
        const idx=i*4,read=b=>b.map(x=>Array.from(x.slice(idx,idx+4)))
        const a=read(old),b=read(now)
        if(b[2][3]!==255||![...a[0],...b[0]].every(Number.isFinite))measure.invalid++
        const entry=measure.models[v.id]??={hits:[],misses:[],clear:[],grille:[],metal:[]}
        if(v.role==='focus'){
          entry[v.goal?'hits':'misses'].push(Math.max(...b[2].slice(0,3)))
          for(let j=0;j<3;j++)measure.reoriented=Math.max(measure.reoriented,Math.abs(b[2][j]-yaw[2][idx+j]))
        }
        if(v.role==='stamp')measure.stamp[v.j].push(b[0].slice(0,3).reduce((x,y)=>x+y,0)/3)
        if(['stamp','glass','optics','enamel'].includes(v.role))
          measure.protected=Math.max(measure.protected,difference(old,now,i))
        if(v.role==='paint')entry.clear.push([a[0][3],b[0][3]])
        if(v.role==='trim')entry.grille.push([a[1][2],b[1][2]])
        if(v.role==='wheel')entry.metal.push([a[0][3],b[0][3]])
        if(v.role==='salt'||v.role==='tyre')measure.tyres.push([v.role,a[1][3],b[1][3],Math.max(...a[0].slice(0,3)),Math.max(...b[0].slice(0,3))])
      }
      if(models.length===0)return {measure}
      const data=(buffer,type)=>new type(Uint8Array.from(atob(buffer),x=>x.charCodeAt(0)).buffer)
      for(const model of models){
        model.vao=gl.createVertexArray()
        gl.bindVertexArray(model.vao)
        for(const [i,key] of ['position','normal','color','uv','panel'].entries()){
          attribute(i,[3,3,4,2,4][i],data(model[key],Float32Array))
        }
        const indices=data(model.indices,Uint32Array)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
        model.count=indices.length
      }
      gl.enable(gl.DEPTH_TEST);gl.viewport(0,0,W,H)
      const out=document.createElement('canvas')
      out.width=2*W;out.height=H*views.length+48
      const ink=out.getContext('2d')
      ink.fillStyle='#1b2123';ink.fillRect(0,0,out.width,48)
      ink.fillStyle='#f0f1e4';ink.font='19px sans-serif'
      ink.fillText('Existing display   /   '+theme,18,31)
      ink.fillText('Dry finish   /   same neutral light',W+18,31)
      for(const [r,v] of views.entries())for(const [k,p] of programs.entries()){
        const model=models.find(m=>m.id===v.id)
        gl.useProgram(p);gl.bindVertexArray(model.vao)
        number(p,'surface',0);number(p,'scene',1)
        scalar(p,'signal',4);scalar(p,'dye',0);scalar(p,'yaw',.839)
        gl.uniform3fv(loc(p,'observer'),v.eye)
        gl.uniform3fv(loc(p,'aim'),v.aim)
        scalar(p,'ticket',model.chart);scalar(p,'zoom',v.zoom)
        gl.clearColor(.58,.603,.604,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
        gl.drawElements(gl.TRIANGLES,model.count,gl.UNSIGNED_INT,0)
        requireClean('sheet')
        ink.drawImage(canvas,0,canvas.height-H,W,H,k*W,r*H+48,W,H)
      }
      return {measure,capture:out.toDataURL('image/jpeg',.971).split(',')[1]}
    },{header,vertex,fragment,substance,views,models,samples,theme})
    if(capture)writeFileSync('salon-'+theme+'.jpg',Buffer.from(capture,'base64'))
    const mean=a=>a.reduce((v,x)=>v+x,0)/Math.max(1,a.length)
    const summary=x=>x.length?[0,1].map(j=>+mean(x.map(v=>v[j]/255)).toFixed(4)):[]
    const salt=measure.tyres.filter(v=>v[0]==='salt')
    const fresh=measure.tyres.filter(v=>v[0]==='tyre')
    const peak=x=>Math.max(...x)
    console.log(theme,samples.length,'point records',measure.controls)
    console.log('Dry grit / rubber',salt.length,fresh.length,'peak',peak(salt.map(v=>v[3])),peak(salt.map(v=>v[4])),peak(fresh.map(v=>v[4])))
    console.log('Control drift',measure.protected,'rotation residual',measure.reoriented,'invalid',measure.invalid,'Sumi stamps',measure.stamp)
    for(const [id,v] of Object.entries(measure.models))console.log(id,'rough',summary(v.clear),'grille slope',summary(v.grille),'wheel rough',summary(v.metal),'tube',v.hits,'between',v.misses)
    assert(measure.controls.every(v=>v.delta<=1),'unrelated traffic changed')
    assert.equal(measure.invalid,0)
    assert.equal(measure.protected,0,'stamps, lenses, glass or ordinary enamel affected')
    assert(measure.reoriented<=1,'reflection detached on yaw')
    assert(salt.length>0&&fresh.length>0&&salt.every(v=>v[1]===74&&v[2]===67))
    assert(peak(salt.map(v=>v[4]))<=peak(fresh.map(v=>v[4]))+3,'pale patches')
    for(const [j,mask] of [6,7].entries()){
      const die=measure.stamp[j]
      assert.equal(die.length,7)
      const white=die.filter((_,k)=>(mask&(1<<k))===0),black=die.filter((_,k)=>(mask&(1<<k))!==0)
      assert(Math.min(...white)-Math.max(...black)>45,'lost registration')
    }
    for(const id of [10,11,12,13,14,15,17]){
      const {clear,hits,misses,grille}=measure.models[id]
      assert(clear.length&&grille.length&&hits.length&&misses.length)
      assert(peak(hits)>4&&peak(misses)===0,'tube placement '+id)
      assert(summary(clear)[1]<summary(clear)[0]&&summary(clear)[1]>.122,'paint roughness '+id)
      assert(summary(grille)[1]<.39*summary(grille)[0],'grille noise '+id)
    }
  }
} finally {await browser.close()}
