import { type Car, seal, sides, steel, iron } from '../../../urban/fleet/schedule'
import { type V, type Coating } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { press, roll } from '../motor/pressingDie'
import { type Frame } from '../motor/monocoque'
import { glasshouse, type Post } from '../motor/glasshouse'
import { sheet } from '../motor/die'
import { flank, insert, pin, top } from '../heavy/form'
import { paint, cast, flint, silver, orbit } from './marqueShell'
import { coal, glass, scrub, type } from './shop'
import { d2Rails } from './d2Plan'

const reflector=paint(0xd3c8aa,.41)
const indicator=metal.glass(0xb55125),light=metal.glass(0xe49f4c)
const sealant=metal.elastic(0x242525)
const frame:Frame={
  rear:-.684,front:1.687,arch:.483,welt:.126,
  ribs:d2Rails.map(([z,y,x])=>[z,.587,.926,.955,y-.061,x,y+.011,0]),
}
const posts:Post[]=d2Rails.map(([a,,,z,y,x])=>[a,z,x,y])

// A continuous sill and upper pressing follow the aperture drawing.
// The lower land stops at the front arch and the two leaves receive
// their own shallow stamping, with a lap under the outer belt.
function land(b:Car,s:number){
  const {t,mid}=b
  const rows=d2Rails.map(([z,y,x])=>{
    const p=(u:number,v:number):V=>[s*u,v,z]
    return [p(.413,1.058),p(.904,1.05),p(.957,1.08),p(.965,y-.117),
      p(.971,y-.074),p(.963,y-.032),p(x+.018,y+.008),p(x,y+.011),p(x-.047,y-.048)]
  })
  press(b,cast,rows,-s,0,2)
  press(b,b.ink,rows,-s,2,6)
  press(b,seal,rows,-s,6,8)
  for(const j of [0,rows.length-1]){
    const n:V=[0,0,j?1:-1]
    const a=rows[j],base:V=[s*.842,1.154,a[0][2]]
    for(let i=0;i<a.length;i++)t.face([base,a[i],a[(i+1)%a.length]],b.ink,n)
  }
  const f=flank(s)
  for(const [lo,hi,hand] of [[-.699,.223,-1],[.243,1.315,1]]){
    const columns=[[lo,.917],[lo+.046,.952],[lo+.088,.956],
      [hi-.099,.956],[hi-.04,.952],[hi,.915]]
    const full=columns.map(([z,x],k)=>{
      const d=k===2||k===3?.021:0
      const p=(u:number,v:number):V=>[s*(x+u),v,z]
      return [p(-.102,.552),p(-.029,.566),p(-.009,.594),p(.001,.641),
        p(.002,.684),p(-.005,.726),p(-d,.779),p(-d,.941),p(.004,1.012),p(.003,1.097),p(-.054,1.151)]
    })
    const skin=mid?full:[full[0],full[2],full[3],full[5]].map(a=>[a[0],a[2],a[4],a[7],a[9],a[10]])
    if(mid){
      press(b,iron,skin,-s,0,3)
      press(b,cast,skin,-s,3,4)
      press(b,b.ink,skin,-s,4,10)
    }else{
      press(b,cast,skin,-s,0,2)
      press(b,b.ink,skin,-s,2,5)
    }
    for(const i of [0,skin.length-1]){
      const n:V=[0,0,i?1:-1],a=skin[i]
      const base:V=[s*.797,.871,a[0][2]]
      for(let j=1;j<a.length;j++)t.face([base,a[j-1],a[j]],seal,n)
    }
    t.beam(seal,[s*.911,.603,lo],[s*.93,1.217,lo],.039,.025)
    const r=hand<0?.079:.438
    const at=(x:number,y:number,z:number):V=>[s*x,y,z]
    const lock=(x:number,y:number,u:number)=>at(x,1.025+y,r+u)
    if(!mid)continue
    insert(b,coal,lock(.971,0,0),f,.213,.095,.019,.068,.007)
    // The rear door is rear hinged. Both passenger handles meet at
    // the centre post, well below the exposed exterior window seal.
    for(const u of [-.064,.064])t.beam(iron,lock(.96,.009,u),lock(.996,.018,u),.029,.028)
    t.beam(flint,lock(.997,.017,-.077),lock(.997,.017,.077),.023,.028,.005)
    for(const h of [lo+.196,hi-.196]){
      const back=h+.142*hand
      t.beam(sealant,at(.955,.633,h),at(.974,.634,back),.019,.038)
    }
    const z=hand<0?lo+.069:hi-.067
    for(const y of [.749,1.062]){
      t.box(cast,at(.941,y,z),[.065,.086,.079],.009)
      t.pipe(flint,at(.974,y-.05,z),at(.974,y+.051,z),.017,b.fine?12:6)
      if(b.fine){
        t.pipe(iron,at(.974,y-.011,z),at(.974,y+.011,z),.019,12)
        pin(b,at(.973,y+.02,z+.032*hand),f,.007,steel)
      }
    }
    // The clear lower area is removable skid sheet. A reflected
    // ivory stripe stands clear of the agency paint under the pull.
    const c=(lo+hi)/2
    insert(b,reflector,at(.951,.817,c),f,hi-lo-.224,.094,.008,.068,.003)
    insert(b,cast,at(.953,.804,c+.046*hand),f,hi-lo-.323,.01,.003,.019)
    if(b.fine){
      pin(b,lock(.972,-.019,-.081),f,.007,silver)
      scrub(b,at(.956,.653,c+.087),f,.337,.018,hand*s+21)
      if(hand>0){
        insert(b,cast,at(.952,.927,.792),f,.347,.075,.007,.045,.003)
        type(b,at(.952,.927,.792),f,'D2   4X4',.287,.042,silver)
      }
    }
  }
}

function mirror(b:Car,s:number){
  const {t,mid,fine}=b
  const p=(u:number,y:number,z:number):V=>[s*u,y,z]
  // Two real mounting points and a swept breakaway bracket. The
  // lower polygon of the housing carries a separate kerb mirror.
  t.beam(iron,p(.91,1.163,1.293),p(1.003,1.352,1.152),.054,.06,mid?.008:0)
  roll(b,cast,[[1.082,.071,.128,.028,s*.999,1.418],[1.138,.079,.139,.029,s*1.002,1.422],
    [1.197,.067,.121,.027,s*.995,1.423],[1.235,.041,.067,.021,s*.973,1.421]],true)
  t.box(orbit,p(.999,1.444,1.078),[.125,.179,.021],mid?.009:0)
  if(!mid)return
  t.box(glass,p(.999,1.326,1.077),[.111,.041,.023],.007)
  t.beam(flint,p(.89,1.194,1.487),p(.975,1.325,1.174),.018,.028)
  t.beam(indicator,p(.952,1.416,1.235),p(1.054,1.421,1.215),.034,.022)
  if(fine){
    t.pipe(seal,p(.967,1.267,1.212),p(.967,1.314,1.212),.037,14)
    t.pipe(steel,p(.967,1.282,1.212),p(.967,1.297,1.212),.039,14)
    pin(b,p(1.079,1.437,1.138),flank(s),.008,steel)
  }
}

// One cab roof pressing, stepped drip channel underneath the bonded
// rail. The upper bolsters support the warning bridge independently
// from the stowed winch, heater and suppression nozzles on the skid.
function roof(b:Car,s:number){
  const {t,mid,fine}=b
  const rows=d2Rails.map(([,,,z,y,x],i)=>{
    const p=(a:number,h:number):V=>[s*a,y+h,z]
    const rise=i===0?.094:i===3?.083:.107
    return [p(x,-.012),p(x+.019,.009),p(x+.017,.028),p(x-.007,.031),
      p(x-.044,.067),p(x-.089,.081),p(.565,rise-.008),p(.511,rise-.009),
      p(.487,rise-.022),p(.448,rise-.022),p(.428,rise-.006),p(.263,rise-.004),p(0,rise)]
  })
  press(b,seal,rows,-s,0,2)
  press(b,flint,rows,-s,2,3)
  press(b,b.ink,rows,-s,3,12)
  for(const j of [0,rows.length-1]){
    const n:V=[0,0,j?1:-1],a=rows[j]
    const heel=(i:number):V=>[a[i][0],a[0][1],a[0][2]]
    // The rain crease doubles back in elevation. Close the stamped
    // end as narrow strips so a fan cannot cover the trough twice.
    t.face([a[0],a[1],a[2],a[3]],iron,n)
    t.face([a[0],a[3],heel(3)],iron,n)
    for(let k=4;k<a.length;k++)sheet(b,iron,a[k-1],a[k],heel(k),heel(k-1),n)
  }
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1][0],c=rows[i][0]
    sheet(b,coal,a,c,[0,c[1],c[2]],[0,a[1],a[2]],[0,-1,0])
  }
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  for(const [z,y] of [[-.441,2.179],[.844,2.191]]){
    t.box(coal,p(.645,y,z),[.116,.116,.211],fine?.018:0)
    if(fine){
      for(const u of [-.074,.074])pin(b,p(.678,y+.058,z+u),top,.009,steel)
    }
  }
  t.beam(iron,p(.645,2.231,-.494),p(.645,2.25,.937),.057,.051,mid?.009:0)
  if(!mid)return
  for(const k of [0,1]){
    const z=k?.091:-.319
    t.beam(flint,p(.626,2.231,z),p(.712,2.192,z-.093),.028,.037)
  }
  if(s===1&&fine){
    t.pipe(iron,p(.534,2.153,-.364),p(.534,2.271,-.364),.039,12)
    t.pipe(seal,p(.534,2.261,-.364),p(.534,2.299,-.364),.029,12)
    t.beam(coal,p(.534,2.285,-.362),p(.537,2.363,-.508),.019,.019)
  }
}

function optics(b:Car){
  const {t,mid,fine}=b
  // Amber traffic clearance bridge, unpowered while travelling on
  // routine duty. The active brake and indicator buses are separate.
  roll(b,coal,[[.731,.674,.036,.02,0,2.278],[.818,.81,.047,.021,0,2.278],
    [.938,.795,.043,.023,0,2.276],[.989,.573,.032,.018,0,2.271]],true)
  const block=(q:number,x:number,m:Coating,w:number)=>{
    if(!mid)return t.box(m,[q*x,2.33,.875],[w,.102,.19])
    roll(b,m,[[.758,w*.43,.038,.011,q*x,2.322],[.813,w*.5,.057,.019,q*x,2.327],
      [.923,w*.498,.054,.016,q*x,2.324],[.966,w*.357,.029,.012,q*x,2.316]],true)
  }
  for(const q of sides){
    block(q,.579,indicator,.367)
    if(mid)block(q,.284,glass,.209)
    if(fine){
      for(let k=0;k<3;k++){
        const u=.463+k*.116
        t.beam(light,[q*u,2.347,.939],[q*(u+.056),2.345,.938],.019,.024)
        t.beam(flint,[q*(u-.013),2.368,.817],[q*(u-.012),2.352,.932],.009,.054)
      }
    }
  }
  if(mid)insert(b,cast,[0,2.345,.84],top,.327,.145,.018,.038,.006)
}

export function d2Cab(b:Car){
  const {t,mid}=b
  // The mount is swept under the front apron before the tyre crown.
  roll(b,iron,[[-.733,.796,.226,.045,0,.821],[-.643,.882,.271,.051,0,.829],
    [1.129,.894,.284,.043,0,.831],[1.252,.869,.234,.045,0,.864],
    [1.322,.842,.137,.031,0,.949]],true)
  t.box(seal,[0,1.172,.431],[1.752,.172,2.261],mid?.026:0)
  // Solid inner bulkhead between the crew seats and the demountable
  // rescue package, separate from the sealed rear weather laminate.
  t.box(iron,[0,1.623,-.729],[1.703,.899,.051],mid?.023:0)
  t.box(coal,[0,.774,-.924],[1.684,.414,.421],mid?.02:0)
  for(const s of sides){
    land(b,s)
    mirror(b,s)
  }
  glasshouse(b,frame,posts,-1,undefined,roof)
  optics(b)
}
