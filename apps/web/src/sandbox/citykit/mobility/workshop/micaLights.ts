import { type Car, iron, sides, steel } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { diode } from '../../../motorpool/shop'
import { end, insert, pin } from '../heavy/form'
import { press, roll } from '../motor/pressingDie'
import { sheet } from '../motor/die'
import { cast, flint, fog, orbit, silver } from './marqueShell'
import { coal } from './shop'

const amber=metal.glass(0xb5662a),reed=metal.satin(0x59827b)
const lens=metal.glass(0x475b62),ceramic=metal.carbon(0x283232)

// One recessed brow around both headlights. Bring the corners out from
// the leading edge of the fairing and then sweep into the front wings.
// The top hem keys into the bonnet. The lower lip keys into the bumper.
function brow(b:Car,s:number){
  const {mid}=b
  // span, plane, base of optic, crest, extension behind lamp
  const spans=[
    [0,2.012,.644,.809,.193],[.102,2.014,.641,.812,.213],
    [.188,2.022,.642,.815,.213],[.255,2.028,.64,.816,.188],
    [.314,2.035,.631,.811,.211],[.387,2.038,.597,.814,.203],
    [.478,2.041,.575,.816,.207],[.624,2.044,.562,.817,.208],
    [.746,2.043,.574,.821,.208],[.787,2.039,.589,.823,.172],
    [.821,2.023,.603,.828,.165],[.851,1.982,.631,.834,.149],
    [.884,1.897,.653,.839,.123],[.899,1.818,.667,.845,.113],
    [.904,1.763,.671,.847,.083],
  ]
  const keys=mid?spans:spans.filter((_,i)=>[0,3,5,7,9,11,13].includes(i))
  const rows=keys.map(([x,z,low,top,d])=>{
    const h=top-low
    const p=(y:number,off:number):V=>[s*x,y,z+off]
    if(!mid)return [p(low-.063,-d),p(low-.024,.001),p(low,.004),
      p(top-.017,0),p(top,-.009),p(top+.022,-d)]
    return [
      p(low-.115,-d),p(low-.084,-.038),p(low-.043,-.002),p(low-.028,.007),
      p(low-.016,.009),p(low-.011,.007),p(low,-.004),p(low+.012,-.005),
      p(low+h*.42,0),p(top-.039,.002),p(top-.024,.001),
      p(top-.018,.007),p(top-.012,.009),p(top-.006,.008),
      p(top+.003,-.003),p(top+.011,-.066),p(top+.012,-d),
    ]
  })
  if(mid){
    press(b,b.ink,rows,s,0,4)
    press(b,flint,rows,s,4,6)
    press(b,orbit,rows,s,6,10)
    press(b,b.accent,rows,s,10,12)
    press(b,coal,rows,s,12,14)
    press(b,b.ink,rows,s,14,16)
  }else{
    press(b,b.ink,rows,s,0,2)
    press(b,orbit,rows,s,2,4)
    press(b,b.ink,rows,s,4,5)
  }
  const end=rows.at(-1)!
  const back=(v:V):V=>[v[0],v[1],1.665]
  for(let i=1;i<end.length;i++)
    sheet(b,b.ink,end[i-1],end[i],back(end[i]),back(end[i-1]),[s,0,0])
}

// The running light occupies an angled, tapered channel in the common
// brow. The channel steps in twice from the moulded seat to the lens.
// Every emitting face is on the exact electrical datum, even at distance.
function strip(b:Car,s:number,profile:[number,number][],signal=false){
  const p=(i:number,z:number):V=>[s*profile[i][0],profile[i][1],z]
  const glass=profile.map((_,i)=>p(i,2.065))
  b.rig.skin(signal?0xffac33:0xdaedf1,glass,[0,0,1],signal?9:diode)
  const centre=profile.reduce((a,v)=>[a[0]+v[0]*.25,a[1]+v[1]*.25],[0,0])
  for(let j=0;j<4;j++){
    const k=(j+1)%4
    const n:V=[s*((profile[k][0]+profile[j][0])*.5-centre[0]),
      (profile[k][1]+profile[j][1])*.5-centre[1],0]
    const z=b.mid?2.057:2.018
    sheet(b,signal?amber:silver,glass[j],glass[k],p(k,z),p(j,z),n)
    if(b.mid)sheet(b,ceramic,p(j,z),p(k,z),p(k,2.019),p(j,2.019),n)
  }
}

function projector(b:Car,s:number,x:number,y:number,r:number){
  const {t,fine,mid}=b
  const c:V=[s*x,y,2.017],n=fine?24:mid?13:8
  t.turn(iron,c,[[-.019,0],[-.019,r*1.08],[.031,r*1.087],[.039,r*.976],
    [.041,r*.895],[.038,r*.798],[.029,r*.744],[.029,0]],n,end(1))
  t.turn(fog,c,[[.024,0],[.023,r*.824],[.036,r*.754],[.044,r*.438],
    [.045,r*.253],[.045,0]],n,end(1))
  if(mid)t.band(steel,c,.038,.042,r*.954,r*.844,.001,n,end(1))
  if(!fine)return
  t.band(lens,c,.042,.046,r*.402,0,0,15,end(1))
  t.pipe(silver,[s*(x-.022),y+.017,2.056],[s*(x+.011),y+.017,2.062],.0022,6)
}

function optic(b:Car,s:number){
  const {t,mid,fine}=b
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  if(mid){
    // Front access to the two projectors is through a single gasket.
    roll(b,coal,[
      [1.923,.217,.076,.034,s*.616,.678],[2.044,.201,.083,.032,s*.616,.682],
      [2.051,.194,.077,.029,s*.617,.683],
    ],true)
    insert(b,orbit,p(.615,.68,2.053),end(1),.372,.141,.024,.033,.006)
  }
  projector(b,s,.677,.688,.053)
  if(mid)projector(b,s,.548,.69,.043)
  strip(b,s,[[.327,.747],[.517,.756],[.517,.776],[.347,.76]])
  strip(b,s,[[.517,.756],[.768,.747],[.785,.763],[.517,.776]])
  strip(b,s,[[.768,.747],[.761,.683],[.783,.67],[.785,.763]])
  strip(b,s,[[.514,.601],[.717,.595],[.735,.619],[.505,.62]],true)
  if(fine){
    for(const x of [.48,.747])pin(b,p(x,.652,2.053),end(1),.007,steel)
    for(let j=0;j<4;j++){
      const x=.603+.027*j
      t.beam(amber,p(x,.62,2.043),p(x,.625,2.056),.005,.011)
    }
    // The cut line follows the outside contour to the wing tip.
    t.beam(cast,p(.799,.613,2.028),p(.804,.769,2.037),.009,.021)
  }
}

function sideLens(b:Car,s:number){
  const {mid}=b
  // Side repeater narrows at the corner and continues aft to the
  // service joint. The return stays tucked beneath the wing shoulder.
  const spans=[
    [1.729,.899,.699,.011],[1.791,.909,.701,.04],[1.868,.905,.702,.057],
    [1.929,.887,.697,.067],[1.98,.866,.689,.072],[2.017,.833,.684,.077],
    [2.034,.805,.678,.076],
  ]
  const rows=(mid?spans:spans.filter((_,i)=>i%2===0)).map(([z,x,y,k])=>{
    const p=(v:number,d:number):V=>[s*(x+d),y+v*k,z]
    return mid?[p(-2.051,-.066),p(-1.574,-.018),p(-1.218,.002),
      p(-1,.004),p(-.61,.001),p(-.426,-.001),p(-.177,.002),p(.14,.003),
      p(.291,-.002),p(.883,0),p(1.105,.001),p(1.219,-.011),p(1.441,-.068)]:
      [p(-1.891,-.077),p(-.662,0),p(-.34,.004),p(.114,.005),p(1.394,-.048)]
  })
  if(mid){
    press(b,b.ink,rows,-s,0,3)
    press(b,coal,rows,-s,3,6)
    press(b,amber,rows,-s,6,7)
    press(b,orbit,rows,-s,7,10)
    press(b,coal,rows,-s,10,12)
  }else{
    press(b,b.ink,rows,-s,0,2)
    press(b,amber,rows,-s,2,3)
    press(b,orbit,rows,-s,3,4)
  }
  for(const j of [0,rows.length-1]){
    const a=rows[j],d=(p:V):V=>[s*(Math.abs(a[0][0])-.037),p[1],p[2]]
    for(let i=1;i<a.length;i++)
      sheet(b,iron,a[i-1],a[i],d(a[i]),d(a[i-1]),[0,0,j?1:-1])
  }
}

export function micaLights(b:Car){
  const {mid,fine,t}=b
  // Service connection behind a positively latched centre flap. The
  // camera sits in the lip above it, below the removable marque insert.
  roll(b,b.ink,[
    [1.765,.724,.142,.061,0,.617],[1.901,.635,.147,.068,0,.619],
    [1.97,.523,.134,.054,0,.616],[2.007,.339,.075,.041,0,.591],
    [2.018,.209,.052,.021,0,.59],
  ],true)
  insert(b,coal,[0,.59,2.027],end(1),.347,.082,.021,.057,.005)
  insert(b,b.ink,[0,.589,2.031],end(1),.33,.07,.017,.031,.004)
  if(mid){
    insert(b,cast,[0,.613,2.034],end(1),.081,.013,.004,.017,.001)
    for(const s of sides){
      t.pipe(iron,[s*.281,.578,1.976],[s*.281,.578,2.022],.018,mid?12:8)
      pin(b,[s*.281,.578,2.022],end(1),.014,coal)
    }
    t.pipe(iron,[0,.668,2.001],[0,.668,2.031],.023,13)
    t.pipe(fog,[0,.668,2.029],[0,.668,2.034],.017,13)
    if(fine)t.band(reed,[0,.668,2.033],-.005,.003,.02,.016,.001,17,end(1))
  }
  for(const s of sides){
    brow(b,s)
    optic(b,s)
    sideLens(b,s)
  }
}
