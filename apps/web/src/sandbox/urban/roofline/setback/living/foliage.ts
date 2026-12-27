import { add, mul, cross, along, sub, unit, type Coating, type V } from '../../../../vessel/geometry'
import { metal } from '../../../../port/metalwork'
import { type District, bronze, Y, X, Z, warm } from '../../../commons/district'

export const pine = metal.grit(0x4c7345)
export const olive = metal.grit(0xa3ad5b)
export const sage = metal.grit(0x88a278)
export const russet = metal.grit(0xb77b47)
export const leaves = [pine, metal.grit(0x64873d), sage, metal.grit(0x72944a), olive, metal.grit(0x507746)]

function dye(rgb:number,k:number,pale:number) {
  const r=Math.min(255, (rgb>>16)*k+pale)
  const g=Math.min(255, ((rgb>>8)&255)*k+pale)
  const b=Math.min(255, (rgb&255)*k+.38*pale)
  return (r<<16)|(g<<8)|b
}

// Double-sided lamina. Grades 0, 1 and 2 have one, two or three pairs
// of shoulders respectively. The root and tip meet. A fraction of a mm
// of cuticle separates the skins between them. UVs run across the blade
// (midrib .5) and from stalk to tip for the port's leaf transmission.
export function leaf(
  d: District,
  base: V,
  theta: number,
  reach: number,
  rise: number,
  spread: number,
  bend: number,
  finish: Coating,
  grade = 1,
) {
  const {t}=d
  const c=Math.cos(theta),s=Math.sin(theta)
  const hand=reach<0?-1:1
  const length=Math.max(.0001,Math.abs(reach))
  const strain=Math.sin(theta*3.18+rise*8.4)
  const stations=grade<=0?[0,.424+.094*strain,1]:
    grade===1?[0,.264+.046*strain,.647+.049*strain,1]:
    [0,.188+.021*strain,.446+.038*strain,.758+.031*strain,1]
  const start=t.pos.length/3
  const pitch=(a:number,b:number,h:number)=>Math.atan2(rise+4*h*(1-a-b),length)
  const last=stations.length-1
  for(let j=0;j<=last;j++){
    const a=stations[j]
    const edge=j!==last&&j!==0
    const extent=grade<=0?1: Math.pow(Math.sin(Math.PI*a),.51)*(1.086-.199*a)
    for(let sign=edge?-1:0;sign<=1;sign+=2){
      const v=edge ? sign*Math.min(1,extent*(.952+.048*sign*strain)):0
      const cross=v*.34+.123*strain*(a-.43)
      const arch=a*(1-a)*4
      const surface=.785+a*.276+v*.052*strain
      for(let side=0;side<2;side++){
        const cut=side ? Math.min(.00042,spread*.018):0
        const q=v*(spread-cut)
        const lift=.97*bend-Math.min(Math.abs(bend)*.024,cut)
        const turn=j===0 ? pitch(a,stations[1],lift): j===last?pitch(stations[j-1],a,lift):
          .5*(pitch(stations[j-1],a,lift)+pitch(a,stations[j+1],lift))
        const tilt=-hand*Math.sin(turn), up=Math.cos(turn)
        const n=unit([c*tilt-s*cross,up,s*tilt+c*cross])
        const height=rise*a+arch*lift
        const p:V=[base[0]+reach*a*c-q*s,base[1]+height,base[2]+reach*a*s+q*c]
        const color=dye(finish[0],surface*(side?.977:1),a*11+side*9)
        t.vertex(p,side?[-n[0],-n[1],-n[2]]:n,[color,.532,74],-6.5-v*.5,-58-a)
      }
    }
  }
  for(let j=0;j<2*(last-1);j++){
    const flip=(j%2===0)===(hand<0)
    const a=start+2*(flip?j+1:j), b=start+2*(flip?j:j+1), c=start+2*(j+2)
    t.idx.push(a,b,c,b+1,a+1,c+1)
  }
}

// Small fruit trees in a spun trough. The shaded forms use a narrower
// wind-resistant crown, the dry-site trees spread laterally.
export function grove(d: District, x: number, z: number, second = false) {
  const { t, fine, dry, ice } = d
  const base: V = [x, 0, z]
  const n = fine ? 13 : 6
  const r = second ? 0.78 : 1
  if (fine) {
    t.turn(
      d.clay,
      base,
      [
        [-0.002, 0.392 * r],
        [0.123, 0.413 * r],
        [0.607, 0.621 * r],
        [0.679, 0.591 * r],
        [0.679, 0.524 * r],
        [0.662, 0.514 * r],
      ],
      n,
      [Y, Z, X],
    )
    t.turn(
      d.shadow,
      base,
      [
        [0.674, 0.53 * r],
        [0.674, 0],
      ],
      n,
      [Y, Z, X],
    )
  } else
    t.turn(
      d.clay,
      base,
      [
        [-0.002, 0.397 * r],
        [0.675, 0.611 * r],
        [0.675, 0],
      ],
      n,
      [Y, Z, X],
    )
  if (fine) {
    t.turn(
      bronze,
      base,
      [
        [0.564, 0.588 * r],
        [0.59, 0.639 * r],
        [0.645, 0.636 * r],
        [0.664, 0.595 * r],
      ],
      n,
      [Y, Z, X],
    )
    t.turn(
      warm,
      base,
      [
        [0.576, 0.606 * r],
        [0.576, 0.631 * r],
      ],
      n,
      [Y, Z, X],
    )
    // Ground cover roots in the soil inside the bronze collar.
    for(let j=0;j<15;j++){
      const th=j*2.39996
      const p=out([x,.672,z],th,(.178+.074*Math.sin(j*1.24))*r,0)
      leaf(d,p,th+.36*Math.cos(th),(.196+.051*Math.cos(j))*r,.059+.055*Math.sin(th*3),.033,.141,shade(d,j),0)
    }
  }

  const phase=.713+d.role*.535+d.edition*1.203+(second?2.713:0)
  const broad=r*(dry?1.044:ice?.792:1)
  const size=(second?.774:1)*(ice?.992:dry?.874:1)
  const root:V=[x,.648,z]
  const foot=out(root,phase,.081*r,.368*size)
  const crotch=out(root,phase+.834,.143*r,.773*size)
  const neck=out(root,phase+2.021,.114*r,1.273*size)
  const leader=out(root,phase+1.718,.231*r,2.18*size)
  const wood=ice?briar:dry?cork:heartwood
  if(!fine){
    stem(d,wood,[root,crotch,leader],[.073*r,.046*r,0],3)
    for(let i=0;i<4;i++){
      const th=phase+2.39996*i
      const origin=mix(crotch,leader,.132*i)
      const fork=out(origin,th,.478*broad,.614*size)
      twig(d,wood,origin,fork,.049*r)
      for(const sign of [-1,1])leaf(d,fork,th+sign*.951,.502*broad,(.13+sign*.19)*size,.296*r,.254*size,shade(d,i),0)
    }
    leaf(d,leader,phase+4.39,.596*broad,-.201,.3*r,.24,shade(d,5),0)
    return
  }
  stem(d,wood,[root,foot,crotch,neck,leader],[.076*r,.064*r,.043*r,.028*r,0],6)

  // A crooked leader and five staggered laterals. Laterals carry two
  // side shoots and an extension. The two open leaders are held higher
  // than the fruiting wood, with wind-pruned spread on the dry coast.
  for(let i=0;i<6;i++){
    const a=phase+2.397*i+.219*Math.sin(i*4.9)
    const base=i<2?mix(foot,crotch,.647+i*.31):mix(crotch,neck,(i-2)*.298+.055)
    const reach=(.662+.085*Math.sin(i*1.862+phase)-.048*i)*broad
    const high=(.664+.042*i+.126*Math.cos(a+phase))*size
    const elbow=out(base,a-.366,reach*.604,high*.328)
    const top=out(base,a,reach,high)
    stem(d,wood,[base,elbow,top],[.033*r,.021*r,0],4)
    for(let j=0;j<4;j++){
      const arm=mix(elbow,top,.091+.259*j)
      const theta=a+[-.752,1.186,-1.264,.135][j]+.171*Math.sin(phase+i)
      const length=(.329+.046*Math.cos(a*2.91+j))*broad
      const height=((j===0?.18:j===3?.319:.053)+.09*Math.sin(a+j))*size
      spray(d,arm,theta,length,height,r,i*4+j)
    }
  }
  for(let i=0;i<3;i++){
    const a=phase+2.39996*i
    spray(d,mix(neck,leader,.743+.088*i),a,.325*broad,(.201-.052*i)*size,r,24+i)
  }
}

const heartwood=metal.grit(0x675041)
const cork=metal.grit(0x897565)
const briar=metal.grit(0x645249)
const growth=metal.grit(0x69723d)
const dryLeaves=[0x737845,0x949457,0x7f895c,0xaeaa66,0x959a66,0x879965].map(metal.grit)
const coldLeaves=[0x557f65,0x628c70,0x67836b,0x708966,0x7c9267,0x608164].map(metal.grit)
export function shade(d:District,key:number){
  return (d.dry?dryLeaves:d.ice?coldLeaves:leaves)[key%6]
}

const out=([x,y,z]:V,a:number,r:number,h:number):V=>[x+Math.cos(a)*r,y+h,z+Math.sin(a)*r]
export const mix=([x,y,z]:V,b:V,t:number):V=>[x+(b[0]-x)*t,y+(b[1]-y)*t,z+(b[2]-z)*t]

// Joined cambium rings. Adjacent sections share one bevel at the bend
// so neither wood nor bark ends in a sawn-off cylinder at a fork.
export function stem(d:District,wood:Coating,path:V[],radii:number[],sides:number){
  const last=path.length-1
  const ref=along(path[0],path[last])[2]
  const ring=(j:number)=>{
    const axis=unit(sub(path[Math.min(j+1,last)],path[Math.max(0,j-1)]))
    const tangent=unit(cross(ref,axis))
    const bitangent=cross(axis,tangent)
    return Array.from({length:sides},(_,k)=>{
      const angle=k*Math.PI*2/sides
      const n=add(mul(tangent,Math.cos(angle)),mul(bitangent,Math.sin(angle)))
      return {p:add(path[j],mul(n,radii[j])),n}
    })
  }
  let start=ring(0)
  for(let j=1;j<=last;j++){
    const end=ring(j)
    for(let k=0;k<sides;k++){
      const l=(k+1)%sides
      const a=start[k],b=start[l],c=end[l],e=end[k]
      const outward=add(a.n,b.n)
      if(!radii[j])d.t.face([a.p,b.p,c.p],wood,outward,[a.n,b.n,unit(outward)])
      else d.t.face([a.p,b.p,c.p,e.p],wood,outward,[a.n,b.n,c.n,e.n])
    }
    start=end
  }
}

// Taper to a point at the bud. A small shoot starts inside the parent
// stem, so it has no exposed root cap.
export function twig(d:District,m:Coating,a:V,b:V,r:number){
  d.t.turn(m,a,[[0,r],[Math.hypot(...sub(b,a)),0]],3,along(a,b))
}

function spray(d:District,root:V,a:number,length:number,rise:number,size:number,key:number){
  const tip=out(root,a,length,rise)
  twig(d,growth,root,tip,.012*size)
  for(let j=0;j<7;j++){
    const s=j%2===0?1:-1
    const along=.132+j*.143
    const theta=a+s*(1.263-.677*along)+.195*Math.cos(key*.832+j)
    const central=j===6
    const h=(.076-.124*along+.087*Math.sin(2*theta+key))*size
    const reach=(.201+.033*Math.sin(key*1.76+j*.915))*size
    const width=reach*(d.dry?.206:d.ice?.168:.312)
    const colour=shade(d,(key*3+j)%5+Number(central))
    leaf(d,mix(root,tip,along),central?a:theta,reach,h,width,.046*size,colour,j===1||j===5?1:0)
  }
}

// Mint runners in the cool houses, silver sage in heat, shorter
// opposite pairs with close nodes on the exposed northern terraces.
export function cuttings(d:District,root:V,phase:number,h:number,n:number){
  for(let i=0;i<n;i++){
    const a=phase+2.39996*i
    const tip=out(root,a,.112+.031*Math.sin(a),h*(.94+.212*Math.sin(a*2.4)))
    twig(d,growth,root,tip,.012)
    for(let k=0;k<4;k++){
      const theta=a+(k%2?-1:1)*(.992+.36*Math.cos(phase+k*2.1))
      const cut=mix(root,tip,.227+.256*k)
      const reach=(d.dry?.093:.127)+.017*Math.cos(theta*1.81)
      const up=.029+.033*k+.049*Math.sin(1.47*k+a)
      const half=d.dry?.022:d.ice?.033:.047
      leaf(d,cut,theta,reach,up,half,.03,shade(d,k+2*i+Math.round(Math.abs(phase))),k===3?1:0)
    }
  }
}

// Three stems share a water line inside the narrow throat of a vase.
export function bouquet(d:District,x:number,z:number){
  const petal=metal.grit(d.ice?0xe4e6cf:d.dry?0xe8bd68:0xe5b7a1)
  const throat:V=[x,1.098,z]
  stem(d,growth,[[x,.859,z],throat,[x,1.17,z]],[.014,.011,0],4)
  for(let k=0;k<3;k++){
    const a=k*2.397+d.role*.933
    const bud=out(throat,a,.108+.048*Math.sin(a),.335+.089*Math.cos(a))
    twig(d,growth,throat,bud,.009)
    for(let j=0;j<4;j++){
      const tip=mix(throat,bud,.211+.171*j)
      leaf(d,tip,a+(j%2?-1:1)*1.224,.113,.046+.061*Math.sin(j+a),.033,.041,shade(d,j+k))
    }
    for(let j=0;j<5;j++)
      leaf(d,bud,a+j*1.257,.032,.022+.011*Math.sin(a+j),.014,.001,petal,0)
  }
}
