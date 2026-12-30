import type {PortTheme} from '../berths/reserve'
import type {Eye} from '../metropolis/intercity'
import type {Works} from '../port/kit'
import {metal} from '../port/metalwork'
import type {Capital} from './chart'
import {place,type Prototype,type Streets} from './batches'
import {Placements,residency} from './placements'
import type {districts} from './horizon'
import {order,unit,type Line,type Order} from './galleries/program'
import {section,type Section} from './galleries/section'
import {conduit,lobby,railbed} from './galleries/plant'
import {heat,outlets,outletZ} from './galleries/heat'
import {winter} from './galleries/winter'
import {access} from './galleries/access'
import {arcade} from './galleries/arcade'
import {lowerServices} from '../citykit/layers/lower'

type Level = 0|1|2
const build={exchange:heat,garden:winter,cargo:railbed,conduit}
const fascia=metal.carbon(0x282e2f)
const roof=metal.grit(0x3c4645)

/** In survey coordinates, on the actual rims of the steam exchangers.
 * Both signed axes reverse at the second shoulder. Use an area-equivalent
 * radius scale when the viewed bore is stretched by the gallery span. */
export function heatOutlets(g:Section,p:Order,emit:(x:number,y:number,z:number,scale:number)=>void){
  const sx=p.step/64
  for(const line of p.lines){
    if(line.trade!=='exchange')continue
    const e=line.direction,sz=line.width/16
    const z=line.z+e*sz*outletZ,scale=Math.sqrt(sx*sz)
    for(let k=0;k<p.count;k++){
      if(unit(line,p,k)!==2)continue
      const x=(k+.5)*p.step-p.half
      for(const u of outlets){
        const at=e*(x+u*sx)
        emit(g.x+g.c*at+g.s*z,g.level,g.z-g.s*at+g.c*z,scale)
      }
    }
  }
}

/** A portal may face an open service recess on either neighbouring ward.
 * Close both exposed returns just inside the edge of the survey. */
function structure(g:Works){
  g.g.face([[-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1]],roof,[0,1,0])
  g.g.face([[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]],fascia,[0,-1,0])
  for(const s of [-1,1]){
    g.g.face([[s,0,-1],[s,0,1],[s,-1,1],[s,-1,-1]],fascia,[s,0,0])
    const z=s*.998
    g.g.face([[-1,0,z],[1,0,z],[1,-1,z],[-1,-1,z]],fascia,[0,0,s])
  }
}

function lining(g:Works){
  for(const s of [-1,1]){
    const z=s*.9986
    g.g.face([[-1,0,z],[1,0,z],[1,-7.8,z],[-1,-7.8,z]],fascia,[0,0,-s])
    const rim=s*.9996
    g.g.face([[-1,0,rim],[1,0,rim],[1,-7.8,rim],[-1,-7.8,rim]],roof,[0,0,s])
    g.g.face([[-1,0,z],[1,0,z],[1,0,rim],[-1,0,rim]],roof,[0,1,0])
  }
}

export function* galleries(streets:Streets, sectors:ReturnType<typeof districts>, city:Capital, theme:PortTheme, freight:{line(g:Section,eye:Eye):void},offer:Parameters<typeof heatOutlets>[2]){
  const pairs=city.galleries??[]
  const utility=lowerServices(streets,theme)
  // Do not retain an object for each bay on the continent. Only the
  // near streets are broken down into storeys and working equipment.
  const data=new Float32Array(pairs.length*8)
  const {previous,seen,finish}=residency(pairs.length)
  const settled=new Uint8Array(pairs.length)
  const floor=new Placements(streets.part('collector slab',structure),(out,offset,i)=>{
    const j=i*8,level=data[j+6],depth=level-data[j+7],seam=seen[i]===2?7.8:3
    place(out,offset,data[j],level-seam,data[j+1],data[j+4],data[j+5],data[j+2],depth-seam,data[j+3])
  },new Uint32Array(pairs.length))
  const walls=streets.part('gallery abutments',lining)
  for(let i=0;i<pairs.length;i++){
    const [a,b]=pairs[i]
    const g=section(city.wards[a],city.wards[b])!
    const {x,z,u,v,c,s,level,bottom}=g
    const j=i*8
    data[j]=x;data[j+1]=z;data[j+2]=u;data[j+3]=v
    data[j+4]=c;data[j+5]=s;data[j+6]=level;data[j+7]=bottom
    sectors.gallery(i,city.wards[a],g)
    if((i&2047)===2047)yield
  }
  const bays=(trade:Line['trade'],kind:number,lod:Level)=>
    streets.part('gallery '+trade+'/'+kind+'/'+lod,g=>{
      if(trade!=='cargo'||lod)build[trade](g,theme,kind,lod)
      arcade(g,theme,trade,kind,lod)
    })
  const ends=(hand:number,lod:Level)=>streets.part('lower gate '+hand+'/'+lod,g=>{
    if(hand)access(g,theme,hand,lod)
    else lobby(g,theme,true,lod)
  })
  for(const trade of Object.keys(build)as Line['trade'][]){
    for(let role=0;role<(trade==='cargo'?2:3);role++)bays(trade,role,0)
  }
  for(const gate of [-1,0,1])ends(gate,0)
  function detail(d:number,model:(lod:Level)=>Prototype){
    if(d<159){
      const full=model(2)
      if(streets.request(full,d+10))return full
    }
    if(d<529){
      const mid=model(1)
      if(streets.request(mid,d))return mid
    }
    return model(0)
  }
  function passage(i:number,eye:Eye){
    const [a,b]=pairs[i]
    // The float cache is only for culling and the buried slab. At a
    // threshold such as 52.8 m a rounded width can select another rail
    // track and move the gates, service paths and exhaust sources.
    const g=section(city.wards[a],city.wards[b])!
    const p=order(g,city.wards[a],city.wards[b],theme)
    heatOutlets(g,p,offer)
    const {level,c,s}=g
    streets.stand(walls,g.x,level,g.z,c,s,g.u,1,g.v)
    for(const line of p.lines){
      const {direction:e,trade,width,z}=line
      const offsetX=g.x+s*z,offsetZ=g.z+c*z
      if(trade==='cargo')freight.line({...g,x:offsetX,z:offsetZ,v:width*.5,c:e*c,s:e*s},eye)
      const scale=width/(trade==='cargo'?12:16)
      for(const side of [-1,1]){
        const x=side*(g.u-1.5)
        const wx=offsetX+c*x,wz=offsetZ-s*x
        const range=Math.hypot(wx-eye.x,wz-eye.z,level-eye.y)
        const gate=detail(range,lod=>ends(trade==='cargo'?0:side*e,lod))
        streets.stand(gate,wx,level,wz,-side*c,-side*s,1,1,width/16)
      }
      for(let k=0;k<p.count;k++){
        const x=e*((k+.5)*p.step-p.half)
        const wx=offsetX+c*x,wz=offsetZ-s*x
        const d=Math.hypot(wx-eye.x,wz-eye.z,level-eye.y)
        if(d>60&&!streets.visible(wx,level-4,wz,52))continue
        const role=unit(line,p,k)
        const part=detail(d,lod=>bays(trade,role,lod))
        streets.stand(part,wx,level,wz,e*c,e*s,p.step/64,1,scale)
        // Only the two resolved levels guarantee a plated walking surface.
        if(trade!=='cargo'&&d<91&&part!==bays(trade,role,0))
          utility(trade,role,p.seed^(e<0?0x46a9:0),k,wx,level,wz,e*c,e*s,p.step/64,scale,eye)
      }
    }
  }
  function draw(indices:readonly number[],eye:Eye,whole=false){
    if(whole){
      for(const i of indices)seen[i]=1
      return
    }
    for(const i of indices){
      const j=i*8,x=data[j],z=data[j+1],u=data[j+2],v=data[j+3]
      const c=data[j+4],s=data[j+5],level=data[j+6],bottom=data[j+7]
      const depth=level-bottom,h=depth*.5
      const dx=eye.x-x,dz=eye.z-z,dy=eye.y-level
      const distance2=dx*dx+dz*dz+dy*dy
      if(distance2>440**2&&!streets.visible(x,level-h,z,Math.sqrt(u*u+v*v+h*h)))continue
      const near=distance2<1600**2&&Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-u),Math.max(0,Math.abs(dx*s+dz*c)-v),dy)<1230
      // A near passage lowers its slab to make room for the complete
      // lining. Preserve that same seam on both entry and departure.
      seen[i]=near?2:1
      if(near)passage(i,eye)
    }
  }
  return {
    draw,
    retain(){settled.set(seen)},
    reuse(){seen.set(settled)},
    clear(){previous.fill(0);floor.clear()},
    finish:()=>finish(i=>floor.set(i,false),i=>{
      if(previous[i])floor.set(i,false)
      floor.set(i,true)
    }),
  }
}
