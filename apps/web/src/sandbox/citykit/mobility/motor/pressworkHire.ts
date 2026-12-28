import { type Car,sides,seal,steel,iron } from '../../../urban/fleet/schedule'
import { X,Y,Z,type V } from '../../../vessel/geometry'
import { castText } from '../../letterpress/cast'
import { roll } from './pressingDie'
import { black,edge,hem,obsidian,lens,orange,panel,white,cheek,mould } from './die'

// A hire car carries a full width scanner above the B posts rather than
// a revolving beacon. The two wraparound cheeks are tied into the roof
// gutters and the directional pickup lamp has its own blackout hood.
export function hail(b:Car) {
  const { t,mid,fine }=b
  t.loft(black,[
    [-.666,.261,.021,.011,0,1.403],[-.536,.468,.035,.019,0,1.427],
    [-.371,.541,.044,.029,0,1.437],[-.216,.497,.039,.027,0,1.448],
    [-.147,.353,.027,.017,0,1.433],
  ],[0,0,0],[Z,X,Y])
  t.loft(b.ink,[
    [-.568,.214,.016,.011,0,1.451],[-.394,.394,.023,.019,0,1.476],
    [-.248,.386,.017,.012,0,1.491],[-.119,.293,.009,.006,0,1.501],
  ],[0,0,0],[Z,X,Y])
  t.box(obsidian,[0,1.461,-.171],[.537,.078,.06],.013)
  for(const s of sides){
    t.loft(b.ink,[
      [-.725,.036,.02,.009,s*.517,1.389],[-.513,.079,.044,.018,s*.544,1.418],
      [-.246,.057,.037,.022,s*.575,1.435],[-.058,.036,.018,.01,s*.603,1.404],
    ],[0,0,0],[Z,X,Y])
    if(!mid)continue
    t.loft(seal,[
      [-.449,.092,.031,.014,s*.391,1.448],[-.321,.117,.039,.024,s*.389,1.454],
      [-.167,.081,.033,.021,s*.359,1.461],[-.14,.065,.026,.012,s*.347,1.468],
    ],[0,0,0],[Z,X,Y])
    t.box(orange,[s*.353,1.46,-.146],[.139,.027,.018],.004)
    t.pipe(iron,[s*.489,1.455,-.347],[s*.563,1.455,-.347],.029,10)
    t.pipe(lens,[s*.551,1.455,-.347],[s*.573,1.455,-.347],.02,10)
    if(fine){
      t.pipe(steel,[s*.359,1.483,-.291],[s*.359,1.504,-.291],.014,6)
      for(const q of sides)t.box(black,[s*.354+q*.043,1.46,-.136],[.009,.024,.006])
    }
  }
  if(!mid)return
  castText(t,b.theme,'HIRE',.392,.051,white,Z,(u,v,d)=>[u,1.46+v,-.137+d],.007,seal,true)
}

// A pressure relief over the drive unit. The rear wing shoulder is
// continuous with the C pillar so the duct has real height in silhouette.
export function haunch(b:Car,s:number){
  const {t,mid,fine}=b
  const point=(x:number,y:number,z:number):V=>[x*s,y,z]
  roll(b,b.ink,[
    [-2.306,.076,.052,.028,s*.703,.848],
    [-2.089,.133,.075,.034,s*.773,.899],
    [-1.832,.118,.087,.052,s*.802,.926],
    [-1.527,.124,.063,.037,s*.813,.922],
    [-1.297,.081,.044,.026,s*.834,.886],
    [-1.004,.036,.028,.011,s*.831,.842],
  ])
  t.loft(black,[
    [-2.378,.043,.017,.009,s*.683,.876],
    [-2.154,.062,.03,.021,s*.764,.938],
    [-1.875,.067,.025,.011,s*.809,.989],
    [-1.621,.054,.019,.009,s*.82,.975],
    [-1.32,.021,.014,.008,s*.837,.927],
  ],[0,0,0],[Z,X,Y])
  // Monolithic, sloped C pillar carrying the rear door pressure seal.
  const back=point(.796,.898,-2.046)
  const crown=point(.651,1.319,-1.089)
  const foot=point(.807,.881,-1.502)
  mould(b,b.ink,[back,crown,point(.644,1.338,-.966),foot],[s,0,0],.091,.015)
  if(!mid)return
  hem(b,edge,[point(.797,.949,-2.007),point(.7,1.241,-1.341),
    point(.651,1.316,-1.104),point(.675,1.353,-.821)],.014,.017)
  hem(b,black,[point(.828,.929,-1.553),point(.711,1.291,-1.062),
    point(.672,1.347,-.932)],.029,.046)
  for(let j=0;j<(fine?5:3);j++){
    const z=-2.064+j*(fine?.101:.198)
    const h=.995-.437*(z+1.835)*(z+1.835)
    t.beam(panel,point(.743,h-.009,z-.026),point(.867,h+.018,z+.046),.028,.036,.006)
    if(fine)t.beam(steel,point(.746,h+.004,z-.026),point(.851,h+.027,z+.037),.008,.015)
  }
  // Three folded channels stand off the panel and drain into the
  // sill. The badge remains on a replaceable plate between the cheeks.
  cheek(b,s,.94,b.accent,[[-.893,.524],[-.81,.654],[-.289,.654],
    [-.211,.587],[-.249,.507],[-.815,.469]],.139,.014)
  cheek(b,s,.932,b.ink,[[-.124,.498],[.718,.668],[.827,.679],
    [.862,.563],[.758,.458],[-.119,.429]],.109,.009)
  t.beam(black,point(.919,.466,-.109),point(.943,.517,.776),.027,.018)
  t.beam(steel,point(.925,.479,-.103),point(.939,.53,.762),.008,.014)
}

export function windChannel(b:Car){
  const {t,mid,fine}=b
  // Wide transverse extractor in the leading third of the bonnet,
  // sealed at the back and open between the louvers at the front.
  t.loft(black,[
    [1.543,.172,.009,.006,0,.863],
    [1.608,.31,.022,.012,0,.861],
    [1.865,.382,.023,.017,0,.849],
    [1.992,.338,.018,.011,0,.812],
  ],[0,0,0],[Z,X,Y])
  for(const s of sides){
    roll(b,b.ink,[
      [1.165,.038,.029,.016,s*.716,.814],
      [1.423,.088,.048,.034,s*.764,.828],
      [1.664,.105,.049,.021,s*.754,.814],
      [1.92,.119,.053,.041,s*.72,.773],
      [2.148,.104,.041,.029,s*.66,.747],
      [2.36,.081,.028,.013,s*.594,.711],
    ])
    if(!mid)continue
    hem(b,seal,[[s*.718,.844,1.187],[s*.711,.868,1.403],[s*.67,.849,1.662],
      [s*.612,.8,1.938],[s*.572,.774,2.122],[s*.511,.714,2.353]],.012,.023)
    t.beam(iron,[s*.283,.866,1.61],[s*.371,.862,1.867],.036,.039,.009)
  }
  if(!mid)return
  for(let j=0;j<(fine?5:3);j++){
    const k=j/(fine?4:2),z=1.617+.242*k,y=.885-.013*k,w=.254+k*.083
    t.loft(panel,[[z-.023,w-.021,.014,.006,0,y-.012],[z+.021,w,.011,.005,0,y+.007]],
      [0,0,0],[Z,X,Y])
    if(fine)t.box(edge,[0,y+.015,z+.019],[1.86*w,.009,.013])
  }
}
