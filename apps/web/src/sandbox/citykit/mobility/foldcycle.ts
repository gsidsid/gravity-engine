// Offset folding commuter. The aluminium ear of the centre hinge slides
// directly between the dock jaws. The right fork and left swingarm hang
// outside the paired wheels, leaving the inside faces free to fold flat.
import { type V, along,sub,tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair,tail,wire,wheel,saddle } from './coachwork.ts'
import { at,back,burnish,cast,charcoal,clock,dark,die,gun,leather,
  mix,nickel,oxide,rect,rivet,screw,shade,shell,side,steel,top,type XY } from './machining.ts'
import { spindle } from './spindle.ts'
import { shock } from './suspension.ts'
import { fretting } from './yardwear.ts'

const zinc=metal.turned(0x8d8b81), rubber=metal.elastic(0x1e1f20)
const bottle=metal.enamel(0x3d534e), fibre=metal.cord(0x635241)
const liner=metal.grit(0x322c28), reed=metal.grit(0x96724d)
type Local=(x:number,y:number,z:number)=>V

export function foldWheels(a:Yard,x:number,y=.089,z=.147) {
  for(const s of pair) {
    const p:V=[x+.078*s,y+.204,z]
    if(a.fine)spindle(a,p,s,s<0)
    else wheel(a,p,.204,a.ice?.029:a.dust?.035:.024,.23)
  }
}

function blades(a:Yard,v:Local) {
  const {g,m,fine,ice,dust,tube}=a
  const coat=dust?m.trim:ice?m.frame:bottle
  for(const s of pair) {
    const b=side(s),axle=v(s*.137,.293,.147)
    const join=v(s*.133,s>0?.588:.418,s>0?.112:-.106)
    if(fine){
      const outline:XY[]=s>0 ? [[.131,.269],[.16,.276],[.177,.298],[.152,.509],
        [.129,.613],[.096,.607],[.076,.557],[.108,.304]]:
        [[.133,.269],[.167,.279],[.167,.309],[.042,.395],[-.088,.447],[-.119,.432],[-.139,.403],[-.09,.373]]
      die(a,coat,v(s*.154,0,0),b,outline.map(([z,y])=>[-s*z,y]),.026,.012,4)
      g.turn(gun,axle,[[-.018,.014],[-.012,.027],[.018,.029],[.023,.025],[.023,.012]],22,b)
      g.turn(nickel,axle,[[.02,.023],[.025,.022],[.028,.019],[.028,0]],16,b)
      screw(a,at(axle,b,0,0,.028),b,.022)
      const p=at(join,b,0,0,.022)
      g.pipe(steel,at(join,b,0,0,-.036),p,.023,16)
      screw(a,p,b,.018)
      const q=clock(b,s<0?-.355:1.457)
      const o=s<0?v(-.157,.368,.011):v(.157,.477,.126)
      die(a,shade,o,q,rect(.132,.024),.009,.006,2)
      die(a,cast,at(o,q,0,0,.0018),q,rect(.09,.012),.004,.003,2)
      fretting(a,at(o,q,0,0,.0018),q,.071,.002,6,319)
      tube(dark,[at(axle,b,0,.019,.007),v(s*.161,.351,.148),
        v(s*.162,.39,.119),v(s*.164,.496,.071),at(join,b,0,0,.016)],.004,.026)
      g.pipe(nickel,v(s*.161,.341,.15),v(s*.161,.36,.142),.007,12)
    } else {
      g.beam(coat,axle,join,.044,.031)
      g.pipe(m.trim,v(s*.109,.293,.147),v(.159*s,.293,.147),.023,8)
    }
    // Fold-away foot bars. The checkered bearing surface faces outward
    // on the parked cycle, clipped to a split collar on the blade.
    const p=s<0?v(-.161,.397,-.026):v(.161,.433,.135)
    const q=at(p,b,0,.039,.021)
    g.pipe(steel,at(p,b,0,0,-.018),at(p,b,0,0,.038),.014,fine?12:6)
    if(!fine) g.box(gun,q,[.019,.092,.055])
    else {
      die(a,cast,q,b,rect(.066,.096),.017,.01)
      for(let j=0;j<5;j++) {
        const pt=at(q,b,0,-.024+.013*j,.001)
        g.box(j===4?m.trim:rubber,pt,[.005,.054,.007],.001,b)
      }
      screw(a,at(p,b,0,0,.038),b,.017)
      for(const d of pair)rivet(a,at(q,b,d*.024,.039),b,.004)
    }
  }
  const aft=v(-.127,.418,-.106),link=v(-.059,.555,-.087)
  g.pipe(cast,aft,link,.025,fine?18:7)
  g.pipe(gun,v(-.082,.527,-.096),v(-.093,.417,-.108),.021,fine?16:6)
  if(fine)shock(a,v(-.126,.396,-.009),v(-.069,.551,-.03),.014,m.trim,5)
  // The crosspiece sits 25 mm above the highest point of the guard.
  g.beam(steel,v(.133,.58,.105),v(.068,.584,.139),.039,.043,fine?.006:0)
  if(ice) {
    shell(a,m.frame,v(0,0,0),nose,[
      [-.072,.076,.061,0,.592,.47],[-.012,.097,.057,0,.594,.39],[.044,.127,.056,0,.596,.39],
      [.131,.129,.054,0,.597,.42],[.198,.092,.039,0,.608,.43],[.209,.054,.022,0,.611,.58],
    ],fine?24:8)
    g.box(m.inlay,v(0,.628,.141),[.217,.067,.074],fine?.011:.005)
    if(fine)for(let j=-5;j<=5;j++)
      g.box(steel,v(.016*j,.604,.206),[.006,.043,.012],.0015)
  } else if(dust) {
    for(const s of pair){
      tube(s>0?m.panel:cast,[v(.067,.576,-.078),v(.068+s*.035,.594,.009),v(.071+s*.034,.598,.133),
        v(.072,.601,.182)],.012,.02)
      g.pipe(forged,v(.065,.558,-.091),v(.072+s*.029,.602,.127),.009,fine?10:5)
    }
  } else {
    const u:V=v(.056,.594,.017)
    g.loft(bottle,[[-.121,.027,.032,.011],[-.082,.036,.044,.019],
      [.027,.028,.029,.008],[.114,.026,.034,.01]],u,nose)
    if(fine){
      g.box(gun,v(.084,.596,.043),[.016,.029,.134],.004)
      for(let i=0;i<4;i++)g.box(i?steel:m.glow,v(.093,.596,.014+i*.019),[.005,.015,.009],.001)
    }
  }
}
const forged=metal.satin(0x64564d)

// The exposed end journals are sockets. Their centres must stay coaxial
// with the two 30 mm pins in the exchange, even as the suspension varies.
function toggle(a:Yard,v:Local) {
  const {g,m,fine}=a,c=v(0,.58,-.094)
  g.turn(shade,c,[[-.098,.019],[-.098,.039],[-.086,.041],[-.036,.041],
    [-.03,.036],[.029,.036],[.034,.04],[.093,.04],[.098,.035],[.098,.019],[-.098,.019]],fine?26:8)
  g.pipe(gun,v(0,.538,-.092),v(0,.649,-.092),.029,fine?16:6)
  for(const s of pair){
    const b=side(s)
    g.band(s>0?m.panel:cast,c,.079,.103,.043,.017,.002,fine?20:8,b)
    if(!fine)continue
    g.turn(nickel,c,[[.099,.032],[.106,.029],[.106,.017],[.091,.017]],22,b)
    for(let j=0;j<5;j++){
      const k=clock(b,tau*j/5+.17)
      rivet(a,at(c,k,.035,0,.103),k,.004)
    }
    g.band(m.trim,c,.029,.041,.043,.03,.001,16,b)
  }
  if(fine){
    g.band(zinc,v(0,.65,-.092),-.013,.001,.033,0,.002,16,top)
    screw(a,v(0,.651,-.092),top,.019)
    g.beam(oxide,v(0,.636,-.094),v(.066,.661,-.131),.014,.029,.002)
    g.pipe(dark,v(.062,.66,-.131),v(.076,.666,-.141),.013,12)
    g.pipe(m.trim,v(0,.54,-.092),v(.002,.525,-.09),.017,16)
    a.tube(wire,[v(0,.535,-.094),v(.026,.51,-.047),v(.029,.521,.052),v(.07,.576,.083)],.006,.023)
  }
}
export function foldFrame(a:Yard,v:Local) {
  blades(a,v)
  toggle(a,v)
  seat(a,v)
  steering(a,v)
}

export function foldcycle(a:Yard,x:number,y=.089,z=.147) {
  const v:Local=(dx,h,dz)=>[x+dx,y-.089+h,z-.147+dz]
  foldWheels(a,x,y,z)
  foldFrame(a,v)
}
// The seat can be raised one-handed after pulling the hinge free. The
// cam lever lies flat against the post for storage in the narrow throat.
function seat(a:Yard,v:Local) {
  const {g,m,fine,ice,dust}=a
  const lower=v(-.06,.565,-.079),upper=v(-.058,.791,-.016)
  const b=along(lower,upper)
  g.pipe(nickel,lower,upper,.018,fine?18:7)
  g.turn(ice?m.frame:dust?forged:bottle,lower,[[.018,.016],[.024,.031],[.123,.026],[.139,.022],[.14,.014]],fine?20:7,b)
  g.pipe(gun,v(-.101,.79,-.015),v(-.014,.79,-.015),.021,fine?14:6)
  const p=v(-.059,.817,-.024)
  if(!fine)return saddle(a,p,.197)
  g.band(charcoal,lower,.123,.135,.031,.023,.001,16,b)
  g.band(m.trim,lower,.134,.151,.026,.016,.002,20,b)
  g.pipe(forged,v(-.096,.699,-.049),v(-.038,.701,-.048),.01,12)
  screw(a,v(-.096,.699,-.049),side(-1),.015)
  g.beam(steel,v(-.094,.699,-.048),v(-.091,.64,-.097),.012,.013,.002)
  g.pipe(rubber,v(-.091,.667,-.076),v(-.09,.638,-.098),.009,10)
  for(const s of pair) {
    const x=-.059+s*.037
    a.tube(burnish,[v(x,.823,-.126),v(x,.787,-.048),v(x,.786,.034),v(x,.822,.078)],.006,.027)
    screw(a,v(-.058+.044*s,.79,-.015),side(s),.017)
  }
  if(ice) {
    shell(a,m.inlay,p,nose,[
      [-.136,.074,.023,0,.039,.44],[-.11,.112,.061,0,.042,.52],
      [-.048,.117,.048,0,.029,.42],[.104,.053,.039,0,.027,.61],[.143,.037,.027,0,.03,.65],
    ],24)
    shell(a,charcoal,p,nose,[[-.119,.094,.027,0,.067,.47],[-.093,.111,.032,0,.061,.41],
      [-.055,.107,.03,0,.055,.43],[.01,.093,.028,0,.047,.41],
      [.109,.06,.02,0,.053,.62],[.146,.031,.012,0,.059,.82]],24)
    for(let i=0;i<4;i++){
      const w=.099-.01*i,y=.903-i*.004
      g.pipe(rubber,v(-.059-w,y,-.107+i*.031),v(-.059+w,y,-.107+i*.031),.004,10)
    }
  } else {
    const cushion=dust?fibre:mix(leather,shade,.44)
    shell(a,gun,p,nose,[[-.138,.063,.012,0,.015,.66],[-.086,.091,.02,0,0,.65],
      [-.015,.081,.017,0,.002,.78],[.116,.026,.013,0,.011,.85],[.134,.019,.009,0,.014]],24)
    shell(a,cushion,p,nose,[[-.15,.034,.012,0,.039],[-.135,.081,.023,0,.036,.77],
      [-.096,.099,.03,0,.033,.73],[-.064,.093,.027,0,.027,.7],
      [.002,.059,.021,0,.023,.68],[.051,.033,.019,0,.025,.73],[.131,.024,.021,0,.031],
      [.143,.012,.01,0,.032]],28)
    for(const s of pair) {
      const q=(x:number,y:number,z:number)=>v(-.059+x*s,.817+y,-.024+z)
      a.tube(dust?reed:liner,[q(.04,.038,-.149),q(.085,.037,-.136),q(.099,.03,-.092),
        q(.091,.026,-.062),q(.059,.021,.002),q(.033,.023,.05),q(.024,.029,.131)],.0028,.01)
      for(let j=0;j<3;j++)rivet(a,q([.095,.097,.081][j],.031-j*.003,-.114+j*.033),side(s),.0036)
    }
  }
  g.pipe(gun,v(-.059,.837,-.142),v(-.059,.836,-.177),.017,12)
  g.turn(tail,v(-.059,.836,-.175),[[0,.015],[.004,.015],[.009,.011],[.01,0]],16,back)
}

function steering(a:Yard,v:Local) {
  const {g,m,fine,tube,ice,dust}=a
  const w=ice?.194:dust?.233:.213
  const z=ice?.251:dust?.303:.316
  const y=ice?1.016:dust?.962:.997
  const lower=v(.069,.58,.139),topClamp=v(.071,y,z)
  const b=along(lower,topClamp)
  const k=Math.hypot(...sub(topClamp,lower))
  g.pipe(steel,lower,topClamp,.016,fine?18:7)
  g.turn(ice?m.frame:dust?forged:bottle,lower,[
    [0,.018],[.019,.031],[.073,.033],[.214,.026],[.236,.025],[.238,.014],
  ],fine?20:7,b)
  g.pipe(nickel,v(.071-w,y,z),v(.071+w,y,z),.012,fine?16:7)
  const lamp=v(.068,y-.017,z+.026)
  g.turn(gun,lamp,[[-.068,0],[-.059,.019],[-.037,.036],[.011,.036],[.021,.032],[.021,.024],[.01,0]],fine?24:8,nose)
  g.turn(m.glow,lamp,[[.009,.024],[.022,.022],[.027,.016],[.029,0]],fine?20:8,nose)
  if(fine) {
    g.turn(zinc,lamp,[[.009,.035],[.015,.037],[.025,.032],[.026,.023],[.02,.022]],26,nose)
    g.band(steel,lower,.199,.223,.03,.019,.003,18,b)
    g.band(charcoal,lower,.236,.251,.021,.014,.002,16,b)
    g.band(cast,lower,k-.062,k-.036,.021,.014,.002,16,b)
    for(let j=0;j<4;j++)g.band(j===0?m.accent:m.trim,lower,.031+.012*j,.036+.012*j,.034,.031,0,16,b)
    const lock=at(lower,b,0,0,.221)
    g.pipe(gun,[lock[0]-.028,lock[1],lock[2]],[lock[0]+.046,lock[1],lock[2]],.012,12)
    g.beam(nickel,[lock[0]+.043,lock[1],lock[2]],v(.112,.688,.186),.016,.015,.003)
    screw(a,[lock[0]+.046,lock[1],lock[2]],side(1),.017)
    g.pipe(steel,v(.051,y+.017,z+.049),v(.087,y+.017,z+.049),.004,8)
  }
  for(const s of pair) {
    const c=v(.071+s*w,y,z), q=side(s)
    g.turn(ice?rubber:dust?fibre:liner,c,[[-.117,.013],[-.112,.021],[-.103,.021],
      [-.097,.018],[-.011,.02],[.001,.022],[.008,.02],[.01,0]],fine?16:7,q)
    const grip=v(.071+s*(w-.134),y,z)
    tube(wire,[grip,v(.071+s*.167,y-.066,z+.057),v(.077+s*.144,y-.192,z+.046),
      v(.073+s*.052,.707,.194),v(.074,.668,.151)],.0045,.036)
    if(!fine)continue
    g.band(steel,c,-.147,-.117,.022,.011,.002,16,q)
    g.band(steel,c,-.005,.003,.0225,.018,.0008,18,q)
    screw(a,at(c,q,0,0,.01),q,.015)
    for(let j=0;j<9;j++)g.turn(j%4?rubber:charcoal,c,[
      [-.1+j*.01,.017],[-.098+j*.01,.02],[-.094+j*.01,.02],[-.093+j*.01,.017]],12,q)
    const p=at(c,q,0,-.025,-.134)
    g.pipe(forged,grip,p,.013,12)
    tube(burnish,[p,v(.071+s*(w-.126),y-.042,z+.051),
      v(.071+s*(w-.039),y-.044,z+.057),v(.071+s*(w-.012),y-.039,z+.051)],.005,.017)
    g.pipe(shade,v(.071+s*(w-.033),y-.044,z+.054),v(.071+s*(w-.006),y-.038,z+.053),.007,8)
    if(ice) {
      const cap=v(.071+s*(w-.05),y,z+.062)
      shell(a,m.panel,cap,q,[[-.087,.012,.028,0,0,.69],[-.059,.023,.052,0,0,.45],
        [.05,.03,.061,0,.006,.57],[.078,.04,.039,s*.036,0,.56]],16)
      g.beam(gun,cap,c,.02,.023,.004)
    }
  }
  if(dust) {
    const p=v(.077,.774,.335)
    for(const s of pair) {
      const x=.077+s*.136
      tube(forged,[v(.068+s*.019,.657,.189),v(x,.701,.226),v(x,.694,.396),v(x,.804,.399)],.009,.017)
      g.beam(nickel,v(x,.721,.385),v(.073+s*.022,.854,.254),.013,.022,.002)
    }
    g.box(m.frame,p,[.261,.132,.118],fine?.014:.005)
    if(fine){
      die(a,leather,v(.077,.78,.399),nose,rect(.211,.106),.027,.012,4)
      const lid=v(.077,.804,.406)
      die(a,fibre,lid,nose,[[-.112,.036],[-.11,-.016],[-.036,-.039],[.093,-.031],[.114,-.012],[.114,.032]],.013,.009,3)
      for(const x of [.016,.146]){
        g.box(steel,v(x,.782,.407),[.032,.027,.013],.002)
        g.box(oxide,v(x,.784,.414),[.015,.009,.006])
        g.box(leather,v(x,.797,.405),[.019,.084,.008],.002)
      }
    }
  }
}
