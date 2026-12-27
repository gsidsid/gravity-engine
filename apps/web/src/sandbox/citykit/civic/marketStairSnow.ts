// An insulated crown on each flight rolls down to the windward gutter.
// The two crowns meet under a transverse, level saddle over the return.
import { type V, unit } from '../../vessel/geometry'
import { formedTube } from '../../port/metalwork'
import { type Job, signs } from './fabrication.ts'
import { fold, tint } from './joinery.ts'
import { blue, glass, salt, silver } from './viaductWorks.ts'
import { cast, gun, nickel, rivet, side, steel } from '../mobility/machining.ts'
import { base, duct, mid, rise, run, seal, stocks, toe, trace, turn } from './marketStairStock.ts'

const grade=rise/run
const level=(s:number,z:number)=>s<0?base+rise+grade*(toe-z):mid+rise+grade*(z-turn)
const shoulder=1.581,r=.943

function barrel(job:Job,s:number) {
  const {g,fine}=job
  const {cut}=stocks(job)
  const start=-2.47, stop=s<0?1.915:.831
  const at=(i:number)=>start+(stop-start)*i/5
  const point=(x:number,y:number,z:number):V=>[s*x,y+level(s,z),z]
  // Bearings in the valleys of the skin. The cap ribs run inside as
  // well as outside, so the exposed edges finish on steel, not insulation.
  function sheet(z0:number,z1:number,arc:number,off:number,count:number) {
    const row=(x:number,y:number,nx:number,ny:number)=>{
      const a=point(x+nx*off,y+ny*off,z0),b=point(x+nx*off,y+ny*off,z1)
      return {a,b,n:unit([s*nx,ny,-s*grade*ny])}
    }
    const rows=[row(.035-off*.38,3.154,0,1),row(shoulder,3.154,0,1)]
    for(let j=1;j<=count;j++){
      const t=arc*j/count,u=Math.sin(t),v=Math.cos(t)
      rows.push(row(shoulder+r*u,3.154-r+r*v,u,v))
    }
    return rows
  }
  for(let i=0;i<5;i++) {
    const z=at(i),z1=at(i+1),wide=i===1||i===3
    const a=wide?.904:Math.PI*.5
    fold(g,i===2?duct:salt,blue,sheet(z+.008,z1-.008,a,0,fine?15:5),.097)
    if(fine) {
      const midZ=(z+z1)/2
      // Double-wall roof leaves a shallow open race for the heater.
      g.beam(seal,point(.359,3.051,z+.023),point(.359,3.051,z1-.023),.097,.182,cut)
      g.beam(i!==2?job.m.glow:cast,point(.359,2.997,z+.091),point(.359,2.997,z1-.097),.026,.064,.005)
      const x=wide?2.016:2.233
      const y=3.154-r+Math.sqrt(r*r-(x-shoulder)**2)
      g.beam(silver,point(x,y,z+.053),point(x,y,z1-.053),.032,.057,.009)
      if(!wide) {
        g.box(blue,point(2.525,2.123,midZ),[.104,.364,.169],.016)
        for(const t of signs)rivet(job,point(2.577,2.123+t*.103,midZ),side(s),.021)
      }
    }
  }
  for(let i=0;i<=5;i++) {
    const z=at(i)
    fold(g,silver,seal,sheet(z-.039,z+.039,1.588,.049,fine?12:5),.202)
    const height=i===0?1.743:1.132
    g.box(duct,point(2.446,2.276-height*.5,z),[.153,height,.109],cut)
    g.beam(blue,point(2.461,1.153,z),point(2.236,1.068,z),.114,.099,cut)
    if(i>0)g.box(blue,point(.102,2.048,z),[.087,2.065,.078],cut)
    if(fine) {
      for(const y of [1.342,1.872,2.174]) {
        g.box(seal,point(2.457,y,z),[.181,.089,.144],.008)
        rivet(job,point(2.5475,y,z),side(s),.026,nickel)
      }
      for(const t of [0,.34,.68,1.02,1.36]){
        const x=shoulder+(r+.064)*Math.sin(t), y=3.154-r+(r+.064)*Math.cos(t)
        g.box(duct,point(x,y,z),[.071,.056,.112],.014)
      }
    }
  }
  g.beam(gun,point(.093,3.005,start),point(.093,3.005,stop),.149,.133,cut)
  for(const [x,h,w,m] of [[2.475,1.981,.193,blue],[2.568,2.047,.056,silver]] as const)
    g.beam(m,point(x,h,start),point(x,h,stop),.159,w,cut)
  g.pipe(cast,point(2.566,1.892,start),point(2.566,1.892,stop),.044,fine?12:6)
  if(fine) {
    const z=s<0?stop:start
    for(let i=0;i<5;i++){
      const q=at(i+.5)
      g.beam(gun,point(2.569,1.909,q-.195),point(2.569,1.909,q+.195),.137,.096,.011)
      g.beam(i===3?cast:trace,point(2.619,1.923,q-.163),point(2.619,1.923,q+.163),.019,.014,.004)
    }
    const y=level(s,z)+1.907
    g.box(silver,[s*2.472,y,z],[.268,.319,.238],.037)
    formedTube(g,duct,[[s*2.509,y,z],[s*2.509,y-.328,z],[s*2.521,y-.587,z-s*.324],
      [s*2.521,.529,z-s*.324],[s*2.389,.258,z-s*.324]],.071,.146,12)
    for(const h of [.468,y-.771])g.box(blue,[s*2.461,h,z-s*.324],[.298,.082,.211],.012)
    g.box(gun,[s*2.397,.163,z-s*.324],[.316,.279,.292],.027)
  }
}

function saddle(job:Job) {
  const {g,fine}=job
  const {cut}=stocks(job)
  // The final trusses are on the landing, square to both flights. Their
  // central tie clears the entire turn. No intermediate post in the lane.
  for(const s of signs){
    for(const z of [-4.058,-2.49]){
      const x=s*2.426
      g.box(blue,[x,3.967,z],[.173,3.176,.193],cut)
      g.beam(silver,[x,4.764,z],[s*1.639,5.642,z],.166,.152,cut)
      if(fine) {
        for(const h of [2.633,3.638,5.157]){
          g.box(steel,[x,h,z],[.241,.148,.244],.014)
          rivet(job,[x+.1205*s,h,z],side(s),.027)
        }
      }
    }
    g.box(glass,[s*2.411,4.696,-3.276],[.073,1.249,1.426],cut)
    g.box(duct,[s*2.416,5.378,-3.268],[.165,.225,1.645],cut)
    g.box(duct,[s*2.459,4.802,-3.269],[.071,.078,1.466],cut)
  }
  for(const z of [-4.074,-2.476])g.box(duct,[0,5.502,z],[4.984,.201,.178],cut)
  for(let i=0;i<5;i++){
    const z=-4.146+(i+.5)*.376
    const rows=Array.from({length:(fine?18:8)+1},(_,j)=>{
      const t=2*j/(fine?18:8)-1,x=t*2.537,y=6.142-.553*t*t
      return {a:[x,y,z-.186] as V,b:[x,y,z+.186] as V,n:unit([.436*t,1,0])}
    })
    fold(g,tint(i===3?silver:salt,.934+i*.014),blue,rows,.143)
    if(fine)fold(g,silver,seal,rows.map(({a,b,n})=>({
      a:[a[0],a[1]+.061,z+.16],b:[b[0],b[1]+.061,z+.218],n})),.114)
  }
  // Rib over the rear glazing supports the ridge and the snow break.
  g.box(blue,[0,5.772,-3.26],[.153,.561,1.773],cut)
  for(let i=-2;i<=2;i++) {
    const x=i*.934
    g.box(i===0?blue:glass,[x,5.026,-4.137],[.925,.949,.073],cut)
    if(fine) {
      g.box(silver,[x,5.347,-4.171],[.872,.054,.036],.009)
      for(const s of signs)g.box(cast,[x+s*.421,5.018,-4.148],[.043,1.042,.078],.007)
    }
  }
}

export function snowShelter(job:Job) {
  for(const s of signs)barrel(job,s)
  saddle(job)
}
