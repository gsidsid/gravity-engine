import { formedTube } from '../../port/metalwork'
import type { Bay } from '../tenants/returnsJoinery'
import { edge, pair, seal, soot, zinc } from '../tenants/workbench'
import { sockets } from './toolHireStores'
import { braid, bronze, cartridge, claret, frost, indicator, iron,
  navy, nickel, ochre, ticket, verdigris, vertical, work } from './toolHireBench'

// The middle service bay has just 364 mm between the back wall and
// the glass. Tie down each machine behind the line of the glazing shoes.
function bed(b:Bay,y:number){
  const {x,w,box,ice,dry,lod,fine}=b
  const body=ice?navy:dry?claret:verdigris
  box(iron,x,y-.091,.123,w-.054,.211,.273)
  box(body,x,y-.019,.171,w-.018,.089,.356)
  if(!lod)return
  box(soot,x,y-.094,.262,w-.193,.066,.036)
  for(const s of pair){
    const u=x+s*(w*.5-.173)
    box(nickel,u,y-.097,.279,.137,.071,.059)
    if(fine)b.bolt(u,y-.086,.3085)
  }
  b.wear(x,y+.012,.349,w-.202,.02,9,x)
}

// Screw feed and belt case of a bench drill or a captive ice-core
// tester. Both drive removable jaws which are left open on the platen.
function arbor(b:Bay){
  const {x,w,base,top,box,ice,at,t,lod,fine}=b
  const body=ice?navy:verdigris
  const v=base+.202
  const q=x+(ice?.172:-.226),h=top-(ice?.435:.554)
  const n=fine?17:lod?11:7
  bed(b,v)
  const a=ice?.413:.348
  for(const s of pair){
    const u=q+s*a
    if(!ice&&s>0)continue
    box(body,u,v+.148,.188,.229,.283,.218)
    t.pipe(nickel,at(u,v+.173,.155),at(u,h+.037,.155),ice?.049:.071,n)
    for(const y of [v+.357,h-.232])t.pipe(iron,at(u,y-.053,.155),at(u,y+.055,.155),ice?.066:.096,n)
  }
  box(iron,q,v+.095,.137,ice?1.136:.886,.224,.306)
  box(nickel,q,v+.195,.151,ice?1.052:.805,.088,.32)
  const opening=ice?.139:.084
  for(const s of pair){
    const u=q+(opening+.061)*s
    box(body,u,v+.298,.158,.166,.179,.186)
    box(s>0?nickel:zinc,u-.048*s,v+.384,.168,.084,.097,.227)
    if(lod){
      t.pipe(bronze,at(u,v+.299,.221),at(u,v+.299,.278),.043,n)
      box(soot,u,v+.381,.278,.059,.026,.021)
    }
  }
  const crown=ice?frost:ochre
  t.loft(body,[[-.013,ice?.573:.52,.209,.026],
    [.129,ice?.573:.514,.222,.026],[.225,ice?.55:.489,.196,.027]],
    at(q-(ice?0:.112),h,0),b.view)
  box(iron,q,h-.206,.139,ice?.429:.308,.134,.248)
  box(crown,q,h+.044,.219,ice?.957:.732,.177,.049)
  if(ice){
    // Retained punch with a dry gasket and a positive lower stop.
    t.turn(nickel,at(q,v+.522,.166),[
      [0,0],[0,.137],[.087,.137],[.111,.092],[.201,.092],[.213,.051],
      [h-v-.738,.051],[h-v-.738,0],
    ],n,vertical)
    t.pipe(iron,at(q,v+.523,.166),at(q,v+.561,.166),.141,n)
    t.pipe(bronze,at(q,h-.382,.166),at(q,h-.251,.166),.098,n)
    const u=x-w*.382
    box(iron,u,h-.037,.072,.293,.496,.174)
    indicator(b,u,h+.047,.159,true)
    box(frost,u,h-.174,.171,.091,.047,.046)
    cartridge(b,u,v+.024,.154,.627,navy)
    formedTube(t,braid,[at(u,v+.63,.154),at(u,h-.093,.123),
      at(q-.462,h-.093,.123)],.021,.061,n)
  }else{
    // A profile-ground bit in a three-jaw chuck. Its feed crank
    // connects to the lower rack instead of floating on the casing.
    t.pipe(nickel,at(q,h-.488,.172),at(q,h-.244,.172),.058,n)
    t.turn(iron,at(q,h-.587,.172),[
      [0,0],[0,.057],[.062,.112],[.193,.112],[.207,.097],[.207,0],
    ],n,vertical)
    t.pipe(edge,at(q,h-.798,.172),at(q,h-.551,.172),.025,n)
    const p=q+.267
    t.pipe(bronze,at(p,h-.077,.202),at(p,h-.077,.276),.074,n)
    for(let j=0;j<3;j++){
      const angle=.154+Math.PI*2*j/3
      const ox=p+.244*Math.cos(angle),oy=h-.077+.244*Math.sin(angle)
      t.pipe(nickel,at(p,h-.077,.249),at(ox,oy,.249),.016,n)
      t.pipe(seal,at(ox,oy,.206),at(ox,oy,.299),.039,n)
    }
    const u=x+w*.338
    box(body,u,v+.641,.051,.383,1.172,.128)
    box(soot,u,v+.892,.142,.322,.318,.106)
    box(nickel,u,v+.889,.2,.218,.142,.043)
    box(iron,u,v+.89,.221,.183,.11,.013)
    box(work,u-.047,v+.898,.228,.059,.041,.008)
    for(const s of pair){
      box(iron,u+.089*s,v+.488,.161,.133,.24,.148)
      t.pipe(s<0?claret:ochre,at(u+.089*s,v+.521,.217),at(u+.089*s,v+.521,.278),.039,n)
    }
  }
  if(!lod)return
  ticket(b,q-.161,h+.044,.2435)
  box(crown,q,h-.207,.26,.156,.068,.028)
  if(fine)for(let j=-2;j<=2;j++){
    const u=q+.041*j
    box(soot,u,v+.181,.311,.023,.041,.012)
  }
}

// The Copper co-op rebuilds horizontal sand pumps. A barrel seated
// on two forked cheeks is open at one end for drawing the bearing.
function rebuild(b:Bay){
  const {x,w,base,top,t,box,at,across,fine,lod}=b
  const v=base+.221,y=v+.57,z=.157,n=fine?17:lod?11:7
  bed(b,v)
  const u=x-.183
  for(const s of pair){
    const a=u+s*.392
    box(iron,a,v+.237,.146,.159,.489,.283)
    box(ochre,a,y-.147,.155,.205,.211,.276)
    if(lod)b.bolt(a,v+.236,.2875,.018)
  }
  t.turn(nickel,at(u,y,z),[
    [-.588,0],[-.588,.091],[-.504,.091],[-.504,.136],[.423,.136],
    [.484,.111],[.56,.111],[.56,.069],[-.41,.069],[-.41,0],
  ],n,across)
  for(const s of pair){
    const u0=u+.397*s
    t.pipe(claret,at(u0-.064,y,z),at(u0+.064,y,z),.159,n)
  }
  t.pipe(iron,at(u+.521,y,z),at(x+w*.416,y,z),.049,n)
  t.pipe(bronze,at(u+.61,y,z),at(u+.737,y,z),.118,n)
  box(iron,x+w*.41,v+.317,.137,.174,.636,.283)
  box(zinc,x+w*.416,v+.598,.17,.238,.173,.253)
  const q=top-.427
  box(iron,x,q,.067,w-.096,.478,.153)
  box(ochre,x-.302,q,.144,w-.797,.374,.103)
  indicator(b,x-.528,q,.1955,false)
  indicator(b,x-.192,q,.1955,true)
  for(const s of pair){
    const a=x+.49+s*.153
    cartridge(b,a,v+.867,.139,.548,s<0?bronze:iron)
    box(s>0?nickel:zinc,a,v+1.063,.066,.154,.128,.165)
    box(iron,a,v+.867,.169,.242,.053,.35)
  }
  const q0=x-.573
  formedTube(t,braid,[at(q0,y,.209),at(q0,q-.118,.209),
    at(x-.022,q-.118,.209),at(x-.022,q,.154)],.024,.048,n)
  if(!lod)return
  ticket(b,u,y+.019,.293)
  b.wear(x-.302,q+.153,.1955,.85,.017,8,u)
  for(let j=0;j<5;j++){
    const a=x-.809+.022*j
    box(soot,a,q,.19,.011,.144,.031)
  }
}

// A ratcheting cable take-up with an arm, a parking clevis and a
// replaceable load line. The brake and belt retain visible air gaps.
function takeUp(b:Bay){
  const {x,top,box,dry,view,t,at,fine,lod}=b
  const paint=dry?claret:verdigris
  const v=top-(dry?.652:.728),u=x+(dry?.149:-.162)
  const side=dry?-1:1,a=u+.349*side
  const n=fine?28:lod?17:10
  box(iron,u,v,.046,.616,.889,.129)
  box(paint,u,v-.027,.125,.523,.792,.151)
  const c=at(u,v,0)
  t.band(soot,c,.117,.236,.368,.214,.013,n,view)
  t.band(nickel,c,.211,.268,.412,.338,.009,n,view)
  t.pipe(paint,at(u,v,.172),at(u,v,.287),.129,n)
  t.pipe(bronze,at(u,v,.25),at(u,v,.306),.079,n)
  for(let j=0;j<3;j++){
    const angle=(j+.093)*Math.PI*2/3
    t.beam(paint,at(u+.083*Math.cos(angle),v+.083*Math.sin(angle),.243),
      at(u+.374*Math.cos(angle),v+.374*Math.sin(angle),.243),.052,.063)
  }
  const h=v-(dry?1.074:.936)
  t.pipe(braid,at(a,v,.182),at(a,h,.182),.027,n)
  t.pipe(nickel,at(a,h-.013,.182),at(a,h+.204,.182),.065,n)
  formedTube(t,bronze,[at(a,h,.182),at(a,h-.141,.182),at(a-side*.146,h-.141,.182),
    at(a-side*.146,h-.071,.182)],.032,.061,n)
  const q=u-.161*side
  box(iron,q,h+.033,.053,.344,.42,.124)
  box(paint,q,h+.051,.114,.223,.292,.109)
  t.pipe(nickel,at(q,h+.096,.156),at(q,h+.096,.24),.073,n)
  if(!lod)return
  t.pipe(seal,at(q,h-.018,.131),at(q,h-.018,.228),.033,n)
  ticket(b,q,h-.042,.1685)
  const origin=at(u,v,0)
  for(let j=0;j<(dry?3:5);j++){
    t.band(j===0?bronze:iron,origin,.224,.239,.328-.023*j,.316-.023*j,.003,n,view)
  }
  for(const s of pair)b.bolt(u,v+s*.418,.1105,.013)
  if(fine)b.wear(q,h+.145,.1685,.16,.017,4,q)
}

export function repairBench(b:Bay){
  if(b.dry)rebuild(b)
  else arbor(b)
}

export function toolDock(b:Bay){
  if(b.ice)sockets(b)
  else takeUp(b)
}
