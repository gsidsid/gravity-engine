import { type Car, iron, seal, sides, steel } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { end, insert, pin } from '../heavy/form'
import { press } from '../motor/pressingDie'
import { sheet } from '../motor/die'
import { cast, flint, silver } from './marqueShell'
import { coal } from './shop'

// Longitudinal dies read from the parked wipers to the first face of
// the optic. The centre and the wing rise on opposite sides of the shut.
// Changing the width across stations sweeps the shut towards the lamp.
const stops=[
  // station, half beam, crown, joint, height of the outer rib, corner fall
  [1.443,.793,.947,.431,.006,.028],
  [1.493,.823,.969,.447,.008,.039],
  [1.533,.845,.982,.462,.012,.039],
  [1.615,.859,.981,.482,.021,.043],
  [1.704,.868,.965,.506,.028,.041],
  [1.814,.866,.938,.545,.031,.039],
  [1.918,.849,.897,.573,.034,.035],
  [1.961,.831,.867,.589,.031,.029],
  [1.988,.813,.841,.603,.025,.021],
  [2.001,.791,.817,.607,.017,.018],
]

function crown(b:Car,s:number){
  const {t,mid,fine}=b
  const sections=mid?fine?stops:stops.filter((_,i)=>i!==2&&i!==5):
    stops.filter((_,j)=>j===0||j===2||j===4||j===6||j===9)
  const rows=sections.map(([z,w,y,d,r,k])=>{
    const p=(x:number,h:number,v=0):V=>[s*x,y+h,z+v]
    // The cowl top has a shallow draw for the service panel. The split
    // turns down below both milled edges with a 7 mm dark rubber welt.
    if(!mid)return [p(0,0),p(d-.04,-.021),p(d+.059,r),p(w-.015,-k),p(w,-k-.078)]
    return [
      p(0,0),p(d*.437,-.004),p(d*.716,-.012),p(d-.062,-.024),
      p(d-.023,-.021),p(d-.008,-.016),p(d-.005,-.02),p(d+.004,-.02),
      p(d+.011,-.012),p(d+.019,.001),p(d+.058,r),p(w-.079,r-.002),
      p(w-.039,(r-k)*.4),p(w-.021,-k+.009),p(w-.012,-k-.011),
      p(w-.005,-k-.037),p(w,-k-.073),
    ]
  })
  if(mid){
    press(b,b.ink,rows,s,0,6)
    press(b,seal,rows,s,6,7)
    press(b,b.ink,rows,s,7,16)
  }else press(b,b.ink,rows,s)
  for(const j of [0,rows.length-1]){
    const a=rows[j],out:V=[0,0,j?1:-1]
    const h=sections[j][2]-sections[j][5]-.082
    const lip=(i:number):V=>[a[i][0],h,a[i][2]]
    for(let i=1;i<a.length;i++){
      const finish=mid&&i===7?iron:b.ink
      sheet(b,finish,a[i-1],a[i],lip(i),lip(i-1),out)
    }
  }
  if(!mid)return
  // Deep plenum under the blade pivots. Washer nozzles are set into
  // the rail. Slots run over the slight upward slope at the screen foot.
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  const sealRows=[.038,.143,.337,.399].map(x=>{
    const h=.985-.015*(x/.399)**2
    return [p(x,h-.058,1.464),p(x,h-.008,1.491),p(x,h,1.522),
      p(x,h+.001,1.547),p(x,h-.016,1.565)]
  })
  press(b,coal,sealRows,-s)
  for(const j of [0,3])t.face(sealRows[j],iron,[j?s:-s,0,0])
  if(!fine)return
  for(let j=0;j<9;j++){
    const x=.064+j*.035,h=.985-.015*(x/.399)**2
    t.beam(cast,p(x,h-.006,1.497),p(x,h+.004,1.539),.006,.012)
  }
  t.beam(iron,p(.271,.969,1.515),p(.271,.988,1.562),.017,.038,.004)
  t.pipe(silver,p(.271,.99,1.548),p(.271,.989,1.563),.005,8)
}

// A low cross-car reinforcement behind the cover turns out before
// the cooling aperture. Draw top-to-bottom for each pressed valance.
function close(b:Car,row:V[],s:number,z:number){
  const back=(v:V):V=>[v[0],v[1],z]
  for(let i=1;i<row.length;i++)
    sheet(b,iron,row[i-1],row[i],back(row[i]),back(row[i-1]),[s,0,0])
}

function sill(b:Car,s:number){
  const {mid}=b
  const sections=[
    // span, leading edge, sill lift, tuck under bumper
    [0,2.054,.012,.035],[.288,2.049,.008,.033],[.423,2.046,.002,.022],
    [.491,2.052,0,.014],[.558,2.057,.004,.016],[.748,2.031,.018,.033],
    [.815,1.992,.022,.046],[.863,1.921,.029,.063],[.888,1.812,.037,.053],
    [.891,1.712,.04,.036],
  ]
  const rows=(mid?sections:sections.filter((_,j)=>[0,2,4,6,8].includes(j))).map(([x,z,a,tuck])=>{
    const p=(h:number,d:number):V=>[s*x,h+a,z+d*Math.min(1,(z-1.639)/.267)]
    if(!mid)return [p(.416,-.171),p(.38,0),p(.265,-.012),p(.218,-.057),p(.203,-.253)]
    return [
      p(.421,-.211),p(.398,-.051),p(.386,-.014),p(.378,-.006),
      p(.359,-.002),p(.324,0),p(.312,-.003),p(.304,-.012),
      p(.293,-.043),p(.278,-.042),p(.264,-.022),p(.247,-.024),
      p(.236,-.038),p(.215,-tuck-.054),p(.209,-.151),p(.202,-.267),
    ]
  })
  if(mid){
    press(b,iron,rows,-s,0,3)
    press(b,coal,rows,-s,3,7)
    press(b,seal,rows,-s,7,10)
    press(b,flint,rows,-s,10,12)
    press(b,iron,rows,-s,12,15)
  }else press(b,iron,rows,-s)
  close(b,rows.at(-1)!,s,1.629)
}

// Positive material above each outer toe. A standing aperture in the
// return feeds the wheel dam. Its lined recess meets a painted corner.
function corner(b:Car,s:number){
  const {t,mid,fine}=b
  const sections=[
    [.431,2.007,.545,.367],[.466,2.025,.562,.357],
    [.51,2.041,.575,.348],[.551,2.046,.579,.345],
    [.703,2.043,.581,.357],[.79,2.034,.594,.374],
    [.846,1.998,.61,.382],[.886,1.907,.627,.393],[.901,1.819,.641,.424],
  ]
  const rows=(mid?sections:sections.filter((_,i)=>i%2===0)).map(([x,z,y,h])=>{
    const p=(k:number,d:number):V=>[s*x,h+(y-h)*k,z+d]
    return mid?[p(0,-.149),p(.033,-.041),p(.139,-.011),p(.219,-.005),
      p(.269,-.007),p(.518,-.031),p(.719,-.012),p(.846,0),p(.931,-.003),
      p(1,-.027),p(1.166,-.136)]:
      [p(0,-.137),p(.171,-.009),p(.823,0),p(1.166,-.114)]
  })
  press(b,b.ink,rows,s)
  for(const j of [0,rows.length-1]){
    const a=rows[j],n:V=[j?s:-s,0,0]
    const heel=(v:V):V=>[v[0],v[1],a[0][2]-.042]
    for(let i=1;i<a.length;i++)sheet(b,b.ink,a[i-1],a[i],heel(a[i]),heel(a[i-1]),n)
  }
  if(!mid)return
  const p=(x:number,y:number,d:number):V=>[s*x,y,d]
  // The inboard cheek of the brake duct leans out with the chin.
  const rib=(x:number,h:number,z:number,k:number)=>[
    p(x,h-.056*k,z-.033),p(x,h-.051*k,z),p(x,h-.045*k,z+.003),
    p(x,h-.035*k,z-.004),p(x,h+.035*k,z-.004),p(x,h+.046*k,z+.004),
    p(x,h+.054*k,z+.001),p(x,h+.059*k,z-.039),
  ]
  const duct=[rib(.524,.467,2.036,.179),rib(.562,.471,2.037,.911),
    rib(.647,.474,2.04,1),rib(.743,.48,2.038,.851),rib(.793,.496,2.03,.421)]
  press(b,cast,duct,s,0,3)
  press(b,seal,duct,s,3,4)
  press(b,silver,duct,s,4,6)
  press(b,iron,duct,s,6,7)
  for(const j of [0,duct.length-1])close(b,duct[j],j?s:-s,1.986)
  if(fine){
    for(const k of [-1,1])
      t.beam(iron,p(.57,.471+.015*k,2.031),p(.749,.48+.015*k,2.033),.008,.012)
    pin(b,p(.498,.344,2.052),end(1),.016,flint)
  }
}

function vent(b:Car){
  const {t,mid,fine}=b
  const f=end(1)
  insert(b,coal,[0,.459,2.025],f,1.027,.176,.041,.216,.012)
  insert(b,seal,[0,.458,2.029],f,.937,.124,.029,.045,.007)
  if(!mid)return
  // Three separate rolled vanes, each returned to the back wall.
  // Keep the local top and bottom parallel across the central throat.
  for(const h of [.429,.457,.485]){
    const rows=[-.458,-.418,-.332,-.105,0,.105,.332,.418,.458].map(x=>{
      const z=2.061-.009*(x/.458)**2
      const p=(y:number,d:number):V=>[x,h+y,z+d]
      return [p(-.008,-.045),p(-.008,-.005),p(-.004,0),p(.002,-.001),
        p(.006,-.005),p(.009,-.039)]
    })
    press(b,iron,rows,1,0,2)
    press(b,flint,rows,1,2,4)
    press(b,coal,rows,1,4,5)
    for(const j of [0,rows.length-1])t.face(rows[j],iron,[j?1:-1,0,0])
  }
  if(fine)for(const s of sides){
    for(let j=0;j<4;j++){
      const x=s*(.072+j*.104)
      t.beam(cast,[x,.404,2.031],[x,.512,2.032],.015,.017)
    }
    pin(b,[s*.53,.393,2.034],f,.009,steel)
  }
}

export function micaBonnet(b:Car){
  for(const s of sides){
    crown(b,s)
    sill(b,s)
    corner(b,s)
  }
  vent(b)
}
