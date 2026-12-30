import type { PortTheme } from '../../../berths/reserve'
import { type Yard, ink, rib, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { inscription } from '../../../urban/estates/front'
import { cast, intake, slab, weld } from '../../fabric/armour'
import { returnWall } from '../../harbours/reveal'
import { hands, ochre, rim, steel } from '../section'

const brass=metal.turned(0x997557),ceramic=metal.ceramic(0xd5d5ca)
const clay=metal.enamel(0x904326),tread=metal.grate(0x383938)

// Measured along the road from the centre of the entire control. Each
// head is outboard of the cross beam, its posts AND the local roof lip.
export function signDepth(theme:PortTheme,check:boolean){
  if(theme==='ice')return check?16.534:10.644
  if(theme==='badlands')return check?15.238:9.872
  return check?14.621:9.543
}

// A deep pair of channels and an upper pin for each display cassette.
// Both the arrow plates and the sign can be lifted from above without
// lowering the reader bridge. All coordinates here face approaching cars.
function channels(r:Yard,edge:number){
  const {box,t,mid,fine}=r
  for(const k of hands){
    const u=k*4.437
    box(r.service,u,10.318,(edge-.994)*.5,.961,1.426,-edge+.193,.108)
    t.beam(steel,[u,9.287,edge-.497],[u,9.287-edge,-.497],.473,.629)
    box(weld,u,11.013,-.763,1.309,3.94,.691,.112)
    if(!mid)continue
    box(ink,u,10.62,edge-.184,1.383,1.996,.619,.087)
    for(const j of hands){
      const q=u+j*.503
      box(steel,q,10.513,(edge-.959)*.5,.235,1.655,-edge+.293)
      if(fine)for(const h of [9.961,11.028]){
        t.pipe(zinc,[q,h,edge-.169],[q,h,edge+.207],.119,6)
      }
    }
  }
}

// High air and long crosswinds. Twin dampers flank the thin edge beam.
// Its stays land on the structural back of the sign, above the optics.
function wind(r:Yard,edge:number){
  const {box,t,mid,fine}=r
  box(r.hull,0,13.648,-.564,13.224,.636,1.616,.12)
  for(const k of hands){
    const a=5.473*k,b=k*3.099
    box(r.service,a,13.167,-.761,.953,1.861,1.114,.128)
    t.pipe(steel,[a,13.792,-.74],[b,10.978,edge-.993],.127,mid?10:6)
    t.pipe(r.lip,[a,13.651,-.728],[a,13.644,.326],.372,mid?12:7)
    if(!mid)continue
    t.pipe(rim,[a,13.639,.245],[a,13.64,.467],.239,10)
    box(ink,a,13.672,.511,.316,.132,.147)
    if(fine)for(const j of hands){
      box(weld,a+j*.476,13.473,-.329,.197,.997,1.135,.041)
    }
  }
}

// A heated double return and replaceable insulation tiles surround the
// outward edge of the polar canopy. The gutter is above the lamp hood.
function gutter(r:Yard,edge:number){
  const {box,t,mid,fine}=r
  const back=edge+.371
  slab(r,[0,13.652,14.013,1.395,[.363,.363,.635,.635]],back,1.16,r.hull,.236,r.lip)
  box(r.spine,0,13.457,1.108,12.79,.349,.438,.076)
  for(const k of hands){
    const x=6.528*k
    slab(r,[x,11.538,1.167,4.957,.258],edge-.274,.019,r.service,.127)
    t.pipe(weld,[x,11.119,-.187],[x,13.615,-.187],.26,mid?10:6)
    if(mid)box(r.lip,x,13.476,.473,.497,.913,1.887,.093)
  }
  if(!mid)return
  for(let i=-4;i<=4;i++){
    const a=i*1.317
    box(ink,a,13.835,1.149,1.175,.383,.227)
    box(ceramic,a,13.918,1.263,1.064,.126,.175)
    if(fine)for(const k of hands)t.pipe(zinc,[a+k*.477,13.796,1.212],[a+k*.477,13.796,1.337],.048,6)
  }
}

// Copper shelters the enclosure with three separated sun vanes. The
// crossbars are accessible from above, away from the passing truck beds.
function shade(r:Yard,edge:number){
  const {box,t,mid,fine}=r
  for(const k of hands){
    const u=k*5.113
    box(clay,u,12.918,-.725,.656,2.896,.703,.083)
    t.beam(ochre,[u,10.727,edge-.973],[u,14.1,1.127],.323,.454)
    box(ink,u,14.034,.193,.713,.482,3.258,.091)
    if(mid)t.pipe(brass,[u,13.997,1.67],[u,13.997,1.942],.157,fine?12:7)
  }
  for(let i=0;i<3;i++){
    const a=-.96+1.156*i
    t.beam(i===2?clay:r.lip,[0,13.917,a-.471],[0,14.298,a+.471],.217,13.827,mid?.049:0)
    if(fine)for(const k of hands)box(steel,k*5.128,14.245,a,.298,.238,.535,.061)
  }
}

// Keep the station name over the same carriageway as the control
// heading. Reading across the median puts a lighting mast in the way.
function station(r:Yard,edge:number){
  const {box,t,mid}=r
  slab(r,[0,15.478,10.62,3.651,.571],edge-.409,.354,cast,.187)
  slab(r,[0,15.572,9.866,2.812,.317],.227,.491,r.service,.117)
  inscription(r.g,'PORT',[0,15.661,.482],7.371,2.132,r.fire,true,true,.093)
  box(r.hull,0,17.223,.141,10.393,.476,1.027,.104)
  for(const k of hands){
    const x=k*4.526
    box(r.lip,x,15.59,.462,.327,1.98,.187)
    box(steel,x,14.467,edge-.522,.671,5.028,.592,.076)
    t.beam(weld,[x,11.941,edge-3.971],[x,15.498,edge-.414],.47,.531)
    if(mid)for(const j of hands)t.pipe(zinc,[x,15.59+j*.736,.479],[x,15.59+j*.736,.645],.091,6)
  }
}

// The other half of each beam carries service equipment above the
// lanes that have already gone through the check.
function catwalk(r:Yard,edge:number){
  const {box,t,mid,fine}=r
  const front=.613
  box(r.service,0,9.759,(front+edge-.414)*.5,12.061,.479,front-edge+.414,.087)
  box(tread,0,9.974,(front+edge)*.5,11.81,.179,front-edge-.092)
  for(const k of hands){
    const x=k*4.909
    t.beam(steel,[x,8.882,edge-1.342],[x,9.755,.243],.384,.511)
    box(r.hull,x,11.2,edge-.158,1.537,2.172,1.347,.229)
    box(ink,x,11.341,edge+.496,.994,.949,.261,.106)
    box(ceramic,x,11.613,edge+.642,.698,.183,.162)
  }
  for(let i=-2;i<=2;i++)
    box(steel,i*2.891,10.646,front-.101,.129,1.48,.137)
  for(const a of [10.538,11.319])t.pipe(rim,[-5.893,a,front-.061],[5.893,a,front-.061],.082,mid?10:6)
  if(mid)for(let i=-1;i<=1;i++){
    box(rib,i*2.739,10.644,edge-.12,2.386,1.729,1.014,.116)
    intake(r,i*2.739,10.816,edge+.381,1.967,.971,4)
    if(fine)box(ochre,i*2.739,10.182,edge+.381,1.16,.109,.128)
  }
}

function heater(r:Yard,edge:number,check:boolean){
  const {box,t,mid,fine}=r
  const h=check?11.628:11.274
  slab(r,[0,h,13.263,4.228,.697],edge-.271,.084,r.service,.203)
  slab(r,[0,h+.113,12.731,3.829,.511],-.612,.403,r.hull,.134)
  for(const k of hands){
    const u=2.684*k
    intake(r,u,h+.496,.406,4.445,1.831,7)
    t.pipe(weld,[k*5.632,h-1.268,.276],[k*5.632,h+1.351,.276],.347,mid?12:7)
    if(mid)for(const j of hands){
      const a=h+.937*j
      t.pipe(r.lip,[k*5.632,a-.201,.276],[k*5.632,a+.203,.276],.425,fine?12:8)
      box(rib,k*5.632,a,.577,.432,.192,.591)
    }
  }
  box(ink,0,h-1.049,.364,9.81,.645,.249,.071)
  if(mid)for(let j=-5;j<=5;j++)box(steel,j*.853,h-1.031,.494,.637,.239,.116)
}

function manifold(r:Yard,edge:number,check:boolean){
  const {box,t,mid,fine}=r
  const h=check?11.575:10.864
  for(const a of hands){
    const y=h+.828*a
    t.pipe(a<0?steel:clay,[-5.727,y,-.148],[5.727,y,-.148],.571,mid?14:8)
    for(const k of hands){
      const u=k*5.571
      t.pipe(rib,[u,y,edge-.454],[u,y,-.098],.664,mid?14:8)
      t.pipe(brass,[u,y,-.221],[u,y,.451],.746,mid?12:7)
      t.pipe(ink,[u,y,.419],[u,y,.547],.482,mid?12:7)
      if(mid)box(a>0?ochre:weld,u,y,.554,.766,.183,.154,.029)
    }
  }
  for(let j=-2;j<=2;j++){
    const x=j*1.934
    box(cast,x,h,(edge-.27)*.5,.544,3.183,.694-edge,.096)
    if(mid)for(const k of hands){
      const y=h+.828*k
      t.pipe(weld,[x-.157,y,-.148],[x+.157,y,-.148],.682,fine?16:10)
      box(clay,x,y,.511,.54,.441,.307,.049)
      if(fine)t.pipe(zinc,[x,y,.628],[x,y,.739],.114,6)
    }
  }
}

export function carrier(d:Yard,s:1|-1,check:boolean){
  const face=signDepth(d.theme,check),edge=(check?13.4385:8.613)-face
  const side=s<0?1:-1
  const r=returnWall(d,-face*s,7.2*s,side)
  const other=returnWall(d,-face*s,-7.2*s,side)
  channels(r,edge)
  if(d.ice){
    gutter(r,edge)
    heater(other,edge,check)
  }else if(d.dry){
    shade(r,edge)
    manifold(other,edge,check)
  }else{
    wind(r,edge)
    if(check)station(r,edge)
    catwalk(other,edge)
  }
  return r
}
