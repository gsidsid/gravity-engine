import { Y } from '../../vessel/geometry'
import { formedTube, metal } from '../../port/metalwork'
import { castText } from '../letterpress/cast'
import { rampHalf, rampX } from './plan'
import { serviceBed } from './parcel'
import { chargePost } from './charger'
import { foyer } from './foyer'
import { intake } from './intake'
import { type Yard, sides, iron, seal, steel, nickel, ochre, paper, red, openLight } from './yard'

function shutter(b:Yard,x:number,z:number,w:number,h:number){
  const {box,t,mid,fine,ice,dry}=b
  const hung=ice?.477:dry?.289:.334
  // The open leaf wraps onto the barrel. Track channels stand outside
  // the clear opening. A second narrow rail carries the cold-climate seal.
  const y=h+hung
  box(b.frame,x,y+.238,z-.17,w+.62,.634,.814,.021)
  box(b.skin,x,y+.072,z+.143,w,.506,.274,.051)
  box(seal,x,y-.221,z+.15,w+.038,.102,.307,.012)
  for(const side of sides){
    const u=x+side*(w*.5+.118)
    box(b.frame,u,y*.5+.013,z,.253,y-.012,.568,.026)
    if(!mid)continue
    box(seal,u-side*.069,y*.487,z+.276,.058,.968*y,.07)
    box(nickel,u+side*.039,y*.491,z+.293,.063,.977*y,.047)
    box(b.paint,u,.526,z+.293,.239,1.001,.13,.038)
    box(ochre,u,.827,z+.359,.196,.15,.041)
    if(ice)box(b.light,u,y-.713,z+.315,.049,.778,.029)
    if(fine)for(let i=0;i<5;i++)
      box(steel,u+side*.112,1.16+(y-1.39)*i/4,z+.234,.184,.084,.154,.027)
  }
  if(!mid)return
  t.pipe(steel,[x-w*.5-.077,y+.556,z+.084],[x+w*.5+.077,y+.556,z+.084],.273,fine?16:8)
  for(const hand of sides){
    const k=hand*(w*.5-.441)+x
    box(b.paint,k,y+.603,z+.062,.488,.595,.627,.053)
    t.pipe(iron,[k,y+.553,z+.345],[k,y+.553,z+.449],.224,fine?14:8)
    if(fine){
      t.pipe(nickel,[k,y+.553,z+.427],[k,y+.553,z+.476],.131,12)
      for(let j=0;j<4;j++){
        const a=j*1.571
        t.pipe(seal,[k+.089*Math.cos(a),y+.553+.089*Math.sin(a),z+.467],
          [k+.089*Math.cos(a),y+.553+.089*Math.sin(a),z+.493],.016,6)
      }
    }
  }
  if(fine)for(let i=0;i<5;i++)box(iron,x,y-.128+i*.088,z+.279,w-.097,.017,.033)
}

function charging(b:Yard){
  const {g,box,sign,fine,mid,theme,t,ev,v}=b
  const h=rampX+rampHalf
  // Short vestibule into the adjacent passage, fully open between
  // the two jambs. No threshold panel or door floats across the approach.
  box(b.earth,(h-3.38)*.5,1.827,v-11.283,-3.38-h-.014,3.621,.57)
  box(b.frame,h+.13,1.849,v-5.746,.259,3.697,11.247)
  box(b.skin,-3.681,1.825,v-7.272,.594,3.65,7.941)
  box(steel,-3.694,1.799,v-.413,.619,3.598,.692)
  box(iron,-3.647,3.201,v-1.923,.519,.933,2.946)
  box(b.frame,-6.889,3.651,v-.411,6.65,.194,.643)
  box(b.paint,-6.907,4.509,v-.498,6.608,.847,.872)
  chargePost(g,theme,fine?2:mid?1:0,...ev.charger)
  if(!mid)return
  sign('EV CHARGE',-6.878,4.527,v-.052,5.886,.739,openLight,iron,true)
  box(b.frame,-6.916,1.72,v-10.876,5.907,2.884,.286)
  box(b.paint,-7.651,.761,v-10.679,4.205,.347,.181)
  box(seal,-7.442,.617,v-10.578,4.106,.18,.159)
  sign('ALIGN',-7.481,2.218,v-10.602,2.681,.69,b.light)
  for(const s of sides){
    const x=-7.15+s*1.794
    box(steel,x,2.211,v-10.631,.244,.979,.224,.047)
    box(openLight,x,2.244,v-10.462,.123,.598,.132,.021)
    box(b.frame,x,3.58,v-6.31,.339,.166,6.19)
    box(b.light,x,3.486,v-6.348,.172,.043,5.631)
  }
  if(!fine)return
  for(const s of sides){
    const z=v-1.97+s*1.293
    box(nickel,-3.928,1.343,z,.098,2.579,.127,.027)
    box(ochre,-3.95,.797,z,.113,.228,.139,.017)
  }
  // Approach locator, cable feeder and a pedestrian sight stripe.
  formedTube(t,steel,[[-3.929,3.412,v-7.277],[-4.265,3.41,v-7.213],
    [-4.267,2.343,v-7.182]],.039,.113,8)
  castText(t,theme,'EV',1.042,.693,paper,Y,
    (x,y,z)=>[-7.518+x,.044+z,v-2.887-y],0,paper,true)
  g.lamp([-6.917,3.197,v-3.791],b.light[0],2.243,-1)
}

function inspection(b:Yard){
  const {u,v,bed,box,t,mid,fine,family,sign}=b
  const z=v-5.425
  const w=u-7
  const lo=bed-4.092,hi=bed+4.092
  b.slab(b.earth,3.38,u-.341,-v+.376,v-10.26,0,3.665)
  b.slab(b.asphalt,3.38,u-.345,v-10.26,v-.399,0,.044)
  foyer(b,lo)
  {
    const a=hi,c=u-.382
    b.slab(b.stone,a,c,v-10.27,v-.901,.026,3.671)
    if(mid){
      box(b.frame,(a+c)*.5,1.797,v-.811,c-a-.349,3.337,.255,.05)
      const n=Math.max(1,Math.floor((c-a)/2.63))
      const span=(c-a-.668)/n
      for(let j=0;j<n;j++){
        const x=a+.334+span*(j+.5)
        box(j%2?b.earth:b.skin,x,1.698,v-.612,span-.09,2.843,.148,.029)
        box(iron,x,.624,v-.524,span-.37,.354,.067)
        if(fine)for(let i=0;i<4;i++)box(steel,x,.501+i*.072,v-.482,span-.465,.029,.061)
      }
    }
  }
  // The lower service cradle is captive between four lifting screws.
  // Wheel contact lies on the two inboard platforms, not on the beams.
  box(iron,bed,.147,z,3.813,.236,7.446,.068)
  for(const s of sides){
    const x=bed+s*.811
    box(steel,x,.324,z,1.178,.244,7.014)
    box(seal,x,serviceBed-.029,z,.973,.058,7.092)
    for(const d of sides){
      const a=bed+s*2.082,q=z+2.732*d
      box(b.frame,a,1.799,q,.378,3.581,.448,.031)
      box(b.paint,a,.628,q,.481,.876,.547,.036)
      if(mid){
        t.pipe(nickel,[a-s*.196,.598,q],[a-s*.196,3.554,q],.071,fine?11:6)
        box(ochre,a-s*.294,.388,q,1.034,.141,.319,.026)
        box(b.light,a,2.627,q+.242,.103,.67,.057)
      }
    }
  }
  if(!mid)return
  shutter(b,bed,v-.613,7.51,2.831)
  sign(family===101?'AXLE TEST':family===100?'DIAGNOSTICS':'SERVICE',
    bed,4.751,v-.083,7.371,.73,b.light,iron,true)
  box(b.frame,bed,4.74,v-.407,w-.71,1.191,.374)
  for(const s of sides){
    const x=bed+s*3.125
    box(iron,x,3.486,z,.496,.359,8.859,.026)
    box(b.light,x,3.294,z,.167,.068,8.214)
    if(!fine)continue
    t.pipe(iron,[x,.039,v-1.432],[x,1.034,v-1.432],.13,10)
    t.pipe(ochre,[x,.613,v-1.432],[x,.856,v-1.432],.154,10)
    box(b.paint,x,.982,v-9.462,1.245,1.871,.946,.036)
    for(let i=0;i<6;i++)box(steel,x,.229+i*.213,v-8.963,1.081,.102,.169,.018)
    formedTube(t,iron,[[x,3.362,z-1.72],[x,2.941,z-1.674],[x,2.803,z-3.992],
      [x,1.814,z-4.016]],.041,.154,9)
  }
}

function gate(b:Yard){
  const {g,t,v,mid,fine,box,sign}=b
  const w=rampHalf*2,lo=rampX-rampHalf,hi=rampX+rampHalf
  intake(b,lo)
  b.slab(b.earth,hi+.022,-3.384,-v+.334,v-11.568,0,3.674)
  box(b.frame,rampX,6.513,v-.866,w+.361,4.329,1.179)
  box(b.paint,rampX,5.845,v-.328,w+.638,1.189,.369)
  shutter(b,rampX,v-.671,w-.324,4.131)
  if(!mid)return
  sign('PARKING',rampX,5.887,v-.099,w+.239,1.036,b.light,iron,true)
  for(const hand of sides){
    const x=rampX+hand*1.723
    sign(hand>0?'IN':'OUT',x,4.763,v-.149,2.537,.641,hand>0?openLight:red,iron,true)
    if(!fine)continue
    const a=rampX+hand*(rampHalf-.121)
    for(const j of [1.41,1.88])t.pipe(steel,[a,j,v-1.33],[a,j,v-.883],.099,9)
    t.pipe(hand>0?openLight:red,[a,1.41,v-.956],[a,1.41,v-.859],.071,10)
  }
  // Public underpass beside the two vehicle gates.
  sign('WAY OUT',0,4.329,v-.253,5.77,.859,b.light)
  box(b.frame,0,4.39,v-.643,6.782,1.367,.541)
  for(let i=0;i<=4;i++){
    const z=(i/4-.5)*(2*v-2.64)
    box(iron,0,3.553,z,7.267,.257,.361)
    box(b.light,0,3.414,z,4.119,.059,.211)
    if(fine&&i%2===0)g.lamp([0,3.331,z],b.light[0],1.786,-1)
  }
  if(!fine)return
  for(const hand of sides){
    const x=hand*2.941
    for(const y of [3.405,3.519])t.pipe(steel,[x,y,-v+.41],[x,y,v-.41],.054,9)
  }
  for(const s of sides){
    const x=s*3.369
    for(let j=0;j<4;j++){
      const z=(j/4-.5)*(2*v-8)
      t.face([[x,.556,z],[x,2.798,z],[x,2.798,z+1.44],[x,.556,z+1.44]],
        metal.ceramic(b.ice?0xb4c5c9:0x928776),[-s,0,0])
      t.pipe(nickel,[x-s*.045,1.014,z],[x-s*.045,1.014,z+1.437],.041,8)
      for(const d of [.133,1.307])box(steel,x+s*.024,1.014,z+d,.121,.115,.073,.013)
    }
  }
}

export function threshold(b:Yard){
  gate(b)
  charging(b)
  inspection(b)
}
