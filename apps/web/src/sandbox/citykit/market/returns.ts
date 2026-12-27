import {type V,X,Y,Z,add,tau} from '../../vessel/geometry'
import {metal} from '../../port/metalwork'
import {type Bench,sides,upright,forward,coal,web} from './craft.ts'
import {aged,ash,bolt,brass,iron,nickel,noise,scuffs} from './fabrication.ts'
import {linen,mill,oxide,pewter,tar,webbing,runoff} from './salvage.ts'
import {cubic, skin, strand} from './tailor.ts'
import {type Pattern,bag,covering,flap,fitted,line,stencil} from './weave.ts'
import {letters} from './signs.ts'

const timber=metal.grit(0x634530),pitch=metal.grit(0x3e352d),twill=metal.grit(0x5e5b47)
const verdigris=metal.enamel(0x3e5147),ironwood=metal.grit(0x594d39),wax=metal.grit(0x79684f)
const zinc=metal.satin(0x6b6f70),cold=metal.enamel(0x364b59),perlite=metal.ceramic(0x89908c)
const skid=metal.elastic(0x272b2b),clay=metal.grit(0x714e35),woven=metal.cord(0x524939)
const earth=metal.enamel(0x644036),shade=metal.carbon(0x3c3b36),straw=metal.grit(0x927650)

export function pack(b:Bench){
  if(b.theme==='alpine')slats(b)
  else if(b.theme==='ice')dewar(b)
  else basket(b)
}

// Returned pump body. Pull the crossbar and the two flanges lift from
// timber chocks. A strip of oiled fabric protects the exposed gasket.
function pump(b:Bench){
  const {g,n,fine}=b
  const c:V=[.006,.207,.07]
  g.turn(verdigris,c,[[-.201,0],[-.201,.067],[-.117,.074],[-.067,.112],[.024,.12],[.093,.077],[.191,.069],[.191,0]],n*2)
  for(const s of sides){
    const u=.171*s
    g.band(aged(iron,.821),c,u-.016,u+.016,.106,.062,.005,n*2)
    g.band(aged(nickel,.711),c,u-.007,u+.007,.113,.093,.003,n*2)
    g.box(aged(ironwood,.837),[u,.092,.069],[.083,.073,.241],.011)
    if(fine)for(let j=0;j<8;j++){
      const a=j*tau/8
      bolt(b,add(c,[u+s*.016,.088*Math.cos(a),.088*Math.sin(a)]),.016,[s,0,0])
    }
  }
  const top:V=[-.013,.294,.063]
  g.turn(aged(verdigris,.84),top,[[0,.059],[.024,.051],[.041,.067],[.067,.067],[.071,.062],[.071,0]],n,upright)
  g.band(pewter,top,.045,.058,.069,.061,.002,n,upright)
  g.band(brass,top,.055,.091,.029,0,.004,8,upright)
  g.band(aged(oxide,.916),top,.092,.112,.097,.077,.004,n*2,upright)
  g.band(iron,top,.084,.119,.024,0,.003,n,upright)
  for(let j=0;j<5;j++){
    const a=tau*j/5+.742
    g.beam(aged(iron,.764),add(top,[.016*Math.cos(a),.101,.016*Math.sin(a)]),add(top,[.087*Math.cos(a),.101,.087*Math.sin(a)]),.012,.018)
  }
  bolt(b,add(top,[0,.119,0]),.017,Y)
  const cover:Pattern=(u,v,h)=>{
    const a=(u-.5)*2.951,t=v*v
    return [a*.139,.338+.028*Math.cos(a-1.74)+.019*Math.sin(5*a+v)+.211*t*(1-.927*t)+h,
      -.024-v*.187+.014*Math.sin(6*a)*t]
  }
  const n0=fine?28:12
  flap(b,twill,pitch,cover,n0,11,.008)
  const cloth=fitted(cover,n0,11)
  for(const s of sides){
    const x=s*.148
    g.box(aged(ash,.895),[x,.184,-.128],[.113,.236,.166],.017)
    g.pipe(aged(iron,.871),[x,.251,-.157],[x,.443,-.157],.028,n)
    g.pipe(aged(brass,.741),[x,.428,-.157],[x,.469,-.157],.019,9)
    g.band(aged(pewter,.732),[x,.394,-.157],-.016,.022,.035,.024,.003,n,upright)
    strand(b,aged(webbing,.933),line(14,t=>cloth((s>0?.871:.127),t,.002)),.008,7)
  }
  if(fine){
    const patch:Pattern=(u,v,h)=>cloth(.318+.294*u,.366+.334*v,h)
    covering(b,aged(twill,.836),patch,12,6,.002,.004)
    for(let j=0;j<20;j++)g.pipe(aged(linen,.811),cloth((j+.14)/20,.049,.00073),cloth((j+.71)/20,.049,-.001),.0019,5)
  }
}

function slats(b:Bench){
  const {g,n,fine,tube}=b
  for(let j=-1;j<=1;j++)g.box(pitch,[j*.191,.017,.009],[.072,.034,.471],.007)
  for(let j=0;j<5;j++){
    const z=j*.097-.19
    g.box(aged(timber,.722+.19*noise(3+j)),[0,.047,z],[.481,.031,.091],.004)
  }
  for(const s of sides){
    const x=.227*s
    for(const t of sides){
      const z=t*.221
      g.box(aged(timber,.817),[x,.192,z],[.046,.313,.047],.004)
      g.box(aged(iron,.737),[x+s*.012,.202,z+t*.015],[.031,.347,.021],.004)
      g.box(aged(iron,.831),[x+s*.031,.199,z],[.017,.349,.077],.004)
      g.box(aged(iron,.769),[x,.337,z+t*.012],[.059,.067,.056],.004)
      if(fine)for(let k=0;k<3;k++)bolt(b,[x+s*.0395,.097+k*.114,z],.014,[s,0,0])
    }
    for(let j=0;j<3;j++){
      const y=.094+.096*j
      g.box(aged(timber,.916+.137*Math.sin(j+1.774*s)),[x,y,0],[.025,.083,.421],.003)
      g.box(aged(ironwood,.819+.211*noise(48+j*s)),[0,y,s*.235],[.456,.084,.028],.003)
      if(fine){
        for(const t of sides)bolt(b,[t*.191,y,s*.249],.013,[0,0,s])
        for(let k=0;k<3;k++)scuffs(b,[-.186,y-.031+.027*k,s*.249],X,[0,0,s],.387,.008,83+j*4+k,aged(pitch,.981),11)
      }
    }
    g.box(aged(pitch,1.123),[x,.341,0],[.044,.041,.464],.005)
    if(fine){
      for(const y of [.094,.19,.286]){
        scuffs(b,[x+.0125*s,y-.013,-.178],Z,[s,0,0],.382,.014,72+65*y,aged(pitch,.77),11)
        for(const k of sides)bolt(b,[x+.0125*s,y,k*.175],.0135,[s,0,0])
      }
    }
    // Each grip folds down against the wood when this carrier is loaded
    // into the return bay. A strip of hose covers the lifting bar.
    for(const z of [-.134,.134]){
      g.box(aged(mill,.827),[s*.244,.329,z],[.041,.077,.043],.008)
      g.pipe(nickel,[s*.248,.345,z-.024],[s*.248,.345,z+.024],.015,n)
    }
    tube(aged(pewter,.947),[[s*.249,.345,-.134],[s*.274,.465,-.134],[s*.274,.465,.134],[s*.249,.345,.134]],.011,.043)
    g.pipe(aged(skid,.911),[s*.274,.465,-.079],[s*.274,.465,.079],.017,n)
    if(fine){
      for(let k=0;k<9;k++)g.pipe(mill,[s*.274,.465,-.068+.016*k],[s*.274,.465,-.063+.016*k],.018,7)
    }
  }
  g.box(aged(iron,.718),[0,.342,-.232],[.429,.031,.037],.005)
  g.box(aged(ironwood,.824),[0,.341,.235],[.412,.037,.041],.005)
  for(const s of sides){
    const x=.131*s
    web(b,aged(iron,.831),x,.029,.007,[[.039,.233],[.084,.251],[.339,.257],[.361,.252],[.361,.222],[.331,.217]])
    g.pipe(aged(brass,.792),[x-.022,.361,.238],[x+.022,.361,.238],.005,n)
    for(const y of [.091,.307])bolt(b,[x,y,.2545+(y-.084)*.006/.255],.014)
  }
  if(fine){
    letters(b,'BACKHAUL',[.001,.196,.2503],.028,aged(linen,.817))
    for(const s of sides)runoff(b,[s*.192,.289,.249],Z,.037,.028,aged(oxide,.794),88+s,7)
    scuffs(b,[-.191,.332,.2555],X,Z,.37,.009,38,aged(pitch,.891),8)
  }
  pump(b)
}

// The frost belt returns empty coolant vessels in a lifting cage. The
// valve and diffuser sit below two crush hoops. Short pivoting handles
// on the ends remain clear of the two hose fittings on the front.
function dewar(b:Bench){
  const {g,n,fine,tube}=b
  const c:V=[0,0,.003]
  g.loft(aged(cold,.834),[[0,.192,.201,.055],[.019,.219,.227,.069],[.071,.228,.229,.082],
    [.08,.213,.211,.061]],c,upright)
  for(const s of sides){
    const u=.205*s
    // Each D-rail pivots independently on the low projecting feet.
    tube(zinc,[[u,.046,-.176],[u,.358,-.176],[u,.391,-.11],[u,.391,.111],[u,.359,.169],[u,.046,.169]],.018,.026)
    tube(aged(iron,.891),[[u,.326,-.116],[.268*s,.366,-.116],[.268*s,.366,.123],[u,.326,.123]],.013,.046)
    g.pipe(skid,[.268*s,.366,-.073],[.268*s,.366,.069],.021,n)
    for(const z of [-.176,.169]){
      g.box(aged(iron,.793),[u,.076,z],[.067,.112,.071],.012)
      g.box(aged(perlite,.869),[u,.106,z],[.069,.047,.058],.009)
      bolt(b,[s*.2395,.101,z],.021,[s,0,0])
      g.pipe(aged(iron,.893),[u,.264,z],[u,.303,z],.027,n)
    }
    for(const z of [-.116,.122]){
      g.pipe(aged(iron,.857),[s*.168,.325,z],[s*.228,.325,z],.023,n)
      bolt(b,[s*.228,.325,z],.019,[s,0,0])
    }
    const z=s*.097
    tube(aged(cold,.87),[[-.201,.335,z],[-.199,.506,z],[.202,.506,z],[.201,.335,z]],.016,.054)
    g.pipe(pewter,[-.12,.506,z],[.114,.506,z],.019,n)
    if(fine){
      for(const x of [-.091,.086])g.pipe(aged(cold,.736),[x-.01,.506,z],[x+.01,.506,z],.021,n)
      for(let j=0;j<6;j++)g.pipe(aged(coal,.776),[.268*s,.366,-.059+j*.022],[.268*s,.366,-.047+j*.022],.022,n)
    }
  }
  g.turn(aged(perlite,.933),c,[[.068,0],[.068,.161],[.091,.18],[.113,.185],[.302,.185],
    [.336,.181],[.362,.159],[.379,.141],[.391,.107],[.391,0]],n*3,upright)
  g.band(aged(iron,.744),c,.092,.133,.196,.169,.007,n*2,upright)
  g.band(aged(cold,.873),c,.126,.156,.19,.179,.004,n*2,upright)
  g.band(aged(cold,.817),c,.27,.31,.192,.174,.006,n*2,upright)
  g.band(skid,c,.283,.296,.196,.187,.002,n*2,upright)
  for(const s of sides){
    const z=s*.178
    g.pipe(aged(nickel,.793),[-.21,.287,z],[.209,.287,z],.014,n)
    g.pipe(aged(iron,.711),[-.2,.111,z],[.212,.111,z],.011,n)
    g.box(skid,[0,.282,z],[.097,.057,.043],.009)
    for(const x of [-.031,.031])bolt(b,[x,.282,z+s*.0215],.015,[0,0,s])
  }
  // Reducer, two-stage vent and a sealed hard line down to the return
  // valve. The cap has independent bearing bolts on its top face.
  g.band(pewter,c,.377,.402,.126,.084,.006,n*2,upright)
  g.band(aged(cold,.738),c,.386,.414,.094,0,.004,n*2,upright)
  g.band(aged(nickel,.891),c,.405,.437,.057,0,.003,n,upright)
  g.band(aged(zinc,.731),c,.425,.467,.037,0,.002,n,upright)
  g.pipe(iron,[-.078,.449,.013],[.114,.449,.013],.018,n)
  g.pipe(aged(brass,.794),[-.118,.449,.013],[-.067,.449,.013],.031,8)
  tube(aged(nickel,.887),[[.096,.449,.014],[.139,.449,.013],[.139,.449,.059],
    [.14,.43,.155],[.14,.19,.155]],.008,.019)
  for(const s of sides){
    const x=.138*s
    g.pipe(zinc,[x,.198,.111],[x,.198,.174],.038,n)
    g.pipe(aged(cold,.812),[x,.198,.162],[x,.198,.197],.032,8)
    g.band(pewter,[x,.198,.185],.006,.023,.024,.013,.003,n,forward)
    bolt(b,[x,.198,.197],.017)
  }
  if(fine){
    for(let j=0;j<8;j++){
      const a=j*tau/8
      bolt(b,[.11*Math.sin(a),.402,.003+.11*Math.cos(a)],.014,Y)
    }
    // Indexed pressure stamp curves around the aluminium tank.
    const map:Pattern=(x,y,h)=>{
      const a=x/.185
      return [Math.sin(a)*(.185+h),.207+y,.003+Math.cos(a)*(.185+h)]
    }
    stencil(b,cold,'S12',.041,map)
    for(let j=-5;j<=5;j++){
      const x=.019*j
      g.box(aged(iron,.773),[x,.044,.23],[.011,.027,.008],.002)
    }
    scuffs(b,[-.127,.042,.226],X,[0,-.173077,1],.251,.003,47,ash,8)
  }
}

// Cloth-lined mesh case for a return batch of spent dust filters. One
// cylinder is still on its shoe and the others are nested in a sling.
// The sloping upper edge keeps the order easy to lift from the shelf.
function basket(b:Bench){
  const {g,n,fine,tube}=b
  for(let j=-1;j<=1;j++){
    const x=.191*j
    g.box(aged(shade,.815),[x,.017,.002],[.062,.034,.47],.008)
    if(fine)for(const z of [-.197,.207])g.box(aged(iron,.697),[x,.019,z],[.068,.031,.052],.006)
  }
  g.box(aged(earth,.821),[0,.042,.003],[.463,.039,.453],.014)
  g.box(aged(mill,.79),[0,.066,.016],[.434,.029,.439],.007)
  for(const s of sides){
    const x=.235*s
    tube(aged(nickel,.746),[[x,.043,-.209],[x,.417,-.267],[x,.262,.251],[x,.037,.228]],.014,.032)
    g.beam(aged(iron,.831),[x,.047,-.212],[x,.059,.229],.033,.035,.005)
    g.beam(ash,[x,.064,-.192],[x,.245,.226],.037,.017)
    g.beam(aged(shade,.742),[x+.018*s,.065,.198],[x+.018*s,.349,-.226],.028,.014)
    g.pipe(aged(iron,.802),[x-.029*s,.184,.017],[x+.045*s,.184,.017],.022,n)
    bolt(b,[x+.045*s,.184,.017],.02,[s,0,0])
    // Handles fold flat along the sloping steel rail.
    const front:V=[x,.282,.159],rear:V=[x,.381,-.176]
    const path=cubic(front,[x+.038*s,.451,.124],[x+.018*s,.529,-.056],rear,fine?20:8)
    strand(b,aged(woven,.839),path,.015,fine?10:6)
    for(const p of [front,rear]){
      g.pipe(aged(iron,.714),add(p,[-.024,0,0]),add(p,[.032,0,0]),.026,n)
      bolt(b,add(p,[s<0?-.024:.032,0,0]),.018,[s,0,0])
    }
  }
  for(const [z,y] of [[-.255,.397],[.246,.251]]){
    g.pipe(aged(pewter,.833),[-.245,y,z],[.243,y,z],.014,n)
  }
  // The base fabric bunches where the corner bolts pinch it. Its two
  // side ears remain proud of the retaining wire.
  const sling=bag(b,aged(straw,.712),[
    [.071,.153,.172,.014],[.087,.213,.221,.009],[.118,.224,.223,.003],
    [.16,.217,.21,-.011],[.193,.22,.214,-.013],
  ],5.1,(a,y,j)=>!j?[0]:[.008*Math.sin(8*a-y*27),.01*Math.cos(4*a)+.017*Math.sin(3*a+.188*y)],fine?40:23,true)
  const row=(y:number,d:number)=>line(fine?40:23,t=>sling(t*tau,y,d)).slice(0,-1)
  skin(b,aged(wax,.736),[row(.193,0),row(.193,-.006),row(.16,-.006),row(.118,-.008),row(.08,-.008)])
  const rim:Pattern=(u,v,h)=>sling((u-.5)*tau,.17+.021*v,h)
  covering(b,aged(woven,.831),rim,fine?42:22,1,.0045,.006)
  for(const s of sides){
    const z=s>0?.235:-.239
    for(let j=-4;j<=4;j++){
      const x=.047*j
      const h=s>0?.251:.391
      g.pipe(aged(iron,.741),[x,.051,s>0?.218:-.211],[x,h,s>0?.246:-.254],.0047,6)
      if(fine&&j%2===0)g.pipe(aged(woven,.821),[x-.027,.176,z],[x+.024,.188,z],.008,7)
    }
    g.pipe(aged(mill,.831),[-.241,.147,z],[.239,.147,z],.009,9)
  }
  // Spent media. Two fluted outer cartridges and a shorter can with
  // a secured copper drain fitting. The socks show separate fouling.
  for(const [j,p] of [[-.113,.095],[.093,.102],[.013,-.098]].entries()){
    const [x,z]=p,y=[.303,.357,.433][j]
    const c:V=[x,0,z]
    g.turn(aged(j===1?clay:shade,.813+j*.104),c,[[.073,0],[.073,.083],[.101,.087],[y-.027,.086],[y,.076],[y,0]],n*2,upright)
    for(const h of [.16,y-.024])g.band(aged(iron,.869),c,h-.008,h+.008,.09,.077,.002,n*2,upright)
    for(let i=0;i<(fine?21:12);i++){
      const a=tau*i/(fine?21:12)
      const pt=(h:number):V=>[x+.086*Math.sin(a),h,z+.086*Math.cos(a)]
      g.pipe(i%4?aged(wax,.7+.184*noise(i+j*.263)):aged(oxide,.883),pt(.143),pt(y-.017),.006,5)
    }
    g.band(aged(earth,.859),c,y-.014,y+.016,.083,0,.005,n*2,upright)
    g.band(tar,c,y+.009,y+.032,.041,0,.006,n,upright)
    g.band(aged(j===2?brass:nickel,.783),c,y+.026,y+.041,.029,0,.003,8,upright)
    if(fine)for(let i=0;i<7;i++){
      const a=tau*i/7
      bolt(b,[x+.061*Math.cos(a),y+.016,z+.061*Math.sin(a)],.012,Y)
    }
  }
  g.beam(aged(pewter,.862),[-.061,.462,-.123],[.061,.462,-.123],.011,.023,.003)
  // Loose retaining pair seizes the filter caps during transit.
  for(const s of sides){
    const high:V=[s*.046,.459,-.124]
    const first=cubic([s*.143,.383,-.247],[s*.124,.463,-.261],[s*.138,.475,-.155],high,9)
    const tail=cubic(high,[s*.103,.443,.017],[s*.19,.421,.218],[s*.165,.249,.251],11)
    strand(b,s<0?aged(straw,.792):woven,[...first,...tail.slice(1)],.0071,7)
    const c:V=[s*.161,.266,.249]
    g.box(shade,c,[.039,.042,.028],.004)
    bolt(b,add(c,[0,0,.014]),.014)
  }
}
