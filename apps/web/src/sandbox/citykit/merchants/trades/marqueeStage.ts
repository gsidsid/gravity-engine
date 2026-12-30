import { metal } from '../../../port/metalwork'
import { type Rig, bronze, gun, nickel, pair, steel, zinc } from './kit'
import { black, butter, channel, copper, mist, seal, survey, taillight } from './marqueeCast'

const wine=metal.enamel(0x732637),chill=metal.enamel(0x324156)
const gold=metal.optic(0xd69348),violet=metal.optic(0x9e79be)
const ivory=metal.optic(0xd6b491),clay=metal.satin(0x964729)

// Variable length rigid arms hang from the load-bearing transom and
// carry both the name rail and the shutter at the house emblem.
export function cinema(b:Rig){
  const q=survey(b),{x,u,d,dir:s,run,variant}=q
  const {at,box,plate,rod,bolt,ice,dry,fine,wall,t}=b
  const v=d-.086
  const outside=x+s*(run*.5+.332),inside=u-s*.388
  const width=Math.abs(outside-inside)
  const centre=(outside+inside)*.5
  const stock=ice?chill:dry?clay:wine
  const r=ice?nickel:dry?copper:bronze
  const top=ice?4.417:dry?4.353:4.389
  const rail=ice?4.357:3.587
  const end=outside-.097*s
  // Set the two vertical webs at the edge of the lettering, not
  // through the open counters. The rear heel bears against the mullion.
  for(const a of [u,end]){
    box(steel,a,top,.5*(d+.135),.126,.132,d-.424)
    box(gun,a,(3.421+top)*.5,d-.149,.141,top-3.408,.229)
    box(r,a,3.517,d-.154,.234,.135,.288)
    if(fine){
      bolt(a+.069,3.521,d-.01)
      bolt(a-.069,3.521,d-.01)
    }
  }
  box(stock,centre,rail,v,width+.103,.093,.142)
  channel(b,q,ice?violet:dry?ivory:gold,rail,v)
  const sealY=ice?3.966:dry?3.946:3.947
  if(ice){
    // Elsi. Split frost shield and metalled cheeks of a short,
    // top-hung lantern. The lower sill is entirely open under the name.
    box(chill,centre,top,d-.147,width+.293,.14,.34)
    box(zinc,centre,top+.052,d-.018,width+.324,.058,.157)
    const a=x+s*run*.113
    box(mist,a,4.377,d+.021,run*.418,.024,.038)
    plate(chill,u,sealY,d-.015,.829,.883,.162,.037)
    plate(violet,u,sealY,d+.059,.739,.805,.052,.019)
    for(const e of pair){
      const h=u+e*.389
      box(r,h,sealY+.027,d+.066,.054,1.018,.091)
      if(fine)bolt(h,sealY-.29,d+.111)
    }
    seal(b,q,sealY,d+.112,black)
    const edge=outside-s*.102
    for(let j=0;j<3;j++){
      const a=edge-j*s*.052
      const h=.416-j*.119
      box(j===0?zinc:wall,a,4.316-h*.5,d-.026,.044,h,.081)
      if(j===0)box(mist,a,4.356-h,d+.019,.033,.066,.018)
    }
  }else if(dry){
    // Opera. Project a broad, copper-capped sun hood past the
    // projector case. Its narrow end is carried on offset stay bolts.
    const length=width+.331
    box(clay,centre,top,d-.251,length,.134,.613)
    box(r,centre,top+.007,d+.056,length+.036,.111,.063)
    box(black,centre,top-.007,d+.087,length-.117,.043,.018)
    box(gun,u,3.562,d-.311,.754,.091,.233)
    const y=4.273
    const eave=variant===1?1.204:.87
    for(let i=0;i<3;i++)
      box(i===1?gun:wall,u+s*.067,y-.088*i,d-.134,eave-.086*i,.055,.301)
    plate(black,u,sealY,d-.049,.806,.753,.204,.023)
    plate(copper,u,sealY,d+.053,.747,.686,.057,.017)
    seal(b,q,sealY,d+.104,black)
    const a=outside-s*.177
    box(clay,a,3.94,d-.044,.071,.886,.182)
    box(r,a,3.731,d+.038,.136,.203,.044)
    if(fine)for(const e of pair){
      bolt(a,3.728+e*.059,d+.06)
      t.beam(gun,at(u+e*.331,4.281,d-.243),at(u+e*.331,3.58,d-.372),.041,.051)
    }
    box(taillight,x+.169*s,rail,d-.012,run*.635,.027,.028)
  }else{
    // Coda. Pair of stepped light bars with a dropped enamel end badge.
    // The overhang stops well before the far upright.
    const length=width*(variant===2?.58:.714)
    const a=inside+s*length*.5
    box(wine,a,top,d-.096,length+.374,.157,.265)
    box(r,a-.083*s,top+.087,d-.067,length+.214,.042,.274)
    box(black,a-.057*s,top-.059,d+.024,length+.123,.096,.071)
    plate(wine,u,sealY,d-.031,.891,.744,.183,.029)
    plate(black,u,sealY,d+.064,.805,.682,.056,.023)
    seal(b,q,sealY,d+.118,butter)
    const n=fine?9:5
    for(let j=0;j<n;j++){
      const v=a+s*((j+.5)/n-.5)*(length-.068)
      rod(j===0||j===n-1?bronze:butter,[v,top-.04,d+.049],[v,top-.04,d+.092],.027,8)
    }
    for(let j=0;j<3;j++){
      const a=end-s*.057
      const h=.428-.118*j
      box(j===0?gold:bronze,a+s*h*.5,3.689+j*.081,d-.014,h+.061,.04,.078)
    }
  }
}
