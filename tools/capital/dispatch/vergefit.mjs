import {Works,root,library} from '../terrace/load.mjs'
import {capture,examine,metadata} from '../terrace/check.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {skins} from '../terrace/skins.mjs'
import {createRequire} from 'node:module'
const sharp=createRequire(new URL('station.ts',root))('sharp')
const {vergeRegister,vergeDuty}=await library('streetside/verge.ts')
const {cross,dot,sub}=await library('../vessel/geometry.ts')
const at=(a,i)=>a.slice(i*3,i*3+3)
const ref=p=>p.method+'('+p.low.map((x,i)=>+((x+p.high[i])/2).toFixed(5))+')'
const flags=new Set(),seen=new Set(),shapes=new Set(),themes=new Map()
let n=0
for(const q of vergeRegister){
 const [theme]=q.themes
 if(process.env.THEMES&&theme!==process.env.THEMES)continue
 const kind=vergeDuty.get(q.id)
 const fail=(why)=>{if(!flags.has(why)&&flags.size<66)console.log('FAIL',q.id,why);flags.add(why)}
 for(const entry of metadata(q))fail(entry)
 if(!kind||seen.has(q.id))fail('invalid identity')
 seen.add(q.id)
 if(theme==='ice'&&kind!=='basin')fail('unheated')
 if(!themes.has(theme))themes.set(theme,[])
 for(const fine of [false,true]){
   const a=examine(q,theme,fine)
   n++
   for(const note of a.issues)fail(note)
   if(a.high[1]>q.height||a.low[1]<-1e-7)fail('vertical '+a.high)
   const id=q.id.split('-').slice(2).join('-')
   if(shapes.has(a.shape))fail('same mesh')
   shapes.add(a.shape)
   const w=new Works(),captureParts=capture(w)
   q.draw(w,theme,fine)
   const pieces=captureParts(),g=w.g
   if(theme==='ice'&&!w.heated?.some(r=>r[0]===0&&r[1]===g.pos.length/3))fail('heater')
   if(kind==='notice'){
     const power=g.finish.filter((v,i)=>i%2===1&&v===70).length
     if((power>0)!==id.endsWith('-1'))fail('lamp power '+power+' '+id)
   }
   const links=islands(g,pieces),common=skins(g,pieces)
   for(const p of links)fail('loose '+p.length+' '+p.slice(0,3).map(ref).join(' '))
   for(const hit of common)fail('overlap '+hit)
   console.log(id,fine,a.triangles,'triangles',a.colors,'inks',a.materials,'stocks',links.length,common.length)
   if(fine)themes.get(theme).push({q,g,id})
 }
}
console.log({n,issues:flags.size})
if(!n||flags.size)process.exitCode=1
if(process.env.SHEET)for(const [theme,examples] of themes){
 const tiles=[],size=484,ss=2,w=size*ss
 for(let i=0;i<examples.length;i++){
  const {q,g,id}=examples[i]
  const scale=Math.max(q.width,q.height,q.depth)*1.136
  for(let j=0;j<2;j++){
   const face=vergeDuty.get(q.id)==='notice'
   const {rgb,z}=face?image(g,j?.664:0,j?.24:.03,w,scale,1.31):image(g,j?.421:-.552,j?1.341:.41,w,scale,q.height*.39),data=Buffer.alloc(w*w*3,195)
   for(let k=0;k<z.length;k++)if(Number.isFinite(z[k])){
     let ao=0
     for(const o of [1,-1,w,-w,w+1,w-1,-w+1,-w-1]){
       if(z[k+o]>z[k]+.0018)ao+=.034
       if(z[k+o*8]>z[k]+.018)ao+=.041
       if(z[k+o*18]>z[k]+.082)ao+=.021
     }
     for(let c=0;c<3;c++)data[3*k+c]=Math.max(0,Math.min(255,Math.round(rgb[3*k+c]*(1-ao))))
   }
   const top=Math.floor(i/3)*size*2+j*size,left=i%3*size
   tiles.push({left,top,input:await sharp(data,{raw:{width:w,height:w,channels:3}}).resize(size).png().toBuffer()})
  }
 }
 await sharp({create:{width:size*3,height:Math.ceil(examples.length/3)*size*2,channels:3,background:'#dfdfdf'}}).composite(tiles).jpeg({quality:94}).toFile('verge-'+theme+'.jpg')
}
function image(g,az,tilt,w,span,centre){
  const c=Math.cos(az),s=Math.sin(az),u=Math.sin(tilt),v=Math.cos(tilt)
  const z=new Float32Array(w*w).fill(-Infinity)
  const rgb=new Float32Array(w*w*3)
  const vertex=[]
  for(let id=0;id<g.pos.length/3;id++){
    const [x,y,h]=at(g.pos,id),r=x*s+h*c,b=y-centre
    vertex.push([w*(.5+(c*x-s*h)/span),w*(.5-(b*v-r*u)/span),r*v+b*u])
  }
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),[a,b,e]=ids.map(k=>vertex[k])
    const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],e[0]))),x1=Math.min(w,Math.ceil(Math.max(a[0],b[0],e[0])))
    const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],e[1]))),y1=Math.min(w,Math.ceil(Math.max(a[1],b[1],e[1])))
    const p=sub(b,a),q=sub(e,a),d=p[0]*q[1]-p[1]*q[0]
    if(d<.000001)continue
    const color=ids.map(j=>{
      const [x,y,h]=at(g.norm,j),cast=(x*s+h*c),left=x*c-h*s
      const l=g.finish[2*j+1]===70?1.3:.59+.53*Math.max(0,.79*y+.42*cast-.44*left)+.23*Math.max(0,cast)
      return g.tint.slice(4*j,4*j+3).map(v=>v*l*255)
    })
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const rx=x+.5-a[0],ry=y+.5-a[1]
      const m=(rx*q[1]-ry*q[0])/d,n=(p[0]*ry-p[1]*rx)/d
      if(m<0||n<0||m+n>1)continue
      const depth=a[2]+m*p[2]+n*q[2],k=y*w+x
      if(depth<=z[k])continue
      z[k]=depth
      for(let j=0;j<3;j++)rgb[3*k+j]=color[0][j]*(1-m-n)+color[1][j]*m+color[2][j]*n
    }
  }
  return {w,z,rgb}
}
