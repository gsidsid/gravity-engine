import { type V, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, cast, charcoal, clock, dark, die, gun, nickel,
  side, steel, top } from '../mobility/machining.ts'
import { docket, fleet, scale, tar } from '../mobility/fleet.ts'
import { bleed, chip, fretting, rust } from '../mobility/yardwear.ts'
import { sector } from '../mobility/sectors.ts'
import { stamp } from '../mobility/waybill.ts'
import { railEnds, turnout, siding, zinc, dog, brass, safety, sand } from './track.ts'
import { grate, handle, jacket, jade, cotton } from './stock.ts'
import { switchTrack } from './crossing.ts'
import { windhouse, separator } from './shelter.ts'

const line=-2.933
const center=-1.621
const vermilion=metal.enamel(0xa8412a)

function board(a:Yard) {
  const {g,ice,dust,fine}=a,m=jacket(a)
  const z=-2.608
  for(const d of pair){
    const x=center+d*.631
    g.box(gun,[x,.208,z],[.095,.136,2.989],.008)
    g.box(m,[x,.265,z],[.123,.042,2.934],.005)
    for(const s of pair){
      const u=z+s*1.361
      g.box(tar,[x,.022,u],[.239,.044,.286],.006)
      g.box(cast,[x,.046,u],[.224,.025,.256],.004)
      g.box(m,[x,.104,u],[.12,.137,.157],.009)
      if(fine)for(const t of pair)dog(a,[x+t*.081,.0585,u+.068*s],top,.015)
    }
    const end=z+d*1.438
    g.box(cast,[center,.268,end],[1.487,.113,.106],.007)
  }
  if(dust)grate(a,[center,.339,z],1.46,2.878,scale)
  else if(ice){
    g.box(charcoal,[center,.304,z],[1.461,.069,2.801],.021)
    for(let i=-3;i<=3;i++) {
      g.box(i===-1?zinc:steel,[center,.341,z+.39*i],[1.373,.026,.373],.007)
      if(fine)for(const k of [-1,0,1])
        g.box(dark,[center,.356,z+.39*i+.111*k],[1.271,.008,.028],.001)
    }
  } else {
    for(let i=0;i<9;i++){
      const x=center+(i-4)*.161
      const m=metal.grit([0x574940,0x4d4238,0x5b4a3e][(i*7)%3])
      g.box(m,[x,.31,z],[.155,.069,2.825],.005)
      if(fine){
        for(const d of pair) {
          dog(a,[x,.3445,z+1.377*d],top,.013)
          fretting(a,[x,.3445,z+1.196*d],top,.099,.048,5,52+i+d)
        }
        chip(a,[x,.3445,z+.42*Math.sin(i*4)],top,.091,.261,21+i)
      }
    }
  }
  // One 169 mm rise before the landing, with visible backs to the treads.
  for(const s of pair) {
    const x=center+.459*s
    g.box(gun,[x,.067,-.934],[.123,.134,.327],.009)
    g.beam(m,[x,.119,-.824],[x,.294,-1.333],.066,.072,.006)
  }
  grate(a,[center,.169,-.926],1.032,.394,cast)
  g.box(safety,[center,.147,-.723],[.997,.041,.027],.004)
  if(!fine)return
  fretting(a,[center,.151,-.7095],nose,.89,.018,22,1131)
  docket(a,[center,.268,-1.103],nose,.317,.081,'P 16')
}

// Three different linkage profiles drive the same tie bar. A slot below
// the deck clears the counterweight shaft. The brass sectors are the
// locking quadrants, with corresponding catches fixed to the handle.
function throwFrame(a:Yard) {
  const {g,fine,ice,dust,tube}=a,m=jacket(a),n=fine?19:8
  const x=ice?-1.189:dust?-1.137:-1.327
  const y=ice?.92:dust?.711:.794
  const pivot:V=[x,y,line]
  const b=side(-1)
  g.band(steel,[x,.054,line],-.024,.407,.05,0,.003,n,top)
  g.box(gun,[x,.376,line],[.493,.088,.723],.012)
  for(const s of pair){
    g.box(m,[x+.163*s,.439,line],[.115,.066,.61],.009)
    g.beam(m,[x+.162*s,.451,line-.226],[x+.12*s,y,line],.091,.076,.009)
    g.beam(cast,[x+.16*s,.444,line+.23],[x+.119*s,y,line],.076,.069,.004)
    if(fine)for(const k of pair)dog(a,[x+.163*s,.472,line+.272*k],top,.014)
  }
  g.band(gun,pivot,-.236,.216,.082,0,.005,n,b)
  g.band(steel,pivot,.16,.208,.104,.074,.006,n,b)
  g.band(brass,pivot,.211,.251,.065,0,.007,n,b)
  // Cranked link on the track side. The rod disappears through a dust
  // gaiter in the deck and down to the transverse tie bar.
  const root:V=[x+.243,y,line],toe:V=[x+.243,y-.051,line-.137]
  g.band(cast,root,-.078,.016,.103,.041,.006,n,side(1))
  g.beam(steel,root,toe,.038,.023,.004)
  g.band(brass,toe,-.027,.042,.034,0,.004,n,side(1))
  g.pipe(nickel,toe,[x+.234,.218,line-.05],.018,n)
  g.box(gun,[x+.231,.374,line-.064],[.105,.075,.146],.011)
  g.band(gun,[x+.234,.373,line-.064],-.002,.087,.05,.014,.004,n,top)
  if(fine){
    dog(a,[x+.285,y-.051,line-.137],side(1),.015)
    dog(a,[x+.259,y,line],side(1),.022)
    for(let i=0;i<6;i++){
      const f=clock(side(1),tau*(i+.5)/6)
      dog(a,at(root,f,.081,0,.016),f,.009)
    }
  }
  sector(a,cast,pivot,b,[[.138,.257],[.139,.302],[.182,.302],[.182,.254]],.242,2.897,31)
  const theta=ice?1.183:dust?.467:2.212,axis=clock(b,theta)
  const v=(r:number,u=0,d=.19)=>at(pivot,axis,r,u,d)
  const tip=dust?.894:ice?.686:1.048
  for(const w of [.318,1.571,2.815]){
    const stem=clock(b,w)
    g.beam(steel,at(pivot,stem,.056,0,.164),at(pivot,stem,.273,0,.165),.036,.038,.004)
  }
  g.beam(m,v(.031),v(tip-.107),.064,.061,.007)
  g.beam(steel,v(.21,-.046),v(tip-.102,-.034),.017,.014,.002)
  g.box(cast,v(.307,-.019),[.079,.093,.118],.008,axis)
  handle(a,v(tip-.182),v(tip),ice?dark:vermilion)
  g.box(safety,v(tip-.222),[.074,.089,.078],.009,axis)
  g.pipe(nickel,v(tip-.201,-.055),v(tip-.076,-.048),.01,n)
  if(!ice){
    g.beam(steel,v(-.057),v(-.251),.031,.041,.003)
    g.band(scale,v(-.238),-.071,.073,.117,0,.008,n,b)
    g.band(m,v(-.238),.059,.085,.089,.048,.004,n,b)
  }
  // Exposed rocker rod, foot detent and release pad.
  tube(zinc,[[x+.201,y,line],[x+.218,.553,line+.104],[x+.186,.448,line+.309]],.023,.052)
  g.beam(gun,[x-.19,.391,line+.189],[x-.378,.435,line+.391],.046,.033,.004)
  g.box(safety,[x-.371,.449,line+.398],[.184,.041,.127],.006)
  if(!fine)return
  dog(a,at(pivot,b,0,0,.251),b,.025)
  g.box(gun,v(.329,-.034,.237),[.032,.041,.044],.005,axis)
  for(let i=0;i<17;i++){
    const k=clock(b,.318+.154*i)
    g.box(i===4||i===14?vermilion:brass,at(pivot,k,.298,0,.149),[.026,.027,.018],.002,k)
  }
  for(let i=-3;i<=3;i++)g.box(gun,[x-.371+.021*i,.471,line+.398],[.008,.009,.096])
}

function flag(a:Yard) {
  const {g,fine,tube}=a
  const p:V=[-1.013,2.247,-3.736]
  const b=side(-1),v=(x:number,y:number,d=0)=>at(p,b,x,y,d)
  g.box(steel,v(0,-1.831),[.238,.217,.317],.012)
  g.beam(jade,v(.004,-1.812),v(0,.228),.134,.126,.009)
  g.beam(cast,v(0,-.194),[-1.146,.402,-3.211],.061,.056,.007)
  g.band(gun,p,-.159,.19,.16,0,.009,fine?24:9,b)
  g.band(brass,p,.149,.205,.108,.031,.006,fine?22:9,b)
  g.band(jade,p,-.193,-.136,.139,.075,.007,fine?23:9,b)
  g.band(nickel,p,-.211,-.155,.053,0,.005,fine?17:7,b)
  if(fine){
    for(let i=0;i<8;i++){
      const q=clock(side(1),i*tau/8)
      dog(a,at(p,q,.112,0,.193),q,.012)
    }
  }
  const arm=clock(b,.268)
  const t=(x:number,y:number,d=.11)=>at(p,arm,x,y,d)
  die(a,sand,t(.591,0),arm,[[-.568,-.082],[.401,-.151],[.568,-.113],[.566,.108],
    [.405,.154],[-.568,.071]],.061,.023,fine?3:1)
  for(const s of pair) {
    const end=s>0?arm:clock(side(1),-.268)
    const q=t(.594,0,s>0?.113:.046)
    g.box(vermilion,q,[.009,.564,.16],0,end)
    g.box(vermilion,at(q,end,.424*s,0),[.011,.081,.242],0,end)
    if(fine){
      chip(a,at(q,end,-.154,.037,.0045),end,.149,.048,577+s)
      fretting(a,at(q,end,.012,-.062,.0045),end,.492,.021,14,52+s)
    }
  }
  g.box(steel,v(0,.341),[.232,.306,.249],.011)
  g.box(jade,v(0,.404),[.279,.245,.308],.014)
  g.box(dark,v(0,.405,.149),[.027,.217,.169],.008,b)
  g.box(a.m.signal,v(0,.405,.165),[.013,.144,.071],.003,b)
  g.box(cast,v(0,.531,.039),[.292,.349,.028],.005,b)
  for(const s of pair) {
    g.box(gun,v(s*.162,.405),[.151,.141,.038],.004)
    g.box(s<0?a.m.signal:a.m.glow,v(s*.184,.405),[.093,.062,.013],.003)
  }
  g.box(gun,v(.015,-1.501),[.259,.311,.379],.012)
  docket(a,v(.003,-1.448,.143),b,.319,.123,'L 16')
  tube(cotton,[v(.094,-1.483),v(.173,-1.291),v(.139,-.208),v(.111,-.108)],.019,.051)
  tube(nickel,[v(-.119,-1.506),v(-.129,-.639),v(-.081,-.001)],.016,.031)
  if(fine) {
    for(let i=0;i<6;i++){
      const u=clock(b,tau*i/6)
      dog(a,at(p,u,.083,0,.205),b,.013)
    }
    for(let i=0;i<4;i++) {
      const y=-1.271+i*.273
      g.box(cast,v(0,y),[.158,.037,.314],.003)
      dog(a,v(.118,y,.079),b,.011)
      bleed(a,v(-.028,y-.017,.067),b,.131,.042,737+i)
    }
  }
  // Open cast-iron safety railing with one removable gap at the stairs.
  tube(jade,[[-2.268,.294,-1.226],[-2.269,1.256,-1.223],[-2.273,1.253,-3.948],
    [-1.206,1.248,-3.954],[-1.211,.311,-3.952]],.029,.114)
  tube(cast,[[-2.266,.853,-1.231],[-2.273,.854,-3.947],[-1.212,.842,-3.951]],.018,.074)
  for(const z of [-1.212,-2.506,-3.945]){
    g.pipe(steel,[-2.268,.264,z],[-2.269,1.251,z],.023,fine?16:7)
    g.band(gun,[-2.268,.313,z],-.055,.104,.052,0,.007,fine?16:7,top)
    if(fine)g.band(safety,[-2.269,.313,z],.708,.823,.026,.021,.002,14,top)
  }
  g.box(gun,[-2.276,.92,-1.769],[.089,.492,.83],.014)
  docket(a,[-2.219,.944,-1.769],side(1),.612,.148,'LOCK ROD')
  g.box(jade,[-2.321,.92,-1.769],[.014,.453,.791],.005)
  if(fine){
    stamp(a,[-2.328,.979,-1.776],b,'16 A',.193,sand)
    stamp(a,[-2.328,.791,-1.776],b,'LINE LOCK',.058,zinc)
    rust(a,[-2.328,1.112,-1.968],b,.224,.044,1004)
  }
}

export const points=fleet('drift-points-frame',[4.98,turnout,2.94],{
  use:'Hand-thrown 600 mm turnout set for the straight road. Keep the lever deck accessible from the exit side. The parallel siding exits 1.76 m to the right. Keep both routes clear during a throw.',
  clearance:[.51,.24,.38,.32],
  sockets:[...railEnds(turnout),...railEnds(turnout,siding,[1],'siding-')],
},a=>{
  switchTrack(a)
  board(a)
  throwFrame(a)
  if(a.ice)windhouse(a)
  else if(a.dust)separator(a)
  else flag(a)
})

