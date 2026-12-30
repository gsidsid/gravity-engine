import { type Yard, ink, zinc } from '../../urban/admiralty/works'
import { label } from '../../port/legends'
import { beacon, cast, intake, lamp, pad, slab } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { hands, steel, tie } from './section'
import { blue, board, bronze, jade, wayfinding, windows } from './portalFixtures'

// The four hollow cheeks redirect load around the existing 32 m wide
// gallery. The outer weather rail and both bearing shoes remain visible
// through the large opening at the end of the arriving train.
function mouth(d:Yard) {
  const {box,t,mid,fine}=d
  const front=returnWall(d,1.83,0,-1),rear=returnWall(d,126.92,0,1)
  for(const s of hands){
    const z=s*27.32
    pad(d,6.12,z,8.58,19.37,-13.31,15.69,2.02,d.hull,.61)
    pad(d,121.73,z,10.38,19.54,-13.12,15.54,2.33,d.spine,.56)
    slab(front,[z,1.66,14.13,20.42,1.734],-.71,.759,d.service,.312)
    windows(front,z,4.39,.55,10.583,4.734,4)
    wayfinding(front,z,-6.11,.759,label.transit,6.03)
    intake(rear,-z,2.678,0,13.76,6.231,8)
    if(!mid)continue
    for(const j of hands){
      const q=z+7.88*j
      box(d.feature,1.894,1.037,q,1.539,21.514,.916)
      box(steel,1.133,1.192,q,.543,18.139,.583)
      box(s<0?lamp:jade,.837,-.342,q,.261,9.32,.195)
      if(fine)for(let i=-1;i<=1;i++){
        const y=i*7.5
        t.pipe(zinc,[1.263,y,q],[.474,y,q],.319,8)
      }
    }
  }
  slab(front,[0,14.47,73.88,10.84,[4.21,4.21,2.36,2.36]],-8.45,.17,d.spine,.82)
  // The roof starts at X=.81, farther out than the upper mouth beam.
  // Key the case into that bearing. On the back the entire line of type
  // must clear the 13.7145 m end wall, even from below the terminus.
  board(front,d.ice?'POLAR METRO':d.dry?'COPPER METRO':'RANGE METRO',0,14.83,1.024,45.71,6.357)
  board(rear,'CITY LINE',0,16.031,.27,42.644,4.292)
}

function wall(d:Yard,s:-1|1){
  const {box,t,mid,fine}=d
  const face=s>0?d:inland(d,128,0)
  for(const x of [16,39,89,112]){
    pad(d,x,s*36.66,8.21,7.92,-13.12,15.317,1.16,d.service,.58)
    slab(face,[x,-2.193,6.712,17.536,1.319],40.216,41.32,d.alum,.326)
    box(ink,x,-2.174,41.439*s,3.878,13.318,.728)
    box(d.feature,x,-2.319,41.881*s,1.647,11.309,.612)
    if(!mid)continue
    for(const y of [-6.49,2.137]){
      box(steel,x,y,s*41.968,4.89,1.124,.812)
      if(fine)for(const j of hands)t.pipe(zinc,[x+j*1.751,y,s*42.16],[x+j*1.751,y,s*42.81],.341,8)
    }
  }
  // Both stair vestibules have a windward screen. The central bay is
  // open to the air in the valley and behind louvres on the dry plateau.
  const centre=s>0?d:inland(d,128,0)
  for(const x of [27.5,100.5]){
    box(d.hull,x,5.83,37.82*s,16.139,10.372,2.97)
    windows(centre,x,5.651,39.305,14.381,6.154,6)
  }
  if(d.ice){
    box(blue,64,6.352,s*37.83,43.34,11.259,3.025)
    windows(face,64,5.697,39.3425,39.76,5.736,12)
  }else if(d.dry){
    for(let i=0;i<5;i++){
      const y=3.67+i*1.283
      box(i===0?d.feature:d.lip,64,y,s*38.461,44.899,.632,4.67)
    }
  }else{
    box(tie,64,1.805,s*38.07,44.682,1.819,1.774)
    box(d.lip,64,2.759,s*38.184,44.53,.344,2.11)
  }
  box(d.service,64,-4.112,36.147*s,115.65,1.559,6.813)
  for(let i=0;i<10;i++){
    const x=14.23+i*11.067
    box(i%3?d.lip:d.feature,x,13.28,s*42.098,9.78,4.031,1.439)
    if(!mid)continue
    box(ink,x,13.238,s*42.648,7.238,2.218,.612)
    box(i%4?d.light:d.fire,x,13.178,s*42.924,6.314,.464,.149)
  }
}

// Alpine crosswind shelter. The machinery bridge is supported at its
// ends. A broad rectangular opening remains below the control room.
function alpine(d:Yard){
  pad(d,75,0,94,55,23.13,29.68,5.439,d.service,.476)
  for(const x of [46,104]){
    pad(d,x,-2.53,19.86,37.63,28.61,53.76,2.632,d.hull,.579)
    intake(d,x,40.43,16.285,13.14,14.271,8)
  }
  pad(d,75,-2.53,88,42.66,49.37,61.19,4.782,d.alum,.873)
  pad(d,75,-2.53,81,37.83,60.47,63.95,4.54,d.service,.591)
  windows(d,75,55.134,18.8,75.414,6.749,18)
  windows(inland(d,75,-23.86),0,55.437,0,73.131,6.483,18)
  for(const s of hands){
    const side=returnWall(d,75+44*s,-2.53,s)
    windows(side,0,55.394,0,31.36,6.724,9)
    beacon(d,75+s*34,63.937,8.58,.88,s+2)
  }
}

// Heated inspection galleries between pairs of massive insulated
// windbreaks. Keep the first one low enough to see the next snow stop.
function polar(d:Yard){
  pad(d,64,0,105.59,67.9,23.31,36.12,6.176,d.service,1.11)
  for(const s of hands){
    windows(s===1?d:inland(d,128,0),64,30.076,33.95,90.391,5.728,19)
    pad(d,74,s*18.31,80.62,23.24,35.46,43.32,3.41,d.alum,.752)
  }
  for(let i=0;i<3;i++){
    const x=27+34*i,h=49+8*i
    pad(d,x,0,16.83,56.342,35.659,h,3.426,d.hull,.587)
    pad(d,x,0,13.62,51.372,h-.517,h+1.75,2.47,d.lip,.262)
    for(const s of hands){
      const side=s===1?d:inland(d,2*x,0)
      slab(side,[x,(h+42.23)*.5,9.083,h-41.26,1],27.703,28.813,d.service,.277)
      side.box(d.feature,x,h-3.676,28.961,6.213,1.666,.411)
    }
  }
}

// Two tall ceramic dust baffles above an exposed fan floor.
function copper(d:Yard) {
  const {box,t,mid,fine}=d
  pad(d,74,1.71,89,59.31,23.65,31.42,5.35,cast,.71)
  for(const s of hands){
    const x=75+s*24
    pad(d,x,1.71,29.56,51.87,30.332,40.14,3.26,d.hull,.52)
    for(let j=0;j<3;j++){
      const z=-14+15.71*j,top=55+4.25*j
      pad(d,x,z,22.19,12.731,38.962,top,2.41,d.spine,.713)
      pad(d,x,z,24.78,14.93,top-.692,top+2.565,1.82,d.service,.386)
      pad(d,x,z,20.93,10.611,top+2.135,top+2.795,1.17,ink)
      if(mid)for(let k=-3;k<=3;k++)
        box(k===0?bronze:steel,x+k*2.682,top+2.841,z,1.155,.419,9.714)
      if(!fine)continue
      for(const a of hands)t.pipe(steel,[x+11*a,top-.54,z],[x+11*a,top+2.93,z],.578,10)
    }
  }
  intake(d,51,35.571,27.645,18.43,6.214,6)
  intake(d,99,35.571,27.645,18.43,6.214,6)
}

export function crown(d:Yard){
  pad(d,64,0,126.38,84.144,9.55,18.53,7.64,d.hull,.97)
  pad(d,64,0,119.74,76.831,17.61,24.68,7.682,d.spine,.74)
  mouth(d)
  for(const s of hands)wall(d,s)
  if(d.ice)polar(d)
  else if(d.dry)copper(d)
  else alpine(d)
}
