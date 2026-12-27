// The freight lane at a lift bay used to reach a raised, painted shutter.
// The lower leaf now has its own ground-level truck door, impact buffers,
// track, signalling, dock seals and a load plate ending at the kerb line.
import type {Yard,Pose} from '../port/fabrication'
import type {Works} from '../port/kit'
import type {PortTheme} from '../berths/reserve'
import {field} from '../berths/reserve'
import {metal,formedTube,milled,captive} from '../port/metalwork'
import {label,legend} from '../port/legends'
import {type V,Y} from '../vessel/geometry'
import {skin,warm,limbs,zinc,brass,loom,seam} from './section'

const curb=metal.grit(0x94917c)
const marking=metal.grit(0xe4dbc3)
const lacquer=metal.enamel(0xa86331)
const seal=metal.elastic(0x1c2628)
const red=metal.optic(0xed4329)
const safety=metal.amber(0xe5a232)

function station(g:Works,theme:PortTheme,deep:boolean,close:boolean){
 const t=g.g,{white,dark,accent}=skin[theme]
 const edge=deep?2.031:.883
 const strip=(m:typeof curb,a:number,b:number,l:number,r:number,height=0)=>{
    const row=(x:number,z:number):V=>[x,.105-.097*z/edge+height,z]
    t.face([row(a,l),row(b,l),row(b,r),row(a,r)],m,Y)
 }
 strip(curb,-8.59,8.59,0,edge)
 strip(dark,-5.8,5.8,0,edge,.005)
 t.box(loom,[0,3.993,.128],[14.946,8.012,.296])
 t.box(seal,[0,3.012,.273],[11.783,5.986,.129])
 t.box(dark,[0,3.017,.351],[11.192,5.779,.092])
 t.box(white,[0,7.943,.365],[15.826,.881,.729])
 t.box(accent,[0,7.558,.717],[15.883,.224,.131])
 t.box(seam,[0,6.681,.374],[13.598,1.36,.237])
 t.box(warm,[0,7.392,.613],[10.43,.061,.14])
 legend(t,label.cargo,[0,6.739,.509],4.875,1.163,.429)
 for(const s of limbs){
   const x=6.473*s
   t.box(white,[x,3.161,.317],[1.399,6.339,.599])
   t.box(accent,[x,1.238,.572],[1.483,2.381,.211])
   t.box(loom,[x,4.114,.661],[.689,1.648,.167])
   t.box(red,[x,4.591,.77],[.392,.322,.069])
   t.box(loom,[s*5.689,.73,.594],[.551,1.397,.443])
   strip(marking,s*3.697,s*3.878,.068,edge,.011)
   g.lamp([x,4.586,.832],0xff5336,1.27,-1)
   if(!close)continue
   milled(t,zinc,[x,5.436,.621],1.313,.463,.147,.087,.026)
   legend(t,s>0?label.warning:label.release,[x,5.433,.702],1.203,.302,.327)
   for(const h of [3.542,4.055,4.584]){
     t.pipe(seam,[x,h,.731],[x,h,.811],.261,16)
     t.pipe(h>4.5?red:metal.glass(),[x,h,.807],[x,h,.842],.184,16,.142)
     t.box(zinc,[x,h+.266,.779],[.603,.048,.166],.014)
   }
   for(let i=0;i<5;i++){
     const h=.319+i*.413
     t.beam(safety,[x-.564,h,.713],[x+.564,h+.211,.713],.052,.126)
     t.box(seal,[s*5.69,.256+i*.246,.811],[.466,.084,.073],.019)
   }
   for(const h of [.207,1.349,3.146,5.712]){
      const a=7.322*s
      t.box(zinc,[a,h,.322],[.271,.117,.489],.016)
      captive(t,[a,h,.573],.074)
   }
   const b=s*7.334
   formedTube(t,brass,[[b-.017,.063,.377],[b,6.598,.377],[s*5.04,6.598,.377],[s*5.04,6.598,.116]],.077,.148,9)
   for(const v of limbs){
     const a=s*4.471+v*.31
     t.box(zinc,[a,3.072,.412],[.079,5.522,.067])
     for(let i=0;i<8;i++)captive(t,[a,.741+.681*i,.449],.041,false)
   }
   milled(t,loom,[s*3.017,2.173,.438],2.164,.534,.137,.089,.031)
   legend(t,label.pressure,[s*3.017,2.17,.512],1.811,.417,.233)
 }
 if(close){
   // Rolled rather than printed interlocks. The flutes and their
   // recess are a single interrupted profile across the shutter.
   for(let i=0;i<8;i++){
     const h=.483+i*.68
     t.box(i===0?lacquer:dark,[0,h,.384],[8.913,.57,.049],.021)
     t.box(zinc,[0,h+.303,.42],[11.136,.035,.049])
   }
   t.box(seal,[0,.126,.401],[10.916,.089,.116])
   strip(seam,-5.612,5.612,.483,.662,.008)
   for(let k=-19;k<=19;k++)strip(zinc,k*.27-.078,k*.27+.078,.489,.657,.012)
   g.lamp([0,7.344,.713],0xf6dcac,2.73,-1)
 }
}

// Coordinates on the outside face are shared with berths/elevator.
// +Z points out, so the approach is in front of the door.
export function receivingDocks(theme:PortTheme){
 return field(theme).bays.map(([x,z],i)=>{
   const north=theme==='badlands',east=!north&&i!==0
   const pose:Pose=north?[x,0,z-102.117,2]:east?[x+105.969,0,z,1]:[x-22.57,0,z+102.117,0]
   return {pose,deep:east}
 })
}
export function receivingDoors(yard:Yard,theme:PortTheme){
 for(const {pose,deep} of receivingDocks(theme)){
   const name='Headhouse • '+(deep?'equipment transfer':'lift receiving')
   yard.order(name,g=>station(g,theme,deep,false),pose)
   yard.detail(name,g=>station(g,theme,deep,true),53)
 }
}
