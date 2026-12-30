import { metal } from '../../port/metalwork'
import { type V, Z } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import { type Yard, sides, iron, nickel, steel, seal } from './yard'

const flint=metal.carbon(0x2d3436),tin=metal.satin(0x8b938f)
const frost=metal.ceramic(0xc3c8c5),jade=metal.ceramic(0x345955)
const bronze=metal.satin(0x92724b),weather=metal.carbon(0x594e43)
const enclosure=metal.satin(0x536061),warm=metal.optic(0xf6dcc1)
const ember=metal.enamel(0x855239),ash=metal.grit(0x6d6961)
const porcelain=metal.ceramic(0x9eaaa6),legend=metal.optic(0xd0e0d9)

// A small wayfinding plate pinned into a replaceable slide, below the
// independent deck girder. The surrounding span belongs to the plant.
function direction(b:Yard,x:number,y:number){
  const {v,box,lid,t,theme,fine}=b
  box(steel,x,y,v-.307,2.353,.612,.272)
  lid(iron,x,y,v-.108,2.266,.554,.142,.027)
  // Keep a single civic standard. The chevron shares the cap height.
  castText(t,theme,'EXIT',1.146,.303,legend,Z,
    (u,h,d)=>[x+.222+u,y+h,v-.082+d],.037,tin,true)
  const a=x-.741
  const head=(z:number):V[]=>[[a-.177,y-.016,z],[a,y+.168,z],[a+.177,y-.016,z]]
  const p=head(v-.081),q=head(v-.133)
  t.face(p,legend,Z)
  for(let j=0;j<3;j++){
    const k=(j+1)%3
    t.face([p[j],p[k],q[k],q[j]],tin,[p[j][1]-p[k][1],p[k][0]-p[j][0],0])
  }
  box(legend,a,y-.086,v-.107,.079,.154,.049)
  if(fine){
    box(seal,x,y+.312,v-.201,2.36,.061,.258)
    for(const s of sides)for(const j of sides){
      const u=x+s*1.057
      t.pipe(nickel,[u,y+j*.177,v-.14],[u,y+j*.177,v-.095],.023,6)
    }
  }
}

function curtain(b:Yard){
  const {v,box,fine}=b
  // Insulated split return. The lower copper flashing falls over the
  // seal and empties at the jambs, well away from the public sill.
  box(b.frame,0,4.485,v-.493,6.741,1.106,.516)
  box(frost,0,4.928,v-.297,6.558,.271,.276,.021)
  box(iron,0,3.911,v-.392,6.692,.338,.371)
  box(bronze,0,3.831,v-.234,6.596,.078,.179)
  for(const s of sides){
    const x=s*2.294
    box(flint,x,4.432,v-.321,1.908,.7,.281)
    for(let j=0;j<(fine?5:3);j++)
      box(j===0?tin:b.frame,x,4.159+j*(fine?.131:.233),v-.211,
        1.817,fine?.073:.132,.158)
    box(tin,s*1.287,4.353,v-.241,.081,.973,.219)
    if(!fine)continue
    box(iron,x,3.786,v-.581,1.941,.119,.682)
    for(let j=0;j<3;j++)box(nickel,x,3.748,v-.409-.147*j,1.868,.073,.057)
    box(bronze,s*3.252,3.939,v-.271,.164,.407,.287,.012)
    box(steel,x+.702*s,4.403,v-.149,.046,.796,.057)
  }
  direction(b,0,4.368)
}

function plenum(b:Yard){
  const {v,box,fine}=b
  // A single porcelain lid can open without disturbing the tilted
  // air blades on the opposite side of the control. Stand the return
  // spine proud of the hood so the two access ways read separately.
  box(jade,0,4.464,v-.466,6.729,1.25,.498)
  box(porcelain,-1.861,4.427,v-.271,2.769,.876,.198,.038)
  box(iron,1.515,4.441,v-.325,3.624,.976,.262)
  box(flint,.029,3.831,v-.302,6.541,.146,.274)
  box(tin,.013,3.786,v-.213,6.58,.053,.159)
  const n=fine?13:7
  for(let i=0;i<n;i++){
    const x=1.513+(i-(n-1)*.5)*(3.459/n)
    b.t.beam(i%4===0?porcelain:steel,[x-.05,4.45,v-.269],[x+.043,4.45,v-.112],.739,.054)
  }
  if(fine){
    box(jade,.01,4.137,v-.171,6.523,.057,.089)
    box(tin,.02,4.984,v-.238,6.599,.101,.183)
    for(const s of sides)box(iron,-1.844+s*1.282,4.42,v-.19,.082,.364,.083)
  }
  direction(b,-1.834,4.458)
}

function lintel(b:Yard){
  const {v,box,t,fine}=b
  // Twin C sections with removable web plates on the loaded side.
  // Preserve a dark void behind them, clear of the headlamp shield.
  box(flint,0,4.364,v-.451,6.684,1.216,.431)
  for(const s of sides){
    const y=4.394+s*.518
    box(weather,0,y,v-.313,6.678,.199,.437)
    box(ember,0,y,v-.194,6.523,.116,.263)
  }
  const left=-1.627
  box(ash,left,4.385,v-.327,2.954,.661,.226)
  for(const s of sides){
    const x=left+.74*s
    box(iron,x,4.384,v-.212,1.361,.558,.086)
    for(let i=0;i<(fine?4:2);i++)
      box(steel,x,4.201+i*(fine?.121:.345),v-.185,1.273,fine?.041:.14,.108)
  }
  for(const x of [-3.201,-1.633,-.097,2.916]){
    box(ember,x,4.362,v-.219,.109,1.081,.23)
    if(fine)for(const s of sides){
      const y=4.388+s*.346
      box(iron,x,y,v-.137,.187,.146,.106)
      t.pipe(nickel,[x,y,v-.117],[x,y,v-.058],.047,6)
    }
  }
  direction(b,1.475,4.365)
}

export function exitSpan(b:Yard){
  // The soffit and the clear through opening keep their surveyed datum.
  b.box(b.frame,0,4.39,b.v-.643,6.782,1.367,.541)
  if(b.ice)curtain(b)
  else if(b.dry)lintel(b)
  else plenum(b)
}

export function levelLight(b:Yard,x:number,z:number,front:boolean,energised:boolean){
  const {box,fine,dry,ice}=b
  const central=x===.744,master=front&&central
  const lamp=dry?warm:b.light
  // The three-metre public opening must keep all of the lens visible.
  // Deeper fixtures are shorter and mounted in a continuous dark shoe.
  const w=master?3.377:front?1.805:central?2.218:2.537
  const d=ice?.219:dry?.172:.139
  const h=w+.326
  box(flint,x,8.209,z,h,.222,.427)
  box(lamp,x,8.078,z,w,.053,d)
  if(energised)b.g.lamp([x,7.911,z],lamp[0],2.27,-1)
  if(!fine)return
  if(front){
    // Three replaceable carriers. A clamped return gland in Frost,
    // an extruded reflector in Range, a split skirt over the loading lane.
    for(const s of sides){
      const u=x+s*(w*.5+.122)
      if(ice){
        box(enclosure,u,8.235,z,.257,.289,.488)
        box(nickel,u,8.17,z+.17,.153,.088,.162)
      }else if(dry){
        box(ember,u,8.228,z,.139,.333,.546)
        box(steel,u,8.237,z+.208,.206,.097,.197)
      }else{
        box(porcelain,u,8.233,z,.215,.302,.486)
      }
    }
    box(dry?weather:steel,x,8.146,z+.173,h-.257,.162,.089)
    if(central){
      for(let i=-2;i<=2;i++)box(iron,x+i*.668,8.228,z+.208,.044,.226,.121)
      box(dry?ember:tin,x,8.316,z+.166,h+.458,.097,.272)
    }
  }else{
    box(steel,x,8.138,z+.153,h-.091,.119,.095)
    if(central)box(iron,x,8.286,z,h+.456,.115,.129)
  }
}
