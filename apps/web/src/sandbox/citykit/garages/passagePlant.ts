import { metal } from '../../port/metalwork'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { type Yard, iron, nickel, seal, sides, steel } from './yard'

const oxide=metal.enamel(0x903c2d),vermillion=metal.enamel(0xb5412e)
const brass=metal.turned(0xae8954),felt=metal.cord(0x3c3832)
const jacket=metal.satin(0xc2c2b8),enclosure=metal.satin(0x536061)
const mainX=-1.314,carrierX=1.852

// Recess the wet / dry landing valve behind the signed -3.38 m wall.
// The ramp shaft is over six metres farther back. Stop the lining short
// of the rear reveal and key both returns into that continuous backing.
export function passageWall(b:Yard,west:number){
  const {slab,earth,v}=b
  if(!b.mid){slab(earth,west,-3.384,-v+.334,v-11.568,0,3.674);return}
  slab(earth,west,-3.961,-v+.334,v-11.568,0,3.674)
  slab(earth,-4.023,-3.384,-v+.361,v-15.069,.004,3.668)
  slab(earth,-4.028,-3.384,v-11.846,v-11.589,.003,3.661)
}

// The raised scale enters the edge of the face behind each graduation.
// A separate pivot allows the hand to clear it inside the steel bezel.
function gauge(b:Yard,z:number){
  const {t}=b
  for(let n=-6;n<=6;n++){
    const a=n*.367,mark=n%3===0,w=mark?.057:.039,r=mark?.069:.079
    const p=(x:number,radius:number,d:number):V=>
      [x,1.815+radius*Math.cos(a+d),z+radius*Math.sin(a+d)]
    t.face([p(-3.416,r,-w),p(-3.416,r,w),p(-3.421,.104,w),p(-3.421,.104,-w)],
      n< -3?oxide:seal,X)
  }
  t.pipe(brass,[-3.423,1.815,z],[-3.402,1.815,z],.015,8)
  b.box(steel,-3.478,1.704,z,.069,.156,.087)
}

function standpipe(b:Yard){
  const {box,t,v,fine,dry,ice}=b
  // HARROW's second lamp beam is directly above the usual riser. Swap
  // the valve and hose locker so the branch comes out in the first bay.
  const reverse=b.family===101,z=v-(reverse?12.563:13.759)
  const cabinet=v-(reverse?14.126:12.674),x=-3.697
  const jacketSize=ice?.109:.077
  box(iron,-3.932,1.82,v-13.418,.104,3.376,3.159)
  box(b.frame,-3.666,.146,v-13.481,.557,.277,3.293)
  box(dry?enclosure:b.frame,-3.703,1.484,cabinet,.48,2.365,1.372)
  box(ice?b.skin:oxide,-3.488,1.512,cabinet,.125,2.183,1.274)
  t.pipe(ice?jacket:vermillion,[x,.214,z],[x,3.485,z],jacketSize,fine?12:7)
  // Bridge underneath the cable return without reducing headroom or
  // crossing a transverse beam. The nipple feeds the overhead header.
  t.pipe(oxide,[x-.026,3.417,z],[mainX+.039,3.417,z],.036,fine?9:6)
  t.pipe(iron,[mainX,3.389,z],[mainX,3.572,z],.056,fine?9:6)
  t.pipe(brass,[x-.024,1.232,z],[-3.397,1.232,z],.124,fine?12:7)
  if(!fine)return
  // A folded cover on one side of the door and a pair of deep stops
  // keep the adjacent valve serviceable with the locker still latched.
  for(const d of [-.517,.519]){
    box(nickel,-3.446,1.493,cabinet+d,.066,2.072,.023)
    box(steel,-3.619,1.817,v-(13.443+2.962*d),.468,3.506,.101)
  }
  for(const y of [.742,2.256])box(steel,-3.426,y,cabinet-.568,.048,.193,.058)
  box(iron,-3.431,2.071,cabinet+.026,.041,.26,.558)
  box(enclosure,-3.422,2.071,cabinet+.026,.034,.186,.485)
  for(const y of [2.038,2.108])box(steel,-3.41,y,cabinet+.022,.028,.023,.429)
  box(iron,-3.426,1.54,cabinet+.346,.057,.405,.114)
  box(nickel,-3.41,1.534,cabinet+.346,.052,.311,.036)
  for(const y of [.484,2.72]){
    box(iron,-3.596,y,z,.193,.155,.311)
    t.pipe(steel,[x,y-.061,z],[x,y+.063,z],jacketSize+.027,10)
  }
  // Pressure dial, shut-off lever and capped Storz connector.
  t.pipe(steel,[x-.024,1.815,z],[-3.473,1.815,z],.057,8)
  t.pipe(iron,[-3.515,1.815,z],[-3.425,1.815,z],.128,14)
  t.pipe(jacket,[-3.447,1.815,z],[-3.419,1.815,z],.108,14)
  t.beam(seal,[-3.414,1.8,z-.011],[-3.414,1.871,z+.046],.008)
  gauge(b,z)
  t.pipe(steel,[x-.011,1.504,z],[-3.438,1.504,z],.041,8)
  box(vermillion,-3.445,1.505,z-.076,.054,.044,.231)
  t.pipe(nickel,[-3.507,1.232,z],[-3.447,1.232,z],.151,12)
  t.pipe(seal,[-3.413,1.232,z],[-3.391,1.232,z],.097,12)
  box(brass,-3.403,1.235,z,.038,.033,.142)
  if(ice){
    // Insulated dry line, captive drain and winterising pot.
    box(b.paint,-3.717,2.92,cabinet,.521,.436,1.227)
    for(const d of [-.213,.216])box(steel,-3.488,2.912,cabinet+d,.099,.458,.054)
    t.pipe(iron,[x,.277,z-.258],[x,1.159,z-.258],.063,9)
    t.pipe(brass,[x,1.12,z-.268],[x,1.12,z],.043,8)
  }else if(dry){
    // Blast louvers shelter the cartridge box from blowing grit.
    box(iron,-3.719,3.027,cabinet,.441,.486,1.322)
    for(let i=0;i<4;i++)box(steel,-3.502,2.854+.105*i,cabinet,.135,.041,1.233)
    t.pipe(oxide,[x,.214,z+.318],[x,3.377,z+.318],.047,8)
    box(brass,x,3.313,z+.156,.141,.172,.426)
  }else{
    box(enclosure,-3.716,3.017,cabinet,.45,.551,1.336)
    for(const d of [-.399,0,.399])box(nickel,-3.487,3.018,cabinet+d,.077,.388,.289)
    t.pipe(oxide,[x,.24,z-.305],[x,.838,z-.305],.058,9)
    t.pipe(brass,[x,.791,z-.32],[x,.791,z],.044,8)
  }
}

function header(b:Yard){
  const {v,box,t,ice,dry,fine}=b
  const pitch=(2*v-2.64)/4,x=mainX
  const pipe=ice?jacket:dry?oxide:brass,radius=ice?.068:.052
  for(let bay=0;bay<4;bay++){
    const z=v-1.32-pitch*(bay+.5),h=pitch*.5
    // Straight bores terminate just inside the cast beam sockets.
    // The inspection side is clear of the 4.119 m lamp diffusers.
    t.turn(pipe,[x,3.533,z],[[.155-h,radius],[h-.155,radius]],fine?10:7,[Z,X,Y])
    box(iron,carrierX,3.543,z,.529,.13,pitch-.281)
    if(!fine)continue
    // Covered cable trunk opposite the sprinkler. Folded drip returns
    // and exposed cleats instead of a mesh across every ceiling bay.
    const lid=dry?enclosure:ice?b.frame:steel
    box(lid,carrierX+.196,3.492,z,.196,.129,pitch-.324)
    box(steel,carrierX-.243,3.488,z,.092,.147,pitch-.289)
    if(bay===0){
      t.turn(dry?brass:felt,[carrierX-.062,3.484,z],[[.144-h,.042],[h-.144,.042]],8,[Z,X,Y])
      for(let j=-2;j<=2;j++)
        box(nickel,carrierX-.005,3.422,z+j*.187*pitch,.583,.037,.085)
    }
    for(const s of sides){
      const k=z+s*.24*pitch
      box(b.frame,x,3.56,k,.209,.231,.091)
      box(enclosure,carrierX,3.537,k+.321,.63,.259,.113)
      // Branch flat across the soffit. Drop elbows terminate in a
      // compact pendent head and deflector below the paint line.
      const end=s<0?1.023:x,p=k+.419
      if(s<0)t.turn(pipe,[0,3.531,p],[[x,.033],[end,.033]],7)
      t.turn(brass,[end,3.38,p],[[0,0],[0,.061],[.018,.061],[.036,.027],
        [.115,.029],[.131,.052],[.188,.052],[.188,0]],bay===0?9:6,[Y,Z,X])
    }
  }
}

// The two rub rails return into existing pier panels. A paired dry riser
// and fuse board fit above them, keeping the full width at hand height.
function distribution(b:Yard){
  const {box,v,ice,dry}=b
  const spans=b.family===101?4:3,pitch=(2*v-16.75)/spans
  for(const s of sides){
    const first=v-16.066,last=first-(spans-1)*pitch
    const len=first-last,mid=.5*(first+last)
    box(enclosure,3.366*s,2.749,mid,.081,.273,len+.379)
    box(steel,3.329*s,2.645,mid,.053,.061,len+.346)
    for(let j=0;j<spans-1;j++){
      const z=first-(j+.5)*pitch
      box(iron,3.35*s,2.742,z,.105,.354,.113)
      // Interrupt the long wall where the collector changes height.
      if((j===0)!==(s===1))continue
      box(b.frame,3.374*s,2.064,z,.095,1.346,1.871)
      box(iron,3.346*s,2.111,z,.07,.876,1.698)
      if(ice){
        for(const n of sides)box(jacket,3.328*s,2.112,z+.408*n,.047,.827,.774)
        box(nickel,3.313*s,2.068,z,.032,.224,.176)
      }else{
        const slots=dry&&s===1?5:4
        for(let i=0;i<slots;i++)
          box(dry?steel:b.skin,3.334*s,1.788+i*(dry?.648:.6)/(slots-1),z,.086,dry?.079:.064,1.621)
      }
    }
    for(const z of [first,last]){
      const near=z===first
      box(iron,3.362*s,2.133,z,.109,1.665,.616)
      box(near?b.paint:b.frame,3.334*s,1.997,z,.074,1.256,.527)
      if(near){
        box(seal,3.322*s,1.822,z+.172,.057,.264,.114)
        for(const y of [1.596,2.398])box(nickel,3.305*s,y,z-.24,.032,.107,.054)
        box(steel,3.314*s,2.287,z,.043,.141,.364)
        box(iron,3.305*s,2.284,z,.031,.072,.301)
      }
      box(nickel,3.31*s,1.815,z+.174,.038,.194,.058)
      if(near===(s>0)){
        box(enclosure,3.358*s,3.177,z,.089,.597,.394)
        box(steel,3.12*s,3.418,z,.533,.058,.273)
        box(iron,2.941*s,3.528,z,.273,.266,.349)
      }
    }
  }
}

export function passagePlant(b:Yard){
  standpipe(b)
  header(b)
  if(b.fine)distribution(b)
}
