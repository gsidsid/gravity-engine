import { roll } from '../abrasion/places'
import { mill as rework } from '../abrasion/pressing'
import { type Shop, boot, edge, mill, zinc } from './steel'
import { toe, railJoints, reflector } from './throat'

import { bearer, lap } from './carrierway'
import { gravel, rainShield, postBack, returns, striker } from './postBack'
export { median } from './carrierway'

// Front return of the impact rail. Badlands uses two independently
// replaceable open hats. The slotted wet-road member and the polar
// deflector are continuous W-section galvanised steel.
function rails(a:Shop){
  const {dry,press:line,event}=a
  const damaged=event&&event.damage!=='none'?event:undefined
  // Select a bay without a reflector. The clamp never crosses a post or
  // the 9 m bend row. A truck can hit the upper or lower rail separately.
  const bay=damaged?[2,6,-2,-6,14,-14][Math.floor(roll(damaged.seed,60)*(a.curve?4:6))]:0
  const press:typeof line=([z,y],edges)=>{
    if(!damaged||dry&&((y>.7)!==(roll(damaged.seed,61)>.43)))line([z,y],edges)
    else rework(a.t,damaged,a.fine,18,{x:bay,pitch:4,depth:dry?.174:.098,drop:dry?.047:.036},
      z,y,edges,a.curve?.rows)
  }
  if(dry){
    for(const y of [.435,.767]){
      press([12.547,y],[[12.46,y+.087,zinc],[12.46,y+.138,mill],
        [12.547,y+.225,zinc],[12.586,y+.225,edge],
        [12.586,y,boot],[12.547,y,boot]])
    }
  } else {
    press([12.563,.433],[
      [12.46,.536,zinc],[12.46,.585,edge],[12.524,.649,zinc],
      [12.524,.665,mill],[12.46,.729,zinc],[12.46,.778,edge],
      [12.565,.883,zinc],[12.611,.883,mill],
      [12.611,.433,mill],[12.563,.433,boot],
    ])
  }
}

function stanchion(a:Shop,x:number,heel:number) {
  const {t,mid,fine,p,side,bolt}=a
  const y=(heel+1.229)*.5
  if(!mid){
    t.box(p.frame,side(x,y,12.792),[.263,1.32-heel,.517])
    return
  }
  t.box(p.frame,side(x,y,12.807),[.119,1.318-heel,.323])
  t.box(zinc,side(x,.769,12.683),[.199,.873,.097])
  t.box(mill,side(x,.696,12.644),[.241,.495,.202])
  postBack(a,x,heel)
  if(!fine)return
  striker(a,x)
  bolt(x,.578,12.42,.028)
  bolt(x,.75,12.42,.028)
  t.box(p.trim,side(x,1.113,12.672),[.167,.123,.073])
}

function screen(a:Shop) {
  const {press,mid,fine,p,t,ice,dry,side,die,bolt}=a
  if(dry){
    // The two open hats shed dust. A perforated shadow plate backs
    // only the four end bays, leaving a clear drainage slot below.
    gravel(a)
  } else if(ice) {
    // Wind-scoop on the seaward side. Two staggered folds and a
    // separate wind vane leave an open pressure-relief slot at eye level.
    press([12.902,.357],[[12.902,.853,p.frame],[12.995,.946,p.flank],
      [13.032,.946,zinc],[13.032,.357,p.rib],[12.902,.357,p.dark]])
    press([12.749,1.012],[[12.827,1.09,p.flank],[12.827,1.198,p.shell],
      [12.91,1.198,edge],[12.91,1.012,p.rib],[12.749,1.012,p.dark]])
    if(!mid)return
    for(const x of [-12,0,12]){
      die(p.frame,x,.627,13.061,2.661,.351,.099,.079,true)
      t.box(p.trim,side(x,.62,13.065),[2.703,.041,.038])
      if(fine)for(const d of [-1,1])bolt(x+1.19*d,.71,13.061,.038,true)
    }
  } else {
    // The Alpine noise screen sits well behind the crash rail. Open
    // letterbox vents in alternating bays release wind and rain.
    rainShield(a)
  }
}

// The toe begins at the same 12.38 m offset as the road surface.
// The 1.34 m handrail meets the original lift and ramp end ferrules.
export function shoulder(a:Shop){
  const {p,mid,ice,dry,press}=a
  const heel=dry?.299:ice?.401:.368
  const steel=ice?p.frame:dry?mill:zinc
  if(mid)toe(a,heel)
  else press([12.38,0],[[12.38,.119,p.frame],[12.421,.16,p.rib],
    [12.421,heel-.062,p.rib],[12.483,heel,p.flank],[13.04,heel,p.frame]])
  press([12.65,1.34],[[13.04,1.34,steel],[13.04,1.214,ice?p.rib:steel],
    [12.99,1.164,mill],[12.648,1.164,mill],[12.614,1.198,steel],
    [12.614,1.304,steel],[12.65,1.34,edge]])
  rails(a)
  screen(a)
  const step=!mid?16:4
  for(let x=-16;x<=16;x+=step)stanchion(a,x,heel)
  if(mid){
    for(const x of [-16,-8,0,8,16])bearer(a,x)
    for(const x of [-15.143,-7.143,7.143,15.143])lap(a,x)
  }
  if(mid){
    railJoints(a)
    returns(a)
    for(const x of [-9,9])reflector(a,x)
  }
  return heel
}
