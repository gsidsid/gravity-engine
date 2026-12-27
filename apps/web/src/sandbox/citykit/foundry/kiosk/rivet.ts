// Salt flats. No grid-powered heater: the repair head sets a crimp into
// worn freight belting, using a counterweighted flywheel and screw feed.
// The wheel sits high in the open so abrasive dust falls out of the frame.
import { add, along, cross, mul, sub, X, Y, Z, type Axes, type V } from '../../../vessel/geometry'
import { metal, formedTube, milled } from '../../../port/metalwork'
import {
  alloy, bezier, carbon, forge, front, lateral, seal, shade, sides, skin, socketHead,
  steel, strand, tau, vertical,
} from '../form.ts'
import { cast, basalt } from '../mineral.ts'
import { scuff, weep, weld } from '../wear.ts'
import {
  type Bench, black, boltSet, bronze, cord, dim, dust, gland, glass, gum, iron,
  label, louvre, oiled, ox, panel, sector, side, slate, type as ink, up, vernier, wall,
} from './fixtures.ts'
import { reader, loom } from './textile.ts'

const roll:V=[-.41,1.895,-.242]
const eye:V=[-.078,0,.381]
const gunmetal=metal.satin(0x615b51)
const terra=metal.enamel(0x784731)
const oxide=metal.grit(0x7d624d)
const wrap=metal.cord(0x66614f)
const brass=metal.turned(0x988063)
const powder=metal.grit(0xb09d80)

function trellis(b:Bench){
  const {g,fine}=b,n=fine?24:8
  // Low H-skid and raking columns. Both front feet are clear of the
  // leveler, which carries the drive loop within its central sleeve.
  const a:V=[-.714,0,-.469]
  g.band(gum,a,0,.035,.196,0,.008,n,up)
  g.band(iron,a,.023,.128,.173,0,.013,n,up)
  g.band(seal,a,.106,.16,.145,0,.012,n,up)
  for(const s of sides){
    const x=.723*s
    const skid:V=[x,0,-.11]
    g.loft(slate,[
      [-.656,.144,.074,.014,0,.102],[-.542,.156,.082,.016,0,.11],
      [.522,.096,.059,.012,0,.087],[.681,.089,.046,.014,0,.074],
    ],skid,front)
    for(const z of [.494,-.722]){
      g.box(black,[x,.022,z],[.164,.044,.094],.009)
    }
    const foot:V=[x,.123,.423],upper:V=[x*.891,.839,.096]
    g.loft(panel,[
      [0,.081,.092,.013],[.14,.072,.074,.013],[.598,.038,.049,.011],[.792,.06,.063,.006],
    ],foot,along(foot,upper))
    g.pipe(iron,add(skid,[0,.078,-.376]),upper,.057,n)
    for(const y of [.318,.62]){
      const d=(y-.123)/.716
      const p:V=[x-.109*x*d,y,.423-.327*d]
      g.band(terra,p,-.029,.029,y>.4?.071:.094,.047,.006,n,along(foot,upper))
    }
    const toe=add(skid,[0,.147,.593])
    g.band(iron,toe,-.018,.017,.061,0,.005,n,up)
    g.band(black,toe,.014,.037,.041,0,.004,6,up)
    if(fine){
      socketHead(g,add(toe,[0,.037,0]),Y,.018)
      const p:V=[x,.093,-.534]
      g.pipe(iron,add(p,[-.167,0,0]),add(p,[.167,0,0]),.061,n)
      socketHead(g,add(p,[s*.167,0,0]),[s,0,0],.03)
    }
  }
  g.beam(iron,[-.714,.143,-.492],[.713,.134,-.492],.138,.145)
  g.box(black,[-.037,.79,.254],[1.769,.119,.823],.018)
  g.box(oiled,[-.036,.868,.262],[1.793,.078,.852],.013)
  g.box(cold,[-.037,.798,.643],[1.719,.074,.099],.009)
  // Both axle cheeks on an open A-frame. There is no mass behind the
  // spokes except the pawl and a single inclined strap stay.
  g.pipe(zinc,[-.704,.12,-.494],[-.459,1.894,-.49],.084,n)
  g.beam(panel,[-.626,.804,.019],[-.432,1.875,-.461],.106,.128)
  g.beam(iron,[.546,.113,-.48],[-.382,1.819,-.478],.103,.117)
  const hub=add(roll,[0,0,-.189])
  g.band(black,hub,-.133,.156,.153,0,.012,n,front)
  g.band(iron,hub,-.154,.119,.132,0,.008,n,front)
  if(!fine)return
  g.band(terra,hub,-.186,-.131,.112,0,.007,n,front)
  g.band(alloy,hub,-.209,-.168,.081,0,.004,6,front)
  socketHead(g,add(hub,[0,0,-.209]),wall[0],.043)
  for(let k=0;k<6;k++){
    const q=tau*k/6
    const lug=add(a,[.147*Math.sin(q),.128,.147*Math.cos(q)])
    socketHead(g,lug,Y,.012)
  }
  for(let k=0;k<9;k++){
    const u=-.817+k*.184
    socketHead(g,[u,.798,.6925],Z,.008)
    weep(g,[u,.795,.6925],[.004,-.021,0],Z,.012,k+72)
  }
  label(b,[.183,.791,.6925],'COLD SET',.036)
}

const cold=metal.satin(0x777669)
const zinc=metal.satin(0x534d48)

function flywheel(b:Bench){
  const {g,fine}=b,n=fine?72:24
  const p=(u:number,v:number,w:number)=>add(roll,[u,v,w])
  g.band(alloy,roll,-.44,.242,.056,0,.004,n,front)
  g.band(iron,roll,-.112,.119,.123,0,.008,n,front)
  g.band(terra,roll,-.016,.139,.094,0,.013,n,front)
  g.band(black,roll,.124,.163,.078,0,.003,n,front)
  // Flywheel tire includes a V groove for the idler return and an inner
  // square shoulder for the fixing shoes. A single counterweight sits low.
  g.turn(gunmetal,roll,[
    [-.071,.49],[-.069,.563],[-.059,.57],[-.041,.57],[-.032,.547],[-.014,.547],
    [-.008,.57],[.069,.57],[.076,.56],[.076,.51],[.062,.492],[-.071,.49],
  ],n,front)
  g.band(ox,roll,.055,.081,.553,.521,.003,n,front)
  sector(g,black,roll,[
    [-.05,.381],[-.049,.496],[.061,.5],[.061,.412],[.044,.381],
  ],fine?16:6,front,-1.97,-1.184)
  for(let j=0;j<8;j++){
    const a=tau*j/8+.09,u:V=[Math.cos(a),Math.sin(a),0],v:V=[-Math.sin(a),Math.cos(a),0]
    const ax:Axes=[u,v,Z]
    forge(g,j===3?iron:panel,roll,ax,[
      [.082,.042,.051],[.132,.039,.047,.006],[.329,.023,.031,.024],
      [.46,.036,.038,.018],[.502,.051,.041,.01],
    ],fine?16:6)
    const shoe=add(roll,mul(u,.476))
    g.loft(iron,[[-.017,.062,.046,.004],[.024,.068,.046,.004]],shoe,ax)
    if(fine){
      socketHead(g,add(shoe,[0,0,.046]),Z,.013,steel)
      socketHead(g,add(roll,add(mul(u,.531),[0,0,.081])),Z,.011)
      socketHead(g,add(roll,add(mul(u,.531),[0,0,-.07])),wall[0],.011)
    }
  }
  const crank=p(.097,-.067,.155)
  g.beam(black,p(0,0,.14),crank,.062,.042)
  g.band(steel,crank,-.079,.069,.036,0,.003,n,front)
  const push:V=[-.087,1.192,-.042]
  g.pipe(alloy,crank,push,.034,n)
  g.band(terra,push,-.074,.06,.099,0,.009,n,front)
  if(!fine)return
  socketHead(g,add(crank,[0,0,.069]),Z,.019)
  g.band(oiled,roll,.159,.18,.073,.046,.003,24,front)
  socketHead(g,add(roll,[0,0,.242]),Z,.034)
  for(let j=0;j<48;j++){
    const t=tau*j/48
    const a=p(.566*Math.cos(t),.566*Math.sin(t),.024)
    const axis:Axes=[[Math.cos(t),Math.sin(t),0],[-Math.sin(t),Math.cos(t),0],Z]
    g.loft(black,[[-.003,.014,.023,.002],[.019,.011,.019,.002]],a,axis)
  }
}

export function rivet(b:Bench){
  trellis(b)
  flywheel(b)
  drive(b)
  hood(b)
  anvil(b)
  magazine(b)
  service(b)
  reader(b)
}

function anvil(b:Bench){
  const {g,fine}=b,n=fine?28:8
  // C-shaped anvil and the forged ram that runs through its nose.
  const o:V=[eye[0],0,-.082]
  g.loft(iron,[
    [.659,.139,.139,.027],[.774,.109,.153,.023],[1.014,.101,.11,.018],
    [1.216,.079,.081,.019],[1.352,.092,.141,.019],
  ],o,vertical)
  g.loft(terra,[
    [-.171,.066,.056,.007],[.001,.139,.096,.011],[.107,.117,.071,.006,0,.006],
    [.259,.084,.055,.008,0,-.016],[.343,.093,.067,.009,0,-.051],[.484,.082,.068,.009,0,-.074],
  ],[-.078,1.315,0],front)
  g.band(black,eye,1.142,1.319,.081,0,.011,n,up)
  g.band(steel,eye,1.126,1.184,.087,0,.009,n,up)
  g.band(guideStock,eye,1.006,1.141,.044,0,.003,n,up)
  g.band(carbon,eye,.994,1.028,.052,0,.004,8,up)
  g.band(iron,eye,.966,1.017,.021,0,.003,n,up)
  g.band(alloy,eye,.958,.982,.009,0,.001,n,up)
  g.band(black,eye,.895,.943,.132,0,.008,n,up)
  g.band(steel,eye,.937,.951,.116,0,.003,n,up)
  // A trial splice between the live clamps. New and salvaged belt stock
  // have dissimilar warp; a toothed joining strip fixes the pitch.
  const c:V=add(eye,[0,.958,0])
  for(const s of sides){
    const dir=s===1?ox:wrap
    const center=add(c,[s*.211,-.001,0])
    g.box(dir,center,[.408,.014,.142],.004)
    g.box(black,add(center,[s*.031,-.036,0]),[.267,.043,.196],.006)
    const jaw=add(center,[s*.123,0,0])
    g.box(iron,jaw,[.068,.082,.229],.009)
    g.band(black,jaw,.022,.073,.039,0,.006,n,up)
    g.band(bronze,jaw,.069,.096,.024,0,.003,6,up)
    g.pipe(zinc,add(jaw,[-.069,.086,.004]),add(jaw,[.064,.086,.004]),.008,n)
    if(!fine)continue
    for(const t of sides){
      const a=add(c,[s*.028,.005,t*.061])
      const path=Array.from({length:48},(_,i):V=>add(a,[s*(.278*i/47),.0007*Math.cos(4.43*i),.002*Math.sin(2.63*i)]))
      strand(g,brass,path,.0018,5)
      for(let k=0;k<6;k++){
        const at=add(c,[s*(k*.041+.059),.005,.033*t])
        g.band(zinc,at,-.001,.003,.011,0,.0004,14,up)
        g.band(ink,at,.002,.004,.009,.007,.00024,14,up)
      }
    }
    const cup=add(eye,[s*.081,1.247,.042])
    g.band(iron,cup,-.014,.011,.038,0,.004,16,side(s))
    socketHead(g,add(cup,[s*.011,0,0]),[s,0,0],.017)
  }
  g.box(iron,c,[.041,.013,.129],.002)
  if(!fine)return
  for(let i=0;i<7;i++){
    const p=add(c,[0,.007,-.05+i*.017])
    g.pipe(steel,add(p,[-.021,0,0]),add(p,[.018,.001,.003]),.0043,8)
  }
  for(let i=0;i<8;i++){
    const t=tau*i/8
    const p=add(eye,[.063*Math.sin(t),1.126,.063*Math.cos(t)])
    socketHead(g,p,[0,-1,0],.006)
  }
  const drop:V=[-.164,1.291,.166]
  formedTube(g,wiring,[drop,[-.351,1.17,.159],[-.16,1.016,-.036]],.008,.064,11)
  g.band(iron,drop,-.029,.016,.02,0,.003,12,side(-1))
  scuff(g,[-.127,1.201,.484],[-.074,1.28,.484],Z,.004,31)
}

const wiring=metal.cord(0x303534)
const guideStock=metal.turned(0xaf966d)

function magazine(b:Bench){
  const {g,fine}=b
  // A cone of eyelets drops into a singulator and a gravity track.
  // A hinged screen keeps the stock clear of the rotating wheel.
  const p:V=[.612,0,-.069],n=fine?44:10
  g.band(zinc,p,.752,1.847,.09,0,.017,n,up)
  g.band(oiled,p,.897,1.366,.119,.072,.011,n,up)
  g.turn(ox,p,[
    [1.465,.06],[1.496,.141],[1.693,.278],[1.891,.316],[1.944,.321],
    [1.958,.319],[1.964,.308],[1.957,.3],[1.914,.299],[1.78,.269],
    [1.662,.237],[1.509,.054],[1.509,0],
  ],n,up)
  g.band(steel,p,1.9,1.923,.331,.31,.005,n,up)
  g.band(black,p,1.398,1.558,.177,0,.012,n,up)
  // Spill lip and bolted inspection port.
  const port:V=[.609,1.669,.17]
  g.box(black,port,[.209,.189,.109],.017)
  g.box(glass,add(port,[0,.006,.056]),[.166,.131,.026],.011)
  const feed:V=[.526,1.446,.07]
  const end:V=[-.028,1.188,.434]
  const axis=along(feed,end)
  const span=Math.hypot(...sub(end,feed))
  g.loft(black,[[0,.027,.043,.003],[span,.027,.043,.003]],feed,axis)
  for(const s of sides){
    const d=add(mul(axis[1],.028*s),mul(axis[2],-.013))
    g.pipe(brass,add(add(feed,d),mul(axis[0],-.014)),add(add(end,d),mul(axis[0],.008)),.009,n)
  }
  const deck:V=[.601,1.094,.183]
  g.box(iron,deck,[.339,.309,.391],.013)
  g.box(black,add(deck,[0,0,.194]),[.306,.272,.052],.008)
  g.box(panel,add(deck,[0,0,.223]),[.281,.241,.027],.006)
  vernier(b,add(deck,[.036,-.017,.2365]),.081,1.442)
  if(!fine)return
  label(b,add(deck,[.016,.087,.2365]),'SET',.029)
  for(let i=0;i<6;i++){
    const p=add(deck,[-.086,-.069+i*.026,.237])
    g.box(i>3?zinc:dim,p,[.033,.011,.005])
  }
  boltSet(g,add(port,[0,0,.0545]),.186,.126,.006)
  for(let j=0;j<18;j++){
    const t=tau*j/18
    socketHead(g,add(p,[.326*Math.sin(t),1.906,.326*Math.cos(t)]),[Math.sin(t),0,Math.cos(t)],.009)
  }
  g.band(black,p,1.746,1.792,.278,0,.008,n,up)
  // Irregular hex packing. Two rows have already dropped to the track.
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
    const u=.052*i+.024*(j%2),v=.049*j
    if(u*u+v*v>.0495||(j<0&&Math.abs(i)<1.5))continue
    const stem=add(p,[u,1.788,v])
    const h=.026+.041*(.5+.5*Math.sin(i*1.713+j*73.83))
    g.band(i%2?bronze:alloy,stem,0,h,.024,.012,.001,12,up)
  }
  for(let j=0;j<12;j++){
    const pos=add(feed,mul(sub(end,feed),.09+j*.071))
    const at=add(pos,mul(axis[1],.023))
    const ax:Axes=[axis[1],axis[2],axis[0]]
    g.band(j>9?steel:bronze,at,-.004,.009,.022,.011,.001,12,ax)
  }
  const latch:V=add(p,[.126,1.481,0])
  g.band(black,latch,-.016,.07,.043,0,.003,12,lateral)
  socketHead(g,add(latch,[.07,0,0]),X,.019)
}

// Closed two-sheave drive. The lower capstan turns a ratchet on each
// pedal stroke. Both tangent points follow from the actual pitch radii.
function drive(b:Bench){
  const {g,fine}=b,n=fine?44:12
  const top=add(roll,[0,0,-.023]),bottom:V=[top[0],.435,top[2]]
  const pitch=.556,r=.137
  const theta=Math.asin((pitch-r)/(top[1]-bottom[1]))
  const contact=(p:V,a:number,d:number)=>add(p,[d*Math.cos(a),d*Math.sin(a),0])
  g.band(iron,bottom,-.289,.098,.045,0,.003,n,front)
  g.band(gunmetal,bottom,-.081,.061,.109,0,.01,n,front)
  g.turn(steel,bottom,[
    [-.037,.089],[-.037,.14],[-.03,.148],[-.015,.148],
    [-.009,.13],[.009,.13],[.015,.148],[.034,.148],[.04,.139],[.04,.089],
  ],n,front)
  const path:V[]=[]
  for(let i=0;i<=n;i++)path.push(contact(top,-theta+(Math.PI+theta*2)*i/n,pitch))
  for(let i=0;i<=n;i++)path.push(contact(bottom,Math.PI+theta+(Math.PI-theta*2)*i/n,r))
  path.push(path[0])
  const cheeks=path.map(p=>{
    const q=sub(p,p[1]>1?top:bottom),u=mul(q,1/Math.hypot(...q))
    return [[-.01,.006],[.011,.012],[.011,-.012],[-.01,-.006]].map(([d,z])=>add(add(p,mul(u,d)),[0,0,z]))
  })
  for(let j=0;j<4;j++)skin(g,cheeks.map(a=>[a[j],a[(j+1)%4]]),j===1?cord:gum)
  const hub=add(bottom,[0,0,-.207])
  g.band(black,hub,-.091,.098,.109,0,.011,n,front)
  g.box(iron,add(hub,[0,-.148,0]),[.156,.208,.151],.014)
  g.band(bronze,bottom,.053,.104,.078,0,.006,n,front)
  const pin=add(bottom,[.047,.027,.111])
  g.band(iron,pin,-.034,.036,.028,0,.004,8,front)
  const pivot:V=[-.409,.187,.227]
  g.pipe(steel,add(pivot,[0,0,-.679]),add(pivot,[0,0,.128]),.026,n)
  const dog=add(pivot,[-.092,.051,-.373])
  g.beam(iron,add(pivot,[0,0,-.373]),dog,.048,.041)
  g.pipe(terra,dog,pin,.022,n)
  g.band(black,dog,-.032,.041,.035,0,.004,n,front)
  g.beam(iron,[-.701,.16,.243],[-.379,.172,.243],.089,.108)
  g.band(zinc,pivot,-.027,.088,.076,0,.006,n,front)
  const toe:V=[-.121,.147,.566]
  const elbow=add(pivot,[0,0,.094]),cap=add(toe,[0,0,-.199])
  g.beam(gunmetal,elbow,cap,.067,.056)
  g.beam(iron,cap,toe,.069,.054)
  g.box(black,toe,[.303,.041,.217],.013)
  g.box(gum,add(toe,[0,.023,0]),[.289,.022,.2],.009)
  for(let j=-3;j<=3;j++){
    g.box(slate,add(toe,[0,.033,.023*j]),[.239,.011,.009],.002)
  }
  const out=add(cap,[-.006,0,.031])
  const ret=add(out,[0,.609,0])
  g.pipe(steel,out,ret,.012,n)
  for(const s of sides)g.band(s<0?brass:gunmetal,s<0?out:ret,-.026,.032,.047,0,.005,n,up)
  if(!fine){
    g.band(gunmetal,out,.02,.591,.031,.009,.002,10,up)
    return
  }
  const spring=Array.from({length:235},(_,i)=>{
    const t=i/234*18*tau
    return add(out,[Math.cos(t)*.026,.026+.561*i/234,Math.sin(t)*.026])
  })
  strand(g,zinc,spring,.0068,7)
  socketHead(g,add(pin,[0,0,.036]),Z,.015)
  socketHead(g,add(dog,[0,0,.041]),Z,.017)
  socketHead(g,add(hub,[0,0,-.091]),wall[0],.038)
  for(let j=0;j<23;j++){
    const a=tau*j/23
    const radial:V=[Math.cos(a),Math.sin(a),0],tan=cross(Z,radial)
    const pos=add(bottom,mul(radial,.109))
    g.loft(gunmetal,[[-.013,.011,.014,.003,0,.055],[.016,.007,.012,.001,.008,.056]],pos,[radial,tan,Z])
  }
  for(const s of sides)for(const t of sides){
    socketHead(g,add(toe,[s*.132,.034,t*.078]),Y,.007)
  }
  for(let j=-2;j<=3;j++){
    scuff(g,add(toe,[-.083,.0385,.023*j]),add(toe,[.019,.0385,.023*j+.002]),Y,.005,j+76,dust)
  }
}

// The sand-facing return is the in-situ anchor. A hard brake line and an
// inspection latch are accessible from the back of the hood without
// threading a hand through the wheel. Hood clearance above teeth is 31mm.
function hood(b:Bench){
  const {g,fine}=b
  const out:Axes=[[-1,0,0],Z,Y]
  cast(g,basalt,[-1.119,1.302,-.36],out,1.043,2.604,.107,fine,
    {lot:44,batter:[.11,.251],ties:[2,5]})
  cast(g,oxide,[-.961,.278,.17],front,.431,.546,.937,fine,
    {lot:79,batter:[0,.078],ties:[1,2]})
  g.box(gunmetal,[-.841,1.855,-.511],[.564,.143,.163],.012)
  g.loft(gunmetal,[
    [-1.167,.076,.226,.018],[-.92,.077,.194,.011],[-.106,.063,.181,.01],
    [.019,.049,.163,.008,.016,-.011],
  ],[0,2.588,-.251],lateral)
  g.loft(black,[
    [-1.149,.153,.054,.009],[-.957,.147,.046,.011],
    [-.152,.104,.047,.01],[.008,.077,.04,.007,.026],
  ],[0,2.518,-.051],lateral)
  sector(g,slate,roll,[
    [-.121,.606],[-.121,.63],[-.106,.641],[.171,.641],
    [.179,.629],[.179,.606],
  ],fine?38:9,front,1.62,3.179)
  sector(g,panel,roll,[
    [.134,.535],[.134,.631],[.163,.635],[.18,.618],[.18,.544],[.171,.535],
  ],fine?38:9,front,1.641,3.151)
  const c:V=[-.672,2.503,.001]
  milled(g,panel,c,.787,.172,.035,.016,.005,fine?5:1)
  milled(g,zinc,add(c,[.46,.006,0]),.127,.146,.034,.01,.004,fine?4:1)
  label(b,add(c,[-.015,0,.0175]),'RIVET',.108,powder)
  label(b,add(c,[.46,.006,.017]),'04',.061,dim)
  for(let k=0;k<4;k++){
    const p=add(roll,[0,0,.17])
    const t=2.049+.29*k
    const u:V=[Math.cos(t),Math.sin(t),0],v=cross(Z,u)
    g.loft(terra,[[.548,.034,.019,.002],[.63,.028,.018,.003]],p,[u,v,Z])
    if(fine)socketHead(g,add(add(p,mul(u,.611)),mul(Z,.0184)),Z,.014)
  }
  const d:V=[-1.077,1.622,.068]
  g.box(black,d,[.214,.793,.228],.011)
  g.box(terra,add(d,[0,.032,.115]),[.189,.689,.048],.009)
  louvre(b,add(d,[0,-.056,.146]),.137,.394,18,zinc)
  const ready=add(d,[0,.254,.147])
  g.band(black,ready,-.032,.029,.074,0,.01,fine?28:10,front)
  g.band(dim,ready,.023,.041,.054,0,.007,fine?28:10,front)
  const brake:V=[-.808,2.451,-.501]
  g.pipe(zinc,brake,[-.735,1.82,-.506],.027,fine?20:8)
  g.box(black,brake,[.407,.244,.19],.015)
  g.band(iron,brake,-.117,.217,.077,0,.012,fine?24:9,front)
  loom(b,[[-.965,2.417,-.593],[-.978,2.157,-.636],[-.927,1.51,-.731],
    [-.939,.906,-.683],[-.961,.495,-.676]],.025)
  if(!fine)return
  boltSet(g,add(c,[0,0,.0175]),.736,.123,.009)
  boltSet(g,add(brake,[0,0,-.095]),.363,.192,.011,wall)
  weld(g,[-.907,2.35,-.596],[-.709,2.35,-.596],wall[0],.006)
  for(const s of sides){
    const p=add(d,[s*.078,.344,.139])
    socketHead(g,p,Z,.008)
    weep(g,p,[.004,-.174,0],Z,.018,24+s)
  }
  const cover:V=[-1.118,1.061,-.302]
  g.band(steel,cover,-.077,.022,.193,0,.013,42,out)
  g.band(slate,cover,.014,.048,.162,0,.011,42,out)
  g.band(black,cover,.035,.052,.137,.116,.003,42,out)
  for(let i=0;i<8;i++){
    const angle=tau*i/8
    socketHead(g,add(cover,[-.048,.148*Math.sin(angle),.148*Math.cos(angle)]),out[0],.011)
  }
  const u=add(cover,[-.042,0,0])
  formedTube(g,iron,[add(u,[0,-.076,0]),add(u,[-.032,-.076,0]),add(u,[-.032,.076,0]),
    add(u,[0,.076,0])],.013,.019,12)
  const frame=add(brake,[.006,.029,-.106])
  g.box(ox,frame,[.189,.064,.037],.005)
  for(let i=0;i<9;i++){
    g.box(shade(powder,.89),add(frame,[-.069+i*.017,0,-.019]),[.006,.047,.003])
  }
  for(let j=0;j<6;j++){
    const p:V=[-1.183,1.322+.119*j,.067]
    socketHead(g,p,[-1,0,0],.009)
  }
}

// The cabinet and the pivot each get a manual grease cup. A drip tray
// below the left feed vise holds a bundle of copper clips and waste pins.
function service(b:Bench){
  const {g,fine}=b,n=fine?27:8
  const head:V=[-.078,1.254,.484]
  const block:V=[.618,1.26,.187]
  g.box(black,block,[.393,.047,.462],.012)
  g.box(ox,add(block,[0,.02,-.042]),[.386,.039,.361],.008)
  g.band(iron,head,-.027,.009,.055,0,.005,n,front)
  g.band(black,head,.006,.019,.044,0,.003,n,front)
  g.band(alloy,head,.016,.027,.027,0,.003,6,front)
  const psi:V=[.771,1.159,.237]
  gland(b,psi,X,.02)
  loom(b,[psi,[.972,1.16,.235],[.967,1.006,-.179],[.623,1.014,-.12]],.021)
  const ring:V=[.612,1.333,-.069]
  g.band(terra,ring,-.015,.071,.137,.083,.009,n,up)
  const brace:V=[.61,1.489,-.215],toe:V=[.724,.757,-.066]
  g.beam(slate,brace,toe,.086,.089)
  const feed:V=[.603,1.385,.053]
  const reel:V=[-.061,1.308,.216]
  const guide=bezier(feed,[.326,1.721,.097],[.186,1.023,.203],reel,fine?41:12)
  strand(g,cord,guide,.009,fine?10:6)
  g.band(bronze,feed,-.017,.023,.031,0,.004,n,front)
  const left:V=[-.639,.722,.204]
  g.loft(zinc,[
    [-.346,.097,.084,.012],[.184,.105,.103,.019],[.337,.126,.129,.017],
  ],left,front)
  const tray:V=add(left,[0,-.061,.429])
  g.box(black,tray,[.239,.036,.266],.004)
  for(const s of sides){
    g.box(iron,add(tray,[s*.114,.048,0]),[.017,.093,.269],.004)
  }
  g.box(terra,add(tray,[0,.034,.138]),[.249,.096,.027],.008)
  g.box(oiled,add(tray,[0,.035,.159]),[.137,.042,.039],.007)
  // Felt-lined landing pad to keep brass jaws clear of the chipped top.
  const pad:V=[-.679,.911,.32]
  milled(g,gum,pad,.386,.016,.62,.005,.002,2)
  for(let j=0;j<5;j++){
    const h=.025+.02*Math.sin(.713*j)
    g.box(j===2?zinc:brass,add(pad,[.033*j-.079,h*.5+.007,.056]),[.019,h,.236],.004)
  }
  const fill:V=[-.221,1.383,.082]
  g.pipe(oiled,fill,[-.136,1.317,.117],.023,n)
  g.band(brass,fill,-.018,.024,.036,0,.007,n,up)
  g.band(glass,fill,.011,.093,.029,0,.004,n,up)
  g.band(iron,fill,.083,.107,.039,0,.004,n,up)
  const oil:V=[.907,1.28,.145]
  g.pipe(iron,oil,[.764,1.226,.152],.026,n)
  g.band(gunmetal,oil,-.017,.029,.056,0,.006,n,up)
  g.band(glass,oil,.024,.172,.043,0,.006,n,up)
  g.band(terra,oil,.155,.198,.058,0,.005,n,up)
  const relief:V=[.61,.803,.691]
  g.box(zinc,relief,[.301,.071,.031],.004)
  g.box(black,add(relief,[0,0,.017]),[.235,.041,.014],.002)
  if(!fine)return
  for(let i=0;i<4;i++){
    g.box(i===1?dim:glass,add(relief,[-.086+i*.055,0,.024]),[.041,.023,.003])
    g.box(i===2?steel:gasket,add(head,[.03,.025-.017*i,.019]),[.012,.003,.004])
  }
  boltSet(g,add(relief,[0,0,.0155]),.273,.041,.005)
  socketHead(g,add(head,[0,0,.027]),Z,.016)
  for(let k=0;k<12;k++){
    const p=add(oil,[0,.039+k*.008,.043])
    g.box(ink,p,[k%4?.009:.021,.002,.003])
  }
  label(b,[.611,1.667,.239],'L7',.042,dim)
  for(let j=0;j<11;j++){
    const q=add(tray,[-.087+.033*(j%6),.036,.04-.05*Math.floor(j/6)+.017*Math.sin(j*7.728)])
    g.band(bronze,q,-.019,.017,.013,.007,.002,14,up)
    g.pipe(steel,add(q,[0,-.017,0]),add(q,[0,.026,.012]),.005,n)
  }
  for(let j=0;j<19;j++){
    const at=add(pad,[-.123,.008,-.204+j*.017])
    g.beam(slate,at,add(at,[.213,0,.013]),.004,.002)
  }
  for(const s of sides){
    const padEnd=add(pad,[s*.168,.008,.253])
    socketHead(g,padEnd,Y,.008)
    for(let k=0;k<5;k++)socketHead(g,[s*.304-.061+.126*k,.907,.657],Y,.007)
  }
  for(let j=0;j<12;j++){
    const u=-.091+.018*j,v=.481+.002*(j%4)
    scuff(g,[u,.907,v],[u+.011*Math.cos(j),.907,.526+.048*Math.cos(j*.49)],Y,.004,44+j)
  }
  const a:V=[.806,1.206,.078]
  g.box(ox,a,[.107,.037,.111],.008)
  g.pipe(zinc,add(a,[0,-.157,0]),a,.021,n)
  socketHead(g,add(a,[.0535,0,0]),X,.01)
  // Edge wear immediately at the exposed chip bin.
  scuff(g,add(tray,[-.116,.007,.1515]),add(tray,[.036,.003,.1515]),Z,.004,78)
  for(const s of sides){
    const p=add(tray,[s*.097,.037,.1515])
    socketHead(g,p,Z,.009)
    weep(g,p,[.002,-.039,0],Z,.009,57+s)
  }
}
const gasket=metal.elastic(0x343431)
