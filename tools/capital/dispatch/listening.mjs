// Hosted only. THEMES=ice PLATES=1 node tools/capital/dispatch/listening.mjs
// Actual prepareWorks panels, full frame, real cases, three street positions.
// Studio sheets are an inspection of the fitted surfaces, without dynamic glass.
import {Works,library,root} from '../terrace/load.mjs'
import {createRequire} from 'node:module'
import {writeFileSync} from 'node:fs'
const {listeningPlan}=await library('merchants/trades/listeningPlan.ts')
const {audio}=await library('merchants/trades/audio.ts')
const {rig}=await library('merchants/trades/kit.ts')
const {retail}=await library('merchants/trades/street.ts')
const {tenancy}=await library('merchants/trades/plan.ts')
const {businesses}=await library('merchants/diningLeases.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const sharp=process.env.PLATES?createRequire(new URL('station.ts',root))('sharp'):null
const {abs,min,max,floor,ceil}=Math
const flags=[],rows=[]
function targets(p){
  const {near,far,tape,sample,h}=listeningPlan(p)
  return p.theme==='alpine'?[
    ['reels',tape,1.611,.718,1.723],['chairs',near,.79,2.21,2.08],['pickup',far,.993,2.04,1.43]
  ]:p.theme==='ice'?[
    ['headset',sample+h*.699,1.52,.551,.498],['stack',far,1.182,2.26,1.285],['archive',far,1.643,.476,1.81]
  ]:[
    ['driver',far+.472,1.49,.61,1.09],['cables',near-.38,1.719,.476,1.346],['case',near-.293*h,.953,1.92,1.66]
  ]
}
function read(p,{data,panel},first,[,target,y,d,width],dx,wide){
  const nx=wide?702:102,ny=wide?438:74
  const {position:v,indices:idx,normal,color}=data
  const z=p.front+p.depth+2.764,R=z-p.front-d
  const x=p.side*(p.start+target)+dx,eye=1.65
  const scan=new Float64Array(v.length),seat=new Int32Array(nx*ny).fill(-1)
  const front=new Float64Array(nx*ny),light=new Float32Array(nx*ny)
  const rgb=wide?Buffer.alloc(nx*ny*3,212):undefined
  const scale=nx/(width*(wide?1.412:1))
  for(let i=0;i<v.length;i+=3){
    const depth=1/(z-v[i+2])
    scan[i]=nx*.5+scale*((v[i]-x)*R*depth+dx)
    scan[i+1]=ny*.5-scale*((v[i+1]-eye)*R*depth+eye-y)
    scan[i+2]=depth
  }
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3
    const x0=scan[a],y0=scan[a+1]
    const l=max(0,floor(min(x0,scan[b],scan[c]))),r=min(nx,ceil(max(x0,scan[b],scan[c])))
    if(l>=r)continue
    const t=max(0,floor(min(y0,scan[b+1],scan[c+1]))),u=min(ny,ceil(max(y0,scan[b+1],scan[c+1])))
    if(t>=u)continue
    const ux=scan[b]-x0,uy=scan[b+1]-y0,vx=scan[c]-x0,vy=scan[c+1]-y0
    const D=ux*vy-uy*vx
    if(D<=1e-8)continue
    const aa=a/3,bb=b/3,cc=c/3
    for(let iy=t;iy<u;iy++)for(let ix=l;ix<r;ix++){
      const X=ix+.5-x0,Y=iy+.5-y0,s=(X*vy-Y*vx)/D,k=(Y*ux-X*uy)/D
      if(s<0||k<0||s+k>1)continue
      const m=1-s-k,h=iy*nx+ix
      const dep=m*scan[a+2]+s*scan[b+2]+k*scan[c+2]
      if(front[h]>=dep)continue
      front[h]=dep
      seat[h]=aa
      light[h]=abs(m*panel[4*aa+1]+s*panel[4*bb+1]+k*panel[4*cc+1])
      if(wide){
        const strength=panel[4*aa+2]===70?2.2:.604+max(0,.72*normal[a+1]-.449*normal[a]+.41*normal[a+2])+.56*light[h]
        for(let j=0;j<3;j++)rgb[h*3+j]=min(255,strength*255*(m*color[aa*4+j]+s*color[bb*4+j]+k*color[cc*4+j]))
      }
    }
  }
  let count=0,read=0,lift=0
  for(let i=0;i<seat.length;i++){
    if(seat[i]<first)continue
    const depth=z-1/front[i]-p.front
    if((depth>1.444)!==(d>1.444)||abs(depth-d)>.578)continue
    count++
    if(light[i]>.061)read++
    lift+=light[i]
  }
  return {area:count/seat.length,lit:read/max(count,1),lift:lift/max(count,1),rgb}
}
for(const theme of (process.env.THEMES||'alpine,ice,badlands').split(',')){
  let largest,smallest
  const work=[]
  for(let i=0;i<businesses.length;i++)for(const side of [-1,1]){
    const p=tenancy(theme,i,side)
    if(p?.m.business!=='sound')continue
    for(const lod of [1,2]){
      const scene=new Works(),gear=new Works()
      retail(scene,theme,i,side,lod)
      audio(rig(gear,p,lod))
      const first=(scene.g.pos.length-gear.g.pos.length)/3
      const triangles=scene.g.idx.length/3
      const steps=prepareWorks(scene)
      let r
      do{r=steps.next()}while(!r.done)
      const {panel}=r.value
      let lights=0
      for(let j=first*4;j<panel.length;j+=4){
        const q=panel[j+1]
        if(!q)continue
        if(!Number.isFinite(q)||abs(q)>1||panel[j]!==-2||[67,70,71,75].includes(panel[j+2])||
          (q>0)!==(theme==='ice'))throw Error('chart conflict '+[theme,i,lod,j])
        lights++
      }
      if(lights<150)flags.push([theme,i,lod,'unlit',lights])
      for(const target of targets(p)){
        const result=[]
        for(const dx of [-.364,0,.364]){
          const {area,lit,lift}=read(p,r.value,first,target,dx,false)
          result.push([area,lit,lift].map(v=>+v.toFixed(4)))
          if(area<.138||lit<.09||lift<.031)flags.push([theme,i,side,lod,target[0],dx,area,lit,lift])
        }
        rows.push({theme,i,side,lod,target:target[0],result,lights,triangles})
      }
      if(lod===2){
        const item={p,first,g:r.value}
        if(!largest||p.w>largest.p.w)largest=item
        if(!smallest||p.w<smallest.p.w)smallest=item
      }
      work.push([lights,triangles])
    }
  }
  if(!work.length)throw Error('no music shops')
  for(const [name] of targets(largest.p)){
    const all=rows.filter(r=>r.theme===theme&&r.target===name).flatMap(r=>r.result)
    console.log(theme,name,all.length,'views, minima area/share/light',[0,1,2].map(i=>min(...all.map(a=>a[i]))))
  }
  console.log('peak triangles',max(...work.map(a=>a[1])),'minimum fixture vertices',min(...work.map(a=>a[0])))
  if(sharp){
    const images=[],w=702,h=438
    for(const [row,{p,g,first}] of [largest,smallest].entries()){
      const scenes=[['wide',p.w*.5,1.68,1,p.w*.756],...targets(p)]
      for(const [i,target] of scenes.entries()){
        const {rgb}=read(p,g,first,target,row?-.261:.24,true)
        images.push({input:rgb,raw:{width:w,height:h,channels:3},left:(i%2)*w,top:(row*2+(i>>1))*h})
      }
    }
    await sharp({create:{width:2*w,height:4*h,channels:3,background:'#151515'}})
      .composite(images).jpeg({quality:94}).toFile('listening-'+theme+'.jpg')
  }
}
writeFileSync('listening.json',JSON.stringify(rows))
console.log(rows.length,'records, flags',flags.length,flags.slice(0,28))
if(flags.length)process.exitCode=1
