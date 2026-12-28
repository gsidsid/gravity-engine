import { type Yard, ink, zinc } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { cast, lamp, legend, slab } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { arrow, lineOne } from '../transfers/approachMarks'
import { hands, steel } from './section'
import { bronze, grate, jade, pearl } from './portalFixtures'

const larch=metal.enamel(0x976a47)
const oxblood=metal.enamel(0x7b3a25)
const lining=metal.elastic(0x324956)

// Bench and baggage module. The inner edges stop at |Z|=1.43 and the
// outer edges sit behind the platform clearway. Every bank is centred
// on solid car wall between two pairs of open coach doors.
function furniture(d:Yard,x:number){
  const {box,mid,fine}=d
  if(d.dry){
    box(grate,x-.69,1.516,2.177,3.686,.35,1.133)
    box(oxblood,x-.671,2.025,1.724,3.489,1.439,.366)
    box(d.alum,x-.651,1.757,2.26,3.613,.178,1.117)
    for(const j of hands){
      box(cast,x-.665+j*1.832,1.888,2.08,.216,1.138,1.243)
      if(mid)box(bronze,x-.665+j*1.834,2.464,2.211,.171,.08,.893)
    }
    if(fine)for(let j=-2;j<=2;j++){
      box(ink,x-.649+j*.626,1.839,2.274,.577,.089,.756)
      box(d.lip,x-.648+j*.626,2.217,1.898,.548,.478,.121)
    }
  }else if(d.ice){
    // Insulated common skin. The turned-up end shields shelter the row
    // from the forced air at the vestibules.
    slab(d,[x-.726,2.172,4.129,1.671,[.153,.153,.497,.497]],1.478,1.96,d.hull,.088)
    box(d.service,x-.718,1.544,2.147,3.74,.418,1.134)
    for(const j of hands){
      box(d.alum,x-.726+j*1.916,1.947,2.15,.275,1.238,1.297,.084)
      if(mid)box(d.feature,x-.726+j*1.915,2.576,2.251,.151,.094,.935)
    }
    for(let i=-1;i<=1;i++){
      const u=x-.726+i*1.165
      box(lining,u,1.782,2.325,1.086,.19,.91)
      if(mid)box(d.glass,u,2.255,1.963,1.025,.799,.262,.094)
      if(fine)box(d.lip,u,2.679,1.978,.876,.135,.244,.052)
    }
  }else{
    box(d.feature,x-.73,1.692,2.007,3.832,.182,.399)
    for(const s of hands){
      const a=x-.73+s*1.341
      box(steel,a,1.58,2.072,.219,.516,.768)
      box(zinc,a,1.727,2.206,.179,.151,1.147)
      box(steel,a,2.052,1.746,.177,.946,.174)
    }
    if(!mid)box(larch,x-.731,1.796,2.216,3.578,.113,1.06)
    else for(let j=0;j<4;j++){
      box(larch,x-.734,1.813,1.886+j*.244,3.622,.081,.199)
      box(j===3?bronze:larch,x-.738,2.014+j*.166,1.859,3.62,.132,.091)
    }
    if(fine)for(const i of [-1,1]){
      const a=x-.73+i*.598
      box(d.lip,a,1.981,1.988,.097,.439,.127)
      box(d.alum,a,2.204,2.218,.108,.087,.682)
    }
  }
  // Lockers and local stop badge sit beside, not behind, the seating.
  const a=x+2.067
  box(d.service,a,1.928,2.069,1.295,1.197,1.156,.182)
  box(d.alum,a,2.547,2.077,1.319,.134,1.204,.124)
  if(!mid)return
  box(ink,a,1.954,2.627,1.017,.916,.137)
  box(d.sheen,a,1.889,2.713,.888,.567,.131)
  box(lamp,a,2.291,2.695,.484,.073,.112)
  box(cast,a,2.373,1.596,1.077,1.701,.219)
  lineOne(d,a,2.877,1.7055,.552,d.light)
  if(fine)for(const s of hands)box(zinc,a+s*.37,2.117,2.775,.082,.141,.052)
}

function lintel(d:Yard){
  const {box,mid,fine}=d
  slab(d,[0,5.752,5.15,1.449,[.154,.154,.497,.497]],-.539,.366,d.service,.139)
  box(ink,0,5.726,.389,4.835,1.054,.136)
  if(!mid)return
  lineOne(d,-1.834,5.707,.457,.733,d.light)
  legend(d,d.ice?'FROST':d.dry?'COPPER':'RANGE',.502,5.712,.473,3.103,.609,pearl)
  for(const s of hands){
    box(d.feature,s*2.326,3.249,.056,.494,3.686,.644)
    box(jade,s*2.269,3.263,.392,.102,3.288,.101)
    if(fine)for(let i=0;i<4;i++)box(steel,s*2.313,1.727+i*.917,.404,.379,.088,.111)
  }
}

export function waiting(d:Yard){
  for(const x of [31,53,75,97]){
    furniture(d,x)
    furniture(inland(d,x,0),0)
    if(!d.mid)continue
    // Slim line of contact lights alongside the walking route to the
    // actual door. No projecting railing across a boarding position.
    for(const s of hands)for(const j of hands){
      const a=x+j*5.324
      d.box(d.feature,a,1.353,s*3.639,2.236,.024,.622)
      d.box(jade,a,1.364,s*3.642,1.636,.019,.093)
    }
  }
  for(const j of hands){
    lintel(returnWall(d,64+j*22,0,j<0?1:-1))
    if(!d.mid)continue
    d.box(ink,64,1.346,j*1.235,40.47,.029,.147)
    d.box(d.light,64,1.363,j*1.235,40.09,.024,.072)
    for(let i=0;i<6;i++)d.box(steel,64+j*(4.94+i*2.691),1.349,0,.198,.024,1.214)
  }
}

export function indexSign(d:Yard,centre:boolean,towardsExit:boolean){
  const h=5.74
  d.box(ink,0,h,.08,5.168,1.126,.216)
  if(!d.mid)return
  if(centre){
    for(const s of hands)arrow(d,s*2.031,h,.188,.561,s>0?1:3,jade)
    legend(d,'EXIT',0,h,.207,2.577,.693,pearl)
  }else{
    arrow(d,-1.871,h,.188,.664,2,jade)
    legend(d,towardsExit?'LIFTS':'WAY OUT',.531,h,.207,3.459,.633,pearl)
  }
}
