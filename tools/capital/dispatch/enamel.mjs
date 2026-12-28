// Hosted: THEMES=ice node tools/capital/dispatch/enamel.mjs seatplan/live.json
// Writes enamel.jpg (selected production decals), enamel.json (metric PLAN).
import {readFileSync,writeFileSync} from 'node:fs'
import {createServer} from '../../../apps/web/node_modules/vite/dist/node/index.js'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {Works,library} from '../terrace/load.mjs'
const supplied=JSON.parse(readFileSync(process.argv[2]||'seatplan/live.json','utf8'))
const city=supplied.capital??supplied.site.capital
const code=city.gate[6],theme=['alpine','badlands','ice'][code],name=['range','copper','frost'][code]
if(process.env.THEMES&&process.env.THEMES!==theme)throw Error('theme')
const {control}=await library('interline/customs/index.ts')
const {airport}=await library('mobility/arterial.ts')
const {approachPlan}=await library('mobility/approach.ts')
const failures=[]
function check(ok,reason){if(!ok)failures.push(reason)}
const {min,max,abs}=Math
const samples=[]
const [z0,y0,h0]=[[.764,8.547,.427],[.866,8.455,.481],[.821,8.431,.494]][code]
const front=z0+.032+.024
// Read actual cap triangles, with the whole security crossing in front
// of the eye. The first two poses reproduce both scanner lenses in #133.
const eyes=[19.41,22.54,17.6].flatMap(x=>[-.61,0,.61].map(z=>[x,1.42,z]))
const itinerary=[]
for(const line of airport(city).roads)for(const q of approachPlan(line).checks){
 if(q.control!=='security')continue
 function world([x,y,z]){
   return [q.x+x*line.dx-z*line.dz,q.y+y,q.z+x*line.dz+z*line.dx].map(x=>+x.toFixed(5))
 }
 for(const s of [1,-1]){
   const at=[s*6.67,7.61,s*-9.9]
   const from=[s*(code===2?22.54:19.41),1.42,s*-10.51]
   itinerary.push({name:name+'-control-'+(s===1?'scanner':'opposite'),metric:true,
     from:world(from),at:world(at),fov:code===2?.25:.26922,wait:126})
 }
 break
}
check(itinerary.length===2,'no security approach in supplied plan')
writeFileSync('enamel.json',JSON.stringify(itinerary,null,2)+'\n')
for(const lod of [1,2]){
 const work=new Works()
 control(work,theme,lod,'security')
 const {pos,idx}=work.g
 const faces=[]
 for(let i=0;i<idx.length;i+=3){
   const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3
   const x=pos[a],y=pos[a+1],z=pos[a+2]
   const x0=min(x,pos[b],pos[c]),x1=max(x,pos[b],pos[c])
   const low=min(y,pos[b+1],pos[c+1]),high=max(y,pos[b+1],pos[c+1])
   if(low>8.84||high<1.41)continue
   const zmin=min(z,pos[b+2],pos[c+2]),zmax=max(z,pos[b+2],pos[c+2])
   faces.push({i,x,y,z,x0,x1,zmin,zmax,low,high,ux:pos[b]-x,uy:pos[b+1]-y,uz:pos[b+2]-z,vx:pos[c]-x,vy:pos[c+1]-y,vz:pos[c+2]-z})
 }
 function block([x,y,z],gx,gy,gz,obstacles){
   const dx=gx-x,dy=gy-y,dz=gz-z
   for(const f of obstacles){
     if(f.low>gy||f.high<y)continue
     const ex=dy*f.vz-dz*f.vy,ey=dz*f.vx-dx*f.vz,ez=dx*f.vy-dy*f.vx
     const det=f.ux*ex+f.uy*ey+f.uz*ez
     if(abs(det)<1e-11)continue
     const ax=x-f.x,ay=y-f.y,az=z-f.z,u=(ax*ex+ay*ey+az*ez)/det
     if(u<0||u>1)continue
     const lx=ay*f.uz-az*f.uy,ly=az*f.ux-ax*f.uz,lz=ax*f.uy-ay*f.ux
     const v=(dx*lx+dy*ly+dz*lz)/det
     if(v<0||u+v>1)continue
     const t=(f.vx*lx+f.vy*ly+f.vz*lz)/det
     if(t>.00001&&t<.999993)return [x+dx*t,y+dy*t,z+dz*t].map(q=>+q.toFixed(5))
   }
 }
 let rays=0,blocked=0,letters=0
 for(const s of [-1,1])for(const lane of [-9.9,-4.5,4.5,9.9]){
   const px=s*(5.612+front)
   const target=faces.filter(f=>abs(f.x0-px)<.0001&&abs(f.x1-px)<.0001&&
     f.zmin>=lane-h0*.52&&f.zmax<=lane+h0*.52&&f.low>y0-h0*.49&&f.high<y0+h0*.49)
   check(target.length>2,'missing scanner mark '+[s,lane,lod])
   if(target.length)letters++
   for(const [x,y,z] of eyes){
     const eye=[s*x,y,lane+z]
     const obstacles=faces.filter(f=>f.x1>=min(px,s*x)&&f.x0<=max(px,s*x)&&f.high>=y&&
       f.zmax>=lane-.62&&f.zmin<=lane+.62&&(s===1?f.x1>px+.0001:f.x0<px-.0001))
     for(const f of target)for(const [u,v] of [[.33,.33],[.002,.002],[.996,.002],[.002,.996]]){
       rays++
       const q=block(eye,f.x+u*f.ux+v*f.vx,f.y+u*f.uy+v*f.vy,f.z+u*f.uz+v*f.vz,obstacles)
       if(q&&blocked++<5)samples.push({s,lane,lod,eye,q})
     }
   }
 }
 console.log(theme,'scanner lod',lod,'letters',letters,'rays',rays,'blocked',blocked)
 check(!blocked,'scanner occlusion at detail '+lod)
}
if(samples.length)console.log(JSON.stringify(samples))
const server=await createServer({root:process.cwd()+'/apps/web',configFile:false,appType:'custom',logLevel:'error',
 server:{host:'127.0.0.1',port:0,hmr:false},optimizeDeps:{noDiscovery:true,include:[]},
 plugins:[{name:'prove-enamel',enforce:'pre',transform(s,id){
   const range=(start,end)=>{
     const i=s.indexOf(start),j=s.indexOf(end,i)
     if(i<0||j<=i)throw Error('Missing production body '+start)
     return s.slice(i,j)
   }
   const reg="import {fleetRegistration} from '../citykit/letterpress/flank'\n"
   if(id.endsWith('/sandbox/view/airTraffic.ts'))return reg+'export '+range('function registrations(',' const data=c.getImageData')+'\nreturn canvas\n}'
   if(id.endsWith('/sandbox/light/craft.ts'))return reg+"import {Marking} from './marks'\n"+range('export function stencils(','  return inkTextures(scene, marking)')+'\nreturn marking\n}'
   if(id.endsWith('/sandbox/citykit/letterpress/enamel.ts'))return s.replace('  ctx.fill()',
     '  globalThis.probe?.(ctx,standard,copy,sorts,origin,y,scale)\n  ctx.fill()')
 }}]})
await server.listen()
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,320))})
 await page.route('**/press',r=>r.fulfill({contentType:'text/html',body:'<title>City placards</title>'}))
 await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/press')
 const out=await page.evaluate(async theme=>{
   const {enamel,decalWidth:w,decalHeight:h}=await import('/src/sandbox/districts/materials/plates.ts')
   const {light}=await import('/src/sandbox/districts/materials/light.ts')
   const {stencils}=await import('/src/sandbox/light/craft.ts')
   const {registrations}=await import('/src/sandbox/view/airTraffic.ts')
   const {inkGLSL}=await import('/src/sandbox/light/ink.ts')
   const make=(a,b)=>{const c=document.createElement('canvas');c.width=a;c.height=b;return c}
   const fail=[],marks=[],log=[]
   const check=(ok,err)=>{if(!ok)fail.push(err)}
   // Track actual contours in atlas coordinates prior to any hardware
   // mask or crop. Each plate has a separate seven-pixel paint gutter.
   globalThis.probe=(ctx,style,text,sorts,origin,y,scale)=>{
     const m=ctx.getTransform()
     let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity
     for(const {at,form:[,xy]} of sorts)for(let k=0;k<xy.length;k+=2){
       const u=origin+(at+xy[k])*scale,v=y-xy[k+1]*scale
       const x=m.a*u+m.c*v+m.e,p=m.b*u+m.d*v+m.f
       l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,p);b=Math.max(b,p)
     }
     const col=Math.floor(l/512),row=Math.floor(t/256),id=4*row+col
     l-=col*512;r-=col*512;t-=row*256;b-=row*256
     check(style===(id>=20&&id<=27?theme:'flight'),'commission '+id+' '+text)
     check(l>=7&&r<=505&&t>=7&&b<=249,'decal clipping '+id+' '+text+' '+[l,r,t,b])
     if(id===27){
       const width=b>192?51.2:512/6
       const cell=Math.floor(l/width)
       check(r<(cell+1)*width-2&&b<(Math.floor(t/64)+1)*64-2,'subcell overlap '+text)
     }
     for(const q of marks)if(q.id===id)check(q.r<=l||q.l>=r||q.b<=t||q.t>=b,'overlap '+text+' / '+q.text)
     marks.push({id,text,l,r,t,b,count:sorts.length})
   }
   const bitmap=enamel(theme)
   delete globalThis.probe
   let bleed=0
   const coverage=Array(32).fill(0)
   const picture=make(w,h).getContext('2d')
   const rgba=picture.createImageData(w,h)
   for(let i=0;i<bitmap.length;i++)if(bitmap[i]){
     const x=i%w,y=Math.floor(i/w)
     coverage[4*Math.floor(y/256)+Math.floor(x/512)]++
     if(x%512<7||x%512>=505||y%256<7||y%256>=249)bleed++
     rgba.data.set([232,229,207,bitmap[i]],4*i)
   }
   picture.putImageData(rgba,0,0)
   check(!bleed,'mask bleed '+bleed)
   check(coverage.every(n=>n>200)&&marks.length>70,'missing plate '+coverage)
   check(marks.filter(r=>r.id===27).length===28,'key or mailbox missing')
   log.push({decalSlots:coverage.length,captions:marks.length,sorts:marks.reduce((n,a)=>n+a.count,0),bleed})
   const gl=make(w,h).getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false})
   function link(fragment){
     const program=gl.createProgram()
     for(const [type,src] of [[gl.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}'],[gl.FRAGMENT_SHADER,fragment]]){
       const shader=gl.createShader(type)
       gl.shaderSource(shader,'#version 300 es\nprecision highp float;precision highp int;\n'+src)
       gl.compileShader(shader)
       if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
       gl.attachShader(program,shader)
     }
     gl.linkProgram(program)
     if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
     gl.useProgram(program)
     gl.disable(gl.DITHER)
     return key=>gl.getUniformLocation(program,key)
   }
   const u=link('#define texture2D texture\nuniform highp sampler2D enamel;uniform vec2 dims;\n'+
     light.slice(light.indexOf('float rect('),light.indexOf('vec3 groundColor('))+
     '\nout vec4 frag;void main(){vec2 id=gl_FragCoord.xy/dims*vec2(4.,8.);vec2 ij=floor(id);float a=ink(ij.x+4.*ij.y,.5-fract(id),.001);frag=vec4(a,a,a,1.);}')
   gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,w,h,0,gl.RED,gl.UNSIGNED_BYTE,bitmap)
   gl.generateMipmap(gl.TEXTURE_2D)
   for(const scale of [1,2,4]){
     const width=w/scale,height=h/scale
     gl.viewport(0,0,width,height);gl.uniform2f(u('dims'),width,height)
     gl.drawArrays(gl.TRIANGLES,0,3)
     const out=new Uint8Array(width*height*4)
     gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,out)
     let lost=0,extra=0,total=0,edge=0
     for(let y=0;y<height;y++)for(let x=0;x<width;x++){
       let ref=0
       for(let j=0;j<scale;j++)for(let i=0;i<scale;i++)ref+=bitmap[(scale*y+j)*w+x*scale+i]
       ref/=scale*scale
       const a=out[(y*width+x)*4]
       if((x%(512/scale)===0||x%(512/scale)===512/scale-1||y%(256/scale)===0||y%(256/scale)===256/scale-1)&&a>1)edge++
       total+=ref;lost+=Math.max(0,ref-a);extra+=Math.max(0,a-ref)
     }
     log.push({scale,edge,loss:lost/total,gain:extra/total})
     check(edge===0&&lost/total<.01&&extra/total<.01,'sampler drift '+scale)
   }
   // Check every roll of the short fallback plate and the analytic
   // stencils used on the same three types of local liftcraft.
   const lanes=Array.from({length:12},(_,i)=>({fleet:['ferry','lighter','tender'][i%3],seed:[0,447,8011,8191,299,7001,4444,8500,92,-1,-947,207][i]}))
   const {ink,far}=stencils(null,theme,lanes),short=registrations(null,theme,lanes)
   const plate=short.getContext('2d',{willReadFrequently:true})
   for(let i=0;i<lanes.length;i++){
     const g=ink.shapes.filter(s=>s.outline&&Math.floor(s.z/128)===i)
     check(g.length>=26&&g.every(a=>a.x-a.hx>=8&&a.x+a.hx<405&&a.z-a.hy>=i*128+4&&a.z+a.hy<i*128+117),'misregistered craft '+i)
     check(g.filter(s=>s.z-i*128<79).length===7,'serial digits '+i)
     const row=plate.getImageData(0,128*i,384,128).data
     let count=0,conflicts=0
     for(let y=79;y<=108;y++)for(let x=36;x<198;x++){
       const j=(384*y+x)*4
       if(row[j]>30){
         if(x>=187)conflicts++
         else count++
       }
     }
     check(count>68&&!conflicts,'caption/barcode '+i)
   }
   const station=link('#define CITY_COVER\nuniform highp sampler2D inkMap;uniform sampler2D inkFar;uniform vec4 inkGrid,inkPlace;\n'+inkGLSL+
    '\nout vec4 frag;void main(){float a=inkSample(gl_FragCoord.xy*2.,vec2(2.,0.),vec2(0.,2.)).a;frag=vec4(a,a,a,1.);}')
   gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
   const {width,height,data,listAt,shapeAt}=ink.pack()
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,width,height,0,gl.RGBA,gl.FLOAT,data)
   gl.uniform4f(station('inkGrid'),...ink.bounds.slice(0,2),ink.columns,ink.rows)
   gl.uniform4f(station('inkPlace'),listAt,shapeAt,ink.cell,ink.margin)
   const W=far.canvas.width,H=far.canvas.height
   gl.viewport(0,0,W,H);gl.drawArrays(gl.TRIANGLES,0,3)
   const pixels=new Uint8Array(W*H*4)
   gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   const raw=far.getImageData(0,0,W,H).data
   let energy=0,loss=0,gain=0,missing=0
   for(let i=0;i<raw.length;i+=4){
     const a=raw[i+3],b=pixels[i]
     energy+=a;loss+=Math.max(a-b,0);gain+=Math.max(b-a,0)
     if(a>240&&b<10)missing++
   }
   log.push({fleet:lanes.length,vectorLetters:ink.shapes.length,loss:loss/energy,gain:gain/energy,missing})
   check(energy>0&&loss/energy<.05&&gain/energy<.05&&!missing,'fleet registration mismatch')
   check(!gl.getError(),'GL error')
   const sheet=make(1248,1158).getContext('2d')
   sheet.fillStyle='#101821';sheet.fillRect(0,0,1248,1158)
   sheet.fillStyle='#b8cdd2';sheet.font='bold 19px sans-serif'
   sheet.fillText(theme+'    /    district wayfinding and airfield transfers',18,31)
   function decal(n,x,y,u,v){
     sheet.fillStyle='#23313e';sheet.fillRect(x,y,u,v)
     sheet.drawImage(picture.canvas,n%4*512,Math.floor(n/4)*256,512,256,x,y,u,v)
   }
   for(const [i,k] of [20,21].entries())decal(k,18+i*610,50,602,81)
   for(const [i,k] of [0,22,24,27,26,9,28,29].entries())decal(k,18+(i%4)*305,146+153*Math.floor(i/4),297,145)
   for(const [i,k] of [16,18].entries())decal(k,18+i*610,456,602,94)
   sheet.fillStyle='#b8cdd2';sheet.fillText('Local liftcraft     /    hull markings and registry plates',18,589)
   for(let i=0;i<6;i++){
     const x=18+i%2*610,y=612+Math.floor(i/2)*177
     sheet.fillStyle='#23313e';sheet.fillRect(x,y,602,166)
     sheet.drawImage(far.canvas,0,64*i,206,64,x+5,y+28,321,100)
     sheet.drawImage(short,0,128*i,384,128,x+329,y+33,273,91)
   }
   return {fail,log,image:sheet.canvas.toDataURL('image/jpeg',.96).split(',')[1]}
 },theme)
 for(const line of out.log)console.log(JSON.stringify(line))
 failures.push(...out.fail)
 writeFileSync('enamel.jpg',Buffer.from(out.image,'base64'))
}finally{
 await browser.close()
 await server.close()
}
for(const problem of failures)console.error(problem)
console.log(theme,'flags',failures.length)
if(failures.length)process.exitCode=1
