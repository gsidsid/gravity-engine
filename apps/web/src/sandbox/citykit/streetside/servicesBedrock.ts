import { formedTube, metal } from '../../port/metalwork'
import { type V, X,Y,Z } from '../../vessel/geometry'
import { type Shop, bronze, chrome, frame, gasket, hands, iron, safety, zinc } from './servicesKit.ts'
import { stamp, bezel } from './servicesStamp.ts'

const sand=metal.grit(0xbf9257),ironRed=metal.enamel(0x994d31),tar=metal.enamel(0x40352d)
const nick=metal.turned(0xb8a381),olive=metal.enamel(0x466559),black=metal.carbon(0x302826)

// A small forced-feed lubricator sits above the bearing. The copper
// return clears the rotating pack. A removable shoe clamps the pipe
// to the tie bar below it, beside the main shielded line.
export function oilFeed(a:Shop){
  const {t,box}=a
  t.turn(tar,[.74,1.55,.235],[[-.092,0],[-.092,.082],[.045,.082],
    [.071,.107],[.19,.107],[.203,.094],[.203,0]],14,[Y,Z,X])
  t.pipe(bronze,[.74,1.642,.235],[.74,1.721,.235],.117,14)
  t.pipe(nick,[.74,1.731,.235],[.74,1.782,.235],.063,6)
  formedTube(t,bronze,[[.74,1.679,.305],[.74,1.679,.626],
    [.137,1.679,.626],[.137,1.105,.626],[.137,1.105,.473]],.022,.091,8)
  for(const x of [.382,.546])
    t.pipe(tar,[x-.025,1.679,.626],[x+.025,1.679,.626],.034,8)
  box(frame,.137,1.105,.609,.131,.092,.105)
  a.bolt(.137,1.106,.6615,.023)
  const door=stamp(a,-1.064,1.103,.571)
  door.wear(.014,.594,.847,.061,432,12)
  door.wear(-.169,-.17,.191,.091,642,5)
  door.wear(.212,-.227,.213,.06,417,4)
  door.wear(-.083,-.541,.691,.061,529,8)
  // Raised webs and flange studs face the roadway at the free end.
  for(let i=0;i<8;i++){
    const q=Math.PI*(i+.5)/4,s=Math.sin(q),c=Math.cos(q)
    const radial:V=[0,c,s],cross:V=[0,-s,c]
    t.loft(i%2?tar:ironRed,[[.193,.053,.021,.01],[.34,.039,.023,.01],[.454,.03,.021,.006]],
      [1.519,1.069,-.09],[radial,cross,X])
    t.pipe(nick,[1.535,1.069+.351*c,-.09+.351*s],[1.548,1.069+.351*c,-.09+.351*s],.047,7)
  }
  const shield=stamp(a,.29,1.974,.7835)
  shield.wear(.012,.041,2.731,.091,528,28)
  shield.lip(.074,.014,2.532,.014,.009,nick)
  stamp(a,.466,1.105,.592).wear(.016,.027,.811,.053,722,9)
  stamp(a,-.039,.068,.7425).wear(.016,.031,3.014,.072,827,24)
  // Protective hoop around the switch. The centre remains open to a
  // gloved hand and the operating position of the lever stays visible.
  t.turn(nick,[-1.227,1.145,.571],[[-.012,.162],[.047,.162],[.055,.151],[-.013,.141]],
    13,[Z,X,Y],.231,Math.PI-.231)
}

function arrow(a:Shop,x:number,y:number,s:number){
  const panel=stamp(a,x,y,.789)
  const at=(i:number,j:number,k:number)=>panel.at(i,s*j,k)
  a.t.face([at(-.047,0,0),at(0,-.049,.011),at(.047,0,0)],sand,Z)
  panel.tab(0,s*.018,.039,.039,.012,sand)
}

export function receiverFinish(a:Shop){
  const {t,box}=a
  // Individual bypasses run outside the pneumatic chambers. Copper
  // unions meet a fluted foot on the inspection side of each drawer.
  for(const s of hands){
    const x=.974*s,q=1.624*s
    const ink=s<0?ironRed:olive
    formedTube(t,bronze,[[1.343*s,1.564,.191],[q,1.564,.191],[q,.815,.191],[1.352*s,.815,.191]],.038,.082,8)
    for(const y of [1.08,1.349]){
      t.pipe(gasket,[q,y-.047,.191],[q,y+.047,.191],.061,9)
      t.pipe(nick,[q,y-.019,.191],[q,y+.019,.191],.067,9)
    }
    box(iron,1.538*s,.815,.191,.143,.157,.125)
    box(ink,1.527*s,.815,.245,.133,.109,.047)
    a.bolt(1.546*s,.818,.2685,.021)
    const shoe=stamp(a,x,.795,.789)
    shoe.wear(0,.121,.692,.081,517+s,8)
    shoe.wear(.011,-.102,.568,.032,741+s,6)
    arrow(a,x-s*.274,.747,s)
    const throat=stamp(a,x,1.381,.5355)
    throat.lip(0,.069,.55,.021,.053,nick)
    for(const k of hands){
      throat.lip(k*.319,-.057,.023,.397,.049,ink,black,true)
      const u=x+k*.194
      t.pipe(gasket,[u-.059,1.212,.542],[u+.059,1.212,.542],.032,9)
      t.pipe(zinc,[u-.014,1.212,.542],[u+.014,1.212,.542],.036,9)
    }
    const track=stamp(a,x,.804,.757)
    track.wear(-.021,-.185,.848,.042,s+571,8)
  }
  bezel(a,0,1.318,.6195,.45,.266,.047,nick)
  const screen=stamp(a,0,1.318,.6435)
  for(let j=0;j<5;j++)screen.tab(-.113+.046*j,-.085,.032,j%2?.013:.019,.007,chrome)
  const cap=stamp(a,0,1.881,.7355)
  for(const s of hands){
    cap.lip(s*.964,.019,1.198,.044,.039,tar)
    cap.wear(s*.96,-.016,1.085,.042,674+s,12)
  }
  stamp(a,0,.064,.702).wear(-.017,.028,2.921,.049,817,22)
}

export function pumpFinish(a:Shop){
  const {t,box}=a
  // Equalising line between both rams, with two wear-resistant
  // saddles and separate glands on the pressure castings.
  formedTube(t,nick,[[-1.004,2.31,.103],[-1.004,2.31,.348],[.232,2.31,.348],[.232,2.31,.103]],
    .029,.086,8)
  for(const s of hands){
    const x=-.386+s*.618
    t.pipe(iron,[x,2.31,.161],[x,2.31,.238],.063,8)
    t.pipe(bronze,[x,2.31,.209],[x,2.31,.262],.057,6)
    const q=-.386+s*.384
    box(tar,q,2.399,.329,.082,.189,.093)
    box(iron,q,2.31,.346,.116,.089,.099)
    a.bolt(q,2.31,.3955,.021)
  }
  const keeper=stamp(a,-.385,2.546,.4375)
  keeper.wear(.006,.061,1.997,.147,608,21)
  const cover=stamp(a,-.393,1.725,.7165)
  cover.lip(.008,.111,1.841,.024,.043,black)
  cover.wear(.023,-.087,1.842,.044,871,17)
  const jaw=stamp(a,0,0,.7815)
  for(let i=0;i<7;i++){
    const x=-1.139+.246*i
    jaw.wear(x,1.213,.144,.034,865+i,3)
    jaw.lip(x,1.188,.107,.013,.018,nick)
    const ridge=stamp(a,x,.788,.675)
    ridge.lip(-.013,.018,.022,.318,.017,zinc,iron,true)
    ridge.wear(.007,.171,.078,.261,381+i,2)
  }
  // The upper half of the stop guard deflects incidental knocks.
  // The red button and the status windows remain visible below.
  t.turn(safety,[1.234,1.279,.7025],[[-.023,.103],[.058,.103],[.061,.089],[-.023,.081]],
    11,[Z,X,Y],.138,Math.PI-.138)
  bezel(a,1.235,1.109,.674,.461,.137,.049,black)
  const drive=stamp(a,1.244,1.027,.674)
  drive.wear(-.036,.389,.537,.058,726,9)
  stamp(a,-.028,.079,.8215).wear(-.381,.037,2.07,.091,931,20)
}
