// Run after aircounter.mjs. Both views are exact stock tile and
// front-facing geometry projections, without scene lighting or post-effects.
import {readFileSync,writeFileSync} from 'node:fs'
import {createServer} from '../../../apps/web/node_modules/vite/dist/node/index.js'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {root} from '../terrace/load.mjs'
const theme=process.env.THEMES||'alpine'
const read=path=>readFileSync(new URL(path,root),'utf8')
function slice(path,start,stop){
 const src=read(path),i=src.indexOf(start),j=src.indexOf(stop,i)
 if(i<0||j<=i)throw Error('source changed '+path)
 return src.slice(i,j)
}
const host=theme==='ice'?slice('port/arcticIce.ts','  artwork(slot, ctx) {','\n}\n\nconst signal')
    :theme==='badlands'?'  artwork: marks,':''
const section=[
 "import {tile,Works,tau} from './kit'",
 "import {Marking} from '../light/marks'",
 "import {transfer} from '../citykit/letterpress/transfer'",
 "import {random} from '../land/field'",
 theme==='badlands'?slice('copper/paving.ts','function marks(','export const copperFinish:'):'',
 "const siteData="+(theme==='ice'?"{name:'FROST',code:'72',":theme==='badlands'?"{name:'COPPER',code:'17',":"{name:'RANGE',code:'04',")+host+'}',
 slice('port/sheets.ts','function* sheets(','  const map = RawTexture.CreateRGBATexture('),
 'bare.setTransform(1,0,0,1,0,0);bare.drawImage(marking.far.canvas,0,0,n,n*2);return bare.canvas}',
 'export function stock(){',
 'const source=sheets(null,siteData);let p=source.next();while(!p.done)p=source.next()',
 "const control=id=>{const g=new Works();g.face(id,-1,11,0,39,7,-1);return {uv:g.g.content().uv,count:g.faces.length,triangles:g.g.idx.length/3}}",
 "return {atlas:p.value,terminal:control(tile.terminal),company:control(tile.company),sector:control(tile.sector)}}"
].join('\n')
const server=await createServer({root:process.cwd()+'/apps/web',configFile:false,appType:'custom',logLevel:'error',
 server:{host:'127.0.0.1',port:0,hmr:false},optimizeDeps:{noDiscovery:true,include:[]},
 plugins:[{name:'print-tile',enforce:'pre',transform(s,id){if(id.endsWith('/sandbox/port/sheets.ts'))return section}}]})
await server.listen()
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,370))})
 await page.route('**/chart',r=>r.fulfill({contentType:'text/html',body:'<title>Installed type</title>'}))
 await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/chart')
 const models=JSON.parse(readFileSync('airmodels.json','utf8'))
 const {info,image}=await page.evaluate(async({models,theme})=>{
   const {stock}=await import('/src/sandbox/port/sheets.ts')
   const {atlas,terminal,company,sector}=stock()
   const [x,y,x1,,,y1]=terminal.uv
   const right=(x1-x)*atlas.width,down=(y1-y)*atlas.height
   for(const {uv,count,triangles} of [terminal,company,sector]){
     const [u,v,u1,,,v1]=uv
     if(count||triangles!==2||Math.abs((u1-u)*atlas.width-245.76)>.01||Math.abs((v1-v)*atlas.height-243.2)>.01)
       throw Error('Unexpected atlas sheet or elevation mapping '+JSON.stringify(uv))
   }
   const sheet=document.createElement('canvas')
   sheet.width=1280;sheet.height=208+models.length*212
   const c=sheet.getContext('2d')
   c.fillStyle='#0b1016';c.fillRect(0,0,sheet.width,sheet.height)
   c.drawImage(atlas,x*atlas.width,y*atlas.height,right,down,17,12,156,156)
   c.fillStyle='#e3e5e6';c.font='bold 22px sans-serif'
   c.fillText('Airport lettering   /   '+theme.toUpperCase(),197,58)
   c.font='16px sans-serif'
   c.fillText('Terminal artwork in atlas cell 26. The model crops this square to 245.76 × 243.2 texels.',197,91)
   c.fillText('Original UV mapping',16,202)
   c.fillText('New letter faces at installed dimensions',655,202)
   const info={theme,sheet:[atlas.width,atlas.height],visibleTexels:[right,down],origins:[x,y],stockQuadTriangles:terminal.triangles,stockWindowSurveyEntries:terminal.count}
   for(const [i,{job,w,h,priorW=w,priorH=h,faces}] of models.entries()){
     const top=217+212*i,scale=Math.min(593/Math.max(w,priorW),165/Math.max(h,priorH))
     c.fillStyle='#d6b882'
     c.fillText(job.toUpperCase()+'    '+w.toFixed(2)+' × '+h.toFixed(2)+' m',16,top+18)
     const [u,v]=(['sunforge','mill','derrick','induction','booster'].includes(job)?company:
         ['cargo','tower','manifest'].includes(job)?sector:terminal).uv
     c.drawImage(atlas,u*atlas.width,v*atlas.height,right,down,313-priorW*scale*.5,top+113-priorH*scale*.5,priorW*scale,priorH*scale)
     c.save()
     c.translate(945,top+113)
     c.scale(scale,-scale)
     // Match depth order. Join adjacent triangles into paths of the
     // same ink to keep the contact sheet free of diagonal cracks.
     let old
     for(const [color,...vertices] of faces){
       if(old!==color){
         if(old)c.fill()
         c.beginPath();c.fillStyle=color;old=color
       }
       c.moveTo(vertices[0][0],vertices[0][1]);c.lineTo(vertices[1][0],vertices[1][1])
       c.lineTo(vertices[2][0],vertices[2][1]);c.closePath()
     }
     c.fill();c.restore()
   }
   return {info,image:sheet.toDataURL('image/jpeg',.963).split(',')[1]}
 },{models,theme})
 writeFileSync('aircounter.jpg',Buffer.from(image,'base64'))
 console.log('airport atlas',JSON.stringify(info),'installed examples',models.length)
}finally{
 await browser.close();await server.close()
}
