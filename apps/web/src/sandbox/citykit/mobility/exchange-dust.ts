import { type V,type Axes,tau,X } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair,wire } from './coachwork.ts'
import { at,back,brass,cast,charcoal,clock,dark,die,gun,ivory,nickel,oxide,
  rect,rivet,screw,shade,side,steel,top } from './machining.ts'
import { fretting,bleed } from './yardwear.ts'
import { skin } from './sectors.ts'
import { gauge,stamp } from './waybill.ts'

const patina=metal.satin(0x735641), ash=metal.grit(0x594f41), high=metal.cord(0x705d46)
const low=metal.cord(0x413d37), tint=metal.enamel(0x473e35), mesh=metal.carbon(0x252526)
const eye:V=[-.793,1.202,-.58]

// A passively aspirated charging cabinet behind the windward slot.
// Dust falls down the cone into a detachable tap-off jar. The sheet
// winding drum and the air intake share a mast and a set of clamps.
function separator(a:Yard) {
  const {g,m,fine,tube}=a
  const p:V=[-.744,.468,-.538]
  g.turn(tint,p,[[-.278,0],[-.273,.038],[-.151,.045],[-.017,.107],[.22,.111],
    [.24,.097],[.251,.063],[.246,.041]],fine?26:8,top)
  g.pipe(gun,[-.744,.69,-.538],[-.744,1.095,-.538],.042,fine?18:7)
  g.turn(steel,p,[[.464,.03],[.477,.056],[.49,.087],[.513,.091],[.514,.082],
    [.511,.044],[.56,.036]],fine?24:9,top)
  g.box(mesh,[-.599,.668,-.569],[.325,.182,.184],fine?.019:.005)
  g.box(patina,[-.404,.687,-.569],[.16,.215,.27],fine?.014:.006)
  tube(nickel,[[-.342,.663,-.476],[-.28,.785,-.48],[-.194,.844,-.543],[-.06,.838,-.553]],.031,.058)
  if(!fine)return
  for(const y of [-.212,-.01,.17,.226,.454]) {
    const r=y<-.02?.046:y<.24?.112:.044
    g.band(y<0?m.trim:steel,p,y-.013,y+.014,r+.009,r-.017,.002,22,top)
  }
  for(let j=0;j<17;j++) {
    const q=clock(top,tau*j/17)
    g.beam(j%3?cast:patina,at(p,q,.105,0,.005),at(p,q,.111,.02,.18),.009,.013,.001)
  }
  g.turn(charcoal,p,[[.544,.032],[.554,.036],[.619,.037],[.636,.029],[.642,0]],18,top)
  for(let i=0;i<4;i++)g.band(steel,p,.552+i*.017,.561+i*.017,.043,.034,.001,18,top)
  g.box(steel,[-.413,.753,-.433],[.113,.034,.014],.002)
  stamp(a,[-.413,.753,-.426],nose,'D3',.021,dark)
  for(let i=0;i<7;i++){
    const y=.597+i*.019
    g.box(y<.621?cast:shade,[-.413,y,-.434],[.123,.009,.01],.001)
  }
  g.box(oxide,[-.408,.685,-.703],[.088,.083,.011],.005)
  stamp(a,[-.408,.685,-.7085],back,'AIR',.023,ivory)
  for(const d of pair) {
    g.pipe(steel,[-.842,.706+d*.041,-.539],[-.778,.706+d*.041,-.575],.018,12)
    g.pipe(cast,[-.811,.68+d*.039,-.58],[-.402,.68+d*.039,-.591],.013,12)
  }
  tube(wire,[[-.389,.719,-.658],[-.32,.409,-.673],[-.294,.203,-.576],
    [-.393,.156,-.544]],.011,.046)
}

// The asymmetrical membrane is a doubly curved strip with individual
// spring-loaded selvedges. The steel links carry all reaction forces
// behind the jaws or outboard of the folded steering links.
function tarpaulin(a:Yard) {
  const {g,m,tube,fine}=a
  const sail=(u:number,v:number):V=>{
    const bow=4*u*(1-u),droop=4*v*(1-v)
    return [-.797+1.604*u+.017*v,
      1.236-.094*u+(u-.4)*.165*v-.049*bow-.028*droop+
        .006*bow*Math.sin(v*12+u*18),.348+.116*u-.937*v-.086*bow*(1-v)]
  }
  skin(a,high,low,sail,27,13,.008)
  for(let j=0;j<(fine?7:2);j++) {
    const u=j/(fine?6:1)
    const pts=Array.from({length:fine?10:5},(_,i)=>sail(u,i/(fine?9:4)))
    tube(j===0||j===6?mesh:ash,pts,fine?.006:.01,.018)
  }
  for(const s of pair) {
    const u=s<0?0:1,x=s*.812
    const fore=sail(u,0),aft=sail(u,1)
    tube(steel,[[x,.079,-.605],[x,.856,-.603],aft,fore],.026,.067)
    const link:V=[x,.778,-.537]
    g.beam(patina,link,fore,.026,.036,fine?.005:0)
    g.pipe(steel,[x,.578,-.603],[x,.893,-.437],.021,fine?12:6)
    g.box(mesh,[x,.199,-.6],[.093,.211,.117],fine?.009:0)
    if(!fine)continue
    for(const t of [fore,aft]) {
      g.pipe(tint,at(t,side(s),0,0,-.014),at(t,side(s),0,0,.055),.036,14)
      screw(a,at(t,side(s),0,0,.055),side(s),.022)
    }
    for(let i=0;i<4;i++){
      const y=.428+i*.144
      g.band(steel,[x,y,-.605],-.017,.018,.036,.021,.001,14,top)
    }
    g.pipe(m.trim,[x,.916,-.538],[x,1.077,-.557],.028,12)
    tube(wire,[[x,.813,-.555],[x,.94,-.514],[x,1.119,-.443],
      [fore[0],fore[1]-.012,fore[2]-.217],fore],.005,.041)
  }
  for(const v of [0,1]) {
    const edge=Array.from({length:18},(_,i)=>sail(i/17,v))
    tube(fine?shade:gun,edge,.012,.023)
    if(fine) for(let i=1;i<17;i++) {
      const p=edge[i]
      g.pipe(brass,p,[p[0]+.016,p[1],p[2]],.014,9)
      rivet(a,p,top,.007)
    }
  }
  if(!fine)return
  // The front patch has been folded over a split and stitched through both
  // layers. Stay inside the sheet boundaries even on the lifted corners.
  const patch=(u:number,v:number):V=>{
    const p=sail(.716+.22*u,.019+.433*v)
    return [p[0],p[1]+.004,p[2]]
  }
  skin(a,mesh,low,patch,9,6,.008)
  for(let i=0;i<9;i++)rivet(a,patch(.06+.107*i,.097),top,.0055)
  const c:V=[eye[0],1.08,eye[2]]
  g.band(steel,c,-.061,.06,.065,.028,.003,16,side(1))
  g.band(shade,c,-.079,-.051,.081,.034,.004,22,side(1))
  g.band(m.accent,c,-.085,-.075,.064,.041,.001,16,side(1))
  g.pipe(nickel,[-.899,1.08,-.58],[-.74,1.08,-.58],.019,12)
}

function toll(a:Yard) {
  const {g,m,tube,fine}=a
  g.loft(mesh,[[.088,.118,.124,.021,-.509],[.611,.101,.112,.019,-.534],
    [.844,.169,.111,.016,-.431],[1.018,.126,.101,.017,-.396]],
    [0,0,0],[[0,1,0],[0,0,1],[1,0,0]])
  const b:Axes=[[0,.28,.96],X,[0,.96,-.28]]
  const p:V=[0,.918,-.231]
  const pos=(x:number,y:number,z=0)=>at(p,b,x,y,z)
  g.box(patina,pos(0,0,-.063),[.162,.308,.273],fine?.015:.004,b)
  gauge(a,pos(-.05,.027,.034),b,.08)
  g.box(dark,pos(.091,.013,.021),[.037,.083,.193],.003,b)
  g.box(m.accent,pos(.089,.039,.041),[.008,.036,.051],.002,b)
  for(const s of pair) {
    tube(steel,[[s*.191,.061,-.51],[s*.171,.723,-.51],[s*.173,1.032,-.223],[s*.119,1.035,-.206]],.014,.049)
  }
  g.box(tint,[0,.562,-.404],[.244,.309,.121],fine?.009:.003)
  g.box(steel,[0,.574,-.343],[.199,.166,.017],.005)
  if(!fine)return
  stamp(a,pos(.088,-.033,.0395),b,'PAY',.019,m.glow)
  g.box(mesh,pos(-.047,-.09,.031),[.03,.131,.035],.002,b)
  stamp(a,pos(-.047,-.09,.046),b,'TRIP',.02,ivory)
  die(a,gun,[0,.647,-.331],nose,rect(.176,.046),.013,.005)
  stamp(a,[0,.647,-.331],nose,'15 MIN',.021,ivory)
  for(let i=-3;i<=3;i++)g.box(shade,[i*.024,.555,-.336],[.016,.089,.018],.002)
  fretting(a,[0,.506,-.3345],nose,.172,.009,10,13)
  bleed(a,[.091,.598,-.3345],nose,.063,.009,141)
  for(const s of pair) {
    g.box(m.frame,[s*.106,.396,-.414],[.048,.073,.076],.005)
    a.tube(charcoal,[[s*.091,.383,-.386],[s*.12,.316,-.357],[s*.14,.206,-.409],[s*.127,.089,-.545]],.009,.047)
  }
}

export function dustExchange(a:Yard) {
  tarpaulin(a)
  toll(a)
  separator(a)
  a.g.beam(gun,[-.809,.287,-.6],[.812,.287,-.6],.086,.061,a.fine?.009:0)
}
