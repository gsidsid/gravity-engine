// Hosted Node 24. Supply an output .jpg path to run the browser shader test too.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {Works,library,root} from '../terrace/load.mjs'

const {drawStreet}=await library('../view/streetModels.ts')
const {finish}=await library('../view/slices.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {selection,slots,climate}=await library('effluent/selection.ts')
const {terminals,outlet}=await library('effluent/ports.ts')
const {column}=await library('../streetscape/emissions.ts')
const {exchangers}=await library('../urban/exchangers.ts')
const {place,Streets}=await library('../urban/batches.ts')
const {vertexSource,fragmentSource,rollingField}=await library('effluent/vapour.ts')
const babylon=p=>import(new URL('../../node_modules/@babylonjs/core/'+p+'.js',root))
const {NullEngine}=await babylon('Engines/nullEngine')
const {Scene}=await babylon('scene')
const {TransformNode}=await babylon('Meshes/transformNode')
const {Vector3}=await babylon('Maths/math.vector')
const {StandardMaterial}=await babylon('Materials/standardMaterial')
const file=name=>readFileSync(new URL(name,root),'utf8')
const themes=['alpine','ice','badlands']
const faults=[]
let samples=0,drawings=0,taps=0
assert.match(file('view/surface.ts'),/boroughs\?\.update\(time,here,sun,weather\.wind_m_s,\{\s*temperature,humidity:a\?\.humidity/)
assert.match(file('urban/index.ts'),/city\?\.update\(time,eye,sun,wind,air\)/)
assert.match(file('urban/capital.ts'),/heat\.update\(time,light,wind,air\)/)
assert.match(file('urban/capital.ts'),/const vents=streets\.house\(model,stakes,offset\)\s*if\(vents\)heat\.roofs/)
assert.match(file('view/streetModels.worker.ts'),/self.postMessage\('id' in data \? \{ id: data.id, part \} : part,/)

// Intersect a vertical ray with the actual installed triangular surfaces.
// Check the aperture centre and four off-centre points for open sky;
// a warm piece of kit under a canopy is not a working exhaust socket.
function skyline(g,x,z){
  const {pos:p,idx:a}=g
  let peak=-Infinity
  for(let i=0;i<a.length;i+=3){
    const j=a[i]*3,k=a[i+1]*3,u=a[i+2]*3
    const X=p[j],Z=p[j+2]
    if(x<Math.min(X,p[k],p[u])||x>Math.max(X,p[k],p[u])||
       z<Math.min(Z,p[k+2],p[u+2])||z>Math.max(Z,p[k+2],p[u+2]))continue
    const b=p[k]-X,c=p[k+2]-Z,d=p[u]-X,e=p[u+2]-Z
    const det=b*e-c*d
    if(Math.abs(det)<1e-11)continue
    const v=((x-X)*e-(z-Z)*d)/det,w=((z-Z)*b-(x-X)*c)/det
    if(v< -1e-7||w< -1e-7||v+w>1.0000001)continue
    peak=Math.max(peak,p[j+1]*(1-v-w)+p[k+1]*v+p[u+1]*w)
  }
  return peak
}
function fits(g,port,label){
  const [x,y,z,r,kind]=port
  assert.ok(port.every(Number.isFinite)&&r>0&&r<=5&&kind>=0&&kind<=2)
  const v=[[0,0],[.63,0],[-.63,0],[0,.63],[0,-.63]].map(([a,b])=>skyline(g,x+a*r,z+b*r))
  samples+=v.length
  const max=Math.max(...v),min=Math.min(...v)
  if(max>y+.078||min<y-(label.includes('/78/')?27:5.9))faults.push([label,'buried or loose',port,v])
  // Measure lip proximity independent of the source schedule.
  const p=g.pos
  let rim=Infinity
  for(let i=0;i<p.length;i+=3){
    if(Math.abs(p[i+1]-y)>.035)continue
    rim=Math.min(rim,Math.hypot(p[i]-x,p[i+2]-z))
  }
  if(rim>(label.includes('/78/')?26:2.32*r))faults.push([label,'rim missing',port,rim])
}

const {firstAddition,familyLimit}=await library('../urban/estates/ledger.ts')
const selected=[16,17,18,19,20,21,22,23,28,32,40,42,45,55,63,65,78]
if(process.env.BREATH_LEASES==='1'){
  for(let f=16;f<46;f++)if(!selected.includes(f))selected.push(f)
  for(let f=firstAddition;f<familyLimit;f++)selected.push(f)
  console.log('Full estate crown schedule',{firstAddition,familyLimit,total:selected.length})
}
const witness=[]
for(const theme of themes){
  const homes=new Set(),works=new Set(),counts=[0,0,0],details=[]
  for(const family of selected){
    const rows=[]
    for(const level of [0,1,2]){
      const g=new Works(),spec={theme,family,variant:0,level}
      drawStreet(g,spec)
      const data=terminals(g.g.pos,g.g.idx)?.outlets??[]
      assert.equal(terminals(g.g.pos,g.g.idx),undefined,'stale binding')
      for(const port of data){
        fits(g.g,port,theme+'/'+family+'/'+level)
        taps++;counts[port[4]]++
        if(family<24)homes.add(family)
        if(port[4]===2)works.add(family)
        if(theme==='badlands')assert.equal(port[4],2)
      }
      if(family===78)assert.equal(data.length,theme==='alpine'?0:4)
      if([55,63,65].includes(family))assert.ok(data.length>=2,'missing scrubber '+family+'/'+theme+'/'+level)
      if(family===55&&level===1)witness.push({spec,data})
      drawings++
      rows.push(data)
    }
    // The same mid-distance flue should not jump on final approach.
    for(const p of rows[1]){
      const near=rows[2].find(q=>Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])<.04&&p[4]===q[4])
      if(!near)faults.push([theme,family,'mobile rim',p])
    }
    details.push([family,rows.map(v=>v.length).join('/')])
  }
  console.log(theme, {homes:[...homes],works:[...works],counts},Object.fromEntries(details))
  if(theme==='ice'&&homes.size<3||theme==='badlands'&&homes.size)faults.push([theme,'housing coverage',homes.size])
}

const wet={temperature:260,humidity:.97,precipitation:.7,cloud:.91,visibility_m:1820}
const dry={temperature:302,humidity:.23,precipitation:0,cloud:.05,visibility_m:60000}
assert.ok(climate('ice',wet)[0]>climate('alpine',wet)[0]&&climate('alpine',wet)[0]>climate('alpine',dry)[0])
assert.ok(climate('badlands',dry)[0]>climate('badlands',wet)[0])
assert.deepEqual(terminals([],[]),undefined)
// A thin sign misses the centreline but intersects the edge of the bore.
// Keep a second clear outlet on the very same roof, plus the low obstruction.
for (const [x,level,open] of [[.94,18,false],[1.02,18,true],[.94,9,true],[-.15,18,false]]) {
  const p=[x,level,-6, x,level,6, x+7,level,0]
  outlet(p,[0,10,0],1,1)
  outlet(p,[-7,10,0],1,1)
  assert.deepEqual(terminals(p,[0,1,2])?.outlets.map(([x])=>x),open?[0,-7]:[-7])
}

for(const {spec,data} of witness){
  const {theme}=spec
  const engine=new NullEngine(),scene=new Scene(engine),node=new TransformNode('port',scene)
  const street=new Streets(node,{material:new StandardMaterial('glass',scene)})
  const heat=exchangers(node,street,theme,{share:.687})
  try{
    const works=new Works()
    drawStreet(works,spec)
    const part=structuredClone(finish(prepareWorks(works,false,true)))
    assert.deepEqual(part.outlets,data)
    const ref=street.part('sample',g=>drawStreet(g,spec))
    ref.street=spec
    finish(street.load(ref,undefined,part))
    const stake=new Float32Array(32)
    const pos=new Vector3(2311,295,-1412)
    const sun=new Vector3(0,.8,.6)
    for(const yaw of [0,.349,Math.PI/2,Math.PI,-.618]){
      const c=Math.cos(yaw),s=Math.sin(yaw)
      place(stake,16,pos.x,0,pos.z,c,s)
      heat.begin(pos)
      heat.offer(pos.x-15,pos.y-6,pos.z+11,1)
      const outlets=street.house(ref,stake,16)
      assert.deepEqual(outlets,data)
      heat.roofs(outlets,stake,16)
      heat.publish()
      heat.update(47,sun,[5,0,7],wet)
      const mesh=node.getChildMeshes().find(m=>m.name==='City • roof exhaust')
      assert.ok(mesh&&mesh.isEnabled()&&mesh.thinInstanceCount===1&&!mesh.isPickable)
      const m=mesh._thinInstanceDataStorage.matrixData
      const ok=data.some(([x,y,z])=>Math.hypot(m[12]-pos.x-x*c-z*s,m[13]-y,m[14]-pos.z+x*s-z*c)<.0007)
      assert.ok(ok,'off socket '+theme+' '+yaw)
      assert.ok(mesh.material.disableDepthWrite)
      const phase=mesh._userThinInstanceBuffersStorage.data.duty[0]
      assert.ok(phase>0&&phase<1)
      heat.begin(pos);heat.publish()
      assert.equal(mesh.isEnabled(),false)
      heat.begin(pos);heat.roofs(outlets,stake,16);heat.publish()
      assert.ok(mesh.isEnabled())
      assert.equal(mesh._userThinInstanceBuffersStorage.data.duty[0],phase)
    }
    const hot=selection(theme,()=>true),cold=selection(theme,()=>false)
    cold.begin(pos);cold.offer(data,stake,16)
    assert.equal(cold.finish(),0)
    hot.begin(new Vector3(2211,20000,-1412));hot.offer(data,stake,16)
    assert.equal(hot.finish(),0)
    hot.begin(pos)
    for(let i=0;i<1024;i++){
      place(stake,16,pos.x+(i%32-16)*13,0,pos.z+(Math.floor(i/32)-16)*13,0,1)
      hot.offer(data,stake,16)
    }
    assert.equal(hot.finish(),slots)
    assert.equal(new Set(Array.from({length:slots},(_,j)=>hot.duty[4*j])).size,slots)
    let far=Infinity
    for(let j=0;j<slots;j++){
      const q=j*4,t=j*16
      const distance=Math.hypot(hot.matrices[t+12]-pos.x,hot.matrices[t+13]+2.4-pos.y,hot.matrices[t+14]-pos.z)
      assert.ok(distance<=far+.0007)
      far=distance
      assert.ok(hot.duty[q+3]>distance-.0007&&hot.duty[q+2]<19&&hot.duty[q+1]<=2.155)
    }
  }finally{
    heat.dispose()
    assert.ok(!node.getChildMeshes().some(m=>/roof exhaust/.test(m.name)))
    node.dispose();scene.dispose();engine.dispose()
  }
}
console.log({drawings,taps,samples,slots,slotsBytes:slots*20*4,textureBytes:rollingField().length,failures:faults.length})
for(const issue of faults.slice(0,32))console.log(JSON.stringify(issue))
// Real, cropped crown geometry. Draw once under and once over the
// production shader; a correctly seated plume must depth test against it.
function fixture(theme){
  for(const family of theme==='ice'?[23,16,21,22,17]:theme==='badlands'?[55,65]:[45,32]){
    const b=new Works()
    drawStreet(b,{theme,family,level:2,variant:0})
    const ports=terminals(b.g.pos,b.g.idx)?.outlets
    if(!ports?.length)continue
    const p=ports.slice().sort((a,b)=>b[1]-a[1])[0]
    const g=b.g,mesh=[]
    for(let k=0;k<g.idx.length;k+=3){
      const tri=g.idx.slice(k,k+3)
      if(!tri.some(i=>Math.abs(g.pos[3*i]-p[0])<22&&Math.abs(g.pos[3*i+1]-p[1])<19&&Math.abs(g.pos[3*i+2]-p[2])<21))continue
      for(const i of tri){
        for(let j=0;j<3;j++)mesh.push(g.pos[3*i+j]-p[j])
        const light=.51+.53*Math.max(0,g.norm[3*i+1]*.81-g.norm[3*i]*.35-g.norm[3*i+2]*.41)
        for(let j=0;j<3;j++)mesh.push(Math.min(1,light*g.tint[4*i+j]))
      }
    }
    const stake=new Float32Array(16),active=selection(theme,()=>true)
    place(stake,0,0,0,0,1,0)
    active.begin({x:p[0],y:p[1],z:p[2]-16})
    active.offer([p],stake,0)
    assert.equal(active.finish(),1)
    return {family,mesh,duty:Array.from(active.duty.slice(0,4))}
  }
  throw Error('no open '+theme+' outlet')
}

if(process.argv[2]){
  const sharp=createRequire(new URL('station.ts',root))('sharp')
  const {chromium}=await import('../../../apps/web/node_modules/playwright/index.mjs')
  const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  try{
    const page=await browser.newPage(),prism=column(),W=342,H=264
    const weather=themes.map((theme,i)=>({theme,kind:i===0?0:i===1?1:-1,
      dose:climate(theme,i===1?wet:i===2?dry:{...wet,temperature:283,precipitation:.1,cloud:.47,humidity:.721}),
      dry:climate(theme,dry),hero:fixture(theme)}))
    const {answer,pictures}=await page.evaluate(({vertexSource,fragmentSource,vertices,values,weather,W,H})=>{
      const canvas=document.createElement('canvas')
      canvas.width=W;canvas.height=H
      const g=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:true})
      if(!g)throw Error('missing WebGL2')
      const program=(vertex,fragment)=>{
        const p=g.createProgram()
        for(const [type,code] of [[g.VERTEX_SHADER,vertex],[g.FRAGMENT_SHADER,fragment]]){
          const s=g.createShader(type)
          g.shaderSource(s,code)
          g.compileShader(s)
          if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s)+'\n'+code)
          g.attachShader(p,s)
        }
        g.linkProgram(p)
        if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p))
        return p
      }
      const head='#version 300 es\n#define WEBGL2\n'
      const fx=program(
        head+vertexSource.replaceAll('attribute ','in ').replaceAll('varying ','out ')
          .replace('#include<instancesDeclaration>','uniform mat4 world;')
          .replace('#include<instancesVertex>','mat4 finalWorld=world;'),
        head+'out highp vec4 shown;\n'+fragmentSource.replaceAll('varying ','in ')
          .replaceAll('texture2D(','texture(').replace('gl_FragColor','shown'))
      const solid=program(head+'precision highp float; in vec3 pos,tint; uniform mat4 vp;uniform vec3 eye; out vec3 rgb; void main(){rgb=tint;gl_Position=vp*vec4(pos-eye,1.);}',
        head+'precision highp float; in vec3 rgb;out vec4 shown;void main(){shown=vec4(rgb,1.);}')
      const tex=g.createTexture()
      g.bindTexture(g.TEXTURE_2D,tex)
      for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.LINEAR)
      for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.REPEAT)
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA,64,64,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(values))
      const uniform=(p,n)=>g.getUniformLocation(p,n)
      const at=(p,n)=>g.getAttribLocation(p,n)
      const buffer=g.createBuffer()
      g.bindBuffer(g.ARRAY_BUFFER,buffer)
      g.bufferData(g.ARRAY_BUFFER,new Float32Array(vertices),g.STATIC_DRAW)
      const prism=g.createVertexArray()
      g.bindVertexArray(prism)
      g.enableVertexAttribArray(at(fx,'position'))
      g.vertexAttribPointer(at(fx,'position'),3,g.FLOAT,false,0,0)
      const pictures=[],answer=[]
      function snap(row,col){
        const data=canvas.toDataURL('image/png')
        pictures.push({row,col,data})
      }
      const valuesAt=()=>{
        const a=new Uint8Array(W*H*4)
        g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,a)
        return a
      }
      for(const [col,city] of weather.entries()){
        const {kind,dose,hero}=city
        const structure=g.createVertexArray()
        g.bindVertexArray(structure)
        g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer())
        g.bufferData(g.ARRAY_BUFFER,new Float32Array(hero.mesh),g.STATIC_DRAW)
        for(const [name,k] of [['pos',0],['tint',12]]){
          g.enableVertexAttribArray(at(solid,name))
          g.vertexAttribPointer(at(solid,name),3,g.FLOAT,false,24,k)
        }
        function shot(t,v=0,mode=0,params=dose,far=16,share=1,zFill=1){
          const shape=mode===1||mode===2?hero.duty:[.371,.657,8.219,326]
          const n=.08,b=3600,zoom=2.143,ar=W/H
          const lens=[zoom/ar,0,0,0,0,zoom,0,0,0,0,(b+n)/(b-n),1,0,0,-2*b*n/(b-n),0]
          const tilt=mode===1||mode===2?.237:0
          const c=Math.cos(tilt),s=Math.sin(tilt),h=shape[2]
          if(tilt)far=h*2.372
          const eye=[0,tilt?h*.174+far*s:3.01,-far*c]
          const vp=[zoom/ar,0,0,0,0,zoom*c,-s*lens[10],-s,0,zoom*s,c*lens[10],c,0,0,lens[14],0]
          g.enable(g.DEPTH_TEST);g.depthFunc(g.LESS);g.depthMask(true)
          g.disable(g.BLEND)
          if(mode)g.clearColor(.41,.471,.531,1)
          else g.clearColor(0,0,0,0)
          g.clearDepth(zFill);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
          if(tilt){
            g.useProgram(solid)
            g.uniformMatrix4fv(uniform(solid,'vp'),false,vp)
            g.uniform3fv(uniform(solid,'eye'),eye)
            g.bindVertexArray(structure)
            g.drawArrays(g.TRIANGLES,0,hero.mesh.length/6)
          }
          if(mode===1)return valuesAt()
          if(mode){
            g.enable(g.BLEND)
            g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA)
          }
          g.useProgram(fx)
          g.bindVertexArray(prism)
          g.depthMask(false)
          g.vertexAttrib4fv(at(fx,'duty'),shape)
          g.uniformMatrix4fv(uniform(fx,'viewProjection'),false,vp)
          g.uniformMatrix4fv(uniform(fx,'projection'),false,lens)
          g.uniformMatrix4fv(uniform(fx,'world'),false,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
          g.uniform3fv(uniform(fx,'cameraPosition'),eye)
          g.uniform4f(uniform(fx,'draft'),v,0,kind,5e-7)
          g.uniform4fv(uniform(fx,'airDose'),params)
          g.uniform1f(uniform(fx,'clock'),t%2048)
          g.uniform1f(uniform(fx,'share'),share)
          g.uniform3f(uniform(fx,'sun'),.308,.84,.447)
          g.uniform3f(uniform(fx,'mist'),.658,.679,.718)
          g.uniform1i(uniform(fx,'field'),0)
          g.drawArrays(g.TRIANGLES,0,vertices.length/3)
          const error=g.getError()
          if(error!==g.NO_ERROR)throw Error('GL '+error)
          const a=valuesAt()
          if(mode)return a
          let flux=0,x=0,bottom=H,top=0,peak=0,rgb=0
          for(let k=0;k<a.length;k+=4)if(a[k+3]){
            const i=k/4,alpha=a[k+3]/255
            flux+=alpha
            x+=(i%W)*alpha;rgb+=alpha*(a[k]+a[k+1]+a[k+2])/765
            bottom=Math.min(bottom,Math.floor(i/W));top=Math.max(top,Math.floor(i/W))
            peak=Math.max(peak,alpha)
          }
          return {flux,x:x/Math.max(.001,flux),bottom,top,peak,rgb:rgb/Math.max(.001,flux),t}
        }
        const cycle=q=>2048/Math.floor(94+123*q)
        const sweep=Array.from({length:14},(_,k)=>shot(cycle(.371)*k/14))
        const sum=sweep.reduce((a,b)=>a+b.flux,0)/sweep.length
        const ordered=sweep.slice().sort((a,b)=>a.flux-b.flux)
        const hi=ordered.at(-1),lo=ordered[0]
        const left=shot(hi.t,-8),right=shot(hi.t,8)
        const first=shot(0),wrap=shot(2047.999)
        const close=shot(hi.t,0,0,dose,1.87)
        const dry=shot(hi.t,0,0,city.dry)
        const masked=shot(hi.t,0,0,dose,16,1,.01)
        const retired=shot(hi.t,0,0,dose,16,0)
        const distant=shot(hi.t,0,0,dose,344)
        const ref=shot(0,-4,1)
        snap(0,col)
        const time=cycle(hero.duty[0])*(1-((hero.duty[0]*17.41)%1)+.093)
        const full=shot(time,-4,2)
        snap(1,col)
        shot(hi.t,8,3)
        snap(2,col)
        let changed=0
        for(let i=0;i<full.length;i+=4)if(Math.abs(full[i]-ref[i])+Math.abs(full[i+1]-ref[i+1])+Math.abs(full[i+2]-ref[i+2])>6)changed++
        answer.push({theme:city.theme,family:hero.family,changed,peak:hi,minimum:lo.flux,average:sum,
          duty:sweep.filter(v=>v.flux>hi.flux*.2).length,drift:right.x-left.x,
          wrap:Math.abs(first.flux-wrap.flux)/hi.flux,dry:dry.flux,close:close.flux,
          hidden:masked.flux+retired.flux+distant.flux})
      }
      return {answer,pictures}
    },{vertexSource,fragmentSource,vertices:prism.idx.flatMap(i=>prism.pos.slice(i*3,i*3+3)),values:Array.from(rollingField()),weather,W,H})
    console.log('GPU observations',JSON.stringify(answer))
    const gap=6,create={width:3*W+2*gap,height:3*H+2*gap,channels:3,background:'#20262b'}
    await sharp({create}).composite(pictures.map(({row,col,data})=>({left:(W+gap)*col,top:(H+gap)*row,
      input:Buffer.from(data.split(',')[1],'base64')}))).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile(process.argv[2])
    console.log('Rows: dry socket, running, identical crosswind. Columns: Range, Frost, Copper.')
    for(const v of answer){
      assert.ok(v.peak.flux>18&&v.changed>12&&v.peak.top<262&&v.peak.bottom>=72)
      assert.ok(v.drift>6&&v.hidden===0&&v.wrap<.025)
    }
    const [range,ice,dust]=answer
    assert.ok(ice.average>range.average&&range.average>dust.average)
    assert.ok(ice.duty>range.duty&&range.duty>dust.duty)
    assert.ok(dust.peak.rgb<range.peak.rgb*.68)
    assert.ok(ice.peak.flux>ice.dry)
  }finally{await browser.close()}
}
assert.equal(faults.length,0)
