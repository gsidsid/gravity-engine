import { metal } from '../../port/metalwork'
import { type V,type Coating,add,sub,mul } from '../../vessel/geometry'
import { type Yard, ink, zinc } from '../../urban/admiralty/works'
import { surface } from '../../urban/terminal/profiles'
import { cast, weld } from '../fabric/armour'
import { type Arm, shoulder } from './interlock.ts'
import { coursePoint, type Course, head } from './interlockDeck.ts'

const lamps=metal.optic(0xffb356),amber=metal.amber(0xd49a46)
const oxide=metal.enamel(0x754632),edge=metal.ceramic(0xc8c7b5)
type Fold=[outward:number,height:number,skin:Coating]

// The steel and concrete mitres share each survey section. The rail
// terminates at the pressure lock in Frost. In the two open climates
// its second section picks up behind the jamb and reaches the lift.
export function returnRail(d:Yard,arm:Arm,rows:Course[],side:number){
  const {t,fine,mid,dry,ice}=d
  const skin=dry?oxide:ice?d.hull:weld
  const beam:Fold[]=dry?[
    [.489,1.952,weld],[.714,1.952,skin],[.757,1.909,skin],[.757,1.467,cast],
    [.515,1.467,cast],[.427,1.555,skin],[.568,1.696,ink],[.427,1.837,skin],
  ]:ice?[
    [.434,2.017,d.hull],[.877,2.017,zinc],[.877,1.634,d.lip],[.73,1.487,ink],
    [.47,1.487,d.hull],[.37,1.587,d.lip],[.37,1.953,d.hull],
  ]:[
    [.478,1.944,edge],[.737,1.944,weld],[.792,1.889,weld],[.792,1.781,cast],
    [.425,1.781,d.lip],[.425,1.891,d.lip],
  ]
  const base=(row:Course,h:number,q:number)=>coursePoint(arm,row,side*shoulder,h,q)
  // The capture rail begins at the back of the flared wing. It passes
  // to the traffic side of the signal stem, keeping its line of sight.
  const full=rows.length-1
  for(let i=1;i<=full;i++){
    const a=rows[i-1],b=rows[i]
    const p=base(a,0,.622),q=base(b,0,.622)
    const length=Math.hypot(q[0]-p[0],q[2]-p[2])
    if(length<.051)continue
    const at=(f:number,h:number,v:number):V=>{
      const l=base(a,h,v),r=base(b,h,v)
      return add(l,mul(sub(r,l),f))
    }
    // Inlaid red/white reflectors in the return of the crash shoe.
    // A single unbroken extrusion looks like a painted line at speed.
    if(mid&&length>1.46){
      const pieces=Math.ceil(length/5.6)
      for(let j=0;j<pieces;j++){
        const light=(j+i)%3===0
        const start=(j+.057)/pieces,stop=(j+.943)/pieces
        t.beam(cast,at(start,.681,.182),at(stop,.681,.182),.214,.123)
        if(light||fine){
          const c=light?amber:d.lip
          t.beam(c,at((j+.233)/pieces,.684,.122),at((j+.767)/pieces,.684,.122),.115,.064)
        }
      }
    }
    if(i<3)continue
    const run=(l:number,r:number,ends:number)=>{
      if((r-l)*length<.455)return
      // The slips are stamped as full sections, including chamfered
      // returns. No buried caps at adjoining coplanar faces.
      for(let j=0;j<beam.length;j++){
        const [o,h]=beam[j],[u,v,m]=beam[(j+1)%beam.length]
        surface(d.g,m,at(l,h,o),at(r,h,o),at(r,v,u),at(l,v,u),[0,u-o,side*(h-v)])
      }
      // Start the fan at the re-entrant corner of the quarry pressing.
      const loop=dry?beam.slice(6).concat(beam.slice(0,6)):beam
      if(ends&1)t.face(loop.map(([o,h])=>at(l,h,o)),cast,[-arm.s,0,0])
      if(ends&2)t.face(loop.map(([o,h])=>at(r,h,o)),cast,[arm.s,0,0])
      const n=Math.ceil((r-l)*length/(mid?3.887:6.011))
      const f=(i:number)=>l+(r-l)*i/n
      const height=ice?1.828:dry?1.701:1.869
      for(let j=0;j<n;j++){
        const station=f(j+.5)
        const [x,y,z]=at(station,0,.754)
        // Keep the stem for the signal between both rails.
        if(i===4&&length*(1-station)<.869||i===5&&length*station<.869)continue
        d.box(weld,x,y+(height+1.143)*.5,z,.182,height-1.143,.236,mid?.031:0)
        if(mid){
          d.box(ink,x,y+1.284,z,.369,.123,.419,.024)
          if(fine){
            const h=height-.046
            t.pipe(zinc,at(station,h,.715),at(station,h,.383),.058,6)
          }
        }
        if(mid&&j%2===0){
          const h=ice?1.732:dry?1.826:1.846
          t.pipe(ink,at(station,h,.514),at(station,h,.319),.109,8)
          t.pipe(lamps,at(station,h,.349),at(station,h,.288),.073,8)
        }
      }
      if(mid&&!ice&&!dry){
        // The second rail slips into bored sockets, clear of the spread
        // foot and of the amber runner above.
        const gap=Math.min((r-l)*.18,.063/length)
        t.pipe(d.lip,at(l+gap,1.54,.65),at(r-gap,1.54,.65),.117,fine?10:6)
      }
    }
    // The final level panel is long enough for a real expansion joint
    // behind the gantry, with a short run to each exposed side.
    if(i===full){
      const first=(head-a.reach-(dry?2.06:ice?1.13:1.417))/length
      const last=(head-a.reach+(dry?2.06:1.417))/length
      if(first>0)run(0,Math.min(1,first),2)
      if(!ice&&last<1)run(Math.max(0,last),1,3)
    }else run(i===3?.162:0,1,i===3?1:0)
  }
}
