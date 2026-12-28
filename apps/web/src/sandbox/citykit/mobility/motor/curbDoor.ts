import type { V } from '../../../vessel/geometry'
import { type Car, sides, iron, seal, steel } from '../../../urban/fleet/schedule'
import { flank, insert } from '../heavy/form'
import { cheek, cool, obsidian, orange } from './die'
import { anodized, caution, grit, heat, plug, scuff, shoe, stud, tin } from './curbKit'

// These parts close on each half of the sliding door. Keep the contact
// strips separate on the two leaves. A scuffed keeper captures the
// leading edge. The sill rollers and warning light above are independent.
export function doorShoe(b:Car,s:number,q:number){
  const {mid,fine,t,theme}=b
  const ice=theme==='ice',dust=theme==='badlands'
  const f=flank(s),pt=(z:number,y:number,x:number):V=>[s*x,y,q*z]
  cheek(b,s,1.078,iron,[[q*.077,.35],[q*.638,.35],[q*.738,.417],
    [q*.772,.521],[q*.765,.584],[q*.077,.584]],.041,.006)
  if(!mid)return
  // Pressings are backed by the structural shoe. The rubber infill is
  // broken into segments so that only the damaged strip needs removal.
  if(ice){
    cheek(b,s,1.091,b.livery,[[q*.102,.37],[q*.631,.37],[q*.703,.427],
      [q*.741,.551],[q*.102,.551]],.029,.005)
    t.box(heat,pt(.393,.42,1.092),[.013,.056,.478])
    if(fine)for(let i=0;i<6;i++)t.box(iron,pt(.193+i*.082,.494,1.091),[.019,.032,.049])
  }else if(dust){
    for(let j=0;j<2;j++){
      const z=.244+.29*j
      insert(b,grit(b),pt(z,.472,1.098),f,.264,.149,.013,.031,.006)
      if(fine)for(let k=-1;k<=1;k++)
        t.box(seal,pt(z,.466+.032*k,1.098),[.011,.016,.19])
    }
  }else{
    cheek(b,s,1.094,anodized,[[q*.1,.426],[q*.143,.39],[q*.621,.39],
      [q*.691,.44],[q*.718,.538],[q*.1,.538]],.032,.006)
    for(const y of [.437,.491])t.box(shoe,pt(.399,y,1.094),[.019,.034,.433])
    if(fine)t.box(tin,pt(.381,.468,1.093),[.011,.009,.364])
  }
  t.beam(tin,pt(.112,.567,1.081),pt(.722,.567,1.081),.013,.021)
  t.box(anodized,pt(.366,.347,1.077),[.016,.029,.559])
  if(fine){
    for(const z of [.127,.611])stud(b,pt(z,.567,1.0915),f,.009)
    scuff(b,pt(.284,.342,1.085),f,.112,q*.004)
    scuff(b,pt(.469,.351,1.085),f,.078,-q*.006)
    if(!ice)scuff(b,pt(.498,.566,1.0915),f,.093,.002)
  }
}

// Separate ticket pad and request button. The reader shows a physical
// protective margin and the existing narrow status bar. A traveller can
// find the outer call button by its dished bezel and raised witness bars.
export function request(b:Car,s:number,q:number){
  const {t,fine}=b
  const f=flank(s),pt=(z:number,y:number,x:number):V=>[s*x,y,q*z]
  insert(b,iron,pt(.723,.739,1.086),f,.143,.222,.024,.057,.009)
  const center=pt(.723,.747,1.081)
  const n=fine?18:12
  t.turn(tin,center,[[0,.064],[.021,.064],[.025,.057],[.025,.048],[0,.046]],n,f)
  t.pipe(seal,pt(.723,.747,1.082),pt(.723,.747,1.096),.05,n)
  t.pipe(orange,pt(.723,.747,1.094),pt(.723,.747,1.105),.039,n,.037)
  insert(b,iron,pt(.155,.766,1.096),f,.157,.221,.025,.064,.011)
  insert(b,obsidian,pt(.155,.798,1.102),f,.112,.114,.014,.029)
  t.box(cool,pt(.155,.699,1.095),[.011,.014,.078])
  t.box(anodized,pt(.429,.762,1.079),[.035,.068,.304])
  t.box(b.livery,pt(.428,.764,1.096),[.009,.046,.254])
  if(!fine)return
  for(let j=-1;j<=1;j++){
    t.box(tin,pt(.723+.014*j,.746,1.105),[.006,.029,.005])
    t.box(steel,pt(.368+.046*j,.767,1.101),[.004,.015,.028])
  }
  t.box(iron,pt(.478,.758,1.101),[.004,.023,.069])
  t.box(caution,pt(.155,.826,1.102),[.004,.014,.063])
  for(const u of sides)t.box(tin,pt(.155+u*.048,.697,1.096),[.012,.012,.011])
}

export function access(b:Car,s:number,q:number){
  const {t,fine,theme}=b
  const at=(z:number,y:number,x:number):V=>[s*x,y,q*z]
  const f=flank(s)
  insert(b,iron,at(1.146,.646,1.076),f,.342,.322,.033,.078,.007)
  if(q===1&&s===1){
    // Dedicated roadside rescue power. A pilot-keyed socket is recessed
    // in this fixed panel, outside the moving door and below its rail.
    insert(b,b.accent,at(1.151,.638,1.081),f,.28,.254,.016,.028)
    plug(b,at(1.15,.637,1.079),f,.099,.029)
    if(fine){
      t.box(tin,at(1.153,.773,1.08),[.032,.019,.264])
      stud(b,at(1.032,.775,1.096),f,.009)
      stud(b,at(1.269,.775,1.096),f,.009)
    }
  }else{
    insert(b,seal,at(1.145,.646,1.082),f,.282,.275,.021,.026)
    const n=fine?5:3
    for(let j=0;j<n;j++){
      const y=.535+(j+.5)*.221/n
      const m=theme==='ice'?b.livery:theme==='badlands'?grit(b):steel
      t.beam(m,at(1.029,y,1.085),at(1.256,y,1.085),.021,.022)
    }
    if(fine){
      for(const z of [1.031,1.269])stud(b,at(z,.79,1.076),f,.008)
      t.box(theme==='ice'?heat:anodized,at(1.149,.509,1.077),[.021,.022,.217])
    }
  }
}
