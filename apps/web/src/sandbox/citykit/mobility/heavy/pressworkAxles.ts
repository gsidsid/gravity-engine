import { type Car, sides, iron, seal, steel } from '../../../urban/fleet/schedule'
import { type V, X,Y,Z } from '../../../vessel/geometry'
import { hydraulic, grit, amber, flank, insert, oil, pin, shell } from './form'
import { sheet } from '../motor/die'

// Width of the separate rolled arch skin. The lock and spring plates
// retain the surveyed shoulder width. Kick-out grows only after the
// tangency to the vertical section of the wing.
export const flare = (b:Car,z:number,h:number)=>
  h*h*(b.model===1?.061:b.model===2?(z<0?.047:.096):z<0?.082:.117)

export function splash(b:Car,s:number,z:number,wing:number,arch:number,spring:number){
  const {t,r,model,mid,fine,theme}=b
  const clean=model===1, tug=model===2
  const rear=z===b.axles[0]
  const width=clean?.367:tug?.487:.511
  const x=s*(wing-.484*width)
  if(rear||z>0&&!clean){
    const toe=z-arch-.034
    // Flexible deflector tucked behind the heel with a pair of spring
    // retaining blades. Leave the inter-axle space open on the bogie.
    t.loft(seal,[
      [b.sill+.014,width*.381,.014,.009,x,toe-.047],
      [spring+.038,width*.479,.018,.012,x,toe-.011],
      [spring+.162,width*.495,.022,.013,x,toe],
    ],[0,0,0],[Y,X,Z])
    if(mid){
      t.box(hydraulic,[x,spring+.117,toe-.022],[width*.913,.053,.027],.006)
      if(fine)for(const q of sides){
        t.pipe(steel,[x+q*width*.342,spring+.117,toe-.027],[x+q*width*.342,spring+.117,toe-.049],.014,6)
      }
    }
  }
  if(!mid)return
  // The return is bolted into the face of the crown. The weather lip is
  // split around the actuator covers, rather than a duplicate rolled arc.
  const n=fine?18:10
  const shade=theme==='ice'?b.livery:tug?hydraulic:grit
  let prior:V[]=[]
  for(let i=0;i<=n;i++){
    const a=.362+(Math.PI-.751)*i/n
    const u=-Math.cos(a),v=Math.sin(a)
    const ramp=Math.min(1,2*i/n*4,2*(n-i)/n*4)
    const x=wing+flare(b,z,v)
    const p=(d:number,h:number):V=>[s*(x+d),r+(arch+h)*v,z+(arch+h)*u]
    const row=[p(-.048,.036),p(.014+ramp*.012,.049),
      p(.019+ramp*.017,.056+ramp*.018),p(-.023,.059+ramp*.021),p(-.056,.033)]
    if(i===0||i===n)t.face(row,iron,[0,i? -u:u,i?v:-v])
    if(i){
      const coats=[oil,shade,tug?steel:b.ink,seal],dir:V=[0,v,u]
      for(let k=0;k<4;k++)sheet(b,coats[k],prior[k],row[k],row[k+1],prior[k+1],
        k===1?[s,0,0]:k===3?[-s,0,0]:k===0?[0,-v,-u]:dir)
    }
    prior=row
  }
  for(const j of [1,2]){
    const a=.16+j*.935,u=-Math.cos(a),v=Math.sin(a)
    const h=arch+.053,x=wing+flare(b,z,v)
    const pos=(d:number):V=>[s*(x+d),r+v*h,z+u*h]
    t.pipe(iron,pos(-.017),pos(.046),.029,8)
    if(fine)pin(b,pos(.046),flank(s),.016)
  }
}

// The three-axle pair is bridged by one open return plate. The spline
// of the mudguard still controls the whole steering and bounce aperture.
export function equalizer(b:Car,s:number,wing:number){
  const {t,model,mid,fine}=b
  if(model===1)return
  const x=s*(wing-.023),z=-1.62
  shell(b,model===2?grit:b.ink,[
    [-2.115,.098,.991,1.104,.032,.046,x],
    [-1.948,.127,.967,1.138,.043,.052,x],
    [-1.734,.127,.789,1.122,.067,.044,x],
    [-1.506,.127,.789,1.122,.067,.044,x],
    [-1.292,.127,.967,1.138,.043,.052,x],
    [-1.125,.098,.991,1.104,.032,.046,x],
  ])
  if(!mid)return
  // The trunnion occupies the protected gap between the two contact
  // circles. Inspection caps are accessible from outside the running line.
  t.box(iron,[s*.888,.766,z],[.314,.407,.097],.019)
  t.pipe(steel,[s*.977,.758,z],[s*1.112,.758,z],.102,12)
  t.pipe(oil,[s*1.089,.758,z],[s*1.143,.758,z],.079,12)
  insert(b,hydraulic,[s*1.138,1.032,z],flank(s),.477,.106,.027,.046,.006)
  insert(b,amber,[s*1.148,1.032,z],flank(s),.288,.039,.012,.037)
  if(fine){
    pin(b,[s*1.143,.758,z],flank(s),.044)
    t.beam(steel,[s*1.013,.924,z-.162],[s*1.077,.801,z-.011],.043,.066,.009)
  }
}
