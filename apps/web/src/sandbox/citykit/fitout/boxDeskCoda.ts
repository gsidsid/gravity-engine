import { metal } from '../../port/metalwork'
import { type Coating, roll, tilt, X, Y, Z } from '../../vessel/geometry'
import { type Stand, iron, edge, charcoal, sizes } from './merchStand'
import { bronze, cell, flex, gun, leather, ledger, opal, saddle, wax } from './boxDesk'

const garnet=metal.enamel(0x63262b)
const vellum=metal.grit(0xe0c694)
const night=metal.grit(0x24373c),lagoon=metal.grit(0x496462)
const leaf=metal.satin(0xb68d59)

// A two-pass tide print. Each colour is registered on one continuous
// curve. A return to the backing at the foot of each piece keeps the
// illustration in contact with the stock, even at the lower crop.
function crossing(q:Stand,x:number){
  const {at,t,box}=q
  function strip(m:Coating,z:number,y:number,width:number,phase:number){
    const p=(i:number,h:number,d=z)=>{
      const u=i/18
      return at(x-.56+1.12*u,y+.253*u+.047*Math.sin(u*6.8+phase)+
        .011*Math.sin(u*13+phase*.61)+h,d)
    }
    for(let i=0;i<18;i++){
      const a=p(i,0),b=p(i+1,0)
      t.face([a,b,p(i+1,width),p(i,width)],m,Z)
      t.face([a,b,p(i+1,0,-1.183),p(i,0,-1.183)],night,[0,-1,0])
    }
  }
  strip(lagoon,-1.154,.801,.156,.31)
  strip(garnet,-1.147,.897,.048,.21)
  strip(leaf,-1.139,.964,.018,.31)
  strip(vellum,-1.133,.699,.011,-.69)
  // The buttress and lantern of the harbour light cut across the disc.
  box(saddle,x-.122,1.169,-1.157,.186,.346,.046)
  box(leaf,x-.158,1.306,-1.149,.012,.233,.043)
  box(lagoon,x-.191,1.167,-1.151,.094,.289,.027)
  box(saddle,x-.119,1.368,-1.152,.25,.073,.044)
  box(leaf,x-.108,1.368,-1.126,.176,.022,.017)
  box(saddle,x-.128,1.463,-1.159,.013,.18,.042)
  for(let i=0;i<5;i++)
    box(i<2?lagoon:leaf,x+.173+i*.037,.89-i*.026,-1.152,.201-i*.017,.008,.045)
}

// Bound programmes share the tide print on the right of the little
// stage. A suspended, grazed plate keeps the viewing area clear of piles.
export function coda(q:Stand,h:number){
  const {box,t,at,pipe}=q
  const x=3.432
  box(saddle,x,1.065,-1.446,2.046,1.923,.23)
  for(const s of sizes){
    const u=x+s*.989
    box(garnet,u,1.049,-1.169,.164,1.902,.694)
    box(leaf,u,1.007,-.829,.046,1.745,.053)
    box(iron,u,h+.101,-1.098,.242,.231,.748)
  }
  // Stepped reveal, rubbed brass picture rail and stepped picture mount.
  box(bronze,x,2.031,-1.039,2.239,.157,.836)
  box(saddle,x,1.949,-.892,2.165,.097,.708)
  box(leaf,x,1.933,-.547,2.038,.053,.054)
  box(bronze,x,1.873,-.778,1.164,.152,.219)
  box(charcoal,x,1.833,-.688,1.09,.074,.08)
  cell(q,opal,x,1.831,-.648,.745,.014)
  box(leather,x,1.172,-1.304,1.56,1.568,.103)
  box(leaf,x,1.201,-1.238,1.343,1.433,.063)
  box(vellum,x,1.191,-1.197,1.272,1.385,.036)
  box(night,x,1.214,-1.176,1.171,1.223,.014)
  // Two-colour letterpress picture. Ink sits on paper; no screen behind
  // the image. The disc is cropped by the waves and the lower border.
  q.face(leaf,x+.183,1.426,-1.173,[[0,0],[0,.272],[.012,.272],[.012,0]],24)
  t.band(garnet,at(x+.184,1.427,-1.171),.007,.013,.216,.191,0,24,[Z,X,Y])
  crossing(q,x)
  // Thin library ledge over a narrow leather-lined collection drawer.
  box(saddle,x,.271,-.984,1.855,.324,.847)
  box(leather,x,.288,-.537,1.772,.224,.068)
  box(gun,x,.284,-.496,.445,.077,.036)
  pipe(leaf,[x-.175,.286,-.458],[x+.175,.286,-.458],.021,7)
  for(const s of sizes)box(bronze,x+s*.147,.287,-.471,.043,.042,.091)
  box(bronze,x,.46,-.923,1.898,.087,.981)
  box(saddle,x-.454,.538,-.897,.456,.077,.483)
  box(ledger,x-.433,.601,-.867,.326,.086,.393)
  t.box(garnet,at(x-.431,.649,-.856),[.351,.016,.402],0,roll(.031))
  box(leaf,x-.27,.596,-.649,.033,.136,.077)
  box(saddle,x+.437,.539,-.873,.377,.092,.404)
  t.box(ledger,at(x+.44,.736,-.894),[.277,.373,.069],0,roll(-.284))
  t.box(lagoon,at(x+.433,.732,-.852),[.262,.353,.046],0,roll(-.284))
  t.box(garnet,at(x+.433,.654,-.805),[.239,.053,.047],0,roll(-.284))
  box(leaf,x+.447,.593,-.725,.30,.084,.153)
  for(const s of sizes){
    box(bronze,x+s*.819,.276,-.506,.072,.168,.039)
    pipe(iron,[x+s*.82,.288,-.522],[x+s*.82,.288,-.462],.022,6)
  }
  pipe(leaf,[x+.584,.289,-.519],[x+.584,.289,-.448],.051,10)
  box(charcoal,x+.584,.281,-.446,.013,.044,.012)
  // Knurled crank on the closed wicket has a drive rod and detent.
  const a=-2.125
  box(saddle,a,.832,-.732,.179,.586,.156)
  pipe(bronze,[a,.831,-.706],[a,.831,-.619],.089,9)
  t.box(gun,at(a-.099,.868,-.628),[.348,.047,.05],0,tilt(-.36))
  pipe(wax,[a-.22,.91,-.659],[a-.22,.91,-.554],.036,7)
  flex(q,.011,.041,[a,1.074,-.693],[a,1.583,-.688],
    [a-.138,1.796,-.754],[a-.153,1.94,-.86])
  for(const s of sizes)box(edge,a,.798+s*.212,-.648,.097,.058,.031)
  // The shutter is counterweighted. A detachable oil cap is set into
  // the pelmet in line with its drive shaft.
  box(saddle,-3.263,1.969,-.696,2.364,.143,.066)
  box(bronze,-3.272,1.933,-.662,2.293,.026,.036)
  for(const s of sizes){
    const u=-3.263+s*1.031
    box(gun,u,1.992,-.647,.173,.127,.059)
    pipe(leaf,[u,1.984,-.66],[u,1.984,-.586],.046,9)
    box(iron,u,1.983,-.589,.056,.013,.015)
    box(gun,-3.266+s*.958,.586,-.769,.047,.559,.172)
  }
  box(iron,-3.265,.45,-.754,.656,.071,.222)
  box(bronze,-3.265,.443,-.648,.438,.032,.081)
}
