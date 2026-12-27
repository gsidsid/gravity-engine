import { metal } from '../../port/metalwork'
import { Y } from '../../vessel/geometry'
import { sides } from './plan'
import { amber, black, cast, clay, door, frame, nickel, pearl, plate, red, type Shop, window } from './shop'

const gasket = metal.elastic(0x212327)
const visor = metal.glass(0x182d38)
const inactive = metal.glass(0x341e1b)
const worktop = metal.grate(0x555959)
const bond = metal.satin(0xa17f64)

// These cabinets occupy the four projecting corners of the original
// ground leases. Their long axis follows the diagonal edge of the road.
function buffers(q: Shop, a: number, b: number) {
  const {t,m,lod,fine,id}=q
  const f=frame(q,Math.atan2(a,b),a*41.81,18.2,b*37.27)
  f.box(black,0,.186,0,8.91,.41,3.44)
  f.box(plate,0,.491,0,8.47,.224,3.17)
  if(id==='tenrib'){
    for(const h of sides){
      t.pipe(m.armour,f.at(-3.71,1.272,h*.726),f.at(3.71,1.272,h*.726),.68,lod?16:10)
      for(const x of [-2.87,2.87])f.box(m.band,x,1.3,h*.727,.319,1.67,1.26)
    }
  }else if(id==='serevin'){
    f.box(m.jacket,0,1.361,0,7.81,1.56,2.66,.38)
    f.box(m.stanchion,0,2.118,0,6.47,.25,1.89)
    if(lod)for(const h of sides)f.box(bond,h*2.37,2.256,0,.154,.173,1.76)
  }else{
    f.box(m.armour,0,1.42,0,7.47,1.72,2.72,.294)
    f.box(gasket,0,1.3,1.371,6.57,1.04,.174)
    if(lod)for(const x of [-2.29,-.81,.67,2.15])f.box(plate,x,1.36,1.474,.64,.78,.193)
  }
  if(!lod)return
  for(const h of sides){
    f.box(cast,h*3.52,1.18,1.43,.46,1.42,.39)
    f.box(nickel,h*3.54,1.877,1.427,.65,.136,.52)
    f.box(amber,h*3.54,1.988,1.427,.32,.139,.24)
  }
  if(fine)for(let i=-2;i<=2;i++)f.box(gasket,i*1.69,.26,1.712,.224,.16,.107)
}

// Exposed outboard side of the freight hall. A different furniture
// lease starts at the next pavement line, beyond local z = 18.5.
function freight(q: Shop, a: number, b: number) {
  const {t,m,lod,fine}=q
  const f=frame(q,a*Math.PI*.5,a*30.5,0,b*28.5)
  f.box(m.lining,0,8.63,15.68,19.74,10.81,.55)
  f.box(visor,0,11.49,16,18.56,3.12,.281)
  f.box(m.stanchion,-3.04,6.68,16.1,12.22,5.67,.79)
  f.box(cast,6.19,6.73,16.113,5.56,5.32,.84)
  if(!lod)return
  f.box(black,-3.16,6.42,16.56,10.85,4.5,.275)
  f.box(door,-3.17,6.39,16.714,9.81,3.94,.164)
  f.box(m.band,-3.23,8.91,16.535,10.82,.362,.192)
  f.box(black,6.23,6.61,16.54,4.61,4.07,.27)
  for(let i=0;i<5;i++)f.box(plate,6.29,5.077+i*.751,16.73,4.18,.31,.29)
  for(let j=-3;j<=3;j++){
    f.box(plate,j*2.93,11.54,16.22,.192,3.43,.417)
    if(fine)f.box(nickel,j*2.93,11.47,16.45,.116,2.62,.082)
  }
  for(const h of sides){
    f.box(m.stanchion,h*9.837,8.05,15.94,.69,12.23,.989)
    f.box(nickel,h*9.835,8.53,16.394,.27,10.52,.31)
    t.beam(cast,f.at(h*9.85,13.06,16.02),f.at(h*8.2,14.71,16.02),.48,.56)
  }
  f.box(plate,0,13.61,16.19,19.59,.63,1.62)
  if(fine){
    for(let i=0;i<7;i++)f.box(cast,-3.12,4.73+i*.529,16.819,9.63,.083,.093)
    for(const h of sides){
      f.box(black,-3.21+h*4.54,9.27,16.56,1.51,.67,.23)
      f.box(amber,-3.21+h*4.54,9.38,16.703,.59,.174,.094)
    }
  }
}

function verge(q: Shop, i: number) {
  const {m,lod,fine}=q
  const f=frame(q,i*Math.PI/4)
  // Splice plates, sacrificial rubber skirt, rolled stainless toe.
  f.box(m.lining,0,20.68,52.01,36.1,.861,.69)
  f.box(plate,0,21.183,52.086,35.92,.231,.49)
  if(lod){
    for(const x of [-17.33,-5.7,5.7,17.33]){
      f.box(m.stanchion,x,20.91,52.287,1.18,1.49,.735)
      f.box(nickel,x,20.94,52.671,.254,1.17,.11)
      if(fine)for(const d of sides)f.box(black,x,20.91+d*.39,52.743,.119,.118,.049)
    }
    for(const h of sides)f.box(gasket,h*11.44,20.71,52.393,9.06,.287,.162)
  }
  // Tangential broadcast cabinet and a stand-alone galvanised access
  // cover in the setback between the guard and the cast corner.
  const k=frame(q,(i+.5)*Math.PI/4)
  k.box(cast,0,22.305,51.88,5.35,.679,2.53)
  k.box(i%2?m.stanchion:plate,0,23.01,51.91,4.73,.921,2.18,.191)
  if(!lod)return
  k.box(black,0,23.46,51.83,3.86,.165,1.63)
  for(const h of sides){
    k.box(worktop,h*.976,23.563,51.87,1.6,.117,1.34)
    k.box(nickel,h*1.828,23.43,51.83,.132,.296,1.75)
  }
  if(fine)for(const d of sides)k.box(door,d*1.07,22.934,53.03,1.72,.667,.113)
}

function zebra(q: Shop, i: number) {
  const {t,lod,fine,m}=q
  const f=frame(q,i*Math.PI*.5)
  const at=(x:number,z:number)=>f.at(x,22.127,z)
  // Keep the centre of the circular lane open between freight lifts.
  if (lod)for(let j=0;j<12;j++){
    const z=34.995+.96*j
    t.face([at(-1.936,z),at(1.936,z),at(1.936,z+.438),at(-1.936,z+.438)],pearl,Y)
  }
  for(const v of [33.12,48.35]){
    f.box(clay,0,22.036,v,3.87,.097,.6)
    if(fine)for(let j=-6;j<=6;j++)f.box(plate,j*.286,22.093,v,.064,.038,.42)
  }
  const x=-3.47,z=47.586
  f.box(cast,x,22.99,z,.61,2.02,.73)
  f.box(nickel,x,25.22,z,.212,3.92,.218)
  f.box(black,x,26.48,z,.63,1.86,.855)
  f.box(m.stanchion,x,27.459,z,.83,.169,1.015)
  f.box(i%2?amber:red,x-.346,26.96,z,.14,.42,.443)
  if(!lod)return
  f.box(inactive,x-.337,26.301,z,.122,.41,.427)
  f.box(window,x-.34,25.931,z,.126,.239,.47)
  f.box(black,x-.028,24.6,z-.146,.334,.51,.225)
  f.box(clay,x-.03,24.66,z-.279,.16,.16,.063)
  if(fine){
    for(const y of [26.52,27.25])f.box(plate,x-.522,y,z,.53,.065,.65)
    f.box(plate,x,23.71,z-.28,.443,.66,.226)
  }
}

export function apron(q: Shop) {
  for(const a of sides)for(const b of sides){buffers(q,a,b);freight(q,a,b)}
  for(let i=0;i<8;i++)verge(q,i)
  for(let i=0;i<4;i++)zebra(q,i)
}
