import { add, mul, sub, X, Y, Z, type Axes, type Coating, type Shell, type V } from '../../../vessel/geometry'
import { formedTube, metal, milled, press } from '../../../port/metalwork'
import type { PortTheme } from '../../../berths/reserve'
import { stamp } from '../../civic/joinery.ts'
import { alloy, carbon, forge, front, seal, sides, socketHead, steel, tau, vertical } from '../form.ts'
import { scuff, weep } from '../wear.ts'

export const x = -.221
export const pin:V = [x,1.306,-.036]
export const plumb:Axes=[Y,Z,X]
export const ledge:Axes=[[0,0,-1],[-1,0,0],Y]
export const east:Axes=[X,Y,Z]
export const west:Axes=[[-1,0,0],Y,[0,0,-1]]
export const iron=metal.satin(0x545553)
export const amber=metal.optic(0xf4aa55)
export const salt=metal.grit(0xb2ae9a)
export const boot=metal.elastic(0x1e2021)
export const black=metal.carbon(0x292b2b)
export const nickel=metal.turned(0x878578)
export const jacket=metal.enamel(0x865338)
export const face=(s:number):Axes=>s===1?front:ledge
export const bracket=(s:number):Axes=>s===1?east:west
export const glass=metal.glass(0x29343a)
export const tie=metal.cord(0x282626)
export const pilot=metal.optic(0x98cebf)
export const screws=(g:Shell,c:V,w:number,h:number,r=.006)=> {
  for(const s of sides)for(const t of sides)socketHead(g,add(c,[s*w*.5,t*h*.5,0]),Z,r)
}

// Direction is tactile as well as illuminated. Each convex stroke returns
// down the full depth, leaving a single, clean front face on the arrow.
export function chevron(g:Shell,c:V,scale:number,depth:number,mat:Coating,s=1){
  const p=(u:number,v:number,d:number):V=>[c[0]+u*scale*s,c[1]+scale*v,c[2]+s*d]
  const n:V=[0,0,s]
  const poly=[
    [-.53,.51],[-.08,.51],[.53,0],[-.08,-.51],[-.53,-.51],[.073,0],
  ]
  const a=poly.map(([u,v])=>p(u,v,depth)),b=poly.map(([u,v])=>p(u,v,0))
  g.face([a[0],a[1],a[2],a[5]],mat,n)
  g.face([a[5],a[2],a[3],a[4]],mat,n)
  for(let j=0;j<6;j++){
    const k=(j+1)%6,d=sub(a[k],a[j])
    g.face([a[j],b[j],b[k],a[k]],mat,[-d[1]*s,d[0]*s,0])
  }
}

function striker(g:Shell,at:V,fine:boolean) {
  const n=fine?48:12
  const bellows=metal.elastic(0x383736)
  milled(g,black,[x,.979,.124],.261,.354,.147,.032,.01,fine?6:1)
  milled(g,iron,[x,.979,.189],.252,.341,.046,.023,.007,fine?5:1)
  g.turn(boot,at,[
    [-.078,0],[-.078,.096],[-.061,.112],[-.051,.113],[-.046,.104],[-.046,0],
  ],n,front)
  g.turn(steel,at,[
    [-.052,.107],[-.051,.112],[-.043,.113],[-.039,.109],[-.039,.094],[-.05,.091],
  ],n,front)
  g.turn(bellows,at,[
    [-.06,.067],[-.041,.097],[-.036,.095],[-.035,.09],[-.038,.086],
    [-.039,.083],[-.03,.081],[-.028,.074],[-.032,.07],[-.031,0],
  ],n,front)
  g.turn(nickel,at,[
    [-.036,0],[-.036,.063],[-.026,.072],[-.013,.072],[-.009,.065],[-.011,.046],[-.009,0],
  ],n,front)
  chevron(g,add(at,[-.012,0,-.012]),.067,.012,black)
  g.band(amber,add(at,[0,.139,0]),-.065,-.052,.012,0,.001,n,front)
  if(!fine)return
  for(let i=0;i<6;i++){
    const a=tau*(i+.5)/6
    socketHead(g,add(at,[.101*Math.cos(a),.101*Math.sin(a),-.039]),Z,.0049)
  }
  screws(g,[x,.979,.212],.207,.303,.006)
  // Horn slots below the request switch. Drain toward the pavement.
  for(let i=-5;i<=5;i++){
    const u=x+i*.013
    g.pipe(carbon,[u,.834,.212],[u,.85,.212],.0029,6)
  }
  weep(g,[x-.104,1.126,.212],[.005,-.076,0],Z,.017)
  scuff(g,[x+.084,.854,.212],[x+.096,.913,.212],Z,.003,42)
  g.band(iron,add(at,[0,.139,0]),-.068,-.049,.017,.011,.001,22,front)
}

function paddle(g:Shell,at:V,fine:boolean){
  press(g,black,at,[
    [-.278,.257,.412,.044],[-.087,.278,.371,.032],
    [-.054,.252,.356,.025,steel],[-.043,.237,.331,.019],
    [-.043,.206,.308,.016],[-.058,.19,.303,.021,boot],
  ],fine?6:1,true)
  milled(g,boot,add(at,[0,0,-.057]),.18,.289,.036,.035,.006,fine?4:1)
  forge(g,steel,at,vertical,[
    [-.129,.066,.012,0,.04],[-.107,.08,.018,0,.031],
    [.076,.08,.019,0,.031],[.109,.076,.019,0,.032],[.123,.067,.014,0,.035],
  ],fine?36:10)
  chevron(g,add(at,[-.017,0,-.017]),.091,.017,black)
  g.box(amber,add(at,[0,.094,-.013]),[.069,.006,.006])
  if(!fine)return
  for(const s of sides){
    const x1=x+s*.11
    g.band(iron,[x1,.989,.227],-.123,.123,.013,0,.002,14,plumb)
    for(const t of sides)socketHead(g,[x1,.989+t*.133,.229],Z,.006)
  }
  for(let k=0;k<6;k++){
    const y=.897+k*.007
    g.pipe(iron,[x-.057,y,.258],[x+.057,y,.258],.0024,8)
  }
  g.pipe(nickel,[x-.105,1.068,.231],[x+.105,1.068,.231],.01,16)
}

function cam(g:Shell,at:V,fine:boolean){
  // Mechanical pull lever. A stainless Bowden cable connects the eccentric
  // to a contactor higher up, clear of the wind-driven grit line.
  const o:V=[x,1.112,.158]
  g.box(iron,[x,1.001,.095],[.241,.344,.161],.016)
  g.box(black,[x,.993,.176],[.194,.298,.029],.008)
  g.band(nickel,o,-.116,.116,.042,0,.006,fine?25:8)
  g.beam(jacket,o,[x,.934,.228],.067,.088)
  milled(g,jacket,[x,.989,.236],.186,.153,.044,.014,.006,fine?4:1)
  g.box(salt,[x,.989,.26],[.151,.118,.008],.003)
  chevron(g,add(at,[-.014,0,-.01]),.075,.01,black)
  if(!fine)return
  for(const s of sides){
    const q:V=[x+s*.11,1.112,.158]
    g.band(carbon,q,-.009,.012,.04,0,.004,20,bracket(s))
    socketHead(g,add(q,[.012*s,0,0]),[s,0,0],.017)
  }
  screws(g,[x,.989,.258],.162,.119,.004)
  weep(g,[x-.079,1.037,.258],[.001,-.077,0],Z,.006,36)
  g.box(carbon,[x,.87,.191],[.119,.041,.015])
  stamp(g,'A03',[x,.87,.1985],.023,salt,X,Y,.0009)
  formedTube(g,tie,[[x+.096,1.11,.154],[x+.139,1.168,.081],[x+.098,1.298,.033]],.009,.036,9)
}

// Nominal contact plane matches the outward face of the raised chevron.
export function request(g:Shell,theme:PortTheme,fine:boolean){
  const at:V=[x,.989,.272]
  if(theme==='ice')paddle(g,at,fine)
  else if(theme==='badlands')cam(g,at,fine)
  else striker(g,at,fine)
  if(!fine)return
  const finger:V=[x-.035,.989,theme==='alpine'?.263:theme==='ice'?.259:.264]
  for(let i=-1;i<=1;i++){
    const a=add(finger,[-.003,.013*i,0])
    g.band(alloy,a,-.006,.004,.0036,0,.001,10,front)
  }
}

// Pawl on the left, shoulder nut on the right. Hinge position stays fixed
// so the in-ground feed and the field lowering jig fit all three patterns.
export function axle(g:Shell,extent:number,fine:boolean) {
  const n=fine?36:10
  g.band(iron,pin,-extent,extent,.082,0,.009,n)
  for(const s of sides){
    const d=bracket(s)
    const hub=add(pin,[s*extent,0,0])
    g.band(seal,hub,-.044,-.015,.094,.071,.004,n,d)
    g.band(nickel,hub,-.018,.008,.091,0,.004,n,d)
    g.band(s===1?jacket:carbon,hub,.006,.031,.064,0,.009,n,d)
    g.band(black,hub,.028,.042,.036,0,.003,6,d)
    if(!fine)continue
    socketHead(g,add(hub,mul(d[0],.042)),d[0],.018)
    for(let i=0;i<6;i++){
      const p=add(hub,[s*.008,.076*Math.sin(tau*i/6),.076*Math.cos(tau*i/6)])
      socketHead(g,p,d[0],.006,steel)
    }
  }
}
