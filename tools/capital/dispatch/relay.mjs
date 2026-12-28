// Hosted only. Read the actual air-light and fallback programs, and project
// the two visible glowing pier lamps in the #128 Range client captures.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
const target=new URL('../../../apps/web/src/sandbox/light/haze.ts',import.meta.url)
const hook=registerHooks({load(id,ctx,next){
  if(id!==target.href)return next(id,ctx)
  return {format:'module-typescript',shortCircuit:true,
    source:readFileSync(target,'utf8')+'\nexport {sources,haloVertex,haloFragment,coreVertex,coreFragment,poolVertex,poolFragment}\n'}
}})
const {library,Works,root}=await import('../terrace/load.mjs')
const web='../../../apps/web/node_modules/@babylonjs/core/'
const {NullEngine}=await import(web+'Engines/nullEngine.js')
const {Scene}=await import(web+'scene.js')
const {TransformNode}=await import(web+'Meshes/transformNode.js')
const {Matrix}=await import(web+'Maths/math.vector.js')
const {signals}=await library('../port/optics.ts')
const body=await library('../simulation/body.ts')
const {Hearth,EMBER}=await library('../light/embers.ts')
const haze=await import(target)
hook.deregister()
const src=p=>readFileSync(new URL(p,root),'utf8')
assert.match(src('metropolis/intercity/index.ts'),/signals\(scene, root, work, yard\.movingLights, true\)/)
assert.match(src('metropolis/intercity/piers.ts'),/lamp\(\[0, -2\.963, 4\.577 \* s\]/)
assert.match(src('metropolis/intercity/survey.ts'),/gauge = 3\.79/)
assert.match(src('port/finish.ts'),/worldPos\.y-=fall\(worldPos\.xyz\)/)
assert.match(src('light/haze.ts'),/effect\.setFloat\('chartCurve', 0\.5 \/ RADIUS\)/)
assert.equal(EMBER,12)
const engine=new NullEngine(),scene=new Scene(engine),site=new TransformNode('regional',scene)
const stored=[],cases=[],fallback=[]
const q=[0,1,2]
const eyeOf=(m,p)=>q.map(j=>m[j+12]+p[0]*m[j]+p[1]*m[j+4]+p[2]*m[j+8])
const globe=[{"from":[-5561.884032580218,174.31874648720026,-2396.462606194559],"center":[-5549.00439453125,171.39402770996094,-2411.822509765625],"matrix":[0.5427619218826294,1.7344570204219885e-18,0.8398866057395935,0,-0.014721343293786049,0.9998463988304138,0.00951340887695551,0,-0.8397575616836548,-0.01752777397632599,0.5426785349845886,0,-5549.00439453125,171.39402770996094,-2411.822509765625,1],"world":[1,0,0,0,0,1,0,0,0,0,1,0,1800,-775,-160,1],"viewProjection":[1.2497451305389404,0.04267386719584465,0.4293597340583801,0.4293585419654846,0.000008833625543047674,2.4587059020996094,-0.04070545732975006,-0.04070534557104111,0.5949852466583252,-0.08967112004756927,-0.9022188186645508,-0.9022163152694702,6222.458984375,1433.6239013671875,-716.3012084960938,-716.1572265625]},{"from":[-5462.558212860733,175.98863821304963,-2460.0163791013656],"center":[-5469.62158203125,173.1934051513672,-2463.023193359375],"matrix":[-0.535152018070221,-1.734410801705262e-18,-0.8447557687759399,0,-0.016037311404943466,0.9998197555541992,0.010159622877836227,0,0.8446035385131836,0.018984554335474968,-0.5350555777549744,0,-5469.62158203125,173.1934051513672,-2463.023193359375,1],"world":[1,0,0,0,0,1,0,0,0,0,1,0,1800,-775,-160,1],"viewProjection":[1.2043269872665405,-0.0023216716945171356,-0.07095726579427719,-0.07095707207918167,0.000008543872354493942,2.1461195945739746,-0.01574810780584812,-0.01574806496500969,-0.08513830602169037,-0.032632842659950256,-0.9973577857017517,-0.997355043888092,4187.859375,1213.30859375,-2882.7138671875,-2882.56396484375]}]
const rays=[]
const proj=(c,p)=>{
  const a=[0,1,2,3].map(k=>c[k+12]+p[0]*c[k]+p[1]*c[k+4]+p[2]*c[k+8])
  return [576*(1+a[0]/a[3]),324*(1-a[1]/a[3])]
}
const dot=(x,y)=>x[0]*y[0]+x[1]*y[1]+x[2]*y[2]
const fall=(p,r)=>(p[0]**2+p[2]**2)/(2*r)
for(const [i,{from,center,matrix:m,world:w,viewProjection:c}] of globe.entries()){
  const expect=i?[915,165]:[608,166]
  const col=k=>q.map(j=>c[k+4*j])
  const u=col(0),v=col(1),f=col(3)
  const d=q.map(j=>f[j]+(expect[0]/576-1)*u[j]/dot(u,u)+(1-expect[1]/324)*v[j]/dot(v,v))
  const side=[m[0],0,m[2]],head=[m[8],0,m[10]]
  const eye=q.map(j=>from[j]-center[j])
  const rail=(i?1:-1)*(3.79+4.577)
  const t=(rail-dot(side,eye))/dot(side,d)
  const z=dot(head,q.map(j=>eye[j]+t*d[j]))/dot(head,head)
  const peg=q.map(j=>center[j]+rail*side[j]+z*m[8+j])
  peg[1]-=2.963
  const raw=eyeOf(w,peg),screen=proj(c,raw)
  const error=Math.hypot(screen[0]-expect[0],screen[1]-expect[1])
  console.log(i?'door':'cab',{screen,expect,error,peg,t,z})
  // Straight tangent at the train, ignoring a slight change of grade
  // between the two bogie centres and the individual saddle.
  assert(t>0&&error<6,'raw lamp not at photographed glint')
  rays.push({peg,w,c,screen})
}
const finish=it=>{for(;;){const r=it.next();if(r.done)return r.value}}
for(const radius of [1e6,6371000]){
  body.goTo(radius===1e6?{globe:true}:undefined)
  assert.equal(body.RADIUS,radius)
  const products=[]
  for(const chart of [false,true]){
    const standing=new Works(),moving=new Works()
    standing.lamp(rays[0].peg,0xffdfac,3.67,-.93)
    standing.lamp(rays[1].peg,0xffdfac,3.67,-.93)
    moving.lamp([1.413,1.509,11.739],0xdceefd,1.18)
    moving.lamp([2.54,3.929,7.299],0xe99b41,.714,1)
    const start=scene.meshes.length
    const optic=chart?signals(scene,site,standing,moving,true):signals(scene,site,standing,moving)
    const group=scene.meshes.slice(start).filter(m=>m.material?.name==='Apron • approach optics')
    assert.equal(group.length,2)
    const shader=group[0].material.shaderPath.vertexSource
    const id=fallback.push(shader)-1
    const source=[]
    const gather=()=>{
      const table=[]
      for(const mesh of group){
        assert.equal(mesh.metadata?.chartLamps===true,chart)
        haze.Haze.prototype.lamps.call({},mesh,Matrix.Identity(),lamp=>table.push(lamp))
      }
      return table
    }
    source.push(...gather())
    moving.lamps[0].at=[-4.743,1.23,-25.776]
    optic.update(1.74)
    const alt=gather()
    assert(Math.abs(alt[2][0]+4.743)<.0001)
    assert.deepEqual(alt[0],source[0])
    source.push(alt[2])
    for(const lamp of source){
      assert.equal(lamp[7],chart?-.12:.12)
      assert(lamp[3]>0&&lamp.every(Number.isFinite))
    }
    products.push(source)
    if(radius===1e6)stored.push(...source.slice(0,2))
    for(const [n,lamp] of source.entries()){
      const m=n<2?rays[n].w:[.8,0,.6,0,0,1,0,0,-.6,0,.8,0,-3908,117.39,3341,1]
      const before=eyeOf(m,lamp),after=before.slice()
      if(chart)after[1]-=fall(after,radius)
      cases.push({lamp,id,m,radius,chart,after,n,before})
    }
    optic.dispose()
  }
  for(const [j,row] of products[0].entries()){
    const control=row.slice()
    control[7]*=-1
    assert.deepEqual(control,products[1][j],'chart flag changed point energy, position, axis or beat')
  }
}
scene.dispose()
engine.dispose()
// Mixed static districts must not collapse a curved lamp into an
// uncurved neighbour. Exercise both limits plus single-slot fallback.
const list=stored.flat(),tree=finish(Hearth.from(list))
for(const limit of [1,2,3,4]){
  const buf=new Float32Array(12*limit)
  const n=tree.pick([6e6,5e6,4e6],.03,buf,limit)
  assert.equal(n,Math.min(2,limit))
  assert(Math.abs(Array.from({length:n},(_,j)=>buf[j*12+3]).reduce((a,b)=>a+b)-stored.reduce((a,b)=>a+b[3],0))<.01)
  if(n===2){
    assert(buf[7]*buf[19]<0)
    assert(Math.abs(Math.abs(buf[7])-.12*Math.SQRT2)<1e-6)
  }
}
const fine=new Float32Array(4*12)
assert.equal(tree.pick(rays[0].peg,.0015,fine,4),4)
const variants=['halo','pool','core'].map(k=>[k,haze[k+'Vertex'],haze[k+'Fragment']])
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  const shots=await page.evaluate(({variants,cases,fallback,sources})=>{
    const gl=document.createElement('canvas').getContext('webgl2',{antialias:false})
    function link(label,vert,frag,read=false){
      const p=gl.createProgram()
      for(const [type,s] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
        const stage=gl.createShader(type)
        gl.shaderSource(stage,'#version 300 es\n'+s)
        gl.compileShader(stage)
        if(!gl.getShaderParameter(stage,gl.COMPILE_STATUS))throw Error(label+' '+gl.getShaderInfoLog(stage))
        gl.attachShader(p,stage)
      }
      if(read)gl.transformFeedbackVaryings(p,['projected'],gl.INTERLEAVED_ATTRIBS)
      gl.linkProgram(p)
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(label+' '+gl.getProgramInfoLog(p))
      return p
    }
    for(const [name,v,f] of variants){
      const p=link(name,v,f)
      if(!gl.getUniformLocation(p,'chartCurve'))throw Error(name+' did not keep chartCurve')
    }
    const frag='precision highp float;out vec4 colour;void main(){colour=vec4(0.);}'
    const active=link('airlight','precision highp float;\n'+sources+
       '\nout vec4 projected;void main(){Ember e=emberAt(0);projected=vec4(e.at,e.radius);gl_Position=projected;}',frag,true)
    const direct=fallback.map((s,i)=>link('fallback '+i,
      s.replaceAll('attribute ','in ').replaceAll('varying ','out ')
        .replace('void main(){','out vec4 projected;void main(){')
        .replace('float mode=uv.w;','projected=p;float mode=uv.w;'),frag,true))
    const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
    const tex=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,tex)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
    const buf=gl.createBuffer()
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,buf)
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,16,gl.DYNAMIC_READ)
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,buf)
    gl.enable(gl.RASTERIZER_DISCARD)
    function capture(p){
      gl.beginTransformFeedback(gl.POINTS)
      gl.drawArrays(gl.POINTS,0,1)
      gl.endTransformFeedback()
      const out=new Float32Array(4)
      gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,out)
      const err=gl.getError()
      if(err)throw Error('capture GL '+err)
      return Array.from(out)
    }
    return cases.map(({lamp,id,m,radius})=>{
      gl.useProgram(active)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,3,1,0,gl.RGBA,gl.FLOAT,new Float32Array(lamp))
      gl.uniform1i(gl.getUniformLocation(active,'embers'),0)
      gl.uniformMatrix4fv(gl.getUniformLocation(active,'siteToWorld'),false,m)
      gl.uniform1f(gl.getUniformLocation(active,'chartCurve'),.5/radius)
      const a=capture(active),p=direct[id]
      gl.useProgram(p)
      gl.vertexAttrib3f(gl.getAttribLocation(p,'position'),...lamp.slice(0,3))
      for(const [name,v] of [['world',m],['view',identity],['worldView',m],['projection',identity]])
        gl.uniformMatrix4fv(gl.getUniformLocation(p,name),false,v)
      return [a,capture(p)]
    })
  },{variants,cases,fallback,sources:haze.sources})
  let max=0
  for(const [j,rows] of shots.entries()){
    const {chart,after,before,n,radius}=cases[j]
    for(const [k,row] of rows.entries()){
      assert(row.every(Number.isFinite))
      const e=Math.hypot(...q.map(t=>row[t]-after[t]))
      max=Math.max(e,max)
      assert(e<.0015,'lamp centre error '+j+'/'+k+' '+e)
      assert(Math.abs(row[3]-(k?1:.12))<1.e-6)
      if(chart&&n<2&&radius===1e6){
        const {c}=rays[n]
        const delta=proj(c,row)[1]-proj(c,before)[1]
        if(k===0)console.log('corrected pier projected down',delta,'px',n)
        assert(delta>140)
      }
    }
  }
  console.log({paired:shots.length,chart:cases.filter(c=>c.chart).length,max,grouping:'mixed and fine',passes:variants.map(r=>r[0])})
}finally{await browser.close()}

