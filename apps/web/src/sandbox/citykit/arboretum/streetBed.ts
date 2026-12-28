import { metal } from '../../port/metalwork'
import { bronze, ink, iron, rubber, signs, weathered } from '../finishing/outline.ts'
import { random, stain, type Plant } from './wood.ts'
import { tuft } from './foliage.ts'

const stone=metal.grit(0x858074), liner=metal.carbon(0x313838)
const silt=metal.grit(0x3f3329), loam=metal.grit(0x332e26)
const terracotta=metal.grit(0x9b6549), caliche=metal.grit(0x796147)
const strap=metal.satin(0x717778), slip=metal.grit(0x47443e)
const lip=metal.ceramic(0x91a29e), baked=metal.grit(0x514435)
const zinc=metal.turned(0x999c98)
const x=-.929

// Occluded space under the root tray belongs to the drain and levelling
// pack. The lip is built from four separate rails around real exposed
// soil. Their inner returns conceal the liner, including the distant bed.
function box(p:Plant){
  const {bed:{bar,pier,ice,dust},level}=p
  bar(ink,x,.049,-.013,2.361,.098,1.089)
  if(ice){
    pier(liner,x,.072,-.011,2.293,.466,1.077,.11,2.538,1.39)
    pier(iron,x,.36,-.008,2.57,.182,1.406,.128)
    bar(lip,x,.199,-.017,2.449,.104,1.231)
    if(!level)bar(lip,x,.364,.647,2.239,.223,.103)
  }else if(dust){
    pier(terracotta,x,.069,-.008,2.494,.461,1.364,.173,2.32,1.233)
    bar(baked,x,.168,-.013,2.527,.076,1.225)
    bar(bronze,x,.451,-.032,2.439,.067,1.321)
  }else {
    bar(stone,x,.296,-.011,2.5,.447,1.303)
    bar(slip,x,.433,-.011,2.541,.125,1.329)
    bar(iron,x,.149,-.02,2.533,.043,1.331)
  }
  const top=ice?strap:dust?baked:stone
  const rim=ice?.117:dust?.102:.126
  for(const s of signs){
    bar(top,x,.533,s*.635-.009,2.546,.124,rim)
    bar(ice?lip:dust?terracotta:slip,x+s*1.192,.543,-.01,.158,.142,1.279-rim)
  }
  const earth=ice?loam:dust?caliche:silt
  bar(earth,x,.531,-.011,2.258,.076,1.206)
  if(!level)return
  // Weep seam and alternating mineral blocks. The back is seen most
  // often from a car. Give both sides credible service access.
  for(const s of signs){
    const z=s*.637-.009
    bar(ice?slip:rubber,x,.588,z-s*.047,2.273,.023,.037)
    for(const j of [-1,0,1]){
      const tint=stain(top,.929+.117*random(798+s*j+19*j+p.variant))
      bar(tint,x+.809*j,.598,z,.801,.035,rim+.036)
    }
    if(ice){
      for(let j=0;j<4;j++){
        const a=x+(j-1.5)*.563
        bar(j===p.variant?strap:lip,a,.344,s*.665-.011,.554,.201,.117)
        if(level===2)for(const t of signs){
          bar(iron,a+t*.242,.345,s*.726-.011,.021,.174,.018)
          bar(zinc,a+t*.242,.391,s*.733-.011,.033,.024,.012)
        }
      }
    }else if(dust){
      for(let j=0;j<6;j++){
        const a=x+(j-2.5)*.399
        bar(j%2?terracotta:stain(terracotta,.877),a,.306,s*.653-.016,.386,.314,.115)
        bar(baked,a,.427,s*.715-.016,.363,.044,.09)
        if(level===2)for(let i=0;i<3;i++)bar(iron,a-.11+.109*i,.257,s*.714-.016,.026,.083,.019)
      }
    }else{
      for(let i=0;i<3;i++){
        const a=x+.81*(i-1)
        bar(stain(stone,.868+.083*i),a,.294,s*.636-.01,.794,.243,.103)
        if(level===2)for(const t of signs){
          const at=a+t*.339
          bar(slip,at,.259,s*.687-.01,.055,.052,.011)
          bar(iron,at,.259,s*.692-.01,.025,.026,.011)
        }
      }
    }
  }
}

// Range discharges stormwater through a low strainer. Frost's sealed
// return travels below the insulated lip. Copper can swap its capillary
// cartridge from the exposed end without lifting the tree or bench.
function equipment(p:Plant){
  const {bed:{bar,g,ice,dust},level}=p
  if(!level)return
  const x=-2.159
  if(ice){
    bar(ink,x,.346,-.071,.121,.301,.797)
    for(const s of signs){
      g.pipe(iron,[x-.016,.137,s*.277-.07],[x-.016,.469,s*.277-.07],.054,level===1?6:11)
      if(level===2)g.pipe(bronze,[x-.016,.174,s*.277-.07],[x-.016,.213,s*.277-.07],.064,8)
    }
    bar(strap,x-.053,.363,-.064,.082,.27,.326)
    bar(liner,x-.097,.38,-.071,.017,.143,.224)
    if(level===2)for(let i=0;i<4;i++)bar(i===1?bronze:lip,x-.105,.38,.013-.053*i,.009,.085,.036)
  }else if(dust){
    bar(liner,x+.039,.342,.026,.167,.344,.687)
    bar(iron,x-.033,.361,.018,.074,.236,.641)
    bar(baked,x-.069,.364,.015,.031,.189,.527)
    if(level===2)for(let i=0;i<8;i++)bar(bronze,x-.088,.379,-.202+.064*i,.028,.113,.024)
    for(const s of signs){
      bar(terracotta,x-.061,.336,s*.307+.018,.066,.263,.044)
      if(level===2)bar(zinc,x-.089,.273,s*.307+.018,.023,.041,.031)
    }
  }else{
    bar(iron,x,.231,.034,.113,.278,.829)
    bar(ink,x-.039,.229,.033,.063,.153,.691)
    if(level===2)for(let i=0;i<11;i++)bar(weathered,x-.071,.23,-.284+.063*i,.038,.16,.017)
    bar(iron,x-.067,.319,.022,.052,.037,.707)
  }
  if(level!==2)return
  for(const s of signs){
    const z=s*.491-.043
    g.pipe(rubber,[-1.957,.583,z],[.123,.583,z],ice?.019:.014,7)
    for(let i=0;i<4;i++){
      const a=-1.865+.585*i
      bar(ice?strap:bronze,a,.579,z,.039,.052,.07)
      if(dust)g.pipe(rubber,[a,.586,z],[a+.063,.552,z-s*.141],.008,5)
    }
  }
}

// Seat centre and height are shared with the promenade rest socket.
// Floated slats bear on two structural shoes, anchored at pavement level.
function seating(p:Plant){
  const {bed:{bar,g,ice,dust,wood},level}=p
  const skin=ice?liner:dust?baked:wood
  const back=ice?lip:dust?terracotta:wood
  const main=ice?strap:dust?iron:liner
  bar(main,.302,.291,.037,.499,.175,.828)
  for(const s of signs){
    const x=1.294+s*.726
    bar(ink,x,.045,-.051,.227,.09,.693)
    bar(main,x,.236,-.047,.117,.357,.604)
    bar(iron,x,.405,-.039,.155,.079,.902)
    bar(main,x,.659,-.404,.104,.671,.108)
    if(!level)continue
    // Each hoop is let through a slat at the front and tied into the
    // back upright. The public socket at x=1.311 is completely open.
    bar(main,x,.536,.273,.064,.234,.083)
    bar(main,x,.642,-.027,.061,.063,.681)
    bar(skin,x,.68,.012,.081,.033,.527)
    if(level===2){
      for(const q of signs){
        const z=q*.262-.041
        g.pipe(zinc,[x+.078,.062,z],[x+.078,.101,z],.019,7)
        g.pipe(zinc,[x-.078,.062,z],[x-.078,.101,z],.019,7)
      }
      bar(zinc,x,.114,-.036,.147,.042,.579)
    }
  }
  if(!level){
    bar(skin,1.294,.463,.008,1.864,.057,.817)
    bar(back,1.294,.778,-.337,1.861,.417,.085)
  }else {
    const n=ice?3:dust?6:5
    for(let j=0;j<n;j++){
      const z=.402-(j+.5)*.785/n
      const top=stain(skin,.878+.204*random(84*j+56+p.variant))
      g.box(top,[1.294,.463,z],[1.873,.057,.785/n-.011],level===2?.005:0)
      if(level===2)for(const s of signs){
        const x=1.294+.867*s
        g.pipe(iron,[x,.483,z],[x,.494,z],.0097,6)
      }
    }
    const m=ice?2:dust?4:3
    for(let j=0;j<m;j++){
      const y=.574+.403*(j+.5)/m
      g.box(stain(back,1-j*.05),[1.294,y,-.339],[1.859,.403/m-.017,.069],level===2?.006:0)
      if(level===2)for(const s of signs){
        const x=1.294+.799*s
        g.pipe(iron,[x,y,-.324],[x,y,-.299],.012,6)
      }
    }
    bar(main,1.294,.408,.39,1.866,.063,.058)
    bar(ink,1.294,.415,.421,1.257,.035,.022)
    bar(p.bed.p.trim,1.294,.413,.432,1.208,.012,.009)
    if(ice)bar(strap,1.294,.257,-.217,1.533,.173,.139)
    if(dust)bar(iron,1.294,.236,-.248,1.507,.046,.087)
  }
}

function mulch(p:Plant){
  const {level,bed:{g,dust,ice}}=p
  if(level!==2)return
  for(let i=0;i<28;i++){
    const key=43*i+62*p.variant
    const a=-1.981+random(key+4)*2.039,b=-.474+.908*random(key+2)
    const w=.009+.022*random(key+3)
    const m=stain(ice?stone:dust?caliche:baked,.807+.417*random(key+5))
    g.pipe(m,[a,.559,b],[a+w*.37,.573+.46*w,b-.005],w,5,w*.848)
  }
  const n=ice?2:dust?4:6
  for(let j=0;j<n;j++){
    const a=j%2?-1.991+.387*random(j+155):-.071-.353*random(j+125)
    const z=(j%3-1)*.24+(random(j*491+119)-.5)*.186
    const key=155+j*17+p.variant*541
    tuft(p,[a,.554,z],.272,.126+.21*random(104+j),.226,key)
    tuft(p,[a+.103,.555,z-.112],.186,.101+.143*random(312+j),.163,key+73)
  }
}

export function streetBed(p:Plant){
  box(p)
  seating(p)
  equipment(p)
  mulch(p)
}
