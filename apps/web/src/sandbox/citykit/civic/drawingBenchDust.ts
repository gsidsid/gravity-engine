import { metal } from '../../port/metalwork'
import { type V, tau } from '../../vessel/geometry'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, back, brass, cast, clock, dark, die, gun, ivory, nickel, rect, rivet, screw,
  shade, side, steel, top } from '../mobility/machining.ts'
import { gauge, stamp } from '../mobility/waybill.ts'
import { bleed, chip, fretting, rust } from '../mobility/yardwear.ts'
import { drawingSurface, joint, scale, trace } from './drawingBenchTools.ts'

const heat=metal.enamel(0x9f5034), oxide=metal.grit(0x743f30)
const basalt=metal.carbon(0x433b39), pumice=metal.ceramic(0xc8b998)
const rag=metal.grit(0xd2b686), kraft=metal.grit(0xab865b)
const ink=metal.enamel(0x443438), red=metal.enamel(0x994431)
const rubber=metal.elastic(0x392e29), ochre=metal.amber(0xca853a)

// Drop-out dust bin below the separator. The two over-centre catches
// draw the lip up against the dark compression seal under the filter.
function collector(a:Yard) {
  const {fine,g,m,n,tube}=a,k=fine?3:1,x=-1.745
  die(a,rubber,[x,.073,-.017],top,rect(.814,1.314),.073,.134,k)
  die(a,basalt,[x,.125,-.018],top,rect(.853,1.348),.063,.123,k)
  g.loft(heat,[[.112,.358,.509,.095],[.632,.414,.583,.112],[.784,.414,.648,.12]],
    [x,0,-.044],top)
  die(a,dark,[x,.411,.562],nose,rect(.674,.548),.174,.069,k)
  die(a,m.inlay,[x,.407,.584],nose,rect(.614,.503),.068,.043,k)
  die(a,basalt,[x,.493,.611],nose,rect(.443,.241),.038,.041,k)
  for(let i=0;i<6;i++)g.box(i===1?cast:steel,[x,.412+i*.032,.617],[.383,.017,.041],.005)
  g.box(dark,[x,.274,.594],[.348,.087,.041],.013)
  tube(ochre,[[x-.125,.284,.591],[x-.125,.284,.684],[x+.125,.284,.684],[x+.125,.284,.591]],.017,.036)
  g.pipe(rubber,[x-.074,.284,.684],[x+.064,.284,.684],.023,n)
  for(const s of pair) {
    const u=x+s*.292
    g.box(steel,[u,.553,.59],[.076,.181,.059],.009)
    g.box(m.accent,[u,.534,.624],[.046,.168,.033],.01)
    g.pipe(nickel,[u-.054,.589,.633],[u+.054,.589,.633],.016,n)
    if(fine) {
      rivet(a,[u,.492,.6405],nose,.011)
      screw(a,[u,.227,.584],nose,.026)
    }
    die(a,gun,[x+s*.413,.481,-.104],side(s),rect(.633,.422),.114,.061,k)
    die(a,oxide,[x+s*.432,.482,-.104],side(s),rect(.554,.36),.054,.058,k)
    for(let i=0;i<5;i++) {
      const z=-.288+i*.092
      g.box(heat,[x+s*.431,.476,z],[.032,.237,.038],.01)
    }
    chip(a,[x+s*.432,.63,-.194],side(s),.227,.036,62+s)
  }
  if(fine) {
    stamp(a,[x,.192,.584],nose,'ASH  18L',.034,pumice)
    bleed(a,[x+.176,.371,.584],nose,.157,.042,126)
    rust(a,[x-.145,.094,.656],nose,.117,.019,456)
  }
}

// A pivoted runner on the opposite end steadies the paper drive.
// The cross member accepts a spare roll without closing the knee well.
function support(a:Yard) {
  const {g,m,fine,n}=a,k=fine?3:1,x=1.747
  die(a,rubber,[x,.068,-.037],top,rect(.515,1.369),.068,.093,k)
  die(a,heat,[x,.124,-.051],top,rect(.682,1.382),.073,.085,k)
  die(a,gun,[x,.787,-.042],top,rect(.718,1.307),.113,.094,k)
  const p:V=[x,.394,-.048]
  g.band(basalt,p,-.217,.217,.166,0,.011,n)
  for(const s of pair) {
    const u=x+s*.226
    die(a,heat,[u,.391,-.041],side(s),[[-.501,-.288],[.371,-.288],[.094,.072],[-.15,.036]],.09,.034,k)
    g.beam(m.panel,[u,.365,-.107],[u,.691,s*.441],.112,.146,.013)
    g.beam(basalt,[u,.327,-.079],[u,.696,-s*.473],.091,.113,.011)
    joint(a,[u+s*.066,.398,-.048],side(s),.157,ochre)
    if(fine)for(const t of pair)screw(a,[u,.124,t*.52],top,.036)
  }
  g.box(basalt,[.223,.692,-.567],[3.254,.189,.138],.026)
  g.pipe(nickel,[-1.286,.489,-.466],[1.362,.489,-.466],.051,n)
  g.band(kraft,[.038,.489,-.466],-1.187,1.187,.134,0,.013,n*2)
  for(const s of pair){
    const u=.038+s*1.167
    g.band(oxide,[u,.489,-.466],-.051,.051,.149,.121,.007,n)
    const yoke=u+s*.122
    g.box(gun,[yoke,.61,-.509],[.083,.287,.187],.015)
    g.band(cast,[yoke,.489,-.466],-.056,.057,.099,0,.009,n)
    g.band(ochre,[yoke,.489,-.466],-.069,.067,.062,0,.006,n)
    if(fine) {
      g.band(steel,[u,.489,-.466],-.023,.027,.154,.145,0,n*2)
      rivet(a,[yoke,.693,-.4155],nose,.019)
      die(a,steel,[yoke,.681,-.651],back,rect(.217,.136),.131,.019,2)
      for(const t of pair)screw(a,[yoke+t*.071,.682,-.651],back,.031)
    }
  }
}

function separator(a:Yard) {
  const {g,fine,n,tube,m}=a,k=fine?3:1,p:V=[-1.833,.9,-.467]
  const [x,,z]=p
  die(a,basalt,[x,.98,z],top,rect(.558,.544),.093,.13,k)
  g.turn(heat,p,[[.061,0],[.061,.141],[.172,.152],[.397,.239],
    [.703,.239],[.773,.197],[.773,0]],2*n,top)
  for(const y of [.424,.689])g.band(steel,p,y-.021,y+.021,.256,.228,.005,n*2,top)
  g.band(basalt,p,.758,.849,.215,0,.009,n*2,top)
  g.band(ochre,p,.814,.881,.187,0,.013,n*2,top)
  for(let i=0;i<(fine?16:8);i++){
    const axis=clock(top,tau*i/(fine?16:8))
    g.box(i%2?oxide:heat,at(p,axis,.237,0,.559),[.251,.037,.037],.008,axis)
  }
  tube(cast,[[x,1.718,z],[x,1.868,z],[-1.194,1.868,z],[-1.194,1.618,z]],.072,.137)
  tube(rubber,[[x,1.182,z],[-1.421,1.182,z],[-1.421,.971,z],[-1.421,.885,z]],.064,.111)
  for(const u of [-1.648,-1.374])g.band(m.accent,[u,1.868,z],-.028,.028,.085,.064,.006,n)
  g.band(steel,[-1.421,1.013,z],-.072,.044,.079,0,.006,n,top)
  g.pipe(basalt,[x,1.432,-.272],[x,1.432,-.192],.125,n)
  gauge(a,[x,1.432,-.164],nose,.107)
  if(fine){
    die(a,gun,[x,1.179,-.271],nose,rect(.222,.074),.061,.017,2)
    stamp(a,[x,1.179,-.271],nose,'FILTER',.032,pumice)
    fretting(a,[-1.525,1.93972,z],top,.133,.003,9,984)
  }
}

// A survey sheet for a circular service yard, two sheds and a line
// easement. The concentric setbacks are real rings with open centres.
function plot(a:Yard) {
  const {g,fine}=a,c:V=[-.325,1.49,-.429],n=fine?48:19
  const paper:V=[.249,1.455,-.429]
  g.box(rag,[.249,1.455,-.434],[2.531,.716,.01])
  for(const r of [.105,.169,.229])g.band(r===.169?red:ink,c,-.0005,.0014,r,r-.006,0,n,nose)
  g.band(red,c,-.00025,.0019,.039,.025,0,n,nose)
  for(let i=0;i<(fine?24:8);i++){
    const axis=clock(nose,tau*i/(fine?24:8))
    g.box(i%3===0?red:ink,at(c,axis,.199,0,.00023),[.0014,i%3===0?.043:.021,.008],0,axis)
    if(fine&&i%3===0)g.box(ink,at(c,axis,.068,0,.00018),[.0011,.048,.005],0,axis)
  }
  trace(a,paper,nose,[[-1.189,.106],[-.918,.106],[-.789,.039],[-.529,.039],[-.07,-.113],[.308,-.113],[.534,-.222],[1.122,-.222]],.009,red,.0026)
  for(const [x,y,w,h] of [[.356,1.586,.619,.184],[.904,1.544,.231,.271],[.814,1.336,.413,.071]]) {
    for(const s of pair){
      g.box(ink,[x+s*w*.5,y,-.4288],[.007,h,.0017])
      g.box(ink,[x,y+s*h*.5,-.42867],[w,.007,.0021])
    }
    const count=Math.floor(w/.057)
    if(fine)for(let i=0;i<count;i++){
      const u=x+(i+.5-count*.5)*.057
      g.box(oxide,[u,y,-.42885],[.005,h*.79,.0015])
    }
  }
  scale(a,[.708,1.727,-.429],nose,1.213,70,.029,ink)
  if(fine) {
    scale(a,[-.937,1.45,-.429],clock(nose,-Math.PI/2),.483,30,.021,ink)
    stamp(a,[-.717,1.733,-.429],nose,'YARD',.047,ink)
    stamp(a,[.312,1.409,-.429],nose,'LOT  23',.034,ink)
    stamp(a,[1.253,1.576,-.429],nose,'C',.119,red)
  }
}

// Two take-up drums and a manual reduction wheel. The paper runs on
// the common front tangent. The drive end is intentionally accessible.
function feed(a:Yard) {
  const {g,fine,n,m}=a,k=fine?4:1
  for(const s of pair){
    const x=.249+s*1.441
    die(a,basalt,[x,1.004,-.528],top,rect(.417,.401),.108,.064,k)
    die(a,heat,[x,1.426,-.323],nose,[[-.169,-.452],[.17,-.449],[.138,.456],
      [.093,.539],[-.127,.495]],.389,.049,k)
    die(a,m.inlay,[x,1.432,-.31],nose,rect(.169,.625),.051,.038,k)
    for(const t of pair){
      const y=1.455+.358*t
      g.band(cast,[x,y,-.552],-.168,.169,.143,0,.011,n*2)
      g.band(ochre,[x-s*.123,y,-.552],-.033,.032,.162,.117,.009,n*2)
      if(fine) {
        rivet(a,[x,y-t*.106,-.31],nose,.022)
        g.box(brass,[x,y-t*.158,-.308],[.076,.026,.014],.003)
      }
    }
    chip(a,[x,1.907,-.323],nose,.108,.029,283+s)
  }
  for(const s of pair) {
    const q:V=[.249,1.455+s*.358,-.552]
    g.pipe(steel,[q[0]-1.615,q[1],q[2]],[q[0]+1.667,q[1],q[2]],.078,n)
    g.band(s>0?rag:kraft,q,-1.279,1.279,.121,0,.005,n*2)
    if(fine)for(const t of pair){
      const r:V=[q[0]+t*1.272,q[1],q[2]]
      g.band(kraft,r,-.014,.014,.125,.094,.003,n*2)
    }
  }
  const pin:V=[1.924,1.813,-.552],ax=side(1)
  g.band(basalt,pin,-.094,.061,.159,.127,.005,n*2,ax)
  g.band(steel,pin,-.051,.099,.062,0,.009,n,ax)
  for(let i=0;i<5;i++) {
    const dir=clock(ax,i*tau/5)
    g.box(ochre,at(pin,dir,.088,0,.021),[.056,.114,.033],.007,dir)
  }
  if(fine)for(let i=0;i<24;i++){
    const dir=clock(ax,i*tau/24)
    g.box(steel,at(pin,dir,.159,0,-.006),[.069,.019,.022],.003,dir)
  }
  const throwArm=clock(ax,-1.988)
  die(a,heat,at(pin,throwArm,.112,0,.129),throwArm,rect(.31,.086),.049,.026,k)
  joint(a,at(pin,ax,0,0,.137),ax,.049,steel)
  const handle=at(pin,throwArm,.224,0)
  g.band(nickel,handle,.061,.315,.027,0,.004,n,ax)
  g.band(rubber,handle,.146,.299,.047,0,.008,n,ax)
  if(fine)for(let j=0;j<6;j++)g.band(cast,handle,.169+j*.02,.174+j*.02,.05,.046,0,n,ax)
  g.box(steel,[.252,1.437,-.659],[2.936,.081,.081],.013)
  g.box(oxide,[.253,1.441,-.702],[2.847,.287,.073],.014)
  if(fine){
    stamp(a,[.253,1.438,-.7385],back,'PAPER FEED',.054,pumice)
    for(const s of pair) {
      const u=.253+1.334*s
      die(a,basalt,[u,1.436,-.751],back,rect(.135,.241),.059,.021,2)
      for(const t of pair)screw(a,[u,1.436+t*.079,-.751],back,.037)
      rust(a,[.253+s*.97,1.349,-.7385],back,.181,.052,41+s)
    }
  }
}

function carriage(a:Yard) {
  const {g,fine,m,n,w}=a,k=fine?3:1
  for(const s of pair){
    const x=.249+1.449*s
    die(a,gun,[x,1.242,-.258],nose,rect(.231,.157),.144,.028,k)
    if(fine)for(const t of pair)screw(a,[x+t*.077,1.241,-.258],nose,.023)
    g.beam(shade,[x,1.841,-.391],[x,1.949,-.32],.047,.077,.008)
  }
  g.pipe(nickel,[-1.154,1.26,-.292],[1.62,1.26,-.292],.024,n)
  g.box(basalt,[.243,1.186,-.306],[2.742,.048,.071],.006)
  scale(a,[.26,1.166,-.2705],nose,2.56,130,.026,ivory)
  const x=.161
  die(a,m.accent,[x,1.227,-.226],nose,rect(.229,.181),.161,.023,k)
  joint(a,[x,1.227,-.221],nose,.064,basalt)
  g.box(basalt,[x,1.341,-.338],[.075,.143,.064],.013)
  g.pipe(nickel,[x,1.374,-.319],[x,1.374,-.395],.039,n)
  g.pipe(dark,[x,1.374,-.391],[x,1.374,-.43],.032,n,.007)
  die(a,basalt,[.249,1.983,-.333],top,rect(3.195,.182),.068,.045,k)
  g.box(m.glow,[.242,1.916,-.306],[2.698,.031,.075],.008)
  w.lamp([.248,1.881,-.303],m.glow[0],.57,-.579)
  if(fine) {
    fretting(a,[.713,1.949,-.242],nose,.792,.012,17,431)
    for(const s of pair)screw(a,[.249+1.433*s,1.949,-.242],nose,.019)
  }
}

export function desertSurvey(a:Yard) {
  drawingSurface(a,oxide,basalt,.061)
  collector(a)
  support(a)
  separator(a)
  feed(a)
  plot(a)
  carriage(a)
}
