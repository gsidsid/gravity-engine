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
  const frame:Works=Object.create(g,{g:{value:t},heatedFloor:{value:g.heatedFloor.bind(g)}})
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
  const shield=end-128
  const wells = sections===6?[128]:sections===12?[160,448]:[192,512]
  const table:Volume[]=[
    interval(x,shield,z-16,z+16,y-4,y),
    interval(x,shield,z-16,z+16,y+7.05,y+9.05),
  ]
  for(const hand of [-1,1]){
    const offset=z+hand*14.6
    table.push(interval(x,shield,offset-1.4,offset+1.4,y-.4,y+8.15))
  }
  for(const seat of wells)table.push(interval(x+seat-12,x+seat+12,z-16,z+16,y-depth,y-3.65))
  book('P1 rail gallery',table,d=>{
    for(let i=0;i<sections-2;i++)interline(stationFrame(d.g,x+32+64*i,y,z),theme,d.lod,4)
    for(const seat of wells)interlinePier(stationFrame(d.g,x+seat,y,z),theme,d.lod,4,depth)
  })
  const centre=end-64,street=y-depth
  const head:Volume[]=[
    // The full station footprint remains reserved for foundations. At
    // street level a pedestrian can enter from either bank, walk through
    // the lobby, or turn into either island lift without crossing a wall.
    interval(shield,end,z-43,z+43,street-.3,street),
    interval(shield,end,z-43,z+43,street+3.2,y),
    interval(shield,centre-21,z-43,z+43,street,street+3.2),
    interval(centre+21,end,z-43,z+43,street,street+3.2),
    interval(shield,end,z-43,z+43,y+7.01,y+68),
    interval(shield+1.9,end-2,z-5.25,z+5.25,y-.5,y+1.45),
    interval(shield+36,shield+43,z-3.18,z+3.18,y+1,y+8),
    interval(shield+85,shield+92,z-3.18,z+3.18,y+1,y+8),
    interval(end-4,end,z-43,z+43,y-2,y+10),
  ]
  head.push(interval(shield+5,shield+123,z-4.21,z+4.21,y+4.89,y+7.06))
  for(const a of [31,53,75,97])for(const side of [-1,1]){
    const v=z+side*2.17
    head.push(interval(shield+a-2.89,shield+a+2.89,v-.74,v+.74,y+1.35,y+3.91))
  }
  for(const a of [14,64,114])head.push(interval(shield+a-1,shield+a+1,z-3,z+3,y+4.9,y+8))
  for(const side of [-1,1]){
    const edge=z+side*28.02
    const a=centre+side*12.85
    head.push(interval(a-8.15,a+8.15,z-43,z-1.25,street,street+3.2),
      interval(a-8.15,a+8.15,z+1.25,z+43,street,street+3.2))
    head.push(interval(shield,end,edge-14.98,edge+14.98,y-2,y+10))
  }
  book('P1 city transfer',head,d=>{
    d.g.heatedFloor(()=>{
      for(const a of [32,96])interline(stationFrame(d.g,shield+a,y,z),theme,d.lod,4)
    })
    portal(stationFrame(d.g,shield,y,z),theme,d.lod,depth)
  })
}
