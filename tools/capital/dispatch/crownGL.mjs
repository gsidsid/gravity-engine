// Hosted only. Exercise both material paths with the authored, indexed
// arborist charts and untagged stock controls under SwiftShader.
import assert from 'node:assert/strict'
import {readFileSync, writeFileSync} from 'node:fs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {Works,library,root} from '../terrace/load.mjs'
const source=p=>readFileSync(new URL(p,root),'utf8')
const {botanicalSubstrate,botanicalFinish,botanicalStandard}=await library('arboretum/finish.ts')
const stock=source('port/stock.ts'),primary=source('port/stockShader.ts')
for(const hook of ['botanicalSubstrate','botanicalFinish'])assert.ok(primary.includes('$'+'{'+hook+'}'))
assert.ok(stock.includes('$'+'{botanicalStandard}'))
const take=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)}
const ordinary=take(stock,'if(stock==74.){','if(stock>=76.').replace('$'+'{botanicalStandard}',()=>botanicalStandard)
const block=take(primary,'}else if(stock==74){','}else if(stock>=76')
assert(block.includes('$'+'{botanicalSubstrate}'))
assert.match(source('port/finish.ts'),/CITY_COVER:\s*!!this\.surfaces/)
const weather=source('port/weathering.ts')
const noise=take(weather,'float siteHash(vec2','\x60')+'\n'+take(weather,'float siteBand(','vec2 siteWind(')
const {coppice}=await library('../citykit/landscape/coppice.ts')
const {sprayFinish}=await library('landscape/filaments.ts')
assert.ok(botanicalStandard.includes(sprayFinish)&&botanicalFinish.includes(sprayFinish))
assert.ok(!/discard|gl_FragDepth|texture\w*\(/.test(sprayFinish))
const {prepareWorks}=await library('../port/prepared.ts')
const {finish}=await library('../view/slices.ts')
const models=[]
const encode=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
for(const [band,theme] of ['alpine','ice','badlands'].entries()){
  for(const l of [0,1,2]){
    const w=new Works()
    coppice(w,theme,l,0,0,0,91)
    const built=finish(prepareWorks(w,false,true)), {data:d,panel:finishData}=built
    const {normal,position,indices,uv,color}=d
    const flags=new Uint8Array(uv.length/2),out=new Float32Array(flags.length*13)
    let blades=0,bark=0,controls=0,shaft=0,high=-99
    for(let i=0;i<flags.length;i++){
      const s=uv[i*2],t=-uv[i*2+1],m=finishData[4*i+2]
      if(t>61&&t<62){
        const b=Math.floor((t-61.02+.004)/.306)
        assert.equal(b,band)
        const side=t-61.02-.306*b>.148?1:0
        flags[i]=1+side;blades++
        assert(s>.0501&&s<.101)
      }else if(t>65&&t<70){flags[i]=3;bark++}
      else if(m===74)controls++
      if(flags[i]){
        assert.equal(m,74)
        assert(s>.049&&s<.951)
        assert(!finishData[4*i]&&!finishData[4*i+1])
      }
      high=Math.max(high,position[i*3+1])
      out.set(position.subarray(3*i,3*i+3),i*13)
      out.set(normal.subarray(3*i,3*i+3),i*13+3)
      out.set(color.subarray(4*i,4*i+3),i*13+6)
      out.set(uv.subarray(i*2,i*2+2),i*13+9)
      out.set(finishData.subarray(4*i+2,4*i+4),i*13+11)
    }
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2]
      assert.equal(flags[a],flags[b]);assert.equal(flags[a],flags[c])
      if(flags[a]===3){
        const u=[a,b,c].map(k=>uv[k*2]);assert(Math.max(...u)-Math.min(...u)<.31)
        shaft++
      }
    }
    assert(blades>200&&bark>33&&controls>6&&shaft>19)
    console.log(theme,l,{blades,bark,controls,shaft})
    assert(indices instanceof Uint16Array)
    models.push({theme,l,high,vertices:encode(out),indices:encode(indices)})
  }
}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try {
  const page=await browser.newPage()
  const test=await page.evaluate(({noise,ordinary,substrate,relief,models})=>{
    const W=462,H=482
    function slate(width,height){
      const c=document.createElement('canvas');c.width=width;c.height=height;return c
    }
    const cell=slate(W,H)
    const gl=cell.getContext('webgl2',{preserveDrawingBuffer:true,alpha:true,premultipliedAlpha:false,antialias:true})
    gl.disable(gl.DITHER)
    const require=(q,msg)=>{if(!q)throw Error(msg)}
    const pre='#version 300 es\nprecision highp float;\nprecision highp int;\n'
    const shader=(source,stage)=>{
      const item=gl.createShader(stage);gl.shaderSource(item,source);gl.compileShader(item)
      if(!gl.getShaderParameter(item,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(item)+' '+source)
      return item
    }
    const logs=[]
    const compile=(render,fallback,flags)=>{
      const options=flags.map(f=>'#define '+f+'\n').join('')
      const program=gl.createProgram()
      const source=render?
        'layout(location=0)in vec3 a;layout(location=1)in vec3 n;layout(location=2)in vec3 c;layout(location=3)in vec2 u;layout(location=4)in vec2 m;'+
        'out vec3 pos,N,tint;out vec2 st,coat;uniform vec3 mid;uniform float zoom;'+
        'void main(){vec3 q=a-mid;pos=a;N=n;tint=c;st=u;coat=m;gl_Position=vec4(q.x*zoom,q.y*zoom*462./482.,-q.z*.13,1.);}'
        :'void main(){vec2 q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(q,0.,1.);}'
      const fragment=pre+options+noise+'\n'+
        'uniform vec4 chart;uniform float stockInput;uniform bool on;out vec4 result;'+
        (render?'in vec3 pos,N,tint;in vec2 st,coat;':'')+
        'void main(){'+
        (render?'vec2 vDiffuseUV=st;float code=coat.x;float stockRough=coat.y;vec3 paint=tint;vec3 p=pos;':
          'vec2 vDiffuseUV=chart.xy+gl_FragCoord.xy*chart.zw;float code=stockInput;float stockRough=.81;vec3 paint=vec3(.45,.6,.37);vec3 p=vec3(gl_FragCoord.xy*.004,0.);')+
        'vec2 duv=dFdx(vDiffuseUV),duw=dFdy(vDiffuseUV);vec3 dpx=dFdx(p),dpy=dFdy(p);'+
        'vec3 albedo=paint,bump=vec3(0.);float rough=stockRough,metal=.21,finishMix=.96,ao=1.;'+
        'vec4 color=vec4(paint,1.);float speck=.15,pits=.27,macro=.6;'+
        (fallback?'float stock=floor(code+.5);\n'+ordinary+'\nalbedo=color.rgb;':
          'int stock=int(floor(code+.5)); if(stock==74){\n'+substrate+'\n}\n'+relief+'\n')+
        (render?
          'vec3 norm=normalize(N+(on?bump:vec3(0.)));float d=max(dot(norm,normalize(vec3(.49,.93,.45))),0.);'+
          'vec3 c=on?albedo:paint;result=vec4(c*(.854+.587*d),1.);':
          'bool valid=!(any(isnan(albedo))||any(isinf(albedo))||isnan(rough)||any(isinf(bump))||any(isnan(bump)));'+
          'result=vec4(albedo.g,rough,.5+bump.x,valid?finishMix:0.);')+'}'
      gl.attachShader(program,shader(pre+source,gl.VERTEX_SHADER))
      gl.attachShader(program,shader(fragment,gl.FRAGMENT_SHADER))
      gl.linkProgram(program)
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
      gl.useProgram(program)
      return program
    }

    const flags=['PORT_FACE','DIFFUSE','THIN_INSTANCES','CITY_COVER']
    const samples=[]
    for(const fallback of [false,true]){
      const active=fallback?flags.filter(q=>q!=='CITY_COVER'):flags
      for(const extra of ['active','CITY_SHAPES','MOTOR_TRACTION','INTERCITY_TRACK','non-instance','other-city']){
        if(fallback&&extra==='other-city')continue
        const options=extra==='active'?active:extra==='non-instance'?active.filter(f=>f!=='THIN_INSTANCES'):
          extra==='other-city'?active.filter(f=>f!=='CITY_COVER'):[...active,extra]
        const prog=compile(false,fallback,options)
        const w=179,h=98
        gl.viewport(0,0,w,h)
        const sample=(x,y,r,s,stock,enabled)=>{
          gl.uniform4f(gl.getUniformLocation(prog,'chart'),x,y,r/w,s/h)
          gl.uniform1f(gl.getUniformLocation(prog,'stockInput'),stock)
          gl.drawArrays(gl.TRIANGLES,0,3)
          const pixels=new Uint8Array(w*h*4)
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          require(gl.getError()===gl.NO_ERROR,'raster error')
          let low=255,high=0,alpha=255,top=0,bump=0,q=0,sum=0
          for(let i=0;i<pixels.length;i+=4){
            low=Math.min(low,pixels[i]);high=Math.max(high,pixels[i]);sum+=pixels[i]
            alpha=Math.min(alpha,pixels[i+3]);top=Math.max(top,pixels[i+3])
            bump=Math.max(bump,Math.abs(pixels[i+2]-127.5))
            q=Math.max(q,Math.abs(pixels[i+1]/255-.81))
          }
          const metric={fallback,extra,stock,x,y,lo:low,hi:high,mean:sum/(w*h),alpha,top,bump,q}
          require(alpha>0&&q<.19&&low>28&&bump<68,JSON.stringify(metric))
          if(enabled&&extra==='active'){
            require(high-low>9&&(!fallback?top<10&&bump>1.2:true),'flat '+JSON.stringify(metric))
          }else {
            require(high===low&&Math.abs(low-(fallback&&stock===74?152:153))<=1&&top>241&&alpha===top,
              'untagged stock changed '+JSON.stringify(metric))
          }
          samples.push(metric)
          return metric
        }
        for(const climate of [0,1,2]){
          const pad=sample(.055,-61.021-.306*climate,.04,-.136,74,true)
          const low=sample(.055,-61.172-.306*climate,.04,-.136,74,true)
          if(extra==='active')require(low.mean>pad.mean*1.036,'underside scatter '+JSON.stringify({pad,low}))
          const face=sample(.115,-61.022-.306*climate,.77,-.135,74,true)
          const back=sample(.115,-61.173-.306*climate,.77,-.135,74,true)
          if(extra==='active')require(back.mean>face.mean*1.081,'underside should scatter '+JSON.stringify({face,back}))
        }
        sample(.05,-65.02,.9,-.69,74,true)
        sample(.03,-8,.16,-.88,74,false)
        sample(.01,-65,.02,-.5,74,false)
        sample(.056,-61.028,.037,-.13,72,false)
        sample(.112,-61.028,.77,-.13,72,false)
        sample(.115,-65.26,.74,-.14,68,false)
      }
    }
    const program=compile(true,false,flags)
    const panel=slate(4*W,3*H),target=panel.getContext('2d')
    const from64=text=>Uint8Array.from(atob(text),s=>s.charCodeAt(0)).buffer
    const uniform=(key)=>gl.getUniformLocation(program,key)
    gl.enable(gl.DEPTH_TEST)
    gl.viewport(0,0,W,H)
    for(const [j,parts] of models.entries()){
      const coords=new Float32Array(from64(parts.vertices)),order=new Uint16Array(from64(parts.indices))
      const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
      gl.bufferData(gl.ARRAY_BUFFER,coords,gl.STATIC_DRAW)
      const count=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,count)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,order,gl.STATIC_DRAW)
      let at=0
      for(const [i,size] of [3,3,3,2,2].entries()){
        gl.vertexAttribPointer(i,size,gl.FLOAT,false,52,at);gl.enableVertexAttribArray(i);at+=4*size
      }
      const row=Math.floor(j/3)
      for(const close of parts.l===2?[false,true]:[false]){
        const pictures=[]
        for(let k=0;k<2;k++){
          const subject=close?[0,parts.high*.69,0]:[0,parts.high*.5,0]
          gl.uniform3f(uniform('mid'),...subject)
          gl.uniform1f(uniform('zoom'),close?.461:Math.min(.173,1.973/parts.high))
          gl.uniform1i(uniform('on'),k)
          gl.clearColor(.631,.649,.654,1)
          gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
          gl.drawElements(gl.TRIANGLES,order.length,gl.UNSIGNED_SHORT,0)
          require(gl.getError()===gl.NO_ERROR,'model draw error')
          const pixels=new Uint8Array(4*W*H);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          pictures.push(pixels)
          if(k)target.drawImage(cell,W*(close?3:parts.l),H*row)
        }
        let altered=0,cover=0
        for(let c=0;c<pictures[0].length;c+=4){
          if(Math.abs(pictures[0][c+1]-pictures[1][c+1])>=2)altered++
          if(pictures[0][c+1]<158)cover++
          require(pictures[0][c+3]===pictures[1][c+3],'alpha')
        }
        logs.push({theme:parts.theme,level:parts.l,close,altered,cover})
        require(altered>380&&cover>1080,JSON.stringify(logs))
      }
    }
    return {logs,samples:samples.filter(q=>q.extra==='active'),n:samples.length,jpeg:panel.toDataURL('image/jpeg',.952).split(',')[1]}
  },{noise,ordinary,substrate:botanicalSubstrate,relief:botanicalFinish,models})
  console.log(JSON.stringify({n:test.n,logs:test.logs,samples:test.samples}))
  writeFileSync(process.argv[2]??'crownGL.jpg',Buffer.from(test.jpeg,'base64'))
}finally{await browser.close()}
