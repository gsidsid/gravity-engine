import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import type { V } from '../../vessel/geometry'
import { interline } from '../interline/index'
import { interlinePier } from '../interline/piers'
import { portal } from '../interline/portal'
import { trunkEnds } from '../mobility/portway'
import { interval, type Book, type Volume } from './plan'

/** Set the survey origin before drawing, so the shell, sheet coordinates,
 * decals and lamp records all see the same unscaled, translated geometry. */
export function stationFrame(g:Works,x:number,y:number,z:number):Works {
  const point=([a,b,c]:V):V=>[x+a,y+b,z+c]
  const t:typeof g.g=Object.create(g.g)
  t.face=(p,m,n,ns,tag)=>g.g.face(p.map(point),m,n,ns,tag)
  t.vertex=(p,n,m,u,v)=>g.g.vertex(point(p),n,m,u,v)
  const frame:Works=Object.create(g,{g:{value:t}})
  frame.sheet=(id,tint,p,n,row)=>g.sheet(id,tint,p.map(point),n,row)
  frame.lamp=(p,...rest)=>g.lamp(point(p),...rest)
  return frame
}

/** P1 leaves the open ends of the platform on continuous twin guideways.
 * The far end is a covered, two-sided island with a transfer under both
 * tracks. Keep the running clearance open through the entire station. */
export function airportExpress(book:Book,theme:PortTheme) {
  const {x,y,z,sections,depth}=trunkEnds[theme]
  const end=x+64*sections
  const wells = sections===6?[128]:sections===12?[160,448]:[192,512]
  const table:Volume[]=[
    interval(x,end,z-16,z+16,y-4,y),
    interval(x,end,z-16,z+16,y+7.05,y+9.05),
  ]
  for(const hand of [-1,1]){
    const offset=z+hand*14.6
    table.push(interval(x,end,offset-1.4,offset+1.4,y-.4,y+8.15))
  }
  for(const seat of wells)table.push(interval(x+seat-12,x+seat+12,z-16,z+16,y-depth,y-3.65))
  book('P1 rail gallery',table,d=>{
    for(let i=0;i<sections;i++)interline(stationFrame(d.g,x+32+64*i,y,z),theme,d.lod,4)
    for(const seat of wells)interlinePier(stationFrame(d.g,x+seat,y,z),theme,d.lod,4,depth)
  })
  const head:Volume[]=[
    interval(end-128,end,z-43,z+43,y-depth,y-.05),
    interval(end-128,end,z-43,z+43,y+7.15,y+68),
    interval(end-126,end-2,z-5.25,z+5.25,y-.5,y+1.45),
    interval(end-4,end,z-43,z+43,y-2,y+10),
  ]
  for(const side of [-1,1]){
    const edge=z+side*29.5
    head.push(interval(end-128,end,edge-13.5,edge+13.5,y-2,y+10))
  }
  book('P1 city transfer',head,d=>portal(stationFrame(d.g,end-128,y,z),theme,d.lod,depth))
}
