import { type V, Z } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Car, sides, seal, steel, iron } from '../../../urban/fleet/schedule'
import { end, flank, top, pin, vent } from '../heavy/form'
import { roll } from '../motor/pressingDie'
import { coal, dish, edge, garnet, glass, insertMetal, latch, nickel, scrub, signal, stove, type } from './shop'
import { sash } from './sash'
import { workLoad } from './loads'

const webbing=metal.cord(0x8e5f35)
const canvas=metal.cord(0x716d5b)

// A short single cab on the estate running gear. The removable ladder
// guard attaches to the load bed, on the outside of the rear window.
function cab(b:Car){
  const {t,mid,fine}=b
  const hand=(s:number):V=>[s*.688,.915,1.385]
  const peak=(s:number):V=>[s*.625,1.657,.763]
  sash(b,[peak(-1),peak(1),hand(1),hand(-1)],Z,false,true)
  for(const s of sides){
    const a=(z:number):V=>[s*.838,.915,z],c=(z:number):V=>[s*.73,1.657,z]
    const f=flank(s),n:V=[s,0,0]
    sash(b,[c(-.327),c(.437),a(.901),a(-.349)],n)
    sash(b,[c(.437),c(.689),a(1.192),a(.901)],n)
    t.face([hand(s),a(1.192),c(.689),peak(s)],b.ink,[s,0,1])
    t.beam(b.ink,hand(s),peak(s),.077,.096,mid?.022:0)
    t.beam(b.accent,c(-.327),a(-.349),.113,.119,mid?.026:0)
    t.beam(iron,[s*.824,.916,-.429],[s*.831,.911,1.118],.039,.041)
    t.beam(iron,[s*.792,.958,.886],[s*.884,1.082,.83],.051,.059)
    edge(b,[s*.881,1.117,.933],end(1),b.accent,.156,.143,.171,.052)
    if(!mid)continue
    edge(b,[s*.882,1.118,.752],end(-1),glass,.129,.112,.026,.031)
    // Broad rolled kick spanning the floor, with a narrow workman's
    // step between the arches. All fasteners head outboard.
    dish(b,[s*.934,.617,.199],f,b.ink,1.295,.482,.119,.046,b.ink,.022)
    latch(b,[s*.931,.756,-.259],f,.199)
    edge(b,[s*.946,.343,.007],f,coal,1.747,.121,.111,.034)
    edge(b,[s*.955,.381,.208],f,insertMetal,1.071,.029,.044,.009)
    scrub(b,[s*.955,.382,.209],f,.993,.023,372+s)
    edge(b,[s*.939,.509,.176],f,stove,.984,.079,.054,.017)
    edge(b,[s*.948,.516,.176],f,insertMetal,.906,.024,.021,.009)
    if(fine){
      t.beam(stove,[s*.91,.818,.839],[s*.904,.418,.883],.033,.029,.004)
      for(let j=0;j<4;j++)pin(b,[s*.946,.33,-.764+.5*j],f,.012)
    }
  }
  roll(b,b.ink,[[-.479,.705,.087,.067,0,1.669],[-.308,.763,.081,.052,0,1.71],
    [.412,.756,.09,.067,0,1.702],[.764,.703,.06,.052,0,1.667],[.862,.624,.039,.034,0,1.635]])
  // The steel partition keeps tools out of the cab. Its protected
  // backlight is smoked, independent of the longroof optical drawing.
  roll(b,b.ink,[[-.46,.719,.386,.064,0,1.279],[-.422,.758,.414,.073,0,1.263],
    [-.317,.749,.402,.058,0,1.271]])
  dish(b,[0,1.381,-.484],end(-1),iron,1.229,.432,.074,.036,glass,.016)
  for(const s of sides)t.box(iron,[s*.724,.92,-.376],[.201,.267,.151],mid?.037:0)
}

function guard(b:Car){
  const {t,fine,mid}=b
  for(const s of sides){
    const x=s*.769
    t.box(iron,[x,1.128,-.624],[.178,.246,.214],mid?.022:0)
    t.beam(stove,[x,1.148,-.626],[x,1.737,-.547],.093,.086,mid?.014:0)
    t.beam(stove,[x,1.74,-.552],[s*.613,1.83,-.531],.087,.081,mid?.017:0)
    t.beam(coal,[x,1.227,-.876],[x,1.58,-.583],.059,.06,mid?.011:0)
    if(mid){
      edge(b,[s*.784,1.796,-.546],flank(s),coal,.149,.137,.124,.046)
      edge(b,[s*.794,1.803,-.546],flank(s),signal,.118,.064,.043,.021)
    }
    if(fine)for(const h of [1.086,1.172])pin(b,[s*.858,h,-.669],flank(s),.017)
  }
  t.box(stove,[0,1.819,-.535],[1.28,.098,.104],mid?.024:0)
  edge(b,[0,1.812,-.605],end(-1),garnet,.429,.052,.057,.017)
  for(const y of [1.26,1.535])t.pipe(iron,[-.766,y,-.598],[.766,y,-.598],.022,mid?10:6)
  if(!mid)return
  for(let j=-4;j<=4;j++)
    t.pipe(steel,[.139*j,1.237,-.597],[.139*j,1.815,-.556],.009,6)
}

function bed(b:Car){
  const {t,fine,mid}=b
  // Keep the ribbed upper deck on its existing freight datum. The
  // bottom skin clears the 734 mm rear wheelhouse by six millimetres.
  edge(b,[0,.803,-1.35],top,stove,1.704,1.987,.063,.047)
  t.box(iron,[0,.813,-.439],[1.617,.374,.122],mid?.026:0)
  if(mid)for(let i=-6;i<=6;i++){
    const x=i*.114
    roll(b,coal,[[-2.203,.041,.01,.008,x,.806],[-2.131,.041,.019,.011,x,.818],
      [-.621,.041,.019,.011,x,.818],[-.502,.037,.011,.008,x,.808]])
  }
  for(const s of sides){
    const x=.842*s,f=flank(s)
    roll(b,b.ink,[[-2.307,.066,.166,.032,x,1.019],[-2.149,.087,.219,.056,x,1.011],
      [-.581,.083,.207,.038,x,1.019],[-.428,.077,.149,.042,x,.982]])
    edge(b,[x,1.226,-1.393],top,iron,.163,1.896,.074,.033)
    dish(b,[s*.946,1.081,-1.424],f,b.ink,1.578,.203,.077,.024,b.accent,.009)
    if(!mid)continue
    edge(b,[s*.941,1.058,-2.224],f,coal,.124,.18,.078,.027)
    edge(b,[s*.952,1.084,-2.225],f,garnet,.081,.083,.023,.018)
    // Vertical rub blocks protect the tailgate corners. The upper
    // hinge half bolts to the load wall behind the two sprung catches.
    edge(b,[s*.916,.86,-2.237],f,iron,.116,.234,.079,.029)
    edge(b,[s*.927,.864,-2.237],f,coal,.069,.13,.034,.015)
    if(s<0){
      dish(b,[-.957,1.099,-1.735],f,iron,.258,.161,.059,.021,coal,.015)
      t.pipe(stove,[-.929,1.099,-1.761],[-.956,1.099,-1.761],.055,14)
      t.pipe(steel,[-.943,1.099,-1.761],[-.963,1.099,-1.761],.044,12)
      edge(b,[-.964,1.099,-1.761],f,iron,.071,.021,.015,.008)
    }
    // Recessed tie cleats, worn training edge and capped stake holes.
    for(const z of [-2.136,-1.323,-.851]){
      edge(b,[x,1.231,z],top,seal,.086,.117,.031,.023)
      t.pipe(steel,[s*.769,1.137,z-.061],[s*.769,1.137,z+.061],.027,8)
      if(fine)for(const q of sides)pin(b,[s*.937,1.08,z+.031*q],f,.011)
    }
    scrub(b,[x,1.226,-1.464],top,.121,.813,s+39)
    if(fine)t.box(iron,[x,1.23,-1.93],[.136,.019,.05],.006)
  }
  // Offset canvas tool chest lashed to the anchor strip, leaving a
  // deep unoccupied portion of the bed visible from the motorway.
  const box:V=[.26,.941,-.934]
  t.box(canvas,box,[.859,.277,.573],mid?.044:0)
  edge(b,[.26,1.129,-.934],top,canvas,.903,.612,.107,.067)
  for(const x of [-.016,.547]){
    t.box(webbing,[x,1.13,-.946],[.054,.017,.628])
    for(const q of sides){
      t.beam(webbing,[x,1.13,-.946+.31*q],[x,.788,-.946+.348*q],.056,.017)
      if(fine)t.box(nickel,[x,.969,-.946+.329*q],[.076,.051,.033],.006)
    }
  }
  if(mid)latch(b,[.261,.958,-1.238],end(-1),.19)
}

function nose(b:Car){
  const {t,mid,fine}=b
  // A deeper front pressing than the estate with a bolt-on black
  // grille and an alloy tow block, matched to the same optical trays.
  for(const s of sides){
    const f=end(s)
    roll(b,iron,[[s*2.058,.811,.121,.058,0,.375],[s*2.244,.888,.118,.064,0,.371],
      [s*2.353,.835,.112,.049,0,.367],[s*2.409,.728,.081,.037,0,.348]])
    edge(b,[0,.633,2.361*s],f,coal,.694,.438,.281,.073)
    for(const q of sides){
      const x=q*.839
      t.box(iron,[x,.61,s*2.17],[.172,.473,.273],mid?.057:0)
      if(mid){
        edge(b,[x,.407,s*2.336],f,stove,.151,.181,.172,.029)
        t.pipe(insertMetal,[.559*q,.366,s*2.33],[.559*q,.366,s*2.413],.041,12)
        t.pipe(seal,[.559*q,.366,s*2.397],[.559*q,.366,s*2.421],.026,10)
      }
    }
    if(s>0)vent(b,[0,.591,2.407],f,.515,.161,4,stove)
    else edge(b,[0,.56,-2.424],f,b.ink,.491,.159,.107,.031)
  }
  roll(b,b.ink,[[1.26,.757,.083,.043,0,.904],[1.518,.839,.099,.059,0,.912],
    [1.943,.87,.11,.064,0,.898],[2.163,.84,.098,.047,0,.871],[2.323,.733,.052,.039,0,.851]],true)
  edge(b,[0,.818,2.347],end(1),iron,.791,.214,.237,.051)
  if(mid){
    vent(b,[0,.831,2.387],end(1),.623,.147,5,coal)
    // A slim rain lip ties the two impact posts together. The grille
    // badges sit in the shoulder outside the beam cassettes.
    roll(b,b.ink,[[2.192,.756,.048,.032,0,.883],[2.267,.833,.048,.039,0,.862],
      [2.366,.701,.037,.019,0,.899],[2.39,.484,.018,.016,0,.898]])
    for(const s of sides){
      const x=s*.509
      roll(b,b.accent,[[1.389,.078,.024,.019,x,.965],[1.671,.089,.037,.031,x,.991],
        [2.063,.063,.029,.018,x,.953],[2.196,.039,.024,.017,x,.909]])
      if(fine)pin(b,[x,1.023,1.655],top,.017)
      edge(b,[s*.584,.812,2.348],end(1),iron,.296,.081,.192,.018)
      edge(b,[s*.604,.81,2.356],end(1),stove,.179,.042,.033,.012)
    }
  }
  const tail=end(-1)
  edge(b,[0,.979,-2.322],tail,coal,1.676,.451,.177,.062)
  dish(b,[0,.986,-2.353],tail,b.ink,1.597,.415,.062,.049,b.ink,.019)
  edge(b,[0,1.181,-2.362],tail,iron,1.673,.065,.108,.024)
  if(mid){
    latch(b,[0,1.078,-2.372],tail,.277)
    scrub(b,[0,1.187,-2.362],tail,1.463,.036,78)
    for(const s of sides){
      t.pipe(steel,[s*.385,.797,-2.342],[s*.691,.797,-2.342],.036,12)
      t.pipe(stove,[s*.507,.797,-2.339],[s*.626,.797,-2.339],.043,12)
      edge(b,[s*.697,.988,-2.361],tail,stove,.089,.158,.064,.017)
      edge(b,[s*.697,1.017,-2.381],tail,steel,.061,.068,.052,.011)
      if(fine)pin(b,[s*.697,.954,-2.361],tail,.013)
    }
    edge(b,[.408,.984,-2.347],tail,coal,.381,.103,.033,.019)
    type(b,[.408,.984,-2.347],tail,'4WD',.264,.067)
  }
}

export function pickup(b:Car){
  cab(b)
  bed(b)
  workLoad(b)
  guard(b)
  nose(b)
}
