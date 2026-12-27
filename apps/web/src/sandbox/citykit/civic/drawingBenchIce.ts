import { metal } from '../../port/metalwork'
import { type V } from '../../vessel/geometry'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, back, cast, clock, dark, die, gun, ivory, nickel, rect, rivet, screw,
  shell, side, steel, top, type XY } from '../mobility/machining.ts'
import { gauge, stamp } from '../mobility/waybill.ts'
import { bleed, chip, fretting } from '../mobility/yardwear.ts'
import { cable, cord } from './joinery.ts'
import { drawingSurface, scale, trace } from './drawingBenchTools.ts'

const basalt=metal.carbon(0x273948), blue=metal.enamel(0x31556e)
const silicone=metal.elastic(0xe17c3b), frost=metal.ceramic(0xd7dedb)
const cold=metal.optic(0x69cde4), glass=metal.glass(0x18374b)
const fluor=metal.optic(0xc9f2ff), graphite=metal.grit(0x60777c)

// The ribs run across each runner. The flared monocoque leaves two
// service recesses for the feed and return from the warming circuit.
function sled(a:Yard,s:number) {
  const {g,m,n,fine,tube}=a,x=1.8*s,k=fine?4:1
  die(a,dark,[x,.083,-.018],top,rect(.595,1.344),.083,.173,k)
  die(a,blue,[x,.126,-.017],top,rect(.643,1.398),.064,.198,k)
  die(a,frost,[x,.159,-.037],top,rect(.608,1.338),.049,.184,k)
  shell(a,m.panel,[x,0,0],top,[
    [.14,.279,.555,0,.021,.47],[.207,.255,.461,0,.042,.45],
    [.309,.218,.269,s*.017,.131,.58],[.622,.194,.211,s*.064,.201,.57],
    [.726,.251,.46,s*.014,.089,.47],[.777,.267,.573,0,.031,.51],
  ],fine?28:12)
  g.box(basalt,[x,.742,-.034],[.626,.079,1.361],.017)
  const cheek=side(s)
  die(a,blue,[s*2.062,.444,-.156],cheek,rect(.349,.402),.088,.095,k)
  die(a,basalt,[s*2.075,.452,-.159],cheek,rect(.262,.303),.03,.078,k)
  for(let i=0;i<6;i++) {
    const y=.349+i*.041
    g.box(i===4?m.accent:steel,[s*2.078,y,-.159],[.021,.015,.195],.004)
  }
  for(const t of pair) {
    const u=x+t*.128
    tube(t<0?m.tread:silicone,[[u,.699,.058],[u,.612,.19],[u,.299,.242],[u,.171,.376]],.048,.079)
    g.band(steel,[u,.127,.356],-.011,.097,.069,0,.011,n,top)
    g.band(basalt,[u,.654,.129],-.048,.071,.076,0,.008,n,top)
    if(fine)for(const i of [0,1])screw(a,[x+t*.174,.159,i?.525:-.571],top,.034)
  }
  if(fine) {
    for(let i=0;i<7;i++)g.box(blue,[x,.162,.469+.019*i],[.254,.019,.011],.003)
    for(const t of pair) {
      rivet(a,[s*2.062,.448+.153*t,-.156],cheek,.016)
      screw(a,[s*2.1215,.094,.391*t],cheek,.029)
    }
    fretting(a,[x,.126,.645],top,.196,.013,10,37+s)
    chip(a,[s*2.062,.327,-.069],cheek,.062,.038,98+s)
  }
}

// Heated air returns through a finned exchanger under the writing bed.
// The breather and pressure tap sit on the outside of the left plenum.
function exchanger(a:Yard) {
  const {g,m,n,fine,tube}=a,k=fine?3:1
  die(a,basalt,[-.29,.547,-.373],nose,rect(1.773,.297),.311,.058,k)
  for(const s of pair) {
    const x=-.29+s*.821
    die(a,m.frame,[x,.533,-.346],nose,rect(.234,.376),.339,.062,k)
    g.pipe(nickel,[x,.413,-.444],[x,.786,-.444],.062,n)
    tube(blue,[[x,.444,-.55],[s*1.849,.444,-.55],[s*1.849,.444,-.255]],.066,.116)
    g.band(steel,[s*1.849,.444,-.37],-.058,.033,.089,0,.006,n,nose)
    tube(silicone,[[x,.469,-.461],[x,.279,-.461],[s*1.8,.279,-.461],[s*1.8,.459,-.269]],.039,.107)
    g.band(steel,[x,.345,-.461],-.023,.037,.051,0,.005,n,top)
    for(const t of pair)g.box(gun,[x+t*.074,.691,-.548],[.05,.193,.281],.008)
    if(fine) {
      const hanger=(x+s*1.689)*.5
      g.band(nickel,[hanger,.444,-.55],-.031,.029,.084,.061,.005,n)
      g.band(cast,[hanger,.279,-.461],-.029,.036,.053,.035,.003,n)
      g.beam(steel,[hanger,.458,-.55],[hanger,.272,-.461],.034,.042,.006)
      die(a,blue,[x,.522,-.701],back,rect(.166,.242),.054,.034,k)
      for(const t of pair)rivet(a,[x,.522+t*.083,-.701],back,.014)
    }
  }
  for(let j=0;j<18;j++){
    const x=-.93+j*.075
    g.box(j===12?m.trim:steel,[x,.541,-.366],[.031,.211,.074],fine?.009:0)
  }
  die(a,blue,[-1.118,.544,-.285],nose,rect(.324,.391),.151,.042,k)
  gauge(a,[-1.12,.591,-.246],nose,.102)
  if(fine) {
    stamp(a,[-1.114,.416,-.285],nose,'RETURN',.032,ivory)
    for(const s of pair)screw(a,[-1.118+s*.129,.539,-.285],nose,.022)
    bleed(a,[-1.047,.483,-.285],nose,.087,.016,307)
  }
}

// Depth bands are samples of the same sounding. A trough on the left
// deepens as it passes the movable cursor on the optical carriage.
function sounding(a:Yard) {
  const {g,fine,m}=a,k=fine?3:1,n=fine?61:26
  const p:V=[-.092,1.361,-.538]
  die(a,basalt,[p[0],p[1],-.566],nose,rect(3.256,.693),.125,.091,k)
  die(a,dark,[p[0],p[1],-.551],nose,rect(3.138,.617),.027,.072,k)
  die(a,glass,p,nose,rect(3.081,.561),.021,.061,k)
  const line=(level:number):XY[]=>Array.from({length:n},(_,j)=>{
    const t=j/(n-1),x=2*t-1
    const hollow=Math.exp(-((x+.326)**2)*22)
    const rough=.011*Math.sin(43*x)+.014*Math.cos(29*x+.31*level)
    const y=.13-.044*level-.089*hollow+(.009+.006*level)*Math.sin(5*x+1)+rough
    return [1.327*x,y]
  })
  for(const j of fine?[0,1,2,3,4,5,6]:[0,2,4,6])
    trace(a,p,nose,line(j),j===0?.011:.006,j===0?fluor:j===6?m.glow:j%2===0?cold:blue,.0014)
  for(let i=0;i<9;i++){
    const u=.304*(i-4)
    g.box(i===6?m.glow:m.inlay,at(p,nose,u,-.011,.00021),[.005,.384,.0014])
    if(fine)stamp(a,at(p,nose,u,-.235),nose,String(i*25),.026,i===6?m.glow:ivory)
  }
  for(const s of pair){
    scale(a,at(p,nose,s*1.471,0),clock(nose,s*Math.PI/2),.433,40,.028,cold)
    if(fine)for(const t of pair)screw(a,at(p,nose,s*1.589,t*.239,-.028),nose,.021)
  }
  if(fine) {
    stamp(a,at(p,nose,-1.014,.221),nose,'DEPTH  M',.043,ivory)
    stamp(a,at(p,nose,-.237,.219),nose,'LINE  36',.042,cold)
    g.box(m.glow,at(p,nose,.01,.218,.0005),[.116,.029,.0022],.0006)
  }
  // Rear heat spreader, removable end shells and recessed cable race.
  for(const s of pair) {
    const x=p[0]+s*.714
    g.box(steel,[x,1.711,-.63],[.151,.144,.091],.013)
    if(fine)screw(a,[x,1.716,-.6755],back,.037)
    die(a,blue,[x,1.405,-.709],back,rect(1.346,.516),.05,.054,k)
    g.box(m.frame,[x,1.39,-.724],[1.166,.264,.055],.011)
    if(fine)for(let i=0;i<8;i++) {
      const u=x+(i-3.5)*.132
      g.box(gun,[u,1.384,-.75],[.048,.173,.026],.004)
    }
  }
}

function rails(a:Yard) {
  const {g,m,fine,n,w}=a,k=fine?4:1
  for(const s of pair) {
    const x=1.864*s
    die(a,m.frame,[x,1.022,-.527],top,rect(.512,.428),.136,.101,k)
    g.loft(frost,[[.973,.207,.164,.047],[1.172,.189,.157,.066],
      [1.572,.147,.124,.062,.043*s,.019],[1.821,.192,.159,.056,.023*s,.016]],
    [x,0,-.542],top)
    die(a,blue,[x,1.409,-.376],nose,rect(.237,.72),.151,.078,k)
    g.box(basalt,[x,1.4,-.364],[.112,.526,.056],.023)
    g.box(s===1?cold:m.glow,[x,1.408,-.336],[.034,.437,.012],.003)
    if(fine) {
      for(const t of pair)screw(a,[x,1.409+t*.304,-.376],nose,.036)
      die(a,steel,[s*2.061,1.486,-.545],side(s),rect(.171,.367),.071,.047,k)
      for(const t of pair)rivet(a,[s*2.061,1.485+t*.127,-.545],side(s),.016)
      chip(a,[x+.081,1.108,-.376],nose,.031,.043,333+s)
    }
  }
  const profile:XY[]=[[-2.16,-.014],[-2.072,-.114],[1.859,-.114],[2.115,-.024],
    [2.115,.093],[2.057,.134],[-1.992,.134],[-2.16,.068]]
  die(a,frost,[0,1.849,-.326],nose,profile,.4,.037,k)
  die(a,blue,[-.148,1.86,-.317],nose,rect(3.229,.117),.053,.042,k)
  g.pipe(nickel,[-1.653,1.868,-.303],[1.399,1.868,-.303],.023,n)
  g.pipe(steel,[-1.735,1.713,-.384],[1.727,1.713,-.384],.028,n)
  for(const s of pair) {
    const x=s*1.616
    die(a,basalt,[x,1.751,-.298],nose,rect(.166,.172),.198,.029,k)
    g.box(cast,[x,1.717,-.297],[.093,.046,.018],.004)
    g.box(fluor,[s*.854,1.732,-.508],[1.391,.037,.153],.012)
    w.lamp([s*.854,1.705,-.452],fluor[0],.394,-.579)
    if(fine) {
      for(const t of pair)rivet(a,[x+t*.053,1.781,-.298],nose,.011)
      fretting(a,[s*1.177,1.782,-.326],nose,.412,.013,9,441+s)
    }
  }
  if(fine){
    stamp(a,[1.823,1.873,-.326],nose,'36',.101,blue)
    for(let j=0;j<5;j++)g.box(j===4?m.accent:basalt,[-1.999+j*.043,1.861,-.324],[.021,.101,.011],.003)
    scale(a,[-.161,1.815,-.317],nose,2.62,130,.023,ivory)
  }
}

// The carriage embraces both rails. A split viewing shoe straddles
// the cold cathode reference line so it remains readable while scanning.
function reader(a:Yard) {
  const {g,m,fine}=a,k=fine?3:1,x=.516
  die(a,basalt,[x,1.786,-.237],nose,rect(.337,.356),.241,.053,k)
  die(a,m.accent,[x,1.807,-.223],nose,rect(.292,.272),.058,.045,k)
  die(a,gun,[x,1.815,-.215],nose,rect(.203,.129),.038,.023,k)
  g.box(glass,[x,1.823,-.209],[.173,.079,.019],.006)
  if(fine)stamp(a,[x,1.823,-.1995],nose,'150',.048,cold)
  for(const s of pair){
    g.box(steel,[x+s*.061,1.47,-.403],[.041,.442,.089],.01)
    g.box(blue,[x+s*.061,1.321,-.421],[.053,.096,.179],.016)
    if(fine){
      for(const t of pair)screw(a,[x+s*.099,1.808+t*.104,-.223],nose,.016)
      rivet(a,[x+s*.061,1.317,-.3315],nose,.013)
    }
  }
  g.box(m.glow,[x,1.432,-.408],[.012,.382,.018],.003)
  g.box(blue,[x,1.266,-.412],[.19,.051,.114],.012)
  cord(g,cable,[x+.091,1.729,-.317],[x+.222,1.492,-.336],[1.517,1.677,-.291],[1.617,1.789,-.36],.013,fine?16:7)
}

export function iceSurvey(a:Yard) {
  drawingSurface(a,frost,graphite,.211)
  for(const s of pair)sled(a,s)
  exchanger(a)
  sounding(a)
  rails(a)
  reader(a)
}
