import { Y } from '../../../vessel/geometry.ts'
import { asset, type CitySocket } from '../../asset.ts'
import { type Stock, foundry, signs, socket } from '../stock.ts'
import { bolt, iron, underside } from '../precision.ts'

/** Default underside of the heavy workshop slab. Service equipment hangs to
 * different depths below this elevation. The asset datum remains the floor. */
export const slab=4.6

export function hang(id:string,size:[number,number,number],picks:[number,number][],use:string,
  gap:[number,number,number,number],draw:(a:Stock)=>void,ports:CitySocket[]=[]){
  return asset('suspended-utility','suspended-utility-'+id,[size[0],size[1],slab],{
    mount:'suspended',use,clearance:gap,underside:size[2],
    sockets:[...picks.map(([x,z],i)=>socket('anchor-'+(i+1),[x,slab,z],Y)),...ports],
  },(w,t,f)=>draw(foundry(w,t,f)))
}

export function plate(a:Stock,x:number,z:number,w:number,d:number){
  const {g,m,cut,fine,frost,dust}=a
  g.box(m.frame,[x,slab-.046,z],[w,.092,d],cut*.36)
  g.box(frost?m.panel:dust?m.tread:iron,[x,slab-.112,z],[w*.713,.089,d*.741],cut*.51)
  if(fine)for(const s of signs)for(const j of signs){
    const u=w*.416*s,v=d*.347*j
    bolt(a,[x+u,slab-.092,z+v],underside,.052*Math.min(w,d))
  }
}

