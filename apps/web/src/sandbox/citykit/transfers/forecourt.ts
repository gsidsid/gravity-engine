import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { ink, sides, type Yard } from '../../urban/admiralty/works'
import { fleet } from '../../urban/fleet'
import { campFleet } from '../../urban/fleet/bodyworkCamp'
import type { V } from '../../vessel/geometry'
import { commandYard } from '../fabric/command'
import { inland } from '../harbours/reveal'
import { linkHeight } from '../mobility/connector'
import { atRest } from '../mobility/motor/parked'
import { shore } from '../mobility/shore'
import { tug } from '../mobility/tug'
import { finishedWorks } from '../surface'
import { air } from '../workshop/air'
import { dispatch, gantry, sightLine } from './forecourtBay'
import { serviceItem } from './forecourtRange'
import { freight, returns } from './forecourtStock'

// A vehicle parked on this mesh has no drive uniforms. Leave the road
// paint, glass and optical UVs intact. Move round-stock centres as well
// as the vertices, without changing the caller's existing geometry.
function park(g:Works,x:number,z:number,heading:number,draw:(w:Works)=>void) {
  const t:typeof g.g=Object.create(g.g)
  const at=([u,y,v]:V):V=>[x+heading*u,y,z+heading*v]
  const normal=([u,y,v]:V):V=>[heading*u,y,heading*v]
  // Curved windscreens write continuous normals after the face is
  // indexed. Rotate the complete field just once, after that fairing.
  t.vertex=(p,n,m,u,v)=>g.g.vertex(at(p),n,m,u,v)
  const w:Works=Object.create(g,{g:{value:t},uniforms:{value:[]}})
  w.lamp=(p,...args)=>g.lamp(at(p),...args)
  const start=t.rounds.length,first=t.norm.length,face=g.faces.length
  draw(w)
  if(heading<0)for(let k=first;k<t.norm.length;k+=3){
    t.norm[k]=-t.norm[k]
    t.norm[k+2]=-t.norm[k+2]
  }
  for(let k=face;k<g.faces.length;k++){
    const f=g.faces[k]
    f.p=f.p.map(at)
    f.normal=normal(f.normal)
  }
  for(let k=start;k<t.rounds.length;k++)t.rounds[k].at=at(t.rounds[k].at)
}

// Addresses along the back of the terminal. The two gaps line up with
// the ticket hall and cargo lane, independent of which end receives it.
const stall=[-35.21,-24.31,-13.19,14.52,35.81]
type Plan = [truck:number,load:number,desk:number,reclaim:number,park:number,model:number]
const jobs:Plan[][]=[
  [],
  [[0,1,3,4,2,4],[3,2,1,0,4,3]], // school range / crew transfer
  [[3,4,2,1,0,5],[1,0,3,4,2,5]], // vaccine loading / returns
  [[1,2,4,0,3,6],[4,3,0,1,2,2]], // growing beds / produce
  [[2,3,0,4,1,3],[0,1,4,2,3,1]], // baggage / district maintenance
  [[4,3,1,0,2,7],[2,1,0,3,4,2]], // pit / assay
  [[0,1,2,3,4,7],[3,4,1,2,0,6]], // owner workshop / exchange
  [[1,0,3,4,2,2],[4,3,2,1,0,7]], // casting line / fabrication
]
const strike=metal.stripe(0xb59357),porcelain=metal.stripe(0xbcbca8)
const joint=metal.grate(0x484c4d)

// The silhouette cuts on foundations and load shoulders are permanent.
// Reserve the small corner radii on bolts and brackets for the approach.
function hardware(d:Yard):Yard {
  if(d.mid)return d
  const box:Yard['box']=(m,x,y,z,w,h,v,r=0)=>d.box(m,x,y,z,w,h,v,r<.069?0:r)
  return {...d,box}
}

// Dashes, drainage and wheel stops are outside both approach sweeps.
// Keep the full eight metres of transverse running room at the back.
function road(d:Yard,mode:number) {
  const {box,mid,fine}=d
  for(const [a,b] of [[-40.72,-5.41],[5.41,23.57],[30.83,40.72]]) {
    const n=Math.round((b-a)/4)
    for(let i=0;i<n;i++)box(porcelain,a+(b-a)*(i+.5)/n,.006,-47.93,2.11,.012,.145)
    box(d.dry?strike:porcelain,(a+b)*.5,.006,-51.512,b-a,.012,.138)
    if(!mid)continue
    for(let i=0;i<n;i++){
      const x=a+(b-a)*(i+.5)/n
      box(joint,x,.009,-43.497,1.672,.018,.362)
      if(fine)for(let k=-5;k<=5;k++)box(ink,x+k*.144,.021,-43.486,.067,.009,.275)
    }
  }
  for(const x of [-5.714,5.714,23.36,31.17]){
    const width=mode===3?.241:.137
    box(strike,x,.007,-33.324,width,.014,17.87)
    for(const z of [-26.32,-41.38]){
      const q=x+(x<0||x===23.36?-.548:.548)
      box(ink,q,.071,z,.468,.142,.574,.042)
      box(d.lip,q,.613,z,.237,1.124,.318,.051)
      box(mode===2?d.light:d.feature,q,1.017,z,.251,.137,.329)
      if(fine)box(d.alum,q,.822,z,.247,.062,.321)
    }
  }
}

function lines(d:Yard,x:number,half:number,mode:number) {
  for(const s of sides){
    const u=x+s*half
    d.box(porcelain,u,.006,-35.58,.129,.012,11.26)
    d.box(strike,u-s*.521,.008,-41.43,1.177,.016,.222)
    if(!d.mid)continue
    // Saw cuts flank the painted rail. Traction strips get wider as
    // the heavy trucks replace the passenger fleet on a haul route.
    for(let i=0;i<(mode===3?4:2);i++)
      d.box(joint,u+s*.347,.008,-40.878+i*.41,mode===3?.438:.284,.016,.183)
  }
}

// Local +Z points to the main street, so work faces look back down -Z.
// No geometry belongs to an adjacent ward. The terminal supplies the
// pavement and the illuminated route identifier above the public door.
export function forecourt(g:Works,theme:PortTheme,detail:number,purpose:number,mode:number,end:number) {
  const use=jobs[purpose]?.length?purpose:4
  const city=!!end, d=hardware(commandYard(g,theme,detail))
  const [truck,load,desk,reclaim,parked,model]=jobs[use][city?1:0]
  const bay=(i:number,draw:(q:Yard)=>void)=>{
    const start=d.t.rounds.length
    draw(hardware(inland(d,stall[i],-26.14)))
    for(let k=start;k<d.t.rounds.length;k++) {
      const [x,y,z]=d.t.rounds[k].at
      d.t.rounds[k].at=[stall[i]-x,y,-26.14-z]
    }
  }
  road(d,mode)
  lines(d,stall[truck],use===1?2.371:2.039,mode)
  lines(d,stall[parked],1.838,mode)
  bay(desk,q=>dispatch(q,use,mode,city))
  bay(truck,q=>use===1&&!city?sightLine(q):gantry(q,use,city))
  bay(load,q=>freight(q,use,city))
  bay(reclaim,q=>returns(q,use,city))
  const item=(role:'tug'|'shore'|'air',x:number,z:number,heading=-1)=>{
    park(g,x,z,heading,w=>{
      if(d.fine)({tug,shore,air})[role].draw(w,theme,false)
      else serviceItem(finishedWorks(w,theme,'terminal-'+role),theme,detail,role)
    })
  }

  const truckZ=use===1&&!city?-34.98:city?-35.94:use===5?-35.28:-33.64
  park(g,stall[truck],truckZ,city&&use!==2?1:-1,w=>{
    atRest(finishedWorks(w,theme,'terminal-service'),v=>{
      if(model<6)fleet(v,theme,model,detail)
      else campFleet(v,theme,model-6,detail)
    })
  })
  if(use===6){
    // The bench opens on the right-hand side of the workshop carrier.
    const hand=city?1:-1
    item('air',stall[truck]+hand*3.127,truckZ+1.906,hand)
  }
  const x=stall[parked]
  if(use===4||use===7||use===2&&city){
    // The two sets of brass contacts compress against opposite sides
    // of a sealed 53 mm interposer. Its lip closes around both sockets.
    const z=city?-36.71:-32.51
    item('tug',x,z)
    item('shore',x,z+2.043)
    d.t.pipe(ink,[x,linkHeight,z+1.47],[x,linkHeight,z+1.523],.123,14)
    d.t.band(d.feature,[x,linkHeight,z+1.4965],-.046,.046,.146,.115,.006,16,
      [[0,0,1],[1,0,0],[0,1,0]])
  }else{
    // Leave a spare marked bay with a battery head or striped stop.
    for(const s of sides){
      const a=x+s*.849
      d.box(ink,a,.104,-30.861,1.107,.208,.486,.043)
      d.box(strike,a,.197,-30.863,.634,.064,.429,.021)
    }
    if(!city&&use===1||city&&use===6)
      park(g,x,-35.892,1,w=>atRest(finishedWorks(w,theme,'terminal-pool'),
        v=>fleet(v,theme,city?0:3,detail)))
    else item('shore',x,-29.55)
  }
}
