import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { beacon, intake, pad, slab } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { basalt, fluorine, icebox, watch } from './headworksStock'
import { hands, steel } from './section'

// Frost. The terminal acts as a vertical heat-recovery plant alongside
// the lifts. Insulated cross-ducts at each occupied storey shelter the
// lift landings. The alternating slots relieve pressure on the full
// depth of wall and let daylight into the middle of the tower.
function returnAir(d:Yard,y:number,s:-1|1){
  const {box,t,mid,fine}=d
  const z=s*30.761
  const lo=y+11.343,h=-7.471-lo,n=Math.max(2,Math.ceil(h/35.923)),pitch=h/n
  pad(d,-5.341,z,19.458,17.411,y,-1.782,2.785,basalt,.578)
  pad(d,-5.268,z,24.941,17.994,y+.157,lo+1.494,2.181,d.hull,.419)
  for(const x of [-31.421,21.551]){
    // Raise the northern duct over the walk to the switchboard.
    const a=x>0?y+6.531:y+.236
    pad(d,x,z,12.281,16.031,a,-3.741,1.646,d.service,.637)
    if(mid)t.pipe(steel,[x,a+.296,s*38.529],[x,-4.191,s*38.529],1.163,fine?12:7)
  }
  for(let j=0;j<n;j++){
    const k=lo+(j+.5)*pitch,v=pitch*.406
    box(basalt,1.714,k+.413*v,z,87.434,v,14.641,1.026)
    const u=(j+(s<0?1:0))%3
    // Air inlet, mechanics' floor and exhaust plenum are separate
    // chambers. One side remains open behind each return grille.
    const wall=s>0?d:inland(d,0,0)
    for(const x of [-19.142,7.614,32.672]){
      const a=s*x,p=x>24?21.831:25.424
      const heat=(u===0&&x<0)||(u===1&&x>0&&x<24)||(u===2&&x>24)
      const b=heat?pitch-.843:v+1.633,level=k+(heat?0:.4*v)
      slab(wall,[a,level,p,b,[1.719,1.719,2.317,2.317]],35.714,40.143,heat?d.service:icebox,.682)
      if(heat){
        const m=Math.min(b*.615,17.48)
        intake(wall,a,level+.697,40.143,p*.79,m,9,icebox)
        wall.box(d.feature,a,level-b*.408,40.126,p*.712,1.237,.453)
      }else{
        watch(wall,a,level+.481,40.143,p*.749,Math.min(3.153,b*.43),6)
        if(mid)wall.box(fluorine,a,level-b*.275,40.192,p*.599,.497,.238)
      }
      if(fine)for(const q of hands)
        wall.box(steel,a+p*.463*q,level,40.217,.657,b-5.631,.341)
    }
  }
  // The intake cap returns into the insulated stair core.
  box(d.spine,-37.742,-7.163,s*20.316,6.778,5.353,23.871)
}

function collectors(d:Yard,y:number,s:-1|1){
  const {box,t,mid,fine}=d,z=s*30.634
  pad(d,43.277,z,17.467,17.437,y,33.736,2.411,d.spine,.667)
  pad(d,55.137,z,14.732,18.231,y+.117,y+11.772,2.091,d.hull,.618)
  pad(d,53.134,z,11.848,14.931,y+7.833,19.254,1.557,basalt,.429)
  const lo=y+10.123,h=12.671-lo,n=Math.ceil(h/29.333)
  const side=returnWall(d,59.058,z)
  for(let i=0;i<n;i++){
    const a=lo+(i+.5)*h/n,k=h/n-1.587
    slab(side,[0,a,13.718,k,[1.391,1.391,2.767,2.767]],-.617,2.958,icebox,.547)
    if(i%4===2)watch(side,0,a+.717,2.958,10.171,2.877,5)
    else if(mid)intake(side,0,a,2.958,9.811,k*.611,9,basalt)
    if(fine)for(const q of hands)side.box(fluorine,q*5.842,a,3.076,.309,k*.596,.364)
  }
  // Wing walls carry a full-width heated snow shed over the roadway.
  pad(d,41.986,z,40.163,21.938,13.862,35.391,2.368,d.hull,.677)
  pad(d,45.367,z,36.127,23.151,30.716,38.221,2.215,icebox,.316)
  const front=returnWall(d,62.0675,z)
  watch(front,0,26.837,0,16.024,3.881,7)
  intake(front,0,19.918,0,15.262,5.811,6,d.lip)
  for(const q of hands){
    box(steel,50.953,38.412,z+q*3.276,16.193,1.036,3.445)
    if(mid)t.pipe(zinc,[43.128,38.97,z+q*3.276],[58.988,38.97,z+q*3.276],.626,fine?12:8)
  }
  beacon(d,36.416,38.051,z,.903,s<0?1.21:1.68)
}

export function frostStation(d:Yard,y:number){
  const {box,t,mid,fine}=d
  pad(d,-48,0,22.971,23.314,y,29.361,2.281,basalt,.491)
  pad(d,-48,0,30.716,25.411,y+8.111,-6.729,2.881,d.hull,.845)
  pad(d,-46.512,0,31.122,75.717,11.243,21.746,3.423,icebox,.49)
  pad(d,-47.367,0,29.013,62.316,21.438,28.461,2.962,d.service,.47)
  pad(d,-47.614,0,31.017,64.783,27.934,31.619,3.397,d.hull,.361)
  const rear=returnWall(d,-62.073,0,-1)
  for(const s of hands){
    returnAir(d,y,s)
    collectors(d,y,s)
    watch(rear,s*17.967,16.651,0,29.84,4.112,11)
    for(const j of [-1,0,1]){
      const z=s*(16.531+8.823*j)
      box(icebox,-47.714,31.86,z,24.763,2.178,7.617,.653)
      if(mid)box(ink,-47.681,32.887,z,20.337,.671,5.834)
      if(fine)for(const q of hands)t.pipe(zinc,[-57.516,33.213,z+q*1.791],[-37.817,33.213,z+q*1.791],.322,10)
    }
  }
  pad(d,42.619,0,39.532,67.166,32.922,36.218,2.192,d.spine,.465)
  for(let j=-2;j<=2;j++){
    const z=j*7.48
    box(icebox,42.413,36.376,z,34.721,1.626,6.871,.404)
    if(mid)box(d.lip,42.414,37.187,z,30.11,.479,2.144)
    if(fine)box(rib,62.328,34.713,z,.357,1.129,5.716)
  }
}
