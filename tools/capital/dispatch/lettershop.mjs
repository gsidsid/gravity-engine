// Hosted production geometry, paint and distance stencil comparison.
// All readable samples are either real Works triangles or WebGL output.
import {stripTypeScriptTypes} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
import {createServer} from '../../../apps/web/node_modules/vite/dist/node/index.js'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
const {inscription,flightLabel}=await library('letterpress/cast.ts')
const {setLine}=await library('letterpress/measure.ts')
const {metal}=await library('../port/metalwork.ts')
const {yard}=await library('../urban/admiralty/works.ts')
const {flightYard}=await library('fabric/command.ts')
const {legend}=await library('fabric/armour.ts')
const {orient}=await library('harbours/reveal.ts')
const {cross,sub,dot}=await library('../vessel/geometry.ts')
const old=readFileSync(new URL('./oldcasts.txt',import.meta.url),'utf8')
const former=Function('zinc','Z',stripTypeScriptTypes(old.replace('export function inscription','function inscription'))+';return inscription')(metal.turned(0x999e99),[0,0,1])
const names=['alpine','ice','badlands','flight']
const ink=metal.optic(0xe6e5d9)
const at=(a,i)=>a.slice(3*i,3*i+3)
function cast(std,text,w,h,bold=true,old=false,angle=0){
  const g=new Works(),d=std==='flight'?flightYard(g,'alpine',2):yard(g,std,2)
  const tool=orient(d,0,0,Math.cos(angle),Math.sin(angle))
  if(old)former(tool.g,text,[0,0,0],w,h,ink,true,bold,.098)
  else if(std==='flight')flightLabel(tool.g,text,[0,0,0],w,h,ink,true,bold,.098)
  else inscription(tool.g,text,[0,0,0],w,h,ink,true,bold,.098)
  const {pos,idx,norm,finish}=g.g
  const pts=[]
  const n=[Math.sin(angle),0,Math.cos(angle)]
  const x=[Math.cos(angle),0,-Math.sin(angle)]
  const edges=new Map()
  for(let i=0;i<idx.length;i+=3){
    const keys=idx.slice(i,i+3)
    const [a,b,c]=keys.map(k=>at(pos,k))
    if(!old){
      const dir=cross(sub(b,a),sub(c,a))
      assert.ok(keys.every(k=>dot(dir,at(norm,k))<-1e-12),std+' winding '+text)
    }
    if(finish[2*keys[0]+1]!==70)continue
    for(const k of [a,b,c]){
      assert.ok(Math.abs(dot(n,k)-.098)<1e-6)
      const u=dot(x,k)
      if(!old)assert.ok(Math.abs(u)<=w*.5+1e-7&&Math.abs(k[1])<=h*.5+1e-7,text+' fit')
      pts.push(u,k[1])
    }
    if(!old)for(const [p,q] of [[a,b],[b,c],[c,a]]){
      const u=p.map(v=>v.toFixed(7)).join(),v=q.map(v=>v.toFixed(7)).join()
      if(edges.delete(v+'/'+u))continue
      assert.ok(!edges.has(u+'/'+v),text+' double edges')
      edges.set(u+'/'+v,true)
    }
  }
  if(!old){
    const {sorts}=setLine(std,text,w,h,bold)
    assert.equal(edges.size,sorts.reduce((n,s)=>n+s.form[1].length/2,0),text+' loose interior edges')
    assert.ok(pts.length>0)
  }
  return pts
}
const words=['EXIT','RING','A1','50','70','SECURITY','P1','RA3','CD2','FI1','SPRING COURT','SERVICE','RECLAIM','TOLL','ACCESS','FREIGHT']
for(const name of names){
  for(const bold of [false,true])for(const word of [...words,...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-+/#&.%']){
    for(const a of [0,1.39,Math.PI])cast(name,word,.812,.166,bold,false,a)
  }
}
let reference
for(const th of names.slice(0,3)){
  const g=new Works()
  legend(orient(flightYard(g,th,1),0,0,0,-1),'DEPARTURES',0,0,0,11.1,1.82,ink)
  if(reference)assert.deepEqual(g.g.pos,reference)
  reference=g.g.pos
}
const rows=names.map((std,i)=>({
 name:std,face:cast(std,i===3?'DEPARTURES':'RING  R2',8,1),
 code:cast(std,i===3?'RA3  FI1  CD2':'EXIT  50  70',7.6,.945),
 sample:cast(std,i===3?'BAGGAGE  /  TRANSFER':'NORTH MARKET',8,.5,false),
}))
const before=cast('alpine','EXIT   PARK',8,1,true,true)
const after=cast('alpine','EXIT   PARK',8,1,true)
console.log(names,'case/size, omitted inner walls, projected fit, winding, exact common port drawing passed')
const server=await createServer({root:process.cwd()+'/apps/web',configFile:false,appType:'custom',logLevel:'error',
 server:{host:'127.0.0.1',port:0,hmr:false},optimizeDeps:{noDiscovery:true,include:[]},
 plugins:[{name:'expose-paint',enforce:'pre',transform(s,id){
   if(id.endsWith('/sandbox/port/plates.ts'))return s.replace('const plate=inkTextures(scene,marking)','return marking\n  const plate=inkTextures(scene,marking)')
 }}]})
await server.listen()
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,330))})
 await page.route('**/press',r=>r.fulfill({contentType:'text/html',body:'<title>Face / press</title>'}))
 await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/press')
 const data=await page.evaluate(async({rows,before,after})=>{
   const {Marking}=await import('/src/sandbox/light/marks.ts')
   const {inkGLSL,most}=await import('/src/sandbox/light/ink.ts')
   const {transfer}=await import('/src/sandbox/citykit/letterpress/transfer.ts')
   const {plates,legendGLSL}=await import('/src/sandbox/port/plates.ts')
   const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
   const canvas=make(1800,300)
   const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false})
   const prog=gl.createProgram()
   const compile=(stage,src)=>{
     const s=gl.createShader(stage)
     gl.shaderSource(s,'#version 300 es\nprecision highp float;precision highp int;\n'+src)
     gl.compileShader(s)
     if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
     gl.attachShader(prog,s)
   }
   compile(gl.VERTEX_SHADER,'void main(){vec2 q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(q,0.,1.);}')
   const decl='#define CITY_COVER\nuniform highp sampler2D inkMap;uniform sampler2D inkFar;uniform vec4 inkGrid,inkPlace,legendGrid,legendPlace;uniform vec2 dims;\n'
   compile(gl.FRAGMENT_SHADER,decl+inkGLSL+'\n'+legendGLSL+
    '\nout vec4 frag;void main(){vec2 p=vec2(gl_FragCoord.x,dims.y-gl_FragCoord.y);frag=inkSample(p,vec2(1.,0.),vec2(0.,1.));}')
   gl.linkProgram(prog)
   if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
   gl.useProgram(prog)
   gl.disable(gl.DITHER)
   const gAt=name=>gl.getUniformLocation(prog,name)
   const tex=gl.createTexture()
   gl.bindTexture(gl.TEXTURE_2D,tex)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
   const draw=marking=>{
     const {ink}=marking
     const {width,height,data,listAt,shapeAt}=ink.pack()
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,width,height,0,gl.RGBA,gl.FLOAT,data)
     gl.uniform4f(gAt('inkGrid'),...ink.bounds.slice(0,2),ink.columns,ink.rows)
     gl.uniform4f(gAt('inkPlace'),listAt,shapeAt,ink.cell,ink.margin)
     gl.uniform2f(gAt('dims'),canvas.width,canvas.height)
     gl.viewport(0,0,canvas.width,canvas.height)
     gl.drawArrays(gl.TRIANGLES,0,3)
     if(gl.getError())throw Error('WebGL paint error')
     const out=make(canvas.width,canvas.height)
     out.getContext('2d').drawImage(canvas,0,0)
     return out
   }
   const cases=[]
   const sample=(name,word,angle,scale)=>{
     const w=canvas.width=1024,h=canvas.height=176
     const refs=make(w,h),ctx=refs.getContext('2d')
     const press=new Marking(make(w,h).getContext('2d'),[0,0,w,h],[],8,true)
     for(const c of [ctx,press.ctx]){
       c.save();c.fillStyle='#ffffff';c.translate(w*.5,h*.5);c.rotate(angle);c.scale(scale,Math.abs(scale))
       transfer(c,word,0,0,970,106,'middle',true,name)
       c.restore()
     }
     const result=draw(press),tile=result.getContext('2d')
     const a=ctx.getImageData(0,0,w,h).data,b=tile.getImageData(0,0,w,h).data
     let sum=0,loss=0,holes=0,solid=0
     for(let i=3;i<a.length;i+=4){
       sum+=a[i]
       loss+=Math.abs(a[i]-b[i])
       if(a[i]>232){solid++;if(b[i]<64)holes++}
     }
     cases.push({name,word,angle,scale,sum:Math.round(sum/255),err:+(loss/sum).toFixed(5),holes,solid,crowd:press.ink.crowd})
     return result
   }
   const boards=[]
   for(const {name} of rows){
     boards.push(sample(name,name==='flight'?'KEEP CLEAR   04':'A1  PORT   01:35',0,1))
     for(const angle of [.08,-.34,Math.PI/2]){
       sample(name,'EXIT  50  70',angle,angle>1?.165:.49)
       sample(name,'A1  08',angle,-.31)
     }
     sample(name,'ABCDEFGHIJKLMNOPQRSTUVWXYZ',0,1)
     sample(name,'0123456789',0,1)
   }
   const authority=plates(null,'RANGE 04')
   const seals=authority.ink.shapes.filter(s=>s.outline)
   const plate={words:seals.length,crowd:authority.ink.crowd,unique:new Set(seals.map(v=>v.outline)).size,bytes:authority.ink.pack().data.byteLength}
   const proof=make(2112,1600),c=proof.getContext('2d')
   const wash='#101519',panel='#192125',paper='#eef0eb',gray='#a4afb2',hair='#37454b'
   const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
   const text=(x,y,string,size,color=paper,weight=500,mono=false)=>{
     c.font=weight+' '+size+'px '+(mono?'monospace':'Arial,sans-serif')
     c.fillStyle=color;c.fillText(string,x,y)
   }
   const relief=(pts,x,y,size,color)=>{
     c.beginPath()
     for(let i=0;i<pts.length;i+=6){
       c.moveTo(x+pts[i]*size,y-pts[i+1]*size)
       c.lineTo(x+pts[i+2]*size,y-pts[i+3]*size)
       c.lineTo(x+pts[i+4]*size,y-pts[i+5]*size)
       c.closePath()
     }
     c.fillStyle=color;c.fill()
   }
   rect(0,0,2112,1600,wash)
   text(64,93,'Wayfinding  /  City and flight standards',56,paper,600)
   text(1660,91,'MESH   +   WEBGL   PAINT',24,gray,500,true)
   rect(64,137,1984,2,hair)
   text(65,189,'BEFORE    /    RANGE',22,gray,500,true)
   text(1088,189,'CURRENT    /    RANGE',22,'#96dec8',500,true)
   rect(64,215,962,167,panel)
   rect(1086,215,962,167,panel)
   relief(before,545,296,111,paper)
   relief(after,1567,296,111,paper)
   text(65,452,'STANDARD',19,gray,500,true)
   text(483,452,'CAST LETTERS',19,gray,500,true)
   text(1055,452,'ROUTE   /   CODE',19,gray,500,true)
   text(1569,452,'PAINT',19,gray,500,true)
   const cities=['Range','Frost','Copper','All ports'],families=['Barlow Semi Condensed','IBM Plex Sans','Archivo Narrow','Public Sans']
   const tones=['#9ce5c8','#bbdef4','#f8bc84','#f7dd8f']
   for(let j=0;j<4;j++){
     const y=487+j*245,row=rows[j]
     rect(64,y,1984,2,hair)
     rect(64,y+66,6,108,tones[j])
     text(96,y+107,cities[j],39,paper,600)
     text(96,y+150,families[j],22,gray)
     relief(row.face,729,y+101,65,paper)
     relief(row.sample,729,y+173,65,tones[j])
     relief(row.code,1280,y+122,64,paper)
     rect(1551,y+56,498,129,panel)
     c.drawImage(boards[j],1556,y+78,486,83.5)
   }
   rect(64,1469,1984,2,hair)
   text(64,1540,'Orthographic proof from the installed geometry and paint shader.  Native outlines at both distances.',26,gray)
   text(1807,1540,'01   /   01',24,gray,500,true)
   return {proof:proof.toDataURL('image/png').split(',')[1],cases,plate,most}
 },{rows,before,after})
 writeFileSync('type-specimen.png',Buffer.from(data.proof,'base64'))
 delete data.proof
 writeFileSync('impressions.json',JSON.stringify(data,null,2))
 const ranked=[...data.cases].sort((a,b)=>b.err-a.err)
 console.log(data.plate,ranked.slice(0,3))
 assert.ok(data.plate.words>140&&data.plate.crowd<=data.most)
 assert.ok(data.cases.every(k=>k.sum>24&&k.err<.16&&k.holes===0&&k.crowd<=data.most))
}finally{
 await browser.close()
 await server.close()
}
