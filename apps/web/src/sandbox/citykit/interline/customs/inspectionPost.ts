import { metal } from '../../../port/metalwork'
import { type Yard, ink, rib, zinc } from '../../../urban/admiralty/works'
import { cast, intake, pad, slab, weld } from '../../fabric/armour'
import { returnWall } from '../../harbours/reveal'
import { hands, ochre, rim, steel } from '../section'
import { badge, laneId, objective } from './inspection'

const seal=metal.elastic(0x171d24),ox=metal.enamel(0x803622)
const worn=metal.turned(0xb5aa94),heat=metal.optic(0xed9843)
const blue=metal.optic(0x9edcca),tile=metal.ceramic(0xc9d0c8)

// A bolted scuff plate on the replaceable shoe. The varnish has worn
// through to zinc on the raised edges beside the two lifting pockets.
function shoe(r:Yard,v:number){
  const {box,t,fine}=r
  box(rib,0,1.863,v,1.728,1.048,.277,.081)
  for(const k of hands){
    box(k<0?ochre:steel,k*.363,1.946,v+.133,.637,.301,.119)
    box(ink,k*.377,1.939,v+.202,.359,.149,.062)
    if(fine)t.pipe(worn,[k*.699,1.699,v+.083],[k*.699,1.699,v+.212],.084,6)
  }
  if(fine){
    box(steel,0,1.522,v+.144,1.336,.129,.071)
    box(worn,-.32,1.536,v+.188,.537,.068,.044)
    box(worn,.527,1.487,v+.176,.168,.039,.038)
  }
}

// Retraction hardware on the two outer shutter posts. None of the
// throat clearances depend on which climate's kit is installed.
function shoulderFace(r:Yard,id:string){
  const {box,t,dry,ice,mid,fine}=r
  badge(r,id,0,2.946,2.279,.994)
  box(rib,0,5.913,2.099,1.879,4.697,.566,mid?.139:0)
  if(!mid)return
  shoe(r,2.296)
  if(ice){
    slab(r,[0,5.882,2.017,3.412,.433],2.161,2.756,tile,.163)
    slab(r,[0,5.633,1.623,2.361,.357],2.655,2.924,ink,.082)
    objective(r,0,5.11,2.918,.448)
    for(let i=-1;i<=1;i++)box(i===0?heat:steel,0,6.143+i*.187,2.921,1.213,.097,.096)
    box(r.lip,0,7.192,2.737,2.029,.342,.994,.091)
  }else if(dry){
    box(ox,0,4.394,2.413,1.574,1.207,.412,.103)
    objective(r,-.218,4.363,2.612,.453,true)
    box(blue,.492,4.372,2.636,.181,.609,.102)
    box(ochre,0,5.133,2.475,1.946,.316,.798)
    intake(r,0,6.684,2.378,1.073,2.356,7,steel)
    for(const k of hands){
      const u=k*.829
      t.pipe(steel,[u,5.262,2.341],[u,8.048,2.341],.145,fine?10:7)
      for(const y of [5.818,7.568])box(worn,u,y,2.383,.441,.234,.429,.048)
    }
  }else{
    box(r.hull,0,6.931,2.391,1.701,2.006,.368,.116)
    box(ink,0,6.778,2.528,1.519,.786,.293)
    objective(r,-.318,6.786,2.663,.341)
    objective(r,.35,6.798,2.661,.228,true)
    for(const k of hands){
      const u=k*.537
      t.pipe(rim,[u,3.766,2.367],[u,6.146,2.367],.147,8)
      t.pipe(seal,[u,3.664,2.37],[u,4.761,2.37],.234,8)
    }
    box(steel,0,5.273,2.367,1.842,.369,.468,.077)
  }
  if(fine)for(const k of hands)for(const y of [3.881,8.009])
    t.pipe(zinc,[k*.711,y,2.238],[k*.711,y,2.449],.074,6)
}

export function shoulder(d:Yard,x:number,s:1|-1){
  const z=s*14.202,id=laneId(s*9.9)
  for(const a of hands)shoulderFace(returnWall(d,x,z,a),id)
  if(!d.mid)return
  // Sliding surface inside the existing amber guide. The projecting
  // metal never approaches closer than 12.40 m to the median.
  d.box(seal,x,7.232,s*12.489,.692,6.228,.137)
  d.box(worn,x,7.151,s*12.448,.187,5.716,.081)
  if(d.fine)for(const k of hands)
    d.box(steel,x+k*.357,4.753,s*12.495,.129,.744,.156)
}

function median(d:Yard,x:number){
  const {mid,fine}=d
  pad(d,x,0,3.599,2.784,1.18,3.279,.436,rib,.188)
  pad(d,x,0,3.622,2.828,7.433,8.394,.366,d.hull,.174)
  for(const k of hands){
    const r=returnWall(d,x,0,k)
    r.box(d.service,0,5.354,1.731,1.687,4.141,.316,mid?.11:0)
    if(!mid)continue
    shoe(r,1.794)
    for(const a of hands)badge(r,laneId(-k*a*4.5),a*.454,2.767,1.83,.563)
    r.box(steel,0,3.963,1.884,1.083,.233,.234)
    if(d.ice){
      intake(r,0,5.872,1.886,1.287,2.183,7)
      r.box(heat,0,4.519,1.889,1.178,.129,.093)
    }else if(d.dry){
      r.box(seal,0,5.748,1.886,.844,2.928,.462)
      for(let j=-1;j<=1;j++)r.box(j?ox:ochre,0,5.768+j*.773,2.058,1.117,.372,.297)
    }else{
      r.t.pipe(weld,[0,4.216,1.971],[0,7.589,1.971],.284,fine?12:8)
      r.t.pipe(r.hull,[0,4.093,1.969],[0,5.522,1.969],.394,8)
      r.box(steel,0,6.831,1.953,1.133,.243,.716)
    }
    if(fine)for(const a of hands){
      r.box(rib,.659*a,5.614,1.913,.202,3.192,.259)
      for(const y of [4.62,6.853])r.t.pipe(rim,[.663*a,y,1.988],[.663*a,y,2.094],.077,6)
    }
  }
}

// The inner face of each divider is visible as the car leaves. A pair
// of individual axle curtains runs down its sides to the contact shoe.
export function innerPosts(d:Yard,s:1|-1){
  const x=s*11.271
  median(d,x)
  for(const a of hands){
    const z=a*7.2,b=returnWall(d,x,z,s<0?1:-1)
    b.box(cast,0,5.399,1.028,.694,4.398,.318,d.mid?.088:0)
    if(!d.mid)continue
    b.box(steel,0,5.759,1.18,.398,2.862,.161)
    b.box(ink,0,5.789,1.249,.244,2.674,.104)
    b.box(d.ice?heat:blue,0,5.893,1.302,.107,1.814,.043)
    objective(b,0,3.772,1.181,.259,d.dry)
    for(const k of hands){
      const q=z+k*.438
      d.box(ink,x,3.143,q,.868,3.211,.148)
      d.box(weld,x,3.167,z+k*.491,.524,2.842,.103)
      if(d.fine)for(const y of [2.171,3.21,4.221])
        d.box(d.dry?ochre:tile,x,y,z+k*.531,.319,.312,.043)
    }
  }
}
