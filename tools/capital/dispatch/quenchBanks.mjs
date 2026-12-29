// Hosted Node 24. THEMES=badlands PLATES=1 node tools/capital/dispatch/quenchBanks.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {address}=await library('../urban/fronts/site.ts')
const {passage}=await library('../urban/fronts/passage.ts')
const {shopWindow}=await library('glazing/passageCase.ts')
const {shop}=await library('../urban/fronts/shop.ts')
const {slipBank}=await library('fitout/slipBanks.ts')
const {roofStudy,mapRoofs}=await library('../urban/daylight/relief.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??934),height=Math.round(width*.5625)
const fmt=p=>p.map(u=>+u.toFixed(4)).join(',')
const ref=p=>p.method+'('+fmt(p.low.map((u,k)=>(u+p.high[k])/2))+')'
const flags=new Set()
let draws=0,total=0
function prepare(w){
  mapRoofs(w,roofStudy(16,1,100,100,66),2)
  const it=prepareWorks(w,false,true)
  let response=it.next()
  while(!response.done)response=it.next()
  return response.value.panel
}
// Match the complete mesh to the actual stream even after passage() has
// turned both short banks and the long storefronts around their corners.
function locate(p,expected){
  const starts=[]
  outer: for(let j=0;j<=p.length-expected.length;j+=3){
    if(Math.abs(p[j]-expected[0])>.000001)continue
    for(let k=1;k<expected.length;k++)if(Math.abs(p[j+k]-expected[k])>.000001)continue outer
    starts.push(j/3)
  }
  return starts
}
const at=(p,j)=>p.slice(j*3,j*3+3)
async function plate({g,eye,target,fov,markers,panel,key}){
  const ss=2,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
  const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
  const z=new Float32Array(w*h),rgb=new Float32Array(w*h*3)
  const visible=new Uint8Array(w*h)
  const center=(h>>1)*w+(w>>1)
  let through
  const vertices=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(at(g.pos,i),eye)
    vertices.push([-dot(r,p),-dot(up,p),dot(p,f)])
  }
  const sun=unit([-.498,.783,.532])
  for(let i=0;i<g.idx.length;i+=3){
    const j=g.idx[i],m=g.idx[i+1],n=g.idx[i+2]
    const fitted=markers[j]
    const tip=at(g.pos,j)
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
      const level=g.finish[2*x+1]===70?1.63:.476+.293*Math.max(0,dot(normal,sun))-.091*dot(normal,f)
      const energy=panel[4*x]===-2?panel[4*x+1]:0
      const temperature=energy<0?[1,.704,.414]:[.76,.907,1]
      return g.tint.slice(x*4,x*4+3).map((y,k)=>255*(level+Math.abs(energy)*.667*temperature[k])*y)
    })
    for(let y=t;y<v;y++)for(let x=l;x<u;x++){
      const rx=x+.5-a[0],ry=y+.5-a[1],i=(rx*q[1]-ry*q[0])/d,j=(p[0]*ry-p[1]*rx)/d
      if(i<0||j<0||i+j>1)continue
      const depth=a[2]+p[2]*i+q[2]*j,index=y*w+x
      if(z[index]>=depth)continue
      z[index]=depth
      if(index===center)through=[fitted===1?'CLAY':fitted===2?'ORDERS':'host',fmt(eye.map((p,k)=>p+f[k]/depth)),fmt(tip)]
      visible[index]=fitted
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
  const area=[1,2].map(id=>visible.reduce((a,b)=>a+Number(b===id),0)/(ss*ss))
  console.log(key,'visible bay pixels',area,'from',fmt(eye),'target',fmt(target),'hit',through)
  if(key.endsWith('arches')?Math.min(...area)<width*height*.005:Math.max(...area)<width*height*.038) flags.add(key+' hidden '+area)
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()
}

for(const theme of themes){
  const frames=[],scene=new Works(),site=address(buildingWorks(scene,theme),theme,9,2)
  passage(site)
  const markers=new Uint8Array(scene.g.pos.length/3)
  const center=(site.front+site.back)*.5
  const span=site.front-site.back
  // prepareWorks releases its authoring arrays. Prepare a second assembly
  // so first-pass metric positions still exist for placement and photos.
  const submitted=new Works()
  passage(address(buildingWorks(submitted,theme),theme,9,2))
  const worldPanel=prepare(submitted)
  for(const hand of [-1,1]){
    const w=new Works(),done=capture(w),b=address(buildingWorks(w,theme),theme,9,2)
    const unit=b.plan.hall[hand<0?0:1],name=unit[0],key=theme+'/'+name
    const issue=msg=>flags.add(key+' '+msg)
    const {store,wide}=shopWindow(span,hand)
    const latch=hand*(span*.2845-1.781),near=store+hand*wide*.5
    const a=Math.min(latch,near),c=Math.max(latch,near)
    slipBank(b,a,c,name)
    const g=w.g,parts=done()
    const vertices=g.pos.length/3,tri=g.idx.length/3
    for(const v of parts){
      const l=v.low,h=v.high
      if(l[0]<a-.00001||h[0]>c+.00001||l[1]<.409||h[1]>3.38401||l[2]<-.85001||h[2]>.00001)
        issue('bounds '+ref(v)+' '+fmt(l)+'..'+fmt(h))
    }
    if(!g.idx.length||tri>4510||w.lamps.length)issue('cost '+tri+' lamps '+w.lamps.length)
    total+=tri
    for(const data of [g.pos,g.norm,g.uv,g.tint,g.finish])if(!data.every(Number.isFinite))issue('stream')
    for(let k=0;k<g.idx.length;k+=3){
      const ids=g.idx.slice(k,k+3),[a,b,c]=ids.map(i=>at(g.pos,i))
      const n=cross(sub(b,a),sub(c,a)),size=Math.hypot(...n)
      if(!(size>1e-10)||ids.some(i=>dot(n,at(g.norm,i))>-.60*size))issue('winding '+fmt(a))
    }
    for(const v of skins(g,parts))issue('overlap '+v)
    for(const group of islands(g,parts))issue('loose '+group.length+' '+group.slice(0,6).map(ref).join(' '))
    if(theme==='ice'&&name==='CLAY'){
      const origin=(a+c)*.5
      const vanes=parts.filter(p=>p.method==='face'&&p.low[0]>origin+1.5&&p.high[0]<origin+3.151&&
        Math.abs(p.low[1]-1.813)<.00001&&Math.abs(p.high[1]-2.429)<.00001)
      const pipes=parts.filter(p=>p.method==='turn'&&p.low[0]>origin+1.4&&p.high[0]>origin+3.2&&
        p.high[0]-p.low[0]>1.76&&p.low[1]>1.664&&p.high[1]<2.578)
      const gap=Math.min(...vanes.flatMap(v=>pipes.map(p=>Math.max(p.low[1]-v.high[1],v.low[1]-p.high[1]))))
      console.log('exchanger',vanes.length,'folds',pipes.length,'headers',gap*1000,'mm minimum')
      if(vanes.length!==39||pipes.length!==2||!(gap>.017))issue('exchanger contact')
    }
    const real=new Works(),finish=capture(real),wall=address(buildingWorks(real,theme),theme,9,2)
    shop(wall,span,hand,unit,true)
    const host=finish(),hit=locate(real.g.pos,g.pos)
    if(hit.length!==1)issue('seat count '+hit.length)
    for(const v of host)if(v.start>=hit[0]&&v.start<hit[0]+vertices)v.method='bank/'+v.method
    for(const v of skins(real.g,host))if(v.includes('bank/')&&v.split('bank/').length===2)issue('host '+v)
    for(const group of islands(real.g,host))if(group.every(p=>p.method.includes('bank/')))
      issue('bearing '+group.length+' '+group.slice(0,3).map(ref).join(' '))
    const posed=[]
    for(let j=0;j<vertices;j++){
      const [x,y,z]=at(g.pos,j),px=hand*(site.side-z)
      if(Math.abs(px)<3.2)issue('aisle '+fmt([px,y,center+hand*x]))
      posed.push(px,y,center+hand*x)
    }
    const publicSeat=locate(scene.g.pos,posed)
    if(publicSeat.length!==1)issue('production placements '+publicSeat.length)
    // Both Frost apertures have cool inspection phosphor. The other
    // cities retain the warm kiln. Check the actual glass and chart.
    const expected=theme==='ice'?1:hand
    let dry=0,lit=0,up=0,under=0,samples=0,backs=0,lamps=0
    for(let i=0;i<vertices;i++){
      const j=publicSeat[0]+i
      markers[j]=hand===1?2:1
      if(g.finish[2*i+1]===70){
        const cool=g.tint[4*i+2]-g.tint[4*i]
        if(Math.sign(cool)!==expected)issue('wrong emitter colour '+cool)
        lamps++
        if(g.norm[i*3+1]>-.25)backs++
      }
      if(worldPanel[j*4]!==-2)continue
      dry++
      const gain=worldPanel[j*4+1]*expected
      if(gain<-.001)issue('wrong temperature')
      if(gain>.07)lit++
      if(g.norm[i*3+1]<-.98&&g.pos[i*3+1]>.75&&g.pos[i*3+1]<2.5){under+=gain;samples++}
      if(g.norm[i*3+1]>.98&&gain>.3)up++
    }
    if(lit<400||up<26||dry<vertices*.86||under/(samples||1)>.269||lamps!==24||backs)issue('exposure')
    console.log(key,{tri,vertices,lamps,backs,dry,lit,up,under:under/(samples||1)})
    draws++
  }
  if(sharp){
    if(theme==='ice')for(const [name,eye,target,fov]of [
      ['charging',[-.846,1.63,6.066],[-4.591,1.718,3.648],.729],
      ['feed',[-2.416,1.635,3.536],[-4.688,1.66,2.294],.788],
      ['return',[-2.467,1.651,1.452],[-4.693,1.906,-.195],.741],
      ['cold',[-2.363,1.659,5.116],[-4.509,1.631,4.514],.684],
    ]){
      const input=await plate({g:scene.g,eye,target,fov,key:theme+'/'+name,markers,panel:worldPanel})
      await sharp(input).jpeg({quality:96}).toFile('quench-'+name+'.jpg')
    }
    const shots=[
      ['arches',[-1.71,1.661,11.67],[2.01,2.822,-7.1],1.04],
      ['reverse',[1.418,1.648,-4.574],[-1.21,1.526,4.673],1.096],
      ['clay',[.573,1.636,2.932],[-4.586,1.604,2.103],.795],
      ['orders',[-.38,1.666,3.058],[4.512,1.614,2.212],.809],
      ['scale',[-2.79,1.605,3.41],[-4.603,1.592,2.61],.922],
      ['tray',[2.442,1.635,3.797],[4.571,1.458,2.372],.997]
    ]
    for(const [name,eye,target,fov] of shots){
      const input=await plate({g:scene.g,eye,target,fov,key:theme+'/'+name,markers,panel:worldPanel})
      frames.push({input,left:width*(frames.length%2),top:height*Math.floor(frames.length/2)})
    }
    await sharp({create:{width:width*2,height:height*3,channels:3,background:'#282728'}})
      .composite(frames).jpeg({quality:96}).toFile('slip-'+theme+'.jpg')
  }
}
console.log({draws,total,issues:flags.size},[...flags].slice(0,80))
if(flags.size&&process.env.STRICT!=='0')process.exitCode=1
