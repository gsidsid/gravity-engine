import type { District } from '../../urban/strata/station'
import type { Site } from '../../urban/fronts/site'
import { X, Z, type Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { adPane } from '../companies/aperture'
import { brass, hands, iron, seal, steel } from './supportsKit'
import { black, boot, copper, flex, grey, oxide } from './skylineRig'

const lens=metal.optic(0xff1847),red=metal.enamel(0x952d35),lamp=metal.optic(0xed6773)
const amber=metal.optic(0xff8f43),aqua=metal.optic(0x18cee1),teal=metal.enamel(0x255960)
const blacking=metal.carbon(0x121c24),rub=metal.grit(0x574936)

// A rented light wall in the north stand. Suspended from the concrete
// chord above the ticket gallery, with independent props against the
// sill. The ventilation space behind it stays open at both ends.
export function sponsorRibbon(b:District){
  const {g,t,v,plinth,fine}=b
  const box=(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number)=>
    t.box(m,[x,y,z],[w,h,d])
  const top=plinth-1.21,low=Math.min(9.774,plinth*.612)+.696
  const x=-48.469,z=v-.635,y=(top+low)*.5
  const h=8.352,w=h*7/3
  box(blacking,x,y,z-.173,w+.427,h+.435,.232)
  // Outside irons and integral cooling joints. The cantilever beyond
  // the shoe gets a separately clamped damping weight.
  for(const s of hands){
    const a=x+s*(w*.5+.136),c=y+s*(h*.5+.119)
    box(red,a,y,z+.014,.244,h+.689,.452)
    box(grey,x,c,z+.03,w+.182,.198,.423)
    box(iron,x,c+.123*s,z-.193,w+.417,.126,.521)
    box(lens,x,c,z+.242,w-.246,.113,.043)
    box(seal,x,c+.084*s,z+.202,w-.263,.049,.131)
    for(const k of hands){
      const u=x+s*(k<0?3.194:8.821)
      box(grey,u,y,z-.631,.263,top-low+.076,.354)
      box(iron,u,top-.095,z-.56,.772,.252,.788)
      box(rub,u,low+.12,z-.624,.799,.277,.829)
      box(steel,u,c,z-.44,.436,.287,.53)
      if(!fine)continue
      box(boot,u,low+.307,z-.623,.571,.188,.693)
      box(copper,u,top-.213,z-.604,.48,.166,.653)
      t.beam(steel,[u,top-.17,z-.622],[u-.812*s,top-1.508,z-.242],.098,.169)
    }
    box(lens,a,y+1.183,z+.228,.124,5.805,.063)
    // Three individually replaceable diffusion cassettes.
    for(let i=0;i<3;i++){
      const q=y-2.221-i*.667
      box(iron,a,q,z+.208,.286,.569,.147)
      box(i===2?lamp:lens,a,q,z+.28,.15,.454,.047)
    }
  }
  // Weather seal overlaps the backs of the metal stops. The plate
  // sits forward of the case. No light is emitted through its back.
  // Leave an air plenum behind the tiles. A full sheet immediately
  // behind the image would fight the depth buffer at street distances.
  adPane(g,2,[x,y,z+.124],X,Z,w,h)
  for(const s of hands){
    box(black,x+s*(w*.5+.038),y,z+.013,.113,h+.112,.2)
    box(black,x,y+s*(h*.5+.031),z+.011,w-.048,.092,.204)
    box(oxide,x+s*w*.5,y,z+.119,.044,h+.036,.039)
    box(seal,x,y+s*h*.5,z+.124,w-.027,.045,.047)
  }
  if(!fine)return
  const toe=y-h*.5-.387
  box(black,x,toe,z-.044,w-.351,.234,.538)
  for(let i=0;i<11;i++){
    const u=x+(i-5)*1.691
    box(grey,u,toe-.119,z-.013,1.618,.084,.402)
    box(i%3?lens:lamp,u,toe-.156,z+.042,1.41,.039,.188)
    box(rub,u+.262,toe+.021,z+.155,.942,.091,.219)
    for(const s of hands)t.pipe(brass,[u+s*.629,toe+.007,z+.18],[u+s*.629,toe+.007,z+.286],.048,6)
  }
  for(const s of hands){
    const u=x+s*8.821
    box(oxide,u,top-.46,z-.487,.725,.537,.523)
    flex(b,[u,top-.617,z-.344],[u-2.98*s,top-.774,z-.28],.51,.062,boot)
    box(steel,u-2.98*s,top-.785,z-.21,.301,.193,.271)
  }
}

// A cloth exchange hires out the face of its demountable frame.
// The single illuminated relief at the west end is shaped like the
// missing tooth of a loom reed. It also shades the open cable duct.
export function loomFolio(b:Site){
  const {g,t,box,fine,v,base}=b
  const z=v-.513,x=-4.351,h=5.493,y=base+.866+h*.5,w=h*7/3
  const top=y+h*.5
  box(black,x,y,z-.233,w+.34,h+.403,.379)
  box(teal,x,top+.149,z+.011,w+.743,.233,.526)
  box(steel,x,top+.296,z+.005,w+.901,.088,.685)
  box(oxide,x,base+.676,z+.016,w+.612,.338,.538)
  for(const s of hands){
    const a=x+s*(w*.5+.083)
    box(copper,a,y,z-.023,.209,h+.638,.455)
    box(seal,a,y,z+.23,.142,h+.529,.103)
    for(const r of [1.379,5.736]){
      const u=x+s*r
      box(iron,u,y-.282,z-.556,.337,h+1.204,.498)
      box(grey,u,base+.118,z-.551,.986,.29,1.359)
      box(rub,u,base+.256,z-.632,.581,.081,.878)
      t.beam(steel,[u,base+.212,z-1.168],[u,y-.166,z-.526],.199,.177)
      box(iron,u,top-.268,18.074,.361,.253,2.32)
    }
  }
  // The entire glazed case is leased by the regenerative care house.
  adPane(g,3,[x,y,z+.13],X,Z,w,h)
  for(const s of hands){
    box(boot,x+s*(w*.5+.043),y,z+.017,.124,h+.119,.204)
    box(boot,x,y+s*(h*.5+.038),z+.021,w-.045,.102,.19)
    box(steel,x+s*w*.5,y,z+.126,.053,h+.083,.066)
    box(teal,x,y+s*h*.5,z+.16,w-.034,.053,.082)
  }
  // Side bay of seven hanging carriers with narrow mercury tubes.
  // They terminate at a common electrical header above the fascia.
  const rail=x-w*.5-1.116
  box(black,rail,top+.021,z-.102,2.15,.314,.421)
  box(teal,rail,base+.714,z-.182,2.292,.241,.422)
  for(let j=0;j<7;j++){
    const u=rail+(j-3)*.237,drop=2.146+.523*j
    box(j%2?grey:teal,u,top-drop*.5,z-.091,.168,drop,.284)
    box(j===5?amber:aqua,u,top-drop*.5-.063,z+.054,.093,drop-.186,.069)
    if(fine)box(copper,u,top-drop+.05,z-.038,.193,.177,.407)
  }
  for(let j=0;j<4;j++){
    const a=x+(j-1.5)*3.075
    box(black,a,base+.472,z+.083,2.873,.23,.429)
    box(aqua,a,base+.38,z+.133,2.739,.086,.281)
  }
  if(!fine)return
  box(iron,x+5.725,base+.415,z-.432,1.447,.611,.859)
  for(let j=0;j<8;j++)box(grey,x+5.701+j*.078,base+.414,z,.041,.471,.101)
  flex(b,[x-5.736,top-.281,17.358],[x-1.379,top-.289,17.417],.719,.047,copper)
  flex(b,[x-5.736,top-.313,17.461],[x-1.379,top-.319,17.532],1.126,.06,boot)
}
