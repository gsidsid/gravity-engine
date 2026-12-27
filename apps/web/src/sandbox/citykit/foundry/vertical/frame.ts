import { add, along, mul, X, Y, type Axes, type Coating, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { asset, type CityPlacement, type CitySocket } from '../../asset.ts'
import { bench, type Bench } from '../../market/craft.ts'
import { letters } from '../../market/signs.ts'
import { coordinate, front, sides, socketHead, tau } from '../form.ts'

export type { Bench }
export type Design=(b:Bench)=>void
export const aft:Axes=[[0,0,-1],[-1,0,0],Y]
export const left:Axes=[[-1,0,0],[0,0,1],Y]
export const right:Axes=[X,[0,0,-1],Y]
export const down:Axes=[[0,-1,0],X,[0,0,1]]
export const black=metal.satin(0x272b2c)
export const steel=metal.satin(0x626562)
export const nickel=metal.turned(0x8a8c86)
export const oil=metal.satin(0x48453f)
export const brass=metal.turned(0x907358)
export const boot=metal.elastic(0x1d1f20)
export const felt=metal.cord(0x3a3834)
export const ash=metal.grit(0x5c5850)
export const ink=metal.grit(0xc6bca7)
export const red=metal.enamel(0x823c2b)
export const moss=metal.enamel(0x394943)
export const ice=metal.enamel(0x3a4c51)
export const salt=metal.ceramic(0x939898)
export const dust=metal.grit(0x7d624b)
export const earth=metal.ceramic(0x85563f)
export const clay=metal.enamel(0x604235)
export const opaque=metal.glass(0x272c2d)
export const lamp=metal.optic(0xe4a666)
export const white=metal.optic(0xf3dec3)
export const cold=metal.optic(0x86c4c4)
export const id=(name:string)=>'transit-foundry-'+name

export function vehicle(name:string,size:V,placement:CityPlacement,designs:Record<Bench['theme'],Design>){
  return asset('micro-transit',id(name),size,placement,(w,t,d)=>designs[t](bench(w,t,d)))
}
export const socket=(name:string,at:V,normal:V):CitySocket=>({name,at,normal})
export const point=(at:V)=>(x=0,y=0,z=0):V=>[at[0]+x,at[1]+y,at[2]+z]
export function bolt(b:Bench,at:V,normal:V,r=.012,cap:Coating=nickel){
  if(b.fine)socketHead(b.g,at,normal,r,cap)
  else if(r>=.019){
    const axis=along(at,add(at,normal))
    b.g.band(cap,at,-.27*r,.543*r,r,0,0,6,axis)
  }
}
export function bolts(b:Bench,at:V,w:number,h:number,r=.011,ax:Axes=front,cap:Coating=nickel){
  for(const s of sides)for(const t of sides)bolt(b,coordinate(at,ax,0,s*w/2,t*h/2),ax[0],r,cap)
}
export function circle(b:Bench,at:V,ax:Axes,r:number,n:number,k=.014,phase=0){
  for(let i=0;i<n;i++){
    const a=tau*i/n+phase
    bolt(b,coordinate(at,ax,0,r*Math.cos(a),r*Math.sin(a)),ax[0],k)
  }
}
export function label(b:Bench,at:V,text:string,h:number,stock:Coating=ink){
  if(b.fine||h>.129)letters(b,text,add(at,[0,0,Math.min(.003,.033*h)]),h,stock)
}

/** A tapered, pressed-in roller bearing cap. 'at' is on the supporting
 * plane. Its total projection is 0.69 times its outside radius. */
export function trunnion(b:Bench,at:V,r:number,ax:Axes=front,coat:Coating=oil){
  const {g,fine}=b,n=fine?22:9
  g.band(black,at,-.127*r,.26*r,r,0,.066*r,n,ax)
  g.band(coat,at,.187*r,.493*r,.912*r,.482*r,.043*r,n,ax)
  g.band(boot,at,.21*r,.435*r,.543*r,0,.034*r,n,ax)
  g.band(nickel,at,.377*r,.572*r,.39*r,0,.033*r,n,ax)
  g.band(brass,at,.559*r,.691*r,.254*r,0,.041*r,8,ax)
  if(fine)circle(b,add(at,mul(ax[0],.493*r)),ax,.717*r,6,.078*r)
}
