import type { PortTheme } from '../../berths/reserve'
import type { UrbanLot } from '../../simulation/sites'
import { address, building, type Capital } from '../../urban/chart'

export type Aperture = [left: number, right: number, z: number, drop: number]
export type Poster = [x: number, y: number, z: number, width: number, height: number]
export type Commission = {
  lot: UrbanLot
  row: number
  phase: number
  aperture: Aperture
  scale: number
}

// Blanks in the inhabited elevations, between the banks of windows and
// outside the finned intakes. z is the face of the stone, never the glass.
// The skyline tower already has three housings in the architecture.
export const posters: Record<number, Poster[]> = {
  46: [[-56,338,-120,39,15]],
  47: [[-82,121,-91,43,18]],
  48: [[0,110,-78,36,143]],
  49: [[0,319,-114,31,123], [0,497,-114,124,51]],
  50: [[-137,94,-119,22,88]],
  51: [[0,145,-101,39,158]],
}

// Left and right picks on each citadel's paired obstruction posts.
// The light is non-solid. No extra tower or pad above the flight survey.
const posts: Record<number, [number,number,number]> = {
  46: [-31,-63,64],
  47: [-82,-39,29],
  48: [-55,-42,78],
  49: [0,-56,64],
  50: [0,-85,97],
  51: [0,-59,111],
}

// Centres of the solid drive bays beside the actual plant discharge
// openings. Their number and position change with the climate. Retain a
// small aperture on each, clear of the louvres right down to LOD 0.
type Pair = [number,number,number]
const drives: Record<number, [Pair,Pair,Pair]> = {
  58: [[-20.84,5.35,-8.4],[-18.61,4.84,-8.3],[-20.84,5.35,-8.45]],
  61: [[-11.74,-4.25,3.75],[-23.72,6.03,1.02],[-11.74,-4.25,3.7]],
  63: [[-7.16,.24,-.42],[-18.92,10.32,-2.97],[-7.16,.24,-.47]],
  65: [[-47.7,-40.21,-10.42],[-59.66,-29.96,-10.32],[-47.7,-40.21,-10.46]],
  66: [[-54.13,-17.76,-9.82],[-51.1,-18.41,-8.84],[-54.13,-17.76,-9.82]],
  67: [[-10.87,-4.15,3.07],[-20.88,4.42,1.22],[-10.87,-4.15,3.07]],
}

export function socket(lot: UrbanLot, theme: PortTheme): Aperture {
  const f=lot[8]
  if(f===5||f===6){
    const x=(f===5?1:-1)*.255*lot[2]
    return [x-.63,x+.63,0,1.8]
  }
  if(posts[f]){
    const [x,z,w]=posts[f]
    return [x-w,x+w,z,0]
  }
  return [...drives[f][theme==='ice'?1:theme==='badlands'?2:0],0]
}

export function station(lot:UrbanLot, u:number, y:number, v:number):[number,number,number] {
  const [x,z,,,base,,c,s]=lot
  return [x+u*c+v*s,base+y,z-u*s+v*c]
}

function room(city:Capital, lot: UrbanLot, aperture:Aperture, scale:number) {
  const [l,r,v]=aperture
  const [x,y,z]=station(lot,(l+r)*.5,lot[5],v)
  // Swept envelope under a full turn, plus the sloping light shafts.
  const radius=Math.max(61*scale,(r-l)*.5)+10
  const gate=city.gate
  if(gate) {
    const dx=x-gate[0],dz=z-gate[1]
    const across=dx*gate[4]-dz*gate[5],along=dx*gate[5]+dz*gate[4]
    if(Math.abs(across)<540+radius && along> -620-radius && along<1900+radius)return false
  }
  // Work from the local ward survey. Expanding the full flight charts
  // would also visit every train, motorway and cableway on each trial.
  const wards=city.wards
  for(let k=0;k<wards.length;k++) {
    const w=wards[k]
    const range=radius+w[2]+w[3]
    if(Math.abs(w[0]-x)>range||Math.abs(w[1]-z)>range)continue
    for(let i=w[8],end=i+w[9];i<end;i++){
      const [east,south,u,d,base,h,c,s]=building(w,address(city,i))
      if(base+h<y-4||base>y+116*scale+20)continue
      if(east===lot[0]&&south===lot[1]&&base===lot[4]&&h===lot[5])continue
      const dx=x-east,dz=z-south
      const a=Math.max(0,Math.abs(dx*c-dz*s)-u),b=Math.max(0,Math.abs(dx*s+dz*c)-d)
      if(a*a+b*b<radius*radius)return false
    }
  }
  for(const q of city.quays)if(Math.hypot(x-q[0],z-q[1])<425+radius)return false
  for(const b of city.basins)if(Math.hypot(x-b[0],z-b[1])<365+radius)return false
  return true
}

export function* commissions(towers:UrbanLot[],theme:PortTheme,city?:Capital):Generator<void,Commission[]> {
  const lots=towers.filter(t=>t[8]===5||t[8]===6?t[5]>=270:!!(posts[t[8]]||drives[t[8]]))
  if(!lots.length)return []
  const [east,south]=city?.gate??lots[0]
  const distance=(lot:UrbanLot)=>Math.hypot(lot[0]-east,lot[1]-south)
  const ranked=lots.map(lot=>({lot,priority:lot[8]<9?-1:distance(lot)-(posts[lot[8]]?810:0)-.67*lot[5]}))
  ranked.sort((a,b)=>a.priority-b.priority||a.lot[0]-b.lot[0]||a.lot[1]-b.lot[1])
  // One edition of each model per city. Reserve three different products
  // for the inner skyline, then open out along unrelated approach angles.
  const editions=theme==='alpine'?[0,1,2,4,3,5]:theme==='ice'?[1,3,5,0,2,4]:[2,4,0,5,1,3]
  const chosen:Commission[]=[]
  const signs:Commission[]=[]
  const families=new Set<number>()
  for(const {lot} of ranked){
    const [x,z,,,,h,,,f]=lot
    const label=f<9||!!posts[f]
    if(!label&&(chosen.length>=editions.length||families.has(f)))continue
    const aperture=socket(lot,theme)
    const phase=((Math.imul(Math.round(x),0x85ebca6b)^Math.imul(Math.round(z),0xc2b2ae35))>>>0)/4294967296
    const item={lot,aperture,scale:0,row:f<9?editions[0]:(f+3)%6,phase}
    if(label)signs.push(item)
    if(chosen.length>=editions.length||families.has(f)||distance(lot)>9300)continue
    if(chosen.some(t=>Math.hypot(x-t.lot[0],z-t.lot[1])<1180))continue
    const scale=Math.min(2.24,1.13+h*.00158)
    if(city){
      yield
      if(!room(city,lot,aperture,scale))continue
    }
    item.scale=scale
    item.row=editions[chosen.length]
    chosen.push(item)
    families.add(f)
    if(!label)signs.push(item)
  }
  return signs
}
