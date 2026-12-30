import { metal } from '../../port/metalwork'
import { roll, tilt, X, Y, Z } from '../../vessel/geometry'
import { type Stand, iron, edge, rubber, charcoal, sizes, tin } from './merchStand'
import { bronze, carbon, cell, flex, gun, leather, ledger, opal, saddle, wax } from './boxDesk'

const red=metal.grit(0x713a2a)
const press=metal.enamel(0x363e3d),powder=metal.grit(0x796a54)
const paper=metal.grit(0xbb9f79)
const cord=metal.cord(0x635744)

// Braced roll-top. The last drawer is still available for exchanges.
// A folded steel housing encloses the chain run on the aisle side.
function archive(q:Stand,h:number){
  const {box,t,at,pipe}=q
  const x=3.448
  box(leather,x,1.039,-1.381,1.974,1.856,.451)
  box(saddle,x,.801,-1.124,1.653,1.239,.139)
  for(const s of sizes){
    const u=x+s*.911
    box(gun,u,1.026,-1.121,.169,1.843,.711)
    box(wax,u,1.239,-.798,.097,1.314,.196)
    box(charcoal,u,.267,-.885,.237,.301,.529)
    box(edge,u,.466,-.783,.202,.073,.263)
  }
  box(iron,x,1.875,-.911,2.077,.324,.746)
  t.box(red,at(x,2.012,-.768),[2.206,.149,.659],0,roll(.188))
  box(press,x,1.365,-.93,1.702,.845,.208)
  const n=6
  for(let i=0;i<n;i++){
    const y=1.021+i*.132
    t.box(i===0?powder:leather,at(x,y,-.837),[1.66,.114,.073],0,roll(.268))
  }
  box(iron,x,.961,-.785,1.757,.117,.243)
  box(bronze,x-.196,.95,-.661,.456,.064,.072)
  for(const s of sizes){
    const u=x+s*.396
    box(press,u,.349,-.881,.761,.466,.701)
    box(s<0?powder:charcoal,u,.386,-.562,.663,.272,.211)
    // A folded pull clears the fingers by 44 mm. The left drawer
    // has the worn key plate, the right one keeps an index slip.
    box(iron,u,.39,-.462,.336,.104,.036)
    for(const k of sizes)box(gun,u+k*.13,.403,-.421,.036,.058,.077)
    t.box(tin,at(u,.415,-.386),[.292,.031,.053],0,roll(.277))
    if(s<0){
      pipe(bronze,[u+.252,.412,-.482],[u+.252,.412,-.426],.032,8)
      box(carbon,u+.252,.409,-.425,.009,.034,.008)
    }else{
      box(saddle,u-.238,.429,-.459,.121,.061,.049)
      box(paper,u-.238,.431,-.434,.096,.038,.008)
    }
  }
  box(iron,x,.615,-.838,1.745,.102,.877)
  box(carbon,x,.657,-.798,1.706,.046,.789)
  // A few folded house programmes under a spring keeper. No loose reel.
  box(paper,x-.126,.718,-.661,.247,.085,.321)
  box(ledger,x-.135,.756,-.648,.218,.031,.316)
  t.box(press,at(x-.113,.779,-.629),[.26,.029,.069],0,tilt(-.064))
  box(red,x-.179,.771,-.542,.078,.006,.046)
  box(iron,x-.076,.772,-.537,.067,.007,.012)
  box(gun,x-.114,.745,-.634,.077,.116,.035)
  // A rack-stop on the inner rail allows the shutter to stay ajar.
  box(charcoal,x+.812,1.145,-.797,.092,.326,.164)
  pipe(tin,[x+.814,1.132,-.767],[x+.814,1.132,-.671],.031,7)
  const u=x+.937
  pipe(gun,[u,1.716,-.864],[u,1.716,-.512],.147,12)
  t.band(bronze,at(u,1.716,-.571),.012,.088,.139,.094,.006,12,[Z,X,Y])
  pipe(iron,[u,1.716,-.566],[u,1.716,-.479],.079,8)
  box(saddle,u,1.399,-.672,.179,.467,.179)
  box(press,u,1.312,-.596,.124,.303,.12)
  box(wax,u,1.374,-.527,.048,.09,.057)
  box(iron,x,h+.077,-1.16,1.324,.179,.298)
}

// Manually indexed check press, shallow job trays and a hooded
// task light. Only the ticket being checked is exposed to the street.
function exchange(q:Stand,h:number){
  const {box,t,at,pipe}=q
  const x=-3.321
  box(powder,x,.833,-1.51,1.971,1.445,.24)
  box(iron,x,.778,-1.366,1.746,1.291,.156)
  const a=x-.688
  box(saddle,a,.978,-1.226,.211,1.762,.557)
  t.beam(gun,at(a,1.121,-1.11),at(x+.438,1.847,-1.098),.099,.123)
  box(gun,x-.071,1.817,-1.074,1.657,.128,.427)
  t.box(press,at(x-.086,1.756,-.876),[1.315,.17,.387],0,roll(.349))
  box(bronze,x-.091,1.696,-.704,1.298,.057,.076)
  cell(q,opal,x-.124,1.682,-.666,.583,.016)
  flex(q,.016,.064,[a,1.741,-1.127],[a-.169,1.682,-.923],
    [a-.158,1.377,-.921],[a,1.29,-1.118])
  box(saddle,x,.762,-1.251,1.276,1.031,.239)
  for(const s of sizes){
    const u=x+.1+s*.284
    box(powder,u,.831,-1.128,.5,.566,.151)
    box(iron,u,.792,-.989,.473,.146,.243)
    box(cord,u,.737,-.912,.462,.067,.341)
    t.box(s<0?red:paper,at(u,.956,-1.017),[.327,s<0?.373:.295,.076],0,roll(-.133))
    box(gun,u,.826,-.833,.466,.127,.138)
    box(bronze,u,.847,-.762,.135,.064,.028)
  }
  const u=x+.663
  box(wax,u,.732,-1.099,.311,1.157,.472)
  box(gun,u,.873,-.846,.216,.586,.119)
  for(const k of sizes){
    pipe(iron,[u,.865+k*.167,-.825],[u,.865+k*.167,-.743],.067,8)
    pipe(k===1?bronze:carbon,[u,.865+k*.167,-.773],[u,.865+k*.167,-.723],.052,8)
  }
  // A compact toggle lays over the rear jaw. The punch, blank and hand
  // lever share an axis, flanked by the two split uprights.
  const p=x+.064
  box(iron,p,h+.047,-.621,.478,.117,.462)
  box(leather,p,h+.107,-.586,.401,.051,.386)
  box(ledger,p-.046,h+.134,-.465,.155,.007,.093)
  box(press,p-.083,h+.137,-.467,.059,.005,.032)
  box(red,p-.001,h+.137,-.445,.008,.006,.046)
  for(const s of sizes)box(press,p+s*.102,h+.232,-.695,.071,.311,.192)
  // A sliding guide, die and collar leave the narrow ticket slot
  // visible from the street. The die bears on a replaceable cutting mat.
  q.round(gun,p,h,-.516,[[.129,0],[.129,.052],[.139,.052],[.143,.046],[.143,0]],8)
  pipe(tin,[p,h+.14,-.516],[p,h+.278,-.516],.022,8)
  q.round(bronze,p,h,-.516,[[.197,0],[.197,.037],[.212,.041],[.239,.04],
    [.244,.054],[.28,.054],[.28,0]],9)
  t.box(gun,at(p,h+.296,-.639),[.155,.081,.279],0,roll(.157))
  pipe(iron,[p-.183,h+.367,-.668],[p+.185,h+.367,-.668],.041,10)
  t.beam(wax,at(p,h+.366,-.666),at(p,h+.536,-.438),.052,.047)
  pipe(rubber,[p-.123,h+.523,-.461],[p+.123,h+.523,-.461],.026,8)
  for(const s of sizes){
    pipe(bronze,[p+s*.14,h+.367,-.668],[p+s*.165,h+.367,-.668],.054,8)
    box(gun,p+s*.179,h+.065,-.43,.064,.037,.108)
  }
  // Twin blank magazines and a shallow feed cover. All stock is below
  // the retaining lip, away from the public transfer pad.
  box(charcoal,x-.49,h+.166,-.657,.396,.355,.446)
  box(press,x-.491,h+.325,-.665,.374,.126,.455)
  box(carbon,x-.491,h+.261,-.431,.26,.056,.062)
  box(tin,x-.497,h+.259,-.396,.157,.024,.033)
  box(iron,x-.336,h+.087,-.431,.047,.065,.038)
  box(powder,x-.489,h+.317,-.417,.33,.035,.053)
  box(iron,x-.489,h+.347,-.618,.303,.099,.269)
  t.box(gun,at(x-.498,h+.39,-.575),[.247,.042,.191],0,roll(.102))
  box(iron,x-.502,h+.158,-.439,.218,.067,.033)
  box(red,x-.565,h+.161,-.422,.051,.048,.019)
  flex(q,.013,.072,[x-.661,h+.138,-.741],[x-.788,h+.19,-.79],
    [x-.814,h+.178,-.971],[x-.67,h+.175,-1.18])
}

export function opera(q:Stand,h:number){
  exchange(q,h)
  archive(q,h)
}
