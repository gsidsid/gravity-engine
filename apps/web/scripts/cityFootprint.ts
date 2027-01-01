import { gunzipSync } from 'node:zlib'
import { address, building, type Capital } from '../src/sandbox/urban/chart.ts'
import { districtSize, districtExtent, districtCore } from '../src/sandbox/aloft/districtPlans.ts'
import { unpackRoads } from '../src/sandbox/simulation/roadEncoding.ts'

type District = {
  capital: Capital
  urban?: number[][]
  stationLots?: number[][]
  stationBoxes?: number[][]
}

// Sample parcels in the tangent plane used by offsetOn, with a dense
// centre for arrivals. Store both hard surface cover and height weighted by
// the actual roof footprint. Mips aggregate both linear quantities without
// averaging a roof height into the neighbouring empty ground.
export function footprint(town: District, roads: Float64Array, size = districtSize, extent = districtExtent, core = districtCore) {
  if (!(Number.isSafeInteger(size) && size > 1 && extent > 0 && core > 0) || roads.length % 9)
    throw new Error('Invalid district survey')
  const half = size / 2
  const scale = half / Math.asinh(extent / core)
  const chart = (x: number) => half + scale * Math.asinh(x / core)
  const at = new Float64Array(size), pitch = new Float64Array(size)
  for (let i = 0; i < size; i++) {
    const a = (i + .5 - half) / scale
    at[i] = core * Math.sinh(a)
    pitch[i] = core * Math.cosh(a) / scale
  }
  const paved = new Float32Array(size * size)
  const height = new Float32Array(size * size)
  // Each edge has a one-cell transition. For things smaller than a pixel,
  // splat their true area bilinearly so a pencil tower or narrow road still
  // contributes without filling the entire pixel.
  function rect(x:number, z:number, u:number, v:number, c:number, s:number, cover:number, h=0) {
    if (!(u>0 && v>0 && Number.isFinite(x+z+u+v+c+s+h))) return
    const dx = Math.abs(c)*u + Math.abs(s)*v
    const dz = Math.abs(c)*v + Math.abs(s)*u
    const left = Math.max(0, Math.floor(chart(x-dx)-.5))
    const right = Math.min(size-1, Math.floor(chart(x+dx)+.5))
    const top = Math.max(0, Math.floor(chart(z-dz)-.5))
    const bottom = Math.min(size-1, Math.floor(chart(z+dz)+.5))
    if (right<left || bottom<top) return
    const roof = Math.min(1, .18+h/280)
    if (dx<.5*pitch[left] && dz<.5*pitch[top]) {
      const px=chart(x)-.5, pz=chart(z)-.5
      for (let j=top;j<=bottom;j++) for (let i=left;i<=right;i++) {
        const f=4*u*v*Math.max(0,1-Math.abs(px-i))*Math.max(0,1-Math.abs(pz-j))/(pitch[i]*pitch[j])
        const k=j*size+i
        paved[k]+=cover*f
        if(h>0)height[k]+=roof*f
      }
      return
    }
    for(let j=top;j<=bottom;j++) for (let i=left;i<=right;i++){
      const a=at[i]-x, b=at[j]-z
      const du=u-Math.abs(a*c-b*s), dv=v-Math.abs(a*s+b*c)
      const w=Math.abs(c)*pitch[i]+Math.abs(s)*pitch[j]
      const d=Math.abs(s)*pitch[i]+Math.abs(c)*pitch[j]
      if(du<=-.5*w || dv<=-.5*d)continue
      const f=Math.min(1,2*u/w,.5+du/w)*Math.min(1,2*v/d,.5+dv/d)
      const k=j*size+i
      paved[k]+=cover*f
      if(h>0)height[k]+=roof*f
    }
  }
  function structure([x,z,u,v,,h,c,s]:number[]) {
    rect(x,z,u,v,c,s,.78,h)
  }
  for(const w of town.capital.wards) {
    // The open area between houses keeps the colour and seasonal cover of
    // its region. The raised parcels, streets and roofs contribute separately.
    rect(w[0],w[1],w[2],w[3],w[6],w[7],.18)
    for(let i=w[8];i<w[8]+w[9];i++)structure(building(w,address(town.capital,i)))
  }
  for(const lots of [town.urban,town.stationLots,town.stationBoxes])
    for(const lot of lots??[])structure(lot)
  for(let i=0;i<roads.length;i+=9){
    const dx=roads[i+2]-roads[i], dz=roads[i+3]-roads[i+1], length=Math.hypot(dx,dz)
    if(!length)continue
    // Split long diagonal segments to bound their raster work.
    const pieces=Math.ceil(length/480)
    for(let j=0;j<pieces;j++){
      const t=(j+.5)/pieces
      rect(roads[i]+t*dx,roads[i+1]+t*dz,length/(2*pieces),(roads[i+4]+roads[i+5])/2,dx/length,-dz/length,.72)
    }
  }
  const pixels = new Uint8Array(2*size*size)
  for(let i=0;i<paved.length;i++) {
    pixels[2*i]=Math.round(255*Math.min(1,paved[i]))
    pixels[2*i+1]=Math.round(255*Math.min(1,height[i]))
  }
  return pixels
}

export function districtPixels(archive: Buffer, streets: Buffer) {
  // The first four bytes give the end of the planner's JSON header.
  // Collision records after it have no bearing on the visible surface.
  const bytes = gunzipSync(archive)
  const end = bytes.readUInt32LE(0)
  if(end<4||end>bytes.length)throw Error('Missing city header')
  const [format,,,,town] = JSON.parse(bytes.toString('utf8',4,end))
  // All four revisions put the surface parcels in the fifth header field.
  // Contact records after the header belong to the versioned physics reader.
  if (![1, 2, 3, 4].includes(format) || !town?.capital?.wards?.length)
    throw Error('Unsupported city survey')
  return footprint(town,unpackRoads(gunzipSync(streets)))
}

// Average in linear space, before compression. The short and tall
// buildings in an orbital texel retain their footprint and shadow mass.
export function districtMip(pixels:Uint8Array, size=districtSize) {
  if (!Number.isInteger(size) || size<4 || size%4 || pixels.length!==2*size*size)
    throw new Error('Wrong district footprint dimensions')
  const small = new Uint8Array(pixels.length/16)
  for(let z=0,k=0;z<size;z+=4) for(let x=0;x<size;x+=4){
    let cover=0, roof=0
    for(let j=0;j<4;j++){
      const i=2*((z+j)*size+x)
      cover+=pixels[i]+pixels[i+2]+pixels[i+4]+pixels[i+6]
      roof+=pixels[i+1]+pixels[i+3]+pixels[i+5]+pixels[i+7]
    }
    small[k++]=Math.round(cover/16)
    small[k++]=Math.round(roof/16)
  }
  return small
}
