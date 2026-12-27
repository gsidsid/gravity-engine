/** Overheight stops. The door header is constant. Flexible strike flags,
 * a heated optical receiver and a tethered impact rail each occupy the
 * same clear zone below the joist. */
import { type V, add, roll } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, upright, across, line, oil, gasket } from '../stock.ts'
import {
  aft,bearing,bezel,bolt,braid,clip,cubic,ferrule,
  iron,pinhead,scuff,side,slip,spot,stamp,tone,vents,zinc,
} from '../precision.ts'
import { bitumen,bleed,bluing,rust,salt,tangent } from '../aging.ts'
import { tendon } from './pressure.ts'
import { plate } from './build.ts'

export function limiter(a:Stock) {
  const {g,m,fine,cut,facets:n}=a
  for(const s of signs){
    const x=1.417*s
    plate(a,x,0,.378,.51)
    g.box(iron,[x,4.338,.021],[.149,.371,.292],cut)
    g.band(m.trim,[x,4.286,.024],-.129,.151,.148,0,.014,n,front)
    if(fine) {
      bearing(a,[x,4.286,.172],front,.097,m.frame)
      g.band(iron,[x,4.286,0],-.161,-.101,.117,0,.009,n,front)
      pinhead(a,[x,4.286,-.161],aft,.051)
      for(const j of signs){
        const q:V=[x+.076*j,4.331,-.043]
        g.box(bluing,q,[.049,.234,.127],.009)
        bolt(a,add(q,[.0245*j,.064,-.013]),side(j),.023)
      }
    }
  }
  if(a.frost)scanner(a)
  else if(a.dust)rail(a)
  else flags(a)
}

function flags(a:Stock){
  const {g,m,fine,cut,facets:n}=a
  g.pipe(iron,[-1.533,4.284,0],[1.535,4.284,0],.079,n)
  for(let i=-4;i<=4;i++){
    const x=i*.279,c:V=[x,4.284,0]
    const angles=[.041,.169,.134,.046,.092,.214,.07,.068,.163]
    const t=angles[i+4],axis=roll(-t),b:[V,V,V]=[axis[2],axis[0],axis[1]]
    const at=(u:number,h:number,d:number)=>spot(c,b,u,h,d)
    // Each leaf swings separately. A taller hollow knuckle protects the
    // narrow return arm from lateral shear during a glancing strike.
    g.band(zinc,c,-.089,.089,.109,.067,.011,n,across)
    g.beam(iron,at(0,-.067,0),at(0,-.419,0),.079,.047,cut*.39)
    const p=at(0,-.575,.031)
    stamp(a,i===3?m.inlay:m.tread,p,b,clip(.213,.471,[.028,.043,.022,.022]),.078,.011)
    const toe=at(0,-.755,.046)
    stamp(a,iron,toe,b,clip(.226,.129,[.037,.044,.012,.011]),.088,.011)
    stamp(a,i%2===0?scuff:tone(m.accent,bluing,.29),at(0,-.622,.041),b,
      clip(.153,.123,[.049,.009,.046,.009]),.026,.006)
    if(!fine)continue
    for(const s of signs){
      g.band(iron,c,.088*s-.026,.088*s+.027,.117,.093,.007,n,across)
      pinhead(a,spot(toe,b,.053*s,.029),b,.014)
    }
    g.band(bluing,at(0,-.36,0),-.079,.083,.056,0,.007,n,across)
    g.box(zinc,at(0,-.431,.019),[.141,.087,.063],.009,axis)
    bolt(a,at(0,-.431,.0505),b,.022)
    // Wear is concentrated near the loaded edge and the upper joint.
    if(i!==3){
      const h=i===1||i===-3?.047:.025
      stamp(a,i===0?scuff:rust,spot(toe,b,-.025,-.037,.002),b,[
        [-.056,-.012],[.034,-.017],[.097,-.009],[.054,h*.56],[-.021,h*.367],
      ],.004,.001)
    }
    if(i%3===0)bleed(a,at(0,-.426,.031),b,.036,.117,m.tread)
  }
  if(fine)for(const s of signs){
    const p:V=[1.209*s,4.288,-.104]
    g.box(iron,p,[.298,.191,.17],.014)
    stamp(a,m.inlay,add(p,[0,.009,-.097]),aft,clip(.247,.124,.018),.042,.008)
    for(const j of signs)bolt(a,add(p,[.081*j,.013,-.097]),aft,.016)
    line(a,gasket,[[1.143*s,4.284,-.141],[1.102*s,4.404,-.164],[1.332*s,4.473,-.082]],.017,.061)
  }
}

function scanner(a:Stock){
  const {g,m,fine,cut,facets:n}=a
  g.box(iron,[0,4.291,-.071],[3.119,.183,.263],cut)
  for(const s of signs){
    const x=1.378*s,b=side(-s)
    g.beam(m.inlay,[x,4.322,0],[1.634*s,3.659,.038],.186,.199,cut)
    const q:V=[1.627*s,3.658,.027]
    g.box(m.panel,q,[.314,.482,.347],cut)
    g.band(iron,q,-.204,.214,.123,0,.019,n,across)
    g.band(m.glass,q,.186,.238,.083,0,.007,n,b)
    g.band(bluing,q,.198,.254,.114,.076,.008,n,b)
    if(fine){
      const p=add(q,[0,.049,.186])
      stamp(a,iron,p,front,clip(.237,.211,[.023,.052,.024,.029]),.049,.009)
      bezel(a,add(p,[0,.017,.014]),front,.166,.078,.019,.027,.008,zinc,m.glass)
      for(const j of signs)pinhead(a,add(p,[.064*j,-.061,0]),front,.014)
      g.box(m.signal,add(q,[0,-.117,.174]),[.072,.019,.021])
      g.band(zinc,q,.189,.212,.136,.104,.006,n,b)
      g.band(iron,q,.231,.257,.074,.067,.003,n,b)
      g.band(m.signal,q,.233,.241,.026,0,.003,n,b)
      stamp(a,m.inlay,add(q,[0,.042,-.187]),aft,clip(.238,.299,.038),.071,.009)
      vents(a,add(q,[0,.079,-.192]),aft,.161,.118,4,m.trim)
      bleed(a,add(q,[.097*s,.129,-.187]),aft,.029,.211,m.inlay,salt)
      const tip:V=[1.582*s,3.8,-.108]
      braid(a,cubic(tip,[1.61*s,4.081,-.221],[1.552*s,4.177,-.201],[1.43*s,4.271,-.083]),.024,gasket)
      ferrule(a,[1.591*s,3.896,-.145],[0,.882,-.342],.029)
    }
  }
  // Recessed downward depth cells cover the near field at curb height.
  for(let i=-3;i<=3;i++) {
    const x=i*.326,p:V=[x,4.22,.036]
    g.box(m.inlay,p,[.289,.207,.118],cut)
    g.box(m.trim,[x,4.119,.047],[.196,.037,.113],cut*.28)
    if(fine){
      const q:V=[x,4.191,.101]
      stamp(a,m.frame,q,front,clip(.233,.083,.013),.018,.005)
      for(const s of signs) {
        pinhead(a,add(q,[.083*s,0,0]),front,.013)
        g.band(iron,[x+.049*s,4.091,.045],-.019,.017,.039,0,.004,n,upright)
        g.band(m.glass,[x+.049*s,4.073,.045],-.011,.009,.031,0,.003,n,upright)
      }
    }
  }
}


function rail(a:Stock){
  const {g,m,fine,cut}=a,n=fine?24:10
  const p:V=[0,3.586,0]
  for(const s of signs){
    const lower:V=[1.307*s,3.639,0],upper:V=[1.419*s,4.284,0]
    tendon(a,lower,upper,.021)
    g.band(iron,[1.307*s,3.603,0],-.093,.096,.127,0,.017,n,across)
    g.box(bluing,[1.307*s,3.718,0],[.107,.182,.127],cut*.52)
    g.band(oil,[1.501*s,3.586,0],-.087,.091,.122,.064,.009,n,across)
    g.band(bluing,p,1.572,1.648,.093,0,.009,n,side(s))
    if(fine){
      g.box(iron,[1.362*s,3.966,0],[.094,.227,.079],.011)
      g.pipe(slip,[1.344*s,3.852,0],[1.391*s,4.093,0],.041,n)
      for(const j of signs)pinhead(a,[1.362*s,3.966+.062*j,.0395],front,.017)
      bearing(a,[1.307*s,3.742,.064],front,.039,m.trim)
      g.pipe(scuff,[1.543*s,3.585,-.089],[1.543*s,3.585,.119],.019,8)
      g.band(iron,p,1.64,1.667,.076,.03,.004,n,side(s))
      bolt(a,[1.648*s,3.586,0],side(s),.039)
    }
  }
  g.pipe(m.tread,[-1.608,3.586,0],[1.609,3.586,0],.089,n)
  for(let i=-4;i<=4;i++){
    const c:V=[.316*i,3.586,0]
    const paint=i===1?bluing:i%2===0?zinc:tone(m.accent,m.tread,.33)
    g.band(paint,c,-.133,.14,.095,.067,.006,n,across)
    if(!fine)continue
    // Pulled flats and dragged rub marks stop at the edges of each
    // sacrificial sleeve, with the heaviest scars at trailer roof height.
    for(const k of [6,7,8]){
      const land=tangent(c,across,.095,n,k)
      const d=Math.min(.017,.006+.002*Math.abs(i+k-8))
      stamp(a,k%2?rust:scuff,spot(land.c,land.axes,-.001,.003,.002),land.axes,[
        [-.005,-.093],[-.003,.082],[.003,.117],[d*.55,.046],[.002,-.086],
      ],.004,.0007)
    }
    g.band(bitumen,c,-.146,-.118,.106,.084,.004,n,across)
  }
}

