import { type V, type Coating, tau } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import type { Wheel } from '../motor/axle'
import { mix, sheet } from '../motor/die'

const casing=metal.elastic(0x101211), side=metal.elastic(0x141617)
const under=metal.elastic(0x090b0c), pitch=metal.elastic(0x101314)
const settled=metal.elastic(0x353330), ash=metal.elastic(0x252726)
const grit=metal.elastic(0x3c3127), salt=metal.elastic(0x414341)

// Directional drive lugs across the loaded shoulder. Set back the
// leading edge of each land and split the chords that feed it, never
// move the radius at the surveyed crown or leave tiles above the tread.
function shoulder(q:Wheel,width:number){
  const {at,s,b,z,fine,power,n}=q
  const alpha=tau/n
  const snow=b.theme==='ice',quarry=b.theme==='badlands'
  const dirty=snow?salt:quarry?grit:settled
  const advance=s*(power?.189:.073)
  for(let i=0;i<n;i++){
    const phase=(i+Math.round(-z*3)+s+n)%n
    const load=phase%13===0||quarry&&phase%17===2
    const compound=load?dirty:phase%19===7?ash:pitch
    const gap=snow?.322:power?.248:.148
    const depth=power?snow?.027:.022:.011
    const land=(k:number,step:number)=>at(.872-step,.983-step,(k+advance)*alpha)
    const a=at(width,1,i*alpha),c=at(width,1,(i+1)*alpha)
    const l=at(1.012,.917,i*alpha),r=at(1.012,.917,(i+1)*alpha)
    const normal:V=[s*.48,Math.cos((i+.5)*alpha),s*Math.sin((i+.5)*alpha)]
    if(!fine){
      const x=land(i,0),y=land(i+1,0)
      sheet(b,compound,a,c,y,x,normal)
      sheet(b,load?settled:casing,x,y,r,l,normal)
      continue
    }
    let x=a,y=land(i,0),u=l
    for(const k of [.089,gap,1]){
      const h=mix(a,c,k),v=mix(l,r,k),j=land(i+k,k===.089?depth:0)
      const m=k===1?compound:k===gap?casing:under
      sheet(b,m,x,h,j,y,normal)
      sheet(b,k===1&&load?settled:m,y,j,v,u,normal)
      x=h;y=j;u=v
    }
  }
}

// Short moulding witnesses are vestiges of the shoulder construction,
// not signage. Their flanks return into the smooth sidewall on both ends.
function mould(q:Wheel,m:Coating){
  const {axis,at,n,t,power,z}=q
  for(const group of [0,1,2]){
    const start=tau*(group/3+(z<0?.267:.136))
    const count=group?3:power?7:5
    for(let j=0;j<count;j++){
      const a=start+j*tau/n*.332
      const inner=at(1.012,j?.79:.767,a+.003),outer=at(1.014,.831,a+.01)
      const peak=at(1.046,.812,a+.002)
      for(const d of [-1,1]){
        const heel=at(1.014,.814,a+.019*d)
        t.face([inner,peak,heel],j?m:ash,axis[0])
        t.face([heel,peak,outer],m,axis[0])
      }
    }
  }
}

export function freightTyres(q:Wheel){
  const {turn,power,fine,b,seat}=q
  const narrow=b.theme==='ice'
  const width=narrow?.59:power?.727:.646
  if(!b.mid){
    turn(side,[[-1,0],[-1,.85],[-.674,1],[width,1],[1.023,.856],[.966,seat]])
    return
  }
  // Distinct outboard block tread and inboard running bands. The
  // steer tyre has twin drainage grooves. The rear pair carries the
  // load on a broader land with a deeper single collector.
  turn(casing,[[-1,0],[-1,.82],[-.862,.958],[-.694,1]])
  if(fine){
    const k=power?.017:-.223,r=power?.958:.968
    turn(pitch,[[-.694,1],[k-.074,1]])
    turn(under,[[k-.074,1],[k-.042,r],[k+.031,r],[k+.065,1]])
    if(!power){
      turn(casing,[[k+.065,1],[.172,1]])
      turn(under,[[.172,1],[.213,.97],[.283,.97],[.315,1]])
    }
    turn(pitch,[[power?k+.065:.315,1],[width,1]])
  }else turn(pitch,[[-.694,1],[width,1]])
  shoulder(q,width)
  if(fine){
    turn(casing,[[1.012,.917],[1.026,.897],[1.028,.886]])
    turn(side,[[1.028,.886],[1.031,.879],[1.027,.856],[1.024,.797],[1.005,.73]])
    turn(under,[[1.005,.73],[1.008,.721],[.993,.712]])
    turn(casing,[[.993,.712],[.987,.682],[.966,seat]])
    mould(q,side)
  }else turn(side,[[1.012,.917],[1.029,.853],[1.003,.734],[.966,seat]])
}
