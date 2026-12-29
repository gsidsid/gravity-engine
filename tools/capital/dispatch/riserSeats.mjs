// Hosted with the current full passage and original support contracts.
// THEMES=badlands PLATES=1 node tools/capital/dispatch/pierSeats.mjs
import {createRequire} from 'node:module'
import {root} from '../terrace/load.mjs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
// Prior functions frozen on kerbticketsd29, injected only on this runner.
// Measure the marginal cost and all emitter streams on a matched control.
import {registerHooks} from 'node:module'
const earlierWater="function legacyCollector(a: Bearing, knee: number) {\n  const { corner, hand, fine, flip } = a\n  const { block, cast, boss, slit, fold } = cheek(a,hand)\n  const top = Math.min(knee-.36,3.061)\n  const c = -.059\n  const outer = corner || (flip ? hand>0 : hand<0)\n  const y = outer ? 1.619 : 1.443\n  const shell = a.b.id===4 ? dim : green\n  // The heel of the stock is 402 mm off centre. The die casting\n  // engages it by 14 mm and shelters the folded copper service line.\n  block(iron,.415,(.963+top)*.5,c,.523,top-.963,.054)\n  block(shell,.465,top-.274,c,.586,.582,.123)\n  block(outer?gun:pearl,.468,y-.16,c,.501,outer?.619:.817,.115)\n  block(nickel,.526,y+.171,c,.557,.089,.147)\n  slit(outer?mint:ember,.523,.596,y+.069,c,.406,.062)\n  if(!fine)return\n  // The return downpipe has a tall sight gauge and its own high\n  // cross-feed. Keep the glass and the three head marks on the free\n  // strip of concrete, with a clear view from inside the arcade.\n  const tap=cheek(a,-hand)\n  tap.block(steel,.424,1.957,.116,.26,1.08,.063)\n  tap.block(iron,.459,1.965,.116,.185,.933,.038)\n  tap.block(brass,.48,1.798,.116,.062,.521,.023)\n  tap.block(green,.464,2.515,-.098,.663,.126,.094)\n  for(let j=0;j<3;j++)tap.fold(nickel,.475,.501,2.34-j*.094,.116,j===2?.154:.093,.023)\n  for(const s of hands){\n    const z=c+s*.276\n    block(mica,.431,(1.016+top)*.5,z,.044,top-.939,.083)\n    block(s>0?brass:steel,.541,top-.251,c+s*.229,.041,.394,.053)\n  }\n  // Cast shear lock; shallow stainless bands retain a replaceable\n  // stone panel even after opening the inspection door below.\n  cast(steel,.532,top-.258,c,.367,.438,.057,.051)\n  block(seal,.562,top-.229,c,.282,.321,.029)\n  if(outer){\n    // Removable litter basket, quarter turn isolator and screen.\n    cast(green,.529,y-.194,c,.46,.466,.081,.074)\n    boss(brass,.562,.593,y-.142,c,.144,10)\n    boss(iron,.587,.618,y-.142,c,.103,8)\n    block(nickel,.619,y-.14,c,.146,.036,.026)\n    for(let i=0;i<3;i++)fold(steel,.571,.61,top-.139-i*.094,c,.249,.053)\n    block(mica,.478,1.114,c,.406,.191,.116)\n    block(seal,.539,1.107,c,.267,.071,.046)\n  }else{\n    // An indented catch tray, drain slots and a nozzle which terminates\n    // just above the opening. Stone and steel stand proud of the valve.\n    block(dim,.529,1.257,c,.351,.478,.041)\n    block(gun,.554,1.413,c,.155,.096,.109)\n    a.t.pipe(nickel,a.at(hand*.582,1.379,c),a.at(hand*.582,1.319,c),.027,7)\n    cast(steel,.546,.976,c,.549,.135,.246,.033)\n    block(seal,.591,1.041,c,.414,.019,.114)\n    for(let j=-1;j<=1;j++) block(mica,.594,1.052,c+.101*j,.032,.022,.124)\n    block(brass,.581,top-.232,c,.162,.094,.034)\n    for(const s of hands)boss(nickel,.516,.562,1.213,c+s*.207,.024,6)\n  }\n}\n"
const earlierDust="function legacyAnnunciator(a: Bearing, q:number, cap:number) {\n  const { hand, corner, fine, flip }=a\n  const s=flip?hand:-hand\n  const speaker=!corner && (a.b.id%3===2?hand>0:hand<0)\n  const { block,cast,boss,slit,fold }=cheek(a,s)\n  const z=-.061\n  // Tie the back to both rolled faces. It misses the two risers,\n  // and lands on the cross clamps at 1223 and 2168.\n  const end=Math.min(3.372,cap-.837)\n  for(const k of hands)block(iron,.333,1.735,z+k*.406,.094,1.313,.138)\n  block(gun,.458,1.691,z,.884,1.263,.127)\n  block(speaker?forge:steel,.537,1.62,z,.621,.936,.121)\n  block(iron,.51,2.226,z,.803,.217,.268)\n  slit(speaker?ember:mint,.5935,.6405,2.085,z,.475,.035)\n  // The reverse channel carries a separate desander. Its four\n  // pressed louvers sit inside the flange, below the service bridge.\n  const air=cheek(a,-s)\n  air.block(iron,q+.081,1.692,z,.526,1.367,.052)\n  if(!fine)return\n  for(let j=0;j<4;j++)air.fold(j===3?brass:steel,q+.104,q+.136,2.164-j*.138,z,.421,.085)\n  for(const k of hands){\n    const u=z+k*.345\n    block(k<0?brass:steel,.533,1.624,u,.047,.948,.094)\n    block(k===s?forge:mica,.543,1.215,u,.093,.128,.087)\n  }\n  if(speaker){\n    // Truncated horns under the grille; the call button has a\n    // protective lip and a rebate, with a separate annular contact.\n    cast(iron,.602,1.812,z,.524,.341,.06,.051)\n    for(let j=0;j<4;j++)fold(j===0?steel:mica,.625,.664,1.927-j*.071,z,.411,.048)\n    boss(mica,.587,.631,1.386,z,.168,12)\n    boss(seal,.622,.656,1.386,z,.119,10)\n    boss(brass,.645,.677,1.386,z,.076,8)\n    block(nickel,.59,1.558,z,.371,.029,.064)\n  }else{\n    cast(iron,.591,1.647,z,.541,.758,.118,.071)\n    boss(steel,.634,.673,1.624,z,.213,10)\n    boss(seal,.664,.705,1.624,z,.156,9)\n    boss(mica,.697,.734,1.624,z,.126,8)\n    for(const k of hands)block(forge,.716,1.624,z+k*.164,.117,.081,.091)\n    block(brass,.655,1.919,z,.216,.042,.05)\n  }\n  // One open-ended heat break above the recess. Stand off the web\n  // so the air gap remains legible between the two load paths.\n  const depth=.493-q\n  block(gun,.49-.5*depth,end-.131,.129,.386,.107,depth)\n  block(steel,.486,end-.137,.127,.339,.153,.051)\n}\n"
const probeHook=registerHooks({load(url,c,next){
  const result=next(url,c)
  const wet=url.endsWith('/fitout/pierCollector.ts')
  if(!wet&&!url.endsWith('/fitout/pierAnnunciator.ts'))return result
  let source=Buffer.from(result.source).toString()
  const declaration=wet?'export function collector(':'export function annunciator('
  const start=source.indexOf(declaration)
  if(start<0)throw Error('missing city assembly')
  const tail=source.indexOf('{',start)+1
  const call=wet?'legacyCollector(a,knee)':'legacyAnnunciator(a,q,cap)'
  source=source.slice(0,tail)+'\n  if(globalThis.__previousRiser)return '+call+'\n'+source.slice(tail)
  source+='\n'+(wet?earlierWater:((!source.includes('nickel')?"import {nickel} from './supportsKit'\n":'')+earlierDust))
  return {...result,source}
}})
const control=fn=>{globalThis.__previousRiser=true;try{return fn()}finally{globalThis.__previousRiser=false}}
function optics(g){
  const data=[]
  for(let j=0;j<g.pos.length/3;j++)if(g.finish[j*2+1]===70){
    data.push(...g.pos.slice(3*j,3*j+3),...g.norm.slice(3*j,3*j+3),...g.tint.slice(4*j,4*j+4))
  }
  return data
}

const {address}=await library('../urban/fronts/site.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {arcade}=await library('fitout/supports.ts')

const {passage}=await library('../urban/fronts/passage.ts')
const {sub,dot,cross,unit,Y}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
probeHook.deregister()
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
  const sheet=[],deltas=[0,0,0,0]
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
      const prior=control(()=>{
        const x=new Works(),b=address(buildingWorks(x,theme),theme,i,d)
        arcade(b,s,end)
        return x.g
      })
      const A=optics(prior),B=optics(t.g)
      if(A.length!==B.length||!A.every((v,j)=>Math.abs(B[j]-v)<1e-8))flags.add(id+kind+s+' changed emitters')
      const delta=(t.g.idx.length-prior.idx.length)/3
      const budget=theme==='ice'?0:d===1?48:end?265:1750
      if(theme==='ice'&&delta!==0)flags.add('ice changed')
      const n=(d-1)*2+(end?0:1)
      deltas[n]=Math.max(deltas[n],delta)
      if(i===4)console.log(id,kind,s,'added',delta,'total',t.g.idx.length/3)
      probe(id+kind+s,key+kind,t,parts,[axis,[0,ceiling+.081],[b.front,v]],ceiling,null,prior.idx.length/3+budget)
      const lenses=aperture(id+kind+s,t.g,light)
      lights+=lenses
      if(lenses!==1)flags.add(id+kind+s+' expected one directional lens, got '+lenses)
    }
    if(!sharp||i!==4||d!==2||theme==='ice')continue
    const old=control(()=>{
      const z=new Works()
      passage(address(buildingWorks(z,theme),theme,i,d))
      return z
    })
    const cameras=[
      [[-15.10608,1.65,25.715],[5.35698,4.17,25.40083],1.018],
      [[-7.092,1.633,20.467],[-5.54,1.718,19.927],1.177],
      [[-6.512,1.287,19.492],[-5.57,1.237,19.9],.927],
      [[6.926,1.561,20.603],[5.518,1.578,19.897],1.188],
    ]
    for(const [j,[eye,target,fov]] of cameras.entries())for(const [row,z] of [old,w].entries()){
      const input=await plate({g:z.g,eye,target,fov,start:0,end:z.g.pos.length/3,key:id+' / '+j+'#'+row})
      sheet.push({input,left:(j%2)*width,top:(Math.floor(j/2)*2+row)*height})
    }
  }
  if(sheet.length)await sharp({create:{width:width*2,height:height*4,channels:3,background:'#1a1a1a'}})
    .composite(sheet).jpeg({quality:95}).toFile('riserSeats-'+theme+'.jpg')
  console.log(theme,'directional emitters',lights,light,{deltas})
}
for(const [name,c] of cost)console.log(name,{...c,mean:Math.round(c.total/c.draws)})
for(const f of [...flags].slice(0,+(process.env.LIMIT??110)))console.log(f)
console.log({count,through,faces,flags:flags.size})
if(process.env.STRICT!=='0'&&flags.size)process.exitCode=1
