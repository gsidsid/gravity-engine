import { roll } from '../abrasion/places'
import { mill as rework } from '../abrasion/pressing'
import { type Shop, amber, boot, edge, mill, tape, zinc } from './steel'

// Footprint and cap agree at every section, including the 440 mm
// light-mast plinth. A recessed longitudinal slot is the cableway.
export function median(a:Shop){
  const {p,press,t,mid,fine,dry,ice,side,die,bolt}=a
  const rail=dry?mill:ice?p.frame:zinc
  press([0,1.05],[[.22,1.05,rail],[.252,1.018,edge],[.252,.944,rail],
    [.209,.901,mill],[.209,.812,boot],[.262,.759,mill],
    [.262,.478,p.rib],[.399,.341,p.rib],[.399,.218,p.flank],
    [.384,.203,p.frame],[.384,.171,boot],[.407,.148,p.frame],[.44,0,p.flank]])
  if(!mid)return
  for(const x of [-12,0,12]){
    // Reflective buttons on a pressed base, never an emissive billboard.
    die(boot,x,.668,.299,.393,.126,.059,.023,true)
    t.box(ice?tape:amber,side(x,.671,.302),[.289,.062,.013])
    if(!fine)continue
    for(const u of [x-5.89,x+.79]){
      die(rail,u,.603,.276,.193,.323,.041,.019,true)
      bolt(u,.695,.276,.028,true)
      bolt(u,.513,.276,.028,true)
    }
    t.box(dry?p.trim:edge,side(x,.859,.225),[.721,.055,.045])
  }
}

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
  const {t,mid,fine,p,dry,ice,side,die,bolt}=a
  const y=(heel+1.229)*.5
  if(!mid){
    t.box(p.frame,side(x,y,12.792),[.263,1.32-heel,.517])
    return
  }
  t.box(p.frame,side(x,y,12.807),[.119,1.318-heel,.323])
  t.box(zinc,side(x,.769,12.683),[.199,.873,.097])
  t.box(mill,side(x,.696,12.644),[.241,.495,.202])
  const h=ice?.738:dry?.594:.692
  t.box(p.flank,side(x,h,13.009),[.217,ice?1.068:.847,.168])
  if(!fine)return
  die(boot,x,.664,12.435,.194,.407,.126,.043)
  die(edge,x,.664,12.42,.111,.309,.039,.024)
  bolt(x,.578,12.42,.028)
  bolt(x,.75,12.42,.028)
  die(zinc,x,.512,13.119,.281,.268,.071,.029,true)
  bolt(x,.548,13.119,.039,true)
  t.box(boot,side(x,.251,13.027),[.38,.087,.123])
  t.box(p.trim,side(x,1.113,12.672),[.167,.123,.073])
}

function screen(a:Shop) {
  const {press,mid,fine,p,t,ice,dry,side,die,bolt}=a
  if(dry){
    // The two open hats shed dust. A perforated shadow plate backs
    // only the four end bays, leaving a clear drainage slot below.
    if(!mid)return
    for(const x of [-14,-6,6,14]) {
      t.box(p.rib,side(x,.591,12.94),[3.927,.468,.076])
      t.box(p.trim,side(x,.771,12.981),[3.764,.047,.044])
      if(fine)for(let j=-3;j<=3;j++){
        const a=x+.466*j
        die(mill,a,.548,13.011,.348,.093,.059,.031,true)
      }
    }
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
    if(!mid)return
    for(const x of [-14,-10,-6,-2,2,6,10,14]){
      const l=Math.abs(x)===10||Math.abs(x)===2
      die(p.flank,x,l?.674:.778,12.962,3.931,l?.541:.748,.138,.089,true)
      t.box(p.frame,side(x,.449,12.967),[3.636,.061,.051])
      if(fine)for(const h of [-1,1]){
        die(boot,x+1.613*h,.665,12.992,.163,.293,.067,.025,true)
        bolt(x+1.613*h,.674,12.992,.028,true)
      }
    }
  }
}

// The toe begins at the same 12.38 m offset as the road surface.
// The 1.34 m handrail meets the original lift and ramp end ferrules.
export function shoulder(a:Shop){
  const {p,mid,fine,ice,dry,press,t,side,die}=a
  const heel=dry?.299:ice?.401:.368
  const steel=ice?p.frame:dry?mill:zinc
  press([12.38,0],[[12.38,.119,p.frame],[12.421,.16,p.rib],
    [12.421,heel-.062,p.rib],[12.483,heel,p.flank],[13.04,heel,p.frame]])
  press([12.65,1.34],[[13.04,1.34,steel],[13.04,1.214,p.rib],
    [12.99,1.164,mill],[12.648,1.164,mill],[12.614,1.198,steel],
    [12.614,1.304,steel],[12.65,1.34,edge]])
  rails(a)
  screen(a)
  const step=!mid?16:4
  for(let x=-16;x<=16;x+=step)stanchion(a,x,heel)
  if(mid)for(const x of [-9,9]){
    die(boot,x,.654,12.455,1.394,.238,.089,.047)
    die(ice?amber:tape,x,.656,12.436,1.189,.102,.039,.023)
    t.box(zinc,side(x,1.238,12.608),[1.451,.056,.032])
    if(fine)for(const d of [-1,1])a.bolt(x+d*.63,.641,12.455,.018)
  }
  return heel
}
