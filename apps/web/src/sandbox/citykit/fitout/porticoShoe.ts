import type { Bearing } from './supports'
import { station } from './ballastKit'
import { cheek } from './pierSide'
import { brass,green,gun,hands,iron,seal,steel } from './supportsKit'
import { bite,bronze,cold,cut,finish,pin,rose,sill,tar,wet,zinc } from './porticoKit'

// A closed ice boot. The lower relief is replaceable, with a rolled
// scuff bar accessible from the ticket queue and a removable filter on
// the opposite side. Both sit against the same insulated throat.
function jacket(a:Bearing,s:number){
  const {at,t,corner,hand,fine,h}=a
  const x=corner?.696:.6075,w=x+.0565
  const {block,nosing,fold,nut}=station(t,at(s*w,0,-.057),[s,0,0])
  const outside=s===hand
  const colour=outside?cold:gun
  const lip=corner?.493:.448
  block(tar,0,1.062,.061,lip+.045,-.014,.027)
  fold(sill,.006,1.032,[[lip-.039,.008],[lip-.023,.067],[lip+.008,.067],[lip+.051,-.006]],true)
  block(colour,-.067,.682,.103,lip-.058,.021,.044)
  // The dry feed climbs from the existing heater head to its sleeve,
  // below the slab. Leave the hand pockets and the inclined lamp free.
  const side=cheek(a,s)
  const hi=h-(corner?1.631:1.374)
  const u=outside?.146:-.127
  side.block(tar,x+.006,(hi+3.468)*.5,u,.273,hi-3.453,.107)
  side.block(colour,x+.063,(hi+3.594)*.5,u-.034,.147,hi-3.545,.067)
  if(!fine)return
  nosing(sill,.012,.129,1.081,.015,.073,corner?1:0)
  const r=outside?-.267:.182
  block(bite,r,.209,.197,lip-.064,.041,.058)
  if(outside){
    // Two captive dogs retain a smooth cover on the customer side.
    block(cut,r,.154,.211,lip-.091,.052,.074)
    nut(zinc,r,.279,.074,.043)
    block(steel,r,.061,.269,.289,.082,.095)
  }else{
    for(let i=0;i<3;i++){
      const y=.227+.055*i
      fold(i===1?iron:sill,r,.186,[[y-.024,.047],[y,.083],[y+.028,.049]])
    }
  }
  for(const k of hands){
    block(k<0?cut:iron,.459*k,.101,.144,lip-.043,.013,.052)
    nut(k===s?pin:sill,.459*k,lip-.116,.052,.031)
  }
  block(iron,.35,.126,.207,.379,.014,.067)
  block(outside?rose:sill,.35,.076,.253,.328,.061,.077)
  const run=u+.097
  const c=side.point
  t.pipe(outside?brass:steel,c(x+.078,3.469,run),c(x+.078,hi+.018,run),.031,8)
  const y=outside?4.651:4.093
  for(const v of [3.663,y,hi-.134]){
    side.block(iron,x+.077,v,u,.347,.077,.077)
    side.block(zinc,x+.121,v,run,.093,.051,.041)
  }
  // A protected return pipe passes the upper edge of the service
  // housing. Bellows below the socket take up thermal movement.
  side.block(steel,x+.021,3.532,u,.341,.134,.182)
  side.block(cold,x+.036,hi-.042,u,.352,.119,.196)
  if(!outside){
    side.block(iron,x+.006,.816,-.058,.291,.365,.131)
    side.block(zinc,x+.043,.846,-.058,.209,.091,.083)
  }
}

// Stone coping and a gravity chute. The two ends are held together by
// keys cast into the dry side of the fork. Keep the wet cheek and its
// existing brass bottle refill usable from the cross passage.
function coping(a:Bearing){
  const {hand,t,at,corner,fine}=a
  const {fold,block,nosing,nut}=station(t,at(0,0,.6115),[0,0,1])
  const u=-hand*(corner?.181:.094),w=corner?.52:.912
  fold(green,u,w,[[.11,-.019],[.139,.046],[.304,.046],[.344,-.011]],true)
  const back=station(t,at(0,0,-.6555),[0,0,-1])
  back.block(wet,0,.929,.055,.273,-.017,.036)
  if(!fine)return
  block(tar,u,w-.102,.18,.272,.032,.051)
  const width=(w-.213)/3
  for(let j=-1;j<=1;j++){
    const x=u+j*width
    fold(j?cut:bronze,x,width-.021,[[.186,.04],[.207,.059],[.243,.061],[.28,.038]])
  }
  for(const s of hands)nut(pin,u+s*(w*.5-.043),.226,.046,.026)
  back.nosing(bronze,0,.238,.818,.027,.089,1)
  // The exposed inspection riser sits against the far side of the
  // stone with a two-part casting at its base and a bolted top clamp.
  const arm=station(t,at(0,0,-.474),[0,0,-1])
  const x=-hand*.141
  arm.block(iron,x,.216,.806,3.261,-.017,.034)
  arm.block(green,x,.101,.848,3.209,.031,.056)
  arm.block(sill,x,.27,.842,1.233,.016,.089)
  arm.block(bronze,x,.154,.918,1.191,.085,.108)
  for(const y of [1.505,2.951]){
    arm.block(cut,x,.324,y-.046,y+.057,-.014,.076)
    arm.nut(pin,x+.113,y,.076,.027)
  }
}

// Load guard folded back around the deep web. The orange end shoes can
// be replaced separately from the blackened sill. A pulled inspection
// cable returns to the junction on the back, away from the call point.
function plough(a:Bearing){
  const {hand,corner,t,at,fine}=a
  const high=corner?.713:.524
  const rear=station(t,at(0,0,-.6465),[0,0,-1])
  const front=station(t,at(0,0,.6545),[0,0,1])
  rear.block(iron,0,.832,.11,high-.04,-.049,.051)
  rear.fold(rose,0,.838,[[.094,-.036],[.127,.079],[.208,.083],[.247,.009]],true)
  front.fold(iron,0,.827,[[high-.149,-.011],[high-.113,.049],[high-.072,.052],[high-.041,-.009]],true)
  if(!fine)return
  rear.nosing(sill,.013,.166,.806,.061,.124,0)
  for(const s of hands){
    const x=s*.329
    rear.block(rose,x,.123,.246,high-.072,.041,.093)
    rear.nut(pin,x,high-.145,.093,.041)
    front.block(rose,x,.102,high-.153,high-.046,.033,.074)
    front.nut(zinc,x,high-.101,.074,.033)
  }
  rear.block(bite,-hand*.029,.344,.247,high-.083,.032,.073)
  rear.block(steel,-hand*.029,.214,high-.178,high-.143,.061,.098)
  const p=station(t,at(0,0,-.513),[0,0,-1])
  // Mount against the existing cable ties, clear of the two gauges.
  p.block(cut,hand*.098,.19,1.192,2.199,.017,.082)
  p.block(rose,hand*.098,.104,1.228,2.165,.073,.106)
  for(const y of [1.265,2.043]){
    p.block(iron,hand*.093,.251,y-.037,y+.052,.069,.132)
    p.nut(sill,hand*.121,y,.132,.034)
  }
}

export function porticoShoe(a:Bearing,first:number){
  if(a.b.ice)for(const s of hands)jacket(a,s)
  else if(a.b.dry)plough(a)
  else coping(a)
  finish(a.b,first,false)
}
