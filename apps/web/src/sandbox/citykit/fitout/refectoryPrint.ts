import { metal } from '../../port/metalwork'
import { pair, seal, soot } from '../tenants/workbench'
import { ash, brass, chalk, coal, elm, flax, navy, nickel, paper, rust,
  steel, tea, vertical, wine } from '../merchants/diningRoom'
import { type Room, gun, opal, pearl, slate, soffit, stool, taskbar, trestle } from './refectoryKit'

const safelight=metal.optic(0xe2683f),velvet=metal.cord(0x463136),cover=metal.grit(0x63392b)

// A condenser enlarger takes over the old roll-editing desk. Its lens,
// film drawer and masking easel share a centreline. The drying line
// sits in front of the splash screen on the wet side of the room.
export function darkroom(r:Room){
  const {box,t,at,d,w}=r
  const x=w*.247,z=d-1.194
  trestle(r,x,z,2.807,.844,slate,1.074,true)
  const u=x+.032
  box(coal,u,.899,z,1.719,.129,.937)
  box(chalk,u,.991,z+.039,1.187,.079,.691)
  box(slate,u,1.037,z+.064,.977,.022,.534)
  for(const s of pair){
    box(steel,u+.533*s,1.05,z+.046,.039,.043,.684)
    box(gun,u+.576*s,1.544,z-.364,.092,1.443,.124)
  }
  box(nickel,u,2.181,z-.359,1.442,.181,.151)
  box(coal,u,2.073,z-.161,.518,.252,.577)
  r.pan(tea,u,2.123,z+.038,.866,.396,.494,.092)
  t.pipe(steel,at(u,2.29,z+.039),at(u,2.454,z+.039),.219,12)
  box(rust,u,1.892,z+.081,.695,.084,.436)
  t.turn(gun,at(u,0,z+.043),[[1.508,.061],[1.493,.063],[1.493,.084],[1.678,.087],[1.683,.128],
    [1.794,.126],[1.853,.191],[1.896,.191]],11,vertical)
  t.pipe(safelight,at(u,1.479,z+.045),at(u,1.536,z+.045),.077,10)
  t.pipe(steel,at(u+.563,2.01,z-.353),at(u+.742,2.01,z-.353),.071,9)
  box(steel,u-.956,.946,z+.07,.386,.218,.517)
  box(rust,u-.967,1.049,z+.086,.174,.051,.147)
  r.light(u,1.463,z+.042,.52,1.11)
  stool(r,x-.794,z-.867)
  const a=-1.231
  box(slate,a,1.396,.169,5.287,2.746,.193)
  box(steel,a,.471,.558,5.182,.918,.904)
  box(seal,a,.943,.568,5.234,.104,.979)
  for(let i=0;i<3;i++){
    const q=a+(i-1)*1.633
    r.pan(i===2?chalk:i===1?tea:rust,q,1.087,.614,1.32,.21,.717,.04)
    box(soot,q,1.201,.649,1.202,.037,.548)
    if(i!==1)box(paper,q+.039,1.211,.637,.517,.024,.386)
  }
  const left=a-2.246,right=a+2.246
  for(const b of [left,right]){
    box(gun,b,2.201,.451,.103,.187,.556)
    t.pipe(nickel,at(b,2.203,.227),at(b,2.203,.757),.036,8)
  }
  t.pipe(steel,at(left-.052,2.198,.649),at(right+.052,2.198,.649),.013,6)
  for(const [j,q] of [-1.447,-.609,.129,1.16].entries()){
    const u=a+q,wide=j===1?.368:.644,k=j===1?.647:.432
    box(jadePaper,u,2.173-k*.5,.648,wide,k,.019)
    box(j%3?coal:tea,u,2.176-k*.5,.661,wide-.072,k-.067,.013)
    for(const s of pair)box(cedar,u+s*wide*.249,2.19,.66,.038,.111,.048)
  }
  box(rust,a,2.649,.414,4.876,.142,.546)
  box(safelight,a,2.568,.571,3.966,.063,.119)
  r.light(a,2.507,.782,1.98,1.213)
  // One linen-faced inspection wall and the safe viewing recess.
  const b=-w*.291
  trestle(r,b,d-1.299,2.519,.839,cover,.833)
  box(coal,b,.901,d-1.279,1.973,.143,.705)
  box(opal,b,.981,d-1.252,1.716,.028,.509)
  box(gun,b-.126,.994,d-1.287,.982,.024,.293)
  for(let i=-1;i<2;i++)box(paper,b-.119+i*.274,1.008,d-1.293,.227,.012,.227)
}
const cedar=metal.grit(0x87563d),jadePaper=metal.grit(0xc7c2b1)

// A hand sewing frame in front, a standing book press behind. The pairs
// of polished guide rods are load bearing. The cords and spine follow one
// gauge and disappear into the slotted bed below the sewn signatures.
export function binding(r:Room){
  const {box,t,at,d,w}=r
  const x=w*.268,z=d-1.124
  trestle(r,x,z,2.729,.859,elm,1.033,true)
  for(const s of pair){
    const a=x+.921*s
    box(ash,a,1.439,z-.062,.093,1.189,.153)
    t.pipe(brass,at(a,1.925,z-.057),at(a,2.197,z-.057),.077,9)
    box(wine,a,1.068,z+.066,.147,.331,.411)
  }
  box(flax,x,1.98,z-.066,2.103,.093,.167)
  box(cover,x,.912,z+.041,1.897,.129,.721)
  for(let i=-2;i<=2;i++)box(paper,x+.293*i,1.457,z-.051,.019,1.042,.02)
  box(chalk,x,1.153,z+.078,1.559,.381,.472)
  for(let i=-2;i<3;i++)box(ash,x+i*.294,1.155,z+.307,.047,.39,.053)
  box(navy,x,1.342,z+.082,1.593,.037,.492)
  taskbar(r,x,z+.121,1.907,2.442,false)
  const a=-.169
  box(slate,a,.347,.782,2.179,.674,1.146)
  box(ash,a,.718,.774,2.323,.156,1.211)
  for(const s of pair){
    const q=a+.851*s
    t.pipe(steel,at(q,.749,.896),at(q,2.371,.896),.067,9)
    box(gun,q,2.388,.903,.263,.383,.252)
  }
  box(gun,a,2.377,.889,2.243,.231,.676)
  t.pipe(brass,at(a,1.378,.873),at(a,2.801,.873),.123,12)
  t.pipe(cedar,at(a-.721,2.729,.876),at(a+.751,2.729,.876),.048,10)
  box(steel,a,1.386,.898,1.962,.206,.687)
  box(cover,a,1.232,.849,1.494,.142,.742)
  box(chalk,a,.987,.868,1.31,.41,.586)
  box(wine,a,.94,1.149,1.109,.027,.053)
  taskbar(r,a,1.57,2.871,2.771,false)
  const u=-w*.321
  box(cover,u,1.334,.387,2.716,2.64,.592)
  for(const y of [.671,1.459,2.219]){
    box(velvet,u,y,.686,2.539,.559,.063)
    box(cedar,u,y-.266,.706,2.591,.091,.496)
    for(let j=0;j<3;j++){
      const q=u+[-.824,-.046,.627][j]
      if(j===1&&y<1)continue
      if(j===0&&y>1||j===2&&y<2){
        const n=j===0&&y>2?2:3
        for(let k=0;k<n;k++){
          const u=q+.021*k
          box(k%2?tea:wine,u,y-.176+.118*k,.763+.006*k,.579-.04*k,.132,.221)
          box(pearl,u,y-.182+.118*k,.877+.006*k,.513-.04*k,.091,.026)
        }
      }else{
        box(j===2?navy:tea,q,y-.054,.761,.562-j*.069,.39,.166)
        box(j===1?pearl:paper,q-.002,y-.039,.838,.376-j*.049,.344,.037)
      }
    }
  }
  box(ash,u,2.743,.626,2.843,.184,.891)
  box(opal,u,2.637,.907,2.616,.041,.161)
  r.light(u,2.599,.937,1.315,1.277)
  stool(r,x-1.161,z-.879)
}

// A fine wall of shelves behind the guillotine. The side posts clear
// the dust extraction duct and the mechanical feed on the street side.
export function rollStore(r:Room,x:number){
  const {t,box,at}=r
  for(const s of pair){
    const u=x+s*.887
    box(ash,u,1.409,.296,.113,2.463,.437)
    t.pipe(nickel,at(u,2.456,.253),at(u,soffit,.253),.04,8)
  }
  for(let i=0;i<3;i++){
    const y=.628+i*.708
    box(ash,x,y,.378,1.837,.068,.577)
    if(i===2)continue
    for(const q of pair){
      const u=x+.428*q
      t.pipe(paper,at(u,y+.256,.29),at(u,y+.256,.729),.235,12)
      t.pipe(cover,at(u,y+.256,.706),at(u,y+.256,.774),.081,8)
    }
  }
  box(tea,x,2.481,.323,1.873,.391,.514)
  box(opal,x,2.27,.449,1.496,.056,.128)
  r.light(x,2.245,.557,1.015,1.123)
}
