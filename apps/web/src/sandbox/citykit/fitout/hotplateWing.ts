import { metal } from '../../port/metalwork'
import { type Axes, Y } from '../../vessel/geometry'
import { pair, seal, soot } from '../tenants/workbench'
import { acoustic } from './ennPanels'
import { ash, brass, coal, nickel, steel, tea } from '../merchants/diningRoom'
import { type Room, gun, opal, slate } from './refectoryKit'

const copper=metal.turned(0x795136),blue=metal.satin(0x393b3b)
const smoked=metal.ceramic(0x373f3e),timber=metal.grit(0x614730)

// The iron and beaten copper pans open towards the doorway.
// Leave a shoulder inside each lip. Contact at
// the ferrule keeps the handles clear of the hot side of the pans.
function pans(r:Room,a:number){
  const {t,at,box}=r
  const rack=a-.389
  box(gun,a-.159,1.998,2.629,.139,1.522,2.659)
  box(slate,a-.225,1.874,2.633,.023,1.207,2.593)
  box(steel,a-.251,1.254,2.62,.194,.089,2.684)
  for(const q of [1.511,3.743])box(steel,a-.294,2.414,q,.313,.121,.087)
  t.pipe(nickel,at(rack,2.437,1.417),at(rack,2.437,3.865),.019,7)
  // The mouth tips towards the aisle to clear the tiled return.
  for(const [i,q] of [2.18,2.721].entries()){
    const rad=i?.193:.237,y=i?1.923:1.832
    const c=Math.cos(.309),s=Math.sin(.309)
    const axes:Axes=[[-c,0,s],Y,[-s,0,-c]]
    const p=at(rack-.016,y,q)
    const m=i?copper:blue
    // Burnished lip, darkened base and a shallow inner dish. The smaller
    // pan has a straighter, higher skirt than the shallow skillet.
    t.turn(m,p,[[0,0],[0,rad*.719],[.014,rad*.815],
      [.065,rad*(i?.964:1)],[.078,rad],[.082,rad-.012],
      [.022,rad*.742],[.019,0]],14,axes)
    t.turn(i?steel:soot,p,[[.017,rad*.723],[.023,rad*.69],[.023,0]],12,axes)
    t.beam(nickel,at(rack-.047,y+rad*.829,q+.011),at(rack-.034,y+rad+.063,q+.006),.057,.043)
    t.beam(i?timber:coal,at(rack-.034,y+rad+.037,q+.006),
      at(rack-.017,2.374,q),.047,.049)
    box(steel,rack-.012,2.394,q,.044,.119,.033)
    box(seal,rack-.007,2.351,q,.067,.026,.055)
  }
  // Offset spatula, brass skimmer and bare end of the rail.
  t.beam(ash,at(rack-.01,2.446,3.097),at(rack-.013,2.05,3.121),.03,.033)
  t.beam(nickel,at(rack-.016,2.084,3.121),at(rack-.044,1.879,3.157),.047,.029)
  box(steel,rack-.048,1.815,3.168,.024,.172,.139)
  for(const k of pair)box(gun,rack-.06,1.806,3.171+.027*k,.009,.103,.012)
  t.beam(brass,at(rack,2.446,3.367),at(rack-.042,1.972,3.402),.031,.026)
  t.turn(copper,at(rack-.032,1.903,3.402),[
    [-.019,0],[.025,.105],[.039,.104],[-.004,0]],10,[[-1,0,0],Y,[0,0,-1]])
  box(steel,a-.291,2.68,2.67,.431,.124,2.721)
  box(opal,a-.419,2.613,2.693,.125,.054,2.477)
  // Drip channel and two spring catches allow the back sheet to lift
  // off for cleaning. A baffle shields diners from the edge of the lamp.
  box(blue,a-.309,1.302,2.646,.051,.053,2.459)
  for(const q of [1.584,3.711]){
    box(blue,a-.236,1.927,q,.026,.932,.056)
    box(nickel,a-.253,1.562,q,.031,.123,.084)
    box(blue,a-.41,2.643,q,.225,.119,.062)
  }
  box(timber,a-.501,2.62,2.661,.036,.083,2.67)
  r.light(a-.463,2.581,2.711,1.146,1.288)
}

// Bracketed side light and transom over the banquette. Three recessed
// panes in a worn dark surround pick up the upper rail. A blind is
// rolled back partway over just the inner pair.
function clerestory(r:Room,x:number){
  const {t,at,box}=r
  box(ash,x+.173,1.77,3.125,.128,1.367,2.959)
  box(soot,x+.217,1.765,3.123,.067,1.252,2.848)
  for(const k of [-1,0,1]){
    const q=3.121+k*.926
    box(k===-1?tea:smoked,x+.252,1.768,q,.035,1.115,.882)
    box(timber,x+.283,1.798,q,.065,.034,.913)
    box(steel,x+.272,1.772,q-.454,.052,1.19,.041)
    // Opaque kick panels are separate from the fixed upper lights.
    // Brass edge bead and the thumb catch are proud of the rebates.
    box(k===0?blue:timber,x+.277,1.363,q,.027,.321,.843)
    box(copper,x+.286,1.516,q,.043,.021,.856)
    box(brass,x+.308,1.614,q+.353,.039,.114,.042)
    box(steel,x+.281,1.611,q+.353,.036,.143,.079)
  }
  box(timber,x+.246,1.116,3.119,.231,.083,3.028)
  box(steel,x+.263,2.364,3.089,.322,.112,3.012)
  box(r.ice?slate:timber,x+.316,2.196,2.617,.039,.344,1.869)
  box(nickel,x+.331,2.039,2.608,.064,.038,1.91)
  t.pipe(coal,at(x+.371,2.299,1.617),at(x+.371,2.299,3.611),.046,8)
  // The near opening has a metal air return, independent of the blind.
  box(blue,x+.28,2.051,4.036,.043,.363,.828)
  for(let i=0;i<5;i++){
    const y=1.921+.061*i
    t.face([at(x+.3,y+.052,3.673),at(x+.3,y+.052,4.414),
      at(x+.349,y,4.414),at(x+.349,y,3.673)],nickel,[1,0,0])
  }
  box(copper,x+.332,1.873,4.041,.092,.044,.841)
  t.pipe(brass,at(x+.37,2.3,3.538),at(x+.37,2.3,3.625),.068,9)
  box(seal,x+.378,2.016,3.574,.012,.583,.013)
  box(timber,x+.374,1.724,3.576,.031,.123,.028)
  // Drop brackets support the opal trough from two sturdy end straps.
  for(const s of pair){
    const z=3.137+s*1.234
    t.beam(brass,at(x+.159,2.617,z),at(x+.491,2.352,z),.037,.041)
  }
  box(gun,x+.439,2.366,3.121,.174,.083,2.813)
  box(opal,x+.47,2.324,3.127,.084,.043,2.698)
  r.light(x+.503,2.293,3.114,1.599,1.344)
}

export function coldEnd(r:Room){
  pans(r,r.w*.5)
  clerestory(r,-r.w*.5)
}

// Narrow lit wing screens cast patterned highlights onto the adjoining
// upholstery. They face across the dining room, not onto the pavement.
export function sideScreens(r:Room){
  const {w,box}=r
  for(const s of pair){
    const u=s*(w*.5-.166)
    for(const q of s>0?[1.398,3.698]:[2.01]){
      acoustic(r,u,q,s)
      box(gun,u-s*.187,2.479,q,.216,.112,.511)
      box(opal,u-s*.208,2.412,q,.137,.061,.388)
      r.light(u-s*.256,2.351,q,.931,1.097)
    }
  }
}
