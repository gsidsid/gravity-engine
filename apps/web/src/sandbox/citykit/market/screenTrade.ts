import { type V, type Axes, X, Y, Z } from '../../vessel/geometry'
import { type Bench, sides, reed, steel, tin, upright } from './craft.ts'
import { aged, ash, blueing, bolt, brass, buff, capHook, iron, label, nickel, rust, scuffs } from './fabrication.ts'
import { printChart, vellum, rollStock, editions } from './editions.ts'
import { linen, mesh, mill, oxide, runoff, tar, webbing } from './salvage.ts'
import { strand, cubic } from './tailor.ts'
import { letters } from './signs.ts'
import { pendant } from './structure.ts'

// The stencil for a new run is up on locking stays. A weighted doctor
// blade keeps the return well below the feed roll as the frame rises.
function stencil(b:Bench){
  const {g,m,n,fine}=b
  const x=1.191
  const frame:Axes=[X,[0,.8,-.6],[0,.6,.8]]
  const p=(u:number,t:number,d=0):V=>[x+u,1.098+.8*t+.6*d,.803-.6*t+.8*d]
  for(const s of sides){
    const u=x+s*.594
    g.box(mill,[u,.172,.493],[.157,.154,1.064],.022)
    g.beam(m.frame,[u,.179,.166],[u,1.024,.166],.113,.116,.013)
    g.beam(iron,[u,.19,.894],[u,1.031,.737],.072,.089,.009)
    g.beam(m.trim,[u,.202,.191],[u,.912,.741],.061,.074)
    for(const y of [.467,.759])g.box(steel,[u,y,.524],[.119,.064,.79],.007)
    g.box(rust,[u,1.056,.791],[.156,.193,.225],.017)
    g.box(aged(reed,.721),p(s*.557,.471),[.084,1.017,.089],.008,frame)
    const a:V=[u,.911,.013],d=p(s*.556,.716,.001)
    g.pipe(steel,a,d,.025,n)
    g.pipe(iron,a,[u-s*.029,1.393,.307],.049,n)
    g.pipe(nickel,p(s*.513,.715),p(s*.644,.715),.046,n)
    g.pipe(brass,[u-.074,1.098,.803],[u+.074,1.098,.803],.055,n)
    bolt(b,[u,1.037,.9035],.033)
  }
  // Replaceable feed reel. The shaft runs between the two upper horns
  // and the supply saddle sits at the standard paper-feed connection.
  const reel:V=[x,1.756,.249]
  g.band(vellum,reel,-.449,.449,.118,.034,.004,n*2)
  g.pipe(iron,[x-.632,1.756,.249],[x+.632,1.756,.249],.041,n)
  for(const s of sides)g.band(blueing,reel,s*.471-.027,s*.471+.028,.136,.035,.011,n)
  g.box(m.inlay,[x,.97,.571],[1.368,.128,1.186],.027)
  g.box(iron,[x,1.028,.568],[1.352,.057,1.148],.014)
  for(const t of [.014,.755])g.box(aged(reed,.861),p(0,t),[1.156,.081,.099],.009,frame)
  g.box(aged(linen,.578),p(0,.377),[1.071,.698,.021],.004,frame)
  // The mesh carries a negative of the same transfer on the proof card.
  if(fine)for(let j=0;j<21;j++)g.box(aged(linen,.706),p(0,.096+j*.031,.012),[1.024,.005,.004],0,frame)
  const road=[[-.411,.154],[-.399,.324],[-.197,.324],[-.076,.567],[.317,.567],[.413,.649]]
  strand(b,tar,road.map(([u,v])=>p(u,v,.019)),.013,7)
  for(const [u,v] of road)g.pipe(blueing,p(u,v,.008),p(u,v,.029),.024,n)
  for(const t of [.124,.703]){
    g.box(tin,p(0,t,.033),[1.108,.038,.062],.008,frame)
    for(const s of sides)g.box(oxide,p(s*.517,t,.043),[.107,.119,.057],.014,frame)
  }
  g.box(m.frame,p(0,.247,.041),[.874,.061,.068],.006,frame)
  g.box(reed,p(0,.294,.064),[.799,.071,.063],.012,frame)
  for(let j=0;j<3;j++){
    const y=.253+.219*j
    g.box(iron,[x,y,.556],[1.193,.052,.897],.013)
    for(let k=0;k<4;k++)g.box(aged(vellum,.75+.054*k),[x+.017*Math.cos(k*4+j),y+.039+.025*k,.565],[.874,.026,.677],.005)
    g.box(mill,[x,y+.023,.979],[1.132,.114,.071],.007)
    capHook(b,[x,y+.023,1.011],.362,.063)
    label(b,[x-.382,y+.029,1.0145],.192,.069,'S'+(j+1),buff,tar,true)
  }
  label(b,[x,.968,1.164],.724,.103,'SCREEN 2',tar,buff)
  scuffs(b,[x-.61,1.035,1.142],X,Z,1.187,.011,23,pewterTray,11)
  runoff(b,[x-.027,1.009,1.164],Z,.889,.087,oxide,41,15)
}

const pewterTray=aged(nickel,.742)

// Old chart cases under the desk are roped to the rack. Rolled copies
// can be withdrawn from the left dry well without lifting the covers.
function chartDesk(b:Bench){
  const {g,m,n,fine,tube}=b
  const y=.967
  for(const x of [-1.988,-.957,.223]){
    for(const z of [.649,1.192]){
      g.box(iron,[x,.531,z],[.094,.846,.082],.011)
      g.box(ash,[x,.153,z],[.167,.108,.156],.022)
    }
    g.beam(iron,[x,.19,.673],[x,.883,1.19],.049,.07)
  }
  g.box(mill,[-.878,.229,.921],[2.327,.063,.652],.009)
  g.box(aged(m.panel,.62),[-.876,.905,.915],[2.472,.124,.831],.021)
  g.box(nickel,[-.878,.925,1.331],[2.443,.039,.031],.007)
  for(const [j,h] of [.341,.526,.718].entries()){
    const u=-.369+.024*Math.sin(1.827*j),c:V=[u,h,.898]
    g.band(j%2?m.inlay:oxide,c,-.492,.492,.094,.051,.009,n)
    for(const s of sides){
      g.band(pewterTray,c,s*.448-.053,s*.448+.053,.106,0,.009,n)
      g.band(ash,c,s*.331-.023,s*.331+.023,.104,.081,.006,n)
    }
    g.box(buff,[u,h,.985],[.239,.078,.022],.004)
    label(b,[u,h,.996],.204,.066,'R'+(j+1),linen,tar,true)
  }
  for(const x of [-.689,-.082])tube(webbing,[[x,.223,.711],[x,.859,.711],[x,.859,1.069],[x,.221,1.069]],.017,.053)
  mesh(b,[-1.46,.536,1.212],Z,.963,.601,.115,mill)
  for(let j=0;j<4;j++)rollStock(b,[-1.797+j*.214,.26,.97],.422+.102*Math.cos(j*3.942),.092)
  // Lipped ink wells, a clamped route proof and a bundle of spare pens.
  g.box(blueing,[-1.422,y+.045,.853],[.864,.093,.322],.018)
  g.box(m.frame,[-1.421,1.348,.727],[.952,.733,.088],.017)
  printChart(b,[-1.419,1.357,.772],.869,.651,'GATE')
  for(const s of sides)g.box(brass,[-1.419+s*.286,1.683,.783],[.071,.115,.032],.009)
  for(let j=0;j<3;j++){
    const x=-.421+j*.249
    const c:V=[x,y,.882]
    g.band(j===1?rust:m.inlay,c,-.001,.189,.097,0,.014,n,upright)
    g.band(tin,c,.171,.214,.108,.068,.007,n,upright)
    g.band(aged(tar,.719),c,.169,.199,.078,0,0,n,upright)
    if(j!==1)g.pipe(reed,[x,1.148,.879],[x+.081,1.524,.748],.012,n)
    if(fine)label(b,[x,1.081,.979],.102,.032,['K','R','B'][j],linen,tar)
  }
  g.box(ash,[-1.625,1.008,1.176],[.478,.082,.171],.009)
  for(let j=0;j<3;j++)g.pipe(j?reed:tin,[-1.823,1.055,1.135+j*.044],[-1.533,1.055,1.137+j*.044],.011,9)
  g.box(aged(ash,.839),[-.819,.691,1.229],[.364,.267,.116],.012)
  letters(b,'MAPS',[-.82,.705,1.29],.069,buff)
  scuffs(b,[-1.438,.967,1.271],X,Y,1.431,.033,51,ash,19)
  runoff(b,[-.898,.901,1.3305],Z,2.142,.051,tar,21,29)
}

export function screenTrade(b:Bench){
  stencil(b)
  chartDesk(b)
  // A low stock shelf leaves a clean wall high enough to dry two
  // fresh proofs, clipped to a line above the ink bench.
  const {g}=b
  editions(b,[.731,.137,-1.591],2.348,2,19)
  const line=(t:number):V=>[-.428+2.393*t,2.253-.104*Math.sin(Math.PI*t),-1.338]
  strand(b,webbing,cubic(line(0),[.37,2.114,-1.338],[1.168,2.114,-1.338],line(1),18),.016,7)
  for(const t of [0,1]){
    const [x,y,z]=line(t)
    g.pipe(iron,[x,y,-1.788],[x,y,z+.046],.034,b.n)
    g.box(iron,[x,.139,-1.581],[.152,.081,.322],.014)
  }
  for(let j=0;j<2;j++){
    const [x,y,z]=line(.245+j*.51)
    printChart(b,[x,y-.427,z],.884,.888,j?'DUNE':'BASIN')
    for(const s of sides)g.box(iron,[x+s*.265,y,z+.024],[.069,.116,.057],.009)
  }
  pendant(b,[-.448,2.012,.113],.131,oxide)
}
