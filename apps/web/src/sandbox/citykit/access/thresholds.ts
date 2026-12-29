import { finish } from '../../frontage/stock'
import type { Plan } from '../../frontage/inlay'
import { course } from '../../urban/pavement/finish'
import type { Lines } from '../../urban/pavement/lines'
import { mix, palette, way, type Paint } from '../../urban/pavement/surface'
import type { Driveway } from '../garages/plan'
import type { GroundLot, Path } from './routes'

// All colours are stamps in one cut pavement. Longitudinal tyre tracks
// and the threshold channel replace the host surface even at grazing
// angles. The kerb returns its entire height to zero at the wheel path.
function apron(d:Lines,p:Paint,start:Plan,end:Plan,gate:Path) {
  const r=gate.half,l=Math.hypot(end[0]-start[0],end[1]-start[1])
  const x=(end[0]-start[0])/l,z=(end[1]-start[1])/l
  const point=(a:number,b:number):Plan=>[start[0]+b*x+a*z,start[1]+b*z-a*x]
  const flare=Math.min(.72,.35*l),bend=l-Math.min(2.23,.6*l)
  const pad=gate.source==='garage', freight=gate.source==='post'
  const boundary=mix(p.asphalt,p.paver,.31)
  d.cut([point(-r,0),point(r,0),point(r,bend+.01),point(-r,bend+.01)],boundary,course.traffic)
  d.cut([point(-r,bend),point(r,bend),point(r+flare,l),point(-r-flare,l)],boundary,course.traffic)
  const ice=p===palette('ice'),dry=p===palette('badlands')
  const code=Math.imul(gate.address+31,0x45d9f3b)>>>0
  const bendOut=code&1?1:-1
  // Fine silt is swept into the gutters by trailers. In the wetter
  // district the water line darkens inside the paint where tyres miss.
  if(!ice&&l>1.7){
    const s=(code&4)?1:-1
    const stain=mix(boundary,dry?0xa7734d:0x283631,dry?.38:.41)
    const slope=Math.min(.92,.5*bend),wide=dry?.52:.35
    d.cut([point((r-.14)*s,.09),point((r-wide)*s,slope*.61),
      point((r-.214)*s,bend+.12),point((r-.14)*s,bend)],stain,course.traffic)
    d.cut([point((r-.127)*s,bend),point((r-.201)*s,bend),
      point((r+flare-.337)*s,l),point((r+flare-.094)*s,l)],
      mix(stain,p.seam,.14),course.traffic)
  }
  const targets=pad?[-2.61,3.41]:r>3.42?[-r*.5,r*.5]:[0]
  for(const a of targets)for(const s of [-1,1]){
    const u=a+s*(freight?1.01:.812)
    const off=(a?Math.sign(a):bendOut)*Math.min(.34,.15*(l-bend),.84*flare)
    // Set contact at three sections. Both tyres share the heading,
    // but only the loaded outer tyre scours the extra trailing patch.
    const width=freight?.229:ice?.133:.175
    const shade=mix(boundary,p.track,ice?.57:dry?.8:.94)
    d.stroke(point(u,0),point(u,bend),2*width,shade,course.polish)
    d.cut([point(u-width,bend),point(u+width,bend),
      point(u+off+width*1.27,l),point(u+off-width*1.27,l)],shade,course.polish)
    if(!ice&&Math.sign(off)===s&&l>2.8){
      const inset=u+s*.046
      d.cut([point(inset-.039,bend*.52),point(inset+.044,bend*.52),
        point(inset+.073,bend),point(inset-.067,bend)],
        mix(shade,p.seam,.25),course.polish)
    }
  }
  for(const s of [-1,1]){
    const q=(r-.123)*s
    d.stroke(point(q,0),point(q,bend),.105,p.paint,finish.paint)
    d.stroke(point(q,bend-.006),point(q+s*flare,l),.106,p.paint,finish.paint)
  }
  const cut=Math.min(.52,.21*l)
  d.stroke(point(.101-r,cut),point(r-.101,cut),.223,p.seam,finish.drainage)
  if(l>.98&&(pad||freight)){
    // Slotted threshold catchment between two steel trims. Use the
    // existing grate shader for the field. Keep keys at the panel
    // joints and the heated Frost cap entirely flush with the track.
    for(const a of [-1,1]){
      const z=cut+a*.085
      d.stroke(point(.117-r,z),point(r-.117,z),ice?.038:.024,
        mix(p.shade,p.walk,ice?.4:.29),finish.extrusion)
    }
    const n=pad?4:2
    for(let i=1;i<n;i++){
      const x=(r-.113)*(i*2/n-1)
      d.stroke(point(x,cut-.097),point(x,cut+.097),ice?.113:.071,p.shade,finish.extrusion)
      d.stroke(point(x,cut-.055),point(x,cut+.055),.033,ice?p.trim:p.seam,finish.machined)
    }
  }
  if(pad){
    // The short line stops before the rotary bay. A solid double bar
    // protects people crossing the exit as it meets the public pavement.
    d.stroke(point(.472,cut+.16),point(.472,l-.56),.123,p.caution,finish.paint)
    for(const a of [-.071,.071])
      d.stroke(point(-r+.37,l-.813+a),point(.217,l-.813+a),.081,p.paint,finish.paint)
  }
  if(freight||pad)for(const s of [-1,1])
    d.stroke(point((r-.252)*s,cut),point((r-.252)*s,cut+.21),.15,p.caution,course.stud)
}

function footway(d:Lines,p:Paint,points:Plan[],gate:Path){
  const r=gate.half,shade=gate.kind==='door'?mix(p.paver,p.walk,.69):p.walk
  const start=points[0],q=points[1]
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=Math.sign(b[0]-a[0]),dz=Math.sign(b[1]-a[1])
    const head:Plan=i===1?a:[a[0]-dx*r,a[1]-dz*r]
    const toe:Plan=i===points.length-1?b:[b[0]+dx*r,b[1]+dz*r]
    d.stroke(head,toe,2*r,shade,finish.nonslip)
    if(Math.hypot(a[0]-b[0],a[1]-b[1])>7){
      // A single flush guidance strip continues through the inter-house
      // cut. It needs no raised bollard or additional text in the lane.
      const offset=r-.18
      d.stroke([a[0]+dz*offset,a[1]-dx*offset],[b[0]+dz*offset,b[1]-dx*offset],
        .103,p.trim,finish.extrusion)
    }
  }
  const depth=Math.hypot(q[0]-start[0],q[1]-start[1])
  if(depth<.48)return
  const s=(q[0]-start[0])/depth,c=(q[1]-start[1])/depth
  const at=(u:number,v:number):Plan=>[start[0]+u*c+v*s,start[1]-u*s+v*c]
  d.stroke(at(.04-r,.31),at(r-.04,.31),.16,p.seam,finish.drainage)
  const isService=gate.source==='post'||gate.source==='branch'
  if(isService||gate.kind==='walk'){
    const a=Math.min(1.1,r-.102)
    d.stroke(at(-a,.315),at(a,.315),.069,isService?p.lamp:p.trim,isService?finish.guide:course.stud)
  }
}

export function thresholdsAt(d:Lines,p:Paint,lots:readonly GroundLot[],dx:number,dz:number){
  const drives:Driveway[]=[]
  for(const h of lots){
    if(!h.paths)continue
    for(const path of h.paths){
      const points:Plan[]=path.steps.map(([a,b])=>[a*dx,b*dz])
      const [x,z]=points[0]
      if(x<0||z<0)continue
      if(path.kind!=='drive')footway(d,p,points,path)
      else{
        apron(d,p,points[0],points[1],path)
        if(points[1][1]===way)drives.push({x:dx*x,edge:z,side:dz>0?1:-1,
          half:path.half+(path.source==='garage'?.81:.79)})
      }
    }
  }
  return drives
}
