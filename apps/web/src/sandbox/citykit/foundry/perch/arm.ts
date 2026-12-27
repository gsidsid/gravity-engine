import type { PortTheme } from '../../../berths/reserve'
import { metal, milled, press } from '../../../port/metalwork'
import { type V, type Shell, type Axes, X, Y, Z, cross, sub } from '../../../vessel/geometry'
import { stamp } from '../../civic/joinery.ts'
import { alloy, bezier, carbon, forge, front, mercury, seal, shade, sides, socketHead, steel, strand, tau, vertical } from '../form.ts'
import { coating } from './chassis.ts'
import { middle, onSeat } from './seat.ts'

const wool = metal.grit(0x393f40)
const tag = metal.ceramic(0xc4c3ba)
const graphite = metal.elastic(0x1c2226)
const bronze = metal.satin(0x9f8461)
const light = metal.optic(0x96c8bd)
const verticalPad:Axes=[Y,Z,X]
const hub:V=[.398,0,.111]

function hinge(g:Shell,theme:PortTheme,fine:boolean) {
  // The tray is replaceable. Its forged link bolts into a pivot that is
  // carried across both spring ribs rather than through the seat material.
  const m=coating(theme),n=fine?28:10
  const a=onSeat(7.26,0,-.084)
  const c:V=[.277,.373,-.117]
  g.beam(carbon,[middle-.159,a[1],a[2]],[.209,a[1],a[2]],.049,.065)
  g.beam(steel,[.177,a[1],a[2]],c,.051,.074)
  g.band(m,c,-.065,.057,.065,0,.006,n)
  g.band(seal,c,.055,.062,.059,0,.002,n)
  g.band(steel,c,.059,.068,.046,0,.003,n)
  g.band(carbon,c,.067,.069,.032,0,0,n)
  forge(g,m,hub,vertical,[
    [.36,.028,.048,-.12,.219],[.403,.037,.055,-.113,.228],
    [.456,.035,.049,-.086,.238],[.523,.026,.039,-.044,.245],
    [.603,.026,.043,-.017,.219],[.645,.038,.063,-.012,.173],
    [.679,.066,.079,-.006,.128],[.695,.083,.094,-.005,.103],
  ],fine?24:8,(i,k)=>shade(m,.951+.026*Math.sin(k+.43*i)+.01*i))
  if (!fine) return
  socketHead(g,[.346,.373,-.117],X,.024,bronze)
  const track=bezier([.302,.385,-.136],[.342,.46,-.157],[.376,.587,-.219],[.393,.687,-.025],23)
  strand(g,metal.cord(0x25272a),track,.008,10)
  g.pipe(steel,[.393,.655,-.058],[.393,.688,-.028],.016,12)
  for (const s of sides){
    const x=.348+s*.004
    socketHead(g,[x-.009,.373+s*.047,-.119],X,.006)
    const runner=bezier([.292+s*.011,.398,-.094],[.34+s*.014,.458,-.085],
      [.356+s*.012,.551,-.106],[.391+s*.009,.651,-.009],22)
    strand(g,alloy,runner,.0036,7)
  }
  // Cloth-bound feeder enters the pivot through a compression boot.
  const entry:V=[.211,.352,-.162]
  g.pipe(seal,entry,[.245,.357,-.135],.017,14,.019)
  g.pipe(bronze,[.215,.353,-.158],[.229,.356,-.147],.02,12)
}

function receptacle(g:Shell,x:number){
  // Lip, folded socket, nickel-silver contact tongue and five contacts.
  const at:V=[x,.704,.322]
  press(g,alloy,at,[
    [-.004,.025,.013,.005],[.0007,.025,.013,.005],
    [.0019,.023,.011,.004],[.0019,.02,.008,.0036],
    [-.003,.019,.007,.003,graphite],
  ],4)
  milled(g,seal,[x,.704,.32],.0199,.0085,.003,.0035,.0005,3)
  g.box(steel,[x,.704,.3217],[.014,.0018,.0021],.00045)
  for(let j=-2;j<=2;j++)g.box(bronze,[x+j*.0023,.7043,.3227],[.0013,.0006,.0007])
}

function bank(g: Shell, fine:boolean){
  const x=.398
  if(!fine){
    g.box(seal,[x,.705,.306],[.153,.033,.031],.005)
    g.box(light,[x+.047,.705,.322],[.028,.006,.002])
    return
  }
  milled(g,carbon,[x,.704,.305],.174,.043,.03,.014,.004,4)
  milled(g,graphite,[x,.704,.32],.146,.035,.0027,.012,.0008,4)
  for(const s of sides)socketHead(g,[x+.078*s,.704,.32],Z,.0044,steel)
  for(const u of [-.046,-.012])receptacle(g,x+u)
  g.band(mercury,[x+.05,.704,0],.32,.323,.009,0,.0004,16,front)
  g.band(light,[x+.05,.704,0],.322,.3238,.005,0,.0005,16,front)
  stamp(g,'C2',[x+.02,.704,.3213],.011,tag,X,Y,.00063)
}

// Flush conductive inlay. Its face is level with the handset bearing
// ring. The recessed elastomer around it takes the skid load.
function chargingMark(g:Shell, fine:boolean){
  const mark=metal.grit(0xa9a897)
  const v=(x:number,z:number,y=.738):V=>[hub[0]+x,y,hub[2]+z]
  // The zigzag has two reflex corners. Lay the three bands as convex
  // polygons to keep the normals constant across the actual part.
  const A=v(-.002,-.036),B=v(.014,-.036),C=v(.002,-.004),D=v(.022,-.007),
    E=v(-.014,.036),F=v(-.003,.003),G=v(-.021,.006)
  g.face([A,B,C,G],mark,Y)
  g.face([G,C,D,F],mark,Y)
  g.face([F,D,E],mark,Y)
  const path=[A,B,C,D,E,F,G]
  for(let i=0;i<path.length;i++){
    const a=path[i],b=path[(i+1)%path.length]
    g.face([a,b,[b[0],.7367,b[2]],[a[0],.7367,a[2]]],graphite,cross(Y,sub(b,a)))
  }
  if(!fine)return
  for(const s of sides)for(let i=0;i<2;i++){
    const r=.029+i*.01
    const angle=s>0?1.571:4.712
    g.turn(i?steel:wool,hub,[[.7365,r+.003],[.7379,r+.003],[.7379,r],[.7365,r]],
      18,verticalPad,angle-.722,angle+.722)
  }
}

/** A flat inductive charger and two wired outlets. */
export function induction(g: Shell, fine:boolean, grips=true){
  const n=fine?56:14,up=verticalPad
  g.turn(steel,hub,[
    [.727,.104],[.733,.107],[.735,.105],[.735,.097],[.731,.094],[.73,.094],
  ],n,up)
  g.turn(seal,hub,[
    [.729,0],[.729,.096],[.733,.096],[.737,.094],[.738,.088],[.738,.054],[.7369,.052],[.7369,0],
  ],n,up)
  chargingMark(g,fine)
  if(!fine){
    g.band(light,hub,.7333,.7354,.102,.099,0,n,up)
    return
  }
  // A narrow white charging ring delineates the coil. Its gaps retain a
  // physical termination rather than wrapping round into a solid superimposed disc.
  for(let i=0;i<3;i++){
    const a=.26+i*tau/3,b=a+tau/3-.17
    g.turn(i?bronze:light,hub,[[.734,.103],[.7358,.103],[.7358,.099],[.734,.099]],
      18,up,a,b)
  }
  for(let i=0;i<24;i++){
    const a=tau*i/24
    const from:V=[hub[0]+Math.sin(a)*.092,.736,hub[2]+Math.cos(a)*.092]
    const to:V=[hub[0]+Math.sin(a)*.095,.734,hub[2]+Math.cos(a)*.095]
    g.beam(wool,from,to,.0012,i%3?.0016:.0031)
  }
  if(grips)for(const s of sides){
    const z=hub[2]+s*.15
    g.box(graphite,[.398,.73,z],[.134,.006,.028],.002)
    for(let k=-7;k<=7;k++){
      const x=.398+.0081*k
      g.pipe(wool,[x,.732,z-.01],[x,.733,z+.01],.0015,6)
    }
  }
}

export function tray(g: Shell, theme: PortTheme, fine:boolean){
  hinge(g,theme,fine)
  const n=fine?48:12
  // Continuous bead on a cast drip edge. Both die halves share the
  // gasket channel but are separated by its compressed black cross-section.
  forge(g,carbon,hub,vertical,[
    [.663,.067,.112,0,.038,2.58],[.671,.096,.162,0,.022,2.92],
    [.685,.122,.192,0,.01,3.43],[.7,.133,.202,0,.006,3.88],
    [.708,.135,.204,0,.005,3.88],
  ],n)
  forge(g,seal,hub,vertical,[[.707,.132,.2,0,.005,3.91],[.715,.134,.201,0,.005,3.91]],n)
  forge(g,steel,hub,vertical,[
    [.712,.134,.202,0,.005,3.92],[.714,.137,.205,0,.005,3.97],
    [.723,.137,.205,0,.005,3.97],[.728,.131,.199,0,.005,3.87],
    [.73,.127,.195,0,.005,3.78],
  ],n)
  induction(g,fine)
  bank(g,fine)
  if(!fine)return
  for(const s of sides)for(const t of sides){
    const at:V=[.398+s*.105,.73,.105+t*.123]
    socketHead(g,at,Y,.0047)
  }
  const label:V=[.398,.73,.287]
  g.box(blackInk,label,[.119,.001,.016])
  stamp(g,'AC12',[.396,.7305,.287],.01,tag,X,[0,0,-1],.00054)
  const indicator:V=[.398,.73,-.07]
  g.box(blackInk,indicator,[.074,.001,.011])
  for(let j=0;j<6;j++) g.box(j<4?light:steel,[.373+j*.01,.7307,-.07],[.006,.00068,.005])
  // Edge protection is a separate screw-on rub strip. The two hidden
  // return bends can be removed independently of the induction coil.
  const rub=bezier([.5,.717,-.042],[.543,.72,.02],[.543,.721,.216],[.503,.715,.259],26)
  strand(g,bronze,rub,.0055,8)
}
const blackInk=metal.grit(0x232a2b)
