import { formedTube, metal } from '../../../port/metalwork'
import { type Rig, ahead, bronze, edge, nickel, pair, seal, steel } from './kit'
import { aluminium, amber, cream, marine, mint, oxideRed, pool, resin, safety } from './watchTask'

const cable=metal.elastic(0x41312d),sleeve=metal.elastic(0x95382b)
const bus=metal.enamel(0xaa6842),bakelite=metal.carbon(0x533027)
const ceramic=metal.ceramic(0xc5bc9d),iron=metal.enamel(0x46515c)

// Enclosed load isolator. The handle is supported on both ends by
// the gang shaft. A viewing slit shows whether each pole made contact.
function isolator(b:Rig,x:number){
  const {box,plate,fine,rod,t,at,ice,dry}=b
  const colour=ice?marine:dry?safety:iron
  plate(resin,x,1.756,.211,.786,1.083,.232,.039)
  plate(colour,x,1.762,.314,.707,.996,.107,.021)
  plate(steel,x,1.646,.373,.538,.562,.052,.032)
  box(seal,x,1.657,.402,.487,.445,.039)
  for(const s of pair){
    const a=x+s*.129
    plate(cream,a,1.656,.429,.193,.339,.067,.013)
    box(bakelite,a,1.727,.469,.096,.143,.02)
    box(bus,a,1.719,.478,.041,.074,.019)
    box(ice?mint:amber,a,1.751,.486,.054,.02,.011)
    rod(steel,[a,1.556,.446],[a,1.556,.503],.048,10)
    t.beam(s===1?iron:resin,at(a,1.556,.486),at(a,1.674,.6),.031,.034)
    b.bolt(a,1.556,.503,.016)
    if(fine){
      box(aluminium,x+s*.314,1.652,.372,.027,.564,.029)
      for(const y of [1.336,2.197])b.bolt(x+s*.277,y,.3675,.015)
    }
  }
  rod(oxideRed,[x-.181,1.665,.593],[x+.181,1.665,.593],.037,11)
  box(cream,x,2.118,.373,.446,.153,.037)
  for(const s of pair){
    const a=x+s*.126
    rod(resin,[a,2.12,.382],[a,2.12,.42],.048,10)
    rod(s<0?aluminium:bus,[a,2.12,.407],[a,2.12,.434],.029,9)
  }
  // Service socket and strain relief below the isolator.
  for(const s of pair){
    const v=x+s*.107
    rod(iron,[v,1.142,.222],[v,1.244,.222],.072,12)
    rod(s>0?cable:sleeve,[v,.328,.222],[v,1.16,.222],.029,10)
  }
  box(steel,x,.253,.207,.544,.218,.219)
  box(iron,x,.118,.205,.311,.202,.134)
}

// Two circuits leave the isolator through opposite supply and return
// sleeves. Raised copper lugs bolt straight onto the charging header.
// A frost build uses a removable heater wrap. A dust build keeps its
// pilot line in an all-metal chase with a separate ground braid.
function feed(b:Rig,x:number,hand:number){
  const {box,at,t,rod,mid,fine,ice,dry}=b
  const start=mid+hand*1.182,stop=x-hand*.312
  const c=(start+stop)*.5,w=Math.abs(stop-start)
  if(dry)box(iron,c,2.133,.182,w+.041,.289,.144)
  for(const s of pair){
    const y=2.131+.076*s
    rod(s>0?bus:dry?bronze:iron,[start,y,.288],[stop,y,.288],.031,10)
    for(const v of [start+hand*.061,stop-hand*.067])
      rod(ice?ceramic:steel,[v-.035,y,.288],[v+.036,y,.288],.052,9)
    if(ice)rod(s>0?oxideRed:marine,[start+hand*.086,y,.288],[stop-hand*.081,y,.288],.043,12)
    if(fine)box(nickel,c,y,.326,.043,.067,.024)
  }
  box(aluminium,c,2.132,.21,.064,.292,.224)
  b.bolt(c,2.133,.322,.013)
  // One low-current sense lead drops from the instrument rail. Its
  // route stays behind the bench and clear of the pedestrian apron.
  const a=mid+hand*1.081
  formedTube(t,ice?cable:marine,[at(a,1.627,.19),at(a,1.627,.301),at(a+hand*.239,1.627,.301),
    at(a+hand*.239,1.438,.301),at(x-hand*.332,1.438,.301)],.014,.041,fine?8:6)
  const q=x-hand*.403
  rod(bronze,[q-hand*.027,1.438,.301],[q+hand*.047,1.438,.301],.032,9)
}

// End-fed copper bars and two current transformers in the Alpine shop.
// Frost carries a heated trunk. Copper's mesh hood keeps out abrasive grit.
function riser(b:Rig,x:number){
  const {box,rod,t,at,ice,dry,fine}=b
  box(steel,x,3.103,.201,.614,.126,.231)
  box(resin,x,2.707,.164,.469,.762,.118)
  if(ice){
    for(const s of pair){
      const a=x+.124*s
      rod(s<0?cream:aluminium,[a,2.279,.27],[a,3.069,.27],.082,12)
      for(const y of [2.394,2.947])rod(steel,[a,y,.27],[a,y+.061,.27],.089,11)
    }
    box(marine,x,2.698,.311,.514,.107,.102)
    box(cream,x+.153,2.701,.36,.123,.034,.018)
  }else if(dry){
    box(safety,x,2.651,.24,.528,.776,.186)
    box(seal,x,2.708,.342,.447,.531,.032)
    for(let j=0;j<(fine?8:5);j++)box(aluminium,x,2.49+j*(fine?.061:.103),.372,.422,.026,.043)
    box(oxideRed,x,2.396,.341,.307,.049,.029)
  }else{
    for(const s of pair){
      const a=x+s*.118
      box(bus,a,2.673,.284,.073,.823,.057)
      rod(steel,[a,2.618,.209],[a,2.618,.294],.072,10)
      t.band(ceramic,at(a,2.618,.294),-.054,.063,.095,.052,.004,fine?16:9,ahead)
      for(const y of [2.359,2.872]){
        box(bakelite,a,y,.274,.148,.078,.141)
        b.bolt(a,y,.3445,.014)
      }
    }
  }
  if(fine)for(const s of pair)b.bolt(x+s*.216,3.112,.3165,.018)
}

// An air-cooled resistor bank absorbs power on the discharge cycle.
// Its shrouded fan is above the auxiliary bench, independent of the
// intake grille under the main table.
function sink(b:Rig,x:number,s:number){
  const {box,plate,at,t,rod,fine,ice,dry,mid}=b
  const width=.828
  plate(ice?marine:dry?iron:aluminium,x,2.343,.233,width,.462,.271,.035)
  const a=x+s*.199
  rod(resin,[a,2.35,.334],[a,2.35,.381],.169,16)
  t.band(edge,at(a,2.35,.373),-.013,.027,.164,.144,0,fine?19:11,ahead)
  rod(steel,[a,2.35,.369],[a,2.35,.407],.039,10)
  for(let j=0;j<5;j++){
    const d=j*1.256637
    const arm=(r:number,u:number)=>at(a+r*Math.cos(u),2.35+r*Math.sin(u),.388)
    t.beam(iron,arm(.028,d),arm(.134,d+.408),.041,.012)
  }
  const u=x-s*.184
  box(seal,u,2.349,.363,.306,.301,.037)
  for(let j=0;j<(fine?6:4);j++)box(ice?aluminium:bus,u,2.232+j*(fine?.046:.077),.392,.278,.019,.041)
  const v=mid+s*1.274
  for(const j of pair){
    const z=.268+j*.051
    formedTube(t,j>0?sleeve:cable,[at(mid+s*1.163,2.123,z),at(v,2.123,z),
      at(v,2.366,z),at(x-s*.343,2.366,z)],.021,.05,fine?8:6)
  }
}

export function serviceOffset(span:number){
  return Math.min(2.272,span*.5-.552)
}
export function circuitFeed(b:Rig){
  const first=b.t.pos.length/3
  const hand=-b.p.hand,d=serviceOffset(b.span),x=b.mid+hand*d
  isolator(b,x)
  riser(b,x)
  feed(b,x,hand)
  sink(b,b.mid-hand*d,-hand)
  pool(b,first,b.mid,2.514,1.131,2.332)
}
