import { add, mul, X, Y, Z, type Axes, type Coating, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { asset, type CitySocket } from '../../asset.ts'
import { bench, type Bench } from '../../market/craft.ts'
import { letters } from '../../market/signs.ts'
import { front, shade, sides, socketHead, vertical } from '../form.ts'
import { scuff } from '../wear.ts'
import { cast } from '../mineral.ts'

export type Build=(b:Bench)=>void
export const asphalt=metal.grit(0x42433f)
export const slab=metal.grit(0x736f64)
export const chalk=metal.grit(0xb8af97)
export const black=metal.satin(0x252829)
export const iron=metal.satin(0x4a4b48)
export const fire=metal.enamel(0x884633)
export const ochre=metal.enamel(0xad7745)
export const bronze=metal.turned(0x997957)
export const lead=metal.satin(0x64625d)
export const felt=metal.elastic(0x282624)
export const amber=metal.optic(0xd99c58)
export const ivory=metal.optic(0xf0d3a5)
export const cool=metal.optic(0x9ccfcc)
export const aft:Axes=[[0,0,-1],[-1,0,0],Y]
export const down:Axes=[[0,-1,0],X,Z]
export const left:Axes=[[-1,0,0],Z,Y]
export const right:Axes=[X,[0,0,-1],Y]
export const span=4.3
export const stations=[-1.815,1.815] as const
export const rear=-1.31
export const level=.42
export const seat=1.97
export const lane=.8
export const bearing=3.88
export const upward:V=[0,1,0]
export const foot:V=[0,-1,0]

export function socket(name:string,at:V,normal:V):CitySocket { return {name,at,normal} }
export function passageSockets(w=span):CitySocket[] {
  return [socket('west',[-w,level,lane],[-1,0,0]),socket('east',[w,level,lane],X)]
}
export function baySocket(x:number,name='wall'):CitySocket {return socket(name,[x,seat,rear],Z)}

/** Wall modules share attachment height and clear the lane with their
 * entire approach included. Depth remains individual to each fitting. */
export function wallBay(id:string,width:number,depth:number,height:number,use:string,
    design:Build,service:CitySocket[]=[]) {
  return asset('public-space','public-foundry-'+id,[width,depth,height],{
    mount:'wall',use,clearance:[.074,0,1.094-depth,.091],
    sockets:[socket('jamb',[0,height/2,-depth/2],[0,0,-1]),...service],
  },(w,t,d)=>design(bench(w,t,d)))
}

export function anchor(b:Bench,p:V,normal:V,r:number) {
  if(b.fine)socketHead(b.g,p,normal,r)
  else b.g.pipe(lead,add(p,mul(normal,-.27*r)),add(p,mul(normal,.46*r)),r,6)
}

export function mark(b:Bench,p:V,caption:string,h:number,ink:Coating=chalk) {
  if(b.fine||h>=.154)letters(b,caption,add(p,[0,0,Math.min(.007,h*.031)]),h,ink)
}

/** Replaceable deck plates have continuous bearing surfaces. Grooves
 * between plates expose a darker membrane. Neither screws nor hold-downs
 * protrude into the protected width of the walking route. */
export function walk(b:Bench,w:number,center=lane,zHalf=1.063) {
  const {g,theme,fine}=b,wet=theme==='alpine',cold=theme==='ice'
  const pitch=wet?1.19:cold?.894:1.61,n=Math.ceil(w*2/pitch)
  const stock=wet?metal.grit(0x666661):cold?metal.elastic(0x505755):metal.grit(0x886e54)
  const step=2*w/n
  const base:V=[0,.253,center]
  g.box(black,base,[w*2-.012,.273,2*zHalf+.023],.014)
  for(let i=0;i<n;i++){
    const x=(i+.5)*step-w
    const c:V=[x,.386,center]
    const m=shade(stock,.945+.092*Math.cos(i*1.94))
    const width=step-(i===0||i===n-1?.034:.008)
    const xx=i===0?.013:i===n-1?-.013:0
    if(wet){
      cast(g,m,[x+xx,level,center],vertical,width,2*zHalf,.063,fine,{lot:17+i,pitch:.144})
    }else if(cold){
      g.box(m,[x+xx,c[1],center],[width,.068,zHalf*2],.006)
      const bands=fine?10:4
      for(let j=0;j<bands;j++){
        const u=x+step*((j+.5)/bands-.5)
        g.box(felt,[u,.4181,center],[.021,.0048,zHalf*1.741],.001)
      }
    }else{
      for(const s of sides)g.loft(m,[
        [-width/2,.032,zHalf/2-.006,.0025,0,0],
        [width/2,.032,zHalf/2-.006,.0025,0,0],
      ],[x+xx,.388,center+s*zHalf/2])
    }
    for(const s of sides){
      const pos:V=[x,.42,center+s*(zHalf-.16)]
      if((s>0||i%3===1)&&!wet){
        g.box(i%4===3?fire:slab,pos,[step*.451,.002,.049])
      }
      if(!fine)continue
      const tag=add(pos,[.322*step,.0003,s*.107])
      const pin=add(tag,[0,-.001,0])
      g.band(iron,pin,-.009,.0014,.026,0,.001,9,vertical)
      scuff(g,add(pos,[-step*.337,0,.053]),add(pos,[-step*.048,0,.043]),Y,.013,i+7*s,lead)
    }
  }
  // Socket plane on a flush end plate, mirrored at the opposite end.
  for(const s of sides){
    const a:V=[(w-.015)*s,.387,center]
    g.box(iron,a,[.03,.066,2*zHalf-.097])
  }
}

/** A receiver for a removable overhead fixture. Its bolt heads
 * remain accessible with the mating plate clamped up. */
export function dropSeat(b:Bench,base:V){
  const {g}=b
  g.box(black,add(base,[0,.067,0]),[.712,.134,.41],.019)
  if(b.fine)for(const s of sides)for(const t of sides){
    socketHead(g,add(base,[.278*s,.067,.205*t]),[0,0,t],.024)
  }
}

/** Rear wall lands stay on Z = -1.310, irrespective of the structure
 * supporting them. The fitting
 * may cover the surface directly without reaching the structure. */
export function landing(b:Bench,x:number,w:number,h:number,thick:number,material:Coating){
  const {g}=b
  g.box(material,[x,seat,rear-thick/2],[w,h,thick],Math.min(.022,thick*.21))
}

export { front }
