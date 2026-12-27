/** Compactor power packs. Drum centres and rolling diameter are fixed by
 * the paving lane. The warm electric set has side access to its batteries,
 * the dry set exposes its air receiver, manifold and centrifugal clutch. */
import {type V,type Axes,add,Y,Z} from '../../../vessel/geometry.ts'
import {type Stock,signs,front,across,upright,line,gasket} from '../stock.ts'
import {aft,bearing,bezel,bolt,braid,bronzePatina,clip,cubic,iron,pinhead,
  side,slip,spot,stamp,table,vents,zinc} from '../precision.ts'
import {bitumen,bleed,bluing,carbon,copperOxide,salt} from '../aging.ts'
import {manometer} from '../overhead/pressure.ts'
import {motor} from './fittings.ts'

export function pack(a:Stock) {
  const {g,m,fine,cut,facets:n}=a
  // Continuous, low-slung insulating tunnel across the two drum frames.
  // The deck over the rear motor lifts out between folding handle hinges.
  g.loft(m.panel,[[-.841,.096,.346,.046,.766],[-.613,.221,.417,.071,.846],
    [-.238,.229,.438,.086,.859],[.298,.149,.452,.073,.809],[.831,.076,.372,.049,.756]],
    [0,0,0],[Z,Y,[-1,0,0]])
  g.box(m.inlay,[0,.906,-.722],[.672,.191,.264],cut)
  g.box(iron,[0,.783,.823],[.707,.118,.142],cut*.53)
  for(const s of signs){
    const b=side(s)
    g.box(m.frame,[.43*s,.627,.136],[.148,.133,1.43],cut)
    stamp(a,m.inlay,[.472*s,.812,-.269],b,clip(.897,.237,[.063,.026,.047,.089]),.144,.012)
    g.band(m.inlay,[0,.315,s*.571],.439,.497,.216,.121,.019,n,side(s))
    g.band(m.inlay,[0,.315,-s*.571],.439,.497,.216,.121,.019,n,side(s))
    // Stirrup stowed flat. The control pod remains below the side guard
    // for transporting the roller through a low construction access.
    g.beam(iron,[.382*s,.843,-.683],[.283*s,1.134,-.473],.063,.057,cut*.41)
    g.pipe(zinc,[.283*s,1.129,-.482],[.234*s,1.061,-.033],.029,n)
    g.band(m.trim,[0,.859,-.69],.358,.452,.088,0,.011,n,b)
    if(fine){
      bearing(a,[.451*s,.859,-.69],b,.061,m.frame)
      for(const z of [-.578,-.246,.072]){
        const q:V=[.487*s,.801,z]
        stamp(a,iron,q,b,clip(.142,.127,.029),.042,.008)
        for(const j of signs)pinhead(a,spot(q,b,.039*j,.016),b,.017)
      }
      for(const z of [-.571,.571])for(let i=0;i<6;i++){
        const t=i*Math.PI/3+.138
        bolt(a,[.497*s,.315+.181*Math.cos(t),z+.181*Math.sin(t)],b,.017)
      }
      bleed(a,[.472*s,.886,-.413],b,.086,.161,m.inlay,salt)
      const p:V=[.482*s,.715,.529]
      stamp(a,m.trim,p,b,clip(.412,.134,.031),.163,.01)
      vents(a,spot(p,b,0,.008,.006),b,.263,.078,4,iron)
    }
  }
  g.box(iron,[0,1.053,-.274],[.429,.114,.583],cut)
  g.pipe(gasket,[-.296,1.069,-.071],[.295,1.069,-.071],.041,n)
  if(fine) {
    const tilt=Math.atan2(.126,.533)
    const hood:Axes=[[0,Math.cos(tilt),Math.sin(tilt)],[1,0,0],[0,Math.sin(tilt),-Math.cos(tilt)]]
    const c:V=[0,.906,.565]
    stamp(a,m.trim,c,hood,clip(.497,.349,[.064,.039,.021,.027]),.032,.009)
    vents(a,spot(c,hood,-.031,.047,.006),hood,.233,.173,5,m.frame)
    for(const s of signs) {
      bolt(a,spot(c,hood,.176*s,-.112),hood,.018)
      g.pipe(zinc,spot(c,hood,.306*s,.247,-.013),spot(c,hood,.247*s,-.244,-.009),.018,n)
    }
    bleed(a,spot(c,hood,.176,-.105),hood,.048,.054,m.trim,salt)
    bezel(a,[0,1.122,-.289],table,.314,.291,.048,.041,.017,m.trim,m.glass)
    for(const s of signs) {
      g.box(m.glow,[.212*s,.782,.898],[.133,.036,.027],.006)
      pinhead(a,[.104*s,1.111,-.493],table,.027,m.accent)
    }
    const q:V=[0,.941,-.878]
    stamp(a,m.frame,q,aft,clip(.463,.094,.029),.049,.009)
    vents(a,add(q,[0,0,-.006]),aft,.321,.073,3,zinc)
    braid(a,cubic([.284,1.128,-.459],[.439,1.051,-.493],[.416,.972,-.681],[.346,.852,-.717]),.016,bitumen)
  }
}

export function diesel(a:Stock){
  const {g,m,fine,cut,facets:n}=a
  const p:V=[0,.864,.487]
  g.band(m.tread,p,-.347,.341,.184,0,.023,n,across)
  for(const s of signs) {
    g.band(zinc,p,.206*s-.044,.206*s+.045,.205,.142,.012,n,across)
    g.box(m.inlay,[s*.214,.728,.474],[.112,.173,.422],cut)
    g.band(iron,p,.337,.381,.137,0,.009,n,side(s))
    line(a,bluing,[[.393*s,.631,.331],[.406*s,1.308,.134],
      [.406*s,1.308,-.498],[.398*s,.653,-.683]],.032,.119)
    if(fine){
      bearing(a,add(p,[.381*s,0,0]),side(s),.086,m.trim)
      for(const z of [.287,-.656]) {
        const q:V=[.442*s,.701,z]
        stamp(a,iron,q,side(s),clip(.129,.141,.023),.084,.008)
        bolt(a,q,side(s),.029)
      }
    }
  }
  g.box(iron,[0,.843,-.214],[.441,.273,.587],cut)
  motor(a,[.143,.867,-.279],side(1),.173,.205,m.trim)
  g.box(m.frame,[-.204,.92,-.368],[.229,.359,.397],cut)
  for(const z of [-.394,-.183,.028]){
    g.band(bluing,[0,0,z],.921,1.174,.096,0,.011,n,upright)
    g.box(m.tread,[0,1.19,z],[.251,.119,.153],cut)
    if(fine) {
      for(let j=0;j<4;j++)g.band(m.trim,[0,0,z],.973+j*.041,.992+j*.041,.104,.076,.004,n,upright)
      for(const s of signs)bolt(a,[s*.078,1.2495,z],table,.019)
    }
    g.pipe(copperOxide,[.117,1.196,z],[.213,1.126,z],.024,n)
  }
  g.pipe(m.trim,[.212,1.124,-.464],[.212,1.124,.054],.047,n)
  g.band(iron,[.216,1.146,-.42],-.077,.254,.079,0,.011,n,upright)
  g.band(m.trim,[.216,1.378,-.42],-.031,.052,.096,.057,.011,n,upright)
  line(a,bronzePatina,[[-.298,.824,.439],[-.358,.863,.188],[-.358,1.151,.152],[-.163,1.179,-.213],[-.163,.948,-.258]],.028,.081)
  // A single offset drawbar lets the pump be refuelled from the rear.
  g.box(iron,[-.174,.724,-.648],[.294,.233,.248],cut)
  g.beam(m.inlay,[-.183,.741,-.672],[-.191,1.053,-.902],.098,.107,cut*.59)
  g.pipe(slip,[-.398,1.044,-.891],[.173,1.044,-.891],.029,n)
  for(const x of [-.332,.096])g.band(gasket,[x,1.044,-.891],-.076,.073,.046,.019,.007,n,across)
  if(!fine)return
  manometer(a,[.061,.923,.689],front,.079)
  g.box(iron,[-.19,.996,-.849],[.147,.094,.112],.011)
  g.pipe(zinc,[-.162,1.036,-.864],[-.127,1.132,-.852],.014,10)
  g.pipe(m.accent,[-.156,1.121,-.852],[-.089,1.131,-.851],.024,n)
  braid(a,cubic([-.161,.979,-.823],[-.054,.684,-.904],[-.008,.931,-.646],[-.193,.941,-.494]),.018,gasket)
  g.band(carbon,[.216,1.378,-.42],-.077,.032,.068,0,.009,n,upright)
  vents(a,[-.332,.964,-.367],side(-1),.263,.161,5,m.trim)
  g.box(m.trim,[0,1.308,-.063],[.847,.079,.086],.018)
  for(const s of signs)bolt(a,[s*.367,1.3475,-.063],table,.027)
}
