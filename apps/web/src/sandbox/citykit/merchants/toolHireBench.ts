import { formedTube, metal } from '../../port/metalwork'
import type { Axes, Coating } from '../../vessel/geometry'
import type { Bay } from '../tenants/returnsJoinery'
import { edge, linen, pair, seal, soot, zinc } from '../tenants/workbench'

export const iron=metal.carbon(0x30363b)
export const claret=metal.enamel(0x953f29)
export const ochre=metal.enamel(0xc08a36)
export const nickel=metal.turned(0x909c9e)
export const bronze=metal.turned(0x946032)
export const verdigris=metal.enamel(0x295954)
export const braid=metal.cord(0x2d3031)
export const navy=metal.enamel(0x2e4351)
export const frost=metal.ceramic(0xa1aba7)
export const chalk=metal.grit(0xbab195)
export const work=metal.optic(0x8c9f62)
export const vertical:Axes=[[0,1,0],[1,0,0],[0,0,-1]]

// The silhouettes remain load-bearing even in a distant window. The
// machined grip, ferrules and keeper screws come in on the nearer shelves.
export function handle(b:Bay,x:number,y:number,z:number,r:number,h:number,cap:Coating){
  const {t,at,box,fine,lod}=b
  if(!lod){
    for(const s of pair)box(iron,x+s*r,y+h*.5-.006,z,.045,h+.02,.043)
    box(seal,x,y+h,z,2*r+.033,.048,.055)
    return
  }
  formedTube(t,iron,[at(x-r,y-.021,z),at(x-r,y+h,z),
    at(x+r,y+h,z),at(x+r,y-.021,z)],.018,.041,fine?10:6)
  t.pipe(seal,at(x-r*.59,y+h,z),at(x+r*.59,y+h,z),.029,fine?12:8)
  for(const s of pair){
    box(cap,x+r*s,y+.009,z,.076,.051,.085)
    if(fine)t.pipe(nickel,at(x+r*.52*s,y+h,z),at(x+r*.63*s,y+h,z),.031,9)
  }
}

// Oiled manufacturer plate with a small embossed serial, riveted to the
// carrier. Don't write advertising across the equipment itself.
export function ticket(b:Bay,x:number,y:number,z:number,paper=chalk){
  const {box,bolt,fine}=b
  if(!b.lod)return
  box(iron,x,y,z+.002,.191,.074,.012)
  box(paper,x-.007,y,z+.008,.136,.041,.007)
  if(!fine)return
  for(let j=0;j<6;j++)box(soot,x-.055+.016*j,y,z+.012,j%3===1?.01:.005,.028,.003)
  bolt(x+.078,y,z+.008,.006)
}

// Flush dial with bevel rim, trapped hand and a single overload sector.
export function indicator(b:Bay,x:number,y:number,z:number,clockwise:boolean){
  const {at,t,view,fine,lod}=b
  const n=fine?20:lod?12:8
  const q=at(x,y,z)
  t.turn(nickel,q,[[-.012,0],[-.012,.091],[.019,.091],[.026,.086],[.026,.073],[.016,.073],[.016,0]],n,view)
  t.pipe(linen,at(x,y,z+.011),at(x,y,z+.021),.074,n)
  if(!lod)return
  if(fine)for(let i=-4;i<=4;i++){
    const theta=.485*i
    const a=x+.058*Math.sin(theta),c=y+.058*Math.cos(theta)
    t.pipe(i>2?claret:iron,at(a,c,z+.018),at(a,c,z+.024),i%2?.003:.004,6)
  }
  t.beam(soot,at(x,y-.012,z+.024),at(x+(clockwise?.038:-.034),y+.033,z+.024),.006,.009)
  t.pipe(bronze,at(x,y,z+.017),at(x,y,z+.031),.012,8)
}

// A precharged accumulator or filter cartridge with an actual neck and
// bleeder, drive flats, mounting band and removable hose spigot.
export function cartridge(b:Bay,x:number,y:number,z:number,h:number,stock:Coating){
  const {t,at,box,lod,fine}=b
  const n=fine?14:lod?9:6
  t.turn(stock,at(x,y,z),[[-.005,0],[-.005,.093],[.019,.112],[h-.131,.112],
    [h-.088,.086],[h-.076,.053],[h-.076,0]],n,vertical)
  t.pipe(iron,at(x,y+h-.089,z),at(x,y+h-.024,z),.045,6)
  t.pipe(bronze,at(x,y+h-.032,z),at(x,y+h,z),.063,n)
  if(!lod)return
  for(const k of [.06,h-.19])t.pipe(zinc,at(x,y+k,z),at(x,y+k+.026,z),.117,n)
  box(soot,x,y+h*.48,z+.103,.085,.125,.017)
  box(chalk,x,y+h*.48,z+.113,.063,.092,.008)
  if(fine){
    for(let j=0;j<3;j++)box(iron,x-.006,y+h*.48+.016-j*.016,z+.117,.038-j*.004,.005,.004)
    t.pipe(edge,at(x-.083,y+h-.014,z),at(x+.083,y+h-.014,z),.013,8)
  }
}
