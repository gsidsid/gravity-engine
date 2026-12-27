/** Floating road shoe. The helical spreaders drive outboard from a single
 * centre reduction gear. Their shield, compression bar, tow points and
 * screed heater junction boxes can each be removed without cutting a hose. */
import { type V, X, Z, sub, mul, cross, unit, along } from '../../../vessel/geometry.ts'
import { type Stock, line, signs, steel, gasket } from '../stock.ts'
import {
  aft, bearing, bezel, bolt, brake, braid, bronzePatina, carbide, chevrons, clip,
  cubic, ferrule, flange, grease, hazard, iron, number, scuff, side,
  slip, spot, stamp, table, tag, tar, tone, vents, zinc,
} from '../precision.ts'

function screw(a:Stock,s:number) {
  const {g}=a
  const shaftY=.333, shaftZ=-2.162
  g.pipe(iron,[.063*s,shaftY,shaftZ],[1.485*s,shaftY,shaftZ],.088,14)
  // Both sides of each vane, including a continuous polished wearing edge.
  const turns=2.75, steps=a.fine?55:14
  const point=(i:number,r:number,lip:number):V=>{
    const phi=2*Math.PI*turns*i/steps
    return [s*(.156+1.196*i/steps+lip),shaftY+r*Math.cos(phi),shaftZ+r*Math.sin(phi)]
  }
  for(let i=0;i<steps;i++) {
    for (const j of signs){
      const y=.011*j
      const a=point(i,.076,y),b=point(i+1,.076,y),c=point(i+1,.213,y),d=point(i,.213,y)
      g.face([a,b,c],carbide,[s*j,0,0])
      g.face([a,c,d],carbide,[s*j,0,0])
    }
    g.face([point(i,.213,-.011),point(i+1,.213,-.011),point(i+1,.213,.011),point(i,.213,.011)],slip,
      sub(point(i,.213,0),point(i,0,0)))
  }
  for (const i of [0,steps])g.face([
    point(i,.076,-.011),point(i,.076,.011),point(i,.213,.011),point(i,.213,-.011),
  ],carbide,mul(cross(X,sub(point(i,.213,0),point(i,0,0))),i?1:-1))
}

function towArm(a:Stock,s:number) {
  const {g,m,frost,dust}=a,b=side(s)
  const axis:V=[s*1.277,1.075,-1.769], head:V=[s*1.264,.404,-2.519]
  const direction=unit(sub(head,axis)),barrel=along(axis,head)
  g.beam(m.frame,[s*.85,.561,-1.519],head,.182,.186,a.fine?.018:0)
  g.box(m.inlay,[1.264*s,.321,-2.528],[.258,.316,.293],a.fine?.031:0)
  g.box(m.frame,[1.264*s,1.073,-1.963],[.243,.283,.31],a.fine?.021:0)
  if(!a.fine){
    g.pipe(m.panel,axis,spot(axis,barrel,0,0,.628),.124,8)
    g.pipe(slip,spot(axis,barrel,0,0,.588),head,.066,8)
    g.box(m.frame,[s*1.633,.612,-2.601],[.108,.791,.248])
    return
  }
  g.turn(m.panel,axis,[[0,.048],[.171,.124],[.539,.124],[.624,.118],[.646,.056]],16,barrel)
  g.pipe(slip,spot(axis,barrel,0,0,.55),head,.063,14)
  g.band(m.trim,axis,.539,.61,.134,.113,.009,16,barrel)
  if (dust) for(let j=0;j<6;j++)
    g.band(tar,axis,.662+j*.036,.695+j*.036,.099,.059,.009,12,barrel)
  else if(frost)g.band(m.inlay,axis,.219,.492,.138,.109,.013,14,barrel)
  else g.band(m.accent,axis,.273,.339,.13,.11,0,14,barrel)
  for(const p of [head,axis]){
    g.band(m.frame,p,-.177,.163,.119,0,.01,14,b)
    bearing(a,spot(p,b,0,0,.159),b,.114,zinc)
  }
  for(const j of signs) {
    const seat=spot(axis,barrel,0,j*.107,.394)
    const q:V=[s*(1.017+j*.107),.989,-2.21]
    const elbow:V=[s*1.312,1.246+j*.064,-2.301]
    braid(a,cubic(q,[s*.953,.962,-2.467],elbow,seat),.021,j<0?gasket:iron)
    ferrule(a,q,[0,0,-1],.023)
    ferrule(a,seat,direction,.024)
    g.pipe(m.trim,[q[0],q[1],-2.069],q,.037,10)
  }
  // Outrigger depth gauge is readable from the outside, with a spring pawl
  // and the set point captured by the red locking lever.
  const gauge:V=[s*1.633,.612,-2.601]
  g.box(m.frame,gauge,[.103,.791,.248],.018)
  stamp(a,scuff,[s*1.694,.643,-2.601],b,clip(.174,.616,.028),.023,.004)
  for(let j=0;j<16;j++) {
    const wide=j%5===0
    g.box(grease,[s*1.695,.371+j*.035,-2.573+(wide?0:.026)],[.005,.007,wide?.11:.061])
  }
  g.box(m.accent,[s*1.691,.843,-2.688],[.049,.097,.141],.013)
  g.pipe(iron,[s*1.636,.804,-2.627],[s*1.636,1.067,-2.627],.043,10)
  g.pipe(slip,[s*1.537,1.066,-2.627],[s*1.697,1.066,-2.627],.027,8)
}

export function screed(a:Stock) {
  const {g,m,frost,dust}=a
  g.box(iron,[0,.317,-2.117],[.224,.428,.428],a.fine?.04:0)
  g.box(m.inlay,[0,.636,-2.087],[.317,.333,.341],a.fine?.032:0)
  g.box(m.frame,[0,.423,-2.391],[.156,.181,.417],a.fine?.014:0)
  for(const s of signs) {
    screw(a,s)
    towArm(a,s)
    const cheek:V=[s*1.542,0,0]
    stamp(a,m.panel,cheek,side(s),[
      [s*1.873,.178],[s*1.899,.473],[s*2.218,.594],
      [s*2.854,.414],[s*2.873,.117],[s*2.513,.082],
    ],.171,.021)
    if(!a.fine){
      g.box(m.frame,[s*1.46,.217,-2.612],[.439,.261,.683])
      g.box(m.panel,[s*.718,.277,-2.64],[1.056,.411,.526])
      g.box(m.frame,[s*.451,1.03,-2.167],[.383,.234,.194])
      for(const j of signs)braid(a,[[s*.451+j*.097,1.031,-2.207],[s*.457+j*.097,1.027,-2.387],
        [s*.373+j*.073,.712,-2.471],[s*.389+j*.072,.431,-2.577]],.028,gasket,5)
      continue
    }
    flange(a,[s*1.539,.334,-2.162],side(s),.176,m.inlay)
    bearing(a,[s*1.547,.334,-2.162],side(s),.102,iron)
    g.box(zinc,[s*1.467,.492,-2.131],[.062,.421,.071],.008)
    g.beam(m.trim,[s*1.467,.685,-2.131],[s*1.237,.907,-2.019],.054,.067)
    g.box(m.frame,[s*1.46,.217,-2.612],[.439,.261,.683],.021)
    bezel(a,[s*1.411,.241,-2.964],aft,.313,.124,.027,.041,.018,iron,brake)
    g.box(m.panel,[s*.718,.277,-2.64],[1.056,.37,.526],.043)
    const cover: V=[s*.689,.473,-2.638]
    stamp(a,m.inlay,cover,table,clip(.96,.418,.063),.066,.016)
    for (let j=-2;j<=2;j++)
      g.box(tone(m.tread,scuff,(j+2)*.091),[s*.693,.479,-2.637+j*.064],[.752,.033,.031],.005)
    for(const j of signs)bolt(a,[s*.689+.435*j,.475,-2.628],table,.023)
    if (frost) {
      for (const j of signs)
        line(a,bronzePatina,[[s*(.707+j*.047),.187,-2.826],[s*(.707+j*.047),.229,-2.946],
          [s*(.697+j*.381),.229,-2.946],[s*(.697+j*.381),.31,-2.801]],.022,.031)
    } else if (dust) {
      vents(a,[s*.668,.279,-2.918],aft,.899,.232,5,m.trim)
    } else {
      chevrons(a,[s*.668,.262,-2.909],aft,.903,.172,8,hazard)
    }
    // Hose bundle with a self-sealing junction centred on the toe beam.
    const supply:V=[s*.451,1.03,-2.167]
    g.box(m.frame,supply,[.383,.234,.194],.016)
    for (const j of [-1,0,1]){
      const x=s*.451+j*.097
      braid(a,cubic([x,1.03,-2.212],[x,1.145,-2.739],
        [x*.387,.693,-2.537],[s*.389+j*.072,.431,-2.577]),.023,j===1?iron:gasket)
      g.pipe(steel,[x,1.031,-2.205],[x,1.032,-2.31],.037,8)
      ferrule(a,[x,1.037,-2.311],Z,.024,j===1?m.accent:scuff)
    }
  }
  stamp(a,iron,[0,.121,-2.644],table,clip(3.382,.632,.061),.121,.019,zinc)
  g.box(slip,[0,.07,-2.947],[3.271,.092,.103],a.fine?.014:0)
  g.box(m.trim,[0,.132,-2.941],[2.747,.056,.068],a.fine?.008:0)
  g.box(iron,[0,.331,-2.637],[.52,.491,.626],a.fine?.039:0)
  if(!a.fine){
    line(a,steel,[[-1.342,1.178,-1.963],[-1.342,1.649,-1.963],[1.263,1.649,-1.963],[1.263,1.191,-1.963]],.028,.119)
    g.box(m.frame,[.477,1.418,-1.976],[.581,.362,.206])
    return
  }
  stamp(a,m.panel,[0,.334,-2.965],aft,clip(.466,.291,.041),.038,.01)
  number(a,'R12',[0,.362,-2.965],aft,.101)
  tag(a,[0,.247,-2.9667],aft,.241,'lift')
  // Safe-side handrail and the levelling console, kept above the hot box.
  line(a,steel,[[-1.342,1.178,-1.963],[-1.342,1.649,-1.963],
    [1.263,1.649,-1.963],[1.263,1.191,-1.963]],.028,.119)
  for(const x of [-.237,.832])g.pipe(m.trim,[x,1.124,-1.963],[x,1.65,-1.963],.029,8)
  g.box(m.frame,[.477,1.418,-1.976],[.581,.362,.206],.037)
  bezel(a,[.477,1.427,-2.092],aft,.481,.254,.043,.04,.026,scuff,m.glass)
  for(const s of signs) {
    const c:V=[.477+s*.144,1.423,-2.098]
    g.pipe(iron,[c[0],c[1],-2.071],c,.056,12)
    bearing(a,c,aft,.064,m.trim,12)
    g.pipe(m.signal,[c[0],c[1],-2.083],[c[0],c[1],-2.117],.013,8)
  }
  g.box(m.signal,[.477,1.453,-2.087],[.099,.024,.023])
  g.box(m.glow,[.457,1.391,-2.087],[.058,.024,.023])
}
