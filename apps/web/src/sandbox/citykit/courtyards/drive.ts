import { type District, signs, level } from '../../urban/commons/district'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { courtDrive, driveTop, runoff } from './parcels'

type Bay = NonNullable<ReturnType<typeof courtDrive>>
const paint=metal.footway(0x8b8474)
const warning=metal.grate(0x70604a)

// A hardstand serves either motor traffic or hand deliveries. The drain
// and flush steel edges are set in the same pour on both drawings, so the
// resident building still contains the entire floor during a handover.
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

export function drive(d:District) {
  const slot=courtDrive(d.role+82,d.edition)
  if(!slot)return
  if(d.ice)d.g.heatedFloor(()=>carriage(d,slot))
  else carriage(d,slot)
}
