import { formedTube } from '../../port/metalwork'
import { type Bay, shelf } from '../tenants/returnsJoinery'
import { edge, pair, seal, soot, zinc } from '../tenants/workbench'
import { braid, bronze, claret, frost, handle, indicator, iron, navy, nickel,
  ochre, ticket, vertical, work } from './toolHireBench'

// Korven. A single column core rig on a cast saddle. The hollow cutter
// hangs clear of the table. A braided supply loop takes up the travel of
// the carriage. The twin bright guide rods lead the eye to the chuck.
export function corer(b:Bay){
  const {x,base,w,lod,fine,at,box,pan,t,bolt}=b
  const y=base+.103,u=x-.183,v=y+1.241
  const n=fine?16:lod?10:7
  shelf(b,y)
  box(iron,x,y+.048,.136,w-.152,.102,.288)
  pan(navy,u,y+.143,.151,1.025,.141,.281,.043)
  box(nickel,u,y+.219,.189,.895,.067,.234)
  pan(iron,u,y+.243,.221,.493,.059,.209,.017)
  for(const s of pair){
    const a=u+s*.284
    box(navy,a,y+1.019,.025,.142,1.797,.084)
    t.pipe(edge,at(a,y+.189,.146),at(a,y+1.911,.146),.037,n)
    box(ochre,a,y+.268,.114,.156,.183,.188)
    box(iron,a,v+.051,.106,.172,.533,.194)
    if(lod){
      for(const k of pair)box(nickel,a,v+.052+k*.233,.13,.132,.092,.163)
      bolt(a,y+.288,.208,.019)
    }
  }
  pan(ochre,u,y+1.868,.117,.783,.142,.252,.036)
  pan(navy,u,v+.055,.173,.668,.374,.165,.054)
  t.turn(frost,at(u,v,.155),[[-.251,0],[-.251,.096],[-.191,.133],[.363,.133],
    [.416,.105],[.416,0]],n,vertical)
  t.turn(nickel,at(u,v,.155),[[-.433,.064],[-.403,.093],[-.296,.093],[-.271,.121],
    [-.207,.121]],n,vertical)
  t.pipe(iron,at(u,v-.492,.155),at(u,v-.344,.155),.068,n)
  t.turn(navy,at(u,y,.155),[[.366,.088],[.366,.119],[.694,.119],[.762,.087],[.762,.063]],n,vertical)
  t.pipe(nickel,at(u,y+.357,.155),at(u,y+.416,.155),.127,n)
  box(iron,u,v+.067,.283,.187,.167,.048)
  box(ochre,u,v+.104,.304,.124,.046,.025)
  // A separate geared feed with an in-line overload indicator. The
  // thumb lever is protected by the right side of the tower.
  const a=x+.517
  pan(iron,a,v-.046,.057,.436,.694,.141,.043)
  pan(ochre,a,v-.036,.139,.383,.623,.093,.037)
  indicator(b,a,v+.083,.1855,true)
  box(navy,a,v-.107,.181,.287,.088,.031)
  box(work,a-.073,v-.107,.197,.066,.027,.011)
  t.pipe(claret,at(a+.064,v-.104,.189),at(a+.064,v-.104,.229),.052,n)
  box(navy,a,y+.519,.091,.294,.636,.201)
  box(iron,a,y+.548,.19,.187,.487,.049)
  formedTube(t,braid,[at(u,v+.348,.163),at(u+.167,v+.348,.163),
    at(u+.167,v+.508,.163),at(a,v+.508,.163),at(a,v+.247,.163)],.025,.066,8)
  if(!lod)return
  ticket(b,a,v-.238,.1855)
  for(let i=0;i<5;i++){
    const k=y+.387+i*.071
    box(i===4?bronze:zinc,a,k,.214,.161,.033,.023)
  }
  // Clutch knurls and replaceable carbide shoes.
  for(const frac of [-.297,-.172,.228,.273,.324]){
    const r=frac<-.2?.122:.139
    t.pipe(frac<0?iron:navy,at(u,v+frac,.155),at(u,v+frac+.029,.155),r,n)
  }
  for(const s of pair){
    const a=u+.371*s
    box(iron,a,y+.287,.241,.078,.113,.146)
    box(s===1?claret:zinc,a,y+.332,.242,.131,.043,.164)
    bolt(a,y+.334,.324,.014)
    if(fine){
      for(let i=0;i<5;i++)box(soot,u+.199*s,v+.033+i*.03,.254,.057,.013,.014)
      bolt(u+s*.305,y+1.868,.243,.017)
    }
  }
  if(fine)for(let i=-3;i<=3;i++){
    const theta=i*.428
    box(iron,u+Math.sin(theta)*.115,y+.359,.155+.115*Math.cos(theta),.023,.046,.032)
  }
}

// Heated retrieval drive. The cable wraps a transverse drum between
// two cheeks. A gearbox and captive hawse sit under the winding axis.
export function winch(b:Bay){
  const {x,base,box,pan,lod,fine,at,t,w,bolt}=b
  const y=base+.118,v=y+.863,u=x-.067
  const n=fine?16:lod?11:7
  shelf(b,y)
  pan(iron,x,y+.134,.139,w-.182,.283,.287,.04)
  box(navy,x,y+.286,.153,w-.125,.083,.265)
  box(nickel,u,y+.409,.17,.761,.237,.221)
  pan(seal,u,y+.416,.285,.639,.126,.042,.051)
  pan(zinc,u,y+.408,.296,.403,.066,.036,.019)
  for(const s of pair){
    const a=u+s*.417
    box(iron,a,y+.613,.04,.172,.728,.107)
    pan(ochre,a,v-.169,.127,.178,.699,.187,.055)
    t.pipe(nickel,at(a,v,.162),at(a,v,.251),.069,n)
    box(iron,u+.253*s,y+.416,.308,.057,.077,.046)
  }
  t.pipe(iron,at(u-.559,v,.157),at(u+.573,v,.157),.073,n)
  t.pipe(braid,at(u-.331,v,.157),at(u+.331,v,.157),.113,n)
  for(const s of pair)t.pipe(ochre,at(u+s*.315,v,.157),at(u+s*.376,v,.157),.145,n)
  pan(navy,x+.549,v-.023,.103,.213,.388,.222,.053)
  if(lod){
    const count=fine?18:9
    for(let j=0;j<count;j++){
      const a=u-.318+j*.632/count
      t.pipe(j===count-2?bronze:zinc,at(a,v,.157),at(a+.474/count,v,.157),.122,n)
    }
    t.pipe(zinc,at(u-.089,v,.27),at(u+.039,y+.415,.31),.016,8)
    ticket(b,x-.384,y+.13,.2825)
    for(const s of pair)bolt(u+s*.417,v,.251,.023)
  }
  const rest=y+1.181
  shelf(b,rest)
  // Removable heated controls travel in their own insulated sled.
  pan(iron,x-.143,rest+.106,.142,.898,.217,.284,.035)
  pan(frost,x-.143,rest+.318,.169,.784,.318,.21,.051)
  handle(b,x-.142,rest+.459,.157,.264,.147,ochre)
  box(navy,x-.151,rest+.325,.277,.64,.204,.043)
  for(const s of pair)t.pipe(s>0?claret:nickel,at(x-.159+.168*s,rest+.328,.284),
    at(x-.159+.168*s,rest+.328,.331),.072,n)
  const a=x+.471
  box(soot,a,rest+.282,.085,.203,.589,.166)
  box(ochre,a,rest+.419,.169,.26,.347,.107)
  box(work,a,rest+.471,.229,.117,.062,.032)
  if(!lod)return
  for(let j=0;j<4;j++)box(iron,a,rest+.299+j*.031,.222,.124,.014,.017)
  for(const s of pair)bolt(x-.151+.282*s,rest+.301,.2985,.014)
}
