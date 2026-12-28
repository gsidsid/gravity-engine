import { formedTube, metal } from '../../../port/metalwork'
import { type Axes, type Coating } from '../../../vessel/geometry'
import { type Rig, ahead, bench, berry, bronze, ebony, flax, flint, glass, gun, jade,
  milk, nickel, oak, oil, pair, pearl, putty, seal, steel, up, zinc } from './kit'

const fawn=metal.cord(0xb78353),pearlGrey=metal.cord(0xbcb4a7),bleach=metal.cord(0xe4d9be)
const indigo=metal.cord(0x354659),reed=metal.cord(0x546b5b),madder=metal.cord(0x994734)
const ash=metal.grit(0xb08056),slate=metal.grit(0x383834),umber=metal.grit(0x5b3725)
const dark=metal.enamel(0x222c2a),brass=metal.turned(0xc49858),pool=metal.glass(0x49716a)

// A drawloom with the cloth beam below the fell, an open shed above
// the beater, and a pair of foot levers tied to the heddle shafts.
function loom(b:Rig,x:number,w:number){
  const {box,rod,at,t,ice,dry,fine,bolt}=b
  const timber=ice?ash:dry?umber:oak
  const dye=ice?reed:dry?madder:indigo
  const h=2.54
  const a=w*.5-.143,u=Math.min(a-.095,1.424)
  const width=2*u-.212
  for(const s of pair){
    const v=x+s*a
    box(ebony,v,.079,.481,.211,.126,.66,.017)
    box(timber,v,h*.5+.021,.287,.121,h-.04,.165,.012)
    box(umber,v,.777,.482,.146,.147,.574)
    t.beam(timber,at(v,.113,.715),at(v,1.167,.304),.092,.115)
    box(bronze,v,.704,.676,.133,.237,.108,.013)
    if(fine){
      box(ash,v,h-.202,.379,.062,.153,.026)
      for(const y of [.632,.771])bolt(v,y,.73,.013)
      box(ebony,v,.806,.759,.091,.052,.045)
    }
  }
  box(timber,x,h-.039,.294,w-.036,.137,.211,.011)
  box(umber,x,.22,.332,w-.175,.114,.093)
  rod(ebony,[x-a-.101,.679,.637],[x+a+.098,.679,.637],.056,12)
  rod(dye,[x-u,.679,.638],[x+u,.679,.638],.143,21)
  rod(timber,[x-a-.089,h-.306,.364],[x+a+.097,h-.306,.364],.071,13)
  rod(flax,[x-u+.014,h-.306,.364],[x+u-.014,h-.306,.364],.126,17)
  const top=h-.308
  const n=fine?34:14
  for(let i=0;i<n;i++){
    const v=x+((i+.5)/n-.5)*width
    const y=.981
    const z=i%2?.578:.614
    t.beam(i%5?flax:dye,at(v,top,.481),at(v,y,z),fine?.008:.014,fine?.012:.017)
  }
  // The two heddle bars pass either side of the warp. A sley and its
  // reed carry a single boat shuttle on the polished bearing surface.
  for(const s of pair){
    const v=x+s*(u-.031)
    box(ebony,v,(h+1.093)*.5,.548,.043,h-1.194,.071)
    box(steel,v,h-.112,.435,.058,.069,.329)
    box(timber,v,1.07,.596,.074,.316,.143)
    const c=x+s*.237
    t.beam(timber,at(c,.239,.336),at(c,s<0?.081:.163,.794),.052,.121)
    if(fine)box(dark,c,s<0?.104:.179,.719,.087,.044,.114)
    t.beam(steel,at(c,.208,.416),at(v,1.226,.521),.014,.02)
  }
  box(oak,x,1.228,.552,2*u+.078,.082,.138)
  box(ash,x,1.018,.635,2*u+.117,.092,.202)
  if(fine){
    for(let j=0;j<19;j++)box(bronze,x+(j/18-.5)*width,1.132,.611,.012,.157,.023)
    const v=x+width*.207
    t.loft(ebony,[[-.198,.021,.012,0],[-.124,.032,.043,0],
      [.124,.032,.043,0],[.201,.021,.012,0]],at(v,1.094,.682))
    rod(fawn,[v-.096,1.119,.685],[v+.087,1.119,.685],.032,9)
    for(const s of pair){
      const a=x+s*(u-.059)
      rod(bleach,[a-.023,.679,.638],[a+.023,.679,.638],.146,19)
    }
    const c=at(x+a,.679,.636)
    t.band(brass,c,-.022,.033,.172,.092,.006,16)
    rod(zinc,[x+a-.05,.679,.637],[x+a+.084,.679,.637],.096,9)
  }
  t.loft(dye,[[.684,.018,width*.5,0,.129],[.978,.017,width*.5,0,.024]],at(x,0,.64),up)
  for(const s of pair){
    const v=x+s*width*.416
    t.beam(bleach,at(v,.708,.774),at(v,.982,.678),.01,.038)
  }
  if(fine)for(let j=0;j<7;j++){
    const v=x+width*(j-3)*.103
    const a=at(v-.044,.885,.719),k=at(v,.811,.745),q=at(v+.044,.885,.719)
    t.beam(j%2?fawn:flax,a,k,.014,.012)
    t.beam(j%2?fawn:flax,k,q,.014,.012)
  }
  // Concealed blade at the transom casts a warm line over the web.
  box(dark,x,h+.084,.318,w*.829,.146,.435)
  box(ice?pearl:milk,x,h+.011,.481,w*.763,.031,.072)
}

// Upright steam receiver, insulated barrel and trapped condensate
// return. The water glass and Bourdon dial face the pressing station.
function receiver(b:Rig,x:number){
  const {t,at,box,rod,ice,dry,fine}=b
  const c=at(x,.183,.421),n=fine?20:10
  const jacket=ice?putty:dry?bronze:jade
  t.turn(steel,c,[[-.047,0],[-.047,.151],[.142,.202],[1.578,.201],
    [1.634,.187],[1.704,.114],[1.721,.054],[1.721,0]],n,up)
  t.band(jacket,c,.227,1.372,.209,.183,.006,n,up)
  for(const s of pair){
    const y=.797+s*.506
    t.band(ice?zinc:brass,c,y-.024,y+.024,.214,.191,0,n,up)
    box(gun,x,.994+s*.334,.638,.138,.087,.087)
  }
  rod(glass,[x,.685,.659],[x,1.314,.659],.031,10)
  rod(nickel,[x,1.836,.421],[x,2.158,.421],.045,10)
  rod(bronze,[x,1.977,.421],[x,1.977,.578],.049,11)
  const axis=at(x,1.978,.561)
  t.band(gun,axis,-.017,.046,.132,0,.008,n,ahead)
  t.band(putty,axis,.04,.055,.108,0,0,n,ahead)
  t.beam(oil,at(x-.015,1.957,.618),at(x+.052,2.033,.618),.012,.012)
  if(!fine)return
  for(let j=0;j<8;j++){
    const a=j*.582-.47
    const u=x+.087*Math.cos(a),y=1.978+.087*Math.sin(a)
    box(j<2?madder:steel,u,y,.617,.008,.014,.006)
  }
  rod(brass,[x,1.978,.613],[x,1.978,.631],.014,8)
  rod(steel,[x,.288,.51],[x,.288,.692],.043,9)
  box(ebony,x,.331,.676,.131,.055,.061,.006)
  for(const s of pair){
    rod(nickel,[x+s*.051,.662,.649],[x+s*.051,1.327,.649],.011,7)
    box(bronze,x+s*.135,.344,.429,.072,.347,.137,.012)
  }
  for(let j=0;j<6;j++)box(pearlGrey,x,.808+j*.076,.689,.034,.007,.006)
}

// Steam buck with the upper casting locked open. The polished shoe,
// two-hand grip and steam line follow the same tipped centreline. A
// weighted tail and piston pivot about the exposed cross pin.
function steam(b:Rig,x:number,w:number){
  const {t,at,box,rod,fine,ice,dry,p}=b
  const coat=ice?putty:dry?dark:jade
  const a=Math.min(w*.298,1.166),u=x+.148
  const boiler=x-w*.5+.28
  box(gun,x,.095,.47,w-.047,.158,.638,.016)
  box(steel,u,.193,.438,2*a-.187,.098,.529,.015)
  receiver(b,boiler)
  t.loft(coat,[[.214,.221,.373,.053],[.447,.157,.323,.048],
    [.849,.159,.356,.041],[.916,.236,.456,.051]],at(u,0,.436),up)
  box(seal,u,.522,.594,.447,.318,.043,.013)
  box(zinc,u,.527,.616,.361,.232,.019,.007)
  box(dark,u,.904,.482,a*2-.05,.091,.491,.017)
  // Upholstered buck, steam baffle and the light wool facing.
  const bed=at(u,.986,.485)
  t.loft(flax,[[-a,.034,.131,.021],[-a+.178,.062,.244,.037],
    [a-.107,.064,.248,.036],[a,.026,.184,.019]],bed)
  box(bleach,u,1.047,.478,2*a-.443,.024,.434,.009)
  const pin=u+a-.067
  t.beam(coat,at(pin-.193,.226,.233),at(pin,1.344,.228),.173,.132,.019)
  rod(steel,[pin,1.311,.183],[pin,1.311,.733],.071,14)
  const C=.966,S=.2585,side=p.side
  const across:Axes=[[side*C,-S,0],[side*S,C,0],[0,0,1]]
  const along=(d:number,v:number,z:number)=>at(pin+C*d+S*v,1.311-S*d+C*v,z)
  const reach=2*a-.068
  t.loft(coat,[[-reach,.036,.136,.018],[-reach+.123,.094,.216,.045],
    [-.163,.097,.227,.052],[.065,.061,.088,.035]],along(0,0,.489),across)
  t.loft(nickel,[[-reach+.047,.017,.101,.012],[-reach+.145,.034,.209,.018],
    [-.226,.032,.21,.016],[-.105,.024,.143,.008]],along(0,-.113,.489),across)
  t.beam(gun,along(-.123,0,.346),along(.234,0,.346),.098,.107)
  t.pipe(steel,along(.194,0,.226),along(.194,0,.516),.106,fine?15:8)
  for(const v of [.349,.745]){
    t.beam(brass,along(-reach*v,.076,.521),along(-reach*v,.219,.677),.039,.032)
  }
  t.pipe(ebony,along(-reach*.791,.214,.677),along(-reach*.304,.214,.677),.038,fine?11:6)
  // Return line, spring loop and a gooseneck articulated about the
  // steam swivel. All connections sit behind the operator's hands.
  const valve=-reach*.638
  const joint=along(valve,.156,.369)
  const branch=pin+C*valve+S*.156
  formedTube(t,ice?zinc:bronze,[at(boiler,2.101,.421),at(boiler,2.589,.421),
    at(branch,2.589,.421),at(branch,joint[1],.369)],.029,.126,fine?11:6)
  t.pipe(brass,along(valve,.059,.369),along(valve,.216,.369),.052,fine?12:7)
  for(const s of pair)box(steel,x+s*w*.349,2.81,.233,.083,.104,.272)
  box(dark,x,2.826,.416,w-.307,.122,.283,.019)
  box(ice?pearl:milk,x,2.767,.452,w-.47,.037,.156)
  if(!fine)return
  t.band(brass,at(pin,1.311,.711),-.029,.036,.091,.046,.008,15,ahead)
  t.pipe(gun,at(pin,1.311,.722),at(pin,1.311,.779),.042,6)
  const foot=at(pin-.304,.289,.315),arm=along(-.526,-.095,.306)
  const top=at(pin-.361,.877,.311)
  t.pipe(zinc,foot,top,.061,11)
  t.pipe(nickel,at(pin-.361,.837,.311),arm,.031,9)
  rod(steel,[pin-.326,.236,.28],[pin-.326,.412,.29],.045,9)
  for(const s of pair){
    const v=u+.148*s
    t.beam(steel,at(v,.251,.529),at(v,.197,.781),.037,.06)
    box(seal,v,.217,.729,.159,.047,.163,.008)
    for(let j=0;j<4;j++)box(flint,v,.241,.671+.034*j,.134,.009,.009)
    box(bronze,u+s*.234,.793,.621,.091,.084,.085,.012)
  }
  for(let i=0;i<7;i++)box(dark,u-.137+i*.045,.524,.626,.019,.134,.008)
  t.band(gun,at(boiler,2.364,.421),-.047,.041,.059,0,.008,9,up)
  const v=at(boiler,2.364,.651)
  rod(zinc,[boiler,2.364,.419],[boiler,2.364,.673],.022,8)
  t.band(madder,v,-.018,.021,.103,.076,.004,15,ahead)
  for(let j=0;j<3;j++){
    const a=j*2*Math.PI/3
    rod(steel,[boiler,2.364,.653],
      [boiler+.091*Math.cos(a),2.364+.091*Math.sin(a),.653],.012,7)
  }
}

// A belt driven walking-foot machine. The throat stays open over
// the work, with feed plate, take-up arm, spool pins and tensioner.
function sewing(b:Rig,x:number){
  const {box,rod,plate,t,at,fine,ice}=b
  const enamel=ice?putty:dark
  box(seal,x,.888,.481,1.022,.045,.408)
  box(enamel,x,.938,.48,.933,.081,.337,.024)
  box(nickel,x-.276,.983,.493,.254,.017,.309)
  plate(enamel,x+.273,1.166,.482,.233,.418,.231,.076)
  plate(enamel,x-.034,1.359,.484,.853,.161,.245,.053)
  plate(enamel,x-.313,1.261,.496,.201,.277,.238,.049)
  rod(bronze,[x-.303,.992,.476],[x-.303,1.147,.476],.022,9)
  box(steel,x-.278,.998,.487,.115,.019,.059)
  rod(gun,[x+.327,1.346,.486],[x+.533,1.346,.486],.045,11)
  t.band(nickel,at(x+.451,1.346,.486),-.027,.036,.144,.033,.005,fine?16:8)
  if(!fine)return
  box(bronze,x-.037,1.355,.609,.216,.053,.016,.004)
  t.band(brass,at(x-.316,1.247,.604),-.014,.049,.057,0,.007,12,ahead)
  rod(steel,[x-.358,1.299,.572],[x-.358,1.474,.597],.013,8)
  rod(zinc,[x-.316,1.054,.53],[x-.316,1.173,.53],.008,7)
  for(const s of pair){
    const v=x+.206+s*.097
    rod(zinc,[v,1.418,.462],[v,1.587,.462],.015,8)
    rod(s<0?madder:flax,[v,1.451,.462],[v,1.556,.462],.047,11)
  }
  t.beam(bleach,at(x+.11,1.543,.462),at(x-.361,1.471,.593),.005,.005)
  t.beam(bleach,at(x-.364,1.472,.593),at(x-.319,1.246,.652),.006,.005)
}

function spool(b:Rig,x:number,y:number,z:number,m:Coating,r:number,h:number){
  const {rod,fine}=b
  rod(ash,[x,y-.012,z],[x,y+h,z],r*.352,8)
  rod(m,[x,y+.026,z],[x,y+h-.041,z],r,13,r*.648)
  if(fine){
    rod(ebony,[x,y+.008,z],[x,y+.044,z],r*1.059,12)
    rod(flax,[x,y+h-.056,z],[x,y+h-.029,z],r*.665,11)
  }
}

// Books of cloth are clamped by their turned-over top edge. Their
// staggered drops and folds are left loose below the sample rail.
function swatches(b:Rig,x:number,w:number){
  const {rod,t,at,box,fine,p}=b
  const height=2.849
  const span=Math.min(2.95,w-.114)
  rod(brass,[x-.5*span,height,.314],[x+.5*span,height,.314],.033,10)
  for(const s of pair)box(ebony,x+s*.464*span,height,.217,.109,.154,.239)
  const colors=[flax,madder,reed,indigo,pearlGrey,berry]
  const n=w>3.51?5:4
  const step=span*.842/n
  for(let j=0;j<n;j++){
    const a=x+step*(j-(n-1)*.5)
    const m=colors[(j+p.scheme)%colors.length]
    const h=.691+((j+2*p.scheme)%5)*.082
    box(umber,a,height-.084,.331,step-.048,.053,.076)
    for(const s of pair)rod(bronze,[a+s*.229*step,height-.087,.321],
      [a+s*.229*step,height+.012,.321],.015,6)
    const y=height-.076-h
    const folds=fine?4:2
    for(let i=0;i<folds;i++){
      const q=step*.415/folds
      const u=a+(2*i-folds+1)*q
      t.loft(m,[[y+.013*(i%2),.026,q+.006,0,i%2?.067:.027],
        [y+h*.51,.019,q+.004,0,i%2?.037:.011],
        [y+h+.006*(i%2),.012,q+.001,0]],at(u,0,.344),up)
    }
    if(fine){
      box(oil,a,height-.178,.365,step*.451,.038,.019)
      box(bleach,a,height-.178,.375,step*.327,.013,.008)
    }
  }
}

function cutting(b:Rig,x:number,w:number,tailor:boolean){
  const {box,fine,ice,at}=b
  bench(b,x,.483,w,.875,.654,ice?putty:oak,umber)
  swatches(b,x,w)
  sewing(b,x-.186)
  const a=x+w*.5-.342
  spool(b,a,.874,.349,tailor?bleach:fawn,.133,.428)
  spool(b,a-.128,.874,.617,tailor?madder:indigo,.101,.319)
  const v=x-.138
  box(ebony,v,.249,.415,w-.486,.091,.391)
  stack(b,x,.291,.44,Math.min(w-.744,1.174),tailor?indigo:madder)
  if(!fine)return
  // A recessed knee lever, cloth shears and the sliding seam gauge.
  box(gun,x-.132,.633,.691,.063,.278,.068)
  box(seal,x-.151,.523,.73,.146,.084,.039,.009)
  const u=x-.449
  box(zinc,u,.881,.731,.804,.019,.073)
  for(let j=0;j<13;j++)box(gun,u+(j-6)*.058,.891,.742,.009,.006,j%3?.023:.038)
  const q=x-w*.5+.187
  for(const s of pair){
    const a=at(q+s*.058,.884,.308)
    b.t.band(bronze,a,-.011,.013,.052,.035,0,11,up)
    b.t.beam(steel,at(q+s*.051,.886+.003*s,.339),at(q-s*.041,.889+.003*s,.647),.023,.019)
  }
  b.rod(brass,[q,.876,.51],[q,.904,.51],.017,8)
}

function stack(b:Rig,x:number,y:number,z:number,w:number,cloth:Coating){
  const {box,fine}=b
  for(let i=0;i<3;i++){
    const u=x+.036*Math.sin(i*3.97),width=w-i*.047
    const v=y+.056+i*.113
    box(i===1?pearlGrey:cloth,u,v,z-.008*i,width,.121,.344,.026)
    if(fine){
      box(i===1?flax:oil,u,v-.004,z+.17-.008*i,width-.079,.015,.012)
      box(bleach,u-.31*width,v+.026,z+.171-.008*i,.048,.056,.017)
    }
  }
}

// A low oak trestle in the window. In the textile houses the loose
// runner loops over a removable rod. Baths carry a rolled linen set.
function vitrine(b:Rig,x:number,w:number,spa:boolean){
  const {box,rod,at,t,p,ice,dry,fine}=b
  const z=(p.depth+1.389)*.5
  const timber=ice?ash:dry?umber:oak
  const level=spa?.487:.668
  for(const s of pair){
    const u=x+w*.403*s
    box(ebony,u,(level-.021)*.5,z,.128,level-.053,.378,.011)
    box(bronze,u,.091,z+.017,.139,.068,.388)
  }
  box(timber,x,level-.044,z,w,.088,spa?.493:.412,.018)
  box(umber,x,.215,z-.077,w*.813,.102,.107)
  const u=x-.221*w
  stack(b,u,level-.002,z,Math.min(.721,.396*w),spa?bleach:ice?indigo:madder)
  const c=x+.221*w
  if(spa){
    for(let j=0;j<3;j++){
      const a=at(c+(j-1)*.218,level+.098,z)
      t.band(j===0?reed:bleach,a,-.189,.186,.103,.031,.007,fine?16:8,ahead)
      if(fine)t.band(pearlGrey,a,.181,.189,.079,.069,0,15,ahead)
    }
    return
  }
  const half=Math.min(.408,w*.179)
  for(const s of pair)rod(bronze,[c+s*half,level-.017,z-.053],
    [c+s*half,1.411,z-.053],.024,9)
  rod(ebony,[c-half-.051,1.374,z-.053],[c+half+.051,1.374,z-.053],.045,11)
  const cloth=ice?reed:b.p.m.business==='loom'?indigo:berry
  // The selvage falls clear of the apron. A return runs back down
  // to the peg behind it, leaving air between the two layers.
  t.loft(cloth,[[.323,.019,half-.037,0,.236],[.712,.016,half-.049,0,.229],
    [.789,.022,half-.048,0,.078],[1.317,.02,half-.046,0,.001],
    [1.403,.024,half-.041,0,-.026]],at(c,0,z),up)
  t.loft(cloth,[[.721,.014,half-.062,0,-.117],[1.382,.016,half-.043,0,-.086],
    [1.411,.026,half-.045,0,-.056]],at(c,0,z),up)
  for(const y of [.39,.451])box(flax,c,y,z+.251,half*2-.089,.021,.012)
  if(fine){
    for(let j=0;j<13;j++){
      const x=c+(j-6)*(half-.071)/6
      box(j%3?flax:fawn,x,.287,z+.236,.019,.094+.009*(j%4),.021)
    }
    for(const s of pair){
      const q=c+s*(half-.089)
      t.beam(flax,at(q,.792,z+.098),at(q,1.319,z+.018),.022,.012)
    }
  }
}

// Turned stone with a real hollow bowl. A supply set through the
// tiled splash panel feeds the off-centre spout and two quarter turns.
function basin(b:Rig,x:number,w:number){
  const {at,t,box,rod,fine,ice,dry}=b
  const stone=ice?putty:dry?flint:slate
  const tap=ice?nickel:bronze
  box(slate,x,.427,.322,w-.165,.821,.401,.023)
  box(ash,x,.781,.456,w-.077,.083,.621,.013)
  box(stone,x,.863,.469,w,.114,.692,.022)
  box(dark,x,1.91,.154,w-.064,2.118,.112)
  const step=w>4.26?w*.201:.629
  for(const s of pair){
    const u=x+step*s
    const c=at(u,.916,.503),n=fine?20:10
    t.turn(stone,c,[[-.008,0],[-.008,.146],[.059,.212],[.169,.264],[.224,.266],
      [.229,.235],[.173,.233],[.081,.176],[.035,.062],[.035,0]],n,up)
    if(fine)t.band(pool,c,.063,.109,.206,0,0,17,up)
    box(ice?steel:umber,u,2.048,.231,.938,1.529,.128,.033)
    box(glass,u,2.051,.295,.847,1.426,.024,.011)
    box(steel,u,1.261,.253,.572,.156,.167,.018)
    formedTube(t,tap,[at(u,1.237,.321),at(u,1.237,.534),at(u,1.181,.534)],.023,.044,fine?10:6)
    for(const j of pair){
      const q=u+j*.162
      rod(tap,[q,1.266,.306],[q,1.266,.404],.039,9)
      if(fine)rod(putty,[q,1.266,.394],[q+j*.081,1.32,.394],.018,7)
    }
    box(gun,u,2.832,.295,.659,.097,.167)
    box(ice?pearl:milk,u,2.784,.339,.551,.018,.065)
    if(fine){
      box(umber,u,.471,.522,.831,.438,.038,.008)
      box(bronze,u,.592,.548,.231,.034,.038)
      for(let j=0;j<6;j++)box(ash,u,.359+j*.034,.542,.607,.016,.012)
    }
  }
  const k=at(x,.911,.538)
  t.turn(jade,k,[[0,0],[0,.077],[.131,.088],[.219,.043],[.222,0]],fine?14:7,up)
  rod(nickel,[x,1.109,.538],[x,1.193,.538],.024,9)
  box(tap,x+.033,1.191,.538,.121,.023,.037)
}

function warmer(b:Rig,x:number,w:number){
  const {box,rod,at,t,ice,dry,fine}=b
  const n=fine?16:8
  const c=x-.254*w,u=x+.184*w
  box(ebony,x,.142,.441,w,.251,.629,.018)
  box(ash,x,.288,.451,w-.042,.093,.697,.014)
  const point=at(c,.328,.467)
  t.turn(ice?steel:bronze,point,[[0,0],[0,.207],[.092,.257],[.833,.258],
    [.905,.191],[.936,.094],[.944,0]],n,up)
  rod(ebony,[c,1.247,.467],[c,1.329,.467],.056,9)
  for(const s of pair){
    const v=c+.251*s
    box(steel,v,.99,.472,.117,.134,.084)
    box(umber,v,.993,.48,.052,.071,.256,.015)
    rod(brass,[c,.74+.291*s,.467],[c,.794+.291*s,.467],.263,15)
  }
  rod(nickel,[c,.674,.627],[c,.674,.784],.031,9)
  box(ebony,c,.723,.758,.093,.13,.032,.007)
  // Drying rail supplied up the back of the seat. The draped length
  // is well above the slatted seat and short of the heated vessel.
  const span=w*.221
  for(const s of pair){
    const v=u+s*span
    rod(nickel,[v,.317,.307],[v,2.376,.307],.032,11)
    for(const y of [.747,2.317])box(steel,v,y,.192,.098,.124,.203)
  }
  for(let j=0;j<5;j++){
    const y=1.212+.272*j
    rod(ice?steel:bronze,[u-span-.041,y,.335],[u+span+.041,y,.335],.031,9)
  }
  for(const s of pair){
    const a=u+s*span*.46,y=s>0?2.31:1.76
    box(s>0?pearlGrey:reed,a,y-.407,.401,span*.743,.857,.148,.023)
    if(fine){
      for(const v of [.69,.747])box(flax,a,y-v,.477,span*.691,.02,.012)
      box(bleach,a+.213*span,y-.598,.473,.047,.067,.023)
    }
  }
  stack(b,u,.331,.543,span*1.338,dry?fawn:bleach)
  box(umber,x,2.692,.304,w-.148,.145,.429,.017)
  box(ice?pearl:milk,x,2.624,.459,w*.737,.033,.084)
  if(fine){
    const m=Math.min(11,Math.floor(w/.19))
    for(let j=0;j<m;j++)box(ash,x+((j+.5)/m-.5)*w*.92,1.486,.125,.078,2.317,.064)
  }
}

export function cloth(b:Rig){
  const {p,mid,span,box,ice}=b
  const spa=p.m.business==='spa',tailor=p.m.business==='textile'
  const w=span-.459,first=w*(tailor?.487:.532),second=w-first
  const a=mid-.5*second-.047,q=mid+.5*first+.047
  if(spa){
    basin(b,a,first)
    warmer(b,q,second)
  }else{
    if(tailor)steam(b,a,first)
    else loom(b,a,first)
    cutting(b,q,second,tailor)
  }
  vitrine(b,q,Math.min(2.349,second-.071),spa)
  const z=(p.depth+1.389)*.5
  const width=Math.min(first*.694,2.097)
  box(ebony,a,.124,z,width-.071,.216,.383)
  box(ice?ash:oak,a,.245,z,width,.065,.47,.009)
  if(spa)stack(b,a,.275,z,width*.623,pearlGrey)
  else{
    spool(b,a-.291*width,.273,z,ice?indigo:madder,.177,.381)
    spool(b,a-.054*width,.276,z+.034,tailor?bleach:reed,.134,.264)
    spool(b,a+.22*width,.274,z-.027,fawn,.164,.479)
  }
}
