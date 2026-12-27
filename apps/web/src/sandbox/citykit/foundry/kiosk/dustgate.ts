// Pit street dry lock. No roof or liquid circuit. A blast from the
// inclined slot on the right pushes silt across the sprung walking bed.
// The left separator catches grit before it reaches the fabric exhaust.
import { add, cross, mul, sub, X,Y,Z, type Axes, type V } from '../../../vessel/geometry'
import { metal, formedTube, milled } from '../../../port/metalwork'
import {
  alloy, bezier, carbon, front, lateral, shade, sides, skin, socketHead,
  steel, strand, tau, vertical,
} from '../form.ts'
import { cast, basalt } from '../mineral.ts'
import { weep, scuff, weld } from '../wear.ts'
import {
  type Bench, black, boltSet, bronze, cord, dim, gland, glass,
  gum, iron, label, louvre, oiled, side, type as ink, up, vernier, wall,
} from './fixtures.ts'
import { loom } from './textile.ts'
import { scour } from './scour.ts'

const primer=metal.enamel(0x724531)
const felt=metal.grit(0x544c46)
const dustcoat=metal.grit(0x706553)
const drum=metal.satin(0x655950)
const wringer=metal.cord(0x746550)
const weldment=metal.satin(0x48443e)
const lead=metal.satin(0x615c51)
const dry=metal.satin(0x827465)
const gasket=metal.elastic(0x272724)
const intake:V=[-1.279,0,-.139]
const c=(x:number,y:number,z:number)=>add(intake,[x,y,z])

function cyclone(b:Bench){
  const {g,fine}=b,n=fine?47:14
  // A 580 mm discharge cone feeds into a screw-tightened catch drum.
  // The cabinet beside it is load-bearing. The swing tray has its own
  // floorplate and extends clear of the vacuum hose on the dirty side.
  g.loft(carbon,[
    [0,.463,.961,.047],[.119,.543,.984,.061],[.203,.487,.922,.049,-.01,.032],
  ],intake,vertical)
  const pan=c(-.028,.252,.137)
  g.box(drum,pan,[.801,.137,1.277],.029)
  g.band(weldment,intake,.255,.407,.387,0,.036,n,up)
  g.turn(primer,intake,[
    [.332,.211],[.333,.318],[.376,.342],[.486,.358],[.797,.361],[.844,.339],
    [.878,.266],[.881,.093],[.881,0],
  ],n,up)
  g.band(lead,intake,.783,.845,.39,.315,.011,n,up)
  g.band(black,intake,.837,.906,.347,0,.006,n,up)
  g.band(bronze,intake,.897,1.041,.126,0,.011,n,up)
  g.band(fin,intake,1.009,1.132,.177,0,.008,n,up)
  g.turn(drum,intake,[
    [1.119,.077],[1.122,.159],[1.338,.188],[2.356,.461],[2.435,.481],
    [2.913,.477],[3.012,.461],[3.029,.409],[3.031,.137],
  ],n,up)
  g.band(black,intake,2.276,2.39,.489,.409,.009,n,up)
  g.band(iron,intake,2.309,2.361,.518,.462,.009,n,up)
  g.band(primer,intake,2.928,3.031,.512,.391,.012,n,up)
  g.band(black,intake,3.021,3.084,.472,0,.015,n,up)
  g.band(lead,intake,3.068,3.149,.431,0,.017,n,up)
  g.band(ebon,intake,3.135,3.241,.209,0,.008,n,up)
  g.band(steel,intake,3.179,3.271,.217,.136,.011,n,up)
  g.turn(black,intake,[
    [3.239,.118],[3.242,.174],[3.372,.189],[3.387,.151],[3.39,.122],
  ],n,up)
  for(const s of sides){
    const z=.571*s
    const x=s>0?-.334:-.237
    const foot=c(x,.231,z),head=c(-.234,2.332,s*.419)
    g.beam(weldment,foot,head,.126,.173,.011)
    g.box(lead,foot,[.197,.169,.257],.021)
    const guard=[c(.398,.094,.614*s),c(.427,1.516,.554*s),
      c(.403,2.161,.414*s),head]
    formedTube(g,iron,guard,.047,.147,b.n)
    g.beam(black,c(-.231,2.345,.407*s),c(.356,2.341,.332*s),.142,.152)
    if(!fine)continue
    const pin=c(x-.016,.277,s*.645)
    g.band(ebon,pin,-.089,.093,.061,0,.008,8,lateral)
    socketHead(g,add(pin,[-.089,0,0]),[-1,0,0],.028)
    const lock=c(s*.249,.792,.277)
    g.box(lead,lock,[.133,.259,.102],.013)
    g.box(black,add(lock,[0,.027,.043]),[.077,.171,.054],.009)
    g.pipe(steel,add(lock,[-.073,.068,.071]),add(lock,[.067,.068,.071]),.018,b.n)
    socketHead(g,add(lock,[0,-.077,.051]),Z,.011)
  }
  // Stepped collector foot and control gate for bag removal.
  const lock=c(.012,.971,.153)
  g.band(black,lock,-.074,.059,.088,0,.005,n,front)
  g.band(steel,lock,.048,.104,.043,0,.003,n,front)
  g.beam(primer,lock,c(.193,1.06,.475),.044,.034)
  g.pipe(ebon,c(.171,1.052,.447),c(.22,1.074,.507),.043,b.n)
  if(!fine)return
  for(let j=0;j<16;j++){
    const t=tau*j/16
    const r:V=[Math.sin(t),0,Math.cos(t)]
    const p=add(c(0,3.031,0),mul(r,.492))
    g.band(ebon,p,-.122,.014,.024,0,.004,6,up)
    socketHead(g,add(p,[0,.014,0]),Y,.014)
    const shoe=add(c(0,2.335,0),mul(r,.516))
    socketHead(g,shoe,r,.019)
  }
  // Raised seam in the cone is a rolled and clamped lap, not a stripe.
  const spiral=Array.from({length:77},(_,i):V=>{
    const u=i/76,r=.189+.272*u
    return c(r*Math.cos(-1.13+u*4.27),1.336+1.02*u,r*Math.sin(-1.13+u*4.27))
  })
  strand(g,shade(drum,1.26),spiral,.012,8)
  const frontSeal=c(0,.552,.384)
  g.box(lead,frontSeal,[.364,.159,.118],.011)
  label(b,add(frontSeal,[0,0,.059]),'SILT',.069)
  boltSet(g,add(frontSeal,[0,0,.059]),.314,.113,.007)
}

const fin=metal.carbon(0x323332)
const ebon=metal.satin(0x2e302e)
export function dustgate(b:Bench){
  scour(b)
  cyclone(b)
  flow(b)
  ballast(b)
  receiver(b)
  controls(b)
  sock(b)
  service(b)
}

// Backwash tee is outside the dirty stream. Three collector lips rise
// from the same extraction trunk. The upper elbow actually enters the
// separator tangentially. This keeps the centre of the bore unobstructed.
function flow(b:Bench){
  const {g,fine}=b,n=fine?24:8
  const p:V=[-.801,.013,-.593]
  const port=add(p,[.021,2.671,.321])
  const route:V[]=[p,add(p,[0,2.052,0]),add(p,[-.049,2.607,.038]),port,c(.313,2.684,.263)]
  formedTube(g,lead,route,.134,.194,n)
  for(const y of [.417,1.314,2.011]){
    const plate=add(p,[0,y,0])
    g.band(black,plate,-.067,.047,.172,.117,.009,n,up)
    g.band(primer,plate,.047,.089,.167,.12,.007,n,up)
    g.box(iron,add(plate,[-.056,.168,0]),[.316,.421,.354],.026)
    const screen=add(plate,[.108,.181,0])
    g.box(black,screen,[.091,.368,.318],.021)
    const count=fine?9:4
    for(let j=0;j<count;j++){
      const z=(j/(count-1)-.5)*.266
      g.loft(felt,[[-.157,.012,.019,.003,-.009],[.164,.012,.021,.004,.011]],
        add(screen,[.049,0,z]),up)
    }
    if(!fine)continue
    for(const s of sides)for(const t of sides){
      const lug=add(plate,[.108,.186+.184*s,.133*t])
      g.band(weldment,lug,-.025,.044,.031,0,.004,b.n,lateral)
      socketHead(g,add(lug,[.044,0,0]),X,.014)
    }
  }
  const elbow=c(.441,2.665,.238)
  g.band(weldment,elbow,-.174,.053,.169,0,.018,n,lateral)
  g.band(ebon,elbow,.034,.112,.128,0,.013,8,lateral)
  g.band(lead,elbow,.081,.14,.086,0,.006,n,lateral)
  // The exhaust is a hat with a continuous annular discharge under
  // the skirt. Each of the four open sides has a sand-breaking baffle.
  g.turn(dry,intake,[
    [3.366,.135],[3.421,.342],[3.444,.392],[3.486,.392],
    [3.503,.362],[3.544,.231],[3.591,.177],[3.592,0],
  ],n,up)
  for(let i=0;i<4;i++){
    const theta=tau*(i+.45)/4,u:V=[Math.sin(theta),0,Math.cos(theta)]
    g.loft(fin,[[.149,.118,.028,.006],[.349,.074,.017,.004]],c(0,3.341,0),[u,Y,cross(u,Y)])
  }
  const dye=metal.satin(0x574e45)
  for(const s of sides){
    const brace=c(s*.353,2.687,.329)
    g.box(ebon,brace,[.093,.417,.14],.011)
    if(!fine)continue
    for(let j=0;j<4;j++)socketHead(g,add(brace,[0,-.137+.091*j,.07]),Z,.013)
  }
  const placard=c(0,2.658,.476)
  g.box(dye,placard,[.566,.291,.146],.026)
  g.box(felt,add(placard,[0,0,.073]),[.498,.245,.022],.006)
  g.box(ink,add(placard,[.152,.011,.083]),[.092,.119,.011],.004)
  if(!fine)return
  label(b,add(placard,[-.079,0,.084]),'V40',.106,ink)
  boltSet(g,add(placard,[0,0,.084]),.442,.186,.009)
  for(let j=0;j<5;j++){
    const p=add(placard,[.127+.012*j,.011,.09])
    g.box(j%3?oiled:ink,p,[.005,.093,.003])
  }
  socketHead(g,add(elbow,[.14,0,0]),X,.037)
  // Replaceable flap and a flexible air line along the slit in the cone.
  const q=c(-.398,1.985,.12)
  g.box(primer,q,[.175,.419,.392],.027)
  g.band(iron,q,-.035,.2,.13,0,.011,n,side(-1))
  g.band(ebon,q,.178,.231,.109,0,.009,n,side(-1))
  socketHead(g,add(q,[-.231,0,0]),[-1,0,0],.046)
  loom(b,[add(q,[-.118,.039,.07]),c(-.624,1.739,.267),
    c(-.542,.877,.349),c(-.342,.641,.446)],.023)
  const stem=c(-.307,.628,.258)
  g.box(lead,stem,[.143,.203,.478],.021)
  g.pipe(black,stem,add(stem,[0,.04,.231]),.089,14)
}

function ballast(b:Bench){
  const {g,fine}=b
  // The sill takes side impact before it reaches the nozzle rack. The
  // rear two webs are cut back to leave an open tank exchange pocket.
  cast(g,basalt,[1.296,.437,.939],front,1.102,.874,1.916,fine,
    {lot:41,batter:[.093,.217],ties:[3,2]})
  const pivot:V=[1.16,0,-.263]
  g.loft(iron,[
    [.687,.321,.582,.034],[1.087,.31,.489,.041,-.066,-.017],
    [1.573,.217,.355,.031,.025,.136],[2.288,.178,.303,.026,.209,.302],
    [2.537,.137,.269,.024,.218,.335],
  ],pivot,vertical)
  g.loft(weldment,[
    [.432,.116,.291,.031,-.181,.52],[1.128,.134,.234,.018,-.202,.53],
    [1.987,.082,.176,.018,-.084,.619],[2.876,.076,.112,.017,.138,.645],
  ],pivot,vertical)
  const c:V=[1.851,0,-.13]
  const ax:Axes=[X,[0,0,-1],Y]
  cast(g,dustcoat,add(c,[0,1.132,0]),ax,1.545,2.224,.204,fine,
    {lot:195,batter:[.837,-.04],ties:[2,5]})
  g.beam(carbon,[1.744,.592,.68],[1.692,2.113,-.816],.074,.147)
  // Five slanted slot injectors. The two lowest skim the deck, the
  // highest follows the throw of the crosswind damper.
  for(let j=0;j<5;j++){
    const x=.739+j*.041,y=.444+.368*j,z=.144-.083*j
    const slot:V=[x,y,z]
    g.loft(ebon,[
      [-.111,.103,.222,.021],[-.046,.128,.266,.023],[.042,.114,.214,.014],
      [.353,.075,.191,.026,.03,-.055],
    ],slot,lateral)
    g.box(dry,add(slot,[-.09,0,0]),[.094,.177,.421],.016)
    g.box(black,add(slot,[-.128,0,0]),[.046,.134,.38],.011)
    g.box(j===1||j===3?bronze:lead,add(slot,[-.151,0,0]),[.017,.031,.341],.003)
    if(!fine)continue
    for(const s of sides){
      const p=add(slot,[-.052,0,.208*s])
      g.band(iron,p,-.136,.087,.06,0,.009,19,s===1?front:wall)
    }
    for(let k=0;k<11;k++){
      const p=add(slot,[-.164,0,-.144+k*.029])
      g.band(gasket,p,-.011,.024,.012,.005,.001,8,lateral)
    }
  }
}

// A horizontal gas bottle is strapped across the rack. It works as a
// pulse buffer. The shell has spun hemispherical shoulders and integral
// guard rings. Access for replacing the valve is from the outside face.
function receiver(b:Bench){
  const {g,fine}=b,n=fine?34:10
  const p:V=[1.222,2.449,-.14]
  const at=(x:number,y:number,z:number)=>add(p,[x,y,z])
  g.turn(primer,p,[
    [-.908,.014],[-.908,.087],[-.883,.133],[-.843,.163],[-.773,.202],[-.726,.213],
    [.644,.213],[.702,.209],[.764,.188],[.826,.139],[.866,.077],[.867,0],
  ],n,front)
  for(const s of sides){
    const yoke=at(0,0,.481*s)
    g.band(black,yoke,-.054,.076,.226,.204,.009,n,front)
    g.band(dry,yoke,-.023,.036,.242,.209,.006,n,front)
    const pad=add(yoke,[.051,-.227,0])
    g.box(lead,pad,[.441,.117,.159],.018)
    g.beam(black,add(pad,[.085,0,0]),[1.347,1.755,-.507],.117,.112)
    const lug=add(yoke,[.223,.021,0])
    g.box(weldment,lug,[.132,.177,.119],.009)
    g.band(black,lug,-.114,.141,.029,0,.004,8,up)
    if(fine){
      socketHead(g,add(lug,[0,.141,0]),Y,.017)
      g.band(bronze,add(lug,[0,.106,0]),-.011,.018,.041,0,.004,6,up)
    }
  }
  const collar=at(0,0,-.863)
  g.band(black,collar,-.15,.121,.094,0,.009,n,front)
  g.band(bronze,collar,-.233,-.128,.06,0,.005,8,front)
  const inlet=add(collar,[0,0,-.206])
  formedTube(g,lead,[inlet,add(inlet,[0,0,-.166]),[1.019,2.211,-1.347],
    [1.136,1.67,-1.212],[1.211,1.542,-.607]],.044,.108,n)
  g.band(lead,at(0,0,.859),-.079,.024,.116,0,.01,n,front)
  g.band(black,at(0,0,.894),-.017,.041,.098,0,.008,n,front)
  const relief=at(0,0,.917)
  g.band(bronze,relief,.031,.084,.049,0,.006,6,front)
  const a=add(relief,[0,0,.073])
  g.pipe(dry,add(a,[0,.176,.01]),add(a,[0,-.142,0]),.029,n)
  const bridge=add(a,[0,.173,0])
  g.band(weldment,bridge,-.026,.026,.117,.092,.007,n,up)
  g.beam(ebon,add(bridge,[-.108,0,0]),add(bridge,[.108,0,0]),.031,.035)
  g.beam(ebon,add(bridge,[0,0,-.108]),add(bridge,[0,0,.108]),.033,.036)
  const housing=at(.035,.226,-.066)
  g.loft(lead,[
    [-.785,.259,.087,.017,.026,-.023],[-.586,.266,.129,.019,.041,.019],
    [.347,.201,.153,.014,-.014,.073],[.492,.159,.11,.019,-.046,.096],
  ],housing,front)
  g.box(ebon,add(housing,[0,.117,-.234]),[.266,.073,.427],.018)
  const cutoff=add(housing,[0,.157,-.249])
  g.band(black,cutoff,-.073,.107,.131,0,.011,n,up)
  g.band(iron,cutoff,.083,.148,.13,0,.009,n,up)
  g.band(strip,cutoff,.145,.213,.083,0,.005,8,up)
  if(!fine)return
  socketHead(g,add(cutoff,[0,.213,0]),Y,.041)
  // Routed capillary pressure tube and two mechanical clamps.
  const src=add(cutoff,[.117,.048,.053])
  const vent=add(inlet,[.018,0,0])
  formedTube(g,bronze,[src,add(src,[.174,.076,-.083]),[1.463,2.844,-1.128],vent],.016,.075,12)
  for(const s of sides){
    const x=s*.176
    const seat=at(x,.348,-.449)
    g.box(iron,seat,[.089,.059,.244],.009)
    socketHead(g,add(seat,[0,.0295,0]),Y,.019)
  }
  const post=at(.072,-.172,.117)
  g.band(black,post,.015,.121,.081,0,.008,n,side(1))
  g.band(lead,post,.106,.169,.074,0,.009,n,side(1))
  socketHead(g,add(post,[.169,0,0]),X,.031)
}

const strip=metal.enamel(0x97532e)

// The ribbed hose follows the sprung rack along its slope. Separate
// ferrules at each end keep the metal reinforcement off the ceramic jet.
function controls(b:Bench){
  const {g,fine}=b,n=fine?29:9
  const offset:V=[1.203,1.328,.736]
  const at=(x:number,y:number,z:number)=>add(offset,[x,y,z])
  g.loft(drum,[
    [-.724,.163,.276,.024,.062,.095],[-.282,.237,.231,.024,-.016,.013],
    [.092,.201,.348,.021,-.052,.031],[.196,.169,.262,.014,-.037,.013],
  ],offset,front)
  g.box(lead,at(-.03,.074,.206),[.387,.516,.081],.011)
  g.box(ebon,at(-.026,.111,.242),[.339,.349,.063],.013)
  vernier(b,at(-.025,.111,.267),.146,-1.467)
  g.box(glass,at(-.022,-.126,.253),[.286,.078,.026],.008)
  if(!fine)g.box(dim,at(-.012,-.126,.265),[.196,.017,.009])
  label(b,at(-.036,-.127,.266),'FILL',.041,dim)
  const out=at(-.035,-.263,.161)
  g.band(black,out,-.103,.019,.091,0,.011,n,front)
  g.band(strip,out,.011,.061,.049,0,.009,n,front)
  g.box(black,at(-.013,.411,.031),[.498,.075,.514],.011)
  g.box(iron,at(-.016,.439,.059),[.459,.047,.496],.011)
  const cowl=at(.479,.206,-.632)
  g.box(fin,cowl,[.353,.637,.62],.016)
  louvre(b,add(cowl,[0,0,.312]),.292,.484,12,dry)
  const grille=at(.015,-.936,.235)
  g.box(black,grille,[.548,.492,.198],.022)
  g.box(iron,add(grille,[0,-.015,.099]),[.489,.436,.066],.014)
  const pivot=add(grille,[0,.036,.143])
  g.band(ebon,pivot,-.032,.083,.148,0,.009,n,front)
  g.band(dry,pivot,.071,.144,.094,0,.009,n,front)
  const wrist=add(pivot,[-.153,-.239,.198])
  g.beam(lead,add(pivot,[0,0,.127]),wrist,.102,.084)
  g.pipe(ebon,add(wrist,[-.157,0,0]),add(wrist,[.131,0,0]),.038,n)
  g.box(weldment,wrist,[.301,.091,.249],.018)
  for(let j=-2;j<=2;j++){
    g.box(gasket,add(wrist,[0,.046,j*.036]),[.269,.015,.018],.003)
  }
  // The stored pulse goes through a braided hose and a distribution block.
  const supply:V=[1.222,2.329,.843]
  const dst=at(.178,.176,.008)
  const path=bezier(supply,[1.729,2.204,1.065],[1.834,1.437,.761],dst,fine?49:17)
  strand(g,cord,path,.044,n)
  gland(b,dst,[1,-.106,.052],.043)
  if(!fine)return
  boltSet(g,add(grille,[0,-.015,.132]),.392,.351,.016)
  boltSet(g,at(-.03,.074,.2465),.342,.458,.009)
  weep(g,add(grille,[.191,.159,.132]),[.012,-.318,0],Z,.031,73)
  for(let j=0;j<19;j++){
    const a=path[3+j*2],q=path[4+j*2]
    g.pipe(j%4===0?lead:ebon,a,add(a,mul(sub(q,a),.63)),.051,12)
  }
  scuff(g,add(wrist,[-.09,.0535,.037]),add(wrist,[.108,.0535,.036]),Y,.012,7)
  const guide=at(.34,-.728,.225)
  g.box(black,guide,[.093,.273,.063],.008)
  for(let i=-2;i<=2;i++)g.box(i===-1?dim:bronze,add(guide,[0,.041*i,.032]),[.062,.026,.014],.002)
}

// The discharge sock rolls off the clean-air stub and gathers over
// the perforated support drum. Split battens prevent a collapse at rest.
function sock(b:Bench){
  const {g,fine}=b
  const p:V=[1.419,.037,-1.127]
  g.box(weldment,add(p,[0,.126,.123]),[.593,.304,.562],.041)
  const n=fine?61:16
  g.band(ebon,p,.219,.372,.218,0,.018,n,up)
  g.band(lead,p,.314,1.224,.147,0,.009,n,up)
  const m=fine?22:9
  const rows=Array.from({length:m+1},(_,i)=>{
    const u=i/m
    return Array.from({length:n},(_,j):V=>{
      const angle=tau*j/n
      const wave=.026*Math.sin(angle*12+1.71*u)+.012*Math.sin(angle*18+5.8*u)
      const lump=.046*Math.sin(1.71-u*3.87)
      const envelope=Math.min(1,Math.min(u,1-u)*4)
      const radius=.156+envelope*(.071+lump+wave*(.919+.166*Math.cos(u*62)))
      return add(p,[Math.sin(angle)*radius,.316+.849*u,Math.cos(angle)*radius])
    })
  })
  skin(g,rows,(i,j)=>shade(wringer,.74+.193*(j%2)+.137*Math.sin(i*2.2)),true)
  for(const s of sides){
    const band=add(p,[0,s>0?1.148:.343,0])
    g.band(lead,band,-.047,.034,.214,.139,.005,b.n,up)
    g.box(fin,add(band,[0,0,-.223]),[.136,.059,.085],.007)
    if(fine)socketHead(g,add(band,[0,0,-.2655]),wall[0],.014)
    const x=s*.264
    const path:V[]=[add(p,[x,.255,.143]),add(p,[x,.329,-.247]),
      add(p,[x,1.179,-.189]),add(p,[x,1.176,.219])]
    formedTube(g,alloy,path,.019,.063,b.n)
  }
  const drop=add(p,[0,1.187,0])
  g.band(black,drop,-.039,.147,.192,0,.018,n,up)
  g.box(fin,add(drop,[0,.132,.17]),[.431,.186,.631],.033)
  g.box(iron,add(drop,[0,.182,.192]),[.363,.143,.603],.023)
  if(!fine)return
  for(const t of sides){
    g.pipe(lead,add(p,[.271*t,.289,.17]),add(p,[.274*t,1.255,.207]),.031,b.n)
    const u=add(p,[.215*t,.142,-.162])
    socketHead(g,u,wall[0],.032)
  }
  const throat=add(drop,[.111,.184,.029])
  g.band(dry,throat,-.017,.086,.069,0,.006,n,up)
  g.band(gum,throat,.071,.117,.052,0,.004,8,up)
}

// Rear filter access and a pull rail across the heel of the dust trap.
function service(b:Bench){
  const {g,fine}=b
  const cart:V=[-1.22,.306,.712]
  g.box(black,cart,[.757,.109,.164],.015)
  g.box(lead,add(cart,[.046,.014,.074]),[.398,.068,.096],.008)
  const grab:V[]=[c(.39,1.227,-.51),[-.611,1.244,-.268],[-.601,1.124,.551],
    c(.336,1.126,.585)]
  formedTube(g,alloy,grab,.026,.127,b.n)
  const tank:V=[-.899,1.641,.344]
  g.box(black,tank,[.143,.12,.266],.019)
  g.box(iron,add(tank,[0,.074,.074]),[.229,.131,.306],.022)
  milled(g,lead,add(tank,[0,.062,.224]),.22,.221,.036,.011,.005,fine?5:1)
  g.band(ebon,tank,.215,.284,.078,0,.008,b.n,front)
  g.band(dim,tank,.259,.294,.059,0,.004,b.n,front)
  loom(b,[tank,c(.354,1.443,.512),c(.287,1.18,.492),c(.399,.425,.558)],.017)
  const pos:V=[1.835,1.183,-.458]
  g.box(fin,pos,[.103,.612,.533],.015)
  g.box(iron,add(pos,[.056,0,0]),[.067,.556,.428],.009)
  const clip=add(pos,[.079,0,0])
  for(let i=0;i<7;i++){
    const p=add(clip,[0,.054*(i-3),0])
    g.box(i===1?primer:black,p,[.041,.021,.337],.004)
  }
  if(!fine)return
  const hand=add(cart,[0,0,.097])
  formedTube(g,alloy,[
    add(hand,[-.256,0,-.053]),add(hand,[-.28,.006,.041]),add(hand,[.291,.004,.043]),add(hand,[.314,.002,-.039]),
  ],.016,.034,12)
  for(const s of sides){
    socketHead(g,add(cart,[s*.339,0,.082]),Z,.019)
    for(const t of sides)socketHead(g,add(pos,[.0895,s*.231,.147*t]),X,.014)
    weep(g,add(pos,[.0895,.231,s*.147]),[0,-.101,.001],X,.024,7+s)
  }
  weld(g,add(cart,[-.129,-.046,.0819]),add(cart,[.074,-.046,.0819]),Z,.006)
  const clips=c(.386,1.104,.579)
  g.band(black,clips,-.033,.059,.067,0,.007,18,up)
  socketHead(g,add(clips,[0,.059,0]),Y,.022)
}
