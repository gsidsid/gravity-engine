import { formedTube, metal } from '../../../port/metalwork'
import { type Rig, bronze, ebony, edge, flax, jade, nickel, pair, seal, steel, up } from './kit'
import { aluminium, amber, cream, marine, oxideRed, resin } from './watchTask'

const copper=metal.enamel(0xb27954),pot=metal.ceramic(0xddcfaf)
const linen=metal.cord(0xd9d2bb),green=metal.cord(0x526d60),wine=metal.cord(0x8a4641)

// The hot water return doubles as a drying rail. The Frost jacket opens
// down the service side. Range and Copper leave the copper skin exposed.
export function coil(b:Rig,x:number){
  const {rod,t,box,ice,dry,at,fine}=b
  const finish=ice?aluminium:dry?copper:jade
  const z=.458,h=ice?1.625:dry?1.281:1.527,n=fine?22:12
  t.turn(finish,at(x,0,z),[[.323,0],[.323,.17],[.381,.171],[.447,.236],
    [h-.141,.238],[h-.074,.213],[h-.019,.112],[h,.072],[h,0]],n,up)
  rod(ebony,[x,.325,z],[x,.385,z],.203,13)
  for(const y of [.524,h-.188]){
    rod(ice?steel:bronze,[x,y-.036,z],[x,y+.029,z],.246,n)
    box(resin,x-.131,y,z+.207,.056,.074,.045)
    b.bolt(x-.128,y,z+.2295,.011)
  }
  const field=ice?marine:dry?jade:cream
  // Calibrated sight tube between two tee couplings.
  const u=x+.079,y=(.565+h-.234)*.5
  box(field,u,y,.684,.111,h-.797,.041)
  rod(cream,[u,.597,.728],[u,h-.292,.728],.021,10)
  rod(dry?oxideRed:marine,[u,.58,.735],[u,y+.056,.735],.023,10)
  for(const k of [.605,h-.267]){
    rod(nickel,[u,k,.675],[u,k,.763],.041,9)
    rod(steel,[u,k,.757],[u,k,.774],.027,7)
  }
  if(fine)for(let j=0;j<7;j++)box(resin,u+.036,.649+j*(h-.99)/7,
    .705,j%2?.021:.032,.009,.009)
  rod(steel,[x,h-.064,z],[x,h+.092,z],.054,10)
  rod(field,[x,h+.066,z],[x,h+.117,z],.096,14)
  formedTube(t,ice?nickel:bronze,[at(x,h+.084,z),at(x+.34,h+.084,z),
    at(x+.34,.477,z),at(x+.34,.477,.11)],.032,.082,fine?10:6)
  rod(steel,[x+.34,h-.387,z],[x+.34,h-.151,z],.056,10)
  rod(oxideRed,[x+.34,h-.242,z],[x+.34,h-.242,z+.122],.044,9)
  box(ebony,x+.34,h-.236,z+.126,.117,.033,.031)
  if(ice){
    rod(nickel,[x-.232,h-.398,z],[x-.362,h-.398,z],.057,12)
    rod(marine,[x-.334,h-.398,z],[x-.334,.314,z],.046,12)
    box(resin,x-.336,.571,z+.036,.083,.147,.077)
    box(amber,x-.336,.602,z+.076,.037,.014,.011)
  }
}

// Two bath sheets drape over different bars. Their front and back
// lengths do not match; the hem falls clear of the support beneath it.
export function folds(b:Rig,x:number,span:number){
  const {t,at,box,rod,dry,fine}=b
  for(const s of pair){
    const a=x+s*span*.459,y=s>0?2.3:1.756
    const low=y-(s>0?.752:.883),half=span*(s>0?.373:.341)
    const cloth=s>0?linen:dry?wine:green
    const c=at(a,0,0)
    t.loft(cloth,[[low,.024,half,.009,.437],[low+.177,.02,half-.012,.008,.42],
      [y-.079,.019,half-.016,.008,.389],[y+.023,.02,half-.022,.008,.38],
      [y+.063,.028,half-.033,.008,.35]],c,up)
    t.loft(cloth,[[y-.523,.017,half-.044,.007,.268],
      [y+.033,.021,half-.032,.008,.283],[y+.066,.029,half-.036,.009,.313]],c,up)
    for(const h of [.054,.102])box(flax,a,low+h,.45,2*half-.041,.019,.026)
    if(!fine)continue
    for(const d of pair){
      const bottom=at(a+d*(half-.043),low+.126,.441)
      const top=at(a+d*(half-.069),y-.044,.401)
      t.beam(s<0?green:pot,bottom,top,.017,.022)
    }
    box(seal,a-.195*span,low+.171,.442,.067,.059,.016)
    rod(edge,[a-.197*span,low+.171,.448],[a-.197*span,low+.171,.46],.013,7)
  }
}
