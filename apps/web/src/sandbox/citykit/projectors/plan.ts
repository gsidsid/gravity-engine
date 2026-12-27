import type { StationBox } from '../../simulation/sites'
import type { Capital } from '../../urban/chart'
import { type Plaza, type Projector, plazaPlan, stock } from './survey.ts'

export type Brand = Projector['id']
export type Skin = 'stone' | 'stanchion' | 'armour' | 'lining' | 'band' | 'jacket'
/** Height, half width, half depth, diagonal cut. */
export type Gauge = [number, number, number, number]
export type Casting = { x: number; z: number; m: Skin; rings: Gauge[] }
export const sides = [-1, 1]
export const street = 22
export const carriage = 37.4
export const wheel = 43.4
export const parapet = 50.78
export const stop = Math.PI * .25
export const axle = Math.PI * 1.25
export const stopRadius = carriage
export const curbs = 48
// The cast guard stops inside each cabinet cheek. Keep a two-metre
// walking line on the inner side, including past the signal posts.
export function guard(i:number) {
  const pitch=2*Math.PI/curbs
  const cut=Math.asin(2.22/parapet)
  const a=i*pitch+(i%6===3?cut:0)
  const b=(i+1)*pitch-(i%6===2?cut:0)
  return { angle:(a+b)*.5, radius:parapet*Math.cos((b-a)*.5), halfWidth:parapet*Math.sin((b-a)*.5) }
}
export const braces = [
  [.61,65.19,12.39,53.41,12.19],
  [.54,62.97,12.96,75.39,12.65],
] as const

// The actual shop sections are shared by fabrication and the surface
// survey. Openings through the transfer storey stay unoccupied.
export function castings(id: Brand): Casting[] {
  const out: Casting[] = []
  const add = (x: number, z: number, m: Skin, ...rings: Gauge[]) => out.push({ x, z, m, rings })
  for (const a of sides) for (const b of sides) {
    add(a * 30.5, b * 28.5, 'stone',
      [0, 16.5, 13.5, 3.1], [1.8, 16.5, 13.5, 3.1], [2.7, 15.6, 12.6, 2.57],
      [14.7, 15.6, 12.6, 2.57], [16.32, 17.22, 14.22, 3.52], [18.2, 17.22, 14.22, 3.52])
  }
  add(0, 0, 'lining', [17.8, 49.4, 49.4, 28.96], [19.67, 51.27, 51.27, 30.05], [20.22, 51.27, 51.27, 30.05])
  add(0, 0, 'stone', [20.22, 52, 52, 30.46], [street, 52, 52, 30.46])
  if (id === 'serevin') {
    // Stepped warm travertine and a slender light well. Each stone fin
    // has a long straight arris, one splay and a copper-lined rebate.
    add(0, 0, 'stone', [22, 27.8, 27.8, 15.8], [24.7, 27.8, 27.8, 15.8], [30.6, 21.9, 21.9, 12.3])
    add(0, 0, 'lining', [30.6, 20.6, 20.6, 11.9], [34.1, 20.6, 20.6, 11.9])
    add(0, 0, 'band', [34.1, 21.3, 21.3, 12.3], [34.8, 21.3, 21.3, 12.3])
    add(0, 0, 'lining', [34.8, 14.8, 14.8, 6.3], [89.5, 14.8, 14.8, 6.3])
    for (const a of sides) for (const b of sides) {
      add(a * 17.15, b * 8, 'jacket',
        [34.69, 5.5, 5.57, 1.81], [43.06, 5.5, 5.57, 1.81], [44.74, 3.82, 5.57, 1.38],
        [84.85, 3.82, 5.57, 1.38], [87.75, 3.82, 2.67, 1.12], [94.4, 3.82, 2.67, 1.12])
    }
    for (const a of sides)
      add(0, a * 16.19, 'stone', [34.66, 8.33, 4.56, 1.34], [64.05, 8.33, 4.56, 1.34],
        [68.7, 3.68, 4.56, 1.11], [84.89, 3.68, 4.56, 1.11], [87.9, 3.68, 1.55, .87])
    add(0, 0, 'armour', [89.5, 14.9, 14.9, 8.54], [91.35, 16.75, 16.75, 9.75], [94.6, 16.75, 16.75, 9.75])
    add(0, 0, 'band', [94.6, 16.34, 16.34, 9.54], [95.48, 16.34, 16.34, 9.54])
  } else if (id === 'tenrib') {
    // Exchange the lens cassette by pulling it out between the four
    // hoist ways. The black service spine is structurally independent.
    add(0, 0, 'stone', [22, 27.77, 27.77, 15.81], [25.65, 27.77, 27.77, 15.81],
      [29.1, 24.32, 24.32, 13.46], [38.55, 24.32, 24.32, 13.46])
    add(0, 0, 'lining', [38.55, 10.62, 10.62, 2.08], [90.55, 10.62, 10.62, 2.08])
    for (const a of sides) for (const b of sides) {
      add(a * 14.27, b * 14.27, 'stanchion', [38.48, 5.61, 5.61, 2.2],
        [48.12, 5.61, 5.61, 2.2], [49.03, 4.7, 4.7, 1.54],
        [80.04, 4.7, 4.7, 1.54], [81.2, 5.86, 5.86, 1.9], [90.66, 5.86, 5.86, 1.9])
    }
    add(0, 0, 'lining', [90.55, 21.51, 21.51, 4.63], [92.06, 23.02, 23.02, 5.35], [97.21, 23.02, 23.02, 5.35])
    add(0, 0, 'band', [97.21, 23.52, 23.52, 5.75], [101.42, 23.52, 23.52, 5.75])
    add(0, 0, 'armour', [101.42, 21.03, 21.03, 8.63], [105.82, 21.03, 21.03, 8.63],
      [108.81, 18.04, 18.04, 9.78], [109.48, 18.04, 18.04, 9.78])
  } else {
    // The defence aperture sits in a broken stack of blast shoulders,
    // with a recessed observation belt and two independent sponsons.
    add(0, 0, 'armour', [22, 27.88, 27.88, 15.7], [30.45, 27.88, 27.88, 15.7],
      [35.87, 22.46, 22.46, 11.2], [41.8, 22.46, 22.46, 11.2])
    add(0, 0, 'lining', [41.8, 20.6, 20.6, 9.6], [45.91, 20.6, 20.6, 9.6])
    add(0, 0, 'stanchion', [45.91, 22.2, 22.2, 10.55], [57.3, 22.2, 22.2, 10.55],
      [62.2, 17.3, 17.3, 7.7], [77.84, 17.3, 17.3, 7.7])
    for (const a of sides) add(a * 19.64, 0, 'armour',
      [53.45, 3.12, 8.15, 1.92], [56.74, 6.41, 11.44, 3.5],
      [76.6, 6.41, 11.44, 3.5], [80.36, 2.65, 7.68, 1.77])
    add(0, 0, 'band', [77.84, 17.29, 17.29, 8], [79.04, 17.29, 17.29, 8])
    add(0, 0, 'lining', [79.04, 17, 17, 8.21], [83.73, 17, 17, 8.21])
    add(0, 0, 'armour', [83.73, 18, 18, 9.1], [86.97, 21.24, 21.24, 10.76],
      [93.63, 21.24, 21.24, 10.76], [97.93, 16.94, 16.94, 9.22], [103.48, 16.94, 16.94, 9.22])
  }
  return out
}

type Survey = { box: StationBox; polygon?: number[][] }
const octagon = (u: number, v: number, k: number) => [
  [u, v-k], [u-k, v], [-u+k, v], [-u, v-k], [-u, -v+k], [-u+k, -v], [u-k, -v], [u, -v+k],
]
export function* plazaBoxes(p: Plaza): Generator<Survey> {
  const box = (a: number, b: number, u: number, v: number, y: number, h: number, turn = 0): StationBox => {
    const c = Math.cos(turn), s = Math.sin(turn)
    return [p.x + a*p.c + b*p.s, p.z - a*p.s + b*p.c, u, v, p.base+y, h, p.c*c-p.s*s, p.s*c+p.c*s]
  }
  for (const {x, z, rings} of castings(p.id)) {
    for (let i=1;i<rings.length;i++) {
      const [low,a,b,d] = rings[i-1], [high,e,f,j] = rings[i]
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(a-e), Math.abs(b-f)) / 1.6))
      for (let q=0;q<n;q++) {
        const t = e+f>a+b ? (q+1)/n : q/n
        const u=a+(e-a)*t, v=b+(f-b)*t, cut=d+(j-d)*t
        const h=(high-low)/n
        yield {box:box(x,z,u,v,low+q*h,h),polygon:octagon(u,v,cut)}
      }
    }
  }
  for (const a of sides) for (const b of sides) {
    yield {box:box(a*30.5,b*15.29,10.52,.77,1.35,13.22)}
    yield {box:box(a*30.5,b*41.38,11.85,.46,4.52,8.9)}
    yield {box:box(a*14.21,b*28.5,.99,10.53,6.07,7.43)}
    yield {box:box(a*46.66,b*28.5,.88,10.31,2.01,12.84)}
    yield {box:box(a*41.81,b*37.27,4.45,1.72,18.2,2.29,Math.atan2(a,b))}
  }
  for(let i=0;i<8;i++){
    const a=(i+.5)*Math.PI/4
    yield {box:box(51.88*Math.sin(a),51.88*Math.cos(a),2.68,1.29,22,1.63,a)}
  }
  for (let i=0;i<4;i++) {
    const a=i*Math.PI*.5
    const c=Math.cos(a),s=Math.sin(a)
    const local=(x:number,y:number,z:number,u:number,h:number,v:number)=>({
      box:box(c*x+s*z,c*z-s*x,u*.5,v*.5,y-h*.5,h,a),
    })
    yield {box:box(27.33*Math.sin(a),27.33*Math.cos(a),8.92,3.29,street,5.74,a),polygon:octagon(8.92,3.29,.86)}
    yield local(-3.47,24.59,47.586,.63,5.22,.77)
    yield local(-3.59,26.48,47.586,.99,1.99,1.02)
    if(p.id==='vaulsh'&&!(i%2)){
      yield local(0,70.67,17.44,14.66,12.35,.88)
      yield local(0,73.93,18.08,13.38,3.48,.57)
      yield local(0,76.08,18.39,15.94,1.79,2.6)
    }
    if(p.id!=='tenrib')continue
    yield local(0,64.17,11.81,4.07,6.31,3.19)
    for(const sign of sides){
      yield local(sign*7.36,86.16,14.81,7.58,7.78,6.34)
      yield local(sign*5.26,63.94,11.13,1.42,47.04,1.42)
      yield local(sign*3.53,61.05,11.21,1.08,37.18,1.08)
      for(const h of [46.63,63.11,77.32])yield local(sign*4.62,h,11.3,5.04,1.13,2.22)
      // The voids between two 45 degree transfer braces stay clear.
      for(const [ax,ay,bx,by,depth] of braces)for(let j=0;j<6;j++){
        const u=(j+.5)/6
        yield local(sign*(ax+(bx-ax)*u),ay+(by-ay)*u,depth,
          (bx-ax)/6+1.059,Math.abs(by-ay)/6+1.059,1.45)
      }
    }
  }
  // Individual radial parapet sections. The travel lanes above the
  // crossing have no solid obstruction except these and the lift trucks.
  for(let i=0;i<curbs;i++){
    const {angle:a,radius,halfWidth}=guard(i)
    yield {box:box(Math.sin(a)*radius,Math.cos(a)*radius,halfWidth,.46,street,1.33,a)}
  }
  for(const a of [stop,axle]){
    const s=Math.sin(a), c=Math.cos(a)
    const at=(x:number,u:number,v:number,y:number,top:number)=>({
      box:box(s*stopRadius+c*x,c*stopRadius-s*x,u,v,street+y,top-y,a),
    })
    yield at(0,5.86,2.47,0,.204)
    yield at(0,4.56,1.63,.166,1.57)
    yield at(2.99,1.46,1.57,1.54,3.23)
    yield at(-1.56,2.81,1.56,1.54,a===stop?3.47:3.01)
  }
  const {height,aperture}=stock[p.id]
  const radius=aperture*.5+1.76
  const polygon=Array.from({length:32},(_,i)=>[radius*Math.cos(i*Math.PI/16), radius*Math.sin(i*Math.PI/16)])
  yield {box:box(0,0,radius,radius,height-2.52,2.52),polygon}
}

export function retired(p: Plaza | undefined, index: number) {
  return !!p && p.leases.some(a=>a.index===index)
}

// Furniture still owns the sidewalk around every former lease. Retain
// its exact plan and clear only its old roof sockets and advertisement
// family. The original city and original indices remain intact.
export function streetPlan(city: Capital): Capital {
  const layout=plazaPlan(city)
  if(!layout.sites.length)return city
  const houses=city.houses.slice()
  for(const p of layout.sites)for(const {index} of p.leases){
    const [x,z,u,v,,,,turn]=houses[index]
    houses[index]=[x,z,u,v,0,0,0,turn]
  }
  return {...city,houses}
}
