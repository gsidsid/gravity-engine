import { metal } from '../../../port/metalwork'
import { stamp } from './pintleKit'
import { horn } from './pressworkBumper'
import { coldIntake, coldSignal, freightBeam, topIntake } from './curbFreight'
import { type V, type Coating } from '../../../vessel/geometry'
import { type Car, lamps, sides, seal, iron, steel, alloy } from '../../../urban/fleet/schedule'
import { brake, diode } from '../../../motorpool/shop'
import { type Section, end, insert, grit, amber, oil, pin, shell, tail, vent, hydraulic } from './form'
import { loadBrow } from './pressingReefer'
import { formed } from './drawbarForm'
import { foot } from './drawbarShield'
import { tugBeam } from './tugBeam'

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
  // The outer bucket rolls away into the fender before reaching
  // the lamp plane. Its step on the inboard side shields the optics.
  const station:V=[q*x,y,z]
  const u=q*s
  const flare=model===1?.058:model===2?.097:.083
  const bucket:Section[]=[
    [-.229,K+flare,-.127,.153,.048,.043,u*.032],
    [-.136,K+flare+.022,-.147,.169,.052,.054,u*.046],
    [-.091,K+.063,-.144,.155,.051,.048,u*.034],
    [-.043,K+.036,-.119,.129,.041,.036,u*.015],
    [-.032,K+.022,-.112,.119,.031,.032,u*.012],
  ]
  if(mid&&model!==5)formed(b,m,bucket,station,s,oil)
  else shell(b,m,bucket,station,axis,[oil,iron,m,m,m,iron,m,iron])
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
    for(const u of [-.111,.043]){
      if(mid) {
        t.pipe(hydraulic,at(u,.002,.013),at(u,.002,.002),.074,fine?20:10)
        t.pipe(oil,at(u,.002,.006),at(u,.002,.001),.063,fine?20:10)
      }
      light(u,.002,.093,.088,false,.025)
    }
    light(.167,.003,.051,.132,true,.011)
  } else if(model===2) {
    for(let j=-1;j<=1;j++)light(j*.149,-.019,.134,.073,false,.013)
    light(.015,.057,.398,.027,true,.009)
  } else {
    light(-.012,front?.032:-.029,.366,.046,false,.009)
    light(.191,0,.035,.137,true,.009)
    light(-.105,front?-.034:.035,.177,.047,false,.009)
  }
  if(fine) {
    for(const h of sides)pin(b,at(.009+h*(K+.004),.009,.021),axis,.009)
    // Drip ledge and two tiny sacrificial lamp guard ribs stop at
    // the gasket. The emissive faces retain their certified extents.
    t.beam(iron,at(-K+.029,.111,.021),at(K-.015,.111,.021),.019,.021,.004)
    for(const x of model===1?[-.035,.119]:model===2?[-.074,.074]:[.096,.157])
      t.beam(steel,at(x,-.082,.008),at(x,model===1?.081:.022,.008),.006,.009)
  }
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
  const body:Section[]=[
    [-.342,w-.056,l-.012,high-.078,.061,.053],
    [-.283,w+.017,l-.028,high-.015,.064,.043],
    [-.244,w+.059,l-.031,high,.074,.04],
    [-.217,w+.061,l-.029,high-.002,.074,.043],
    [-.191,w+.046,l-.022,high-.009,.072,.05],
    [-.149,w+.004,l+.011,high-.041,.065,.061],
    [-edge,w-.033,l+.038,high-.063,.053,.035],
  ]
  if(mid&&model!==5)formed(b,plate,body,centre,s,seal)
  else shell(b,plate,body,centre,a,parts)
  // Tapered skid plate, folded back around the corner under the lamp.
  const reefer=model===5&&front
  const rail=(m:Coating,sections:Section[])=>{
    if(reefer&&mid)loadBrow(b,m,sections)
    else if(mid&&model!==5)formed(b,m,sections,centre,s)
    else shell(b,m,sections,centre,a)
  }
  if(reefer)freightBeam(b)
  else if(mid&&model!==5)foot(b,s)
  else shell(b,tractor?steel:iron,[
    [-.184,w+.014,l-.058,beam-.116,.038,.031],
    [-.069,w+.016,l-.054,beam-.109,.043,.032],
    [-shoe,w-.053,l-.011,beam-.132,.027,.022],
  ],centre,a)
  // A folded top rail bridges sealed lamp pods, with the hose reel,
  // pintle or fresh-air radiator recessed between the load horns.
  if(short) {
    rail(iron,[
      [-.276,.776,.776,.98,.044,.047],[-.149,.724,.77,.988,.048,.037],
      [-.084,.658,.77,.962,.038,.029],[-.053,.52,.787,.934,.024,.028],
    ])
    if(front)vent(b,at(0,.855,.044),a,.585,.134,4,b.accent)
    else insert(b,b.accent,at(0,.852,.032),a,.621,.129,.028,.058,.007)
  } else if(tractor) {
    rail(hydraulic,[
      [-.283,.88,.772,1.098,.078,.068],[-.146,.799,.736,1.095,.044,.062],
      [-.094,.672,.778,1.049,.039,.046],[-.063,.593,.802,1.018,.032,.039],
    ])
    if(front)vent(b,at(-.297,.917,.051),a,.481,.126,3,grit)
    const centreX=front?.251:0
    insert(b,iron,at(centreX,.916,.04),a,.424,.181,.036,.09,.013)
    insert(b,oil,at(centreX,.911,.034),a,.365,.129,.024,.045)
    // Emergency latch. Vertical pin, replaceable lower jaw and witness
    // stripe remain visible between the two tether points.
    t.pipe(steel,at(centreX,.811,.027),at(centreX,1.021,.027),.022,mid?12:7)
    for(const y of [.842,.986])insert(b,grit,at(centreX,y,.013),a,.242,.044,.017,.052,.005)
  } else {
    rail(b.ink,[
      [-.318,.965,.819,1.141,.071,.058],[-.178,.951,.796,1.146,.071,.064],
      [-.081,.829,.785,1.077,.046,.051],[-.047,.623,.79,1.021,.039,.04],
    ])
    if(front)topIntake(b)
    else insert(b,iron,at(0,.899,.028),a,.982,.148,.036,.054,.009)
  }
  if(front)horn(b)
  // Keep the centre throat clear of the sealed light pods.
  const throat=short?.643:.763
  if(reefer)coldIntake(b)
  else if(front)vent(b,at(0,beam+.009,.062),a,throat,.233,5,tractor?steel:iron)
  else {
    insert(b,seal,at(0,beam+.004,.059),a,throat,.236,.035,.137,.012)
    if(tractor||model===5) {
      // The fleet die is applied in the renderer at y=.498 m. Its two
      // live digits must stay below the badge, lamps and pintle.
      insert(b,hydraulic,at(0,.701,.043),a,.587,.109,.013,.046,mid?.005:0)
      insert(b,oil,at(0,.498,.016),a,.54,.202,.018,.113,mid?.004:0)
      insert(b,metal.enamel(0xccc8ac),at(0,.498,.01),a,.462,.172,.011,.016)
      if(mid){
        const region=b.theme==='ice'?'FST':b.theme==='badlands'?'COP':'RNG'
        for(const q of sides){
          const x=q*.151
          insert(b,q>0?iron:grit,at(x,.498,.008),a,.11,.101,.006,.014)
          if(fine)stamp(b.rig,at(x,.498,.0055),a,q>0?region:'HV',.083,.033)
          if(fine)pin(b,at(q*.216,.501,.01),a,.007,steel)
          t.box(iron,at(q*.186,.695,.043),[.086,.044,.036])
        }
      }
    }else{
      insert(b,b.livery,at(0,beam-.003,.047),a,throat*.72,.142,.016,.038)
      if(mid)for(let j=-3;j<=3;j++)
        t.box(j===-2?tail:oil,at(j*.052,beam,.044),[.021+j*.001,.07,.012])
    }
  }
  if(tractor&&front)return tugBeam(b)
  for(const q of sides){
    lamp(b,s,q)
    // The towing ears and toe plates are accessible with a damaged nose.
    const x=(short?.433:tractor?.594:.775)*q
    const h=(beam-.132+l)*.5
    const u=(tractor||!front)?amber:b.accent
    if(reefer)coldSignal(b,q)
    else insert(b,u,at(x,h,shoe-.006),a,.224,.096,.019,.061,mid?.006:0)
    if(!mid)continue
    if(!reefer)insert(b,oil,at(x,h,shoe-.009),a,.126,.045,.014,.021)
    const edgeX=q*(w-.177)
    const y=high-.092
    rail(tractor?grit:short?b.ink:b.accent,[
      [-.291,.177,y-.109,high+.019,.031,.043,s*edgeX],
      [-.134,.168,y-.119,high+.013,.042,.033,s*edgeX],
      [-.073,.136,y-.102,high-.011,.036,.032,s*(edgeX-.022*q)],
      [-.044,.093,y-.073,high-.039,.027,.017,s*(edgeX-.077*q)],
    ])
    insert(b,iron,at(edgeX-.078*q,y,.039),a,.152,.071,.013,.06,.005)
    insert(b,!front?tail:steel,at(edgeX-.078*q,y,.031),a,.113,.039,.011,.024)
    if(short && front){
      // Nozzle feeds sit well behind the glass plane of the atomisers.
      const r=.416*q
      t.pipe(hydraulic,at(r,.863,.087),at(r,.863,.038),.052,14)
      t.pipe(amber,at(r,.863,.052),at(r,.863,.021),.036,12)
      t.pipe(oil,at(r,.863,.034),at(r,.863,.017),.016,8)
    }
    if(tractor) {
      const x=q*(front?.555:.444)
      t.pipe(iron,at(x,.909,.131),at(x,.909,.037),.069,fine?18:10)
      t.pipe(steel,at(x,.909,.043),at(x,.909,.023),.052,12)
      t.pipe(oil,at(x,.909,.031),at(x,.909,.014),.036,10)
    }
    if(!fine||reefer)continue
    for(const v of sides)pin(b,at(x+v*.086,h,shoe-.006),a,.012)
    const tip=q*(w-.084)
    // Replaceable polymer toe, abraded into the steel below the
    // shield, curves around the corners at wheel level.
    t.beam(oil,at(tip,l+.023,shoe+.034),at(tip-.161*q,l+.007,shoe+.017),.029,.042,.004)
    for(let j=0;j<2;j++){
      const d=.027-j*.001
      t.beam(steel,at(tip-.033*q,l+.02-j*.007,shoe+d-.014),
        at(tip-.096*q,l+.016-j*.009,shoe+d-.024),.005,.009)
    }
  }
}
