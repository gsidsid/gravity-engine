import { type Car, sides, iron, seal, steel } from '../../../urban/fleet/schedule'
import type { V } from '../../../vessel/geometry'
import { shell, insert, front, vent, hydraulic, oil } from './form'
import { anodized, bead, caution, grit, heat, peak, scuff, shoe, stud, tin } from '../motor/curbKit'

// Refrigerated freight. The sacrificial outside corners are separate
// from the bolted under-run beam. Both pockets lead back to the chassis
// rails at x ±.279. All exposed hardware stops behind the lens datum.
export function freightBeam(b:Car){
  const {t,nose,mid,fine,theme}=b
  const frost=theme==='ice',dust=theme==='badlands'
  const a=(x:number,y:number,d:number):V=>[x,y,nose-d]
  const base=a(0,0,0),bearing=grit(b)
  shell(b,iron,[
    [-.314,.87,.33,.546,.031,.048],[-.195,.965,.303,.55,.042,.033],
    [-.133,.956,.321,.526,.043,.026],[-.094,.884,.356,.508,.032,.021],
  ],base)
  // Lower beam follows the breakover height of the earlier keel.
  if(frost){
    shell(b,b.livery,[
      [-.21,.922,.31,.442,.034,.021],[-.107,.995,.282,.426,.022,.019],
      [-.027,.817,.321,.396,.014,.017],
    ],base)
    if(mid){
      t.beam(bearing,a(-.831,.337,.031),a(.831,.337,.031),.037,.046)
      t.box(anodized,a(0,.451,.068),[1.037,.055,.083])
      for(const s of sides)t.box(heat,a(s*.356,.443,.036),[.277,.043,.039])
    }
  }else if(dust){
    // A split sump shield leaves room for the transverse roller.
    for(const s of sides){
      shell(b,bearing,[
        [-.242,.315,.322,.458,.037,.031,s*.354],
        [-.122,.334,.29,.412,.019,.026,s*.397],
        [-.061,.213,.337,.396,.013,.008,s*.481],
      ],base)
    }
    if(mid){
      t.pipe(steel,a(-.293,.418,.058),a(.293,.418,.058),.038,fine?16:10)
      t.pipe(shoe,a(-.171,.418,.058),a(.171,.418,.058),.052,fine?20:10)
    }
  }else{
    shell(b,anodized,[
      [-.199,.846,.297,.406,.024,.021],[-.141,.883,.282,.387,.022,.016],
      [-.066,.788,.317,.372,.014,.012],
    ],base)
    if(mid){
      insert(b,seal,a(0,.434,.064),front,.506,.116,.018,.083)
      bead(b,a(0,.434,.064),.508,.114,.037,.039,anodized)
      t.pipe(tin,a(-.207,.433,.065),a(.207,.433,.065),.023,fine?14:8)
    }
  }
  for(const s of sides){
    const p=(x:number,y:number,d:number)=>a(x*s,y,d)
    // The outboard curve turns the corner and runs up onto the bucket.
    shell(b,shoe,[
      [-.242,.197,.312,.554,.04,.041,s*.871],
      [-.159,.224,.291,.563,.04,.039,s*.866],
      [-.086,.216,.296,.551,.043,.029,s*.834],
      [-.032,.179,.332,.523,.023,.012,s*.786],
    ],base)
    if(!mid)continue
    const cheek=frost?anodized:dust?b.livery:b.accent
    insert(b,cheek,p(.788,.433,.026),front,.308,.132,.021,.069,.009)
    insert(b,seal,p(.788,.441,.014),front,.206,.061,.014,.027)
    t.box(dust?heat:tin,p(.786,.447,.013),[.151,.019,.013])
    // Independent cast draw ears, each with a replaceable cross pin.
    const x=frost?.545:dust?.287:.433
    const h=frost?.481:.444
    insert(b,dust?heat:anodized,p(x,h,.057),front,.13,.123,.021,.126,.011)
    t.pipe(iron,p(x,h,.076),p(x,h,.034),.048,fine?16:10)
    t.pipe(tin,p(x,h,.039),p(x,h,.019),.027,fine?12:8)
    if(fine){
      stud(b,p(x,h,.019),front,.017)
      for(const q of sides)stud(b,p(.789+q*.126,.44,.026),front,.01)
      scuff(b,p(.819,.399,.026),front,.134,s*.005)
      scuff(b,p(.742,.359,.032),front,.117,-s*.006,bearing)
      t.beam(bearing,p(.957,.337,.061),p(1.047,.339,.114),.023,.029)
      if(!frost)t.box(steel,p(.529,.329,dust?.085:.083),[.157,.021,.036])
    }
  }
}

// The auxiliary condenser needs a wider free passage than the cab's
// narrow heat exchanger. Snow shields pivot over vertical guide rails.
// Hot-climate coolers have a central intake and wide spaced dust traps.
export function coldIntake(b:Car){
  const {t,mid,fine,theme,nose}=b
  const frost=theme==='ice',dust=theme==='badlands'
  const p=(x:number,y:number,d:number):V=>[x,y,nose-d]
  const h=frost?.171:.197
  insert(b,anodized,p(0,.694,.081),front,.838,h+.039,.036,.076,mid?.009:0)
  insert(b,oil,p(0,.694,.069),front,.782,h,.024,.037)
  if(!mid){
    t.box(iron,p(0,.693,.064),[.754,.029,.018])
    return
  }
  if(!dust)bead(b,p(0,.694,.069),.788,h+.006,.034,.039,frost?b.ink:anodized)
  const bays=dust?8:frost?2:4
  for(let j=0;j<bays;j++){
    if(dust){
      const x=(j-3.5)*.093
      t.beam(steel,p(x,.614,.049),p(x,.773,.053),.069,.027)
      if(fine)t.box(hydraulic,p(x-.004,.695,.022),[.013,.155,.019])
    }else{
      const y=.69+(j+.5-bays*.5)*.143/bays
      const m=frost?b.livery:steel
      t.beam(m,p(-.352,y,.061),p(.352,y,.063),frost?.033:.012,.052)
      if(fine)t.box(hydraulic,p(0,y-.006,.052),[.679,.017,.049])
    }
  }
  if(frost){
    for(const s of sides)t.box(heat,p(s*.21,.697,.036),[.034,.178,.036])
  }else if(dust){
    t.box(b.accent,p(0,.796,.061),[.903,.032,.056])
    t.box(caution,p(.327,.801,.029),[.113,.014,.013])
  }else{
    t.box(iron,p(0,.697,.045),[.157,.157,.056])
    insert(b,tin,p(0,.698,.016),front,.081,.106,.016,.033,.007)
    if(fine)t.box(b.accent,p(0,.711,.013),[.059,.056,.01])
  }
}

export function coldSignal(b:Car,s:number){
  if(!b.mid)return
  const {nose,t}=b
  const p=(x:number,y:number,d:number):V=>[s*x,y,nose-d]
  peak(b,s,.789,.476,.998)
  // The curved secondary optic nests below the main illuminated strip.
  // It has no extra emission. It catches the sky and the lamp return.
  const x=.764,y=.641
  t.turn(tin,p(x,y,.016),[[0,.037],[.006,.036],[.006,.029],[0,.028]],b.fine?16:10,front)
  t.pipe(oil,p(x,y,.017),p(x,y,.011),.032,b.fine?16:10)
  if(b.fine)t.pipe(hydraulic,p(x,y,.012),p(x,y,.007),.02,12,.017)
  // The outer end bears on the impact shoe, not on the signal lens.
  t.beam(iron,p(.944,.578,.056),p(.499,.578,.051),.034,.064)
  if(b.fine)t.beam(tin,p(.931,.575,.022),p(.527,.575,.02),.011,.016)
}

export function topIntake(b:Car){
  const p:V=[0,.911,b.nose-.034]
  const frost=b.theme==='ice'
  if(!b.mid||frost)vent(b,p,front,.873,.163,4,b.accent)
  else if(b.theme==='badlands'){
    for(const s of sides)vent(b,[s*.222,.917,b.nose-.038],front,.386,.143,3,b.accent)
  }else{
    insert(b,b.accent,p,front,.839,.147,.028,.055,.008)
    insert(b,iron,[0,.911,b.nose-.025],front,.753,.096,.012,.027)
    b.t.box(tin,[0,.918,b.nose-.022],[.663,.028,.013])
  }
}
