import { type Car, sides, steel, iron } from '../../../urban/fleet/schedule'
import type { V } from '../../../vessel/geometry'
import { type Body, oxblood, silver, rail, repeater, cast, flint } from './marqueShell'
import { press } from '../motor/pressingDie'
import { sheet } from '../motor/die'
import { coal } from './shop'
import { vesperEnds } from './vesperEnds'
import { vesperDoors } from './vesperDoors'

export const vesper:Body={
  ink:oxblood,accent:silver,blind:1,paintwork,
  frame:{
    rear:-1.942,front:1.158,arch:.379,welt:.029,
    ribs:[
      [-2.211,.227,.876,.875,.790,.738,.853,0],
      [-2.079,.219,.887,.904,.848,.783,.909,.002],
      [-1.942,.212,.882,.927,.894,.811,.944,0],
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
  ].filter((_,i)=>mid||![1,4,6].includes(i)).map(([z,x,h,k])=>{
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

function paintwork(b:Car){
  vesperEnds(b,vesper.frame)
  for(const s of sides){
    sails(b,s)
    vesperDoors(b,vesper.frame,s)
    rail(b,s,vesper.posts,silver)
    repeater(b,s,vesper.frame,.198)
  }
}
