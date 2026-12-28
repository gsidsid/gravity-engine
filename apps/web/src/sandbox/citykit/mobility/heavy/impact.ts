import { type V, type Coating } from '../../../vessel/geometry'
import { type Car, lamps, sides, seal, iron, steel, alloy } from '../../../urban/fleet/schedule'
import { brake, diode } from '../../../motorpool/shop'
import { end, insert, grit, amber, oil, pin, shell, tail, vent } from './form'

// These lamps use the surveyed stop, turn and spill points on both
// bumpers. The reflectors and contact faces stay proud of the seals.
function lamp(b:Car,s:number,q:number) {
  const {mid,model,fine,t,rig}=b
  const [x,y,fore,aft]=lamps[model]
  const z=s>0?fore:aft
  const axis=end(s),front=s>0
  const K=model===1?.222:model===2?.247:.236
  const at=(u:number,v:number,d:number):V=>[q*(x+u),y+v,z-s*d]
  const m=front?b.accent:iron
  insert(b,m,at(.012,.006,.032),axis,2*K+.066,.242,.043,.131,mid?.012:0)
  insert(b,steel,at(.009,.004,.021),axis,2*K+.028,.216,.029,.047,mid?.005:0)
  insert(b,seal,at(.007,.002,.009),axis,2*K,.191,.025,.025)
  // Mill the projected corner steps into the actual illuminated lens.
  function light(u:number,v:number,w:number,h:number,turn=false,k=.007){
    const a=w*.5,c=h*.5
    const shape=[[-a+k,c],[a-k,c],[a,c-k],[a,-c+k],[a-k,-c],[-a+k,-c],[-a,-c+k],[-a,c-k]]
    const face=shape.map(([x,y])=>at(x+u,y+v,0))
    const inside=shape.map(([x,y])=>at(x+u,y+v,.015))
    const center=at(u,v,0)
    rig.skin(turn?0xffb046:front?0xe2f3ff:0xff3420,face,axis[0],turn?9:front?diode:brake)
    for(let i=0;i<8;i++){
      const j=(i+1)%8,p=face[i],r=face[j]
      t.face([p,r,inside[j],inside[i]],alloy,[(p[0]+r[0])*.5-center[0],(p[1]+r[1])*.5-center[1],0])
    }
  }
  if(model===1){
    for(const u of [-.111,.043])light(u,.002,.121,.119,false,.031)
    light(.167,.003,.063,.132,true,.011)
  } else if(model===2) {
    for(let j=-1;j<=1;j++)light(j*.149,-.019,.134,.073,false,.013)
    light(.015,.057,.398,.027,true,.009)
  } else {
    light(-.012,front?.032:-.029,.366,.046,false,.009)
    light(.191,0,.035,.137,true,.009)
    light(-.105,front?-.034:.035,.177,.047,false,.009)
  }
  if(fine)for(const h of sides)
    pin(b,at(.009+h*(K+.004),.009,.021),axis,.009)
}

// The cross car beam lies behind a clipped eight-sided casting. Separate
// deformation shoes, air throat, number rail and the two light cassettes
// occupy different depths and can be read even on a distant truck.
export function impact(b:Car,s:number) {
  const {t,model,mid,fine,nose,sill,belt,beam}=b
  const short=model===1,tractor=model===2,front=s>0
  const w=short?.936:1.033
  const l=sill+(short?.081:.083),a=end(s),centre:V=[0,0,s*nose]
  const at=(u:number,y:number,d:number):V=>[u,y,s*(nose-d)]
  const shoe=short?.024:tractor?.012:.018
  const high=tractor?belt-.017:belt-.009
  const edge=short?.124:tractor?.112:.118
  const plate=tractor?grit:front?b.ink:iron
  const parts:Coating[]=[seal,steel,plate,plate,plate,plate,plate,steel]
  shell(b,plate,[
    [-.342,w-.039,l-.019,high-.056,.061,.053],
    [-.244,w+.059,l-.031,high,.074,.04],
    [-.163,w+.061,l-.031,high,.058,.048],
    [-edge,w+.061-(.163-edge),l+.132-edge,high-.163+edge,.039,.029],
  ],centre,a,parts)
  // Tapered skid plate, folded back around the corner under the lamp.
  shell(b,tractor?steel:iron,[
    [-.184,w+.014,l-.058,beam-.116,.038,.031],
    [-.069,w+.016,l-.054,beam-.109,.043,.032],
    [-shoe,w-.053,l-.011,beam-.132,.027,.022],
  ],centre,a)
  const cap=tractor?.238:short?.134:.184
  insert(b,front?b.ink:b.accent,at(0,high-cap*.5-.031,.056),a,2*w-.143,cap,.044,.132,mid?.013:0)
  // Keep the centre throat clear of the sealed light pods.
  const throat=short?.643:.763
  if(front)vent(b,at(0,beam+.009,.062),a,throat,.233,5,tractor?steel:iron)
  else {
    insert(b,seal,at(0,beam+.004,.059),a,throat,.236,.035,.137,.012)
    insert(b,b.livery,at(0,beam-.003,.047),a,throat*.72,.142,.016,.038)
    if(mid)for(let j=-3;j<=3;j++)
      t.box(j===-2?tail:oil,at(j*.052,beam,.044),[.021+j*.001,.07,.012])
  }
  for(const q of sides){
    lamp(b,s,q)
    // The towing ears and toe plates are accessible with a damaged nose.
    const x=(short?.433:tractor?.594:.775)*q
    const h=(beam-.132+l)*.5
    const u=(tractor||!front)?amber:b.accent
    insert(b,u,at(x,h,shoe-.006),a,.224,.096,.019,.061,mid?.006:0)
    if(!mid)continue
    insert(b,oil,at(x,h,shoe-.009),a,.126,.045,.014,.021)
    const edgeX=q*(w-.153)
    const y=high-.076
    insert(b,iron,at(edgeX,y,.048),a,.156,.07,.013,.041)
    insert(b,!front?tail:steel,at(edgeX,y,.039),a,.122,.043,.01,.027)
    if(fine) {
      for(const v of sides)pin(b,at(x+v*.086,h,shoe-.006),a,.012)
      for(let j=0;j<4;j++){
        const u=q*(.197+j*.086)
        t.box(j?seal:steel,at(u,high-.073,.054),[.051,.044,.011],.002)
      }
    }
  }
}
