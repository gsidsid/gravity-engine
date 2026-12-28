// Hosted Node 24. Independent of the client. Intersect the real triangle
// meshes to catch even a sliver of the inner airframe in front of a pane.
// PAINT_GL=1 also traces nine gaze directions through every saloon triangle
// with the production fragment routine, on the runner's WebGL implementation.
import assert from 'node:assert/strict'
import {library} from '../terrace/load.mjs'
const {sub,cross,dot,mul,add,unit}=await library('../vessel/geometry.ts')
const {finish}=await library('../view/slices.ts')
const {Airframe}=await library('../view/airframe.ts')
const {flightGlass}=await library('glazing/flightFrames.ts')
const {liftCraft}=await library('../view/liftCraft.ts')
const {flightOptics}=await library('glazing/flightDeck.ts')
const {skin}=Airframe.prototype
const liners=[]
const pos=(g,id)=>g.pos.slice(3*id,3*id+3)
const tri=(g,k)=>{
  const ids=g.idx.slice(k,k+3),corners=ids.map(id=>pos(g,id))
  const [a,b,c]=corners,n=unit(cross(sub(c,a),sub(b,a)))
  return {corners,n,left:Math.min(a[0],b[0],c[0]),right:Math.max(a[0],b[0],c[0])}
}
Airframe.prototype.skin=function(surface,material,span,...rest){
  const start=this.idx.length
  skin.call(this,surface,material,span,...rest)
  if(material[0]!==0x2b3035||span[1]-span[0]<3)return
  const faces=[]
  for(let k=start;k<this.idx.length;k+=3)faces.push(tri(this,k))
  liners.push({bridge:span[0]>0,faces})
}
// Clip each projected backing face to the triangle of glazing it sits
// under. Separation is affine over that intersection and has its minimum
// at one of the resulting vertices. A vertex-only check misses crossed edges.
function separation(pane,inner){
  if(inner.left>pane.right+.19||inner.right<pane.left-.19||dot(pane.n,inner.n)<.18)return Infinity
  let ring=inner.corners
  const {corners,n}=pane
  for(let i=0;i<3;i++){
    const a=corners[i],b=corners[(i+1)%3]
    const right=unit(cross(sub(b,a),n)),next=[]
    let p=ring.at(-1),d=dot(sub(p,a),right)
    for(const q of ring){
      const e=dot(sub(q,a),right)
      if((d>0)!==(e>0))next.push(add(p,mul(sub(q,p),d/(d-e))))
      if(e>0)next.push(q)
      p=q;d=e
    }
    ring=next
    if(!ring.length)return Infinity
  }
  return Math.min(...ring.map(p=>dot(sub(corners[0],p),n)))
}
const centres=[]
let flags=0
try{
  for(const role of ['tender','ferry','lighter']){
    // Loads are all aft of the cockpit. The three lighter issues have the
    // same windscreen, observation well, sills and positions.
    liners.length=0
    const g=finish(liftCraft(role,0,true))
    const content=g.content()
    const groups=[role,...(role==='ferry'?['saloon']:role==='lighter'?['lookout']:[])]
    for(const name of groups){
      const tag=flightGlass[name][2]
      const liner=liners.find(item=>item.bridge===(name===role))
      assert.ok(liner,name+' missing backing')
      const xs=liner.faces
      let min=Infinity,protrusions=0,uncovered=0,count=0,worst
      for(let k=0;k<g.idx.length;k+=3){
        if(Math.abs(content.finish[g.idx[k]*2+1]-tag)>.0001)continue
        const pane=tri(g,k)
        const [a,b,c]=pane.corners
        const centre=mul(add(a,add(b,c)),1/3)
        if(name==='saloon')centres.push([...centre,1])
        for(const i of g.idx.slice(k,k+3)) {
          const n=g.norm.slice(i*3,i*3+3)
          assert.ok(dot(n,pane.n)>.55,name+' reversed glass '+centre)
        }
        let gap=Infinity
        for(const face of xs)gap=Math.min(gap,separation(pane,face))
        if(!Number.isFinite(gap))uncovered++
        if(gap<.0015)protrusions++
        if(gap<min){min=gap;worst=centre}
        count++
      }
      console.log(name,{count,mm:min*1000,worst,protrusions,uncovered})
      if(!count||protrusions||uncovered)flags++
    }
  }
}finally{Airframe.prototype.skin=skin}
assert.ok(centres.length>=192)
if(process.env.PAINT_GL==='1'){
  const {chromium}=await import('../../../apps/web/node_modules/playwright/index.mjs')
  const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  try {
    const page=await browser.newPage()
    const report=await page.evaluate(({centres,flightOptics})=>{
      const canvas=document.createElement('canvas')
      canvas.width=centres.length; canvas.height=9
      const gl=canvas.getContext('webgl2',{antialias:false,alpha:true})
      const program=gl.createProgram()
      function compile(stage,source){
        const shader=gl.createShader(stage)
        gl.shaderSource(shader,'#version 300 es\n'+source);gl.compileShader(shader)
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
        gl.attachShader(program,shader)
      }
      compile(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}')
      compile(gl.FRAGMENT_SHADER,[
        'precision highp float; uniform highp sampler2D centres; const float serial=2.; out vec4 result;',
        flightOptics,
        'void main(){ivec2 t=ivec2(gl_FragCoord.xy); vec3 p=texelFetch(centres,ivec2(t.x,0),0).xyz;',
        'vec3 d=normalize(vec3(float(t.y%3-1)*.53,float(t.y/3-1)*.27,-sign(p.z)));',
        'vec3 inv=(2.*step(vec3(0.),d)-1.)/max(vec3(.00002),abs(d));',
        'FlightHit hit=FlightHit(22.,0,vec3(0.),vec3(0.));flightSaloon(hit,p,inv);',
        'result=vec4(float(hit.part)/255.,hit.t/8.,step(0.,p.z),1.);}',
      ].join('\n'))
      gl.linkProgram(program)
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
      gl.useProgram(program);gl.disable(gl.DITHER)
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,canvas.width,1,0,gl.RGBA,gl.FLOAT,Float32Array.from(centres.flat()))
      gl.uniform1i(gl.getUniformLocation(program,'centres'),0)
      gl.drawArrays(gl.TRIANGLES,0,3)
      const data=new Uint8Array(canvas.width*canvas.height*4)
      gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,data)
      if(gl.getError()!==gl.NO_ERROR)throw Error('sampler failure')
      const rows=[0,1].map(()=>({n:0,counts:{},blocked:0,seats:0,depth:0}))
      for(let i=0;i<data.length;i+=4){
        const id=data[i],t=data[i+1]*8/255,row=rows[data[i+2]>128?1:0]
        row.n++;row.counts[id]=(row.counts[id]??0)+1
        if(id===5&&t<3)row.blocked++
        if(id===7||id===8||id===9)row.seats++
        if(id&&t>3.5)row.depth++
      }
      return rows
    },{centres,flightOptics})
    console.log('left and right interior rays',JSON.stringify(report))
    for(const row of report){
      assert.equal(row.blocked,0,'near liner blocks daylight opening')
      assert.ok(row.n>100&&row.seats>row.n*.17&&row.depth>row.n*.04,'no visible seating or depth')
      assert.ok(row.counts[7]>0&&row.counts[8]>0&&row.counts[9]>0,'missing cushions or headrests')
    }
  }finally{await browser.close()}
}
assert.equal(flags,0,'liner intrusion, gap or incomplete glazing')
console.log('Airframe clear')
