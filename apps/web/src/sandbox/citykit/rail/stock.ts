import { type Axes, type V, type Coating, add, mul, tau, along, sub } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, back, cast, charcoal, clock, dark, gun, nickel, rivet, screw,
  side, steel, top } from '../mobility/machining.ts'
import { ash, scale } from '../mobility/fleet.ts'
import { bleed, chip, fretting } from '../mobility/yardwear.ts'
import { blacking, bright, brass, darkRust, dog, drawY, railX, railY, redLead, zinc } from './track.ts'

export const brakeLining=metal.grit(0x51372a)
export const jade=metal.enamel(0x425c54), milk=metal.ceramic(0xd1ceba)
export const slate=metal.enamel(0x324e5d), porcelain=metal.ceramic(0xa0aaab)
export const umber=metal.enamel(0x88432b), ochre=metal.enamel(0xac7535)
export const pilot=metal.optic(0xffcc75), stopRed=metal.optic(0xfa4c35)
export const cotton=metal.cord(0x3e3b38)
export function jacket({ice,dust}:Yard) { return ice?slate:dust?umber:jade }

// Working tyre diameter measured at the top of the rail. A 5 mm lateral
// allowance at each flange keeps the 18 mm deep fillets clear of the web.
function wheel(a:Yard,z:number,s:number,r:number) {
  const {g,fine,ice,dust}=a
  const b=side(s),p:V=[s*railX,railY+r,z],n=fine?32:12
  g.turn(steel,p,[[-.048,r*.764],[-.046,r+.013],[-.041,r+.018],[-.031,r+.018],
    [-.026,r+.01],[-.023,r-.002],[-.019,r],[.03,r],[.037,r-.005],
    [.037,r*.798],[.029,r*.773],[-.048,r*.764]],n,b)
  g.band(ice?slate:dust?darkRust:gun,p,-.044,.052,r*.348,.026,.005,fine?22:8,b)
  if(ice){
    g.turn(cast,p,[[-.028,.308*r],[-.017,.671*r],[-.022,.795*r],
      [.021,.795*r],[.012,.673*r],[.034,.307*r]],n,b)
    g.band(zinc,p,.013,.028,.782*r,.684*r,.003,n,b)
  } else {
    for(let i=0;i<(fine?7:4);i++){
      const axis=clock(b,tau*i/(fine?7:4))
      g.beam(dust?scale:cast,at(p,axis,.295*r,0),at(p,axis,.805*r,.127*r),
        .114*r,dust?.032:.024,fine?.003:0)
      if(fine&&dust)g.beam(gun,at(p,axis,.412*r,.011),at(p,axis,.806*r,-.221*r),.073*r,.014,.002)
    }
    g.band(dust?umber:ash,p,-.03,.031,.81*r,.733*r,.003,n,b)
  }
  if(!fine)return
  g.band(nickel,p,.036,.039,r-.011,r-.022,.0008,n,b)
  g.band(bright,p,.046,.055,.325*r,.187*r,.002,16,b)
  for(let i=0;i<7;i++) {
    const t=clock(b,tau*(i+.5)/7)
    if(!ice)rivet(a,at(p,t,.765*r,0,.031),b,.0046,steel)
    else g.beam(zinc,at(p,t,.39*r,0,.026),at(p,t,.697*r,.008,.015),.011,.01,.002)
  }
}

// The bearing is on the outside of the wheel. Three lands on the box
// carry a sprung hanger, a sealed elastomer block or a stack of leaves.
function journal(a:Yard,p:V,s:number) {
  const {g,fine,ice,dust}=a
  const b=side(s), v=(x:number,y:number,z:number)=>at(p,b,x,y,z)
  const face=ice?zinc:dust?scale:cast, n=fine?18:8
  g.box(face,v(0,.017,0),[.08,.145,.146],fine?.012:.006,b)
  g.band(gun,p,.035,.063,.063,0,.006,n,b)
  g.turn(ice?porcelain:dust?darkRust:jade,p,[[.059,.045],[.065,.052],[.083,.042],
    [.092,.029],[.092,0]],n,b)
  if(ice) {
    g.box(charcoal,v(0,.097,0),[.087,.27,.072],.009,b)
    g.box(slate,v(0,.039,.047),[.031,.237,.064],.009,b)
  } else if(dust) {
    for(let k=0;k<(fine?3:1);k++){
      const length=.182-.036*k
      g.loft(k===1?ash:cast,[[-length,.007,.024,.003,.027],
        [-.064,.007,.024,.003,.004],[.064,.007,.024,.003,.004],
        [length,.007,.024,.003,.027]],v(0,.077+.014*k,.04),[b[1],b[2],b[0]])
    }
    for(const u of pair)g.band(darkRust,v(.181*u,.105,.031),-.036,.039,.026,0,.003,10,b)
  } else {
    for(const u of pair) {
      const point=v(.088*u,.004,.009)
      g.band(gun,point,-.028,.108,.023,0,.002,n,top)
      if(fine)for(let j=0;j<5;j++)g.band(steel,point,.012+j*.014,.022+j*.014,.029,.02,.0025,11,top)
      g.box(jade,v(.079*u,-.02,.004),[.084,.073,.032],.005,b)
    }
  }
  if(!fine)return
  for(let i=0;i<4;i++)dog(a,at(p,clock(b,(i+.5)*tau/4),.051,0,.062),b,.007)
  g.band(brass,p,.089,.1,.016,0,.002,8,b)
  bleed(a,v(.02,.003,.092),b,.01,.006,1) // vent on the outer boss
}

// Central sprung drawhead. The exposed lower wedge and pin lock to the
// corresponding socket, with no lip projecting past the steel rubbing face.
export function drawhead(a:Yard,s:number,tip:number) {
  const {g,fine,ice,dust}=a,n=fine?18:8
  const b=s>0?nose:back,p:V=[0,drawY,s*tip]
  const q=(x:number,y:number,z:number)=>at(p,b,x,y,z)
  g.band(gun,p,-.298,-.164,.089,0,.006,n,b)
  g.band(steel,p,-.177,-.048,.052,0,.003,n,b)
  g.band(ice?slate:dust?scale:jade,p,-.235,-.189,.103,.07,.006,n,b)
  g.box(cast,q(0,0,-.044),[.084,.227,.166],.019,b)
  g.box(nickel,q(0,0,-.009),[.018,.18,.118],.007,b)
  if(!fine)return
  for(let k=0;k<5;k++)g.band(k===4?steel:dark,p,-.162+.016*k,-.152+.016*k,.066,.049,.003,15,b)
  g.band(brass,q(.07,0,-.057),.075,.096,.022,0,.004,12,top)
  g.pipe(steel,q(.07,.095,-.057),q(.12,.108,-.097),.007,8)
  for(const u of pair) {
    g.box(dark,q(.101*u,-.004,-.046),[.058,.038,.05],.005,b)
    g.box(steel,q(.107*u,-.005,-.044),[.037,.037,.027],.004,b)
  }
  // Rubbing face is flush. Leave all relief on the shoulders.
  fretting(a,q(-.018,.083,-.044),top,.128,.004,7,82+s)
}

export function underframe(a:Yard,L:number,base:number,r:number) {
  const {g,fine,dust}=a
  const level=railY+r,n=fine?14:8
  const m=jacket(a), span=L/2-.236, y=level+.132
  for(const s of pair){
    const x=s*.43,z=s*base
    g.pipe(steel,[-.472,level,z],[.472,level,z],.031,n)
    for(const u of pair) {
      wheel(a,z,u,r)
      journal(a,[u*.43,level,z],u)
    }
    const b=side(s)
    g.box(m,[x,y,0],[.082,.091,2*span],fine?.005:.002)
    for(const t of pair)
      g.box(t<0?gun:cast,[x,y+.049*t,0],[.115,.016,2*span-.035],.002)
    g.box(dust?scale:gun,[0,.531,s*span],[.99,.149,.112],.009)
    g.box(m,[0,.521,s*(span+.058)],[.948,.095,.022],.005)
    drawhead(a,s,L*.5)
    if(!fine)continue
    for(const d of pair) {
      const v:V=[x,y,d*(span-.154)]
      g.box(dust?redLead:cast,v,[.091,.063,.176],.006)
      for(const k of pair)dog(a,at(v,b,.058*k,0,.0455),b,.012,steel)
      const end:V=[d*.374,.536,s*(span+.069)]
      dog(a,end,s>0?nose:back,.015)
      chip(a,[d*.299,.5,s*(span+.069)],s>0?nose:back,.113,.026,38+s+d)
    }
    fretting(a,[x+s*.041,y-.024,0],b,2*span-.65,.013,17,981+s)
    bleed(a,[x+s*.041,y+.029,.205*s],b,.043,.039,52+s)
  }
}

// Compact headlight with a spun shroud and replaceable slatted stone guard.
// Position is the centre of the lens, with 107 mm of body behind.
export function lamp(a:Yard,p:V,b:Axes,r:number,hue:Coating=pilot) {
  const {g,fine}=a,n=fine?23:9
  const q=(u:number,v:number,d:number)=>at(p,b,u*r,v*r,d*r)
  g.turn(gun,p,[[-1.58*r,0],[-1.53*r,.66*r],[-.89*r,1.08*r],[.03*r,1.079*r],[.122*r,.926*r],[0,.799*r]],n,b)
  g.band(fine?zinc:cast,p,-.28*r,-.146*r,1.16*r,.98*r,r*.039,n,b)
  g.turn(hue,p,[[-.11*r,.952*r],[0,.831*r],[.062*r,.51*r],[.076*r,0]],n,b)
  if(!fine)return
  for(let j=-1;j<=1;j++){
    const y=.425*j,half=Math.sqrt(1.062-y*y)
    g.pipe(steel,q(-half,y,.103),q(half,y,.103),.053*r,8)
  }
  for(const s of pair)rivet(a,q(0,s*.93,.111),b,.073*r,nickel)
}

export function handle(a:Yard,start:V,end:V,paint:Coating) {
  const {g,fine}=a,n=fine?14:7
  const b=along(start,end),L=Math.hypot(...sub(end,start))
  g.turn(paint,start,[[0,0],[0,.022],[.011,.024],[L-.012,.022],[L,.025],[L+.005,.016],[L+.005,0]],n,b)
  if(!fine)return
  for(let i=0;i<7;i++){
    const x=L*(.17+.116*i)
    g.band(i===0?blacking:charcoal,start,x,x+.003,.024,.021,.0008,11,b)
  }
  g.band(nickel,start,.004,.013,.026,.021,.002,12,b)
  screw(a,add(end,mul(b[0],.005)),b,.014)
}

// Open drainage mesh in a recessed frame. A low-detail grate keeps air
// between the bars, preserving views of running gear and the way below.
export function grate(a:Yard,[x,y,z]:V,w:number,d:number,paint:Coating) {
  const {g,fine}=a
  for(const s of pair){
    g.box(gun,[x+s*(w*.5-.012),y-.022,z],[.024,.044,d],fine?.003:0)
    g.box(steel,[x,y-.019,z+s*(d*.5-.012)],[w-.048,.038,.024],fine?.003:0)
  }
  const n=Math.max(3,Math.floor((d-.05)/(fine?.031:.092)))
  for(let i=0;i<n;i++) {
    const u=z+(d-.05)*((i+.5)/n-.5)
    g.box(i%7===5?ash:paint,[x,y-.018,u],[w-.044,.03,(d-.05)/n*.47])
  }
  if(fine)for(const u of [-.31,0,.31])g.box(cast,[x+w*u,y-.031,z],[.009,.018,d-.026])
}


// The inspection head is carried on a cantilever outside each leading
// wheel. Two sprung feelers per rail, each with a bare steel contact tyre.
export function feelers(a:Yard,s:number,z:number,paint:Coating) {
  const {g,fine,tube}=a
  const x=s*railX, n=fine?16:7
  g.beam(gun,[x,.488,z-.051],[x,.303,z+.029],.044,.074,.004)
  g.box(paint,[x,.298,z+.017],[.138,.069,.174],.008)
  for(const d of pair){
    const q:V=[x,railY+.044,z+.017+d*.054]
    g.band(nickel,q,-.036,.036,.044,.014,.005,fine?20:8)
    g.band(steel,q,-.064,.064,.018,0,.003,n)
    for(const k of pair) {
      g.beam(cast,[x+.051*k,.289,z+.017+.021*d],[x+.051*k,q[1],q[2]],.026,.018,.002)
      if(fine)dog(a,at(q,side(k),0,0,.064),side(k),.011)
    }
  }
  tube(cotton,[[x+.049*s,.312,z],[x+.118*s,.339,z-.023],[x+.119*s,.465,z-.087]],.01,.034)
  if(!fine)return
  g.box(dark,[x,.297,z+.102],[.108,.045,.012],.003)
  g.box(a.m.signal,[x,.297,z+.108],[.067,.01,.002])
  for(const t of pair)dog(a,[x+.046*t,.3325,z+.047],top,.0085)
}

