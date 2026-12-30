/**
 * The near survey has a fourth page. Solid texels hold the building
 * height and the areas of the openings visible from four directions,
 * separating the first two floors from the upper storeys. Open texels
 * hold distances to the first visible wall in those four directions.
 * Both are unfiltered integer records. The other three height pages
 * retain their original metric encoding and bilinear filtering.
 */
export const shut = 0x80000000
export const reach = 22

type Study = { slot:number, width:number, depth:number, height:number }
type Drawing = (family:number,variant:number,width:number,depth:number,height:number)=>Study
type Sides = { shop:number[], rooms:number[] }
type Exposure = Sides & { sections:Sides[] }
const sides = ():Sides => ({shop:[],rooms:[]})

// Miter the transition between occupied strips without losing area at
// the two end walls. Two consecutive blank strips remain dark at the end.
function strip(a:number[], i:number, area:number) {
  return (.76*a[i]+.12*(a[Math.max(i-1,0)]+a[Math.min(i+1,3)]))/(255*area)
}

/** Read the four measured elevations made by urban/daylight/elevations.
 * Alpha is the unoccluded transparent part, after lintels, opaque parts
 * of blinds and frames. Never infer glazing from a stock or a family.
 * Include the blank pixels of a stepped or split lease in the mean. */
export function windows(paper:Uint8Array, size:number, study:Drawing) {
  // Four vertical bands. Compute the stride from the actual album so a
  // wider archive can add columns without moving the lighting sample.
  const stride = paper.length / (16*size), columns = stride/64
  const studies = new Map<number,Exposure>()
  return (type:number,width:number,depth:number,height:number) => {
    const saved = studies.get(type)
    if (saved) return saved
    const {slot} = study(type>>>2,type&3,width,depth,height)
    // Four lengths along each elevation keep the return at a corner
    // pharmacy separate from a loading door in the same wall. Rows on
    // a long, low hall are turned through 90° in the atlas.
    const {shop,rooms}=sides()
    const sections=Array.from({length:16},sides)
    const split = Math.min(.48, 9 / Math.max(1,height))
    for (let face=0; face<4; ++face) {
      const wide = (face & 1 ? depth : width)*2 > height
      // The 2px gutter is duplicated to accommodate mip filtering.
      const x0 = (slot%columns)*64 + (face&1)*32 + 2
      const z0 = size + Math.floor(slot/columns)*128 + (face>>1)*64 + 2
      const cut = Math.max(1, Math.round((wide ? 28 : 60)*split))
      const lower=[0,0,0,0], upper=[0,0,0,0]
      for (let v=0; v<60; ++v) {
        let k = 4*((z0+v)*stride+x0)+3
        for (let u=0; u<28; ++u,k+=4) {
          const bin = wide ? (v/15)|0 : (u/7)|0
          if ((wide ? u : v)<cut) lower[bin] += paper[k]
          else upper[bin] += paper[k]
        }
      }
      const area = cut*(wide ? 60 : 28)
      shop.push((lower[0]+lower[1]+lower[2]+lower[3])/(255*area))
      rooms.push((upper[0]+upper[1]+upper[2]+upper[3])/(255*(28*60-area)))
      for(let q=0;q<16;++q) {
        const j=face&1 ? q>>2 : q&3
        sections[q].shop.push(strip(lower,j,area*.25))
        sections[q].rooms.push(strip(upper,j,(28*60-area)*.25))
      }
    }
    const record = {shop,rooms,sections}
    studies.set(type,record)
    return record
  }
}

function lane(sides:Sides, cc:number, ss:number, a:number, b:number) {
  const rooms=cc*sides.rooms[a]+ss*sides.rooms[b]
  const shop=cc*sides.shop[a]+ss*sides.shop[b]
  return Math.min(7,Math.round(7*Math.sqrt(rooms))) | (Math.min(7,Math.round(7*Math.sqrt(shop)))<<3)
}

/** Rotate the measured exposures onto the survey axes. A view along +X
 * sees a building's -X wall before its +X wall. Face numbering in the
 * elevations is -Z,+X,+Z,-X. Squared cosines preserve a constant field.
 * Use a square root code so small shop apertures survive quantization. */
export function turnWindows(sides:Sides, c:number, s:number) {
  const x = c<0 ? 1 : 3, z = s<0 ? 2 : 0
  const r = s<0 ? 3 : 1, t = c<0 ? 2 : 0
  const cc=c*c, ss=s*s
  return lane(sides,cc,ss,x,z) | (lane(sides,cc,ss,x^2,z^2)<<6) |
    (lane(sides,cc,ss,t,r)<<12) | (lane(sides,cc,ss,t^2,r^2)<<18)
}

export function wall(windows:number, rise:number) {
  // The paired page already has the roof ASL to the decimetre. Recover
  // the actual lease floor from the rise, never from the foundation,
  // which can descend hundreds of metres into a hillside.
  return shut | (Math.min(127,Math.round(6*Math.sqrt(Math.max(0,rise))))<<24) | windows
}

function aperture(sheet:Uint8Array, k:number, lane:number) {
  if (sheet[k]<128) return 0
  return (((sheet[k+1]<<16) | (sheet[k+2]<<8) | sheet[k+3]) >>> (lane*6)) & 63
}

/** At the leading edge of an opening measure its uninterrupted lateral
 * reach. A narrow slit subtends less angle than a continuous curtain.
 * Reserve the high bit of R for solid records, leaving five bits for
 * distance in cells and two for the width class. */
function extent(sheet:Uint8Array, k:number, lane:number, i:number, across:number, width:number) {
  if (!aperture(sheet,k,lane)) return -1
  const left = i>=2 && aperture(sheet,k-across*2,lane)
  const right = i+2<width && aperture(sheet,k+across*2,lane)
  if (!left && !right) return 0
  if (!left || !right) return 32
  return i>=5 && i+5<width && aperture(sheet,k-across*5,lane) && aperture(sheet,k+across*5,lane) ? 96 : 64
}

function cast(sheet:Uint8Array, k:number, lane:number, stride:number, end:number, size:number) {
  if (size<0) return
  const limit=Math.min(end,reach)
  for (let d=1;d<=limit;d++) {
    k+=stride
    if (sheet[k]>=128) break
    sheet[k+lane]=size+d
  }
}

/** Emit from exposed, occupied edges only. In one contiguous pass this
 * reaches precisely the same cells as tracing four rays from every open
 * position. All walls terminate a run, even those with no apertures.
 * Since a wall cannot be crossed, two runs in one direction never
 * compete for a cell. Air records never set the high bit. */
export function* sightlines(sheet:Uint8Array, width:number) {
  const row=width*4
  for (let z=0;z<width;++z) {
    for (let x=0,k=z*row;x<width;++x,k+=4) {
      if (sheet[k]<128 || !(sheet[k+1]|sheet[k+2]|sheet[k+3])) continue
      if (x>0 && sheet[k-4]<128)
        cast(sheet,k,0,-4,x,extent(sheet,k,0,z,row,width))
      if (x+1<width && sheet[k+4]<128)
        cast(sheet,k,1,4,width-1-x,extent(sheet,k,1,z,row,width))
      if (z>0 && sheet[k-row]<128)
        cast(sheet,k,2,-row,z,extent(sheet,k,2,x,4,width))
      if (z+1<width && sheet[k+row]<128)
        cast(sheet,k,3,row,width-1-z,extent(sheet,k,3,x,4,width))
    }
    if ((z&15)===15) yield
  }
}
