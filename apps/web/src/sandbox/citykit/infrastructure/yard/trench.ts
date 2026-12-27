import { type V,Y,Z,add } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, across, upright, down, socket, gasket, line } from '../stock.ts'
import {
  aft,bearing,bolt,braid,clip,cubic,iron,pinhead,
  side,slip,spot,stamp,table,vents,zinc,
} from '../precision.ts'
import { bitumen,bleed,bluing,copperOxide,patch,salt } from '../aging.ts'
import { hem,membrane,wetWood } from '../skins.ts'
import { manometer } from '../overhead/pressure.ts'
import { works } from './fittings.ts'
import { sump } from './dewatering.ts'
import { pins } from './mix.ts'
import { batteredCut, knife, vault } from './shoring.ts'
import { sandGate } from './windbreak.ts'

/** Two opposed sidewalls slip into the cut as a single box. The cylinders
 * bear on wale channels rather than punching directly through the sheeting. */
function shield(a:Stock){
  if(a.frost)return vault(a)
  if(a.dust)return batteredCut(a)
  const {g,m,fine,cut}=a,n=fine?18:8
  for(const s of signs) {
    const x=.891*s,b=side(s)
    knife(a,s)
    g.box(m.inlay,[x,1.983,0],[.183,.177,2.889],cut)
    for(const j of signs){
      const z=1.168*j
      g.box(iron,[.802*s,1.046,z],[.204,1.931,.267],cut)
      g.box(m.trim,[.691*s,1.077,z],[.053,1.874,.349],cut*.52)
      const hook:V=[.809*s,2.09,z]
      g.band(m.frame,hook,-.088,.091,.161,.081,.014,n,across)
      if(fine){
        g.band(zinc,hook,-.097,.098,.101,.074,.006,n,across)
        for(let k=0;k<6;k++)bolt(a,[.6645*s,.34+k*.298,z+.129*j],side(-s),.022)
      }
    }
    {
      // Roll-formed outer ribs slide under the shoulder comb. A scored,
      // replaceable outer band takes dents from the excavator bucket.
      g.box(m.panel,[x,1.077,0],[.098,1.811,2.771],cut)
      for(let j=0;j<7;j++){
        const z=(j-3)*.399
        g.box(m.inlay,[.97*s,1.066,z],[.109,1.744,.127],cut*.47)
        g.box(iron,[.962*s,.947,z],[.134,.243,.194],cut)
        if(fine){
          bolt(a,[1.029*s,.949,z],b,.032)
          stamp(a,iron,[1.034*s,1.763,z],b,clip(.157,.24,[.028,.016,.028,.016]),.089,.012)
          for(const y of [1.7,1.829])pinhead(a,[1.034*s,y,z],b,.026)
          if(j%3===1)bleed(a,[1.0245*s,1.645,z],b,.078,.399,m.inlay)
        }
      }
      for(const y of [.527,1.463])g.box(m.tread,[.831*s,y,0],[.099,.12,2.682],cut*.67)
      if(fine) {
        patch(a,[.94*s,.649,-.195],b,.207,.284)
        bleed(a,[.94*s,1.863,.589],b,.087,.596,m.panel)
      }
    }
  }
  for(const j of signs){
    const z=1.168*j,b=j>0?front:aft
    if(fine){
      const p:V=[-.701,1.088,z+.158*j]
      g.box(bluing,p,[.247,.441,.147],cut)
      stamp(a,m.trim,add(p,[0,.043,.083*j]),b,clip(.202,.294,[.037,.029,.019,.041]),.037,.008)
      manometer(a,add(p,[0,.081,.094*j]),b,.074)
      for(const s of signs)pinhead(a,add(p,[.053*s,-.063,.083*j]),b,.021,s<0?m.accent:zinc)
      for(const y of [.469,1.655]) {
        const u:V=[-.209,y,z+.104*j]
        const v:V=[-.672,1.082,z+.141*j]
        braid(a,cubic(u,add(u,[-.064,.063,.126*j]),add(v,[.054,y*.391-.418,.084*j]),v),.024,bitumen)
        g.pipe(iron,add(u,[0,0,-.044*j]),add(u,[0,.015,.047*j]),.042,n)
      }
    }
  }
  for(const j of signs)for(const y of [.469,1.655]){
    const z=1.168*j,p:V=[0,y,z]
    g.band(slip,p,-.693,.691,.077,0,.009,n,across)
    g.band(m.frame,p,-.589,.061,.139,0,.009,n,across)
    g.band(m.trim,p,.002,.121,.161,.071,.013,n,across)
    for(const s of signs){
      const q:V=[.624*s,y,z]
      g.box(iron,q,[.171,.257,.193],cut)
      g.band(zinc,q,-.149,.137,.074,0,.007,n,front)
      if(fine) {
        bearing(a,add(q,[0,0,.136]),front,.056,iron)
        g.band(m.trim,p,.472,.533,.104,.073,.008,n,side(s))
      }
    }
    if(fine) {
      for(const k of [-2,-1,0,1]){
        g.band(slip,p,-.503+.155*k*.23,-.5+.155*k*.23,.147,.129,.001,n,across)
      }
      g.band(gasket,p,.103,.151,.095,.074,.005,n,across)
      g.pipe(copperOxide,[-.48,y+.103,z],[-.44,y+.197,z],.024,n)
      braid(a,cubic([-.441,y+.183,z],[-.696,y+.381,z+.124],[-.646,y+.214,z+.229],[-.754,y+.194,z+.131]),.017,bitumen)
    }
  }
}

/** Temporary footbridge. Carry the ends on intact pavement and leave the
 * central three metres free. Both thresholds include a roll-on nosing. */
function crossing(a:Stock){
  const {g,m,fine,frost,dust,cut}=a,n=fine?16:8
  for(const s of signs) {
    const z=1.762*s
    g.box(gasket,[0,.044,z],[1.511,.088,.446],cut*.44)
    g.box(m.trim,[0,.019,2.319*s],[1.393,.038,.041],cut*.19)
    const profile=(s>0?[[.088,1.586],[.014,2.338],[.208,1.825],[.208,1.594]]:
      [[.088,-1.586],[.208,-1.594],[.208,-1.825],[.014,-2.338]]) as [number,number][]
    // Extrusion is along X. In-plane coordinates are height and distance.
    stamp(a,m.tread,[.698,0,0],across,profile,1.396,.006)
    if(fine)for(let k=0;k<6;k++){
      const t=.108+.137*k
      const y=.208-.194*t,z=(1.825+.513*t)*s
      g.pipe(k===0?iron:zinc,[-.642,y,z],[.642,y,z],.011,7)
    }
    const x=.677*s
    g.box(iron,[x,.141,0],[.098,.139,3.549],cut*.51)
    g.box(m.inlay,[x,.256,0],[.141,.137,3.656],cut*.45)
    for(const j of [-2,-1,0,1,2]){
      const q:V=[x,.279,.831*j]
      g.box(iron,q,[.136,.211,.18],cut*.56)
      g.band(zinc,q,.071,.188,.068,0,.009,n,upright)
      if(fine)bolt(a,add(q,[.068*s,0,0]),side(s),.026)
    }
  }
  for(let k=-7;k<=7;k++){
    const z=.231*k
    g.box(dust&&k%3===0?wetWood:m.tread,[0,.164,z],[1.298,.097,.224],cut*.22)
    if(fine) {
      for(const s of signs) {
        g.box(bluing,[0,.211,z+.057*s],[1.092,.021,.026],.004)
        bolt(a,[.586*s,.2125,z],table,.014)
      }
    }
  }
  if(frost) {
    const warp=(u:number,v:number):V=>[.727*Math.sin((u-.5)*Math.PI),1.724+.567*Math.cos((u-.5)*Math.PI),(v-.5)*3.589]
    membrane(a,warp,Y,fine?18:8,4,.041,m.panel)
    for(let j=-2;j<=2;j++) {
      const z=.831*j
      hem(a,t=>warp(t,z/3.589+.5),fine?22:8,.039,m.inlay)
      for(const s of signs){
        const x=.686*s
        g.beam(m.frame,[.727*s,1.753,z],[x,.366,z],.072,.086,cut*.46)
      }
    }
    for(const s of signs){
      const x=.694*s
      for(const y of [.54,1.246,1.714])g.box(m.trim,[x,y,0],[.1,.087,3.552],cut*.51)
      for(const k of [-1.5,-.5,.5,1.5]) {
        const p:V=[x,1.087,k*.831]
        stamp(a,m.glass,p,side(s),clip(.804,1.28,.049),.043,.006)
        if(fine){
          const b=side(s)
          g.box(iron,[x,.697,.831*k],[.099,.344,.684],.014)
          const p:V=[.7435*s,.699,.831*k]
          stamp(a,bluing,spot(p,b,0,.008,.011),b,clip(.597,.231,[.044,.018,.042,.022]),.016,.007)
          if(k===1.5){
            vents(a,spot(p,b,0,.018,.016),b,.334,.129,4,m.trim)
            pinhead(a,spot(p,b,-.233,.045,.011),b,.021,m.signal)
          }else {
            for(const j of signs)bolt(a,spot(p,b,.234*j,.041,.011),b,.018)
            bleed(a,spot(p,b,.234,.039,.011),b,.047,.137,bluing,salt)
          }
          // Heated conductor traces terminate in the forward contact box,
          // low enough to de-ice the handrail anchor and the lower glazing.
          for(const j of [-1,0,1])g.pipe(m.trim,[x,1.078+.037*j,.831*k-.379],[x,1.078+.037*j,.831*k+.379],.005,6)
          for(const j of signs)g.box(iron,[x,1.101,.831*k+.373*j],[.036,.217,.027],.006)
          bleed(a,[x,1.67,.831*k+.234],b,.118,.239,m.glass,salt)
        }
      }
      if(fine) {
        g.pipe(m.trim,[.575*s,1.237,-1.776],[.575*s,1.237,1.766],.038,n)
        for(let j=-2;j<=2;j++){
          const z=.831*j
          g.pipe(iron,[.577*s,1.244,z],[x,1.247,z],.021,n)
          for(const h of [1.246,1.714]){
            const p:V=[.772*s,h,z]
            stamp(a,m.inlay,p,side(s),clip(.104,.143,.027),.053,.008)
            pinhead(a,p,side(s),.026)
          }
        }
        g.pipe(m.tread,[.728*s,1.621,-1.726],[.728*s,1.621,1.723],.027,10)
        for(const z of [-1.566,-.061,1.55])g.band(zinc,[.728*s,1.621,z],-.041,.041,.043,.022,.006,10,front)
      }
    }
  }else if(dust){
    sandGate(a)
  }else{
    for(const s of signs){
      const x=.677*s
      line(a,m.trim,[[x,.406,-1.662],[x,1.359,-1.662],[x,1.359,1.662],[x,.403,1.662]],.041,.188)
      for(const z of [-.831,0,.831])g.pipe(m.inlay,[x,.327,z],[x,1.344,z],.036,n)
      for(let j=-2;j<2;j++){
        const z=.831*j
        g.beam(m.inlay,[x,.399,z],[x,1.208,z+.819],.067,.052,cut*.29)
        g.beam(m.frame,[x+.047*s,1.212,z],[x+.047*s,.423,z+.826],.073,.054,cut*.32)
        if(fine) {
          g.pipe(iron,[x-.031*s,.817,z+.417],[x+.091*s,.819,z+.417],.048,n)
          bolt(a,[x+.091*s,.819,z+.417],side(s),.027)
        }
      }
      g.box(iron,[x,.844,0],[.073,.091,3.324],cut*.41)
      // X-braces hinge at the pivots and engage in open sockets at the
      // lower edge. Slack is taken up by sliding the upper lock sideways.
      for(let j=-2;j<=2;j++){
        const z=.831*j
        g.box(iron,[x,.498,z],[.122,.206,.127],cut*.54)
        if(!fine)continue
        g.pipe(m.trim,[x,.512,z],[x,.688,z],.044,n)
        g.band(iron,[x,1.141,z],-.103,.087,.055,0,.009,n,upright)
        bearing(a,[.738*s,.506,z],side(s),.045,m.trim)
        for(const h of [.559,1.134]){
          const p:V=[.748*s,h,z]
          stamp(a,m.frame,p,side(s),clip(.137,.083,.021),.068,.006)
          pinhead(a,p,side(s),.024)
        }
        if(j===0||Math.abs(j)===2){
          for(const d of j===0?signs:[-Math.sign(j)]){
            const p:V=[x,1.359,z+.268*d]
            g.band(gasket,p,-.064,.065,.049,.036,.005,n,front)
            for(const k of signs)g.band(zinc,p,k*.063-.011,k*.063+.011,.054,.037,.004,n,front)
          }
        }
      }
      if(fine){
        g.box(m.inlay,[x,.264,.06],[.17,.124,.659],.009)
        patch(a,[.762*s,.263,.133],side(s),.214,.101)
        for(const j of [-1.36,.341,1.361]){
          const p:V=[.7475*s,.277,j]
          bleed(a,p,side(s),.072,.073,m.inlay)
        }
      }
    }
  }
}

export const trench=[
  works('trench-shield',[2.11,2.96,2.26],'Rest the knife edges on the trench floor. Spread the opposed sheets under the longitudinal wales.',[.19,.733,.753,1.326],shield,pins(.891,1.26)),
  works('temporary-footbridge',[1.58,4.68,2.34],'Span an opening up to 3 m along Z. Keep each bearing strip fully supported on intact pavement.',[.24,.941,.941,.479],crossing,
    signs.map(s=>socket(s<0?'rear-bearing':'front-bearing',[0,0,1.762*s],down))),
  works('sump-pump',[.91,1.01,1.51],'Lower the screened end into a sump. Route the discharge hose out of the cutting area.',[.424,.319,.714,.731],sump,
    [socket('inlet',[0,0,-.107],down),socket('outlet',[.143,.463,.501],Z)]),
]
