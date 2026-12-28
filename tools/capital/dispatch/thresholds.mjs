// THEMES=alpine|ice|badlands node tools/capital/dispatch/thresholds.mjs
// Probe the generated paints in the production ground-ink shader, including
// packed cell limits and atlas registrations on the installation triangles.
// The independent reference is traced from the airport master's contours.
import {readFileSync,writeFileSync} from 'node:fs'
import {createServer} from '../../../apps/web/node_modules/vite/dist/node/index.js'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
const theme=process.env.THEMES || 'alpine'
const [site,path,start,stop,gen,bed,codes,run,w,h,typeH,pad]={
  alpine:['range','port/paving','const ivory =','function concrete(','paint','', ['18','36'],693,22,25,25,['04',0,.032,15.427,10.688]],
  ice:['frost','port/arcticIce','const signal =','export function* iceSheet(','markings',"pressing('ice',.012)",['18','36'],1391,28.5,36.11,36.11,['72',-.95,6.82,20.83,14.321]],
  badlands:['copper','copper/paving','const halfX =','export const copperSheet:','pavement',"pressing('badlands',apronLevel)",['17','35'],1214,49*1.214,64,49*.8,['17',0,0,28.7,18.8]],
}[theme]
// Renderer places the port root at the signed landing surface's base.
const signed=JSON.parse(readFileSync(process.argv[2]||'seatplan/live.json','utf8'))
const local=signed.site??signed
const gate=local.capital.gate
const datum=typeof local.base==='number'?local.base:gate[2]-gate[3]
if(!Number.isFinite(datum)||['alpine','badlands','ice'][gate[6]]!==theme)throw Error('Check airport seat plan')
console.log(site,'runway ASL',datum)
const server=await createServer({root:process.cwd()+'/apps/web',configFile:false,appType:'custom',logLevel:'error',
 server:{host:'127.0.0.1',port:0,hmr:false},optimizeDeps:{noDiscovery:true,include:[]},
 plugins:[{name:'ground-survey',enforce:'pre',transform(s,id){
   if(!id.endsWith('/sandbox/'+path+'.ts'))return
   const use=['../citykit/letterpress/transfer','../citykit/letterpress/threshold','../light/marks','../land/field',
     '../vessel/geometry','./layout','./weathering','./kit','./arcticSkin','../berths/pressing','./plan','./transit','./exchange','../port/kit']
   const imports=s.split('\n').filter(l=>l.startsWith('import ')&&use.some(m=>l.includes("from '"+m+"'")))
   const part=(a,b)=>{
     const i=s.indexOf(a),j=s.indexOf(b,i)
     if(i<0||j<=i)throw Error('Production source markers missing '+a+' '+b)
     return s.slice(i,j)
   }
   const surface=bed?'return '+bed:part('  const positions: number[]','  const mesh = new Mesh(')+'return {p:positions,idx:indices,uv}'
   return imports.join('\n')+'\n'+part(start,stop)+'\nexport {'+gen+' as survey}\nexport function geometry(list){\n'+surface+'\n}'
 }}]})
await server.listen()
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,360))})
 await page.route('**/press',r=>r.fulfill({contentType:'text/html',body:'<title>Threshold</title>'}))
 await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/press')
 const result=await page.evaluate(async({path,site,theme,codes,run,w,h,typeH,pad})=>{
   const {survey,geometry}=await import('/src/sandbox/'+path+'.ts')
   const {inkGLSL}=await import('/src/sandbox/light/ink.ts')
   const {setLine}=await import('/src/sandbox/citykit/letterpress/measure.ts')
   const chart=survey()
   let cell=chart.next()
   while(!cell.done)cell=chart.next()
   const {marking:{ink,far},list}=cell.value
   const {p,idx,uv}=geometry(list)
   const W=256,H=168
   const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
   const rows=[],flags=[],log=[],plan=[]
   const check=(cond,msg)=>{if(!cond)flags.push(msg)}
   // Flight numbers are read toward the opposite end. In the installed
   // right-handed frame, screen-right is forward cross up, never +X by fiat.
   for(const [j,word] of codes.entries()){
     const z=run*(2*j-1)
     rows.push({kind:'threshold',word,x:0,z,forward:Math.sign(-z-z),width:w,height:h,old:typeH})
   }
   rows.push({kind:'pad',word:pad[0],x:pad[1],z:pad[2],forward:-1,width:pad[3],height:pad[4],old:pad[4]})
   if(theme==='ice'){
     const {expressConvoy}=await import('/src/sandbox/port/arcticSchedule.ts')
     const {dutyOf}=await import('/src/sandbox/dispatch/duties.ts')
     for(const side of [-1,1]){
       const {at}=expressConvoy(side).entries[0]
       const {calls}=dutyOf(at)
       check(calls.length===3,'inspection count')
       for(const {centre,pose:[x,,lock]} of calls){
         const a=at(centre-5),b=at(centre+5)
         const forward=Math.sign(b[2]-a[2])
         check(Math.abs(b[0]-a[0])<1e-4&&forward===1&&Math.abs(x-136*side)<1e-4,'unexpected duty at '+lock)
         rows.push({kind:'lock',word:'HOLD',x,z:lock-23*forward,forward,width:8.21,height:4.36,old:3.431})
       }
     }
   }
   const sheet=make(3*(W+10)+10,(H+36)*rows.length+32).getContext('2d')
   sheet.fillStyle='#0a1016'
   sheet.fillRect(0,0,sheet.canvas.width,sheet.canvas.height)
   sheet.fillStyle='#e1c488'
   sheet.font='bold 14px sans-serif'
   ;['Flight master','Packed ground ink','Distant floor atlas'].forEach((s,i)=>sheet.fillText(s,i*(W+10)+10,22))
   const gl=make(W,H).getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false})
   if(!gl)throw Error('WebGL2 unavailable')
   const prog=gl.createProgram()
   function compile(stage,source){
     const sh=gl.createShader(stage)
     gl.shaderSource(sh,'#version 300 es\nprecision highp float;precision highp int;\n'+source)
     gl.compileShader(sh)
     if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
     gl.attachShader(prog,sh)
   }
   compile(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}')
   compile(gl.FRAGMENT_SHADER,'#define CITY_COVER\nuniform highp sampler2D inkMap;uniform sampler2D inkFar;uniform vec4 inkGrid,inkPlace,plane;uniform vec2 dims;\n'+inkGLSL+
     '\nout vec4 frag;void main(){vec2 delta=plane.zw/dims;vec2 p=plane.xy+(vec2(gl_FragCoord.x,dims.y-gl_FragCoord.y)-dims*.5)*delta;float a=inkSample(p,vec2(delta.x,0.),vec2(0.,delta.y)).a;frag=vec4(1.,1.,1.,a);}')
   gl.linkProgram(prog)
   if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
   gl.useProgram(prog)
   gl.disable(gl.DITHER)
   const at=name=>gl.getUniformLocation(prog,name)
   const {width:iw,height:ih,data,listAt,shapeAt}=ink.pack()
   gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,iw,ih,0,gl.RGBA,gl.FLOAT,data)
   gl.uniform4f(at('inkGrid'),...ink.bounds.slice(0,2),ink.columns,ink.rows)
   gl.uniform4f(at('inkPlace'),listAt,shapeAt,ink.cell,ink.margin)
   gl.uniform2f(at('dims'),W,H)
   const texture=far.canvas
   // Project the physical stamp into its actual chart, including the
   // cropped shoulder triangles and independently guarded polar tiles.
   const contacts=new Set()
   function sample(x,z){
     for(let i=0;i<idx.length;i+=3){
       const a=idx[i],b=idx[i+1],c=idx[i+2],ax=p[3*a],az=p[3*a+2]
       const vx=p[3*b]-ax,vz=p[3*b+2]-az,wx=p[3*c]-ax,wz=p[3*c+2]-az
       const det=vx*wz-wx*vz
       if(Math.abs(det)<1e-10)continue
       const u=((x-ax)*wz-(z-az)*wx)/det,v=(vx*(z-az)-vz*(x-ax))/det
       if(Math.min(u,v,1-u-v)<-1e-8)continue
       const interp=k=>(1-u-v)*uv[a*2+k]+u*uv[b*2+k]+v*uv[c*2+k]
       contacts.add(i/3)
       return [interp(0)*texture.width,interp(1)*texture.height,p[a*3+1]]
     }
     throw Error('No pavement under '+x+','+z)
   }
   const backdrop=make(texture.width,texture.height).getContext('2d',{willReadFrequently:true})
   const digits=n=>Number(n.toFixed(5))
   const area=(a,b,mw=Infinity,mh=Infinity)=>{
     let base=0,miss=0,extra=0,deepMiss=0,deepExtra=0
     for(let k=3;k<a.length;k+=4){
       const n=(k-3)/4
       if(Math.abs(n%W+.5-W/2)>mw||Math.abs(Math.floor(n/W)+.5-H/2)>mh)continue
       base+=a[k]; miss+=Math.max(0,a[k]-b[k]); extra+=Math.max(0,b[k]-a[k])
       if(a[k]>246&&b[k]<8)deepMiss++
       if(a[k]<8&&b[k]>246)deepExtra++
     }
     if(!(base>0))throw Error('zero reference area')
     return {loss:digits(miss/base),gain:digits(extra/base),deepMiss,deepExtra}
   }
   const canvas2=()=>make(W,H).getContext('2d',{willReadFrequently:true})
   for(const [index,row] of rows.entries()){
     const {kind,word,x,z,forward:f,width,height,old}=row
     const id=kind+' '+word+' '+Math.round(x)+','+Math.round(z)
     const master=setLine('flight',word,width,old,true)
     let max=-Infinity,min=Infinity
     for(const {form:[,xy]} of master.sorts)for(let j=1;j<xy.length;j+=2){min=Math.min(min,xy[j]);max=Math.max(max,xy[j])}
     const oldH=(max-min)*master.scale
     const sx=master.scale,sy=(kind==='pad'?oldH:height)/(max-min)
     // The polar pad carries the authority's original painted baseline.
     const pivot=kind!=='pad'?(min+max)/2:theme==='ice'?0:-master.baseline/sy
     const cx=x,cz=z+f*((min+max)/2-pivot)*sy
     const span=master.width,length=(max-min)*sy
     const right=-f
     const glyphs=ink.shapes.filter(s=>s.outline&&Math.abs(s.x-cx)<=span*.5+.005&&Math.abs(s.z-cz)<=length*.5+.005)
     check(glyphs.length===master.sorts.length,id+' glyph count '+glyphs.length)
     check(glyphs.every((s,i)=>Math.abs(s.ax-right)<1e-6&&Math.abs(s.az)<1e-6&&s.inverted&&(!i||right*(s.x-glyphs[i-1].x)>0)),id+' approach orientation')
     if(kind!=='pad')check(length>oldH*1.07,id+' no additional painted length')
     const masterPath=(ctx,scaleX,scaleY,tx,ty)=>{
       ctx.save()
       ctx.translate(tx,ty)
       ctx.scale(scaleX,-scaleY)
       ctx.translate(0,-(max+min)/2)
       ctx.fillStyle='#fff'
       ctx.beginPath()
       for(const {x:offset,form:[,xy,ends]} of master.sorts){
         let k=0
         for(const end of ends){
           ctx.moveTo(offset+xy[2*k],xy[2*k+1])
           for(k++;k<end;k++)ctx.lineTo(offset+xy[2*k],xy[2*k+1])
           ctx.closePath()
         }
       }
       ctx.fill()
       ctx.restore()
     }
     const ref=canvas2(),near=canvas2(),farView=canvas2()
     // Keep a clear margin on every side to catch clipping. Maintain
     // the painted proportions when comparing each near-field image.
     const m=Math.min((W-18)/span,(H-18)/length)
     masterPath(ref,sx*m,sy*m,W/2,H/2)
     gl.uniform4f(at('plane'),cx,cz,right*W/m,-f*H/m)
     gl.drawArrays(gl.TRIANGLES,0,3)
     const error=gl.getError()
     check(error===gl.NO_ERROR,id+' gl '+error)
     near.drawImage(gl.canvas,0,0)
     const [xc,zc,y]=sample(cx,cz)
     const [x0,z0]=sample(cx-span*.5,cz-length*.5)
     const [x1,z1]=sample(cx+span*.5,cz+length*.5)
     const pw=x1-x0,ph=z1-z0
     check(pw>0&&ph>0&&x0>0&&z0>0&&x1<texture.width&&z1<texture.height,id+' outside atlas')
     for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){
       const [u,v]=sample(cx+a*span/8,cz+b*length/8)
       check(Math.abs(u-xc-a*pw/8)<.001&&Math.abs(v-zc-b*ph/8)<.001,id+' UV discontinuity')
     }
     // Compare on the raw far texel grid. This accounts for fractional
     // 1.4/1.6 texel bleed insets without any upsampling or resampling.
     const region=[Math.floor(x0),Math.floor(z0),Math.ceil(x1)-Math.floor(x0),Math.ceil(z1)-Math.floor(z0)]
     backdrop.clearRect(0,0,texture.width,texture.height)
     masterPath(backdrop,right*sx*pw/span,-f*sy*ph/length,xc,zc)
     const atlas=area(backdrop.getImageData(...region).data,far.getImageData(...region).data)
     const nominal=ref.getImageData(0,0,W,H).data
     const actual=near.getImageData(0,0,W,H).data
     // Only the approach clear field belongs to the master. Outside this
     // rectangle Range has paired aim bars, Copper has edge rails and ticks.
     const full=area(nominal,actual)
     const close=area(nominal,actual,span*m/2+3,length*m/2+3)
     const adjacent=full.deepExtra-close.deepExtra
     check(close.gain<.022&&close.deepExtra===0,id+' excess vector ink '+JSON.stringify(close))
     check(close.loss<.022&&close.deepMiss===0,id+' lost vector strokes '+JSON.stringify(close))
     check(atlas.loss<.033&&atlas.deepMiss===0,id+' lost distant strokes '+JSON.stringify(atlas))
     // Inspect the negative spaces in each reserved rectangle, including
     // the centreline gap and counters, independent of unrelated outside ink.
     let falsePaint=0
     for(let i=0;i<H;i++)for(let j=0;j<W;j++){
       if(Math.abs(j+.5-W/2)>span*m/2||Math.abs(i+.5-H/2)>length*m/2)continue
       const k=(i*W+j)*4+3
       if(nominal[k]===0&&actual[k]>200)falsePaint++
     }
     check(falsePaint===0,id+' extra vector ink '+falsePaint)
     check(atlas.deepExtra===0,id+' extra distant stroke '+atlas.deepExtra)
     // Search the authored shape list as well as final compositing. A
     // centreline hidden today by opaque paint must not cross the die.
     const bars=ink.shapes.filter(s=>{
       if(s.outline||s.rgb<0||s.alpha<.99||!('hx'in s))return false
       if(Math.abs(s.ax*s.az)>.00001||s.lean)return false
       const xx=Math.abs(s.ax)>.5?s.hx:s.hy,zz=Math.abs(s.ax)>.5?s.hy:s.hx
       return Math.abs(s.x-cx)<span/2+xx-.001&&Math.abs(s.z-cz)<length/2+zz-.001
     })
     check(!bars.length,id+' intruding bars '+JSON.stringify(bars.slice(0,3)))
     farView.translate(W/2,H/2)
     farView.scale(right*m*span/pw,-f*m*length/ph)
     farView.drawImage(texture,-xc,-zc)
     const bottom=index*(H+36)+32
     sheet.fillStyle='#ccd9dd'
     sheet.fillText(site+'   '+id+'    approach '+(f>0?'+':'-')+'Z     '+span.toFixed(1)+' × '+length.toFixed(1)+' m    '+pw.toFixed(1)+' × '+ph.toFixed(1)+' atlas px',10,bottom+16)
     for(const [i,c] of [ref,near,farView].entries()){
       const left=i*(W+10)+10
       sheet.fillStyle='#28313b'
       sheet.fillRect(left,bottom+23,W,H)
       sheet.drawImage(c.canvas,left,bottom+23)
     }
     log.push({id,forward:f,span:digits(span),length:digits(length),before:digits(oldH),pixels:[digits(pw),digits(ph)],close,adjacent,atlas,falsePaint,bars:bars.length})
     const frame=(key,up,back,fov)=>plan.push({name:site+'-'+key,from:[digits(cx),digits(y+up),digits(cz-f*back)],at:[digits(cx),digits(y),digits(cz)],fov,metric:true,wait:122})
     if(kind==='threshold'){
       frame('threshold-'+word,1.96*height,3.1*height,.48)
       if(index===0)frame('final-'+word,3.75*height,7.1*height,.56)
     }else if(kind==='pad')frame('pad-'+word,width*1.88,width*.75,.7)
     else if(Math.abs(z)<100)frame('hold-'+(x<0?'west':'east'),3.48,14.32,.565)
   }
   return {plan,flags,log,sheet:sheet.canvas.toDataURL('image/jpeg',.97).split(',')[1],
     count:ink.shapes.length,triangles:idx.length/3,contacts:contacts.size}
 },{path,site,theme,codes,run,w,h,typeH,pad})
 console.log(site,'paint shapes',result.count,'triangles',result.triangles,'sampled faces',result.contacts)
 for(const row of result.log)console.log(JSON.stringify(row))
 for(const flag of result.flags)console.error(flag)
 for(const pose of result.plan)for(const v of [pose.from,pose.at])v[1]=+(v[1]+datum).toFixed(5)
 writeFileSync('thresholds.json',JSON.stringify(result.plan,null,2)+'\n')
 writeFileSync('thresholds.jpg',Buffer.from(result.sheet,'base64'))
 console.log(result.plan.length,'cameras',result.log.length,'paints',result.flags.length,'flags')
 if(result.flags.length)process.exitCode=1
}finally{
 await browser.close()
 await server.close()
}
