import { type District, signs, level, zinc, bronze } from '../../urban/commons/district'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { courtDrive, driveTop, runoff } from './parcels'

type Bay = NonNullable<ReturnType<typeof courtDrive>>
const cap=metal.elastic(0x242830)
const paint=metal.stripe(0xb3aa90)
const warning=metal.stripe(0xb38947)

// Expansion joint, channel and wear paths are poured as separate strips.
// The approach and its steel return fall to street grade together. The
// car sits wholly on the level course and the last tyre clears the grate.
function carriage(d:District,b:Bay) {
  const {x,half,pitch,cars,rear,end}=b
  const {mid,fine,t,dry,ice}=d
  const field=metal.asphalt(ice?0x555e65:dry?0x55493e:0x42494b)
  const track=metal.wheelpath(ice?0x505860:dry?0x473b31:0x373c3e)
  const seam=metal.grate(ice?0x404b53:0x353838)
  const strip=(m:Coating,l:number,r:number,z:number,f:number)=>
    t.face(level(l,r,driveTop,z,f),m,Y)
  const fall=end-runoff
  const ramp=(m:Coating,l:number,r:number)=>{
    const top=(a:number):V=>[a,driveTop,fall]
    t.face([top(l),top(r),[r,0,end],[l,0,end]],m,[0,1,driveTop/runoff])
  }
  const l=x-half,r=x+half
  const stop=fall-(mid?.283:0)
  if(!mid) {
    strip(field,l,r,rear,stop)
    ramp(field,l,r)
    return
  }
  const grate=(u:number,v:number)=>{
    strip(d.iron,u,v,stop,stop+.047)
    strip(seam,u,v,stop+.047,fall-.037)
    strip(d.iron,u,v,fall-.037,fall)
  }
  const run=(m:Coating,a:number,c:number)=>{
    strip(m,a,c,rear,stop)
    ramp(m,a,c)
  }
  const edge=x-pitch*cars.length*.5
  for(const s of signs) {
    const a=x+s*half,z=x+s*(half-.413+.056)
    run(ice?d.p.rib:d.shadow,Math.min(a,z),Math.max(a,z))
  }
  for(let k=0;k<=cars.length;k++) {
    const u=edge+k*pitch,a=u-.056,c=u+.056
    if(k<cars.length){
      const center=u+pitch*.5
      if(!fine)run(field,c,u+pitch-.056)
      else {
        // The worn tracks follow the loaded axle. Narrow vehicle exits
        // leave a cleaner strip to either side of the drain.
        const q=(cars[k]===4||cars[k]===0)?.787:.916
        const w=.146+(k+d.role)%3*.016
        run(field,c,center-q-w)
        run(track,center-q-w,center-q+w)
        run(field,center-q+w,center+q-w)
        run(track,center+q-w,center+q+w)
        run(field,center+q+w,u+pitch-.056)
      }
    }
    const line=k===0||k===cars.length?warning:paint
    strip(field,a,c,rear,rear+.47)
    strip(line,a,c,rear+.47,rear+7.826)
    strip(field,a,c,rear+7.826,stop)
    ramp(k===0||k===cars.length?line:field,a,c)
  }
  if(!fine)grate(l,r)
  else {
    const count=Math.ceil((r-l)/.624)
    for(let k=0;k<count;k++){
      const a=l+(r-l)*k/count,b=l+(r-l)*(k+1)/count
      grate(a,b-.046)
      strip(d.p.rib,b-.046,b,stop,fall)
    }
  }
}

// A replaceable rubber chock has two through plates. The bolt heads are
// below the tyre contact shoulders and the casting is slightly inset.
function chock(d:District,x:number,z:number) {
  const {t,fine,box}=d
  if(!fine)return box(cap,x,.123,z,1.721,.162,.268)
  const cut:V[]=[[-.857,.042,0],[-.857,.092,0],[-.746,.203,0],[.746,.203,0],[.857,.092,0],[.857,.042,0]]
  const at=(u:V,k:number):V=>[x+u[0],u[1],z+k*.134]
  for(const s of signs)t.face(cut.map(p=>at(p,s)),cap,[0,0,s])
  for(let k=0;k<cut.length-1;k++){
    const a=cut[k],b=cut[k+1]
    t.face([at(a,-1),at(a,1),at(b,1),at(b,-1)],cap,[a[1]-b[1],b[0]-a[0],0])
  }
  for(const s of signs){
    const u=x+s*.563
    box(warning,u,.201,z,.263,.017,.281)
    t.pipe(zinc,[u,.208,z],[u,.223,z],.031,6)
  }
}

// Recessed isolator and cable hook at the back of a powered berth.
// Frost uses a heated connector, Copper a covered blast sleeve.
function supply(d:District,x:number,z:number) {
  const {box,t,dry,ice,p}=d
  const m=ice?p.rib:dry?bronze:d.accent
  box(d.concrete,x,.147,z,.594,.22,.527,.054)
  box(p.frame,x,.737,z,.337,1.028,.369)
  box(m,x,1.221,z,.568,.692,.434,.041)
  box(cap,x,1.253,z+.219,.424,.461,.053)
  if(!d.fine)return
  box(p.trim,x,1.565,z+.051,.596,.052,.596)
  box(ice?p.glass:p.dark,x,1.368,z+.242,.317,.141,.044)
  box(d.signal,x,1.371,z+.268,.189,.028,.021)
  for(const k of signs){
    box(p.rib,x+k*.101,1.144,z+.245,.155,.106,.039)
    t.pipe(k<0?zinc:d.accent,[x+k*.101,1.144,z+.26],[x+k*.101,1.144,z+.301],.041,10)
  }
  for(const y of [.382,.629,.781])box(zinc,x,y,z,.356,.051,.397)
  box(zinc,x+.332,1.114,z,.151,.102,.185)
  box(d.iron,x+.378,.912,z,.079,.49,.137)
  t.pipe(cap,[x+.378,.677,z],[x+.378,.556,z],.061,8)
}

export function drive(d:District) {
  const slot=courtDrive(d.role+82,d.edition)
  if(!slot)return
  if(d.ice)d.g.heatedFloor(()=>carriage(d,slot))
  else carriage(d,slot)
  if(!d.mid)return
  const {x,rear,cars,pitch}=slot
  for(let i=0;i<cars.length;i++) {
    const u=x+pitch*(i-(cars.length-1)*.5)
    chock(d,u,rear+.697)
    if(cars[i]===7||cars[i]===4||d.ice&&i===0)supply(d,u-pitch*.394,rear+.384)
  }
}
