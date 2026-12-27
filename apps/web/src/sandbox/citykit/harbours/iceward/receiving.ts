import { type Yard, sides, ink, rib, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { intake, legend, pad, slab, screw, weld } from '../../fabric/armour'
import { basalt, chalk, cold, marine, rescue, sodium, trench, web } from '../../summits/section'
import { access, stationNumber } from '../rangespan/joinery'
import { interval } from '../plan'
import { returnWall } from '../reveal'
import { gallery, shutter, walk } from './works'

// The east line enters along local -Z, its +X is gate -Z. Split the
// former blind tail block without changing the outside, rail reservation
// or 184 m clear mouth. A cross-gallery links the two truck lanes.
export function receivingPlan(x:number,z:number) {
  const reserve=(l:number,r:number,b:number,f:number,low:number,high:number)=>
    interval(x+b,x+f,z-r,z-l,low,high)
  const out=[
    reserve(-191,191,-359,-200,-538,-381),
    reserve(-191,191,-359,-329,-587,-513),
    reserve(-86,86,-339,-308,-585,-534),
    reserve(-29,29,-266,-200,-587,-515),
  ]
  for(const s of sides){
    const pair=(a:number,b:number,back:number,front:number,low:number,high:number)=>
      reserve(s>0?a:-b,s>0?b:-a,back,front,low,high)
    out.push(
      pair(81,191,-350,-200,-587,-511),
      pair(26,36,-262,-200,-585,-535),
      pair(76,84,-262,-200,-585,-535),
      pair(26,86,-268,-200,-548,-529),
      pair(59,78,-259,-215,-581,-559),
      pair(79,83,-310,-276,-573,-553),
    )
  }
  return out
}

const deck=metal.footway(0x515b5f), enamel=metal.enamel(0x997a4f)
const graphite=metal.grate(0x323b40)

// Six metre approach markings and physical stop shoes. The stock rides
// on two steel runners, leaving both fork pockets completely open.
function consignment(d:Yard,x:number,z:number,count:number){
  const {box,t,mid,fine}=d
  for(const s of sides){
    const a=x+s*4.428
    box(rib,a,-579.54,z,1.943,1.286,13.834,.247)
    box(weld,a,-578.962,z,2.219,.482,14.283)
    box(rescue,a,-579.37,z+6.888,1.388,.631,.356,.063)
  }
  pad(d,x,z,13.849,15.425,-578.941,-577.812,1.271,basalt,.238)
  for(let i=0;i<count;i++){
    const y=-577.902+i*5.761
    pad(d,x,z,13.141,14.216,y,y+5.546,1.073,i===1?d.hull:marine,.273)
    pad(d,x,z,13.391,14.518,y+5.316,y+5.843,1.183,d.lip,.113)
    for(const s of sides){
      const a=x+s*5.223
      box(rib,a,y+2.633,z+7.081,.469,5.091,.556)
      box(rescue,a,y+3.416,z+7.374,.621,.983,.326,.068)
      if(mid)for(const k of sides)t.pipe(zinc,[a,y+2.333+k*1.36,z+7.266],[a,y+2.333+k*1.36,z+7.536],.147,6)
    }
    slab(d,[x-1.96,y+3.312,4.767,2.641,.326],z+6.934,z+7.359,ink,.114,d.alum)
    stationNumber(d,2+i,x-1.93,y+3.313,z+7.359,1.776)
    if(!mid)continue
    box(chalk,x+2.19,y+2.469,z+7.129,2.17,1.517,.126)
    for(let j=0;j<4;j++)box(rib,x+1.413+j*.358,y+2.562,z+7.198,.134,.88,.067)
    if(fine)for(const s of sides)for(let j=0;j<5;j++)
      box(d.spine,x+6.574*s,y+2.785,z+2.268*(j-2),.327,4.377,.793,.095)
  }
}

function portal(d:Yard,s:number){
  const {box,t,mid,fine}=d
  const x=s*56
  for(const k of sides){
    const a=x+25*k
    box(d.spine,a,-558.982,-232.16,7.89,42.657,58.651,.713)
    slab(d,[a,-558.78,8.312,43.117,1.137],-210.31,-201.376,marine,.756,d.lip)
    box(ink,a,-558.53,-201.323,4.627,37.717,1.971)
    for(const y of [-570.87,-559.07,-547.27]) {
      box(rescue,a,y,-200.763,3.348,2.173,1.342)
      box(y===-559.07?sodium:cold,a,y+.116,-200.266,2.169,.773,.499)
    }
    if(!mid)continue
    for(const j of sides){
      const p=a+j*3.391
      box(weld,p,-559.623,-201.11,.417,34.578,1.172)
      if(fine)for(let i=-2;i<=2;i++)screw(d,p,-558.922+7.578*i,-200.571,.273)
    }
  }
  // A pair of square-cut crane ways crosses each 40 m aperture. No
  // lower sill, glass, backing or collision slab fills the opening.
  box(trench,x,-534.74,-234.173,58.859,10.191,67.26,1.395)
  for(const z of [-208.186,-233.427,-256.312]){
    web(d,d.lip,[[x-22.553,-547.372],[x-15.121,-539.94],
      [x-15.121,-537.197],[x-22.553,-537.197]],z-2,z+2)
    web(d,d.lip,[[x+22.553,-547.372],[x+22.553,-537.197],
      [x+15.121,-537.197],[x+15.121,-539.94]],z-2,z+2)
    box(d.spine,x,-538.647,z,30.718,2.984,4.182)
  }
  slab(d,[x,-536.11,54.881,10.43,1.512],-205.631,-201.851,d.service,.543,zinc)
  box(rescue,x-18.818,-536.036,-201.87,13.117,8.564,1.247)
  stationNumber(d,s<0?1:2,x-18.818,-536.036,-201.247,6.558)
  legend({...d,mid:true},s<0?'CHILL':'TRANSFER',x+6.637,-535.847,-201.835,32.578,5.117,chalk)
  box(cold,x,-541.337,-202.952,31.12,.779,2.434)
  for(const k of sides){
    const u=x+k*11.372
    box(rib,u,-540.528,-236.14,2.449,3.612,59.695,.414)
    box(weld,u,-542.289,-236.08,3.48,.833,59.556)
    if(mid)for(const q of [-220,-247])box(sodium,u,-542.775,q,1.373,.618,13.217)
  }
  if(!mid)return
  for(const k of sides){
    const h=x+19.785*k
    t.pipe(zinc,[h,-539.511,-264.175],[h,-539.511,-207.964],1.247,fine?12:8)
    for(const z of [-216,-236,-258])
      t.pipe(d.feature,[h,-539.506,z-1.031],[h,-539.506,z+1.031],1.51,10)
  }
}

function control(d:Yard) {
  const {box,mid,fine}=d
  pad(d,0,-239,55.323,51.459,-583.741,-526.416,4.119,basalt,1.343)
  gallery(d,0,-556.44,-213.421,51.731,13.803,36)
  walk(d,-25.24,25.24,-565.829,-213.394)
  slab(d,[0,-540.343,50.149,12.67,2.34],-215.179,-209.11,ink,1.158,marine)
  legend({...d,mid:true},'CARGO',0,-540.392,-209.091,36.573,7.448,cold)
  // An amber priority strip picks out the turn into the chilled lane.
  box(rescue,-18.91,-548.011,-211.51,8.832,3.854,5.338)
  for(const s of sides){
    const x=20.609*s
    access(d,x,-580.11,-213.271,s===1?'IN':'OUT')
    slab(d,[x,-572.981,9.616,3.441,.497],-213.427,-212.381,d.service,.241)
    legend(d,s===1?'ENTRY':'EXIT',x,-572.843,-212.366,7.781,1.476,chalk)
    if(mid){
      box(d.lip,s*5.926,-571.564,-213.035,7.223,7.517,1.187)
      intake(d,s*5.926,-571.284,-212.456,5.298,5.79,7)
      if(fine)box(rescue,x,-575.81,-212.995,4.554,.372,1.112)
    }
  }
}

export function receiving(d:Yard){
  const {box,mid,fine}=d
  // Keep the perimeter along x -359..-200. The ends bear against both
  // station cheeks and the new wall behind the full-width turning aisle.
  pad(d,0,-279.181,377,149.612,-535.247,-382,9.172,trench,3.517)
  box(basalt,0,-551.117,-343.095,376.15,79.128,25.713,2.713)
  for(const s of sides){
    box(d.spine,s*134.113,-550.187,-275.217,104.152,76.133,141.582,2.274)
    portal(d,s)
  }
  control(d)
  d.g.heatedFloor(()=>{
    box(deck,0,-582.17,-270.814,176.631,4.147,133.631)
    for(const s of sides){
      for(const u of [39,56.53])
        box(s>0?chalk:enamel,s*u,-580.061,-264.791,.487,.113,118.498)
      for(let k=0;k<7;k++)box(graphite,s*47.841,-580.07,-215.52-16.717*k,14.716,.108,.863)
    }
  })
  // A clear transfer aisle runs across the back beyond the last skid.
  consignment(d,-68.683,-226.842,3)
  consignment(d,-68.782,-246.193,1)
  consignment(d,68.328,-243,2)
  for(const x of [-53,53]){
    shutter(d,x,-561.122,-330.477,48.113,34.217)
    box(d.light,x,-540.835,-328.933,44.416,1.828,4.181)
  }
  gallery(d,0,-559.719,-330.696,44.632,16.321,18)
  for(const z of [-285,-313]){
    box(marine,0,-535.026,z,171.57,4.852,8.157,.761)
    box(cold,0,-537.433,z,95.71,.647,2.682)
    if(fine)for(const k of sides)
      box(sodium,k*65,-537.27,z,18.345,.684,2.315)
  }
  for(const s of sides){
    const wall=returnWall(d,82.037*s,-293,s>0?-1:1)
    if(mid)intake(wall,0,-563,-.047,32.163,18.125,8)
    d.g.lamp([s*46.3,-542.68,-232.077],s>0?sodium[0]:cold[0],9.2,16)
  }
}
