// Hosted Node 24 and SwiftShader. Check the indexed openings separately
// from the virtual room seen through the moving leaves.
// node tools/capital/dispatch/bulkhead.mjs bulkhead.jpg
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {Works,library,root} from '../terrace/load.mjs'
const {carriage,doors}=await library('../dispatch/rollingStock.ts')
const {passageLight,passageSurfaces}=await library('fabric/passage.ts')
const {finish}=await library('../motorpool/finish.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const code=readFileSync(new URL('light/port.ts',root),'utf8')
assert.match(code,/kind === 'metal' \? passageLight : ''\}\s+glow\+=albedo\*lumenLamps;/)
assert.ok(finish.includes('#ifndef LUMEN\n'+passageLight+'\n#endif'))
const guard=new Works()
const q=guard.g.content()
q.uv.push(-2,-1,.15,-10.9,.15,.98,-2,-2.3,-2,-1)
passageSurfaces(guard,1,-1,true)
assert.deepEqual(q.uv,[-2,-1,.15,-10.9,.15,.98,-2,-2.3,-2,-1.5])

const sets=[]
const complete=g=>{let r;do{r=g.next()}while(!r.done);return r.value}
const roles=['saloon','cab','tail','reverse',1,-1]
let triangles=0,untouched=0,uploads=0
for(const ice of [false,true])for(const near of [true,false])for(const type of roles){
  const g=new Works(),slide=typeof type==='number',side=type==='tail'||type==='reverse'?-1:1
  if(slide)doors(g,ice,type,near)
  else carriage(g,ice,type,near)
  const bake=(type==='saloon'||type==='reverse')&&near
  const raw=g.g.content()
  const {position:pos,uv,normal:norm,color,indices:idx}=bake?complete(prepareWorks(g)).data:
    {position:raw.pos,uv:raw.uv,normal:raw.norm,color:raw.tint,indices:g.g.idx}
  const marked=i=>uv[i*2]<-.5&&uv[2*i+1]<-1.10&&uv[2*i+1]>-1.53
  const tile=i=>uv[2*i]>0&&uv[2*i]<.25&&uv[2*i+1]>.875&&Math.abs(pos[3*i+1]-1.259)<.002
  let positive=0,negative=0,grating=0,reader=0
  const data=[]
  if(bake)uploads++
  for(let j=0;j<idx.length;j+=3){
    const a=idx[j],mask=marked(a),floor=tile(a)
    if(!mask&&!floor){untouched++;continue}
    assert(!slide,'Sliding leaf was lit as a stationary wall')
    if(pos[3*a+2]>0)positive++
    else negative++
    if(floor)grating++
    if(mask&&Math.abs(Math.abs(pos[3*a+2]-7.19)-.823)<.003&&Math.abs(norm[3*a+2])>.96)reader++
    for(let k=j;k<j+3;k++){
      const i=idx[k],u=uv[2*i],v=uv[2*i+1]
      const x=pos[3*i],y=pos[3*i+1],z=pos[3*i+2]
      assert.equal(mask,marked(i),'mixed pigment')
      assert.equal(floor,tile(i),'mixed checker plate')
      if(mask)assert.equal(v,-1.125-(side<0?.125:0)-(ice?.25:0),'wrong passage code')
      // Return gasket station ±1.153, width .203. The beam behind it
      // stops at ±1.222. Neither surface should protrude outside that seal.
      const end=1.153+.203/2, tolerance=.0001
      assert(Math.abs(Math.abs(z)-7.19)<=end+tolerance&&y>=1.097-tolerance&&y<=3.952+tolerance&&
        x*side>=-2.0965-tolerance&&x*side<=2.5345+tolerance,JSON.stringify({ice,type,near,x,y,z,u,v}))
      if(z>0)data.push(x,y,z,...norm.slice(3*i,3*i+3),u,v,...color.slice(4*i,4*i+3))
    }
  }
  if(slide){assert(!positive&&!negative);continue}
  assert(positive>=64&&negative>=64)
  assert.equal(grating,near?4:0)
  assert.equal(!!reader,near)
  triangles+=positive+negative
  if(type==='saloon'||type==='reverse')sets.push({ice,side,near,type,data})
}
console.log({triangles,untouched,uploads,sets:sets.length})
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  const proof=await page.evaluate(({sets,passageLight})=>{
    const W=372,H=236
    const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
    const screen=make(W,H),result=make((W+10)*3,4*(H+24))
    const ctx=result.getContext('2d')
    ctx.fillStyle='#10151c';ctx.fillRect(0,0,result.width,result.height)
    ctx.fillStyle='#d3dde0';ctx.font='13px monospace'
    const gl=screen.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.DITHER)
    function program(defs){
      const p=gl.createProgram()
      const add=(kind,s)=>{
        const a=gl.createShader(kind)
        gl.shaderSource(a,'#version 300 es\nprecision highp float;\nprecision highp int;\n#define DIFFUSE\n#define THIN_INSTANCES\n'+defs.map(d=>'#define '+d+'\n').join('')+s)
        gl.compileShader(a)
        if(!gl.getShaderParameter(a,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(a))
        gl.attachShader(p,a)
      }
      add(gl.VERTEX_SHADER,`
        layout(location=0) in vec3 vertex;
        layout(location=1) in vec3 normal;
        layout(location=2) in vec2 uv;
        layout(location=3) in vec3 pigment;
        uniform bool floorView;
        out vec3 P,N,paint;
        out vec2 vDiffuseUV;
        void main(){
          P=vertex;N=normal;paint=pigment;vDiffuseUV=uv;
          vec3 projection=floorView?
            vec3(P.x/2.2,(7.19-P.z)/1.396,(1.241-P.y)/.047):
            vec3(-P.x/2.2,(P.y-2.546)/1.396,(P.z-7.81)/.62);
          gl_Position=vec4(projection,1.);
        }`)
      add(gl.FRAGMENT_SHADER,`
        in vec3 P,N,paint;
        in vec2 vDiffuseUV;
        uniform float sun;
        out vec4 col;
        void main(){
          vec3 lumenP=P,componentP=P,n=normalize(N),dpx=dFdx(P),dpy=dFdy(P);
          vec3 albedo=pow(paint,vec3(2.2)),glow=vec3(0.);
          vec4 baseColor=vec4(paint,1.),color=vec4(0.);
          vec4 paneSun=vec4(0.,sun,0.,1.);
          float metal=vDiffuseUV.x==-3.? .75:.04,ao=.91;
          `+passageLight+`
          vec3 power=glow*(sun<0.?pow(24.,.6):1.)+color.rgb*color.rgb;
          bool bad=any(isnan(power))||any(isinf(power))||any(lessThan(power,vec3(0.)));
          col=vec4(sqrt(max(vec3(.0),power)),bad?0.:1.);
        }`)
      gl.linkProgram(p)
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
      return p
    }
    const main=program(['INTERCITY_TRACK','LUMEN'])
    const forward=program(['INTERCITY_TRACK'])
    const neutral=program(['LUMEN'])
    const road=program(['LUMEN','INTERCITY_TRACK','MOTOR_TRACTION'])
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    for(const [i,n,start] of [[0,3,0],[1,3,3],[2,2,6],[3,3,8]]){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,44,4*start)
    }
    const errors=[],rows=[]
    let mirrors=0
    const images={}
    for(const {ice,type,side,near,data} of sets){
      const id=[ice?'F2':'R1',type,near?'near':'road'].join('/')
      function shot(p,sun,ground=false,control=false,at=-1){
        gl.useProgram(p)
        gl.uniform1f(gl.getUniformLocation(p,'sun'),sun)
        gl.uniform1i(gl.getUniformLocation(p,'floorView'),+ground)
        gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
        gl.drawArrays(gl.TRIANGLES,0,data.length/11)
        const px=new Uint8Array(4*W*H)
        gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,px)
        let total=0,lit=0,peak=0,invalid=0,red=0,blue=0
        for(let i=0;i<px.length;i+=4){
          const p=px[i]+px[i+1]+px[i+2]
          total+=p;lit+=+(p>22);peak=Math.max(peak,p)
          red+=px[i];blue+=px[i+2]
          if(px[i+3]!==255)invalid++
        }
        if(invalid)errors.push([id,'invalid',invalid])
        if(control&&peak!==0)errors.push([id,'leak',peak])
        if(at>=0&&near){
          const row=(+ice*2+(side<0?1:0))*(H+24),column=at*(W+10)+3
          ctx.fillText(id+'   '+['Day','Dusk compensation','Grating'][at],column,row+16)
          ctx.drawImage(screen,column,row+20)
        }
        return {lit,mean:total/(W*H*3),warmth:(red-blue)/(W*H),px}
      }
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STREAM_DRAW)
      const day=shot(main,.75,false,false,0),night=shot(main,-.18,false,false,1)
      const deck=shot(main,.75,true,false,2),ordinary=shot(forward,.75)
      shot(road,.6,false,true);shot(neutral,.6,false,true)
      const untag=new Float32Array(data)
      for(let i=0;i<untag.length;i+=11){untag[i+6]=-2;untag[i+7]=-1}
      gl.bufferData(gl.ARRAY_BUFFER,untag,gl.STREAM_DRAW)
      shot(main,.6,false,true);shot(main,.6,true,true)
      const station=ice+'-'+near
      if(side>0)images[station]=day.px
      else{
        let drift=0;const other=images[station]
        for(let y=0;y<H;y++)for(let x=0;x<W;x++){
          for(let i=0;i<3;i++)drift+=Math.abs(day.px[4*(W*y+x)+i]-other[4*(W*y+W-x-1)+i])
        }
        drift/=3*W*H
        if(drift>2.1)errors.push([id,'mirrored car',drift])
        mirrors++
      }
      rows.push({id,coverage:day.lit,day:day.mean.toFixed(2),night:night.mean.toFixed(2),deck:deck.mean.toFixed(2),forward:ordinary.mean.toFixed(2),warmth:day.warmth.toFixed(2)})
      if(day.lit<.24*W*H||day.mean<6||day.mean>110||ordinary.mean<6||deck.mean<4)
        errors.push([id,'coverage'])
      if(night.mean<.89*day.mean||night.mean>1.27*day.mean)errors.push([id,'night gain'])
    }
    return {rows,mirrors,errors,jpg:result.toDataURL('image/jpeg',.96).split(',')[1]}
  },{sets,passageLight})
  if(process.argv[2])writeFileSync(process.argv[2],Buffer.from(proof.jpg,'base64'))
  console.table(proof.rows)
  assert.equal(proof.mirrors,4)
  assert.deepEqual(proof.errors,[])
}finally{
  await browser.close()
}
