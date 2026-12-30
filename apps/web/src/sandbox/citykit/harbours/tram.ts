import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Yard, ink, rib, sides, yard, zinc } from '../../urban/admiralty/works'
import { cast, pad, slab, weld } from '../fabric/armour'
import { routeBoards } from './tramBoards'
import { platformRoof } from './tramRoofs'

const iron=metal.carbon(0x303a41)
const copper=metal.turned(0x98694a)
const coil=metal.optic(0xd6874b)
const lath=metal.enamel(0x745744)
const ash=metal.grit(0x835e45)
const cold=metal.glass(0x455a66)
const cover=metal.grate(0x3f413c)
const legs=[-6.737,-4.321,.894,4.772,6.516]

// The bench feet and reader are independent of the shelter sill.
// Keep the screw-down posts off the rear screen, and relieve their
// shoulders above the grab rail. No projecting feet in the access bay.
function upright(d:Yard,x:number,head:number) {
  const {box,mid,fine,p,t}=d
  const w=d.ice?.219:.172
  pad(d,x,-.908,w+.136,.396,0,.167,.061,iron,.022)
  pad(d,x,-.911,w,.228,.103,head+.097,.036,p.frame)
  box(p.flank,x,head-.314,-.82,w+.045,.628,.331)
  box(p.trim,x,head-.339,-.646,w*.771,.46,.054)
  if(!mid)return
  box(weld,x,.228,-.851,w+.019,.162,.247)
  box(ink,x,1.498,-.793,w*.548,2.233,.064)
  box(d.ice?d.light:d.dim,x,2.361,-.757,w*.311,.395,.018)
  if(fine)for(const y of [.197,head-.286])for(const s of sides){
    const z=y<.3?-.724:-.652
    t.pipe(zinc,[x+s*.076,y,z-.014],[x+s*.076,y,z+.019],.016,6)
  }
}

function windscreens(d:Yard) {
  const {box,mid,p}=d
  for(let i=1;i<legs.length;i++) {
    const a=legs[i-1],b=legs[i],x=(a+b)*.5,w=b-a
    box(iron,x,.291,-.911,w-.111,.283,.154)
    box(weld,x,2.426,-.884,w-.126,.187,.135)
    // These two solid panels retain the measured skins for the route
    // board and advertising trays, at z=-.947 and z=-.879 respectively.
    if(i===1||i===3) {
      box(i===1?p.rib:p.glass,x,1.37,-.913,w-.141,1.978,.068)
      if(i===3){
        const q=2.01
        box(cast,q,1.29,-.872,1.899,.114,.084)
        if(mid)box(p.flank,q,1.301,-.832,1.641,.046,.043)
      }
      continue
    }
    if(i===4){
      box(p.flank,x,1.386,-.909,w-.114,1.987,.091)
      continue
    }
    if(d.dry)screen(d,x,w)
    else if(d.ice)frost(d,x,w)
    else rain(d,x,w)
  }
}

// The river shelter has two open sight lines below the weatherboard.
// A timber splash guard and a stainless drip edge divert windblown rain.
function rain(d:Yard,x:number,w:number) {
  const {box,mid,fine,p}=d
  box(p.frame,x,.76,-.919,w-.154,.743,.093)
  box(iron,x,2.143,-.92,w-.151,.477,.12)
  box(p.flank,x,1.126,-.898,w-.112,.136,.174)
  box(p.trim,x,1.902,-.912,w-.139,.12,.192)
  for(const j of [-1,0,1]){
    const q=x+j*1.344
    box(weld,q,1.533,-.929,.084,.869,.117)
    if(mid)box(zinc,q,1.888,-.876,.142,.173,.158)
  }
  if(!mid)return
  for(let j=0;j<4;j++)box(ash,x,.52+j*.133,-.861,w-.289,.108,.071)
  if(fine)for(let i=0;i<8;i++){
    const q=x+(i-3.5)*.586
    box(rib,q,2.153,-.863,.494,.315,.064)
    box(d.lip,q,2.264,-.824,.416,.024,.028)
  }
}

// The Ice back is fully sealed, with heated reveals and a low radiator.
// Dark clamped glazing above a ceramic knee wall leaves no wind path.
function frost(d:Yard,x:number,w:number) {
  const {box,mid,fine,p}=d
  box(p.shell,x,.876,-.926,w-.106,1.042,.157)
  box(cold,x,1.898,-.932,w-.104,1.023,.094)
  box(p.frame,x,1.422,-.903,w-.148,.147,.263)
  for(const j of [-1,0,1]) {
    const q=x+j*1.63
    box(p.frame,q,1.158,-.824,1.524,.302,.176)
    box(j===0?coil:cover,q,1.153,-.732,1.393,.187,.05)
    if(!mid)continue
    box(iron,q,1.898,-.861,.108,1.161,.162)
    box(p.trim,q,1.901,-.784,.033,.97,.029)
    if(fine)for(let k=-3;k<=3;k++)
      box(weld,q+k*.163,1.143,-.719,.023,.236,.062)
  }
  if(mid)for(const y of [1.651,2.196])box(zinc,x,y,-.882,w-.251,.028,.032)
}

// Fixed 45-degree dust blades. Daylight enters between the vanes but the
// seat backs and intake screens remain in shade under the upper return.
function screen(d:Yard,x:number,w:number) {
  const {box,t,mid,fine,p}=d
  box(iron,x,.799,-.915,w-.147,.821,.108)
  box(p.flank,x,1.181,-.93,w-.127,.116,.196)
  const k=Math.SQRT1_2
  for(let i=0;i<6;i++)t.box(i===4?p.trim:lath,[x,1.296+i*.191,-.918],
    [w-.094,.051,.193],0,[[1,0,0],[0,k,-k],[0,k,k]])
  for(const s of sides) {
    const u=x+s*1.023
    box(p.frame,u,1.744,-.963,.085,1.324,.108)
    box(cover,u,.812,-.843,1.907,.496,.091)
    if(mid)for(const e of sides){
      box(p.trim,u+e*.921,.801,-.796,.071,.619,.043)
      if(fine)for(const y of [.61,1.036])box(zinc,u+e*.921,y,-.763,.039,.062,.029)
    }
  }
}

function benchServices(d:Yard) {
  const {box,mid,fine}=d
  for(const [x,w] of [[-2.981,2.227],[-.407,2.11],[2.059,1.884]]) {
    const h=d.ice?.227:.163
    const length=w-.831
    slab(d,[x,.329-h*.5,length,h,.036],-.433,-.177,d.ice?d.p.frame:iron,.013)
    box(d.ice?coil:d.dim,x,.25,-.175,length-.136,.044,.051)
    if(!mid)continue
    for(const s of sides){
      const q=x+s*(length*.5-.071)
      box(d.dry?copper:weld,q,.248,-.126,.081,h-.047,.127)
      if(fine)box(ink,q,.252,-.063,.037,.043,.031)
    }
  }
}

export function tramShell(g:Works,theme:PortTheme,lod:number) {
  const d=yard(g,theme,lod)
  const bearing=d.ice?3.068:d.dry?3.327:3.189
  for(const x of legs)upright(d,x,bearing)
  windscreens(d)
  benchServices(d)
  platformRoof(d,bearing,legs)
  routeBoards(d,bearing)
}
