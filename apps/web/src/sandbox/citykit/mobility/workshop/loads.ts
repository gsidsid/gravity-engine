import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Car, sides, seal, steel, iron } from '../../../urban/fleet/schedule'
import { end, flank, top, pin } from '../heavy/form'
import { coal, dish, edge, insertMetal, nickel, scrub, signal, stove, type } from './shop'

const web=metal.cord(0x815438),orange=metal.grit(0xa0653a)
const tin=metal.satin(0x879694),olive=metal.carbon(0x545844)

// A single survey case rides on two rubber bearers. Keep the other half
// of the bed empty so a pair of carts can actually reach its draw latches.
function instrument(b:Car){
  const {t,mid,fine}=b
  const z=-1.755,x=-.301
  for(const q of sides)t.box(seal,[x,.845,z+q*.228],[.741,.109,.115],mid?.017:0)
  t.box(olive,[x,1.083,z],[.628,.437,.709],mid?.034:0)
  edge(b,[x,1.317,z],top,coal,.649,.731,.061,.041)
  edge(b,[x,1.387,z],top,olive,.638,.716,.097,.038)
  if(mid){
    const f=flank(1)
    dish(b,[x+.334,1.12,z],f,tin,.437,.18,.062,.026,seal,.023)
    for(const u of sides)t.box(iron,[x+.329,1.115,z+.138*u],[.057,.043,.047],.007)
    t.box(nickel,[x+.358,1.114,z],[.024,.031,.328],.007)
    edge(b,[x,1.394,z],top,stove,.333,.147,.029,.015)
    type(b,[x,1.394,z],top,'OPTICS',.28,.068)
  }
  for(const q of sides){
    const u=x+.225*q
    t.box(web,[u,1.393,z],[.047,.022,.737])
    for(const s of sides){
      const a:V=[u,1.397,z+s*.363],d:V=[u,.821,z+s*.431]
      t.beam(web,a,d,.034,.022)
      if(mid)t.box(tin,[u,1.214,z+s*.383],[.067,.087,.035],.008)
    }
    if(fine)for(const s of sides){
      t.box(insertMetal,[x+.299*q,1.327,z+s*.304],[.064,.119,.081],.008)
      pin(b,[x+.331*q,1.333,z+s*.304],flank(q),.011)
    }
  }
}

// A docked exchange rack keeps the twin pneumatic cylinders captive
// below a handle bar. The refill caps are accessible from the tail.
function pneumatics(b:Car){
  const {t,mid,fine}=b
  const z=-1.758,f=end(-1)
  edge(b,[0,.916,z],top,iron,1.155,.681,.133,.036)
  for(const s of sides){
    const x=s*.228
    t.turn(tin,[x,0,z],[[.893,0],[.893,.163],[.948,.191],[1.328,.191],[1.376,.172],
      [1.408,.136],[1.421,.074],[1.421,0]],mid?20:10,top)
    t.pipe(coal,[x,1.402,z],[x,1.52,z],.062,mid?12:6)
    t.pipe(signal,[x,1.497,z],[x,1.548,z],.072,mid?12:6)
    t.box(stove,[s*.504,1.271,z],[.084,.809,.154],mid?.021:0)
    t.beam(iron,[s*.503,.89,z-.262],[s*.504,1.408,z],.059,.061)
    if(mid){
      t.pipe(coal,[x,1.056,z],[x,1.149,z],.197,20)
      edge(b,[x,1.241,z-.196],f,coal,.187,.091,.048,.013)
      type(b,[x,1.241,z-.196],f,'AIR',.143,.052)
      t.pipe(steel,[x,1.468,z],[x,1.468,z-.119],.038,12)
      if(fine){
        t.pipe(seal,[x,1.468,z-.092],[x,1.468,z-.14],.03,12)
        pin(b,[s*.546,1.591,z],flank(s),.022)
      }
    }
  }
  t.pipe(steel,[-.531,1.633,z],[.531,1.633,z],.041,mid?14:8)
  t.pipe(seal,[-.169,1.633,z],[.167,1.633,z],.053,mid?16:8)
  for(const s of sides){
    const k=z+s*.183
    t.box(iron,[0,1.062,k],[1.077,.071,.059],mid?.016:0)
    for(const q of sides)t.box(stove,[.504*q,1.06,z+s*.118],[.057,.092,.208],mid?.012:0)
  }
}

// Pressed recovery boards over a low recovery box. Open cells are
// formed by cross cleats on the two longitudinal channel sections.
function boards(b:Car){
  const {t,mid,fine}=b
  const z=-1.763
  t.box(stove,[0,.961,z],[1.272,.329,.747],mid?.039:0)
  edge(b,[0,1.141,z],top,coal,1.29,.773,.067,.041)
  for(const s of sides){
    const u=z+s*.178
    for(const j of [-1,0,1]){
      const p=u+.123*j
      edge(b,[0,1.217,p],top,orange,1.381,.053,.094,.021)
      if(fine)scrub(b,[0,1.217,p],top,1.22,.027,415+j+s*29)
    }
    const n=mid?7:4
    for(let j=-n;j<=n;j++){
      const x=.622*j/n
      t.box(s===1?signal:insertMetal,[x,1.222,u],[.041,.05,.284],mid?.009:0)
      if(fine)for(const q of sides)pin(b,[x,1.247,u+.108*q],top,.01)
    }
    const x=s*.397
    t.box(web,[x,1.248,z],[.063,.019,.793])
    for(const q of sides){
      t.beam(web,[x,1.247,z+.394*q],[x,.824,z+.416*q],.046,.022)
      if(mid)t.box(tin,[x,1.254,z+.117*q],[.092,.032,.056],.006)
    }
  }
}

export function workLoad(b:Car){
  if(b.theme==='ice')pneumatics(b)
  else if(b.theme==='badlands')boards(b)
  else instrument(b)
}
