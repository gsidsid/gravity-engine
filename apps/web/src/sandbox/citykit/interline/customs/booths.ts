import { metal } from '../../../port/metalwork'
import { type Yard, ink, zinc } from '../../../urban/admiralty/works'
import { inscription } from '../../../urban/estates/front'
import { pad, slab, recess, cast, beacon, weld, intake } from '../../fabric/armour'
import { inland, returnWall } from '../../harbours/reveal'
import { hands, ochre, steel } from '../section'
import { shoulder } from './inspectionPost'

const unlit=metal.glass(0x19313a),mark=metal.ceramic(0xe0dcbd)
const rescue=metal.enamel(0xa63624)
const codes=metal.optic(0xeec680)

// Buttress the two side galleries onto the existing box beam. The
// diagonal knee and the back of the electrical cabinets can be seen
// from the district below the viaduct.
export function saddle(d:Yard,s:1|-1,check:boolean){
  const {mid,fine,t,box}=d,w=check?38.146:26.612
  pad(d,0,18.486*s,w,8.526,-2.688,-.112,1.694,d.spine,.297)
  pad(d,0,19.097*s,w-.837,7.286,-.529,.257,1.217,d.lip,.114)
  for(const j of hands){
    const a=j*(check?12.834:8.247)
    pad(d,a,11.812*s,4.476,9.674,-9.244,-6.373,1.114,cast,.195)
    t.beam(d.service,[a,-7.963,13.217*s],[a,-1.956,19.224*s],2.727,3.37,mid?.141:0)
    pad(d,a,20.439*s,4.873,4.561,-3.331,2.784,.713,d.hull,.251)
    if(!mid)continue
    box(weld,a,-.683,22.597*s,3.041,4.928,.744,.148)
    box(ink,a,-.594,22.796*s,2.256,2.623,.318,.055)
    for(const k of hands){
      const z=s*22.884
      box(d.feature,a+k*.906,.017,z,.264,1.416,.157)
      box(steel,a+k*2.146,-7.729,13.022*s,.516,1.922,3.774,.133)
      if(!fine)continue
      for(const v of hands)t.pipe(zinc,[a+k*1.214,v*1.763-.647,22.917*s],
        [a+k*1.214,v*1.763-.647,22.989*s],.115,6)
    }
  }
  if(mid){
    const h=check?9.272:6.735
    for(const i of [0,1]){
      const z=(19.233+1.287*i)*s
      t.pipe(i?steel:d.service,[-h,-2.739,z],[h,-2.739,z],.461,fine?12:8)
      for(const k of [-1,0,1])box(cast,k*h*.936,-2.693,z,.811,1.377,1.243,.143)
    }
  }
}

// Independent operator booth behind the crash wall. A deep sill and
// return glazing give a view down each lane. Mechanical counters and a
// service door face the gallery, a fire cabinet faces the roadway.
export function booth(d:Yard,s:1|-1,x:number,check:boolean){
  const {box,mid,fine,t}=d,z=18.858*s,w=check?12.793:8.346
  const y=check?1.642:.793
  pad(d,x,z,w+.129,5.889,.083,y+1.562,.772,d.spine,.174)
  pad(d,x,z,w+.552,6.437,y+1.109,y+1.939,.686,d.service,.159)
  pad(d,x,z,w-.341,5.738,y+1.784,y+4.97,.937,unlit,.112)
  pad(d,x,z,w+.419,6.218,y+4.684,y+5.281,.816,cast,.099)
  pad(d,x,z,w+1.02,6.652,y+5.13,y+6.382,1.089,d.hull,.204)
  pad(d,x,z,w-.529,5.273,y+6.193,y+6.649,.611,d.lip,.083)
  // Full-height framing and corner seals around the tinted curtain.
  const n=check?5:3
  for(let j=0;j<=n;j++){
    const p=x+(j/n-.5)*(w-1.927)
    box(weld,p,y+3.374,16.038*s,j===0||j===n?.418:.197,3.031,.463,mid?.039:0)
    if(fine)box(steel,p,y+3.496,15.801*s,.093,2.438,.084)
  }
  box(d.light,x,y+5.814,s*15.54,w-1.815,.231,.198,.047)
  const a=x+s*(w*.5-.704)
  beacon(d,a,y+6.418,z,.203,s+1)
  const r=s>0?d:inland(d,0,0)
  slab(r,[s*x,y+3.491,w-.942,4.718,.499],21.251,21.981,d.service,.127)
  slab(r,[s*x-1.179,y+3.318,w-3.993,3.392,.186],21.937,22.129,cast,.069)
  const caption=check?'PORT':'TAG'
  inscription(r.g,caption,[s*x-1.237,y+3.754,22.116],w-4.653,1.413,mark,true,true,.071)
  const b=s*x+w*.5-1.96
  slab(r,[b,y+2.782,1.78,4.153,.251],21.86,22.126,d.spine,.084)
  slab(r,[b,y+3.387,1.353,1.466,.126],22.06,22.271,unlit,.049)
  if(!mid)return
  box(d.service,x-s*.317,y+6.958,z,3.461,.93,2.751,.133)
  for(let i=-2;i<=2;i++)box(steel,x-s*.317,y+7.445,z+.371*i,2.691,.174,.171)
  for(const j of hands){
    const a=x+j*w*.486
    box(d.lip,a,y+3.422,z,.416,3.178,.241,.036)
    box(weld,a,y+1.636,z,.859,.177,4.418,.033)
  }
  r.box(ochre,b-.487,y+2.122,22.127,.167,.214,.117)
  intake(r,s*x-1.233,y+2.352,22.112,w-5.138,.747,3)
  if(!fine)return
  // Plumbed extinguisher recess with two strapped cylinders.
  const o=x-.306*s
  box(rescue,o,y+1.744,15.815*s,1.457,1.17,.517,.063)
  for(const j of hands){
    const a=o+j*.284
    t.pipe(rescue,[a,y+1.348,s*15.518],[a,y+2.123,s*15.518],.167,12)
    t.pipe(zinc,[a,y+2.043,s*15.518],[a,y+2.194,s*15.518],.069,8)
    box(mark,a,y+1.718,s*15.461,.341,.163,.258,.034)
  }
  for(let j=0;j<7;j++)r.box(j===0?codes:weld,s*x-3.021+j*.477,y+4.764,22.127,.306,.102,.091)
}

export function gatepost(d:Yard,x:number,s:1|-1,check:boolean){
  const {box,t,mid,fine}=d,top=check?14.86:12.833
  const z=14.202*s,w=check?4.138:2.831
  pad(d,x,z,w+.395,3.222,-.144,3.691,.742,d.spine,.257)
  pad(d,x,z,w,2.872,2.818,top,.629,d.service,.193)
  pad(d,x,z,w+.372,3.346,top-3.62,top+.471,.766,d.hull,.326)
  const y=top*.5+.214
  box(recess,x,y,12.863*s,w*.611,top-4.814,.471,.116)
  box(d.feature,x,y,12.594*s,w*.384,top-5.741,.173,.046)
  if(check)shoulder(d,x,s)
  else {
    const b=returnWall(d,x,z,s<0?1:-1)
    const u=w*.5+.198
    slab(b,[0,2.585,1.797,1.374,.147],u-.123,u+.118,cast,.046)
    for(let j=-1;j<=1;j++)b.box(j===0?codes:mark,j*.484,2.576,u+.131,.234,.797,.11)
  }
  if(!mid)return
  for(const a of hands){
    t.pipe(steel,[x+w*.34*a,2.832,12.97*s],[x+w*.34*a,top-2.441,12.97*s],.129,fine?10:6)
    box(weld,x+a*w*.474,8.762,z,.398,6.979,1.39,.076)
    if(fine)for(const y of [4.129,5.367,9.922])
      box(steel,x+w*.34*a,y,12.863*s,.449,.223,.43,.043)
  }
}
