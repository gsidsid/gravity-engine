import type { V } from '../../../vessel/geometry'
import { type Car, sides, iron, steel, seal } from '../../../urban/fleet/schedule'
import { shell, insert, front, hydraulic } from '../heavy/form'
import { anodized, bead, heat, grit, peak, plug, scuff, shoe, stud, tin } from './curbKit'

// Lower end of a short public feeder. Keep the docking hardware under
// the camera bar and let each outer shoe travel into its own rubber wing.
// The receiver itself can be exchanged from the street side.
export function docking(b:Car){
  const {t,mid,fine,nose,theme}=b
  const ice=theme==='ice',dust=theme==='badlands'
  const p=(x:number,y:number,d:number):V=>[x,y,nose-d]
  const base=p(0,0,0)
  shell(b,anodized,[
    [-.381,.721,.339,.577,.057,.029],
    [-.211,.776,.298,.587,.072,.061],
    [-.133,.681,.287,.548,.046,.054],
    [-.087,.589,.319,.542,.043,.037],
  ],base)
  if(ice){
    // Weather cap with a raised hinge pin above and a heated metal
    // apron underneath the closed socket. The ears are replaceable.
    shell(b,b.livery,[
      [-.195,.548,.308,.443,.017,.043],
      [-.114,.621,.288,.429,.013,.029],
      [-.046,.489,.326,.386,.009,.021],
    ],base)
    if(!mid)return
    insert(b,iron,p(0,.447,.061),front,.587,.196,.054,.103,.012)
    insert(b,b.accent,p(0,.446,.036),front,.487,.163,.033,.054,.009)
    t.pipe(steel,p(-.244,.522,.034),p(.245,.522,.034),.019,fine?14:8)
    t.box(heat,p(0,.413,.032),[.317,.033,.032])
    if(fine){
      for(const s of sides){
        const x=s*.152
        t.box(iron,p(x,.517,.029),[.064,.062,.039])
        stud(b,p(x,.522,.0095),front,.011)
      }
      scuff(b,p(.186,.469,.036),front,.075,.009)
    }
  }else if(dust){
    // Lower the skirts over the two shoes but keep a void below the
    // centre receiver. An expanded metal screen catches grit behind it.
    for(const s of sides)shell(b,b.accent,[
      [-.174,.224,.339,.556,.058,.033,s*.354],
      [-.067,.229,.301,.513,.041,.031,s*.348],
      [-.047,.184,.314,.493,.029,.042,s*.329],
    ],base)
    if(!mid)return
    insert(b,seal,p(0,.445,.058),front,.383,.204,.043,.094)
    bead(b,p(0,.445,.058),.388,.212,.052,.036,steel)
    for(let i=-2;i<=2;i++)
      t.beam(hydraulic,p(i*.061,.363,.056),p(i*.061,.523,.056),.029,.022)
    if(fine)for(const s of sides){
      insert(b,iron,p(.387*s,.397,.041),front,.151,.107,.021,.047,.007)
      insert(b,tin,p(.387*s,.397,.028),front,.124,.058,.012,.028)
      t.box(b.accent,p(s*.387,.396,.026),[.073,.018,.012])
    }
  }else{
    // Range has an accessible low-voltage inlet on a shock-isolated
    // cradle. The pilot pins sit behind the insulated bayonet lip.
    insert(b,shoe,p(0,.428,.071),front,.967,.236,.066,.11,mid?.013:0)
    if(!mid)return
    plug(b,p(0,.428,.073),front,.116,.056)
    for(const s of sides){
      const x=s*.318
      insert(b,b.accent,p(x,.417,.049),front,.271,.147,.036,.062,.009)
      t.box(tin,p(x,.448,.046),[.164,.022,.023])
      if(!fine)continue
      insert(b,seal,p(x,.393,.037),front,.102,.036,.009,.033)
      for(const u of sides)stud(b,p(x+u*.109,.4,.049),front,.009)
    }
  }
}

export function shuttleSkid(b:Car,s:number){
  const {t,mid,fine,theme,nose}=b
  const ice=theme==='ice',dust=theme==='badlands'
  const p=(x:number,y:number,d:number):V=>[s*x,y,nose-d]
  const m=ice?b.livery:dust?grit(b):iron
  shell(b,m,[
    [-.158,.197,.323,.498,.029,.021,.755*s],
    [-.073,.215,.317,.486,.054,.019,.754*s],
    [-.034,.178,.366,.484,.041,.021,.717*s],
  ],[0,0,nose])
  if(!mid)return
  // Crown over the turning cassette and a vertical return. The strip
  // and twin projectors retain their own independent optical coatings.
  peak(b,s,.742,.44,.965)
  t.beam(iron,p(.961,.467,.107),p(.958,.754,.053),.042,.051)
  t.beam(steel,p(.979,.49,.09),p(.977,.699,.049),.018,.019)
  insert(b,seal,p(.732,.427,.027),front,.271,.082,.019,.034)
  t.box(ice?heat:steel,p(.735,.432,.023),[.143,.024,.017])
  if(!fine)return
  for(const x of [.623,.838])stud(b,p(x,.427,.027),front,.01)
  // The cut edge at the foot carries most of the abrasion. The short
  // guide rib is bolted to the shoe rather than the acrylic lamp cover.
  t.beam(anodized,p(.538,.465,.047),p(.652,.569,.049),.035,.041)
  t.beam(tin,p(.646,.531,.035),p(.896,.531,.045),.012,.022)
  t.box(shoe,p(.714,.515,.051),[.082,.068,.041])
  scuff(b,p(.744,.379,.034),front,.12,.006,dust?tin:grit(b))
  scuff(b,p(.787,.378,.034),front,.064,-.004)
}
