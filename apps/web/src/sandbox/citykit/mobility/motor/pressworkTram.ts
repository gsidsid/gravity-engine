import { type Car,sides,seal,iron,steel } from '../../../urban/fleet/schedule'
import { type V,X,Y,Z } from '../../../vessel/geometry'
import { castText } from '../../letterpress/cast'
import { black,cheek,edge,hem,lens,obsidian,orange,panel,white } from './die'

// Fixed traction bay stacks run behind the sliding leaves, at the rear
// corners. The outer ends of the leaves park inboard of the corner intake.
// Recess and baffle pitch change with the local air supply and exposure.
export function stack(b:Car,s:number){
  const {t,mid,fine,theme}=b
  const ice=theme==='ice', dust=theme==='badlands'
  const pt=(x:number,y:number,z:number):V=>[s*x,y,z]
  const z0=ice?-1.63:dust?-1.421:-1.528
  t.loft(b.ink,[
    [.928,.079,.311,.027,1.003*s,-2.108],
    [1.113,.116,.366,.043,.978*s,-2.081],
    [1.871,.109,.302,.044,.942*s,-1.967],
    [2.222,.116,.254,.039,.911*s,-1.898],
    [2.365,.099,.155,.047,.866*s,-1.819],
  ],[0,0,0],[Y,X,Z])
  cheek(b,s,1.022,b.accent,[[-2.168,1.074],[-2.117,1.931],[-1.952,2.12],
    [z0-.112,2.12],[z0,2.008],[z0,1.247],[z0-.169,1.078]],.159,.028)
  cheek(b,s,1.057,black,[[-2.063,1.186],[-2.063,1.881],[-1.938,2.006],
    [z0-.117,2.006],[z0-.05,1.939],[z0-.05,1.301],[z0-.165,1.186]],.081,.016)
  const count=mid?ice?4:dust?7:5:3
  for(let j=0;j<count;j++){
    const u=j/(count-1),y=1.294+u*.582
    const x=1.083-.022*u,z=-2.079+u*.068
    const coat=ice?b.livery:panel
    const w=ice?.062:.036
    t.loft(coat,[
      [z,.024,w,.014,s*(x-.013),y],
      [z+.046,.031,w,.016,s*(x-.011),y+.013],
      [z0-.12,.033,w*.826,.019,s*(x-.018),y+.036],
      [z0-.074,.019,w*.622,.011,s*(x-.031),y+.024],
    ],[0,0,0],[Z,X,Y])
    if(fine)t.beam(steel,pt(x+.012,y+.029,z+.04),pt(x+.009,y+.048,z0-.117),.009,.011)
  }
  if(!mid)return
  t.box(iron,pt(.995,2.174,-1.844),[.142,.118,.691],.021)
  t.box(black,pt(1.062,2.177,-1.844),[.037,.097,.593],.009)
  if(fine)castText(t,theme,'ELECTRIC',.467,.057,b.livery,[s,0,0],
    (u,v,d)=>pt(1.084+d,2.177+v,-1.844-s*u),.007,black,true)
  for(const [x,y,z] of [[1.026,1.169,-1.694],[1.013,2.011,-1.765]]){
    t.box(edge,pt(x,y,z),[.057,.054,.119],.008)
    if(fine) t.pipe(steel,pt(x+.018,y,z),pt(x+.039,y,z),.014,6)
  }
  // Impact rub rail with capped ends and a separate exposed wear strip.
  hem(b,iron,[pt(1.022,1.001,-1.006),pt(1.049,1.069,-1.379),
    pt(1.064,1.088,-2.166),pt(.98,1.066,-2.484)],.064,.061)
  if(fine) t.beam(edge,pt(1.078,1.067,-1.382),pt(1.095,1.087,-2.151),.012,.014)
}

// A docking camera and dual cassette rail directly above each threshold.
// Both shutters are closed for travel. The folded step never sweeps a
// tyre or exceeds the side plane of the closed door.
export function shuttleSill(b:Car,s:number){
  const { t,mid,fine }=b
  const pt=(x:number,y:number,z:number):V=>[s*x,y,z]
  for(const q of sides){
    const a=q>0?1.592:-1.523
    t.loft(b.ink,[
      [.863,.046,.142,.021,s*1.018,a],
      [1.026,.058,.129,.023,s*1.038,a+.059*q],
      [1.359,.058,.083,.021,s*.997,a+.036*q],
      [2.037,.063,.065,.022,s*.944,a-.021*q],
      [2.311,.106,.083,.029,s*.922,a-.051*q],
    ],[0,0,0],[Y,X,Z])
    cheek(b,s,1.061,b.ink,[[q*.897,.878],[q*.938,1.153],[q*1.058,1.273],
      [q*1.38,1.282],[q*1.616,1.193],[q*1.651,.997],[q*1.416,.868]],.126,.018)
    if(!mid)continue
    // Cant-rail gasket and dark clerestory, preserving a large field of
    // view on both leaves and the driver's view past the A pillar.
    t.beam(seal,pt(1.002,1.992,q*.013),pt(1.008,1.991,q*.792),.058,.055,.008)
    t.beam(edge,pt(1.029,1.99,q*.083),pt(1.035,1.991,q*.749),.016,.022)
    t.beam(black,pt(1.024,1.116,q*.899),pt(1.054,1.169,q*1.615),.054,.042)
    t.beam(steel,pt(1.061,1.146,q*.932),pt(1.066,1.193,q*1.513),.017,.022)
    const z=q*.811
    t.box(iron,pt(1.049,.302,z),[.103,.087,.092],.016)
    t.pipe(black,pt(1.06,.297,z),pt(1.105,.297,z),.025,12)
    if(fine)t.pipe(steel,pt(1.091,.297,z),pt(1.109,.297,z),.014,6)
  }
  if(!mid)return
  // Step hinge and exposure edge. The pressure frame has a channel for
  // the rollers rather than a solid vertical kickplate.
  t.box(black,pt(1.066,.266,0),[.064,.056,1.526],.014)
  t.box(orange,pt(1.098,.274,0),[.012,.019,1.421],.004)
  if(fine)for(const q of sides){
    t.box(steel,pt(1.088,.269,q*.63),[.029,.057,.184],.009)
    t.box(panel,pt(1.101,.265,q*.629),[.013,.036,.124],.004)
  }
  t.loft(iron,[
    [1.291,.042,.043,.019,s*1.041,1.579],
    [1.386,.064,.056,.021,s*1.036,1.584],
    [1.479,.053,.043,.018,s*1.029,1.579],
  ],[0,0,0],[Y,X,Z])
  t.pipe(black,pt(1.043,1.364,1.585),pt(1.092,1.364,1.585),.054,12)
  t.pipe(lens,pt(1.084,1.364,1.585),pt(1.104,1.364,1.585),.043,12,.031)
  if(fine)t.pipe(obsidian,pt(1.101,1.364,1.585),pt(1.108,1.364,1.585),.017,10)
}

export function headsign(b:Car){
  const { t,mid,fine }=b
  // Split true return over the destination blind drains toward both A
  // posts. The display remains below the roof but above the wiper sweep.
  t.loft(b.ink,[
    [1.668,.743,.081,.037,0,2.285],
    [1.912,.874,.109,.047,0,2.307],
    [2.098,.873,.074,.042,0,2.269],
    [2.231,.758,.048,.027,0,2.218],
    [2.314,.69,.02,.013,0,2.226],
  ],[0,0,0],[Z,X,Y])
  if(!mid)return
  t.box(obsidian,[0,2.1,2.242],[1.251,.123,.032],.011)
  castText(t,b.theme,'LOCAL',.695,.089,white,Z,(u,v,d)=>[u,2.104+v,2.261+d],.009,steel,true)
  for(const s of sides){
    t.loft(black,[[1.722,.047,.054,.022,s*.838,2.211],
      [1.985,.081,.083,.029,s*.829,2.224],[2.137,.069,.064,.031,s*.806,2.187],
      [2.249,.043,.037,.021,s*.722,2.149]],[0,0,0],[Z,X,Y])
    t.box(steel,[s*.658,2.212,2.272],[.176,.021,.066],.006)
    if(fine)t.box(orange,[s*.674,2.215,2.304],[.113,.013,.008])
  }
}
