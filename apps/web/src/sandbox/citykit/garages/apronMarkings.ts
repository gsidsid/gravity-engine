import { type Inlay, type Plan, octagon } from '../../frontage/inlay'
import { finish } from '../../frontage/stock'
import type { Yard } from '../../urban/admiralty/works'
import { setLine } from '../letterpress/measure'
import { apronX, apronZ } from './apronPlan'

const rubber=0x24292b,bone=0xe1decf,zinc=0x818583
export const pockets=[-4.054,-3.172]
export const heatedApron=(x:number,z:number)=>
  x>apronX-15.84&&x<apronX+14.19&&z>200.39&&z<apronZ+11.52

/** Cut directly into the west parcel, before the flight skin and the
 * Frost heat circuit are registered. Preserve the existing cross-drain
 * at Z203.338 and the entire baggage staging rectangle behind it. */
export function apronMarkings(d:Yard,p:Inlay){
  const ink=d.dry?0x655b50:d.ice?0x525e64:0x525b59
  const plate=d.dry?0x857466:d.ice?0x7d878b:0x858985
  const gold=d.ice?0xe49649:0xd9aa4d
  const band=d.dry?0x924a2e:d.ice?0x324956:0x235858
  const path=d.dry?0x49413a:d.ice?0x434c50:0x444b4d
  const v=(x:number,z:number):Plan=>[apronX+x,apronZ+z]
  const bed=(x:number,z:number,w:number,r:number,c:number,m=finish.paint,b=0)=>
    p.cut(octagon(apronX+x,apronZ+z,w*.5,r*.5,b),c,m)
  const line=(a:number,z:number,b:number,u:number,w:number,c:number,m=finish.paint)=>
    p.stroke(v(a,z),v(b,u),w,c,m)
  // The half-round is only a paint boundary. The outer two breaks in
  // the shoulder line mark where the turn leaves and returns to +X.
  for(const s of [-1,1]){
    bed(s*7.14,-13.09,7.62,.604,d.dry?0x5e544d:d.ice?0x4a5962:0x565f60,finish.carrier)
    bed(s*6.912,-11.476,6.846,2.002,ink,finish.carrier)
    bed(s*6.912,-10.582,6.846,.213,gold)
    // Give each transverse drain its own heated sleeve. Otherwise a
    // single full-width gutter inherits the cold field at its centroid.
    bed(s*6.912,-10.162,6.846,.712,zinc,finish.machined)
    bed(s*6.912,-10.162,6.846,.475,rubber,finish.drainage)
    if(d.mid)for(let i=-2;i<=2;i++)bed(s*6.919+.994*i,-13.082,.449,.228,bone)
  }
  bed(-.684,.601,29.433,21.004,plate,finish.nonslip,1.844)
  const ring=(r:number,c:number,m:number)=>{
    const pts:Plan[]=[v(-r,-9.901),v(r,-9.901)]
    const n=d.mid?22:12
    for(let j=0;j<=n;j++){
      const a=Math.PI*j/n
      pts.push(v(r*Math.cos(a),r*Math.sin(a)))
    }
    p.cut(pts,c,m)
  }
  ring(9.307,rubber,finish.drainage)
  ring(9.099,ink,finish.carrier)
  ring(8.783,bone,finish.paint)
  ring(8.616,ink,finish.carrier)
  if(d.mid)for(const r of [7.153,5.547]){
    ring(r+.216,path,finish.carrier)
    ring(r-.216,ink,finish.carrier)
  }
  ring(4.111,gold,finish.paint)
  ring(3.902,ink,finish.carrier)
  ring(3.502,plate,finish.nonslip)
  bed(.014,-4.77,6.267,10.068,rubber,finish.edge,.619)
  bed(.014,-4.77,6.021,9.812,band,finish.nonslip,.494)
  bed(-10.957,-4.614,6.242,10.328,band,finish.nonslip,.443)
  bed(-10.957,-4.614,5.928,10.044,plate,finish.nonslip,.357)
  // Crew approach to the plug, lateral isolator and feeder lids.
  bed(-10.829,-8.509,5.966,1.39,ink,finish.nonslip,.117)
  if(d.mid){
    for(let i=0;i<7;i++)line(-13.496+.724*i,-9.046,-13.1+.724*i,-7.994,.243,gold)
    bed(-9.596,-8.492,1.609,1.264,band,finish.nonslip,.167)
    for(let j=0;j<4;j++)bed(-9.601,-8.123-.233*j,1.294,.083,bone)
    for(const x of [-7.997,-4.748]){
      bed(x,-2.829,.129,6.906,gold)
      for(const z of [-5.473,-.179])bed(x+(x< -6?.228:-.228),z,.55,.195,bone)
    }
    // Mounting stud guides straddle the two battery tray positions.
    for(const x of [-7.803,-4.897]){
      bed(x,-2.83,.497,.519,band,finish.edge)
      bed(x,-2.83,.267,.271,bone)
    }
  }
  function arrow(x:number,z:number,s:number){
    bed(x,z,.246,1.326,bone)
    p.cut([v(x-.744,z+.611*s),v(x+.744,z+.611*s),v(x,z+1.529*s)],bone)
  }
  arrow(-6.35,-8.207,1)
  arrow(6.35,-5.263,-1)
  if(d.mid){
    // Official apron alphabet, milled into the open outbound lane.
    const {sorts,scale,baseline}=setLine('flight','U1',2.556,1.351,true)
    for(const {x,form:[,xy,,cover]} of sorts){
      const points:Plan[]=[]
      for(let i=0;i<xy.length;i+=2)
        points.push(v(6.35+(x+xy[i])*scale,-2.272-baseline-xy[i+1]*scale))
      for(let j=0;j<cover.length;j+=3)p.cut([points[cover[j]],points[cover[j+1]],points[cover[j+2]]],bone)
    }
    for(let i=-2;i<=2;i++)bed(6.35+i*.796,-8.789,.478,.431,bone)
  }
  bed(-5.732,-5.123,7.245,1.027,rubber,finish.drainage)
  bed(-5.732,-5.123,7.237,.869,zinc,finish.machined)
  bed(-5.478,-5.123,4.411,.679,ink,finish.nonslip)
  if(d.mid)for(let i=0;i<10;i++){
    const x=-7.465+i*.443
    bed(x,-5.123,.054,.688,rubber,finish.machined)
    if(d.fine)for(const s of [-1,1])bed(x+.101,-5.123+s*.359,.059,.061,path,finish.machined)
  }
  // Leave the passenger step and crew walk on nonslip plate. All
  // removable grates sit on the converter side of the parked vehicle.
  bed(-8.091,-4.521,1.043,7.212,band,finish.nonslip,.062)
  if(d.mid)for(let i=0;i<6;i++)bed(-8.09,-1.518-i*1.213,.714,.068,bone)
  // Recessed conduit windows are outside both tyre paths. The steel
  // bridge across the gauge is unbroken at every detail level.
  for(const x of pockets)p.cut(octagon(apronX+x,apronZ-5.123,.153,.361,0),null)
}
