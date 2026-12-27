/** Plumbable stations for the district heat and pneumatic post crossings.
 * All seals, including far versions, use the exact branch diameters and
 * socket planes on their parent installations. */
import { type V, Y, Z, add } from '../../vessel/geometry.ts'
import { asset, type CitySocket } from '../asset.ts'
import { type Stock, foundry, signs, socket, across, upright, front, gasket, steel, line } from './stock.ts'
import {
  aft, bearing, bolt, braid, bronzePatina, clip, grease,
  hinge, iron, number, pinhead, scuff, side, slip, spot, stamp, table, tag, underside, vents, zinc,
} from './precision.ts'
import { bleed, bluing, carbon, copperOxide, patch, salt } from './aging.ts'
import { valve, meter } from './overhead/regulators.ts'
import { drain } from './overhead/separation.ts'
import { damper, governor, recovery, returnValve } from './overhead/arrest.ts'
import { chainDrive, heatedRack, manualIndex } from './overhead/indexing.ts'
import { motor } from './yard/fittings.ts'
import { suspension } from './overhead/loadpaths.ts'
import { barrel, keeper, isolator, manometer } from './overhead/pressure.ts'

type Station = (a:Stock)=>void
type Limits=[halfWidth:number,depth:number,underside:number]

function station(family:'mail'|'water'|'switch',name:string,limits:Limits,use:string,draw:Station,ports:CitySocket[]=[],drySpool=0){
  const [L,d,gap]=limits,mail=family!=='water'
  const lower=mail?3.931:5.174,roof=mail?5.2:6.22,r=mail?.241:.184
  const seat=L-(mail?.449:.361)
  return asset('suspended-utility','suspended-utility-'+name,[2*L,d,roof],{
    mount:'suspended',underside:gap,use,clearance:[0,.51,.71,.123],
    sockets:[...signs.flatMap(s=>[
      socket(mail?s<0?'post-in':'post-out':s<0?'feed-in':'feed-out',[s*L,lower,mail?0:.315],[s,0,0]),
      socket(mail?s<0?'bypass-out':'bypass-in':s<0?'return-out':'return-in',[s*L,mail?4.466:lower,mail?-.197:-.315],[s,0,0]),
      socket(s<0?'left-hanger':'right-hanger',[s*seat,roof,0],Y),
    ]),...ports],
  },(w,t,f)=>{
    const a=foundry(w,t,f),{g,m,frost,dust,cut}=a
    const opening=dust?drySpool:0
    barrel(a,lower,mail?0:.315,L,r,frost?m.trim:dust?bronzePatina:m.panel,opening)
    barrel(a,mail?4.466:lower,mail?-.197:-.315,L,mail?.082:r,mail?scuff:m.inlay,opening)
    for(const s of signs){
      const x=seat*s,y=lower-r-.05,z=mail?.392:.635
      if(family!=='mail'){
        suspension(a,x,mail)
        continue
      }
      g.box(iron,[x,roof-.056,0],[.389,.112,2*z+.184],cut*.62)
      g.box(m.frame,[x,y,0],[.223,.115,2*z+.102],cut*.48)
      for(const b of signs){
        const face=b>0?front:aft
        const foot:V=[x,y,z*b],cap:V=[x,roof-.07,z*b]
        if(frost) {
          g.beam(m.inlay,cap,foot,.148,.134,cut*.57)
          g.box(m.panel,[x,roof-.347,z*b],[.291,.431,.207],cut)
          if(f) {
            const q:V=[x,roof-.343,(z+.1035)*b]
            for(const j of signs)bolt(a,spot(q,face,0,.128*j),face,.021)
            bleed(a,spot(q,face,-.038,.172),face,.059,.218,m.panel,salt)
          }
        }else if(dust){
          const u=add(cap,[.123*s,0,0]),v=add(foot,[-.052*s,0,0])
          g.beam(iron,u,v,.096,.104,cut*.51)
          g.beam(m.trim,add(cap,[-.124*s,0,0]),add(foot,[.079*s,0,0]),.057,.061,cut*.53)
          g.box(m.inlay,add(foot,[0,.089,0]),[.232,.271,.168],cut)
          if(f)bearing(a,add(foot,[0,.093,.084*b]),face,.077,zinc)
        }else {
          g.pipe(slip,cap,foot,.031,f?9:6)
          g.band(m.frame,foot,-.034,.216,.057,0,.011,f?10:6,upright)
          g.band(m.inlay,cap,-.209,.019,.048,0,.011,f?10:6,upright)
          if(f)for(const j of [.192,.151,.117])g.band(zinc,foot,j-.008,j+.009,.062,.041,.003,10,upright)
        }
        if(f)for(const j of signs)bolt(a,[x+j*.139,roof-.112,b*(z-.03)],underside,.017)
      }
      if(mail) {
        keeper(a,[x,lower,0],r,.149,m.trim)
        g.box(m.frame,[x,4.452,0],[.127,.089,.847],cut*.42)
        g.band(iron,[x,4.466,-.197],-.084,.078,.116,.078,.011,f?12:6,across)
      }else for(const b of signs)keeper(a,[x,lower,b*.315],r,.133,m.inlay)
    }
    draw(a)
  })
}

/** Switch table with four equal-diameter ports and a mechanical route
 * indicator. Arid workshops use a chain and a small external reduction box.
 * Polar shells have a full jacket around the sequencing motor. */
function diverter(a:Stock){
  const {g,m,fine,frost,dust,facets,cut}=a
  const c:V=[0,3.931,0]
  g.band(m.frame,c,-.338,.369,.441,0,.033,facets,upright)
  for(const s of signs){
    const p=add(c,[0,0,.819*s]),b=s>0?front:aft
    g.band(m.inlay,c,s>0?.283:-.96,s>0?.96:-.283,.241,0,0,facets,front)
    g.band(iron,p,.069,.187,.307,.214,.017,facets,b)
    g.band(zinc,p,.162,.203,.271,.184,.009,facets,b)
    g.band(grease,p,.116,.154,.218,0,0,facets,b)
    if(fine) {
      g.band(gasket,p,-.071,.034,.253,.226,.006,facets,b)
      for(let j=0;j<8;j++){
        const t=Math.PI*j*.25
        pinhead(a,spot(p,b,.281*Math.sin(t),.281*Math.cos(t),.187),b,.021)
      }
    }
  }
  const lower:V=[0,3.471,0]
  g.band(m.inlay,lower,-.139,.139,.262,0,.021,facets,upright)
  g.band(iron,lower,-.175,-.101,.286,0,.014,facets,upright)
  if(frost) {
    heatedRack(a)
    g.loft(m.panel,[[-.433,.311,.307,.092],[-.281,.481,.457,.113],[.406,.459,.469,.096],[.528,.31,.304,.074]],c,upright)
    // Opposed solenoids under one insulated rack. Heat from the
    // bypass traces the rear of both sliding inspection panels.
    g.loft(m.inlay,[[4.307,.393,.743,.068],[4.505,.456,.794,.091],[4.722,.291,.674,.111]],[0,0,0],upright)
    g.box(m.frame,[0,4.758,.043],[1.842,.157,.532],cut)
    g.box(iron,[0,4.525,.387],[.468,.192,.179],cut)
    for(const s of signs){
      const x=.589*s,b=s===1?front:aft
      g.box(m.panel,[x,4.896,.01],[.388,.317,.41],cut)
      g.box(iron,[x,4.629,.452],[.353,.518,.296],cut)
      g.box(m.panel,[x,3.927,0],[.344,.664,.591],cut)
      g.box(m.tread,[x,4.188,0],[.376,.108,.624],cut*.54)
      g.box(zinc,[x,3.642,0],[.367,.116,.61],cut*.61)
      if(fine) {
        vents(a,[x,4.641,.617],front,.271,.281,5,zinc)
        bleed(a,[x,4.861,.6],front,.137,.129,iron,salt)
        tag(a,[x,3.934,.2995],front,.261,'isolation')
        g.box(m.inlay,[x,4.923,.202*s],[.342,.184,.069],.014)
        for(const j of signs)bolt(a,[x+.123*j,4.903,.2365*s],b,.019)
      }
    }
    if(fine) {
      const p:V=[0,4.533,.506]
      stamp(a,carbon,p,front,clip(.443,.194,.024),.041,.008)
      number(a,'C2',p,front,.095)
      for(const s of signs)g.pipe(zinc,[s*.217,4.036,.407],[s*.217,4.762,.216],.023,8)
    }
  }else if(dust){
    chainDrive(a)
    motor(a,[.671,4.396,.129],upright,.178,.552,m.inlay)
    g.turn(bluing,c,[[.358,0],[.358,.158],[.401,.172],[.441,.106],[.687,.106],[.687,0]],facets,upright)
    g.box(iron,[0,4.636,.017],[.213,.276,.204],cut)
    line(a,bronzePatina,[[-.814,4.041,.088],[-.756,4.782,.129],[.002,4.783,.13],[.481,4.942,.133],[.679,4.886,.158]],.051,.127)
    for(const j of signs){
      const x=.759*j
      g.beam(iron,[x,3.897,.069],[.131*j,3.363,.144],.114,.12,cut*.53)
      g.band(m.tread,[0,3.929,.646*j],-.041,.046,.306,.209,.007,facets,front)
    }
  }else {
    manualIndex(a)
    g.band(zinc,c,.286,.379,.493,.392,.016,facets,upright)
    g.band(iron,c,.248,.295,.512,.433,.006,facets,upright)
    isolator(a,[0,4.291,0],table,.287,m.accent)
    for(const s of signs){
      g.beam(m.frame,[.663*s,3.87,0],[.151*s,3.369,.081],.076,.084,cut*.49)
      if(s===1)g.band(iron,c,.181,.359,.453,.383,.011,facets,upright)
      const p:V=[s*.704,3.931,0]
      g.band(m.trim,p,-.067,.073,.293,.212,.011,facets,across)
      line(a,copperOxide,[add(p,[0,.143,.133]),add(p,[0,.44,.158]),[.238*s,4.472,.173],[.098*s,4.356,.073]],.028,.084)
      if(fine) {
        g.box(m.frame,[.633*s,4.243,.154],[.27,.104,.144],cut*.62)
        bolt(a,[.631*s,4.249,.226],front,.023)
        for(let k=0;k<6;k++){
          const t=k*Math.PI/3
          pinhead(a,spot(p,side(s),.257*Math.cos(t),.257*Math.sin(t),s>0?.073:.067),side(s),.019)
        }
      }
    }
  }
  if(!fine)return
  bearing(a,add(lower,[0,-.175,0]),underside,.171,m.trim)
  for(let i=0;i<8;i++){
    const t=Math.PI*i/4
    bolt(a,spot(lower,underside,.213*Math.sin(t),.213*Math.cos(t),.175),underside,.024)
  }
  const q:V=[0,3.471,.279]
  stamp(a,iron,q,front,clip(.281,.184,.026),.081,.006)
  number(a,'R3',q,front,.102)
}

/** High-pressure reserve upstream of the switch. The horizontal receivers,
 * heated piston and upright gas bottles have different plumbing and mounts. */
function reservoir(a:Stock) {
  const {g,m,fine,frost,dust,cut}=a,n=fine?20:10
  if(frost){
    const p:V=[0,4.589,.189]
    g.turn(m.inlay,p,[[-1.156,0],[-1.137,.198],[-.927,.293],[.909,.293],[1.087,.171],[1.121,0]],n,across)
    for(const s of signs){
      const x=s*.804
      g.box(iron,[x,4.236,.097],[.277,.422,.338],cut)
      g.band(m.panel,p,x-.227,x+.226,.327,.251,.014,n,across)
      g.band(zinc,p,x-.043,x+.049,.339,.267,.007,n,across)
      line(a,m.inlay,[[s*1.159,4.034,0],[s*1.159,4.588,.081],[s*.991,4.588,.132]],.069,.111)
      if(fine)for(let j=0;j<5;j++)g.band(m.trim,p,s*(.121+j*.082)-.022,s*(.121+j*.082)+.021,.314,.267,.003,n,across)
    }
    g.box(m.frame,[0,4.159,.147],[.413,.409,.351],cut)
    manometer(a,[0,4.191,.399],front,.142)
  }else if(dust){
    for(let j=-1;j<=1;j++){
      const x=j*.591,p:V=[x,3.524,.341]
      g.turn(j===1?m.inlay:m.tread,p,[[-.034,0],[.021,.214],[.113,.249],[.786,.249],[.937,.183],[1.019,.084],[1.019,0]],n,upright)
      g.band(iron,p,.797,.862,.277,.183,.01,n,upright)
      g.band(zinc,p,.986,1.081,.122,.049,.012,n,upright)
      g.pipe(bronzePatina,add(p,[0,1.012,0]),add(p,[0,1.209,0]),.059,n)
      if(fine) {
        g.band(gasket,p,.104,.148,.263,.209,.007,n,upright)
        stamp(a,iron,add(p,[0,.441,.251]),front,clip(.217,.233,.019),.074,.009)
        number(a,'B'+(j+1),add(p,[0,.444,.251]),front,.11)
      }
    }
    g.pipe(copperOxide,[-.696,4.71,.341],[.683,4.71,.341],.069,n)
    line(a,bronzePatina,[[.413,4.71,.341],[1.039,4.71,.341],[1.039,3.931,.341],[1.039,3.931,.171]],.051,.1)
    g.box(iron,[0,3.756,.184],[1.811,.135,.641],cut)
    g.box(m.frame,[0,3.733,.562],[1.854,.108,.086],cut)
  }else {
    for(const s of signs){
      const z=s*.412,p:V=[0,3.699,z]
      g.turn(m.inlay,p,[[-1.163,0],[-1.119,.119],[-.964,.233],[.947,.233],[1.087,.157],[1.171,0]],n,across)
      for(const b of signs){
        const x=.749*b
        g.band(iron,p,x-.083,x+.078,.259,.212,.013,n,across)
        g.beam(m.trim,[x,3.945,.127*s],[x,3.717,z],.128,.143,cut)
        if(fine) {
          const face=s>0?front:aft,q=add(p,[x,0,.256*s])
          stamp(a,zinc,q,face,clip(.113,.147,.031),.031,.006)
          bolt(a,q,face,.024)
        }
      }
      line(a,copperOxide,[[s*1.096,3.699,z],[s*1.327,3.699,z],[s*1.327,4.207,z],[s*1.327,4.207,0],[s*1.327,4.069,0]],.037,.078)
    }
    g.box(iron,[0,3.949,.423],[.687,.331,.417],cut)
    if(fine) {
      stamp(a,m.panel,[0,3.961,.661],front,clip(.622,.276,.013),.052,.008)
      patch(a,[.121,3.96,.661],front,.226,.146)
      manometer(a,[-.144,3.961,.708],front,.109)
    }
  }
}

function arrester(a:Stock) {
  const {g,m,fine,frost,dust,facets,cut}=a,c:V=[0,3.931,0]
  g.band(m.glass,c,-.614,.631,.292,.201,.012,facets,across)
  for(const s of signs)g.band(iron,c,.594*s-.067,.594*s+.057,.349,.231,.017,facets,across)
  if(frost)damper(a)
  else if(dust)governor(a)
  else {
    returnValve(a)
    for(const s of signs) {
      const p:V=[0,4.082,s*.358]
      g.band(zinc,p,-.611,.434,.034,0,.007,facets,across)
      const n=fine?88:32
      const spring=Array.from({length:n+1},(_,i):V=>{
        const t=i/n,phi=t*14*Math.PI
        return [-.461+t*.654,4.082+.072*Math.cos(phi),s*.358+.072*Math.sin(phi)]
      })
      braid(a,spring,fine?.017:.022,bronzePatina,fine?7:5)
      g.band(iron,p,.177,.261,.093,.027,.006,facets,across)
    }
    g.box(m.inlay,[.281,3.921,.211],[.226,.487,.357],cut)
    if(fine)manometer(a,[.301,3.853,.479],front,.134)
  }
  recovery(a)
  g.box(iron,[.117,3.633,0],[.766,.223,.583],cut)
  g.box(m.tread,[.124,3.484,0],[.668,.11,.507],cut)
  line(a,steel,[[-.041,3.451,.059],[-.041,3.369,.059],[.244,3.369,.059],[.244,3.451,.059]],.016,.036)
  if(!fine)return
  for(const s of signs){
    hinge(a,[.106+s*.193,3.607,frost?.357:.2915],front,.177)
    for(const b of signs)bolt(a,[.106+s*.236,3.429,b*.181],underside,.019)
  }
}

export const manifolds=[
  station('switch','four-way-sorter',[1.533,2.044,3.221],'Connect the two post tubes at right angles. Bring the actuator above a service lane. Keep the bypass straight.',diverter,
    [socket('north',[0,3.931,-1.022],[0,0,-1]),socket('south',[0,3.931,1.022],Z)]),
  station('mail','pulse-reservoir',[1.857,1.49,3.417],'Fit just upstream of a pneumatic switch bank to damp pressure surges.',reservoir),
  station('switch','capsule-arrester',[1.367,1.072,3.33],'Place before a station airlock. Keep the lower jam hatch clear for manual recovery.',arrester),
  station('water','twin-isolator',[1.429,1.51,4.87],'Shut off feed and return at either end of a stay siphon. Leave catwalk access to both sides.',valve),
  station('water','sediment-drain',[1.315,1.53,4.12],'Suspend at the low point of a water main. Pipe the purge into a recovery tank.',drain,
    [socket('purge',[0,4.121,0],[0,-1,0])],.716),
  station('water','differential-meter',[1.268,1.52,4.87],'Face the flow receiver toward the accessible side of a district cooling branch.',meter),
]
