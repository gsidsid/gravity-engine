import { type Car, sides, steel, iron } from '../../../urban/fleet/schedule'
import type { V } from '../../../vessel/geometry'
import { type Body, closure, orbit, oxblood, silver, rail, repeater, cast, flint } from './marqueShell'
import { roll, press } from '../motor/pressingDie'
import { bonnet } from '../motor/bonnet'
import { cheek, duct, sheet } from '../motor/die'
import { end, flank, top, pin } from '../heavy/form'
import { edge, coal, garnet, scrub } from './shop'

export const vesper:Body={
  ink:oxblood,accent:silver,blind:1,paintwork,
  frame:{
    rear:-1.942,front:1.158,arch:.379,welt:.029,
    ribs:[
      [-2.211,.233,.829,.822,.771,.738,.853,0],
      [-2.079,.219,.842,.889,.848,.783,.909,.011],
      [-1.942,.212,.854,.927,.894,.811,.944,0],
      [-1.761,.203,.846,.939,.919,.814,.949,0],
      [-1.51,.202,.846,.944,.928,.815,.952,0],
      [-1.102,.195,.848,.934,.869,.812,.902,0],
      [-.894,.19,.866,.923,.838,.808,.891,.036],
      [-.678,.187,.872,.909,.811,.802,.876,.056],
      [-.311,.183,.891,.897,.772,.796,.85,.071],
      [.214,.187,.898,.905,.758,.803,.831,.064],
      [.839,.196,.879,.923,.776,.809,.824,.029],
      [1.082,.204,.841,.931,.781,.811,.831,0],
      [1.158,.209,.84,.939,.785,.811,.837,0],
      [1.49,.208,.838,.939,.796,.781,.834,0],
      [1.898,.204,.846,.913,.742,.753,.799,0],
      [2.086,.227,.853,.871,.691,.699,.739,.012],
      [2.191,.249,.818,.824,.647,.659,.707,0],
    ],
  },
  posts:[
    [-1.942,-1.112,.605,1.218],
    [-1.012,-.776,.651,1.312],
    [-.642,-.552,.667,1.353],
    [1.158,.404,.616,1.301],
  ],
}

// A pair of hollow buttresses separate the backlight from the rear
// wings. Draw the broad foot into the wing, with a silver cap on the
// exposed side only. A fixed intake in each blind sail feeds the axle.
function sails(b:Car,s:number){
  const {t,mid,fine}=b
  const ribs=[
    [-2.186,.809,.752,.855],[-2.033,.861,.834,.954],
    [-1.849,.848,.882,1.039],[-1.519,.798,1.042,1.185],
    [-1.218,.729,1.169,1.286],[-1.021,.683,1.21,1.319],
    [-.838,.663,1.233,1.336],[-.708,.661,1.262,1.359],
  ].map(([z,x,h,k])=>{
    const p=(u:number,v:number):V=>[s*(x+u),h+(k-h)*v,z]
    const row=[p(-.077,.019),p(-.026,.009),p(.009,.193),p(.016,.704)]
    if(fine)row.push(p(.012,.832))
    row.push(p(.003,.953),p(-.019,1),p(-.079,.977),p(-.099,.658),row[0])
    return row
  })
  const split=fine?5:4
  press(b,b.ink,ribs,-s,0,split)
  press(b,silver,ribs,-s,split,split+2)
  press(b,coal,ribs,-s,split+2)
  for(const j of [0,ribs.length-1])t.face(ribs[j].slice(0,-1),b.ink,[0,0,j?1:-1])
  if(!mid)return

  // The graphite intake is carried on the pillar. Its lower and upper
  // edges recede by different amounts, following the inward tumblehome.
  const point=(u:number,v:number,depth:number):V=>[
    s*(.82-.091*v+.016*u+depth),.949+.093*v+.119*u*v,-1.749+.593*u+.128*v,
  ]
  const fascia=(u:number,m:typeof steel)=>{
    const p=point(u,.932,0),d=point(u,0,0)
    t.beam(m,d,p,.014,.021)
    if(fine)t.beam(steel,point(u,.139,-.014),point(u,.891,.019),.009,.018)
  }
  sheet(b,coal,point(0,0,-.007),point(1,0,-.007),point(1,1,-.007),point(0,1,-.007),[s,0,0])
  const m=fine?7:4
  for(let j=0;j<m;j++)fascia((j+.42)/m,j===m-1?flint:cast)
  const toe=point(.503,.019,-.014)
  t.beam(iron,toe,[s*.802,.896,-1.414],.043,.052)
}

// Unlike the longroof's door rub-strip this rocker returns right around
// a deep pocket. The ragged wear follows the outer jacking seam only.
function sill(b:Car,s:number){
  const steps=[
    [-1.026,.922,.216,.519],[-.932,.939,.196,.492],[-.64,.944,.179,.379],
    [-.061,.935,.172,.303],[.71,.926,.183,.289],[.969,.914,.214,.319],
  ].map(([z,x,y,h])=>{
    const p=(d:number,u:number):V=>[s*(x-d),y+(h-y)*u,z]
    const row=[p(.119,.005),p(.016,0),p(0,.182),p(.007,.399),p(.022,.476),p(.037,.721),p(.059,1),p(.114,.933)]
    return [...row,row[0]]
  })
  press(b,coal,steps,-s,0,2)
  press(b,silver,steps,-s,2,3)
  press(b,b.ink,steps,-s,3)
  for(const i of [0,steps.length-1])b.t.face(steps[i].slice(0,-1),coal,[0,0,i?1:-1])
  if(!b.mid)return
  cheek(b,s,.917,orbit,[[-.993,.493],[-.962,.621],[-.884,.671],[-.472,.653],[-.636,.552],[-.91,.467]],.111,.012)
  cheek(b,s,.926,flint,[[-.944,.574],[-.903,.633],[-.547,.635],[-.691,.569]],.032,.006)
  if(b.fine){
    edge(b,[s*.946,.247,-.707],flank(s),flint,.261,.051,.043,.008)
    scrub(b,[.946*s,.247,-.707],flank(s),.211,.027,41+s)
  }
}

// The pointed lid has a broad leading edge above the two-projector
// intake. Vanes continue through the shadow of the pressure splitter.
function clamshell(b:Car){
  bonnet(b,[
    [1.137,.716,.027,.015,0,.817],[1.252,.747,.049,.024,0,.821],
    [1.587,.733,.06,.024,0,.818],[1.876,.671,.049,.022,0,.78],
    [2.199,.609,.041,.019,0,.708],[2.336,.436,.029,.014,0,.688],
  ])
  roll(b,oxblood,[[2.132,.822,.039,.022,0,.724],[2.267,.861,.047,.022,0,.703],
    [2.374,.818,.037,.017,0,.698],[2.407,.668,.024,.016,0,.732],
    [2.422,.326,.014,.007,0,.737]],true)
  roll(b,coal,[[2.046,.793,.062,.029,0,.226],[2.239,.859,.053,.024,0,.216],
    [2.357,.809,.039,.018,0,.21],[2.404,.635,.023,.011,0,.207]])
  roll(b,cast,[[2.131,.323,.094,.031,0,.558],[2.291,.316,.112,.028,0,.559],
    [2.398,.263,.098,.042,0,.568]])
  // Recess the badge between the brow and two dark intake returns.
  roll(b,oxblood,[[2.259,.339,.067,.028,0,.651],[2.356,.286,.081,.043,0,.642],
    [2.404,.209,.088,.029,0,.644]])
  roll(b,cast,[[2.198,.693,.05,.022,0,.475],[2.302,.699,.045,.021,0,.468],
    [2.388,.577,.027,.016,0,.472]])
  duct(b,1,[[-.463,.26],[.463,.26],[.608,.41],[.568,.478],[-.568,.478],[-.608,.41]],flint,5,.057)
  for(const s of sides){
    roll(b,b.ink,[[2.098,.077,.211,.067,s*.834,.487],[2.213,.073,.208,.058,s*.851,.475],
      [2.304,.071,.202,.06,s*.829,.49],[2.371,.057,.141,.036,s*.792,.514]],true)
    duct(b,1,[[s*.511,.259],[s*.714,.252],[s*.781,.319],[s*.781,.465],[s*.682,.459]],coal,3,.087)
    if(!b.mid)continue
    b.t.beam(silver,[s*.465,.253,2.371],[s*.629,.486,2.367],.024,.033,.005)
    b.t.beam(cast,[s*.417,.276,2.201],[s*.577,.444,2.356],.033,.045)
    // These are the rails of the separate front wing, not graphics.
    roll(b,oxblood,[[1.181,.077,.039,.021,s*.802,.836],[1.498,.083,.047,.028,s*.799,.85],
      [1.803,.084,.043,.029,s*.779,.817],[2.084,.086,.037,.026,s*.74,.74],
      [2.281,.058,.027,.013,s*.686,.716]],true)
    if(b.fine)for(const x of [.078,.102,.126,.15]){
      const z=1.254+(x-.078)*1.02
      b.t.beam(iron,[s*.197,.876,z],[s*.396,.872,z],.011,.014)
    }
  }
}

// Kamm tail with low diffuser and a lip in its stowed position.
function boot(b:Car){
  const {t,mid,fine}=b
  roll(b,b.ink,[[-2.076,.781,.079,.028,0,.856],[-2.193,.846,.102,.044,0,.807],
    [-2.301,.798,.087,.037,0,.783],[-2.382,.733,.051,.027,0,.759],
    [-2.404,.529,.027,.014,0,.748]],true)
  roll(b,cast,[[-2.095,.832,.158,.061,0,.416],[-2.219,.884,.153,.056,0,.413],
    [-2.308,.819,.121,.059,0,.427],[-2.374,.661,.108,.047,0,.446]])
  roll(b,orbit,[[-2.139,.417,.179,.053,0,.645],[-2.212,.428,.173,.046,0,.644],
    [-2.367,.329,.151,.044,0,.642]])
  roll(b,flint,[[-2.032,.688,.052,.034,0,.233],[-2.217,.745,.061,.036,0,.229],
    [-2.357,.667,.024,.011,0,.271]])
  roll(b,coal,[[-2.092,.738,.032,.015,0,.887],[-2.284,.765,.025,.012,0,.858],
    [-2.34,.687,.027,.017,0,.86]])
  edge(b,[0,.857,-2.357],end(-1),garnet,.566,.029,.059,.009)
  for(const s of sides){
    roll(b,b.ink,[[-2.092,.083,.168,.049,s*.837,.59],[-2.246,.069,.146,.043,s*.836,.588],
      [-2.342,.052,.133,.039,s*.811,.594]])
    if(!mid)continue
    edge(b,[s*.585,.412,-2.384],end(-1),coal,.344,.086,.136,.036)
    edge(b,[s*.585,.421,-2.391],end(-1),silver,.273,.029,.031,.009)
    for(let j=0;j<(fine?4:2);j++){
      const x=s*(.214+j*(fine?.11:.225))
      t.beam(cast,[x,.188,-2.121],[x,.24,-2.369],.027,.071,.006)
    }
    if(fine)pin(b,[s*.65,.888,-2.218],top,.009)
  }
}

function paintwork(b:Car){
  clamshell(b)
  boot(b)
  for(const s of sides){
    sails(b,s)
    sill(b,s)
    closure(b,vesper.frame,s,-.678,.899,.727,-.491,10)
    rail(b,s,vesper.posts,silver)
    repeater(b,s,vesper.frame,.198)
  }
}
