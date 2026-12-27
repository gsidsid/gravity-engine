import { type V, type Axes, X, add, mul, roll, sub } from '../../../vessel/geometry.ts'
import { type Stock, signs, across, front, upright, down, shoe, socket, line, gasket, steel, oil } from '../stock.ts'
import {
  aft, bearing, bezel, bolt, braid, bronzePatina, clip, cubic, ferrule, grease, iron,
  pinhead, scuff, side, spot, stamp, table, tag, tone, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, carbon, copperOxide, rust } from '../aging.ts'
import { interceptor } from './interceptor.ts'
import { membrane } from '../skins.ts'
import { roof, supports } from './curbs.ts'
import { station } from './weather.ts'

/** Point-to-point radio equipment. Both metal reflectors have true
 * parabolic cross sections and feed horns at their focus. */
function radio(a:Stock) {
  const {g,m,fine,frost,dust,cut}=a,n=fine?32:12
  const b0=roll(-.241),b:Axes=[b0[2],X,b0[1]]
  const center:V=[0,1.811,-.318]
  const at=(u:number,v:number,d:number)=>spot(center,b,u,v,d)
  shoe(a,0,-.427,1.242,1.017,.229)
  g.turn(iron,[0,0,-.427],[[.171,0],[.171,.342],[.276,.441],[.359,.424],[.483,.307],[.711,.217],[.767,0]],n,upright)
  if(!frost)g.band(m.trim,[0,0,-.427],.297,.379,.455,.366,.014,n,upright)
  if(!frost)g.band(grease,[0,0,-.427],.504,.587,.358,.281,.009,n,upright)
  for(const s of signs){
    const x=.274*s
    g.beam(m.frame,[s*.167,.518,-.452],at(x,0,-.218),.152,.137,cut)
    g.beam(m.inlay,[s*.321,.238,-.587],at(x,-.294,-.219),.114,.092,cut*.71)
    g.box(iron,[.228*s,.724,-.49],[.227,.144,.351],cut)
    if(fine)bolt(a,[.228*s,.796,-.391],table,.022)
  }
  const root=at(0,0,-.218)
  g.band(oil,root,-.496,.497,.153,0,.019,n,across)
  g.box(m.inlay,add(root,mul(b[0],-.068)),[.573,.517,.357],cut,b0)
  for(const s of signs){
    g.band(m.frame,root,s*.386-.086,s*.386+.088,.239,.097,.011,n,across)
    if(fine)bearing(a,add(root,[s*.466,0,0]),side(s),.181,m.trim)
  }
  if(frost) {
    // A sealed skirt isolates the azimuth bearing and takes a pair of
    // heated cheek plates. The dry-air reservoir feeds the purge at left.
    g.loft(m.panel,[[.192,.393,.529,.063],[.339,.437,.599,.092],[.662,.295,.403,.074],[.733,.246,.332,.069]],[0,0,-.416],upright)
    const plinth:V=[0,.406,.047]
    stamp(a,m.inlay,plinth,front,clip(.773,.262,.041),.141,.019)
    for(const s of signs){
      const low:V=[.354*s,.482,-.436],high=add(root,[.42*s,0,0])
      g.beam(m.inlay,low,high,.198,.177,cut)
      if(fine){
        g.beam(m.panel,add(low,[.053*s,0,0]),add(high,[.023*s,-.097,0]),.132,.163,.017)
        bolt(a,add(plinth,[.309*s,0,0]),front,.023)
      }
    }
    if(fine){
      vents(a,add(plinth,[-.107,.009,.013]),front,.272,.121,4,iron)
      tag(a,add(plinth,[.161,.014,.004]),front,.169,'isolation')
      const tank:V=[-.451,.88,-.219]
      g.turn(zinc,tank,[[-.509,0],[-.377,.117],[.203,.114],[.273,.062],[.29,0]],16,upright)
      for(const y of [-.159,.138])g.band(iron,tank,y-.026,y+.029,.126,.108,.008,12,upright)
      line(a,bluing,[[-.451,1.119,-.219],[-.551,1.29,-.241],at(-.718,-.383,.033)],.033,.091)
    }
    // Pressurised dry radome with a double boot and six spring clips.
    g.turn(m.inlay,center,[
      [-.27,.212],[-.217,.581],[.036,.866],[.151,.882],[.328,.743],[.396,.571],[.396,0],
    ],n,b)
    const rings=fine?12:5
    const cap=(i:number):[number,number]=>{
      const t=i*Math.PI/(2*rings)
      return [.292+.551*Math.sin(t),i===rings?0:.926*Math.cos(t)]
    }
    g.turn(m.panel,center,[[.049,.816],[.134,.919],...Array.from({length:rings+1},(_,i)=>cap(i))],n,b)
    g.band(iron,center,.103,.172,.96,.889,.012,n,b)
    g.band(zinc,center,.184,.211,.941,.871,.004,n,b)
    g.band(m.inlay,center,.242,.317,.963,.886,.014,n,b)
    // Wide segmented cover follows the split in the radome. Removable
    // clamp bridges sit astride the moisture seal.
    for(let i=0;i<12;i++){
      const t=(i+.5)*Math.PI/6
      const landing=(r:number,z:number)=>at(r*Math.cos(t),r*Math.sin(t),z)
      const cheek=landing(.952,.222)
      g.beam(i===7?scuff:m.trim,landing(.955,.114),landing(.922,.371),.054,.074,cut*.52)
      if(fine){
        g.pipe(iron,cheek,landing(.991,.222),.042,9)
        g.pipe(zinc,landing(.982,.222),landing(1.017,.222),.026,6)
      }
    }
    for(let i=0;i<6;i++) {
      const t=i*Math.PI/3
      const atR=(r:number,z:number)=>at(r*Math.cos(t),r*Math.sin(t),z)
      g.beam(m.inlay,atR(.724,-.124),atR(.949,.179),.076,.102,cut*.51)
      if(fine){
        g.pipe(scuff,atR(.901,.112),atR(.913,.237),.027,8)
        bolt(a,atR(.913,.237),b,.024)
        g.pipe(zinc,atR(.928,.34),atR(.949,.216),.012,8)
      }
    }
    if(fine) {
      for(const q of [1,5,9,13,17,21,25,29]){
        const theta=q*Math.PI/16
        const arc=(r:number,z:number)=>at(r*Math.cos(theta),r*Math.sin(theta),z)
        const track=Array.from({length:rings},(_,i)=>{
          const [d,r]=cap(i)
          return arc(r,d)
        })
        braid(a,track,q===21?.014:.009,tone(m.panel,carbon,q===21?.412:.182),7)
        const p=arc(.903,.26)
        g.pipe(iron,p,arc(.942,.242),.029,10)
      }
      g.band(m.trim,center,.818,.852,.134,0,.009,16,b)
      g.band(m.panel,center,.846,.859,.094,0,.004,16,b)
      g.band(scuff,center,.857,.866,.047,0,.003,6,b)
    }
    const shroud=at(0,-.714,-.157)
    g.box(m.inlay,shroud,[.797,.233,.418],cut,b0)
    if(fine)vents(a,spot(shroud,[mul(b[0],-1),mul(X,-1),b[2]],0,0,.221),[mul(b[0],-1),mul(X,-1),b[2]],.546,.112,5,iron)
  }else{
    const f=dust?.703:.638
    if(dust){
      // The slatted dish yoke carries an external tilt jack on both ends.
      for(const s of signs){
        const shoe:V=[.405*s,.211,-.496],tip=at(.824,-.427,-.088)
        g.box(m.inlay,add(shoe,[0,.079,0]),[.231,.249,.368],cut)
        g.beam(m.tread,shoe,at(.405,.023,-.218),.151,.113,cut)
        const jack=add(shoe,mul(sub(tip,shoe),.587))
        g.pipe(m.panel,shoe,jack,.093,fine?15:7)
        g.pipe(zinc,add(jack,[0,-.048,0]),tip,.046,fine?12:6)
        g.beam(iron,at(.966*s,-.429,-.081),at(.787*s,-.425,-.081),.121,.117,cut)
        if(fine){
          ferrule(a,jack,sub(tip,shoe),.071)
          braid(a,cubic(shoe,add(shoe,[.141*s,.346,.411]),add(jack,[.123*s,-.181,.226]),jack),.018,bitumen)
          tag(a,[.405*s,.329,-.308],front,.18,'warning')
        }
      }
      // Open cylindrical reflector on salvaged angle ribs. Sand can pass
      // between the reflector slats without filling a bowl.
      const atV=(u:number,v:number,d=0)=>at(u,v,v*v/(4*f)+d)
      for(let j=-7;j<=7;j++){
        const v=j*.106,k=Math.atan(v/(2*f))
        const finish=j===-4?m.panel:j===3?scuff:tone(m.tread,carbon,.052*((j+8)%4))
        g.box(finish,atV(0,v),[2.044,.081,.034],cut*.27,roll(k-.241))
        if(fine)for(const s of signs){
          const axes=roll(k-.241),normal:Axes=[axes[2],X,axes[1]]
          pinhead(a,spot(atV(.967*s,v),normal,0,0,.017),normal,.017)
        }
      }
      for(const x of [-.967,-.339,.327,.97]){
        const sheet=(u:number,v:number)=>atV(x+(u-.5)*.067,(v-.5)*1.603,-.017)
        membrane(a,sheet,b[0],1,fine?16:8,.119,iron)
      }
      for(const v of [-.733,0,.732])g.beam(iron,atV(-1.083,v,-.104),atV(1.088,v,-.104),.053,.061,cut*.51)
      for(const j of signs) {
        const q=at(j*.91,0,f)
        g.beam(m.frame,atV(j*.928,.651,-.061),q,.053,.076,cut)
        g.beam(iron,atV(j*.928,-.663,-.063),q,.067,.05,cut)
        g.box(m.inlay,q,[.173,.177,.183],cut,b0)
        g.pipe(bitumen,q,atV(j*.964,-.209,-.078),.021,fine?8:5)
      }
      // Seven feed elements on the focal line of the cylinder.
      g.pipe(copperOxide,at(-.99,0,f),at(.987,0,f),.049,n)
      for(let j=-3;j<=3;j++){
        const feed=at(.228*j,0,f)
        g.box(j===-1?rust:m.inlay,feed,[.121,.129,.131],cut*.49,b0)
        g.beam(bronzePatina,feed,at(.228*j,0,f-.171),.071,.089,cut*.34)
        if(fine){
          g.box(scuff,at(.228*j,0,f-.165),[.107,.113,.043],.008,b0)
          g.band(iron,feed,-.087,-.04,.076,.041,.008,10,across)
          pinhead(a,add(feed,mul(b[0],.0655)),b,.021)
        }
      }
      if(fine)for(const j of signs){
        const anchor=atV(.937*j,-.652,-.059),end=at(.909*j,0,f)
        braid(a,cubic(anchor,at(.867*j,-.727,.492),at(.918*j,-.339,.563),end),.014,bitumen)
        g.beam(bluing,atV(.927*j,.647,-.166),atV(.29*j,.039,-.162),.061,.069,.009)
      }
    }else {
      const drive:V=[-.391,.521,-.162]
      g.band(m.panel,drive,-.212,.207,.154,0,.011,fine?20:10,across)
      g.band(iron,drive,-.19,-.143,.171,.118,.013,12,across)
      g.box(iron,[-.301,.376,-.212],[.252,.282,.207],cut)
      if(fine){
        bearing(a,add(drive,[-.206,0,0]),side(-1),.108,zinc)
        line(a,gasket,[[-.482,.591,-.162],[-.527,.723,-.079],[-.138,.873,-.276],[-.087,.754,-.487]],.027,.078)
        const q:V=[-.139,.361,.014]
        stamp(a,m.inlay,q,front,clip(.387,.223,.024),.171,.014)
        tag(a,add(q,[-.044,.016,.004]),front,.219,'warning')
      }
      const profile:[number,number][]=[]
      const k=fine?16:7
      for(let i=0;i<=k;i++){const r=i*.978/k;profile.push([r*r/(4*f)-.094,r])}
      for(let i=k;i>=0;i--){const r=i*.978/k;profile.push([r*r/(4*f)-.037,r])}
      g.turn(m.inlay,center,profile,n,b)
      g.band(m.frame,center,.257,.362,.999,.927,.014,n,b)
      g.band(zinc,center,.324,.358,1.011,.959,.007,n,b)
      if(fine)for(let i=0;i<8;i++){
        const t=i*Math.PI/4,radial=(r:number,d:number)=>at(r*Math.cos(t),r*Math.sin(t),d)
        // The rolled joint follows the parabola, including its edge
        // return. Small drain clips sit on the outside of the flange.
        const points=Array.from({length:k-3},(_,j)=>{
          const r=(j+4)*.978/k
          return radial(r,r*r/(4*f)-.037)
        })
        braid(a,points,.008,tone(m.inlay,scuff,.436),6)
        g.beam(m.panel,radial(.949,.348),radial(1.014,.291),.056,.069,.009)
        g.pipe(zinc,radial(.968,.267),radial(.968,.392),.021,8)
      }
      for(let i=0;i<4;i++){
        const t=i*Math.PI*.5+.73
        const pos=(r:number,z:number)=>at(r*Math.cos(t),r*Math.sin(t),z)
        g.pipe(scuff,pos(.958,.352),pos(.051,f),.021,fine?9:6)
        g.beam(iron,pos(.793,.137),pos(.223,-.277),.051,.04,cut*.34)
        if(fine) {
          g.pipe(zinc,pos(.96,.276),pos(.96,.399),.034,10)
          bolt(a,pos(.96,.399),b,.024)
        }
      }
      g.turn(iron,center,[[f-.171,.137],[f-.071,.094],[f+.03,.071],[f+.171,.064],[f+.171,0]],n,b)
      g.band(steel,center,f-.177,f-.137,.168,.099,.006,n,b)
      g.band(grease,center,f-.103,f-.086,.116,0,0,n,b)
      if(fine) {
        g.band(bronzePatina,center,f+.069,f+.102,.092,.052,.004,14,b)
        g.band(m.inlay,center,f+.149,f+.224,.094,0,.006,16,b)
        bezel(a,at(0,0,f+.234),b,.117,.109,.021,.029,.009,scuff,grease)
        braid(a,cubic(at(0,0,f+.101),at(.593,.171,.971),at(.84,.74,.567),at(.739,.688,.231)),.018,gasket)
        braid(a,cubic(at(.014,-.013,f+.121),at(.504,.112,.961),at(.819,.696,.559),at(.701,.681,.302)),.009,bronzePatina)
        for(let j=0;j<20;j++)pinhead(a,at(.981*Math.sin(j*Math.PI/10),.981*Math.cos(j*Math.PI/10),.358),b,.017)
      }
    }
    g.band(iron,center,-.384,.016,.263,0,.039,n,b)
    if(fine&&!dust){
      g.band(scuff,center,-.021,.029,.193,.124,.006,n,b)
      g.band(carbon,center,.014,.026,.109,0,.006,n,b)
      for(let j=0;j<10;j++){
        const t=j*Math.PI/5
        pinhead(a,at(.151*Math.cos(t),.151*Math.sin(t),.029),b,.014)
      }
    }
  }
  if(!fine)return
  const driveFace=at(0,0,-.263)
  const door:V=[driveFace[0],driveFace[1],-.874]
  stamp(a,m.frame,door,aft,clip(.443,.341,.053),.177,.012)
  vents(a,add(door,[0,.031,-.019]),aft,.299,.139,5,zinc)
  for(const s of signs)bolt(a,add(door,[.147*s,-.105,0]),aft,.022)
  line(a,gasket,[[.103,.698,-.479],[.138,.821,-.718],[.154,1.496,-.858],[.133,1.844,-.684]],.033,.11)
  g.box(iron,[.084,.921,-.599],[.311,.397,.308],.011)
  const q:V=[.084,.913,-.772]
  stamp(a,m.inlay,q,aft,clip(.253,.341,.036),.043,.014)
  tag(a,spot(q,aft,0,.064,.004),aft,.207,'isolation')
  bleed(a,spot(q,aft,-.063,-.014),aft,.061,.101,m.inlay)
  for(let i=0;i<8;i++) {
    const t=i*Math.PI/4
    bolt(a,[.39*Math.cos(t),.393,-.427+.39*Math.sin(t)],table,.021)
  }
}


export const radioRoof=[
  roof('band-repeater',[2.19,1.89,2.89],'Aim +Z down a clear microwave sight line. Leave the rear drive accessible.',[.437,.638,1.314,.417],radio,[socket('slew-foot',[0,0,-.427],down)]),
  roof('wind-station',[1.94,1.46,2.65],'Stand clear of the parapet and the discharge cone of any condenser.',[.622,.813,.713,1.182],station,[socket('base',[0,0,0],down)]),
  roof('strike-interceptor',[1.5,1.22,3.69],'Put on the exposed ridge with a clear vertical path. Route the grounding strap through the front-right curb.',[.762,.724,.874,1.114],interceptor,supports(.481,.398)),
]
