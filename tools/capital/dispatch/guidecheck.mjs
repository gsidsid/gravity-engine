// THEMES=alpine|ice|badlands node tools/capital/dispatch/guidecheck.mjs seatplan/live.json
// Probe the generated paints in the production ground-ink shader, including
// packed cell limits and atlas registrations on the installation triangles.
// Both panels use the same real substrate texture and weather shader.
 // Left switches off the signed paint mask, right is the production result.
import {readFileSync,writeFileSync} from 'node:fs'
import {createServer} from '../../../apps/web/node_modules/vite/dist/node/index.js'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
const theme=process.env.THEMES || 'alpine'
const [site,path,start,stop,gen,bed,codes,run,w,h,typeH,pad]={
  alpine:['range','port/paving','const ivory =','function concrete(','paint','', ['18','36'],693,22,25,25,['04',0,.032,15.427,10.688]],
  ice:['frost','port/arcticIce','const signal =','export function* iceSheet(','markings',"pressing('ice',.012)",['18','36'],1391,28.5,36.11,36.11,['72',-.95,6.82,20.83,14.321]],
  badlands:['copper','copper/paving','const halfX =','export const copperSheet:','pavement',"pressing('badlands',apronLevel)",['17','35'],1214,49*1.214,64,49*.8,['17',0,0,28.7,18.8]],
}[theme]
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
   const chart=survey()
   let cell=chart.next()
   while(!cell.done)cell=chart.next()
   const {marking:{ink,far},list}=cell.value
   const {p,idx,uv}=geometry(list)
   const W=384,H=270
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
   for(const side of [-1,1])for(const lock of [-851,-28,796])
     rows.push({x:136*side,z:lock-23,kind:'lock',word:'HOLD',forward:1,width:8.21,height:4.36})
   const sheet=make(2*(W+10)+10,(H+36)*rows.length+32).getContext('2d')
   sheet.fillStyle='#0a1016'
   sheet.fillRect(0,0,sheet.canvas.width,sheet.canvas.height)
   sheet.fillStyle='#e1c488'
   sheet.font='bold 14px sans-serif'
   ;['Shadow control','Recessed stop lighting'].forEach((s,i)=>sheet.fillText(s,i*(W+10)+10,22))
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
   const {apron}=await import('/src/sandbox/light/apron.ts')
   const {InkPaint}=await import('/src/sandbox/light/marks.ts')
   const paint=InkPaint.prototype.getCustomCode.call({sheet:undefined,runway:true},'fragment')
   const {holdLights}=await import('/src/sandbox/citykit/letterpress/holdLights.ts')
   const fragment=[
     '#define INK_AIRFIELD\n#define PORT_FINISH 1\n#define LUMEN\n#define CITY_COVER',
     'uniform highp sampler2D inkMap,inkFar,pavement;',
     'uniform vec4 inkGrid,inkPlace,plane,chartUV;',
     'uniform float inkGround,restore,range;',
     'uniform vec2 dims;',
     inkGLSL,apron,
     'out vec4 frag; void main(){',
     'vec2 d=plane.zw/dims;',
     'vec2 inkAt=plane.xy+(vec2(gl_FragCoord.x,dims.y-gl_FragCoord.y)-.5*dims)*d;',
     'vec2 vDiffuseUV=chartUV.xy+chartUV.zw*(inkAt-plane.xy);',
     'vec4 baseColor=texture(pavement,vDiffuseUV);',
     paint.CUSTOM_FRAGMENT_UPDATE_DIFFUSE,
     'float stamp=apronCoat;vec3 siteP=vec3(inkAt.x,.012,inkAt.y);vec3 lumenLamps=vec3(0.); vec4 color=baseColor;',
     holdLights,
     'vec2 at=inkAt, edge=abs(at);float busy=mix(.35,1.,smoothstep(40.,56.,edge.x));',
     'float px=max(1e-4,.5*(length(dFdx(at))+length(dFdy(at))));',
     'Worn aged=Worn(pow(max(vec3(0.),baseColor.rgb),vec3(2.2)),.76,1.,vec2(0.));',
     'apronWeather(aged,at,busy,.5,px);',
     'if(range>.5&&edge.x<39.&&edge.y>60.)apronRubber(aged,at,px);',
     'apronAge(aged,at,busy,px);',
     'if(range>.5&&edge.x<60.&&edge.y<60.)apronScorch(aged,at,px);',
     'vec3 phase=pow(max(vec3(0.),color.rgb),vec3(2.2));',
     'vec3 base=mix(pow(max(vec3(0.),baseColor.rgb),vec3(2.2)),phase,restore);',
     'vec3 reflectance=base*aged.albedo/max(vec3(.0001),pow(max(vec3(0.),baseColor.rgb),vec3(2.2)));',
     'vec3 trial=reflectance*(vec3(.029)+restore*lumenLamps);',
     'frag=vec4(pow(max(trial,vec3(0.)),vec3(1./2.2)),stamp);}'
   ].join('\n')
   const fallback=gl.createShader(gl.FRAGMENT_SHADER)
   gl.shaderSource(fallback,'#version 300 es\nprecision highp float;out vec4 frag;void main(){vec4 color=vec4(1.),baseColor=color; vec3 siteP=vec3(gl_FragCoord.x,0.,gl_FragCoord.y);\n'+holdLights+'\nfrag=color;}')
   gl.compileShader(fallback)
   check(gl.getShaderParameter(fallback,gl.COMPILE_STATUS),gl.getShaderInfoLog(fallback))
   compile(gl.FRAGMENT_SHADER,fragment)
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
   function atlas(n,name,c){
     gl.activeTexture(gl.TEXTURE0+n)
     gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
     const {width,height}=c.canvas
     const payload=c.getImageData(0,0,width,height).data
     if(n===1)for(let i=0;i<payload.length;i+=4)for(let k=0;k<3;k++)payload[i+k]=payload[i+k]*payload[i+3]/255
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(payload.buffer))
     gl.generateMipmap(gl.TEXTURE_2D)
     gl.uniform1i(at(name),n)
   }
   atlas(1,'inkFar',far)
   atlas(2,'pavement',cell.value.marking.bareGround)
   gl.uniform1f(at('inkGround'),theme==='ice'?.29:theme==='badlands'?.3:.33)
   gl.uniform1f(at('range'),theme==='alpine'?1:0)
   let changed=0,substrate=0
   for(const [index,row] of rows.entries()){
     const {kind,word,x,z,forward:f,width,height}=row
     const mx=kind==='lock'?16:kind==='pad'?width*2.6:theme==='badlands'?106:78
     const mz=kind==='lock'?14:kind==='pad'?height*2.9:theme==='badlands'?92:theme==='ice'?76:54
     const [u,v,y]=sample(x,z),[w,d]=sample(x+mx*.5,z+mz*.5)
     gl.uniform4f(at('plane'),x,z,-f*mx,-f*mz)
     gl.uniform4f(at('chartUV'),u/texture.width,v/texture.height,
       (w-u)*2/mx/texture.width,(d-v)*2/mz/texture.height)
     const upper=32+index*(H+36)
     sheet.fillText(site+'    '+kind+' '+word+'   '+Math.round(x)+', '+Math.round(z)+'  m',10,upper+15)
     const [bare,protectedInk]=[0,1].map(restore=>{
       gl.uniform1f(at('restore'),restore)
       gl.drawArrays(gl.TRIANGLES,0,3)
       const pix=new Uint8Array(W*H*4)
       gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pix)
       check(gl.getError()===gl.NO_ERROR,'gl failure')
       const frame=sheet.createImageData(W,H)
       for(let j=0;j<H;j++)for(let i=0;i<W;i++){
         const a=((H-1-j)*W+i)*4,b=(j*W+i)*4
         frame.data[b]=pix[a];frame.data[b+1]=pix[a+1];frame.data[b+2]=pix[a+2];frame.data[b+3]=255
       }
       sheet.putImageData(frame,10+restore*(W+10),upper+22)
       return pix
     })
     let clear=0,raised=0,old=0,fresh=0,drift=0,flat=0,luminance=0,prior=0,print=0,bareLight=0,bareCount=0
     for(let i=0;i<bare.length;i+=4){
       const a=bare[i+3],diff=protectedInk[i+1]-bare[i+1]
       const local=Math.abs((.5-((i/4)%W+.5)/W)*mx),near=Math.abs((.5-(Math.floor(i/4/W)+.5)/H)*mz)
       if(kind==='lock'&&local<4.11&&near<2.18){
         if(a>250){prior+=bare[i+1];luminance+=protectedInk[i+1];print++}
         else if(a===0){bareLight+=protectedInk[i+1];bareCount++}
       }
       if(a===0&&(kind!=='lock'||local>7.92)){
         flat++
         if(Math.abs(diff)>2)drift++
       }
       if(a>250){
         clear++
         if(diff>12)raised++
         if(bare[i+1]<130&&diff>10)old++
         if(protectedInk[i+1]<130&&diff>10)fresh++
       }
     }
     log.push({kind,word,x,z,clear,raised,old,fresh,flat,drift,prior:prior/print,luminance:luminance/print,pavement:bareLight/bareCount})
     if(kind==='lock')check(print>200&&bareCount>200&&luminance/print>bareLight/bareCount*1.5&&luminance>prior*1.85,'contrast '+x+'/'+z)
     else check(!bare.some((v,i)=>v!==protectedInk[i]),'runway control changed')
     check(clear>65,kind+' '+word+' missing coverage')
     check(drift===0,kind+' '+word+' unpainted material changed')

     changed+=raised
     substrate+=flat
     const digits=p=>p.map(x=>+x.toFixed(5))
     const frame=(key,from,q,angle)=>plan.push({name:site+'-'+key,from:digits(from),at:digits(q),fov:angle,metric:true,wait:122})
     if(kind==='threshold')frame('threshold-'+word,[x,y+1.96*height,z-f*3.1*height],[x,y,z],.48)

   }
   check(changed>5,'no significant paint repair')
   check(substrate>0,'no unpainted substrate')
   return {plan,flags,log,changed,substrate,sheet:sheet.canvas.toDataURL('image/jpeg',.95).split(',')[1]}
 },{path,site,theme,codes,run,w,h,typeH,pad})
 for(const row of result.log)console.log(JSON.stringify(row))
 for(const note of result.flags)console.error(note)
 const signed=JSON.parse(readFileSync(process.argv[2]||'seatplan/live.json','utf8'))
 const local=signed.site??signed,gate=local.capital.gate
 const datum=typeof local.base==='number'?local.base:gate[2]-gate[3]
 if(!Number.isFinite(datum)||['alpine','badlands','ice'][gate[6]]!==theme)throw Error('seatplan')
 for(const pose of result.plan)for(const v of [pose.from,pose.at])v[1]=+(v[1]+datum).toFixed(5)
 writeFileSync('guidecheck.json',JSON.stringify(result.plan,null,2)+'\n')
 writeFileSync('guidecheck.jpg',Buffer.from(result.sheet,'base64'))
 console.log(site,'brighter paint samples',result.changed,'unpainted controls',result.substrate,'flags',result.flags.length)
 if(result.flags.length)process.exitCode=1
}finally{
 await browser.close()
 await server.close()
}
