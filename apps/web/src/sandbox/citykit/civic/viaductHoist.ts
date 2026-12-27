// An old quarry winding frame supports the dust crossing. Two unequal
// runs of pin-connected links carry the hangers. Their rise is measured
// at the sheave instead of terminating in a fan at the top of the mast.
import { type V,add,mul,sub,tau } from '../../vessel/geometry'
import { formedTube } from '../../port/metalwork'
import { type Job,forward,signs,slab,vertical } from './fabrication.ts'
import { yard } from '../mobility/coachwork.ts'
import { at,cast,die,gun,nickel,rect,rivet,screw,side,steel,top } from '../mobility/machining.ts'
import { bleed,chip,rust } from '../mobility/yardwear.ts'
import { cord } from './joinery.ts'
import { legend } from './shiftPlates.ts'
import { caution,fired,iron,kiln,marker,pin,sand,scale,wire } from './viaductWorks.ts'

const axle=1.692

function crib(job:Job,d:number) {
  const {g,fine}=job,z=d*3.05,a=yard(job.w,job.theme,fine)
  g.box(iron,[0,2.753,z],[2.673,.293,.613],.049)
  g.box(gun,[0,2.637,z],[2.792,.094,.717],.019)
  for(const s of signs){
    const p:V=[.978*s,0,z],b=side(s)
    slab(g,fired,[p[0],.116,z],.984,.232,1.232,.204)
    slab(g,scale,[p[0],.28,z],.853,.148,1.087,.173)
    g.band(iron,p,.309,.528,.413,0,.028,12,vertical)
    g.band(gun,p,.471,.689,.295,0,.04,12,vertical)
    // Splayed box legs converge on a knee pin at the centre band.
    // The deep flanges take a cable tray and a ring of anchor studs.
    for(const t of signs){
      const v=z+t*.394
      g.beam(iron,[.992*s,.406,z+t*.163],[.987*s,2.663,v],.204,.208,.026)
      g.beam(kiln,[1.122*s,.426,z+t*.163],[1.106*s,2.677,v],.272,.09,.018)
      g.beam(steel,[.884*s,1.281,z],[.402*s,2.694,v],.134,.143,.019)
      g.beam(sand,[1.16*s,1.407,z],[1.226*s,2.659,v],.108,.067,.011)
    }
    g.pipe(cast,[.931*s,.429,z],[.931*s,2.651,z],.107,10)
    const q:V=[1.297*s,1.391,z]
    die(job,iron,q,b,[[-.427,-.179],[.431,-.179],[.39,.147],[.236,.264],[-.244,.264],[-.39,.139]],.292,.041,2)
    pin(job,q,b,.162)
    g.band(steel,p,.387,.433,.436,.335,.008,12,vertical)
    if(!fine)continue
    for(let j=0;j<8;j++){
      const k=tau*j/8
      screw(job,[p[0]+.331*Math.sin(k),.528,z+.331*Math.cos(k)],top,.059)
    }
    for(const t of signs)for(const u of signs)rivet(job,at(q,b,.312*t,.104*u),b,.026)
    rust(a,at(q,b,-.181,-.108),b,.126,.051,272)
    bleed(a,at(q,b,.312,.076),b,.146,.062,178)
  }
}

function drum(job:Job,s:number) {
  const {g,fine}=job,n=fine?28:16,b=side(s)
  const p:V=[s*1.22,5.774,axle]
  // Open wheel with a rolled rim, twelve radial welds, two flanges
  // and a split brake covering the outboard bearing.
  g.band(iron,p,-.137,.142,.401,.309,.022,n,b)
  for(const t of signs)g.band(t>0?kiln:gun,p,.137*t-.024,.137*t+.024,.429,.303,.013,n,b)
  for(let j=0;j<12;j++){
    const k=tau*j/12
    g.beam(j%3?iron:caution,at(p,b,.106*Math.cos(k),.106*Math.sin(k)),at(p,b,.351*Math.cos(k+.311),.351*Math.sin(k+.311)),.048,.069,.008)
    if(fine)rivet(job,at(p,b,.372*Math.cos(k),.372*Math.sin(k),.161),b,.021,nickel)
  }
  g.band(cast,p,-.216,.173,.134,0,.012,n,b)
  const q=at(p,b,0,0,.201)
  die(job,gun,q,b,[[-.188,-.446],[.213,-.446],[.158,.084],[.06,.167],[-.102,.146],[-.179,.048]],.067,.034,2)
  pin(job,q,b,.131)
  for(const t of signs){
    const leg:V=[1.138*s,3.095,axle+.503+.386*t]
    g.beam(t>0?kiln:iron,leg,[1.158*s,5.669,axle+.02*t],.195,.223,.029)
    g.beam(cast,[1.261*s,3.213,leg[2]],[1.29*s,5.56,axle+.024*t],.123,.064,.008)
    if(fine)screw(job,at(q,b,.107*t,-.37),b,.046)
  }
  g.box(iron,[1.198*s,4.486,axle+.264],[.434,.184,.634],.031)
  g.box(steel,[1.193*s,5.322,axle+.063],[.428,.184,.413],.039)
  // The crank's worn return cable runs from the brake to the service
  // box on the back leg. The shorter lead hangs above the pipe gallery.
  const panel:V=[1.422*s,3.758,axle+.732]
  die(job,iron,panel,b,rect(.349,.699),.264,.036,2)
  die(job,kiln,at(panel,b,0,.038,.026),b,rect(.302,.547),.049,.046,2)
  for(let i=0;i<4;i++)g.box(i===3?caution:gun,at(panel,b,0,.082-i*.064,.043),[.049,.044,.221],.009)
  for(const d of signs){
    cord(g,wire,at(panel,b,d*.061,.322,-.074),[1.348*s,4.313,axle+.697+.053*d],
      [1.355*s,4.575,axle-.131+.044*d],at(q,b,d*.069,-.398),.019)
    if(fine)rivet(job,at(panel,b,.095*d,.201,.026),b,.021)
  }
  if(fine){
    const a=yard(job.w,job.theme,true)
    rust(a,at(panel,b,.039,.149,.026),b,.134,.049,377)
    bleed(a,at(panel,b,-.064,-.146,.026),b,.067,.113,727)
  }
  if(fine)chip(yard(job.w,job.theme,true),at(q,b,-.039,-.247),b,.148,.042,931)
}

function chain(job:Job,s:number,d:number) {
  const {g,fine}=job,b=side(s),n=d<0?9:4
  const zEnd=3.475*d,zStart=axle+.294*d
  const atLink=(i:number):V=>{
    const t=i/n
    return [s*1.338,5.974-2.793*t-(d<0?2.36:.954)*t*(1-t),zStart+t*(zEnd-zStart)]
  }
  const q=atLink(n)
  const end:V=[s*1.443,q[1]-.007,q[2]]
  die(job,iron,end,b,[[-.221,-.205],[.214,-.205],[.231,.031],[.108,.192],[-.116,.192],[-.23,.057]],.294,.062,2)
  pin(job,end,b,.139)
  for(let j=0;j<n;j++) {
    const p=atLink(j),v=atLink(j+1)
    const t=j%2?.047:-.011
    const shank=(p:V):V=>add(p,[t*s,0,0])
    g.beam(j===4?kiln:iron,shank(p),shank(v),.115,.066,.014)
    if(fine) {
      const l=shank(p),r=shank(v)
      g.beam(cast,add(l,add(mul(sub(r,l),.233),[.034*s,0,0])),
        add(l,add(mul(sub(r,l),.768),[.034*s,0,0])),.047,.014,.004)
    }
    if(!j)continue
    const z=p[2]
    g.band(gun,p,-.096,.087,.091,0,.008,10,b)
    g.band(nickel,p,.073,.107,.052,0,.006,8,b)
    // Each link has a clevis and an independent lower threaded eye.
    g.pipe(steel,[p[0],3.121,z],p,.026,8)
    const shoe:V=[1.429*s,3.096,z]
    die(job,cast,shoe,b,[[-.109,-.127],[.109,-.127],[.055,.216],[-.055,.216]],.267,.024,1)
    if(p[1]<3.68)continue
    g.band(kiln,[p[0],3.321,z],-.084,.116,.052,0,.007,9,vertical)
    if(fine){
      for(const y of [3.397,3.465])g.band(nickel,[p[0],y,z],-.018,.018,.061,0,.004,6,vertical)
      g.band(iron,p,-.211,-.139,.048,0,.006,8,vertical)
      screw(job,shoe,b,.069)
    }
  }
}

function gallery(job:Job,s:number) {
  const {g,fine}=job,b=side(s),x=1.045*s
  g.box(iron,[s*1.123,3.091,0],[.311,.239,7.464],.028)
  g.pipe(scale,[s*1.223,2.873,-3.683],[s*1.223,2.873,3.678],.149,12)
  g.pipe(steel,[s*1.317,2.737,-3.681],[s*1.317,2.737,3.668],.049,9)
  formedTube(g,nickel,[[x,4.021,-3.652],[s*.936,4.021,-3.652],[s*.936,4.165,-3.652],
    [s*.936,4.165,3.652],[s*.936,4.021,3.652],[x,4.021,3.652]],.032,.049,fine?11:7)
  g.pipe(iron,[x,4.328,-3.686],[x,4.328,3.686],.049,9)
  g.box(kiln,[x,3.339,0],[.067,.244,7.369],.018)
  for(let i=0;i<7;i++)g.pipe(wire,[x,3.544+i*.105,-3.659],[x,3.544+i*.105,3.659],.0083,6)
  for(let j=-4;j<=4;j++){
    const z=.913*j
    g.box(gun,[x,3.716,z],[.094,1.248,.098],.012)
    g.beam(cast,[x,4.049,z],[s*.936,4.165,z],.046,.041)
    g.box(steel,[s*1.208,3.011,z],[.226,.327,.061],.011)
    g.band(j===2?kiln:cast,[s*1.223,2.873,z],-.055,.056,.186,.125,.011,12,forward)
    if(j===4)continue
    const d=j%2===0?1:-1
    g.beam(iron,[s*1.082,3.441,z+.455-.451*d],[s*1.082,4.341,z+.455+.451*d],.083,d>0?.057:.061,.008)
    if(j===-3||j===0||j===3){
      const p:V=[s*1.147,3.796,z+.456]
      die(job,j===-3?kiln:iron,p,b,rect(.814,.527),.108,.038,2)
      if(j===-3)legend(job,at(p,b,0,.019,.013),'C21',.691,.386,b,gun)
      else for(let i=-2;i<=2;i++){
        g.box(i===-2?caution:cast,at(p,b,0,i*.078,.021),[.064,.053,.671],.009)
      }
      if(fine)for(const h of signs)for(const v of signs)rivet(job,at(p,b,.364*h,.214*v),b,.017)
    }
  }
}

export function hoist(job:Job) {
  const {g,fine}=job
  for(const s of signs){
    crib(job,s)
    gallery(job,s)
    drum(job,s)
    for(const d of signs)chain(job,s,d)
  }
  g.pipe(steel,[-1.211,5.774,axle],[1.211,5.774,axle],.092,12)
  g.band(wire,[0,5.774,axle],-.818,.818,.196,0,.014,fine?18:10)
  for(const s of signs) {
    g.band(iron,[0,5.774,axle],s*.816-.046,s*.816+.046,.285,0,.021,14)
    g.beam(gun,[s*1.118,5.331,axle+.141],[s*.623,5.617,axle+.238],.106,.194,.011)
  }
  for(let i=-11;i<=11;i++)g.band(i===2?caution:cast,[0,5.774,axle],i*.069-.028,i*.069+.028,.21,.181,.009,fine?14:8)
  g.box(iron,[0,5.591,axle+.275],[2.099,.267,.144],.036)
  legend(job,[0,5.604,axle+.359],'C21',.723,.257,forward,gun)
  for(const s of signs)g.box(marker,[s*.704,5.583,axle+.351],[.451,.047,.026],.007)
}
