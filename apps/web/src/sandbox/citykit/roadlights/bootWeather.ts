import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { X,Y,Z,type V,type Coating } from '../../vessel/geometry'

const iron = metal.carbon(0x303c3c), zinc = metal.satin(0x81908c)
const frame = metal.enamel(0x415b5c), seat = metal.elastic(0x1d2729)
const wear = metal.satin(0xabbaae), oxide = metal.grit(0x525045)
const wet = metal.cord(0x283333), lime = metal.grit(0x797968)

// Alpine. Keep runoff from the louvres outside the live distribution box.
// Folded zinc flanges continue over the flared foot and discharge below
// the strap, clear of the horizontal joint in the casting.
export function bootWeather(g:Works,lod:number) {
  if(!lod)return
  const t=g.g, fine=lod===2
  for(const s of [-1,1]) {
    const at=(x:number,y:number,z:number):V=>[x*s,y,z]
    const across:V=[s,0,0]
    // Open sediment tray. Both leaves fall towards a 52 mm throat.
    t.loft(iron,[
      [-.114,.036,.009,0,.296,.479],
      [.049,.036,.009,0,.296,.453],
    ],[0,0,0],[Z,across,Y])
    t.loft(iron,[
      [.101,.034,.009,0,.294,.452],
      [.127,.034,.009,0,.294,.462],
    ],[0,0,0],[Z,across,Y])
    t.box(frame,at(.329,.475,.007),[.013,.073,.248])
    t.box(frame,at(.294,.488,-.115),[.076,.047,.012])
    t.box(frame,at(.297,.481,.127),[.073,.057,.012])
    // One folded open section. The back of the drain runs over the top
    // of the rubber isolator at the toe. No hole punched through the post.
    const rails:[number,number][]=[
      [.267,.463],[.273,.335],[.388,.188],[.395,.073],
    ]
    const fold:[number,number,Coating,V][]=[
      [0,-.033,iron,[0,0,-1]],[.04,-.033,zinc,across],[.04,-.024,zinc,Z],
      [.007,-.024,wet,across],[.007,.024,oxide,[0,0,-1]],
      [.04,.024,zinc,across],[.04,.033,iron,Z],[0,.033,iron,[-s,0,0]],
    ]
    const section=(x:number,y:number)=>fold.map(([d,z])=>at(x+d,y,z+.075))
    const strip=rails.map(([x,y])=>section(x,y))
    for(let j=1;j<strip.length;j++) {
      const a=strip[j-1],b=strip[j]
      for(let i=0;i<fold.length;i++) {
        const next=(i+1)%fold.length
        t.face([a[i],b[i],b[next],a[next]],fold[i][2],fold[i][3])
      }
    }
    for(const k of [0,strip.length-1]) {
      const [x,y]=rails[k],a=strip[k],n:V=[0,k===0?1:-1,0]
      const u=at(x,y,.051),v=at(x,y,.099)
      t.face([u,a[0],a[1],a[2]],zinc,n)
      t.face([u,a[3],a[4],v],iron,n)
      t.face([v,a[5],a[6],a[7]],zinc,n)
    }
    // Spring retainer bridges the toe. Its fixing ears run into the
    // casting, leaving the oiled channel and outlet completely open.
    t.box(iron,at(.429,.142,.075),[.015,.042,.157])
    for(const z of [.016,.134])
      t.box(iron,at(.399,.143,z),[.07,.037,.029])
    if(!fine)continue
    t.box(zinc,at(.333,.51,.005),[.016,.011,.252])
    for(const z of [.029,.121])
      t.box(seat,at(.279,.39,z),[.074,.04,.022])
    t.box(zinc,at(.317,.391,.075),[.017,.033,.124])
    for(const z of [.029,.121]) {
      t.pipe(iron,at(.32,.39,z),at(.329,.39,z),.013,8)
      t.pipe(wear,at(.327,.39,z),at(.334,.39,z),.009,6)
    }
    for(const z of [.016,.134]) {
      t.pipe(zinc,at(.431,.142,z),at(.44,.142,z),.015,10)
      t.pipe(iron,at(.438,.142,z),at(.45,.142,z),.011,6)
    }
    // Drain scale lives only at the two wet folds and below the weep.
    const run=(x:number,y:number,d:number,z:number,w:number,m:Coating)=>{
      t.face([at(x-.003,y,z-w),at(x+.003,y-.012,z-w*.6),at(x+.003,y-.012,z+w*.7),at(x-.003,y,z+w)],m,across)
      t.face([at(x+.003,y-.012,z-w*.6),at(x-.001,y-d,z),at(x+.003,y-.012,z+w*.7)],m,across)
    }
    run(.3355,.501,.048,.079,.022,oxide)
    run(.3355,.494,.044,-.085,.008,lime)
    for(const z of [.055,.096]) {
      const line=rails.map(([x,y],i)=>[at(x+.006,y,z),at(x+.009,y,z+(i===1?.006:.003))])
      for(let i=1;i<line.length;i++) {
        const a=line[i-1],b=line[i]
        t.face([a[0],b[0],b[1],a[1]],i===2?oxide:lime,across)
      }
    }
  }
  // Replaceable road-facing rub plate below the live disconnect.
  // Shoe touches neither the hand sockets nor the cable access door.
  t.box(seat,[0,.104,.362],[.465,.097,.024])
  t.loft(iron,[
    [.066,.204,.016,0,0,.382],[.085,.224,.024,0,0,.382],
    [.143,.224,.024,0,0,.382],[.168,.204,.015,0,0,.382],
  ],[0,0,0],[Y,X,Z])
  if(!fine)return
  for(const x of [-.19,.19]){
    t.pipe(seat,[x,.117,.403],[x,.117,.411],.021,12)
    t.pipe(zinc,[x,.117,.409],[x,.117,.416],.015,6)
    t.box(iron,[x,.117,.416],[.016,.003,.003])
  }
  // Exposed steel follows the rolled edge, with short contact marks
  // between the shoulder bolts. No painted warning stripe.
  t.beam(oxide,[-.178,.147,.401],[.172,.147,.407],.011,.009)
  t.beam(wear,[-.125,.144,.405],[.038,.144,.409],.005,.004)
  t.face([[-.151,.121,.404],[-.037,.112,.408],[.127,.113,.404],[-.048,.12,.408]],zinc,Z)
}
