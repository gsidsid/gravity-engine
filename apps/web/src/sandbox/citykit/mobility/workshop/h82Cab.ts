import { type Car, seal, sides, steel, iron } from '../../../urban/fleet/schedule'
import { type V, type Coating, sub, add, mul } from '../../../vessel/geometry'
import { roadPane } from '../../../urban/fleet/cabin'
import { press, roll } from '../motor/pressingDie'
import { nrm, sheet, mix } from '../motor/die'
import { end, flank, insert, pin, shell, top, vent } from '../heavy/form'
import { cast, flint, orbit, paint, silver } from './marqueShell'
import { chalk, coal, latch, scrub, type } from './shop'
import { h82X, h82Rails } from './h82Plan'

const zinc=paint(0x9c9c8d,.403),porcelain=paint(0xbfbdae,.358)
const root=(x:number,y:number,z:number):V=>[h82X+x,y,z]
type Hole=[V,V,V,V]
const length=(a:V,b:V)=>Math.hypot(...sub(a,b))

// Individual pressed returns over a shaped bonded pane. A local corner
// light turns through the nose instead of pinching the sightline into
// one sharp pillar. All chords share the same calibrated optical slot.
function pane(b:Car,p:Hole,hint:V,side:boolean){
  const {t,mid,fine}=b
  const w=.5*(length(p[0],p[1])+length(p[2],p[3]))
  const h=.5*(length(p[0],p[3])+length(p[1],p[2]))
  const short=side&&w<.5,n=nrm(p[0],p[1],p[3],hint)
  const u=(side?short?.038:.053:.076)/w,y=.061/h
  const r=side?Math.min(.012,.019*w):.054
  const at=(j:number,k:number,d:number):V=>add(
    mix(mix(p[0],p[1],j),mix(p[3],p[2],j),k),mul(n,d+4*r*j*(1-j)))
  const course=(a:number,y0:number,d:number)=>{
    const y1=a*y
    const point=(j:number,k:number)=>at(u*a+(1-2*u*a)*j,y0+(1-y1-y0)*k,d)
    return (j:number,k:number)=>a===0?mix(mix(p[0],p[1],j),mix(p[3],p[2],j),k):point(j,k)
  }
  const far=course(1,side?y:hint[2]<0?.073/h:.081/h,-.025)
  const edge=[course(0,0,0)]
  const m:Coating[]=[]
  if(mid){
    edge.push(course(.5,.53*y,.004))
    m.push(side?coal:b.ink)
  }
  if(fine){
    edge.push(course(.598,.63*y,.003),course(.771,.82*y,-.018))
    m.push(flint,seal)
  }
  edge.push(far)
  m.push(seal)
  const count=fine?(side?short?2:4:9):mid?(side?2:5):side?1:3
  const {uv}=t.content()
  for(let i=1;i<edge.length;i++){
    const c=edge[i-1],q=edge[i]
    for(const v of [0,1]){
      sheet(b,m[i-1],c(v,0),c(v,1),q(v,1),q(v,0),n)
      for(let k=0;k<count;k++){
        const a=k/count,z=(k+1)/count
        sheet(b,m[i-1],c(a,v),c(z,v),q(z,v),q(a,v),n)
      }
    }
  }
  for(let j=0;j<count;j++){
    const a=j/count,z=(j+1)/count
    const leaf=[far(a,0),far(z,0),far(z,1),far(a,1)]
    const i=uv.length
    roadPane(b,leaf,n,side)
    for(let k=0;k<4;k++){
      const u=k===1||k===2?z:a,v=k<2?0:1
      const m=nrm(far(u-.002,v),far(u+.002,v),far(u,v+.005),n)
      uv[i+k*2]=(side?-1:1)*(.25+(5.0625+.875*u)/32)
      uv[i+k*2+1]=-10-v
      for(let j=0;j<3;j++)t.norm[(i/2+k)*3+j]=m[j]
    }
    if(fine){
      const inside=leaf.map(a=>sub(a,mul(n,.012)))
      const back=mul(n,-1)
      sheet(b,coal,inside[0],inside[1],inside[2],inside[3],back)
      for(const q of [0,1]){
        const k=q?2:0
        sheet(b,iron,inside[k],inside[k+1],leaf[k+1],leaf[k],q?[0,1,0]:[0,-1,0])
      }
    }
  }
  if(!mid||side||hint[2]<0)return
  const wiper=(x:number,y:number,d:number):V=>add(far(x,y),mul(n,d))
  for(const u of [.067,.522]){
    const home=wiper(u,.986,.023)
    t.pipe(flint,wiper(u,.986,-.02),home,.023,fine?14:6)
    t.beam(iron,home,wiper(u+.219,.865,.018),.017,.014)
    t.beam(seal,wiper(u+.048,.807,.014),wiper(u+.387,.919,.015),.018,.026)
    if(fine)t.beam(steel,wiper(u+.079,.817,.022),wiper(u+.356,.908,.023),.012,.009)
  }
}

function cell(b:Car){
  const {t,mid,fine}=b
  const head=(i:number,s:number):V=>root(s*h82Rails[i][5],h82Rails[i][4],h82Rails[i][3])
  const foot=(i:number,s:number):V=>root(s*h82Rails[i][2],h82Rails[i][1],h82Rails[i][0])
  const last=h82Rails.length-1
  for(const s of sides){
    const h=s>0?last:0
    pane(b,[head(h,-s),head(h,s),foot(h,s),foot(h,-s)],[0,0,s],false)
    for(let i=1;i<h82Rails.length;i++){
      pane(b,[head(i-1,s),head(i,s),foot(i,s),foot(i-1,s)],[s,0,0],true)
      if(mid&&i<last){
        t.beam(coal,head(i,s),foot(i,s),.052,.062,fine?.009:0)
        if(fine)t.beam(i===1?steel:b.ink,add(head(i,s),[.022*s,0,0]),
          add(foot(i,s),[.022*s,0,0]),.029,.025)
      }
    }
    // The scuttle and lower corner rail are swept on the exact sill.
    const rows=h82Rails.map(([z,y,x])=>{
      const p=(u:number,h:number):V=>root(s*(x+u),h,z)
      return [p(-.137,1.044),p(.012,1.055),p(.036,1.093),p(.042,y-.104),
        p(.038,y-.052),p(.023,y-.016),p(.006,y+.008),p(-.026,y-.016),p(-.081,y-.084)]
    })
    press(b,b.ink,rows,-s,0,5)
    press(b,iron,rows,-s,5,7)
    press(b,seal,rows,-s,7,8)
    for(const j of [0,last]){
      const a=rows[j],k=j?1:-1
      const centre=(p:V):V=>[h82X,p[1],p[2]]
      for(let i=1;i<=6;i++)sheet(b,b.ink,a[i-1],a[i],centre(a[i]),centre(a[i-1]),[0,0,k])
    }
    const roof=h82Rails.map(([,,,z,y,x],j)=>{
      const p=(k:number,h:number)=>root((x-k)*s,y+h,z)
      const crown=j===last?.063:.099
      return [p(0,-.021),p(-.009,.007),p(-.007,.023),p(.022,.028),
        p(.047,.033),p(.078,crown*.781),p(.128,crown*.94),root(.321*s,y+crown,z),
        root(0,y+crown+.008,z)]
    })
    press(b,seal,roof,-s,0,2)
    press(b,flint,roof,-s,2,3)
    press(b,b.theme==='badlands'?porcelain:b.ink,roof,-s,3,8)
    for(const j of [0,last]){
      const a=roof[j],n:V=[0,0,j?1:-1]
      const heel=(k:number):V=>[a[k][0],a[0][1],a[0][2]]
      t.face([a[0],a[1],a[2],a[3]],cast,n)
      t.face([a[0],a[3],heel(3)],cast,n)
      for(let i=4;i<a.length;i++)sheet(b,iron,a[i-1],a[i],heel(i),heel(i-1),n)
    }
    for(let i=1;i<roof.length;i++){
      const a=roof[i-1][0],c=roof[i][0]
      sheet(b,coal,a,c,[h82X,c[1],c[2]],[h82X,a[1],a[2]],[0,-1,0])
    }
  }
  if(mid){
    // A low-pressure air feed above the rear quarter and two retaining
    // rails. Both are tied to the transverse bead of the canopy.
    for(const s of sides){
      t.beam(cast,root(.538*s,2.337,1.001),root(.528*s,2.369,2.297),.073,.061,.009)
      t.beam(steel,root(.527*s,2.36,2.236),root(.497*s,2.259,2.59),.059,.052,.013)
    }
    insert(b,iron,root(0,2.43,1.601),top,.867,.721,.053,.132,.019)
    insert(b,seal,root(0,2.438,1.608),top,.756,.619,.021,.074)
    for(let j=0;j<7;j++){
      const z=1.379+.078*j
      t.beam(flint,root(-.351,2.432,z),root(.351,2.432,z),.036,.029)
    }
  }else t.box(cast,root(0,2.393,1.601),[.861,.108,.721])
}

// A service island replaces the far end of the cab. The traction
// inverter can be extracted from the right without disturbing the
// seating, the wheel articulation or the cradle's front transverse pin.
function island(b:Car){
  const {t,mid,fine}=b,f=flank(1)
  roll(b,cast,[[.691,.151,.236,.044,.842,1.309],[.869,.225,.342,.055,.838,1.358],
    [1.533,.219,.341,.052,.844,1.354],[1.897,.211,.251,.043,.861,1.292],
    [2.667,.215,.196,.026,.873,1.226],[2.955,.172,.145,.041,.86,1.197],
    [3.094,.128,.119,.037,.832,1.176]],true)
  const q=(x:number,y:number,z:number):V=>[x,y,z]
  t.beam(iron,q(.913,1.661,.858),q(.926,1.647,1.576),.102,.199,mid?.017:0)
  if(!mid)return
  vent(b,q(1.083,1.421,1.208),f,.637,.328,7,flint)
  insert(b,coal,q(1.093,1.225,2.186),f,.834,.182,.019,.102,.007)
  type(b,q(1.093,1.225,2.186),f,'H82',.313,.104,chalk)
  t.beam(flint,q(.767,1.638,.924),q(.771,1.631,1.426),.17,.099,.011)
  t.beam(steel,q(.755,1.693,1.598),q(.717,1.372,2.559),.048,.058,.011)
  if(fine){
    for(const z of [1.863,2.492])pin(b,q(1.093,1.225,z),f,.019,steel)
    t.pipe(coal,q(.931,1.675,1.132),q(.931,1.726,1.132),.08,18)
    t.pipe(flint,q(.931,1.719,1.132),q(.931,1.737,1.132),.064,14)
    scrub(b,q(1.093,1.267,2.011),f,.281,.021,43)
  }
}

export function h82Cab(b:Car){
  const {t,mid,fine}=b
  const f=flank(-1)
  shell(b,iron,[[.657,.916,.884,1.151,.071,.028],[.893,1.069,.846,1.196,.079,.028],
    [1.297,1.062,.881,1.192,.061,.022],[1.563,1.027,1.031,1.153,.031,.026],
    [2.381,1.006,1.022,1.156,.029,.03],[2.774,.989,.927,1.162,.065,.024],
    [3.038,.884,.844,1.261,.077,.027]])
  t.box(coal,root(0,1.669,.766),[1.454,1.08,.071],mid?.029:0)
  roll(b,b.ink,[[.722,.749,.207,.031,h82X,.913],[.834,.843,.271,.044,h82X,.866],
    [1.231,.846,.288,.054,h82X,.863],[1.371,.793,.209,.034,h82X,.949],
    [1.443,.716,.108,.034,h82X,1.032]],true)
  cell(b)
  island(b)
  // Asymmetric single crew door and its real lower footholds.
  insert(b,cast,[-1.073,.901,1.071],f,.598,.619,.033,.103,mid?.012:0)
  insert(b,b.ink,[-1.079,.901,1.071],f,.561,.589,.026,.086,mid?.008:0)
  for(const y of [.391,.596]){
    t.box(iron,[-.914,y,1.063],[.391,.071,.574],mid?.012:0)
    for(const z of [.852,1.254])
      t.beam(cast,[-.938,y-.014,z],[-.879,.718,z],.061,.067)
    if(mid)for(const z of [.917,1.013,1.109,1.205])
      t.beam(steel,[-.933,y+.034,z],[-1.087,y+.034,z],.009,.031)
  }
  t.beam(iron,[-.937,1.271,2.634],[-1.091,1.561,2.508],.066,.054,mid?.009:0)
  t.beam(flint,[-.925,1.239,2.929],[-1.085,1.582,2.511],.043,.04)
  roll(b,coal,[[2.367,.074,.169,.018,-1.104,1.631],[2.432,.08,.192,.037,-1.094,1.638],
    [2.538,.064,.147,.031,-1.089,1.623]],true)
  t.box(orbit,[-1.102,1.633,2.366],[.129,.307,.014],mid?.006:0)
  if(!mid)return
  latch(b,[-1.088,1.072,1.068],f,.204)
  t.beam(coal,[-1.117,.769,1.287],[-1.117,1.027,1.287],.033,.041)
  for(const y of [.778,1.019])t.beam(steel,[-1.057,y,1.287],[-1.126,y,1.287],.035,.032)
  insert(b,zinc,[-1.086,.715,1.063],f,.446,.061,.009,.045,.003)
  // Rear entry post carries the access rail. The hand clears both
  // the door lock and the line of the body seal.
  const rail=(x:number,y:number):V=>[-x,y,.849]
  t.pipe(coal,rail(1.154,.877),rail(1.125,1.278),.022,fine?12:7)
  t.beam(iron,rail(1.041,.841),rail(1.155,.888),.036,.043)
  t.beam(iron,rail(.948,1.261),rail(1.128,1.272),.036,.043)
  if(fine){
    t.pipe(flint,rail(1.149,.912),rail(1.128,1.243),.026,12)
    for(const z of [.889,1.234])pin(b,[-1.086,.714,z],f,.008,steel)
    scrub(b,[-1.086,.72,1.069],f,.249,.029,43)
    type(b,[-1.079,.886,1.051],f,'H82',.213,.069,silver)
  }
  insert(b,cast,root(0,1.285,3.063),end(1),.625,.076,.014,.115,.005)
}
