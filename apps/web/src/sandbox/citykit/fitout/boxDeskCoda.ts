import { metal } from '../../port/metalwork'
import { roll, tilt, X, Y, Z } from '../../vessel/geometry'
import { type Stand, iron, edge, charcoal, sizes } from './merchStand'
import { bronze, cell, flex, gun, leather, ledger, opal, saddle, wax } from './boxDesk'

const garnet=metal.enamel(0x63262b)
const vellum=metal.grit(0xe0c694)
const night=metal.grit(0x24373c),lagoon=metal.grit(0x496462)
const leaf=metal.satin(0xb68d59)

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
  for(let a=0;a<3;a++){
    const y=.849+.074*a
    for(let i=0;i<6;i++){
      const p=(k:number)=>at(x-.577+.191*k,y+.046*Math.sin(k*1.171+a*.716)+.051*k,-1.153+a*.009+i*.00047)
      t.beam(a===0?lagoon:a===1?leaf:vellum,p(i),p(i+1),a===0?.124:.027,.036+.017*a)
    }
  }
  // Thin library ledge over a narrow leather-lined collection drawer.
  box(saddle,x,.271,-.984,1.855,.324,.847)
  box(leather,x,.288,-.537,1.772,.224,.068)
  box(gun,x,.284,-.496,.445,.077,.036)
  pipe(leaf,[x-.175,.286,-.458],[x+.175,.286,-.458],.021,7)
  for(const s of sizes)box(bronze,x+s*.147,.287,-.471,.043,.042,.091)
  box(bronze,x,.46,-.923,1.898,.087,.981)
  for(const s of sizes){
    const u=x+s*.511
    box(saddle,u,.556,-.841,.403,.132,.528)
    box(ledger,u,.617,-.832,.382,.143,.48)
    t.box(s<0?garnet:lagoon,at(u,.692,-.832),[.397,.023,.49],0,roll(.041*s))
    box(leaf,u,.648,-.584,.042,.144,.057)
  }
  // Knurled crank on the closed wicket has a drive rod and detent.
  const a=-2.125
  box(saddle,a,.832,-.732,.179,.586,.156)
  pipe(bronze,[a,.831,-.706],[a,.831,-.619],.089,9)
  t.box(gun,at(a-.099,.868,-.628),[.348,.047,.05],0,tilt(-.36))
  pipe(wax,[a-.22,.91,-.659],[a-.22,.91,-.554],.036,7)
  flex(q,.011,.041,[a,1.074,-.693],[a,1.583,-.688],
    [a-.138,1.796,-.754],[a-.153,1.94,-.86])
  for(const s of sizes)box(edge,a,.798+s*.212,-.648,.097,.058,.031)
}
