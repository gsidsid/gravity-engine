import { type Site } from '../../urban/fronts/site'
import { metal } from '../../port/metalwork'
import { shopWindow } from '../glazing/passageCase'
import { fixtureLight } from '../merchants/fixtureLight'
import { indoors } from '../merchants/shelter'
import { iron, brass, seal, hands } from './supportsKit'
import { courtLamps } from './courtBay'
import { courtFloor } from './courtFloor'
import { courtHigh } from './courtHigh'

type Return={x:number,y:number,z:number,half:number,power:number,lip:number,up:number,cold:boolean}
const toe=metal.satin(0x655645),scuff=metal.turned(0xa49379)

export function courtPlan(b:Site){
  const span=b.front-b.back,mid=(b.front+b.back)*.5
  const {store,wide}=shopWindow(span,1)
  const display=mid+store,door=mid+.2845*span
  const lo=display+wide*.5,hi=door-1.781
  const station=(lo+hi)*.5
  const lamps:Return[]=[]
  const support=(s:number,x:number,y:number,z:number,half:number,power:number,
    lip:number,up:number,cold=false)=>lamps.push({x:s*(b.side+x),y,z,half,power,lip,up,cold})
  // Spun pendants over the two front tables, the settle's bar and the
  // clerk's shaded reader. All are behind the existing window plane.
  support(-1,.767,2.055,display-wide*.5+1.724,.09,.89,0,.713)
  support(-1,1.219,2.369,display-.216,.664,.84,0,.741)
  support(-1,.995,2.055,display+wide*.5-1.919,.09,.93,0,.716)
  support(1,.887,2.107,display+wide*.5-2.611,.716,.96,0,1.009)
  for(const s of hands){
    for(const p of courtLamps(s>0)){
      const high=s>0&&p.x>0?1.097:s<0&&p.x>0?1.014:1.051
      support(s,-p.z,p.y,station+s*p.x,p.w*.446,p.power,s>0?.416:.401,high,s>0)
    }
    support(s,.477,2.9475,door,1.146,.713,0,0,!b.ice&&!b.dry)
  }
  const roof=[]
  const n=2+Math.ceil(span/12)
  for(let j=0;j<=n;j++)
    roof.push({x:j%2?-1.114:1.114,y:b.ceiling-.3265,z:b.back+span*j/n})
  return {station,door,display,wide,lo,hi,lamps,roof}
}

function light(b:Site,lay:ReturnType<typeof courtPlan>,first:number){
  const {pos,norm,idx}=b.t
  const chart=fixtureLight(b.g,first)
  for(let i=first,k=3*i;k<pos.length;i++,k+=3){
    const x=pos[k],y=pos[k+1],z=pos[k+2],rise=Math.max(0,norm[k+1])
    // Leave a neutral band between the warm rooms and cooler roof
    // pools. A ray from a lamp below a sill meets only indirect return.
    let ceiling=0,amber=0,blue=0
    for(const p of lay.roof){
      const d=z-p.z
      if(Math.abs(d)>7.25)continue
      const u=Math.max(0,Math.abs(x-p.x)-1.147),d2=u*u+d*d
      ceiling+=.139*(.154+rise)/(1+.135*d2+.008*d2*d2)
    }
    const dx=b.side-Math.abs(x)
    for(const p of lay.lamps){
      if(x*p.x<=0||dx>3.39)continue
      const v=p.y-y
      const dz=Math.max(0,Math.abs(z-p.z)-p.half)
      if(dz>2.716||v<0)continue
      const u=p.x-x,d=u*u+dz*dz
      const reach=(dx-p.lip)/Math.abs(u)
      const hit=y+reach*v
      const occlusion=Math.min(1,Math.max(0,(hit-p.up+.077)*5.737))
      const diffuse=Math.max(0,v*rise+norm[k]*u)/Math.sqrt(.073+v*v+d)
      const bounce=(.11+occlusion*diffuse)/((1+.219*v*v)*(1+.736*d+.179*d*d))
      if(p.cold)blue+=p.power*bounce
      else amber+=p.power*bounce
    }
    if(b.ice||b.dry)amber+=ceiling
    else blue+=ceiling
    const warm=amber>blue
    const energy=amber+blue
    chart[i-first]=(warm?-1:1)*Math.min(75,Math.round(132*energy/(.83+.46*energy)))
  }
  // Signed gains must not cancel through the centre of a slab. Each
  // drawn face is a separate vertex fan including both halves of the
  // recesses. Keep the dominant temperature for the whole fan.
  for(let t=idx.length-3;t>=0&&idx[t]>=first;){
    let low=idx[t],hi=Math.max(idx[t+1],idx[t+2])
    t-=3
    while(t>=0&&idx[t]===low)t-=3
    low-=first
    hi-=first
    let sign=0
    for(let k=low;k<=hi;k++)sign+=chart[k]
    for(let k=low;k<=hi;k++)chart[k]=(sign<0?-1:1)*Math.abs(chart[k])
  }
}

function shoe(b:Site,lay:ReturnType<typeof courtPlan>){
  const {box,side}=b
  const z=lay.display
  // The painted base under KEYS takes a sacrificial bronze slip plate.
  // The heel caps protect the two mullion edges nearest the trolley run.
  const run=lay.wide-.237
  box(iron,side-.044,.128,z,.098,.218,run)
  box(toe,side-.091,.134,z,.049,.157,run-.041)
  for(const s of hands){
    const u=z+s*(run*.5-.173)
    box(scuff,side-.109,.137,u,.052,.168,.229)
    box(seal,side-.13,.121,u,.019,.048,.138)
  }
  box(brass,side-.108,.206,z,.033,.021,run-.417)
  const length=lay.hi-lay.lo-.65
  for(const s of hands){
    box(seal,s*(side-.071),.18,lay.station,.157,.332,length)
    box(s>0?iron:toe,s*(side-.137),.201,lay.station,.061,.247,length-.236)
    box(s>0?scuff:brass,s*(side-.165),.091,lay.station,.036,.054,length-.328)
  }
}

export function courtWalk(b:Site){
  indoors(b.g,()=>{
    const lay=courtPlan(b),first=b.t.pos.length/3
    courtFloor(b)
    shoe(b,lay)
    light(b,lay,first)
    courtHigh(b,lay.station)
  })
}
