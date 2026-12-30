import { type Yard, ink, rib, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { intake, pad, slab, weld } from '../../fabric/armour'
import { amber, cyan, destination, hands, lettering, pearl, placard } from './airType'

const jasper=metal.enamel(0x22655a),paper=metal.ceramic(0xd9d9ca)
const rust=metal.enamel(0x86412a),iron=metal.turned(0x96694b)
const sleeve=metal.ceramic(0xb2bbc0),deep=metal.enamel(0x274758)
const brake=metal.elastic(0x171924)

// The same front datum is used on both walls of the room, rotated
// through 180 degrees at the stand. The upper corners always transfer
// to the posts or the shaft wall behind, never to the cabin door.
export function gateCase(d:Yard,id:string,x:number,y:number,z:number){
  const {box,t,mid,fine}=d,air=id!=='P1'
  const cy=y+(air?9.187:7.718),w=air?15.592:16.807,h=air?2.436:2.397
  const base=y+(air?7.486:5.346),tone=air?amber:cyan
  const front=z+(air?1.29:.642),a=air?9.563:10.736
  // People read the stand board from under the central ceiling.
  // Shorten its drip edge, keeping the longer hoods on the lift side.
  const recess=air?(d.dry?1.211:d.ice?0:2.423):0
  if(d.dry){
    // Twin cable sheaves tension an exposed carrying rail. The
    // perforated crown and lifting saddles face into the concourse.
    box(rust,x,base,front+1.291-recess*.5,2*a+.866,1.018,3.856-recess)
    box(iron,x,base+.286,front+3.17-recess,2*a+1.277,.346,.476)
    box(ink,x,cy,front+.693,w+1.173,h+.343,1.814)
    box(rib,x,cy+1.754,front+1.191,w+3.42,.691,2.371)
    for(const s of hands){
      const u=x+s*(a-.946)
      t.pipe(d.service,[u,cy+1.798,z-.27],[u,cy+1.798,front+2.316],1.103,mid?12:8)
      t.pipe(iron,[u,cy+1.798,front+2.183],[u,cy+1.798,front+2.583],.812,10)
      box(d.feature,u,cy-.281,front+.151,.812,4.379,1.931)
      t.beam(rust,[u,cy+1.739,front+1.616],[u-s*3.749,cy+5.488,z-.613],.463,.571)
      if(!mid)continue
      box(brake,u,cy+.223,front+1.194,.664,1.543,.726)
      box(tone,u,cy+.192,front+1.577,.247,1.228,.135)
      t.pipe(zinc,[u,cy+1.798,front+2.424],[u,cy+1.798,front+2.707],.461,8)
      if(fine)for(let j=-1;j<=1;j++)box(weld,u+s*j*.325,base-.317,front+3.241-recess,.125,.483,.349)
    }
    destination(d,id,x,cy,front+1.613,w,h)
  }else if(d.ice){
    // A projecting double-skinned hood catches meltwater. The air
    // screen is serviced through separate cowlings over each return.
    slab(d,[x,cy+.719,2*a+3.891,6.146,[.359,.359,2.731,2.731]],z-.347,front+2.961,deep,.324,d.lip)
    slab(d,[x,cy+.213,2*a+1.19,4.646,[.521,.521,1.766,1.766]],front+2.729,front+3.532,sleeve,.241)
    pad(d,x,front+1.176,2*a+2.36,6.48,base-.503,base+.447,.869,deep,.194)
    box(sleeve,x,base+.103,front+4.342,2*a+.277,.698,.466)
    for(const s of hands){
      box(amber,x+s*a*.469,base-.493,front+3.293,a*.803,.149,.569)
      const u=x+s*(a+1.259)
      slab(d,[u,cy-.794,2.419,4.147,.395],front-.926,front+2.678,d.lip,.318)
      if(mid)intake(d,u,cy-.593,front+2.675,1.713,2.67,6,sleeve)
      box(cyan,u,cy-2.493,front+2.686,1.226,.157,.162)
    }
    destination(d,id,x,cy,front+3.55,w,h)
  }else{
    // A cantilevered station clock frame on two diagonal tie rods.
    // Keep the exposed service slot above the sign open to daylight.
    pad(d,x,front+1.136-recess*.5,2*a+1.612,6.171-recess,base-.386,base+.507,.792,jasper,.143)
    box(paper,x,base+.072,front+4.132-recess,2*a+.24,.549,.647)
    slab(d,[x,cy,w+1.497,h+.656,.565],z-.381,front+1.272,jasper,.134,paper)
    for(const s of hands){
      const u=x+s*(a-.924)
      box(paper,u,cy+.362,front+.129,1.188,5.796,1.626)
      box(tone,u,cy+.687,front+.872,.294,2.991,.274)
      t.pipe(weld,[u,cy+4.229,z-.31],[u,base+.148,front+3.831-recess],.189,mid?10:6)
      t.pipe(rib,[u,base+.301,front+3.715-recess],[u,base+.642,front+3.411-recess],.297,8)
      if(mid){
        box(ink,u,cy+4.19,z-.153,1.252,1.622,1.349)
        t.pipe(zinc,[u,cy+4.136,z+.334],[u,cy+4.136,z+.755],.421,10)
      }
    }
    destination(d,id,x,cy,front+1.295,w,h)
  }
  // The diffuser projects from the underside of the hood, inside the
  // lift recess on the rear wall and above the open door at the stand.
  const f=front+(d.dry?2.677:3.783)-recess,level=base-(d.dry?.47:d.ice?.535:.324)
  for(const s of hands)box(pearl,x+s*4.369,level,f,7.091,.197,.331)
}

export function standReader(d:Yard,x:number,y:number,z:number,id:string,occupied:boolean){
  const {box}=d
  box(ink,x,y+2.634,z+.245,4.972,3.877,.876)
  box(d.lip,x,y+2.433,z+.676,4.607,3.088,.237)
  box(d.glass,x,y+2.627,z+.793,4.257,2.437,.152)
  destination(d,id,x,y+3.223,z+.861,3.986,.883)
  if(!d.mid)return
  lettering(d,occupied?'BOARDING':'ARRIVALS',x,y+2.377,z+.869,3.512,.475,occupied?amber:cyan)
  box(ink,x,y+1.611,z+.936,3.667,.602,.357)
  for(let k=0;k<5;k++)box(k<3?cyan:d.lip,x-.97+k*.516,y+1.673,z+1.123,.327,.063,.066)
  if(d.fine)placard(d,'PASS',x,y+1.094,z+.783,1.413,.367)
}
