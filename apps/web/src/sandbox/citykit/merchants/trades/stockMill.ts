import { metal } from '../../../port/metalwork'
import type { Coating, V } from '../../../vessel/geometry'
import { type Rig, ahead, bronze, chalk, ebony, edge, gun, linen, milk, nickel,
  oil, pair, pearl, seal, steel, up, zinc } from './kit'
import { workLight } from './stockLight'

const leather=metal.cord(0x79543c),wax=metal.ceramic(0xb96535)
const sage=metal.enamel(0x486662),canvas=metal.cord(0xc3a774)
const red=metal.enamel(0xa83623),dark=metal.grit(0x533f33)

// Stands on a soft, compressed heel. Shoulder and neck are gathered
// independently, leaving a few deep creases below the cinch. The variable
// fold amplitude follows the fill level and does not exceed the boot.
export function hessian(b:Rig,x:number,y:number,z:number,fibre:Coating,knot:boolean){
  const {t,at,p,fine}=b
  const n=fine?23:12
  const seams=[
    [0,.211,.173,0,0,.01],[.082,.263,.205,0,-.007,.04],
    [.259,.265,.208,.013,.003,.043],[.416,.253,.197,-.008,-.009,.073],
    [.539,.196,.146,.013,.007,.114],[.599,.143,.097,.034,.017,.139],
    [.649,.089,.071,.054,.021,.089],[.677,.121,.105,.05,.032,.153],
    [.701,.153,.133,.047,.022,.136],
  ]
  const rings=seams.map(([h,w,d,dx,dz,wrinkle],j)=>{
    const ring:V[]=[]
    for(let i=0;i<n;i++){
      const a=2*Math.PI*i/n
      const r=1+wrinkle*(.674*Math.sin(5*a-.39*j)+.289*Math.cos(8*a+.931))
      ring.push(at(x+dx+w*r*Math.cos(a),y+h,z+dz+d*r*Math.sin(a)))
    }
    return ring
  })
  for(let i=0;i<n;i++){
    const j=(i+1)%n,a=Math.PI*(2*i+1)/n
    const out:V=[p.side*Math.cos(a),0,Math.sin(a)]
    for(let k=1;k<rings.length;k++){
      const v=rings[k-1],q=rings[k]
      const m=i===3&&k<7&&knot?canvas:fibre
      t.face([v[i],v[j],q[j]],m,out)
      t.face([v[i],q[j],q[i]],m,out)
    }
    const v=rings[0],q=rings[rings.length-1]
    t.face([at(x,y,z),v[i],v[j]],fibre,[0,-1,0])
    t.face([at(x+.047,y+.701,z+.022),q[i],q[j]],knot?leather:dark,[0,1,0])
  }
  if(knot)t.band(ebony,at(x+.047,y+.691,z+.022),.001,.014,.107,.071,0,fine?15:8,up)
}

// A drip tray and the two wire runners stay under the exposed half
// of the chiller. One waxed round in a paper collar catches the light.
export function chiller(b:Rig,x:number,w:number,y:number,sign:number){
  const {box,rod,t,at,fine,ice}=b
  const u=x-sign*w*.202
  const span=w*.318
  box(zinc,u,y+.472,.458,span,.045,.551)
  box(steel,u,y+.481,.734,span+.021,.091,.038)
  for(const s of pair){
    const a=u+s*span*.396
    box(gun,a,y+.417,.303,.04,.137,.232)
    rod(nickel,[a,y+.518,.189],[a,y+.518,.729],.012,8)
  }
  const radius=Math.min(.173,span*.352)
  rod(ice?sage:wax,[u,y+.487,.469],[u,y+.632,.469],radius,18)
  t.band(linen,at(u,y+.55,.469),-.019,.022,radius+.006,radius-.007,0,16,up)
  rod(chalk,[u,y+.627,.469],[u,y+.649,.469],radius*.915,18)
  if(fine){
    box(oil,u-.021,y+.479,.752,span*.47,.052,.012)
    box(linen,u+.016,y+.483,.759,span*.426,.036,.007)
    for(let j=-2;j<=2;j++)box(steel,u+j*span*.126,y+.499,.326,.014,.021,.188)
  }
}

export function grader(b:Rig,first:number,x:number,w:number){
  const {at,t,box,rod,fine,dry,ice}=b
  const a=x-.263
  t.band(steel,at(a,1.491,.798),-.017,.026,.1,.054,.003,fine?19:11,ahead)
  rod(ebony,[a,1.491,.783],[a,1.491,.826],.056,9)
  box(bronze,a,1.532,.824,.014,.064,.011)
  if(fine)for(let j=0;j<5;j++){
    const theta=(j-2)*.472
    const u=a+.112*Math.sin(theta),v=1.491+.112*Math.cos(theta)
    rod(chalk,[u,v,.803],[u,v,.814],.009,6)
  }
  // A closed slide controls the flour throat. The dose lever sits
  // outside the belt enclosure and above the clean-out door.
  rod(steel,[a-.283,1.639,.751],[a-.323,1.472,.813],.023,10)
  rod(red,[a-.312,1.516,.798],[a-.342,1.432,.823],.029,11)
  box(seal,a,1.052,.676,.31,.069,.024)
  box(edge,a,.998,.671,.243,.018,.071)
  box(gun,a,1.781,.483,.263,.074,.194)
  box(ice?zinc:bronze,a,1.792,.581,.341,.053,.039)
  box(steel,x,2.788,.442,w-.092,.092,.652,.016)
  box(dry?milk:pearl,x,2.742,.671,w-.239,.032,.131)
  for(const s of pair){
    const v=x+s*(w*.5-.154)
    box(gun,v,2.785,.132,.093,.297,.084)
    if(fine)t.beam(steel,at(v,2.639,.168),at(v,2.756,.543),.031,.041)
  }
  workLight(b,first,x,2.713,.772,w*.481)
}
