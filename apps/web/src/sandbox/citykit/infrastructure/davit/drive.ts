import { type V, Y, Z, add, mul, sub, unit } from '../../../vessel/geometry.ts'
import { type Stock, front, gasket, line, signs, steel, oil, upright } from '../stock.ts'
import {
  aft, bearing, bezel, bolt, braid, bronzePatina, carbide, chevrons, clip, cubic, ferrule,
  flange, grease, grime, iron, number, pinhead, scuff, side,
  slip, spot, stamp, table, tag, tone, vents, zinc,
} from '../precision.ts'

export const drum: V=[0,2.263,-1.991], crown: V=[0,3.673,2.529]
export const axle: V=[0,1.931,-1.201]
export const reach=Math.hypot(...sub(crown,axle)), dir=unit(sub(crown,axle))
export const normal:V=[0,dir[2],-dir[1]]
export const at=(x:number,l:number,h=0):V=>add([x,axle[1],axle[2]],add(mul(dir,l),mul(normal,h)))

function ballast(a:Stock) {
  const {g,m}=a
  // Eight cast weight leaves are captured between tapered vertical pins.
  for(const s of signs){
    const x=.449*s,z=-2.437
    g.box(iron,[x,1.033,z],[.841,.128,.617],.036)
    for(let i=0;i<4;i++){
      const y=1.179+i*.161
      const stock=tone(m.tread,i===3?zinc:grime,.124+.102*i)
      stamp(a,stock,[x,y+.074,z],table,clip(.883,.624,.096),.153,.012,scuff,stock)
      const face:V=[x,y,-2.751]
      stamp(a,i===3?m.accent:m.frame,face,aft,clip(.472,.092,.024),.021,.006)
      for (const b of signs)pinhead(a,spot(face,aft,b*.191,0,.001),aft,.012)
      if(i===3)number(a,'B3',face,aft,.059)
      else stamp(a,grease,spot(face,aft,0,0,.003),aft,clip(.225,.031,.012),.011,.004)
    }
    for(const b of signs) {
      const x1=x+b*.311
      g.pipe(steel,[x1,1.012,z],[x1,1.911,z],.051,14)
      g.band(iron,[x1,1.754,z],-.033,.053,.091,.036,.008,12,upright)
      bolt(a,[x1,1.906,z],table,.081,scuff)
    }
    const sidePlate:V=[.89*s,1.411,z]
    stamp(a,m.panel,sidePlate,side(s),clip(.167,.783,.037),.044,.009)
    for(const b of signs)bolt(a,add(sidePlate,[0,.329*b,0]),side(s),.028)
    g.beam(m.frame,[x,1.187,-2.239],[x,1.381,-1.66],.226,.256,.033)
    g.beam(m.trim,[x,1.662,-2.299],[x,1.46,-1.652],.082,.108,.021)
  }
}

function house(a:Stock) {
  const {g,m}=a
  g.loft(m.frame,[[-2.273,.136,.748,.077,1.423],[-1.947,.23,.686,.086,1.491],
    [-.802,.259,.674,.083,1.501],[-.346,.209,.539,.067,1.475],
    [-.192,.121,.496,.057,1.471]],[0,0,0],[Z,Y,[-1,0,0]])
  for(const s of signs) {
    const b=side(s),x=.701*s,p: V=[x,1.489,-1.306]
    stamp(a,oil,p,b,clip(1.317,.468,[.071,.086,.143,.112]),.079,.012)
    stamp(a,m.panel,spot(p,b,0,0,.017),b,clip(1.26,.413,[.069,.077,.131,.082]),.036,.011)
    const board=spot(p,b,-.179,.012,.032)
    vents(a,board,b,.649,.218,6,m.inlay)
    for(const u of signs) {
      const r=spot(p,b,.461,.121*u,.019)
      pinhead(a,r,b,.016)
      pinhead(a,spot(p,b,-.544,.101*u,.018),b,.014)
    }
    number(a,s<0?'L2':'R2',spot(p,b,.289,.036,.017),b,.123)
    tag(a,spot(p,b,.283,-.084,.018),b,.177,'lift')
    // Load pins and lift ram seats are bedded in separate forged ears.
    const trunnion:V=[.398*s,axle[1],axle[2]]
    stamp(a,m.inlay,trunnion,b,[
      [-s*.521,-.419],[s*.496,-.443],[s*.144,.118],
      [-s*.084,.151],[-s*.246,.043],
    ],.091,.017,scuff)
    g.beam(m.panel,[.468*s,1.561,-1.724],[.366*s,1.916,-1.174],.091,.104,.011)
    g.beam(zinc,[.402*s,1.597,-.661],[.352*s,1.936,-1.181],.112,.078,.009)
    for (const h of signs)g.box(m.trim,[s*.418+h*.104,1.596,-.576],[.073,.261,.281],.029)
  }
  const p:V=[0,1.464,-.176]
  stamp(a,m.inlay,p,front,clip(1.014,.268,.066),.111,.009)
  bezel(a,spot(p,front,0,.008,.019),front,.398,.184,.037,.042,.019,m.trim,m.glass)
  for(let j=0;j<9;j++)g.box(j<6?m.signal:m.tread,[-.124+j*.031,1.492,-.159],[.018,j%2?.044:.062,.018])
  for(const s of signs) {
    tag(a,spot(p,front,s*.318,.019,.001),front,.184,'warning')
    for(const b of signs)pinhead(a,spot(p,front,s*.441,.073*b,.001),front,.016)
  }
}

function reel(a:Stock) {
  const {g,m,dust,frost}=a
  g.band(iron,drum,-.334,.333,.242,0,.013,26)
  // Continuous first layer. The running part winds onto the second layer at
  // mid-drum. The two exposed lengths are tangent to both sheaves.
  const turns=17, winding=Array.from({length:turns*19+1},(_,i):V=>{
    const z=i/19*2*Math.PI
    return [i*.031/19-.268,drum[1]+Math.cos(z)*.252,drum[2]+Math.sin(z)*.252]
  })
  braid(a,winding,.014,carbide,6)
  g.band(gasket,drum,-.023,.024,.272,.234,.007,24)
  for(const s of signs) {
    const b=side(s),p=add(drum,[s*.299,0,0])
    g.turn(m.trim,p,[[-.021,.146],[-.021,.317],[.003,.339],[.034,.339],[.048,.314],
      [.048,.273],[.022,.248],[.022,.138]],24,b)
    g.pipe(slip,p,add(p,[s*.318,0,0]),.074,16)
    const web:V=[s*.445,drum[1],drum[2]]
    stamp(a,m.frame,web,b,[[-.178,-.616],[.191,-.58],[.142,.071],[.07,.135],[-.058,.135],[-.151,.049]],.107,.017)
    bearing(a,web,b,.143,m.trim,16)
    // Braked hub on the left. The ribbed motor is on the right.
    const q=add(drum,[s*.478,0,0])
    if (s<0){
      g.turn(m.panel,q,[[-.04,0],[-.04,.249],[.004,.276],[.073,.276],
        [.107,.226],[.148,.199],[.148,0]],24,b)
      flange(a,spot(q,b,0,0,.136),b,.217,zinc)
      bearing(a,spot(q,b,0,0,.148),b,.119,oil)
      chevrons(a,spot(q,b,0,-.144,.154),b,.139,.037,4,m.accent)
      g.box(m.frame,spot(q,b,-.237,.021,.014),[.182,.247,.122],.016)
      line(a,bronzePatina,[spot(q,b,-.252,.01,0),[-.488,2.291,-1.614],[-.488,1.659,-1.614]],.024,.078)
    } else {
      g.turn(m.inlay,q,[[-.026,.12],[-.026,.224],[.024,.267],[.107,.267],
        [.139,.18],[.318,.163],[.358,.129],[.358,0]],24,b)
      flange(a,spot(q,b,0,0,.11),b,.246,scuff,10)
      for(let j=0;j<14;j++){
        const phi=2*Math.PI*j/14
        const r:V=[0,Math.cos(phi),Math.sin(phi)]
        const p1=spot(q,b,0,0,.129),p2=spot(q,b,0,0,.318)
        g.beam(zinc,add(p1,mul(r,.18)),add(p2,mul(r,.167)),.019,.024)
      }
      bearing(a,spot(q,b,0,0,.349),b,.129,m.trim)
      stamp(a,m.frame,spot(q,b,.066,.214,.284),b,clip(.206,.162,.027),.117,.011)
      tag(a,spot(q,b,.066,.214,.285),b,.156,'isolation')
      const end:V=[.64,1.613,-1.459]
      braid(a,cubic(spot(q,b,-.041,.241,.194),[.704,2.498,-1.434],[.631,1.929,-1.419],end),.023,gasket)
      ferrule(a,end,Y,.029)
    }
    // Rollers can be accessed without removing the load from the drum.
    g.beam(m.trim,[s*.343,1.653,-1.737],[s*.363,2.558,-1.536],.049,.054)
    g.beam(m.panel,[s*.344,1.762,-2.371],[s*.363,2.527,-2.273],.072,.059,.008)
    const anchor:V=[s*.343,2.564,-1.545]
    g.pipe(steel,anchor,[s*.346,2.56,-2.276],.026,8)
    if(frost) {
      const x1=s*.217
      g.loft(m.panel,[[-2.427,.059,.192,.046,2.547],[-2.187,.081,.201,.049,2.676],
        [-1.616,.062,.199,.039,2.738]],[x1,0,0],[Z,Y,[-1,0,0]])
      g.beam(m.accent,[s*.376,2.529,-2.353],[s*.376,2.723,-1.615],.052,.054)
      g.box(m.trim,[s*.364,2.652,-1.62],[.084,.247,.103],.014)
    }
  }
  if(dust) {
    for(const s of signs)g.beam(m.trim,[s*.342,2.534,-2.367],[s*.342,2.75,-1.546],.106,.064)
    for(let j=0;j<6;j++)g.box(m.inlay,[0,2.599+.037*j,-2.361+.137*j],[.957,.056,.124],.009)
  } else if(!frost){
    // Alpine top cover has an open slit for the live line and two gutters.
    for(const s of signs)g.beam(m.inlay,[s*.279,2.513,-2.372],[s*.279,2.667,-1.55],.049,.26)
  }
}

export function turret(a:Stock) {
  house(a)
  ballast(a)
  reel(a)
}
