import type { StationBox } from '../../simulation/sites'
import { flights } from './landingFlights.ts'

type Row={box:StationBox}

/** Station x is the approach direction. The highway tower starts on
 * this open support at Y=74. The metro portal and road pier each have
 * their own survey. The vehicle pits are empty up to the radial road. */
export function* landingBoxes(x:number,y:number,z:number,dx:number,dz:number,depth:number):Generator<Row>{
  const ground=-depth
  function prism(l:number,r:number,b:number,f:number,low:number,high:number):Row {
    const a=(l+r)*.5,v=(b+f)*.5
    return {box:[x+dx*a-dz*v,z+dz*a+dx*v,(r-l)*.5,(f-b)*.5,y+low,high-low,dx,-dz]}
  }

  // The P1 head below already protects its crown to +68 m. Keep the
  // shoe sockets in the same envelope in all three climates.
  yield prism(-24,45,-16,6,63.4,70.4)
  yield prism(-61,61,-34,34,67.81,73.434)
  yield prism(-64,64,-43.42,43.42,70.26,73.504)
  yield prism(-64,-18.687,-43,43,73.346,74)
  yield prism(-9.108,64,-43,43,73.346,74)
  for(const s of [-1,1]){
    const half=(l:number,r:number,b:number,f:number,low:number,high:number) =>
      s>0?prism(l,r,b,f,low,high):prism(l,r,-f,-b,low,high)
    yield half(-18.687,-9.108,13.78,43,73.346,74)
    for(const k of [-1,1])yield half(k*46-8.1,k*46+8.1,12,39,24,70.9)
    yield half(-44,38,11,25,50.3,69.8)
    yield half(-58,58,26,38,40.9,71.3)
    yield prism(s*63.75-.184,s*63.75+.184,-42.93,42.93,73.94,75.36)
    yield half(-64,-54.48,42.55,43,73.94,75.36)
    yield half(s>0?-32.59:-41.49,64,42.55,43,73.94,75.36)

    // Six passenger sills. The inner side of the banks faces A1 at the
    // upper end and a covered link at street grade. No pillar crosses
    // the direct walk between the lifts and the P1 cross-lobby.
    yield half(-55.5,-38.08,47.334,55.92,ground,82.34)
    yield half(-54.65,-41.36,43,48.12,70.94,74.043)
    yield half(-54.64,-54.32,42.91,47.53,74,75.32)
    if(s<0)yield half(-41.74,-41.37,42.91,47.53,74,75.32)
    for(const level of [ground,74]){
      yield half(-54.38,-41.62,47.062,48.04,level,level+.044)
      yield half(-54.38,-41.62,47.093,48.04,level+3.61,level+5.38)
    }
    yield half(-54.57,4.65,42.39,48.52,ground,ground+.044)
    yield half(-4.65,4.65,s>0?32:42,42.42,ground,ground+.044)
    yield half(-54.16,4.37,41.818,49.24,ground+3.54,ground+5.64)
    for(const u of [-37.944,-23.468,-8.992])for(const v of [42.72,48.202])
      yield half(u-.462,u+.462,v-.444,v+.444,ground,ground+4.91)
  }

  yield prism(-5.45,5.45,26.81,43.23,ground+4.31,ground+5.8)
  for(const u of [-4.36,4.36])for(const v of [32.587,40.816])
    yield prism(u-.292,u+.292,v-.49,v+.49,ground,ground+5)

  // Transformer skids, auxiliary cover, overhaul hoist and power feeds.
  // The clear cart path is 4.8 m wide on the upper deck.
  yield prism(25.36,60.32,-2.681,2.681,74,74.035)
  yield prism(26.826,28.459,-4.897,4.897,77.861,79.23)
  for(const k of [-1,1]){
    const half=(l:number,r:number,b:number,f:number,h:number,g:number) =>
      k>0?prism(l,r,b,f,h,g):prism(l,r,-f,-b,h,g)
    yield half(27.1,28.431,2.694,14.58,74,78.5)
    yield half(33.62,51.46,4.62,15.67,74,80.72)
    yield half(38.66,47.86,15.552,22.319,74,80.71)
  }
  yield prism(52.89,60.86,-14.951,-4.64,74,80.84)
  yield prism(52.53,60.969,4.71,15.216,74,81.58)

  // The approach, both flights, their mid-landing and the maintenance
  // gantry remain traversable. Split side rails from walking surfaces.
  yield prism(-41.38,-32.45,43,49.25,72.42,74.038)
  yield prism(-41.39,-32.42,48.94,49.29,73.94,75.44)
  yield prism(-41.34,-41.06,47.99,49.14,73.96,75.32)
  yield prism(-32.83,-32.43,43.03,44.88,73.94,75.32)
  yield prism(-32.83,-32.43,47.12,49.15,73.94,75.32)
  for(const {left,right,top,bottom} of flights){
    for(let i=0;i<16;i++){
      const a=left+(right-left)*i/16,h=top-(top-bottom)*i/16
      yield prism(a-.008,a+.339,44.801,47.224,h-.594,h)
    }
    yield prism(left-.084,right+.084,44.685,44.971,bottom-.72,top+1.45)
    yield prism(left-.084,right+.084,47.055,47.34,bottom-.72,top+1.45)
  }
  yield prism(-27.27,-25.09,44.73,47.29,70.92,71.44)
  yield prism(-26.731,-25.87,42.14,47.81,70.46,71.21)
  for(const v of [44.872,47.152])yield prism(-27.2,-25.12,v-.14,v+.14,71.37,72.76)
  yield prism(-19.98,53.97,41.81,49.77,66.77,68.88)
  yield prism(-19.97,54,42.04,44.893,68.88,73.221)
  yield prism(-19.99,53.96,49,49.34,68.8,70.21)
  yield prism(53.59,53.98,43.28,49.26,68.8,70.21)
  yield prism(-19.94,-19.52,47.12,49.22,68.8,70.21)
}
