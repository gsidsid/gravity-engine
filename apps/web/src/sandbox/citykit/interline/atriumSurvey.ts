import type { StationBox } from '../../simulation/sites'

type Row={box:StationBox}

/** Surveyed in metres from the upper road centre. +X follows the route,
 * +Z points to its left in the station plan. The local loading openings
 * stay empty through the full height of the moving platens. */
export function* atriumBoxes(x:number,y:number,z:number,dx:number,dz:number,depth:number,through=false): Generator<Row>{
  const ground=-depth
  function prism(l:number,r:number,b:number,f:number,low:number,high:number):Row {
    const a=(l+r)*.5,v=(b+f)*.5
    return {box:[x+dx*a-dz*v,z+dz*a+dx*v,(r-l)*.5,(f-b)*.5,y+low,high-low,dx,-dz]}
  }

  // The tower core terminates in three doors on each face. Reserve the
  // open ticket approaches on the street, then close the upper ends at
  // the guardrails. The street slab meets the onward apron at |Z|=43.
  if(!through){
    yield prism(-64,-34,-12.52,12.52,ground,42)
    for(const s of [-1,1]){
      const half=(l:number,r:number,b:number,f:number,low:number,high:number) =>
        s>0?prism(l,r,b,f,low,high):prism(l,r,-f,-b,low,high)
      yield half(-64,-50.4,12.52,43,ground,42)
      yield half(-50.4,-45.6,12.52,43,ground,ground+.044)
      yield half(-50.4,-45.6,12.52,43,ground+4.08,.044)
      yield half(-50.4,-45.6,12.52,43,4.08,42)
      yield half(-50.4,-45.6,40.08,40.34,.044,1.274)
      yield half(-45.6,-34,12.52,16,ground,42)

      // The clear upper corridor runs from the bank through the scanners
      // to the control doors. The outer side wall bears beside the road.
      yield half(-45.6,21,16,19.48,ground,42)
      const parapet=s>0?39.942:43
      yield half(-45.6,21,21.88,parapet,ground,42)
      yield half(-45.6,20.09,19.48,21.88,ground,.044)
      yield half(-45.6,20.09,19.48,21.88,3.944,42)
      yield half(20.09,21,19.48,21.88,ground,42)
      if(s<0)yield half(21,64,16,43,ground,42)
      else{
        // The open lower walk turns west from the traction gate to
        // the passenger bank. Reserve the actual floor and overhead
        // volume separately, leaving the turn around X=23.59 clear.
        yield half(-45.6,21,parapet,43,ground,ground+.044)
        yield half(-45.6,21,parapet,43,ground+4.08,42)
        yield half(21,26,16,43,ground,ground+.044)
        yield half(21,26,16,43,ground+4.08,42)
        yield half(21,21.94,16,parapet,ground+.044,ground+4.08)
        yield half(26,64,16,43,ground,42)
      }
    }
    // The first chord fills the space between the piers from X=21.
    yield prism(21,64,-16,16,16.283,42)
  }else{
    // Side seals accommodate the pneumatic risers, cable head and
    // travelling crane. Each end stops short of the bridge tie straps.
    for(const s of [-1,1])yield prism(-34,21,16.5*s-.5,16.5*s+.5,ground,29)
  }
  // Upper road, lower road and the covered terminal on the street side.
  // The 45 mm sill registration leaves the tactile plate below tyres.
  yield prism(-34,21,-16,16,5.112,29)
  yield prism(-34,-18.684,-16,16,ground+4.11,5.112)
  yield prism(-34,-18.684,-16,16,ground,ground+.044)
  if(!through)yield prism(-34,-33.707,-16,16,ground+.044,ground+4.11)
  yield prism(-9.108,21,-16,16,ground,.067)
  const jamb=through?-34:-33.707
  for(const [a,b,lo,hi] of [[jamb,-18.684,ground+.044,ground+4.11],[-9.108,21,.067,5.112]]) {
    yield prism(a,b,-2.65,2.65,lo,hi)
    for(const s of [-1,1]){
      yield prism(a,b,s*7.2-.938,s*7.2+.938,lo,hi)
      yield prism(a,b,s*13.9-2.1,s*13.9+2.1,lo,hi)
    }
  }
  // The central shear wall and four guides flank each 4.984 m platen.
  yield prism(-18.684,-9.108,-2.001,2.001,ground,5.112)
  for(const s of [-1,1]){
    yield prism(-18.684,-9.108,7.2*s-.201,7.2*s+.201,ground,5.112)
    yield prism(-18.684,-9.108,14.2*s-1.8,14.2*s+1.8,ground,5.112)
  }
}
