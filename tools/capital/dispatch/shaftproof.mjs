import {createServer} from '../../../apps/web/node_modules/vite/dist/node/index.js'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const server=await createServer({root:process.cwd()+'/apps/web',configFile:false,appType:'custom',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false},optimizeDeps:{noDiscovery:true,include:[]}})
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const {BankGround,bankSurvey}=await server.ssrLoadModule('/src/sandbox/citykit/snowline.ts')
  const {vertexSource,fragmentSource}=await server.ssrLoadModule('/src/sandbox/light/drifts.ts')
  const {deposits,packDeposit}=await server.ssrLoadModule('/src/sandbox/light/matter.ts')
  const ground=new BankGround()
  let full=0,partial=0,blocked=0
  // Compare clipping and fast whole-window cases to unpruned survey containment.
  const cases=[]
  const inside=([x,z,w,h],a,b)=>Math.abs(a-x)<w&&Math.abs(b-z)<h
  for(const theme of ['ice','badlands','alpine']){
    const {pads,shaft}=bankSurvey(theme)
    for(const [x,z,w,h] of [...pads,...(shaft?[shaft]:[])]){
      const allowed=(a,b)=>pads.some(r=>inside(r,a,b))&&(!shaft||!inside(shaft,a,b))
      for(const i of [-1,0,1])for(const j of [-1,0,1]){
        const u=x+w*i,v=z+h*j
        const on=ground.place(theme,u,v,210)
        for(let ix=-208;ix<210;ix+=13)for(let iz=-207;iz<209;iz+=16){
          const a=u+ix+.33,b=v+iz-.375
          const blocks=Array.from({length:Math.max(0,ground.count)},(_,k)=>ground.sections.slice(4*k,4*k+4))
          const accepted=on&&(ground.count<0||blocks.some(r=>inside(r,a,b)))&&!inside(ground.shaft,a,b)
          assert.equal(accepted,allowed(a,b),[theme,u,v,a,b].join())
          if(ground.count<0)full++;else if(on)partial++;else blocked++
        }
      }
    }
    if(shaft){
      const [x,z]=shaft
      for(let a=-490;a<=490;a+=11)for(let b=-860;b<=860;b+=15){
        if(Math.abs(a)>shaft[2]-211||Math.abs(b)>shaft[3]-211)continue
        assert(!ground.place(theme,x+a,z+b,210))
      }
    }
  }
  console.log({full,partial,blocked})
  for(const [theme,x,z,expect] of [
    ['ice',3020,-2460,0],['ice',11584,9277,0],['ice',171,475,1],['ice',96,498,1],
    ['ice',3020-858,-2460,.5],['ice',3020,-2460-1148,.5],['ice',3020+858,-2460,.5],
    ['badlands',-3550,1000,0],['badlands',-3550+780,1000,.5],
    ['alpine',170,49,1],['alpine',15700,4,0],
  ]){
    const on=ground.place(theme,x,z,210)
    cases.push({theme,x,z,expect,on,g:structuredClone(ground)})
  }
  const page=await browser.newPage()
  const result=await page.evaluate(({vertexSource,fragmentSource,cases,matter})=>{
    const size=64
    const gl=new OffscreenCanvas(size,size).getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
    const program=gl.createProgram()
    for(const [kind,src] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]){
      const vertex=kind===gl.VERTEX_SHADER
      const source='#version 300 es\n'+(vertex?'#define attribute in\n#define varying out\n':'#define varying in\nlayout(location=0) out highp vec4 fg;\n#define gl_FragColor fg\n')+src
      const shader=gl.createShader(kind)
      gl.shaderSource(shader,source)
      gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program,shader)
    }
    gl.transformFeedbackVaryings(program,['away','site'],gl.INTERLEAVED_ATTRIBS)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    const loc=n=>gl.getUniformLocation(program,n)
    const a=gl.getAttribLocation(program,'position')
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-8,-8,0,8,-8,0,8,8,0,-8,-8,0,8,8,0,-8,8,0]),gl.STATIC_DRAW)
    gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.FLOAT,false,0,0)
    const output=gl.createBuffer()
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,output)
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,144,gl.DYNAMIC_READ)
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,output)
    gl.uniformMatrix4fv(loc('world'),false,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
    gl.uniform1f(loc('bankBend'),5e-7)
    gl.uniform1f(loc('detailGrain'),.0001)
    gl.uniform1f(loc('pixel'),.001)
    gl.uniform4fv(loc('deposit'),matter)
    gl.uniform4f(loc('glimpse'),.4,.4,.4,1)
    gl.uniform1f(loc('portShare'),1)
    gl.uniform3f(loc('toSun'),0,1,0)
    gl.uniform2f(loc('snowShare'),1,1)
    // A full deep sample is supplied even to disabled tiles to exercise
    // the fragment discard, with both wind maps present and resident.
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([48,0,0,52]))
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
    const rows=[]
    for(const {theme,x,z,expect,on,g} of cases)for(const h of [-5,6]){
      gl.uniform1i(loc('gradeCount'),g.count)
      gl.uniform4fv(loc('grades'),g.sections)
      gl.uniform4fv(loc('shaft'),g.shaft)
      gl.uniform3f(loc('eyeAt'),x,h,z)
      gl.uniform3f(loc('lensAt'),x,h,z)
      gl.uniform4f(loc('places'),x,z,1,12)
      for(const [n,w] of [['nearTiles',16],['wideTiles',64]])gl.uniform4f(loc(n),Math.round(x/w)-3,Math.round(z/w)-3,262143,262143)
      const sign=Math.sign(h)
      gl.uniformMatrix4fv(loc('viewProjection'),false,[.125,0,0,0,0,0,.0005,0,0,sign*.125,0,0,-x/8,-sign*z/8,0,1])
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
      gl.beginTransformFeedback(gl.TRIANGLES)
      gl.drawArrays(gl.TRIANGLES,0,6)
      gl.endTransformFeedback()
      const view=new Float32Array(36)
      gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,view)
      let fall=0
      for(let i=0;i<36;i+=6){
        const err=Math.abs(view[i+1]+h-view[i+4]+5e-7*(view[i+3]**2+view[i+5]**2))
        fall=Math.max(fall,err)
      }
      const pixels=new Uint8Array(size*size*4)
      gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      let n=0
      for(let i=3;i<pixels.length;i+=4)if(pixels[i]>0)n++
      const code=gl.getError()
      if(code!==0)throw Error([theme,x,z,h,code].join())
      rows.push({theme,x,z,h,expect,on,n,fall})
    }
    return rows
  },{vertexSource,fragmentSource,cases,matter:packDeposit(deposits.snow)})
  writeFileSync('bank-proof.json',JSON.stringify(result,null,1))
  console.table(result)
  for(const {n,on,expect,fall} of result){
    assert.equal(on,expect>0)
    assert(fall<.0001)
    if(expect===.5)assert(n>1300&&n<=2048)
    else assert.equal(n,expect*4096)
  }
}finally{await browser.close();await server.close()}
