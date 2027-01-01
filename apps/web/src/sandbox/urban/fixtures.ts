import { Kindling, EMBER, candelaOf } from '../light/embers'
import type { Lamp } from '../port/kit'

export type Fixtures = { rows: Float32Array, display: boolean }

type Stream = ArrayLike<number> | null
type Geometry = {
  position: Stream
  normal: Stream
  color: Stream
  indices: Stream
  uv: Stream
}

/** Read the final, metric vertex streams in draw order. Live terminal
 * sections have no road optics. Other drawings use their installed name
 * to distinguish those optics from ordinary illuminated panels. */
export function surveyFixtures(
  { position: p, normal: n, color: paint, indices: idx, uv }: Geometry,
  face: Stream | undefined,
  fittings: readonly Lamp[],
  name = '',
): Fixtures {
  let display=false
  const panels=new Kindling(4.8)
  const mast=name?.includes('street lantern')
  const lateral=name?.includes('street lantern flood/')
  const approach=mast&&name.includes('A1 street lantern approach/')
  const portal=/Interurban A1 (toll|security)\//.test(name)
  const rows:number[]=[]
  if(p&&n&&face&&paint&&idx){
    for(let i=0;i<idx.length;i+=3){
      const k=idx[i]*4
      if(face[k+2]!==70){
        // Cheap reject during the existing stock pass. The glazing reader
        // validates all four corners and the exact display zone once.
        if(!display&&uv&&face[k+2]===71&&Math.abs(uv[k/2]+7)<.5&&
          uv[k/2+1]>7&&uv[k/2+1]<10)display=true
        continue
      }
      const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3
      const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2]
      const vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2]
      const dot=n[a]*(uy*vz-uz*vy)+n[a+1]*(uz*vx-ux*vz)+n[a+2]*(ux*vy-uy*vx)
      if(Math.abs(dot)<.00008)continue
      const rgb:[number,number,number]=[paint[k],paint[k+1],paint[k+2]]
      // Each lantern optic is an indexed quad. Read the two triangles
      // as a single aperture so a grid seam cannot bisect the lamp, or
      // combine the kerb lamp with the longer throw over the roadway.
      if((mast||(portal&&Math.abs(dot)>.65&&p[a+1]>5.5))&&n[a+1]<-.99&&idx[i]===idx[i+3]){
        const far=idx[i+1]===idx[i+4]||idx[i+1]===idx[i+5]?b:c
        const x=(p[a]+p[far])*.5,y=(p[a+1]+p[far+1])*.5,z=(p[a+2]+p[far+2])*.5
        const area=Math.abs(dot),side=z<0
        // Wide-beam lanterns reduce drive current at the lower mounting
        // height. Aim the outboard optic up the lane and the low one
        // back over the footway. The shield cuts off light above it.
        // The low A1 banks work in pairs. Direct the outer light
        // in from the parapet, the inner out from the central rail.
        // Use the emitter height and surveyed wheel tracks for the aim.
        const cap=(approach?217:side?135:167)*y*y
        const cd=cap*(1-Math.exp(-area*(approach?24000:side?17800:32700)/cap))
        const reach=approach?(side?-1:1)*(Math.abs(z)>7?9.9:4.5)-z:0
        const forward=approach?reach/Math.hypot(reach,y-.092):side?-.28:lateral?.304:z>3?.247:.054
        const r=rgb[0]**2.2,g=rgb[1]**2.2,blue=rgb[2]**2.2
        const scale=1/Math.max(.005,.2126*r+.7152*g+.0722*blue)
        rows.push(x,y-.092,z,cd,r*scale,g*scale,blue*scale,
          Math.sqrt(area/Math.PI),0,-Math.sqrt(1-forward*forward),forward,lateral?-2:-1)
        i+=3
        continue
      }
      // A backlit panel many metres wide is not a concentrated arc lamp.
      const power=dot===0?0:Math.min(1,Math.max(...rgb))**2
      panels.add(p,a,dot>0?b:c,dot>0?c:b,rgb,(n[a+1]<-.52?16200:2150)*power)
    }
  }
  // The haze pass reserves radii below 13 cm for point markers with no
  // visible housing. A long, narrow diffuser can have a tiny equivalent
  // area. Its core is already drawn on the panel, behind the light sample.
  // Give such lights the extended-source fade without changing flux.
  const panelFloor=.131
  const bright=panels.take()
  for(let i=0;i<bright.length;i+=EMBER){
    const power=bright[i+3]
    if(power<12)continue
    const radius=Math.max(panelFloor,bright[i+7]),nx=bright[i+8],ny=bright[i+9],nz=bright[i+10]
    rows.push(bright[i]+nx*.074,bright[i+1]+ny*.074,bright[i+2]+nz*.074,
      14600*(1-Math.exp(-power/14600)),bright[i+4],bright[i+5],bright[i+6],radius,nx,ny,nz,0)
  }
  for(const {at,color,size,mode=0} of fittings){
    const r=((color>>16&255)/255)**2.2,g=((color>>8&255)/255)**2.2,b=((color&255)/255)**2.2
    const norm=1/Math.max(.005,.2126*r+.7152*g+.0722*b)
    const power=Math.min(14800,candelaOf(size))
    rows.push(...at,power*(mode<0?1:4),r*norm,g*norm,b*norm,mode<0?panelFloor:.12,0,mode<0?-.91:0,0,Math.max(mode,0))
  }
  return { rows: Float32Array.from(rows), display }
}
