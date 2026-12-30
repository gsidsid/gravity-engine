// Hosted only. Replay a captured production frame. For the independent
// control, generate a curved die and a flat reference with known energy.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {library,root} from '../terrace/load.mjs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const {smoothShader,traceShader,shadeShader}=await library('../light/passes.ts')
const stock="\nprecision highp float;\nprecision highp int;\nin vec2 vUV;\nlayout(location=0) out vec4 bounce;\nlayout(location=1) out vec4 mirror;\nuniform vec4 lens;\nuniform vec2 clip;\nuniform mat4 observer;\n// Equivalent to near*far / (far-z*(far-near)), without losing the\n// near plane to subtraction when the horizon is many kilometres away.\nfloat metres(float z){return clip.x/(max(0.,1.-z)+z*(clip.x/clip.y));}\nvec3 viewRay(vec2 uv){\n  vec2 ndc=uv*2.-1.;\n  return vec3((ndc.x+lens.z)*lens.x,(ndc.y+lens.w)*lens.y,-1.);\n}\nvec3 worldAt(vec2 uv,float depth){return (observer*vec4(viewRay(uv)*depth,1.)).xyz;}\nvec3 octDecode(vec2 e){\n  vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));\n  float t=max(-n.z,0.);\n  n.x+=n.x>=0.?-t:t;n.y+=n.y>=0.?-t:t;\n  return normalize(n);\n}\nvec3 normalOf(vec4 g){\n  vec4 b=floor(g*255.+.5);\n  return octDecode((b.xy*256.+b.zw)/65535.*2.-1.);\n}\nvec2 octEncode(vec3 n){\n  n/=max(1e-8,abs(n.x)+abs(n.y)+abs(n.z));\n  return n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);\n}\n\nuniform sampler2D bounceMap,mirrorMap,guideMap,countMap,surfaceBase,surfaceMeta;\nuniform vec2 full,streetLens,pathCorner;\nuniform float stride,level;\nfloat lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}\nvoid main(){\n  ivec2 p=ivec2(gl_FragCoord.xy),size=textureSize(guideMap,0);\n  vec4 g=texelFetch(guideMap,p,0),b=texelFetch(bounceMap,p,0),m=texelFetch(mirrorMap,p,0);\n  // The first level moves the sun's visibility into the bounce alpha.\n  if(level<.5)b.a=g.w;\n  bounce=b;mirror=m;\n  if(g.z==0.)return;\n  float count=texelFetch(countMap,p,0).a;\n  vec3 N=octDecode(g.xy);\n  ivec2 o=ivec2(pathCorner);\n  ivec2 q=min(p*2+o,ivec2(full)-1);\n  float depth=abs(g.z),rough=texelFetch(surfaceBase,q,0).a;\n  // At grazing incidence a street light is a very narrow target. Samples\n  // next to one another can differ by orders of magnitude on the *same*\n  // pool. A luminance rejection test mistakes every such return for an\n  // edge. Reconstruct that energy in the receiving plane instead.\n  float road=0.,lacquer=0.;\n  int receiver=0;\n  if(streetLens.x>.01&&depth<91.&&rough<.44){\n    receiver=int(texelFetch(surfaceMeta,q,0).a*255.+.5);\n    if(receiver==1||receiver==7)road=streetLens.x*smoothstep(.10,.68,streetLens.y)\n      *smoothstep(.83,.985,N.y)*(1.-smoothstep(.223,.365,rough))*(1.-smoothstep(55.,91.,depth));\n    if(receiver>=249)lacquer=streetLens.x*(1.-smoothstep(22.,39.,depth))\n      *(1.-smoothstep(.31,.44,rough));\n  }\n  vec2 up=vec2(observer[0].y,observer[1].y);\n  up*=inversesqrt(max(dot(up,up),.00001));\n  float pixel=depth*lens.y*4./full.y;\n  float l=lum(b.rgb),loose=mix(4.,1.1,min(1.,count/24.));\n  vec4 sb=b*.14,sm=m*.14;float wb=.14,ws=.14,wm=.14,sun=b.a*.14;\n  vec3 P=vec3(viewRay((vec2(p)+.5)/vec2(size)).xy*depth,-depth);\n  float glossy=smoothstep(.03,.45,rough)*min(1.,.25+m.a*.08);\n  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){\n    if(x==0&&y==0)continue;\n    ivec2 t=p+ivec2(x,y)*int(stride);\n    if(any(lessThan(t,ivec2(0)))||any(greaterThanEqual(t,size)))continue;\n    vec4 h=texelFetch(guideMap,t,0);\n    if(h.z==0.||(h.z<0.)!=(g.z<0.))continue;\n    vec3 M=octDecode(h.xy);\n    float near=clamp(dot(N,M),0.,1.);\n    float plane=abs(h.z)-depth;\n    // Depth slope expected from the surface's own tilt.\n    vec3 ray=viewRay((vec2(t)+.5)/vec2(size));\n    vec3 Q=ray*abs(h.z);\n    float offPlane=abs(dot(Q-P,N*mat3(observer)));\n    float e=pow(near,24.)*exp(-offPlane/(pixel*1.5+.0025*depth));\n    float k=(x==0||y==0)?.12:.075;\n    vec4 c=texelFetch(bounceMap,t,0);\n    float s=level<.5?h.w:c.a;\n    float w=k*e*exp(-abs(lum(c.rgb)-l)/(loose*(.06+l)));\n    sb+=vec4(c.rgb,0.)*w;wb+=w;\n    if(level<2.5){float u=k*e*exp(-abs(s-b.a)*(level<.5?1.:3.));sun+=s*u;ws+=u;}\n    vec4 r=texelFetch(mirrorMap,t,0);\n    float v=k*pow(near,mix(400.,24.,glossy))*e*glossy*exp(-abs(lum(r.rgb)-lum(m.rgb))/(2.5*(.1+lum(m.rgb))));\n    if(road+lacquer>.01&&near>.82){\n      int target=int(texelFetch(surfaceMeta,min(t*2+o,ivec2(full)-1),0).a*255.+.5);\n      if(target==receiver){\n        // Each level doubles the stride. Reconstruct the footprint first,\n        // then taper across it, retaining a longer tail along projected up.\n        float along=dot(up,normalize(vec2(float(x),float(y))));\n        float tail=along*along;\n        float axis=level<.5?1.:level<1.5?.55+.45*tail:level<2.5?.105+.69*tail*tail:.285*tail*tail;\n        float film=pow(near,18.)*exp(-offPlane/(.009+2.18*pixel+.0018*depth));\n        float coat=pow(near,52.)*e*(level<.5?.92:level<1.5?.46:.041);\n        v=mix(v,k*(road*film*axis+lacquer*coat)/max(.01,road+lacquer),max(road,lacquer));\n      }else v*=1.-max(road,lacquer);\n    }\n    // What a dull surface beside smooth water or metal sends back is not what\n    // the smooth one mirrors. It would shine as a pale rim around it.\n    if(rough<.3&&v>0.){\n      float other=texelFetch(surfaceBase,min(t*2+o,ivec2(full)-1),0).a;\n      v*=1.-smoothstep(.1,.3,other-rough);\n    }\n    sm+=r*v;wm+=v;\n  }\n  bounce=vec4(sb.rgb/wb,sun/ws);\n  mirror=sm/wm;\n}"
const modes=[['existing',stock],['candidate',smoothShader],...[["07",".07",".035",".54","7.","2.75"],["strong",".136",".092",".56","5.","2.75"],["second",".115",".068",".31","5.","2.75"],["equilibrium",".148",".131",".38","5.","2.75"],["full",".15",".119",".64","3.","3.11"],["corner",".166",".11",".488","3.5","2.4"],["slight",".142",".102",".71","3.5","2.72"],["tight",".15",".097",".43","13.","1.9"],["max",".199",".13",".61","10.","1.81"]].map(([name,p,q,g,n,m])=>[name,smoothShader.replace('?.07:.035','?'+p+':'+q).replace('range*.782','range*'+g).replace('near,5.','near,'+n).replace('pixel*2.75','pixel*'+m)])]
const capture=process.argv[2]
const survey=capture?JSON.parse(readFileSync(capture,'utf8')):null
if(survey){
  assert(!survey.first.error,survey.first.error);assert(!survey.last.error,survey.last.error)
  console.log('Real frame',survey.first.frame,survey.first.uniforms.full,survey.first.crop,survey.first.uniforms.streetLens)
  assert.equal(survey.first.frame,survey.last.frame)
}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const sharp=createRequire(new URL('station.ts',root))('sharp')
try{
const page=await browser.newPage()
const data=await page.evaluate(({modes,survey,other})=>{
  const canvas=document.createElement('canvas')
  const g=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:false,depth:false})
  if(!g.getExtension('EXT_color_buffer_float'))throw Error('need float')
  function glok(when){const err=g.getError();if(err!==g.NO_ERROR)throw Error(when+': '+err)}
  function part(type,s){
    const sh=g.createShader(type)
    g.shaderSource(sh,s.includes('#version')?s:'#version 300 es\n'+s);g.compileShader(sh)
    if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh))
    return sh
  }
  for(const src of other)g.deleteShader(part(g.FRAGMENT_SHADER,src))
  function make(src){
    const gl=g.createProgram()
    g.attachShader(gl,part(g.VERTEX_SHADER,'precision highp float; out vec2 vUV; void main(){ vUV=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.); gl_Position=vec4(2.*vUV-1.,0.,1.); }'))
    g.attachShader(gl,part(g.FRAGMENT_SHADER,src));g.linkProgram(gl)
    if(!g.getProgramParameter(gl,g.LINK_STATUS))throw Error(g.getProgramInfoLog(gl))
    return gl
  }
  function tex(w,h,type=g.FLOAT){
    const t=g.createTexture()
    g.bindTexture(g.TEXTURE_2D,t)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
    g.texImage2D(g.TEXTURE_2D,0,type===g.UNSIGNED_BYTE?g.RGBA8:g.RGBA16F,w,h,0,g.RGBA,type,null)
    return t
  }
  function array(v){
    if(v.data)return v.data
    let raw=atob(v.content)
    const u=new Uint8Array(raw.length)
    for(let i=0;i<raw.length;i++)u[i]=raw.charCodeAt(i)
    return v.type===g.FLOAT?new Float32Array(u.buffer):v.type===g.HALF_FLOAT?new Uint16Array(u.buffer):u
  }
  function fixture(seed,subject){
    const w=288,h=144,base={crop:[0,0,w*2,h*2],
      uniforms:{full:[w*2,h*2],observer:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],lens:[.916,.458,0,0],pathCorner:[seed&1,(seed>>1)&1],streetLens:[1,0]}}
    const mask=seed%3
    for(const k of ['guideMap','bounceMap','mirrorMap','surfaceBase','surfaceMeta']){
      const scale=k.startsWith('surface')?2:1
      base[k]={type:g.FLOAT,width:w*scale,height:h*scale,data:new Float32Array(4*w*h*scale**2)}
    }
    function unit(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed+.5)/4294967296}
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const col=x<38||x>=w-38,sign=((x>>1)&1)*2-1
      const a=(y-72)/7,ny=(.41*Math.exp(-a*a)-.074)*Math.sin(.2+x/107)
      const nz=Math.sqrt(1-ny*ny),p=(w*y+x)*4
      const depth=col?8:4+.011*Math.cos(a)+x*.0006
      const z=col?2:.43
      const noise=.32*(unit()+unit()+unit()-1.5)+sign*.16*(y%2?1:-1)
      let light=z*(1+noise+(unit()<.019?1.9:0))
      base.guideMap.data.set([0,ny/(nz+Math.abs(ny)),depth,x>144?1:0],p)
      base.bounceMap.data.set([light,light*.97,light*.875,3+mask*13],p)
      base.mirrorMap.data.set([.03+.32*unit(),.15,.23,3],p)
      for(let a=0;a<2;a++)for(let b=0;b<2;b++){
        const j=4*((2*y+b)*w*2+2*x+a)
        base.surfaceBase.data.set([.35,.43,.49,subject===2?.07:.175],j)
        base.surfaceMeta.data.set([subject===2?0:.17,1,.88,(col?7:[249,1,249,255,250][subject])/255],j)
      }
    }
    return base
  }
  const variants=modes.map(([label,src])=>[label,make(src)])
  const lum=(a,i)=>.2126*a[i]+.7152*a[i+1]+.0722*a[i+2]
  const panels=[]
  function apply(src,regions,save){
    const [x,y,w,h]=src.crop.map(v=>v>>1),[W,H]=src.uniforms.full.map(v=>Math.ceil(.5*v))
    const from={}
    for(const n of ['bounceMap','mirrorMap','guideMap','surfaceBase','surfaceMeta']){
      const f=src[n]
      if(!f||f.unsupported)throw Error('missing '+n)
      const upper=n.startsWith('surface'),D=upper?2:1
      const [u,v]=upper?src.uniforms.full:[W,H]
      from[n]=tex(u,v,f.type)
      g.texSubImage2D(g.TEXTURE_2D,0,x*D,y*D,f.width,f.height,g.RGBA,f.type,array(f))
      glok(n)
    }
    const next=Array.from({length:2},()=>{
      const fb=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,fb)
      const bounceMap=tex(W,H),mirrorMap=tex(W,H)
      g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,bounceMap,0)
      g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT1,g.TEXTURE_2D,mirrorMap,0)
      g.drawBuffers([g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1])
      if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('Incomplete')
      return {fb,bounceMap,mirrorMap}
    })
    const inputs=Object.keys(from).concat(['countMap'])
    function run(prog){
      g.useProgram(prog)
      const loc=k=>g.getUniformLocation(prog,k)
      const v=src.uniforms
      g.uniformMatrix4fv(loc('observer'),false,v.observer)
      g.uniform4fv(loc('lens'),v.lens)
      for(const k of ['full','pathCorner','streetLens'])g.uniform2fv(loc(k),v[k])
      let prev=from
      g.viewport(x,y,w,h)
      for(let k=0;k<4;k++){
        const dest=next[k&1]
        g.bindFramebuffer(g.FRAMEBUFFER,dest.fb)
        g.uniform1f(loc('level'),k);g.uniform1f(loc('stride'),1<<k)
        inputs.forEach((n,j)=>{
          g.activeTexture(g.TEXTURE0+j)
          g.bindTexture(g.TEXTURE_2D,n==='countMap'?from.bounceMap:(prev[n]??from[n]))
          g.uniform1i(loc(n),j)
        })
        g.drawArrays(g.TRIANGLES,0,3);glok('wave '+k)
        prev=dest
      }
      const read=i=>{
        g.readBuffer(g.COLOR_ATTACHMENT0+i)
        const data=new Float32Array(w*h*4)
        g.readPixels(x,y,w,h,g.RGBA,g.FLOAT,data)
        glok('read')
        return data
      }
      return [read(0),read(1)]
    }
    const output=variants.map(([,prog])=>run(prog))
    for(const f of next){g.deleteFramebuffer(f.fb);g.deleteTexture(f.mirrorMap);g.deleteTexture(f.bounceMap)}
    Object.values(from).forEach(t=>g.deleteTexture(t))
    const [base,alt]=output
    let sun=0,mirror=0,changed=0,bad=0,check=0
    for(let v=18;v<h-18;v++)for(let u=18;u<w-18;u++){
      const i=4*(w*v+u)
      sun=Math.max(sun,Math.abs(base[0][i+3]-alt[0][i+3]))
      for(let j=0;j<4;j++){
        if(!Number.isFinite(alt[0][i+j]+alt[1][i+j]))bad++
        mirror=Math.max(mirror,Math.abs(base[1][i+j]-alt[1][i+j]))
      }
      if(base[0][i]!==alt[0][i])changed++
    }
    let rawMatch=null
    if(survey&&src===survey.first&&survey.last?.bounceMap?.content){
      const t=survey.last.bounceMap,arr=array(t)
      function half(v){return((v&32768)?-1:1)*((v&31744)?1+(v&1023)/1024:(v&1023)/512)*2**(((v>>10)&31)-15)}
      let n=0,s=0,max=0
      for(let v=18;v<h-18;v++)for(let u=18;u<w-18;u++){
        const i=4*(w*v+u)
        const diff=Math.abs(base[0][i]-(t.type===g.HALF_FLOAT?half(arr[i]):arr[i]))
        if(diff<.0004)check++
        n++;s+=diff;max=Math.max(diff,max)
      }
      rawMatch={n,check,mean:s/n,max}
    }
    if(save){
      const can=document.createElement('canvas')
      can.width=w*2;can.height=h
      const ctx=can.getContext('2d'),pic=ctx.createImageData(w*2,h)
      output.slice(0,2).forEach(([buf],k)=>{
        for(let v=0;v<h;v++)for(let u=0;u<w;u++){
          const src=4*(v*w+u),dst=4*((h-1-v)*w*2+u+k*w)
          for(let j=0;j<3;j++)pic.data[dst+j]=255*Math.pow(Math.max(0,buf[src+j]),.72)
          pic.data[dst+3]=255
        }
      })
      ctx.putImageData(pic,0,0)
      panels.push(can.toDataURL('image/png').split(',')[1])
    }

    function patch(buf,region){
      let [a,b,L,T]=region
      let n=0,sum=0,squares=0,horizontal=0,vertical=0,bands=0,wiggle=0,inside=0
      for(let j=b;j<b+T;j++)for(let i=a;i<a+L;i++){
        const p=4*(j*w+i),f=lum(buf,p)
        sum+=f;squares+=f*f;n++
        if(i===a||j===b||i===a+L-1||j===b+T-1)continue
        const lo=lum(buf,p-4),hi=lum(buf,p+4),up=lum(buf,p+4*w),down=lum(buf,p-4*w)
        horizontal+=(f-lo)**2;vertical+=(f-up)**2
        bands+=(f-.5*(up+down))**2;wiggle+=(f-.5*(hi+lo))**2;inside++
      }
      const mean=sum/n
      return {mean,dev:Math.sqrt(Math.max(0,squares/n-mean*mean)),dx:Math.sqrt(horizontal/inside),dy:Math.sqrt(vertical/inside),cx:Math.sqrt(wiggle/inside),cy:Math.sqrt(bands/inside)}
    }
    const gauges=Object.fromEntries(Object.entries(regions).map(([name,r])=>[name,output.map(([d])=>patch(d,r))]))
    return {sun,mirror,changed,bad,rawMatch,gauges}
  }
  const trial={}
  for(let i=0;i<5;i++){
    trial['test'+i]=apply(fixture(i+8,i),{plate:[59,34,172,76],fold:[116,64,125,17],edge:[39,45,28,37]},!i)
  }
  if(survey){
    const {full:[W,H]}=survey.first.uniforms
    const [x,y]=survey.first.crop
    function roi(X,Y,Wd,Ht){
      return [Math.floor((X*W/1264-x)/2),Math.floor((H-(Y+Ht)*H/711-y)/2),Math.floor(Wd*W/2528),Math.floor(Ht*H/1422)]
    }
    trial.road=apply(survey.first,{front:roi(675,399,137,51),rear:roi(519,401,109,49),kick:roi(656,443,139,14),glass:roi(468,297,79,45)},true)
  }
  return {trial,panels}
},{modes,survey,other:[traceShader,shadeShader]})
writeFileSync('doorMeter.json',JSON.stringify(data.trial,null,2))
for(const [i,p] of data.panels.entries())await sharp(Buffer.from(p,'base64')).resize({width:1080,kernel:'nearest'}).jpeg({quality:97}).toFile('doorPress-'+i+'.jpg')
for(const [k,v] of Object.entries(data.trial)){
  const {sun,mirror,changed,bad,rawMatch,gauges}=v
  console.log(k,{sun,mirror,changed,bad,rawMatch})
  if(k==='test0'||k==='road')for(const [id,entries] of Object.entries(gauges))for(let n=1;n<entries.length;n++){
const a=entries[0],b=entries[n];
    const diff=key=>+(100*(b[key]/a[key]-1)).toFixed(3)
    console.log(k,id,modes[n][0],'mean/dx/dy/cx/cy %',...['mean','dx','dy','cx','cy'].map(diff))
  }
  assert.equal(sun,0);assert.equal(bad,0);assert.equal(mirror,0)
  if(k!=='test0'&&k!=='road')assert.equal(changed,0)
  if(k==='test0')assert(changed>100&&Math.abs(gauges.plate[0].mean/gauges.plate[1].mean-1)<.022)
}
if(survey)assert(data.trial.road.rawMatch?.mean<.00038)
}finally{await browser.close()}
