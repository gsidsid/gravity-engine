// Salt district contact printer. Hinged ferric exposure bed faces the
// daylight collector. The cassette slides under a deep stack of vanes,
// then into a manual pressure roller. Printed iron proof at the catch.
import {
  add, cross, mul, X, Z, type Axes, type V,
} from '../../../vessel/geometry'
import { metal, formedTube, milled } from '../../../port/metalwork'
import {
  alloy, carbon, coordinate, front, lateral, seal, shade, sides,
  skin, socketHead, steel, strand, tau, vertical,
} from '../form.ts'
import { cast, basalt } from '../mineral.ts'
import { weep, scuff, weld } from '../wear.ts'
import {
  type Bench, black, boltSet, bronze, cord, dim, dust, gland, glass,
  gum, iron, label, louvre, oiled, ox, panel, sector, side, slate, type as ink, up, vernier, wall,
} from './fixtures.ts'
import { proof } from './proof.ts'
import { transport } from './transport.ts'
import { loom } from './textile.ts'

const earth=metal.grit(0x75624e)
const mica=metal.ceramic(0x87745d)
const collar=metal.satin(0x5c5750)
const sienna=metal.enamel(0x733e2e)
const micaDust=metal.grit(0x97866a)
const box=metal.carbon(0x2f2c28)
const wax=metal.cord(0x504535)
const pewter=metal.turned(0x918371)
const shoulder:V=[-.435,1.226,.243]
const pitch=.813
const C=Math.cos(pitch),S=Math.sin(pitch)
const bed:Axes=[[0,C,S],X,[0,S,-C]]
const at=(x:number,y:number,z:number)=>coordinate(shoulder,bed,z,x,y)

function easel(b:Bench){
  const {g,fine}=b,n=fine?23:8
  const base:V=[-.376,0,-.218]
  cast(g,basalt,[-.461,.247,.397],front,1.203,.494,1.124,fine,
    {lot:18,ties:[4,1],batter:[.129,.163]})
  g.loft(slate,[
    [.346,.481,.453,.047],[.527,.401,.382,.023,-.026],
    [.719,.278,.301,.029,-.067,.084],[.807,.211,.239,.017,-.089,.109],
  ],base,vertical)
  g.band(black,base,.47,.671,.394,0,.026,n,up)
  g.band(lead,base,.634,.827,.338,0,.024,n,up)
  g.loft(iron,[
    [-.452,.287,.091,.017,0,-.041],[-.162,.408,.145,.024],
    [.137,.411,.155,.026],[.732,.454,.054,.027,0,.081],
  ],[-.45,.841,0],front)
  const die:V=add(shoulder,[0,0,-.161])
  g.beam(black,add(base,[0,.64,-.237]),die,.187,.341,.011)
  // Shadow box and a visible copy of the contact negative. The frame is
  // built in the plane of the sheet, including swivels and retainers.
  g.loft(box,[
    [-.244,.356,.249,.027],[-.173,.417,.298,.024],[-.069,.506,.349,.018],
    [.03,.53,.361,.027],[.049,.528,.344,.024],
  ],shoulder,bed)
  g.box(mica,at(0,0,.051),[.056,1.094,.74],.021,bed)
  g.box(black,at(0,0,.071),[.044,.984,.672],.014,bed)
  g.box(glass,at(0,0,.09),[.037,.918,.588],.011,bed)
  proof(b,'salt',at(0,.266,.1092),bed,.836,.532,0,127)
  for(const s of sides){
    const lock=at(.429*s,.087,.118)
    g.box(collar,lock,[.041,.047,.418],.007,bed)
    g.box(iron,at(0,s*.291,.117),[.041,.814,.041],.004,bed)
    g.box(welt,at(s*.495,-.047,.111),[.096,.069,.49],.007,bed)
    const hinge=at(.509*s,.032,-.003)
    g.band(black,hinge,-.051,.069,.121,0,.011,n,side(s))
    g.band(sienna,hinge,.041,.087,.087,0,.007,n,side(s))
    g.beam(lead,hinge,[-.438+.436*s,.846,-.231],.103,.091,.006)
    const pivot:V=[-.437+.453*s,.864,-.266]
    g.band(black,pivot,-.04,.085,.119,0,.009,n,side(s))
    if(!fine)continue
    socketHead(g,add(hinge,[.087*s,0,0]),[s,0,0],.032)
    socketHead(g,add(pivot,[.085*s,0,0]),[s,0,0],.036)
    for(const j of sides){
      const pin=at(s*.501,j*.291,.082)
      g.band(lead,pin,-.013,.024,.026,0,.006,n,bed)
      socketHead(g,add(pin,mul(bed[0],.024)),bed[0],.013)
    }
    for(let j=0;j<17;j++){
      const p=at(s*.429,-.099+j*.023,.138)
      g.box(j===7?sienna:ink,p,[.003,j%3?.019:.03,.003],.001,bed)
    }
  }
  const shoe=at(0,-.348,.077)
  g.box(blackened,shoe,[.117,.478,.066],.009,bed)
  const lamp=at(0,-.355,.144)
  g.box(dim,lamp,[.018,.329,.023],.003,bed)
  const hinge=at(0,.364,.046)
  g.pipe(steel,add(hinge,[-.502,0,0]),add(hinge,[.508,0,0]),.029,n)
  if(!fine)return
  for(let i=0;i<5;i++){
    const x=-.437+.187*i
    g.band(lead,hinge,x,x+.107,.044,.02,.003,n,lateral)
    const tab=at(x+.051,.337,.097)
    g.box(sienna,tab,[.031,.076,.071],.004,bed)
    socketHead(g,add(tab,mul(bed[0],.0155)),bed[0],.009)
  }
  const p=at(-.186,-.348,.1355)
  scuff(g,p,add(p,[.329,0,0]),bed[0],.006,51)
}

function frame(b:Bench){
  const {g,fine}=b,n=fine?18:8
  const pier:V=[.552,0,-.079]
  g.loft(earth,[
    [0,.316,.607,.032],[.224,.367,.631,.039],
    [.419,.293,.487,.024,-.024,.033],[.591,.248,.401,.023,-.039,.117],
  ],pier,vertical)
  const table:V=[.426,.832,.077]
  g.box(lead,table,[.696,.119,.959],.021)
  g.box(black,add(table,[0,-.099,.074]),[.614,.137,.773],.009)
  g.box(carbon,add(table,[0,.104,.072]),[.571,.171,.69],.019)
  g.box(blackened,add(table,[-.296,.063,.046]),[.139,.193,.696],.013)
  for(const s of sides){
    const foot=add(pier,[s*.172,.409,.141])
    const upper:V=[.489+s*.208,.795,.34]
    g.pipe(iron,foot,upper,.061,n)
    g.box(black,upper,[.188,.133,.178],.014)
    const y=add(table,[.241*s,-.116,-.173])
    g.band(lead,y,-.314,.053,.094,0,.011,n,up)
  }
}
const lead=metal.satin(0x625d58)
const welt=metal.elastic(0x2c2926)
const blackened=metal.satin(0x2a2a29)

export function sunprint(b:Bench){
  easel(b)
  frame(b)
  collector(b)
  mill(b)
  sleeve(b)
  receipts(b)
  transport(b)
}

// Azimuth rocker and an adjustable bank of specular slats. Each slat
// has a folded drainage edge and a replaceable face. The strip on the
// sunny side is the mechanical linkage, driven by a single coarse screw.
function collector(b:Bench){
  const {g,fine}=b,n=fine?23:8
  const axle:V=[-.414,1.862,-.315]
  const tilt=-.593
  const p=(x:number,y:number,z:number)=>add(axle,[x,y*Math.cos(tilt)-z*Math.sin(tilt),y*Math.sin(tilt)+z*Math.cos(tilt)])
  const run:V=[0,Math.cos(tilt),Math.sin(tilt)],normal=cross(X,run)
  const pitchAxis:Axes=[X,run,normal]
  const center:V=[-.421,1.137,-.458]
  g.band(mica,center,-.394,.131,.178,0,.011,n,up)
  g.band(black,center,.109,.649,.118,0,.011,n,up)
  g.band(iron,center,.519,.694,.169,0,.011,n,up)
  g.band(sienna,center,.546,.611,.182,.138,.006,n,up)
  g.band(lead,axle,-.571,.571,.092,0,.011,n,lateral)
  g.band(black,axle,-.184,.162,.148,0,.016,n,lateral)
  g.band(iron,axle,-.051,.031,.156,.144,.003,n,lateral)
  for(const s of sides){
    const x=.47*s
    // Separate outer and inner caps leave a working counterweight
    // pocket around the support fork.
    g.band(collar,axle,x-.067,x+.071,.143,0,.009,n,lateral)
    g.band(blackened,p(x,0,0),.043,.141,.116,0,.009,n,side(s))
    g.beam(blackened,p(x,-.129,-.039),p(x,.911,.017),.077,.098,.006)
    g.beam(lead,p(s*.446,-.018,.034),[-.438+.171*s,1.067,-.393],.049,.078,.004)
    g.pipe(steel,p(s*.532,-.009,.121),p(s*.532,.862,.151),.017,n)
    const stop=p(s*.529,.851,.139)
    g.box(black,stop,[.081,.121,.137],.014,pitchAxis)
    if(!fine)continue
    socketHead(g,p(x+.141*s,0,0),[s,0,0],.049)
    g.band(bronze,p(s*.532,.692,.145),-.076,.069,.029,0,.003,n,[run,normal,X])
    for(let i=0;i<9;i++){
      const u=p(s*.532,.522+i*.018,.141)
      g.band(iron,u,-.003,.004,.023,.01,.001,10,[run,normal,X])
    }
    const plate=p(s*.465,.091,.013)
    g.box(sienna,plate,[.136,.227,.124],.009,pitchAxis)
    for(const j of sides)socketHead(g,p(s*.475,.091+.061*j,.075),normal,.011)
  }
  for(let j=0;j<5;j++){
    const t=.146+j*.159
    const a=p(0,t,.036)
    const angle=.17+j*.041
    const ray=add(mul(run,Math.cos(angle)),mul(normal,Math.sin(angle)))
    const ax:Axes=[X,ray,cross(X,ray)]
    g.loft(lead,[
      [-.565,.07,.029,.006],[-.469,.089,.043,.008],[-.428,.09,.026,.006],
      [.432,.09,.029,.008],[.488,.084,.043,.009],[.566,.071,.034,.004],
    ],a,ax)
    g.box(j===0?solar:bronze,add(a,mul(ax[2],.031)),[.852,.158,.013],.004,ax)
    g.box(gasket,add(a,mul(ax[2],-.03)),[.841,.146,.013],.003,ax)
    if(!fine)continue
    for(const t of sides){
      const shoe=add(a,[t*.557,0,0])
      g.band(black,shoe,-.026,.046,.049,0,.007,14,side(t))
      socketHead(g,add(shoe,[t*.046,0,0]),[t,0,0],.021)
      const strip=coordinate(a,ax,.451*t,0,.031)
      g.box(iron,strip,[.042,.12,.041],.006,ax)
      socketHead(g,add(strip,mul(ax[2],.0205)),ax[2],.011)
    }
    for(let k=0;k<4;k++){
      const lug=coordinate(a,ax,-.296+.193*k,0,-.0365)
      g.box(lead,lug,[.012,.147,.009],.002,ax)
    }
  }
  const lid=p(0,.919,.07)
  g.box(box,lid,[1.114,.093,.251],.014,pitchAxis)
  g.box(mica,add(lid,mul(run,.044)),[1.186,.031,.282],.007,pitchAxis)
  const lever=add(axle,[.568,0,0])
  sector(g,blackened,lever,[[-.021,.184],[-.021,.27],[.03,.27],[.03,.184]],
    fine?31:8,lateral,-2.846,-.176)
  for(const theta of [-2.714,-1.426,-.316]){
    const q=add(lever,[0,.244*Math.cos(theta),.244*Math.sin(theta)])
    g.beam(iron,lever,q,.038,.046+.005*theta,.004)
  }
  const stop=add(lever,[.02,-.139,-.184])
  g.band(black,stop,-.084,.096,.057,0,.011,n,lateral)
  if(!fine)return
  socketHead(g,add(stop,[.096,0,0]),X,.022)
  for(let i=0;i<21;i++){
    const a=-2.72+.122*i,r:V=[0,Math.cos(a),Math.sin(a)]
    const point=add(lever,[.031,0,0])
    g.pipe(i===13?ox:ink,add(point,mul(r,.2)),add(point,mul(r,i%3?.237:.258)),.004,6)
  }
  const balance=add(axle,[-.231,-.203,0])
  g.band(bronze,balance,-.061,.061,.099,0,.008,24,lateral)
  g.beam(black,p(-.233,.164,-.014),balance,.066,.032)
}
const solar=metal.glass(0x483d2d)
const gasket=metal.elastic(0x292622)

// Roller housing and a ratcheting lay shaft. A loose dark sleeve folds
// across the rear spool to keep grit off the emulsion. The removable
// outer retaining arms terminate on the bearing journals.
function mill(b:Bench){
  const {g,fine}=b,n=fine?31:10
  const p:V=[.419,1.214,.074]
  const arm=(x:number,y:number,z:number)=>add(p,[x,y,z])
  const reel=arm(0,.476,-.366)
  g.box(collar,arm(-.004,-.227,0),[.614,.173,.797],.018)
  for(const s of sides){
    const pos=arm(.241*s,0,0)
    g.loft(lead,[
      [-.231,.078,.275,.013,0,-.061],[-.151,.079,.289,.019,.007,-.021],
      [.157,.061,.216,.014,0,.028],[.232,.061,.129,.017,-.009,.049],
    ],pos,vertical)
    const ankle=arm(s*.222,.053,-.156),top=add(reel,[s*.226,0,0])
    g.beam(blackened,ankle,top,.084,.061,.009)
    g.beam(dry,top,arm(.241*s,-.196,-.317),.114,.06)
    g.band(ebon,top,-.079,.091,.084,0,.009,n,side(s))
    g.band(iron,pos,-.095,.119,.107,0,.009,n,side(s))
    const head=add(pos,[0,.209,-.016])
    g.band(blackened,head,-.101,.103,.056,0,.008,6,up)
    g.band(nickel,head,.061,.126,.051,0,.007,n,up)
    g.pipe(lead,add(head,[0,.117,-.11]),add(head,[0,.117,.098]),.014,b.n)
    if(!fine)continue
    socketHead(g,add(top,[s*.091,0,0]),[s,0,0],.036)
    for(let j=0;j<4;j++){
      g.band(iron,add(head,[0,.108,j*.014-.046]),-.004,.005,.018,.008,.002,11,front)
    }
    const c=add(pos,[s*.086,-.123,.154])
    g.band(black,c,-.05,.021,.044,0,.005,n,side(s))
    socketHead(g,add(c,[s*.021,0,0]),[s,0,0],.019)
  }
  g.band(ebon,reel,-.309,.323,.068,0,.011,n,lateral)
  g.band(ink,reel,-.144,.146,.151,0,.007,n,lateral)
  for(const s of sides){
    const pos=add(reel,[s*.158,0,0])
    g.band(sienna,pos,-.021,.021,.189,.063,.006,n,lateral)
    g.band(iron,pos,.011,.051,.131,.091,.008,n,side(s))
    for(let j=0;j<2;j++){
      const pin=arm(0,j*.204,-j*.036)
      const axis:V=add(pin,[.167*s,0,0])
      g.band(lead,axis,-.046,.046,.099,0,.009,n,lateral)
    }
  }
  for(let j=0;j<2;j++){
    const u=arm(0,.207*j,-.019-.028*j)
    g.band(steel,u,-.27,.29,.039,0,.008,n,lateral)
    g.band(j===0?welt:pewter,u,-.169,.172,.102,0,.007,n,lateral)
  }
  // The drawing is fed on the front of the upper spool and wraps under
  // the lower roll. The outer guards leave both edges visible.
  const cross:V[]=[arm(0,.566,-.285),arm(0,.428,-.224),arm(0,.224,.054),
    arm(0,.162,.05),arm(0,.112,.002),arm(0,.088,-.089),
    arm(0,.015,-.128),arm(0,-.062,-.112),arm(0,-.124,.117)]
  for(const s of sides){
    const rows=cross.map(a=>[add(a,[-.132,0,.001*s]),add(a,[.13,0,.001*s])])
    skin(g,rows,s===1?ink:micaDust,false,s>0)
  }
  const key=arm(.326,.004,.014)
  g.band(bronze,key,-.061,.09,.092,0,.013,n,lateral)
  g.band(black,key,.031,.057,.163,.081,.019,n,lateral)
  g.band(steel,key,.077,.112,.057,0,.005,8,lateral)
  const handle=add(key,[.057,-.143,.193])
  g.beam(sienna,add(key,[.074,0,0]),handle,.081,.054,.009)
  g.band(lead,handle,-.036,.231,.031,0,.009,n,lateral)
  g.band(ebon,handle,.053,.198,.043,0,.009,n,lateral)
  if(!fine)return
  for(let j=0;j<29;j++){
    const t=tau*j/29
    const v:V=[0,Math.cos(t),Math.sin(t)]
    const q=add(key,mul(v,.163))
    g.loft(lead,[
      [-.012,.014,.011,.002,0,.041],[.014,.008,.012,.002,.007,.042],
    ],q,[v,[0,-v[2],v[1]],X])
  }
  for(const s of sides){
    const p=add(reel,[s*.18,0,0])
    for(let k=0;k<6;k++){
      const a=tau*k/6
      const stud=add(p,[.031*s,.119*Math.cos(a),.119*Math.sin(a)])
      socketHead(g,stud,[s,0,0],.011)
    }
  }
  const rail=arm(0,.506,-.535)
  g.pipe(iron,add(rail,[-.287,0,0]),add(rail,[.271,0,0]),.023,n)
  for(const s of sides){
    g.beam(blackened,add(rail,[s*.241,0,0]),add(reel,[.229*s,0,0]),.044,.067,.004)
  }
}
const dry=metal.satin(0x7a7469)
const nickel=metal.turned(0x7c776d)
const ebon=metal.satin(0x2f2e2d)

// Loosely tensioned weather cloth. Stitch tracks and cord binding follow
// the same cut, including the change of curvature over the high rear rail.
function sleeve(b:Bench){
  const {g,fine}=b
  const n=fine?29:8,m=fine?27:8
  const edge=(u:number,t:number,d:number):V=>{
    const a=1.983*t-.418
    const sag=.011*(1-u*u)*Math.sin(t*Math.PI)
    const fold=.018*Math.sin(u*13.71+t*2.39)*Math.sin(t*3.14)+.01*Math.cos(u*24.1)
    const r=.212-sag+.034*t+fold+d
    return [.419+.263*u,1.69+r*Math.cos(a)+.021*t,-.292-r*Math.sin(a)+.006*u]
  }
  const rows=(d:number)=>Array.from({length:n+1},(_,j)=>
    Array.from({length:m+1},(_,i)=>edge(2*i/m-1,j/n,d)))
  const top=rows(.004),bottom=rows(0)
  skin(g,top,(i,j)=>shade(wax,(j===0||j===m?.71:.94)+.075*Math.sin(3.8*i+9.53*j)))
  skin(g,bottom,seal,false,true)
  for(const s of sides){
    const i=s===1?m:0
    for(let j=0;j<n;j++)g.face([top[j][i],top[j+1][i],bottom[j+1][i],bottom[j][i]],wax,[s,0,0])
    const end=s>0?n:0
    for(let j=0;j<m;j++)g.face([top[end][j],top[end][j+1],bottom[end][j+1],bottom[end][j]],wax,
      s>0?[0,-1,-.04]:[0,-.39,1])
    const run=Array.from({length:n+1},(_,j)=>edge(s,j/n,.003))
    strand(g,cord,run,.008,fine?8:5)
    const first=run[0],last=run[n]
    const grip:V=[.419+.273*s,1.737,-.272]
    g.pipe(iron,grip,first,.021,b.n)
    g.pipe(blackened,last,grip,.017,b.n)
    if(!fine)continue
    const seam=Array.from({length:n+1},(_,j)=>edge(s*(1-2/m),j/n,.004))
    for(let j=0;j<n;j+=2)g.pipe(dust,seam[j],seam[j+1],.0018,6)
    const pin=add(grip,[.027*s,0,0])
    g.band(iron,pin,-.097,.019,.039,0,.005,b.n,side(s))
    socketHead(g,add(pin,[.019*s,0,0]),[s,0,0],.019)
  }
  for(const t of [0,1]){
    const a=t===0?top[0]:top[n]
    strand(g,t===0?black:wax,a,.009,fine?9:5)
  }
}

function receipts(b:Bench){
  const {g,fine}=b,n=fine?23:8
  const c:V=[.568,.392,.473]
  const p=(x:number,y:number,z:number)=>add(c,[x,y,z])
  g.box(black,c,[.526,.436,.284],.021)
  milled(g,oiled,p(0,.009,.149),.491,.421,.061,.027,.007,fine?6:1)
  vernier(b,p(.097,.026,.181),.103,-.172)
  g.box(gum,p(-.106,.044,.189),[.126,.249,.047],.006)
  const pay=p(-.112,.069,.214)
  g.box(steel,pay,[.069,.176,.031],.004)
  g.box(black,add(pay,[0,0,.017]),[.013,.154,.028],.004)
  g.box(glass,p(-.013,-.127,.184),[.331,.077,.026],.004)
  if(fine)label(b,p(-.021,-.129,.197),'SHEET',.046,dim)
  else g.box(dim,p(-.034,-.126,.199),[.108,.019,.011])
  // Paper offcuts fall into the removable insert behind this pull.
  const pull:V=[-.446,.304,.497]
  g.box(sienna,pull,[.721,.264,.247],.019)
  g.box(ebon,add(pull,[0,.018,.133]),[.611,.168,.058],.013)
  g.box(panel,add(pull,[0,.047,.157]),[.521,.076,.031],.009)
  formedTube(g,alloy,[add(pull,[-.193,-.031,.127]),add(pull,[-.193,-.033,.224]),
    add(pull,[.193,-.033,.224]),add(pull,[.193,-.031,.127])],.016,.036,b.n)
  label(b,add(pull,[0,.047,.1725]),'TRIM',.042)
  const drive:V=[.824,.724,-.129]
  g.box(lead,drive,[.209,.289,.546],.026)
  g.box(black,add(drive,[.102,0,.022]),[.076,.219,.371],.012)
  for(let i=-2;i<=2;i++)g.box(collar,add(drive,[.146,i*.033,.014]),[.039,.017,.305],.004)
  const jack=add(drive,[.053,.059,.233])
  g.band(iron,jack,-.036,.134,.079,0,.011,n,front)
  const path:V[]=[add(jack,[0,0,.103]),[.924,.714,.441],[.737,.612,.536],p(.147,.089,.094)]
  loom(b,path,.023)
  const back:V=[.416,.538,-.417]
  g.box(lead,back,[.471,.656,.35],.021)
  g.box(blackened,add(back,[0,-.008,-.172]),[.436,.611,.053],.011)
  for(const s of sides){
    const hub=add(back,[0,.127*s,-.194])
    g.band(iron,hub,-.097,.051,.114,0,.01,n,front)
    g.band(s===-1?ox:steel,hub,-.126,-.061,.063,0,.008,6,front)
    if(fine)socketHead(g,add(hub,[0,0,-.126]),wall[0],.024)
  }
  if(!fine)return
  boltSet(g,p(0,.009,.1795),.443,.346,.01)
  boltSet(g,add(pull,[0,0,.1235]),.647,.191,.012)
  boltSet(g,add(back,[0,-.008,-.1985]),.372,.553,.012,wall)
  gland(b,add(jack,[0,0,.134]),[.1,-.093,1],.021)
  const waste:V=[-.847,.751,.471]
  g.box(black,waste,[.164,.171,.196],.012)
  g.band(lead,waste,-.03,.169,.067,0,.009,n,front)
  socketHead(g,add(waste,[0,0,.169]),Z,.019)
  const plate:V=[-.466,.898,.708]
  g.box(lead,plate,[.612,.119,.091],.013)
  label(b,add(plate,[0,0,.0455]),'SOLAR',.065)
  weld(g,add(plate,[-.232,-.045,.0455]),add(plate,[-.084,-.045,.0455]),Z,.003)
  for(const s of sides){
    const screw=add(plate,[s*.269,.017,.0455])
    socketHead(g,screw,Z,.012)
    weep(g,screw,[.002,-.051,0],Z,.021,s+12)
  }
  louvre(b,[.444,.712,.541],.214,.129,6)
}
