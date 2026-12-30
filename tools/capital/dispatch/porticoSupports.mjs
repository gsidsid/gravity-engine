// Hosted with the current full passage and original support contracts.
// THEMES=badlands PLATES=1 node tools/capital/dispatch/porticoSupports.mjs
import {createRequire} from 'node:module'
import {root} from '../terrace/load.mjs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {address}=await library('../urban/fronts/site.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {arcade}=await library('fitout/supports.ts')
// Exact kerbcompress30 support hook retained as a dimensional control.
// pierSeats preceded the two risers and the bearing protectors. Keep an
// independent cost ceiling for those assemblies and permit zero change
// from the signed support drawing at each corner, row and level.
const {arcadeFoot}=await library('fitout/ballastPads.ts')
const {bench}=await library('fitout/supportsKit.ts')
const {suspension}=await library('fitout/supportsRange.ts')
const {exchanger}=await library('fitout/supportsFrost.ts')
const {girder}=await library('fitout/supportsCopper.ts')
const bound={alpine:[292,1689,2972],badlands:[304,1494,2694],ice:[275,1290,1290]}
function previous(b,s,corner){
  const x=(corner?b.edge-.706:b.side+.821)*s
  const z=b.front+b.plan.porch*(corner?.693:.634)
  const theme=b.ice?'ice':b.dry?'badlands':'alpine'
  const key=b.plan.street[s<0?0:1][0]+(corner?' corner':' aisle')
  const p=bench(b.t,theme,key,x,z,b.fine)
  const flip=(b.id+(corner?1:0))%2===0
  const hand=s*(corner?-1:1)
  const frame={...p,b,hand,h:b.ceiling,corner,flip}
  if(b.ice)exchanger(frame)
  else if(b.dry)girder(frame)
  else suspension(frame)
  if(!b.ice)arcadeFoot(frame)
}


const {passage}=await library('../urban/fronts/passage.ts')
const {sub,dot,cross,unit,Y}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const levels=process.env.DETAIL??'012'
const flags=new Set(),cost=new Map()

const xyz=p=>p.map(v=>+v.toFixed(4)).join(',')
const ref=p=>p.method+'('+xyz(p.low.map((v,i)=>(v+p.high[i])*.5))+')'
const at=(a,i)=>a.slice(3*i,3*i+3)
let count=0,through=0,faces=0
function clips(path,box){
  for(const [i,[min,max]] of box.entries())for(const sign of [1,-1]){
    const out=[],edge=sign===1?min:max
    for(let r=0;r<path.length;r++){
      const p=path[r],q=path[(r+1)%path.length],x=sign*(p[i]-edge),y=sign*(q[i]-edge)
      if(x>=0)out.push(p)
      if((x>=0)!==(y>=0))out.push(p.map((v,k)=>v+(q[k]-v)*x/(x-y)))
    }
    if(!out.length)return false
    path=out
  }
  return !!path.length
}
// Contact and coplanarity are evaluated on the built piece, separate
// from the surrounding shop signs and trademark decals. Exercise both
// hands, intermediate variants and all individual corner treatments.
function probe(id,kind,w,parts,bounds,seat,walk,budget){
  count++
  const g=w.g,{pos,norm,idx}=g
  const {finish,uv}=g.content()
  const add=msg=>flags.add(id+' '+msg)
  if(!pos.length||![pos,norm,finish,uv].every(l=>l.every(Number.isFinite)))add('buffer')
  const low=[1e6,1e6,1e6],top=low.map(x=>-x)
  for(let i=0;i<pos.length;i++){
    const k=i%3
    low[k]=Math.min(low[k],pos[i]);top[k]=Math.max(top[k],pos[i])
  }
  if(bounds.some(([a,b],i)=>low[i]<a-.0001||top[i]>b+.0001))add('bounds '+xyz(low)+' / '+xyz(top))
  if(seat!==null&&(low[1]>.0001||top[1]<seat-.0001))add('unseated '+low[1]+' / '+top[1])
  let k=0
  for(let j=0;j<idx.length;j+=3){
    const ids=idx.slice(j,j+3),[a,b,c]=ids.map(i=>at(pos,i))
    if(parts){
      while(k+1<parts.length&&parts[k].end<=ids[0])k++
      const n=cross(sub(b,a),sub(c,a)),ar=Math.hypot(...n)
      if(!(ar>1e-10)||ids.some(i=>dot(n,at(norm,i))>-.62*ar))add('winding '+ref(parts[k]))
    }
    if(walk&&Math.min(a[1],b[1],c[1])<=walk[1][1]&&clips([a,b,c],walk))add('walk '+xyz(a))
  }
  if(walk)through++
  if(parts){
    for(const hit of skins(g,parts))add('overlap '+hit)
    for(const group of islands(g,parts))add('loose '+group.length+' '+group.slice(0,4).map(ref).join(' '))
  }
  const n=idx.length/3
  faces+=n
  if(n>budget)add('budget '+n+' > '+budget)
  const c=cost.get(kind)??{draws:0,lo:Infinity,hi:0,total:0,peakVertices:0}
  c.draws++;c.lo=Math.min(c.lo,n);c.hi=Math.max(c.hi,n);c.total+=n
  c.peakVertices=Math.max(c.peakVertices,pos.length/3)
  cost.set(kind,c)
}

// Each side aperture is an indexed quad. Sample its centre and edges
// against all installed hardware. Resolve the same radiant area and
// colour attenuation as urban/illuminance before the spatial bins merge.
function aperture(id,g,summary) {
  const {pos,idx,norm,tint,finish,flats}=g
  let lenses=0
  for(const [i,length] of flats){
    if(length!==4||finish[2*i+1]!==70||Math.abs(norm[3*i])<.3||norm[i*3+1]>=-.15)continue
    lenses++
    const normal=at(norm,i),p=at(pos,i),d=sub(at(pos,i+1),p),h=sub(at(pos,i+3),p)
    const area=Math.hypot(...cross(d,h)),rgb=tint.slice(i*4,i*4+3)
    const flux=area*(normal[1]<-.52?16200:2150)*Math.max(...rgb)**2
    const cd=14600*(1-Math.exp(-flux/14600))
    summary.lo=Math.min(summary.lo,cd)
    summary.hi=Math.max(summary.hi,cd)
    if(!(cd>34&&cd<340))flags.add(id+' task light '+cd.toFixed(1)+' cd')
    const wind=[]
    for(let j=0;j<idx.length;j+=3){
      if(idx[j]>=i&&idx[j]<i+4)continue
      const a=at(pos,idx[j]),b=at(pos,idx[j+1]),c=at(pos,idx[j+2])
      if(Math.min(a[1],b[1],c[1])>p[1]+h[1]+.001||Math.max(a[1],b[1],c[1])<p[1]-.421)continue
      const e=sub(b,a),f=sub(c,a),g=cross(normal,f),det=dot(e,g)
      if(Math.abs(det)>1e-10)wind.push({a,e,f,g,det})
    }
    let covered=0
    for(const u of [.12,.3,.5,.7,.88])for(const v of [.18,.5,.82]){
      const x=p.map((a,k)=>a+d[k]*u+h[k]*v)
      let blocked=false
      for(const {a,e,f,g,det} of wind){
        const l=sub(x,a),s=dot(l,g)/det
        if(s<0||s>1)continue
        const q=cross(l,e),t=dot(normal,q)/det
        if(t<0||s+t>1)continue
        const dist=dot(f,q)/det
        if(dist>1e-6&&dist<.42){blocked=true;break}
      }
      if(blocked){
        covered++
        if(u===.5&&v===.5)flags.add(id+' optic centre covered '+xyz(x))
      }
    }
    if(covered>3)flags.add(id+' optic covered '+covered+'/15')
    summary.rays+=15
    summary.covered+=covered
  }
  return lenses
}

const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=714,height=510
async function plate({g,eye,target,fov,start,end,key}){
  const ss=2,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
  const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
  const z=new Float32Array(w*h),rgb=new Float32Array(w*h*3)
  const visible=new Uint8Array(w*h)
  const vertices=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(at(g.pos,i),eye)
    vertices.push([-dot(r,p),-dot(up,p),dot(p,f)])
  }
  const sun=unit([-.498,.783,.532])
  for(let i=0;i<g.idx.length;i+=3){
    const j=g.idx[i],m=g.idx[i+1],n=g.idx[i+2]
    const fitted=j>=start&&j<end
    const triangle=[vertices[j],vertices[m],vertices[n]],near=.12
    if(triangle.every(q=>q[2]<near))continue
    const polygon=[]
    for(let u=0;u<3;u++){
      const a=triangle[u],b=triangle[(u+1)%3]
      if(a[2]>=near)polygon.push(a)
      if((a[2]>=near)!==(b[2]>=near)){
        const t=(near-a[2])/(b[2]-a[2])
        polygon.push(a.map((x,k)=>x+t*(b[k]-x)))
      }
    }
    // Long lintels can extend past the eye. Clip them at the camera
    // instead of dropping a complete building-wide triangle.
    const corners=polygon.map(([x,y,d])=>[w*.5+k*x/d,h*.5+k*y/d,1/d])
    for(let ix=2;ix<corners.length;ix++){
    const a=corners[0],b=corners[ix-1],c=corners[ix]
    const p=sub(b,a),q=sub(c,a),d=p[0]*q[1]-p[1]*q[0]
    if(d<.000001)continue
    const l=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),u=Math.min(w,Math.ceil(Math.max(a[0],b[0],c[0])))
    const t=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),v=Math.min(h,Math.ceil(Math.max(a[1],b[1],c[1])))
    if(l>=u||t>=v)continue
    const colour=[j,m,n].map(x=>{
      const normal=at(g.norm,x)
      const level=g.finish[2*x+1]===70?1.31:.693+.51*Math.max(0,dot(normal,sun))-.158*dot(normal,f)
      return g.tint.slice(x*4,x*4+3).map(y=>255*level*y)
    })
    for(let y=t;y<v;y++)for(let x=l;x<u;x++){
      const rx=x+.5-a[0],ry=y+.5-a[1],i=(rx*q[1]-ry*q[0])/d,j=(p[0]*ry-p[1]*rx)/d
      if(i<0||j<0||i+j>1)continue
      const depth=a[2]+p[2]*i+q[2]*j,index=y*w+x
      if(z[index]>=depth)continue
      z[index]=depth
      visible[index]=fitted?1:0
      for(let k=0;k<3;k++)rgb[3*index+k]=colour[0][k]*(1-i-j)+colour[1][k]*i+colour[2][k]*j
    }
    }
  }
  const pixels=Buffer.alloc(w*h*3,214)
  for(let i=0;i<w*h;i++)if(z[i]){
    let ao=0
    for(const off of [-1,1,-w,w,w+1,w-1,-w+1,-w-1]){
      if(z[i+off]>z[i]+.012*z[i]**2)ao+=.035
      if(z[i+off*8]>z[i]+.079*z[i]**2)ao+=.025
      if(z[i+off*26]>z[i]+.227*z[i]**2)ao+=.022
    }
    for(let k=0;k<3;k++)pixels[i*3+k]=Math.max(0,Math.min(255,Math.round((1-ao)*rgb[3*i+k])))
  }
  const area=visible.reduce((a,b)=>a+b,0)/(ss*ss)
  console.log(key,'unoccluded porch pixels',area)
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()
}


for(const theme of themes){
  const sheet=[]
  let lights=0
  const light={lo:Infinity,hi:0,rays:0,covered:0}
  for(const level of levels)for(let i=0;i<12;i++){
    const d=+level,id=theme+'/'+(90+i)+'/'+level,key=theme+'/'+level
    const w=new Works(),b=address(buildingWorks(w,theme),theme,i,d)
    passage(b)
    const {u,v,base,ceiling}=b
    probe(id,key+' passage',w,null,[[-u,u],[0,base+.08],[-v,v]],null,[[-3.2,3.2],[.04,2.48],[-v,v]],Infinity)
    if(!d)continue
    for(const s of [-1,1])for(const end of [true,false]){
      const t=new Works(),done=capture(t),q=address(buildingWorks(t,theme),theme,i,d)
      arcade(q,s,end)
      const kind=end?' corner':' aisle',axis=s<0?[-u,-3.2]:[3.2,u]
      const parts=done()
      const control=new Works()
      previous(address(buildingWorks(control,theme),theme,i,d),s,end)
      const limit=bound[theme][d===1?0:end?1:2]
      for(const field of ['pos','norm','idx','finish','uv','tint']){
        const p=t.g[field],q=control.g[field]
        if(p.length!==q.length||!p.every((v,j)=>v===q[j]))
          flags.add(id+kind+s+' changed '+field)
      }
      probe(id+kind+s,key+kind,t,parts,[axis,[0,ceiling+.081],[b.front,v]],ceiling,null,
        Math.min(control.g.idx.length/3,limit))
      const lenses=aperture(id+kind+s,t.g,light)
      lights+=lenses
      if(lenses!==1)flags.add(id+kind+s+' expected one directional lens, got '+lenses)
    }
    if(!sharp||i!==4||d!==2)continue
    for(const [j,[eye,target,fov]] of [
      [[-15.10608,1.65,25.715],[5.35698,4.17,25.40083],1.018],
      [[-7.972,1.65,20.97],[-5.081,1.86,19.943],1.124],
      [[2.361,1.65,21.16],[5.081,1.82,19.943],1.065],
      [[-28.27,1.65,22.82],[-31.584,1.96,20.274],1.117],
    ].entries()){
      const input=await plate({g:w.g,eye,target,fov,start:0,end:w.g.pos.length/3,key:id+' / '+j})
      sheet.push({input,left:(j%2)*width,top:Math.floor(j/2)*height})
    }
  }
  if(sheet.length)await sharp({create:{width:width*2,height:height*2,channels:3,background:'#1a1a1a'}})
    .composite(sheet).jpeg({quality:94}).toFile('porticoSupports-'+theme+'.jpg')
  console.log(theme,'directional emitters',lights,light)
}
for(const [name,c] of cost)console.log(name,{...c,mean:Math.round(c.total/c.draws)})
for(const f of [...flags].slice(0,+(process.env.LIMIT??110)))console.log(f)
console.log({count,through,faces,flags:flags.size})
if(process.env.STRICT!=='0'&&flags.size)process.exitCode=1
