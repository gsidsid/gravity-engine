import { type V,X,Y,Z } from '../../vessel/geometry'
import { signs } from '../../motorpool/shop'
import { rail } from './expressFixtures'
import { type Pilot, edge, rim, inside, rubber, sill } from './pilot'

// The front suspension can be removed laterally. A recessed insert
// at the sill clears the sliding door (station 9.534). The fasteners,
// filter catches and hinge knuckles all start forward of that sweep.
export function skirt(p:Pilot,s:number){
  const {r,t,ice,sand,line,body,shell}=p
  const x:V=[s,0,0]
  const z=ice?10.09:10.28
  const joint=ice?shell:sand?rail:body
  if(!r.near){
    // Keep the exposed sill planes at their door-clearance datums.
    t.loft(sill,[
      [2.071,.367,.819,0],[2.439,.299,.73,0],
    ],[0,1.43,z],[x,Y,Z])
    t.box(joint,[s*2.446,1.439,z],[.06,.532,1.384])
    t.box(ice?body:inside,[s*2.479,1.469,z],[.048,.286,.792])
    t.loft(rail,[
      [9.614,.092,.059,0,s*2.34],[11.405,.106,.073,0,s*2.11],
      [11.566,.077,.044,0,s*2.007],
    ],[0,1.959,0],[Z,X,Y])
    return
  }
  t.loft(sill,[
    [2.071,.367,.819,.134],
    [2.371,.367,.798,.134],
    [2.439,.299,.73,.094],
  ],[0,1.43,z],[x,Y,Z])
  t.loft(joint,[
    [2.408,.267,.692,0],
    [2.461,.267,.692,0],
    [2.476,.252,.677,0],
  ],[0,1.439,z],[x,Y,Z])
  t.loft(inside,[
    [2.448,.143,.396,0],[2.487,.143,.396,0],
  ],[0,1.469,z],[x,Y,Z])
  if(ice){
    t.box(body,[s*2.479,1.483,z],[.034,.194,.694])
    t.box(line,[s*2.491,1.527,z],[.016,.042,.548])
    t.box(rubber,[s*2.492,1.429,z],[.021,.058,.287])
  }else{
    const n=sand?3:2
    for(let i=0;i<n;i++)
      t.box(rim,[s*2.489,1.383+.166*i/(n-1),z],[.027,.024,.661])
  }
  // A separate folded rail turns round the lower chine and follows
  // the pressure shell. Same pitch for both the ledge and its gasket.
  const arm=(q:number)=>s*q
  t.loft(rail,[
    [9.614,.092,.059,.028,arm(2.34)],
    [9.782,.106,.073,.031,arm(2.336)],
    [11.405,.106,.073,.031,arm(2.11)],
    [11.566,.077,.044,.021,arm(2.007)],
  ],[0,1.959,0],[Z,X,Y])
  t.beam(sand?line:rubber,[s*2.438,1.96,9.839],[s*2.224,1.96,11.31],.057,.053)
  t.box(rubber,[s*2.478,1.266,z],[.022,.059,.752])
  for(const u of [-.231,.231])
    t.box(rim,[s*2.489,1.273,z+u],[.024,.076,.095])
  for(const q of signs){
    const v=z+q*.486
    t.box(sill,[s*2.469,1.418,v],[.041,.201,.094])
    t.pipe(edge,[s*2.483,1.375,v],[s*2.503,1.375,v],.033,6)
    t.box(rail,[s*2.487,1.522,v],[.03,.077,.124])
  }
}
