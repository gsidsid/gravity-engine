import type { PortTheme } from '../../berths/reserve'
import { tile, type Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Coating, V } from '../../vessel/geometry'
import type { Hall } from './survey.ts'
import { house } from '../companies/houses.ts'
import { hex } from '../companies/layout.ts'

export const both=[-1,1] as const
export const seal=metal.elastic(0x171b1f),iron=metal.carbon(0x333838),edge=metal.satin(0x717472)
export const nickel=metal.turned(0xa39d92),porcelain=metal.ceramic(0xc3bfb1)
export const warning=metal.amber(0xd98031),copper=metal.turned(0xa77858)
export const lamp=metal.optic(0xffe1b4)
export const dark=metal.glass(0x152329)
export function drawing(g:Works,theme:PortTheme,h:Hall,lod:number) {
  const t=g.g,fine=lod===2,mid=lod>0,ice=theme==='ice',sand=theme==='badlands'
  const pg=h.id===3,arc=h.id===5
  const ink=house(h.id)
  const face=metal.enamel(pg?0x243f43:arc?0x333240:0x4f4133)
  const rim=metal.satin(pg?0x738b83:arc?0x968d96:0xa18559)
  const coat=ice?metal.ceramic(0xb4bfc3):sand?metal.grit(0xa58164):metal.grit(0x92968e)
  const shell=ice?metal.enamel(0x6f8189):sand?metal.carbon(0x614d40):metal.carbon(0x495452)
  const hue=hex(ink.accent)
  const neon=metal.optic(hue)
  const box=(m:Coating,x:number,y:number,z:number,w:number,a:number,d:number,cut=0)=>
    t.box(m,[x,y,z],[w,a,d],fine?cut:0)
  const plaque=(id:number,x:number,y:number,z:number,sign:number,w:number,height:number,color=0xffffff)=>{
    // Fit a backed cassette to the receiving plate. A small overlap
    // embeds the gasket and the narrow edge is visible at grazing angles.
    const a=.5*w*sign,b=.5*height
    const front:V[]=[[x-a,y+b,z],[x+a,y+b,z],[x+a,y-b,z],[x-a,y-b,z]]
    const rear:V[]=front.map(([x,y])=>[x,y,z-sign*.091])
    g.sheet(id,color,front,[0,0,sign])
    const out:V[]=[[0,1,0],[sign,0,0],[0,-1,0],[-sign,0,0]]
    for(let i=0;i<4;i++){
      const k=(i+1)%4
      t.face([front[i],front[k],rear[k],rear[i]],seal,out[i])
    }
  }
  const light=(x:number,y:number,z:number,w:number,ht:number,s:number,rgb=hue)=>
    plaque(tile.ice,x,y,z,s,w,ht,rgb)
  // Shop's long axis is horizontal. Runs and posts have ordinary square
  // joints even when the exposed metal receives a small edge break.
  const post=(m:Coating,x:number,z:number,y:number,top:number,w:number,d:number,cut=0)=>
    box(m,x,(y+top)*.5,z,w,top-y,d,cut)
  const up:V=[0,1,0]
  return {g,t,theme,h,lod,fine,mid,ice,sand,pg,arc,face,rim,coat,shell,hue,neon,box,plaque,light,post,up}
}
export type Drawing=ReturnType<typeof drawing>
