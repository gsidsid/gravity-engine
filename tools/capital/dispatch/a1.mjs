import {readFileSync} from 'node:fs'
import {library} from '../terrace/load.mjs'
const {airport}=await library('mobility/arterial.ts')
const {pointOn}=await library('mobility/lines.ts')
const {sections}=await library('mobility/survey.ts')
const {portRail}=await library('mobility/portway.ts')
const {capitalBoxes}=await library('../urban/chart.ts')
const {orbits}=await library('orbits/survey.ts')
let failures=0
const check=(condition,...message)=>{if(!condition){if(failures++<30)console.log("FAIL",...message)}}
for(const filename of process.argv.slice(2)){
 const c=JSON.parse(readFileSync(filename)).capital
 const p=portRail(c),o=orbits(c),r=airport(c)
 console.log(filename,c.gate[6],"gates",r.gates.length,"roads",r.roads.length,
  "motorways",new Set(o.loops.flatMap(l=>l.joints.map(j=>j.road))).size)
 check(r.gates.length===2&&r.roads.length===2,'both rings')
 for(const [i,line] of r.roads.entries()){
  const g=r.gates[i],L=line.length,a=line.start,b=a+L,n=line.profile.length-1
  const h0=line.profile[0],h1=line.profile[n],pitches=line.profile.slice(1).map((q,j)=>(q-line.profile[j])*n/L)
  const peak=Math.max(...pitches.map(Math.abs))
  const parts=sections(line)
  const ground=line.feet.map(([j,h])=>[j*L/n,h])
  const feet=[0,...ground.map(s=>s[0]),L]
  const spans=feet.slice(1).map((k,j)=>k-feet[j])
  console.log('road',i,'range',a.toFixed(2),b.toFixed(2),'lift',Math.round(h0-line.level[0]),Math.round(h1-line.level[1]),'grade',peak.toFixed(4),'chords',parts.length,'metres',Math.min(...parts.map(q=>q.length)).toFixed(1),Math.max(...parts.map(q=>q.length)).toFixed(1),'feet',line.feet.length,'spans',spans.map(Math.round).join('/'))
  check(h0-line.level[0]>=83.99&&h1-line.level[1]>=83.99,'short bay')
  check(peak<=.025001&&parts.every(q=>q.length>20&&q.length<100),'grade/chord')
  check(Math.max(...spans)<525&&spans.at(-1)<=370&&(i===0||spans[0]<=370),'gap')
  check(Math.abs(b+128-g.distance)<1e-5&&line.level[1]===g.y,'gate')
  check(i===0?line.level[0]===p.y+74:Math.abs(a-128-r.gates[0].distance)<1e-5&&line.level[0]===r.gates[0].y,'base')
  for(const [x,y] of ground){
   const s=Math.round((x+a-p.length)/32)-1
   check(c.arterial[s][2]&&Math.abs(x+a-p.length-32*(s+1))<=3.001&&Math.abs(y-c.arterial[s][1])<=5.01,'free',x,s)
   check(Math.abs(pointOn(line,x-10)[1]-pointOn(line,x+10)[1])<1e-5,'seat')
  }
  let d=21
  for(const q of parts){
   const start=(q.x-line.x)*p.dx+(q.z-line.z)*p.dz-q.length/2
   check(Math.abs(start-d)<.0001&&Math.abs(pointOn(line,d)[1]-q.y+q.rise/2)<.001,'seam',start,d)
   d+=q.length
  }
  check(Math.abs(d-L+21)<1e-4,'mouth')
 }
 // Remove only the new road. This prevents self-hits in a survey of
 // all occupied parcels, including other radial bridges and their feet.
 const clear={...c,arterial:undefined}
 let hits=0,tests=0
 const record=(kind,x,z,h,H,T,U,v,u)=>{
  if(hits++<18)console.log('OBSTRUCTION',kind,...[x,z,h,H,T,U,v,u].map(Math.round))
 }
 for(const {box:[x,z,u,v,h,b,c,s]}of capitalBoxes(clear)){
  const off=(z-p.z)*p.dx-(x-p.x)*p.dz
  if(Math.abs(off)>u+v+56)continue
  const t=(x-p.x)*p.dx+(z-p.z)*p.dz
  if(t+u+v<=p.length+.01)continue
  const co=Math.abs(p.dx*c-p.dz*s),si=Math.abs(p.dx*s+p.dz*c)
  const len=co*u+si*v,wide=si*u+co*v
  if(t+len<=p.length+.01||Math.abs(off)>wide+24)continue
  const hit=(q,l,w)=>Math.abs(t-q)<len+l&&Math.abs(off)<wide+w&&
    Math.abs((x-p.x-p.dx*q)*c-(z-p.z-p.dz*q)*s)<u+l*co+w*si&&
    Math.abs((x-p.x-p.dx*q)*s+(z-p.z-p.dz*q)*c)<v+l*si+w*co
  for(const l of r.roads){
   if(!hit(l.start+l.length/2,l.length/2+34,24))continue
   const y=pointOn(l,t-l.start)[1]
   tests++
   if(h+b>y-11&&h<y+24&&hit(l.start+l.length/2,l.length/2-21,16))
     record('deck',t,off,h,h+b,y,l.start,u,v)
   for(const [k,soil]of l.feet){
    const f=l.start+k*l.length/(l.profile.length-1)
    if(h+b>soil&&h<l.profile[k]&&hit(f,10,11.8))
      record('pier',t,off,h,h+b,f,soil,u,v)
   }
   for(const j of [0,1]){
    const q=l.start+l.length*j
    if(!j&&l.atrium)continue
    if(h+b>l.level[j]-7.5&&h<y+17&&hit(q+(j?1:-1)*6.5,27.48,19.5))
      record('tower',t,off,h,h+b,l.level[j],q,u,v)
   }
  }
 }
 console.log('foreign obstacles tested',tests,'hits',hits)
 check(!hits,'junction not clear')
}
console.log({failures})
if(failures&&process.env.STRICT!=='0')process.exitCode=1
