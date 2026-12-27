import { type V, Y, add, mul } from '../../../vessel/geometry.ts'
import { type Stock, type Draw, foundry, signs, across, front, upright, shoe, line, sag, oil, rubber, gasket } from '../stock.ts'
import {
  aft, bearing, bolt, bronzePatina, clip, ferrule, grime, hinge, iron,
  number, pinhead, scuff, side, spot, stamp, table, tag, tone, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, carbon, copperOxide, patch, rust, salt, seam, tangent, weld } from '../aging.ts'
import { barrel, isolator, keeper, manometer, tendon } from './pressure.ts'

const axis=5.174

function bed(a:Stock,x:number) {
  const {g,m,fine,cut}=a
  g.box(m.frame,[x,4.813,0],[.292,.14,1.596],cut*.47)
  g.box(iron,[x,4.759,0],[.336,.066,1.517],cut*.42)
  for(const s of signs){
    const z=s*.315
    const c:V=[x,axis,z]
    g.box(m.inlay,[x,4.906,z],[.246,.187,.252],cut)
    keeper(a,c,.184,.209,s>0?m.trim:m.inlay)
    if(!fine)continue
    for(const y of signs){
      const q:V=[x+.139*y,4.881,z]
      stamp(a,iron,q,side(y),[[-.203,-.02],[.203,-.02],[.106,.119],[-.106,.119]],.061,.009)
      for(const w of signs)pinhead(a,spot(q,side(y),w*.079,.059),side(y),.019)
    }
    const end:V=[x,4.819,.816*s],b=s>0?front:aft
    stamp(a,zinc,end,b,clip(.319,.107,.012),.039,.007)
    for(const j of signs)bolt(a,spot(end,b,j*.102,0),b,.017)
  }
}

export function deckPipes(a:Stock) {
  const {g,m,fine,frost,dust}=a
  for(const b of signs) {
    const z=b*.315,stock=dust?bronzePatina:frost?m.inlay:b>0?m.panel:m.frame
    barrel(a,axis,z,5.96,.184,stock)
    if(!fine||frost)continue
    const p:V=[0,axis,z]
    for(const x of [-4.664,-3.302,-1.823,-.316,1.629,3.153,4.357]){
      g.band(iron,p,x-.063,x+.061,.193,.165,.004,20,across)
      g.band(bitumen,p,x-.023,x+.029,.201,.18,.006,20,across)
      g.box(m.trim,[x,axis+.017,z+b*.196],[.094,.096,.039],.011)
      pinhead(a,[x,axis+.017,z+b*.2155],b>0?front:aft,.021)
    }
    for(let j=0;j<4;j++){
      const lo=.102+(j-2)*1.627
      const {c,axes,w}=tangent(p,across,.184,20,b<0?15:4,lo)
      stamp(a,tone(stock,carbon,.34),spot(c,axes,0,0,.003),axes,clip(w*.451,1.423,.008),.006,.001)
      seam(a,spot(c,axes,-.01,-.689,.002),spot(c,axes,-.01,.705,.002),.004)
    }
    for(const x of [-4.845,-2.023,.303,2.264,4.707]){
      const c:V=[x,axis,z]
      const r=.201
      g.turn(b===1?rust:iron,c,[[-.126,.171],[-.12,r],[.136,r],[.143,.179]],20,across)
      for(const j of signs)g.band(scuff,c,.099*j-.011,.099*j+.011,.212,.19,.003,20,across)
    }
  }
}

function pierControls(a:Stock,s:number) {
  const {g,m,fine,dust,cut}=a
  const x=5.35*s
  const q:V=[x,1.552,1.008],face=add(q,[0,0,.125])
  g.box(m.frame,q,[.493,.944,.262],cut)
  stamp(a,oil,face,front,clip(.458,.882,.026),.082,.011)
  stamp(a,dust?iron:m.inlay,add(face,[0,0,.029]),front,clip(.433,.846,.019),.038,.007)
  manometer(a,[x,1.727,1.219],front,.119)
  if(!fine)return
  const p:V=[x,1.552,1.162]
  for(const j of signs) {
    hinge(a,spot(p,front,-.204,.298*j),front,.161)
    g.box(zinc,spot(p,front,.206,.223*j,.006),[.053,.102,.042],.008)
    bolt(a,spot(p,front,.206,.223*j,.027),front,.014)
  }
  if(s===1)tag(a,spot(p,front,-.042,-.076,.004),front,.229,'pressure')
  else patch(a,spot(p,front,.017,-.098),front,.256,.177,grime)
  vents(a,spot(p,front,0,-.283,.011),front,.269,.113,4,zinc)
  g.box(iron,[x,2.056,1.029],[.534,.078,.347],.011)
  bleed(a,spot(p,front,.144,.347),front,.101,.406,dust?iron:m.inlay,dust?rust:carbon)
  for(const t of signs){
    const at=(u:number,v:number,d:number):V=>[x+.123*t+u,v,d]
    line(a,t>0?gasket:copperOxide,[at(0,1.207,1.013),at(0,.894,1.013),at(0,.783,.898),at(0,.294,.897)],.024,.053)
    ferrule(a,at(0,.982,1.013),Y,.026)
  }
}

/** West and east towers, built from folded plate instead of single posts.
 * Load passes up the outer leg into a pair of cap sheaves. The carrier
 * cables pass over them to forged clevises on the far face of the pier. */
function alpineTower(a:Stock,s:number){
  const {g,m,fine,cut}=a,x=5.35*s
  for(const b of signs){
    const z=.827*b
    shoe(a,x,z,.643,.551,.336)
    g.loft(m.frame,[
      [.291,.219,.212,.048,z],[.947,.186,.143,.042,z],[4.938,.106,.121,.019,.71*b],
      [5.307,.108,.126,.031,.69*b],[6.401,.108,.127,.019,.702*b],[7.178,.093,.108,.021,.702*b],
    ],[x,0,0],upright)
    g.box(iron,[x,.936,z],[.391,.216,.396],cut)
    g.box(m.inlay,[x,5.184,.718*b],[.312,.716,.252],cut)
    g.box(iron,[x,6.921,.698*b],[.519,.504,.304],cut)
    g.band(oil,[x,6.993,.694*b],-.17,.17,.248,0,.021,fine?20:10,front)
    line(a,bronzePatina,[[x,.272,z],[x+.216*s,.492,z],[x+.216*s,4.776,z],[x+.213*s,4.932,.567*b],[x+.213*s,5.174,.325*b]],.051,.112)
    g.pipe(iron,[x+.216*s,.824,z],[x+.216*s,2.036,z],.086,fine?14:8)
    const end:V=[x+.261*s,5.158,.715*b]
    tendon(a,end,[x+.103*s,6.982,.709*b],.032,rubber)
    g.box(m.trim,end,[.233,.362,.184],cut)
    if(!fine)continue
    for(const j of signs) {
      const u=x+j*.127
      g.beam(m.inlay,[u+.039*j,.397,.972*b],[u,4.798,.82*b],.072,.063,.008)
      g.beam(m.trim,[u+.033*j,.611,.696*b],[u,4.853,.592*b],.042,.039,.007)
    }
    for(const h of [1.063,2.089,3.592,4.689]){
      const u=x+.216*s
      g.box(iron,[x+.136*s,h,.787*b],[.249,.094,.217],.013)
      g.band(weld,[u,h,z],-.069,.069,.074,.046,.007,12,upright)
      pinhead(a,[x+.26*s,h,.818*b],side(s),.024)
    }
    const p:V=[x,6.993,.864*b],face=b>0?front:aft
    bearing(a,p,face,.197,m.trim)
    for(let k=0;k<8;k++){
      const t=k*Math.PI/4
      pinhead(a,spot(p,face,.222*Math.cos(t),.222*Math.sin(t)),face,.014)
    }
    for(const y of [2.809,3.647,4.292]){
      const q:V=[x,y,(1.057-.047*(y-1.056))*b]
      stamp(a,m.panel,q,face,clip(.221,.613,.013),.146,.008)
      for(const v of signs)bolt(a,spot(q,face,0,v*.217),face,.021)
    }
  }
  g.box(m.frame,[x,7.055,0],[.385,.304,1.522],cut)
  g.box(m.inlay,[x,6.388,0],[.317,.174,1.496],cut)
  for(const j of signs)g.beam(m.trim,[x+j*.034,6.371,j*.649],[x+j*.034,7.041,-j*.646],.073,.066,cut*.43)
  g.box(iron,[x,5.519,0],[.348,.151,1.522],cut)
  g.box(m.trim,[x,5.652,.107],[.407,.171,.471],cut)
  if(fine){
    for(const j of signs) {
      const q:V=[x+.199*j,7.055,0],face=side(j)
      stamp(a,iron,q,face,clip(1.454,.221,.029),.043,.01)
      for(const k of [-.632,-.342,-.087,.291,.648])pinhead(a,spot(q,face,k,0),face,.022)
    }
    const plate:V=[x,.593,1.066]
    stamp(a,iron,plate,front,clip(.355,.271,.04),.095,.008)
    number(a,s>0?'C2':'C1',plate,front,.115)
    patch(a,[x,5.169,.844],front,.182,.391)
  }
  pierControls(a,s)
}

export function wetSiphon(a:Stock){
  const {g,m,fine}=a
  for(const s of signs){
    alpineTower(a,s)
    bed(a,5.35*s)
    const z=.699*s
    const level=(x:number)=>7.051-1.294*(1-(x/5.358)**2)
    sag(a,rubber,[-5.358,7.051,z],[5.358,7.051,z],1.294,.041)
    if(fine)sag(a,scuff,[-5.358,7.113,z-.076*s],[5.358,7.113,z-.076*s],1.298,.016)
    for(const b of signs)for(const x0 of [.917,2.698,4.244]){
      const x=b*x0
      const y=level(x)
      g.box(m.frame,[x,y,z-.043*s],[.233,.17,.219],fine?.021:0)
      tendon(a,[x,4.816,z],[x,y,z],.022)
      g.box(m.inlay,[x,4.914,z],[.167,.092,.118],fine?.011:0)
      if(!fine)continue
      const face=s>0?front:aft
      const p:V=[x,y,z+s*.077]
      stamp(a,zinc,p,face,clip(.137,.179,.023),.031,.006)
      for(const v of signs)bolt(a,spot(p,face,0,.048*v),face,.019)
    }
    for(const x of [.917,2.698,4.244])bed(a,s*x)
    g.box(iron,[0,4.891,.521*s],[10.871,.083,.108],fine?.012:0)
    line(a,bronzePatina,[[s*4.74,4.904,.535*s],[s*5.163,4.904,.535*s],[s*5.163,.769,.535*s],[s*5.163,.769,.809*s]],.043,.083)
  }
  g.band(iron,[0,axis,.315],-.183,.183,.233,.151,.018,fine?20:8,across)
  isolator(a,[0,axis,.537],front,.242,m.accent)
  manometer(a,[.479,axis,.624],front,.143)
  if(fine){
    for(const s of signs){
      g.band(scuff,[.174*s,axis,.315],-.036,.036,.249,.178,.007,20,across)
      g.box(iron,[.153*s,axis,.549],[.103,.18,.152],.012)
    }
    line(a,bronzePatina,[[.479,axis,.472],[.479,axis-.191,.579],[.279,axis-.191,.579],[.279,axis,.437]],.021,.046)
  }
}


/** These are box girders. The insulated pipe pair floats on pads behind
 * removeable trapezoidal infill panels. A separate sealed tube carries the
 * electric thaw trace. Jacks on the knees set the winter camber. */
export function iceSiphon(a:Stock){
  const {g,m,fine,cut}=a
  g.loft(m.frame,[[-5.471,.342,.638,.112],[5.471,.342,.638,.112]],[0,5.183,0])
  g.loft(m.inlay,[[-5.238,.137,.737,.082],[5.238,.137,.737,.082]],[0,5.573,0])
  for(const s of signs){
    const x=s*5.35
    bed(a,x)
    for(const b of signs){
      const z=.827*b
      shoe(a,x,z,.75,.651,.406)
      const p=(u:number,y:number,v:number):V=>[x+s*u,y,z+b*v]
      const sidePlane=b>0?front:aft
      g.loft(m.inlay,[
        [.349,.241,.277,.077],[.947,.199,.261,.051,-.047*b,-.064*s],
        [3.981,.126,.186,.053,-.126*b,-.414*s],[5.055,.152,.373,.059,-.104*b,-.126*s],
        [5.924,.231,.347,.073,-.089*b,-.212*s],
      ],[x,0,z],upright)
      const brace=spot(p(-.072,.703,.132),sidePlane,0,0,.019)
      g.beam(m.frame,brace,p(-1.144,4.898,.021),.191,.227,cut)
      g.beam(m.panel,p(-.187,1.254,.186),p(-.781,3.513,.109),.245,.29,cut)
      g.box(m.frame,p(-.028,.593,-.027),[.651,.547,.513],cut)
      g.box(m.panel,p(-.119,.879,-.046),[.483,.159,.433],cut)
      g.box(iron,p(-.209,5.478,-.077),[.801,.62,.329],cut)
      // Boot and compression bellows.
      const footing=p(-.551,2.658,-.252)
      const end=p(-.023,4.731,-.338)
      const at=(t:number)=>add(mul(footing,1-t),mul(end,t))
      g.pipe(iron,footing,end,.094,fine?14:8)
      g.pipe(zinc,at(.069),at(.432),.133,fine?14:8)
      g.pipe(m.trim,at(.414),at(.957),.107,fine?14:8)
      for(const v of [footing,end])g.band(m.frame,v,-.193,.153,.17,0,.024,fine?14:8,front)
      if(!fine)continue
      for(let i=0;i<9;i++)g.pipe(gasket,at(.421+i*.042),at(.451+i*.042),.128,12)
      const punch=(u:number,v:number,d:number)=>spot(p(-.221,5.081,.16),sidePlane,b*s*u,v,d)
      const panel=punch(0,0,0)
      stamp(a,m.panel,panel,sidePlane,clip(.619,1.507,[.143,.096,.027,.033]),.273,.022)
      const outer=punch(0,.217,.037)
      stamp(a,iron,outer,sidePlane,clip(.516,.61,.093),.066,.023)
      bearing(a,punch(.019,.265,.033),sidePlane,.183,m.trim)
      for(const j of signs) {
        pinhead(a,punch(.219*j,-.147,0),sidePlane,.023)
        for(const y of [-.572,.508])bolt(a,punch(j*.162,y,0),sidePlane,.027)
      }
      bleed(a,punch(.169,-.172,0),sidePlane,.088,.357,m.panel,salt)
      const shield=p(-.028,.563,.247)
      stamp(a,m.inlay,shield,sidePlane,clip(.481,.381,.052),.061,.011)
      for(const j of signs)for(const t of signs)pinhead(a,spot(shield,sidePlane,j*.159,.112*t),sidePlane,.017)
      const cable=p(-.048,.601,.093)
      line(a,gasket,[cable,p(-.174,.83,.141),p(-.832,3.672,.031),p(-1.149,4.809,.018),p(-1.149,5.104,-.256)],.031,.072)
      for(const j of [.263,.661]) {
        const k=p(-.187-.594*j,1.254+2.259*j,.186-.077*j)
        g.box(iron,k,[.303,.096,.333],.013)
        bolt(a,add(k,[0,0,.1665*b]),sidePlane,.022)
      }
    }
    g.box(iron,[x-.139*s,5.863,0],[.711,.22,1.736],cut)
    g.box(m.inlay,[x-.378*s,4.131,0],[.487,.186,1.448],cut)
    g.box(m.trim,[x-.383*s,4.14,.173],[.232,.234,.362],cut)
    g.box(m.inlay,[x-.139*s,5.993,-.041],[.739,.119,1.688],cut)
    for(const j of signs){
      const u=4.934*s,z=.629*j
      g.beam(iron,[u,5.867,z],[s*1.631,5.658,z],.101,.145,cut*.41)
      g.beam(m.panel,[u,5.943,z],[s*3.668,5.71,z],.136,.176,cut)
    }
  }
  for(const b of signs){
    const plane=b===1?front:aft
    g.pipe(iron,[-5.307,4.95,.661*b],[5.307,4.95,.661*b],.063,fine?12:6)
    for(let i=0;i<8;i++){
      const x=(i-3.5)*1.161
      const p:V=[x,5.262,.733*b]
      const at=(u:number,y:number,d=0)=>spot(p,plane,u,y,d)
      const clean=i===3||i===7?m.inlay:m.panel
      stamp(a,clean,p,plane,[[-.557,-.168],[-.407,-.293],[.47,-.293],[.556,-.219],[.556,.24],[.43,.309],[-.411,.309],[-.557,.222]],.124,.02)
      g.box(m.frame,[x+.579,5.138,.711*b],[.089,.612,.202],cut)
      g.box(m.trim,[x,5.659,.664*b],[1.107,.071,.189],cut*.67)
      if(!fine)continue
      stamp(a,tone(clean,carbon,.182),at(0,.031,.019),plane,clip(.741,.268,[.082,.031,.033,.086]),.039,.009)
      g.box(iron,[x+b*.253,5.278,.756*b],[.135,.19,.059],.011)
      for(const s of signs){
        bolt(a,at(s*.471,-.166),plane,.019)
        bolt(a,at(s*.471,.199),plane,.019)
        if(i%2===1)pinhead(a,at(.265*s,-.132),plane,.011)
      }
      if(i===2||i===4)bleed(a,at(-.438,.176),plane,.057,.316,clean,salt)
      g.box(zinc,[x+.579,4.937,.67*b],[.121,.154,.161],.01)
      g.band(m.inlay,[x,4.95,.661*b],-.204,.196,.074,.051,.006,12,across)
    }
  }
  const header:V=[-1.714,5.291,.8]
  stamp(a,m.inlay,header,front,clip(.996,.631,.057),.229,.026)
  g.box(m.frame,[-1.91,5.279,.821],[.441,.491,.124],cut)
  manometer(a,[-1.91,5.271,.994],front,.173)
  g.box(zinc,[-1.539,5.262,.828],[.147,.499,.129],cut)
  g.pipe(iron,[-1.524,5.281,.853],[-1.317,5.131,.964],.037,fine?9:6)
  if(fine){
    g.pipe(m.accent,[-1.375,5.173,.933],[-1.274,5.101,.98],.051,10)
    line(a,bitumen,[[-1.771,5.007,.797],[-1.602,4.87,.946],[-1.057,4.851,.941],[-.716,4.891,.677]],.022,.083)
  }
  for(const u of [-4.246,-2.671,-1.392,0,1.392,2.671,4.246]){
    g.box(iron,[u,4.851,0],[.164,.153,1.536],cut)
    if(fine)for(const s of signs)pinhead(a,[u,4.851,.768*s],s>0?front:aft,.023)
  }
}


/** The desert crossing reuses a mine gallery. Two open riveted trusses carry
 * a narrow maintenance walk. A recovered shade covers the west pump only.
 * The east ladder is outboard of the sliding expansion joint. */
export function gallery(a:Stock) {
  const {g,m,fine,cut}=a
  for(const s of signs){
    const x=s*5.35
    for(const b of signs){
      const z=b*.827
      shoe(a,x,z,.777,.609,.378)
      g.box(iron,[x,1.007,z],[.431,1.362,.412],cut)
      g.loft(m.tread,[[.388,.289,.326,.048],[.719,.261,.311,.04],[1.478,.222,.237,.044]],[x,0,z],upright)
      g.beam(m.inlay,[x,1.423,z],[x,5.518,z],.187,.116,cut*.57)
      g.beam(iron,[x-.19*s,1.235,z],[x-.632*s,4.997,.71*b],.146,.177,cut)
      for(let i=0;i<4;i++){
        const y=1.462+i*.824
        const u=x-.236*s-i*.101*s
        const outer:V=[x,y,z],inner:V=[u,y+.826,z-b*(.027+.024*i)]
        const p=i%2===0?outer:[u,y,z-b*(.019+.024*i)] as V
        const q=i%2===0?inner:[x,y+.826,z] as V
        g.beam(i===2?m.panel:m.frame,p,q,.062,.088,cut*.46)
        if(fine){
          g.box(m.trim,[x,y,z],[.172,.205,.221],.011)
          const b0=b>0?front:aft
          for(const j of signs)pinhead(a,[x,y+j*.062,z+b*.1105],b0,.017)
        }
      }
      g.box(m.frame,[x-.209*s,4.817,.791*b],[.911,.247,.294],cut)
      g.beam(m.inlay,[x-.468*s,3.842,.733*b],[x-1.866*s,4.818,.704*b],.137,.112,cut)
      g.box(iron,[x-.469*s,4.081,.758*b],[.243,.437,.2],cut)
      if(!fine)continue
      const plane=b===1?front:aft
      const foot:V=[x,1.139,1.1*b]
      stamp(a,m.inlay,foot,plane,clip(.436,.516,.037),.127,.017)
      patch(a,foot,plane,.306,.289,s>0?grime:iron)
      bleed(a,spot(foot,plane,-.081,-.126),plane,.131,.104,m.inlay,carbon)
      const j:V=[x-.462*s,4.127,.87*b]
      stamp(a,zinc,j,plane,clip(.174,.261,.022),.041,.011)
      for(const k of signs)bolt(a,spot(j,plane,0,k*.078),plane,.022)
      for(const u of [-.541,-.318,-.074,.09])
        bolt(a,[x+u*s,4.816,.938*b],plane,.024)
    }
    g.box(m.frame,[x,5.459,0],[.249,.121,1.821],cut)
    for(const u of [5.35,3.571,1.792])bed(a,s*u)
  }
  bed(a,0)
  for(const s of signs){
    const b=s>0?front:aft,z=s*.767
    g.box(m.frame,[0,4.829,z],[10.881,.167,.133],cut*.64)
    g.box(iron,[0,5.623,z],[10.774,.141,.141],cut*.52)
    for(let j=0;j<7;j++){
      const x=(j-3)*1.786
      g.box(iron,[x,5.267,z],[.099,.927,.137],cut*.37)
      if(j!==6){
        g.beam(m.panel,[x,4.816,z],[x+.894,5.612,z],.093,.088,cut*.47)
        g.beam(m.tread,[x+.868,5.613,z],[x+1.786,4.827,z],.094,.083,cut*.45)
      }
      g.pipe(m.trim,[x,5.566,z],[x,6.587,z],.028,fine?9:6)
      if(!fine)continue
      const joint:V=[x,5.594,z+s*.081]
      stamp(a,j===0?m.inlay:m.frame,joint,b,clip(.237,.171,.018),.048,.007)
      for(const k of signs)bolt(a,spot(joint,b,.076*k,0),b,.022)
      if(j===6)continue
      const head:V=[x+.895,5.546,z+s*.058]
      stamp(a,j===3?grime:iron,head,b,[[-.17,.132],[-.061,-.113],[.073,-.113],[.176,.132]],.056,.009)
      for(const k of signs)pinhead(a,spot(head,b,.078*k,.019),b,.016)
    }
    for(const y of [6.079,6.583])g.pipe(y>6.1?zinc:iron,[-5.413,y,z],[5.417,y,z],.026,fine?9:6)
  }
  for(let j=-3;j<=3;j++) {
    const x=j*1.783
    g.box(m.frame,[x,5.594,0],[.113,.113,1.532],cut)
  }
  for(let j=0;j<7;j++)g.box(j===1?m.inlay:m.tread,[0,5.666,(j-3)*.192],[10.775,.041,.168],cut*.23)
  if(fine){
    // Cleats, worn where boots hit the access end, span the drainage gaps.
    for(let j=0;j<31;j++){
      const x=.341*(j-15)
      g.box(j>26?weld:iron,[x,5.686,.038],[.039,.019,1.341],.004)
    }
    for(const s of signs)for(let j=0;j<3;j++){
      const z=.767*s
      g.pipe(m.accent,[4.132+j*.366,6.583,z],[4.291+j*.366,6.583,z],.029,8)
    }
  }
  const plant:V=[-4.087,6.013,-.278]
  g.box(iron,plant,[1.421,.715,.64],cut)
  g.box(m.tread,[-4.023,6.417,-.361],[1.61,.154,.612],cut)
  g.band(m.inlay,[-3.817,6.578,-.431],-.531,.502,.217,0,.026,fine?18:8,across)
  for(const x of [-5.012,-2.738]){
    for(const z of [-.721,.493])g.pipe(iron,[x,5.562,z],[x,7.116+.174*z,z],.039,fine?10:6)
    g.beam(m.frame,[x,6.924,-.823],[x,7.232,.786],.073,.102,cut*.37)
  }
  for(let k=0;k<9;k++){
    const z=-.756+k*.188,h=7.116+.184*z
    const stock=k===2?m.inlay:k===5?iron:m.tread
    g.box(stock,[-3.91,h,z],[2.789,.037,.194],.0046)
    if(fine){
      g.box(zinc,[-3.907,h+.008,z-.079],[2.801,.044,.034],.007)
      for(const x of [-5.012,-2.738])pinhead(a,[x,h+.0185,z],table,.017)
    }
  }
  line(a,bronzePatina,[[-4.191,6.029,-.446],[-4.191,6.029,-.979],[-3.869,6.029,-.979],[-3.869,5.174,-.979],[-3.869,5.174,-.336]],.057,.073)
  isolator(a,[-4.119,6.092,.09],front,.18,bronzePatina)
  const insert:V=[-3.657,5.971,.064]
  stamp(a,m.frame,insert,front,clip(.282,.338,.013),.059,.01)
  manometer(a,[-3.656,6.021,.13],front,.119)
  if(fine){
    patch(a,[-4.587,6.021,.042],front,.243,.431,iron)
    vents(a,[-4.018,5.806,.059],front,.472,.112,4,m.trim)
    for(const u of [-.353,.329]){
      g.band(iron,[-3.817+u,6.578,-.431],-.057,.063,.241,.182,.011,16,across)
      g.box(m.trim,[-3.817+u,6.496,-.431],[.077,.18,.502],.011)
    }
  }
  // Keep the ladder entirely clear of the branch flanges on the east.
  for(const s of signs){
    const x=4.971+s*.292
    g.pipe(m.frame,[x,.447,1.158],[x,6.576,1.158],.034,fine?10:6)
    g.pipe(iron,[x,6.566,1.158],[x,6.581,.768],.029,fine?9:5)
    for(const y of [.936,2.637,4.74]) {
      g.beam(m.frame,[x,y,1.158],[s>0?5.35:5.103-(y-1.4)*.112,y,.83],.063,.082,cut*.44)
    }
  }
  for(let j=0;j<18;j++){
    const y=.559+j*.289
    g.pipe(j<3?m.trim:zinc,[4.657,y,1.158],[5.289,y,1.158],.022,fine?8:5)
    if(fine&&j<5)g.pipe(weld,[4.81,y,1.158],[5.146,y,1.158],.024,8)
  }
}

export const siphon:Draw=(w,t,f)=>{
  const a=foundry(w,t,f)
  deckPipes(a)
  if(a.frost)iceSiphon(a)
  else if(a.dust)gallery(a)
  else wetSiphon(a)
}
