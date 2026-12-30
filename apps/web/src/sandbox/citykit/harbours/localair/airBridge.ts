import { type Yard, ink, rib, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { cast, slab, weld } from '../../fabric/armour'
import { returnWall } from '../reveal'
import { amber, cyan, hands, pearl, placard } from './airType'
import type { LocalPad } from './locations'

const strake=metal.enamel(0x266459),ivory=metal.ceramic(0xd3d1bf)
const heater=metal.optic(0xf9af67),seal=metal.enamel(0x284458)
const quartz=metal.optic(0x9caca7),felt=metal.grit(0x677577)
const oxide=metal.enamel(0x974529),clamp=metal.turned(0xa46c46)

// Each return is drawn from the inner face towards the middle of the
// gangway. The 6.90 m lateral limit includes clips and reading lights.
function valley(d:Yard,y:number,w:number,dir:number,notice:boolean){
  const {box,t,mid,fine}=d
  box(strake,0,y+2.399,.432,w-.239,.751,1.439)
  box(ivory,0,y+2.732,1.154,w-.326,.158,.242)
  box(ink,0,y+6.744,.72,w-.141,1.857,1.824)
  box(strake,0,y+6.947,1.692,w-.329,1.137,.617)
  box(cyan,0,y+6.405,1.759,w-.674,.171,.376)
  const a=-dir*(w*.5-.544)
  t.beam(ivory,[a,y+2.307,.839],[-a,y+6.41,.839],.527,.737)
  if(!mid)return
  t.beam(weld,[a,y+2.341,1.182],[-a,y+6.444,1.182],.243,.197)
  box(d.lip,a,y+4.173,.494,.326,4.871,1.496)
  if(notice)placard(d,'VALLEY',0,y+6.986,2.003,w*.719,.813)
  if(fine)for(const k of hands)
    t.pipe(zinc,[k*a,y+4.373-k*1.913,1.103],[k*a,y+4.373-k*1.913,1.409],.239,8)
}

function pressure(d:Yard,y:number,w:number,dir:number,notice:boolean){
  const {box,t,mid,fine}=d
  slab(d,[0,y+4.766,w-.083,5.834,.53],-.335,1.446,d.hull,.153)
  slab(d,[0,y+4.334,w-.617,3.691,.794],1.271,1.611,seal,.137)
  slab(d,[0,y+4.351,w-1.05,3.137,.718],1.547,1.702,d.sheen,.048)
  box(seal,0,y+2.451,1.334,w-.491,.934,1.336)
  box(heater,0,y+2.886,1.953,w-.743,.127,.21)
  box(d.lip,0,y+6.928,1.316,w-.297,1.269,1.615)
  box(seal,0,y+6.821,2.088,w-.834,.582,.247)
  box(quartz,0,y+6.935,2.208,w-1.073,.151,.089)
  if(mid)box(zinc,0,y+6.661,2.204,w-1.171,.084,.121)
  if(!mid)return
  t.pipe(weld,[-w*.411,y+2.329,1.968],[w*.411,y+2.329,1.968],.152,fine?10:6)
  if(notice)placard(d,'HEAT',0,y+4.373,1.716,w*.587,.779,amber)
  if(fine)for(const k of hands){
    const u=(w*.5-.398)*k
    for(const a of [3.732,4.416,5.153])box(k===dir?ivory:zinc,u,y+a,1.637,.287,.112,.109)
  }
}

function refinery(d:Yard,y:number,w:number,dir:number,notice:boolean){
  const {t,box,mid,fine}=d
  box(oxide,0,y+2.241,.394,w-.068,.633,1.518)
  box(cast,0,y+6.951,.637,w-.057,1.533,1.741)
  const a=dir*(w*.5-.396)
  t.beam(oxide,[a,y+2.164,.913],[-a,y+6.596,.913],.47,.814)
  box(clamp,0,y+6.328,1.365,w-.237,.438,.746)
  box(amber,0,y+6.317,1.742,w*.648,.137,.127)
  if(!mid)return
  t.beam(weld,[a,y+2.187,1.342],[-a,y+6.619,1.342],.164,.218)
  for(const k of hands){
    const u=(w*.5-.683)*k
    box(rib,u,y+4.392,.276,.727,4.743,1.527)
    t.pipe(clamp,[u,y+4.385-dir*k*1.943,.843],[u,y+4.385-dir*k*1.943,1.547],.417,10)
    if(fine)t.pipe(zinc,[u,y+4.385-dir*k*1.943,1.512],[u,y+4.385-dir*k*1.943,1.772],.217,8)
  }
  if(notice)placard(d,'DOCK',0,y+6.964,1.517,3.421,.936)
}

export function airBridge(d:Yard,p:LocalPad,back:number,end:number,n:number){
  const {x,y}=p,{box,mid,fine}=d
  const pitch=(end-back-1.76)/n,w=end-back
  const bay=d.dry?refinery:d.ice?pressure:valley
  for(let i=0;i<n;i++){
    const u=back+.88+pitch*(i+.5)
    for(const s of hands){
      const wall=returnWall(d,x+s*9.17,u,s<0?1:-1)
      bay(wall,y,pitch,(i%2?-1:1)*s,i%4===1)
    }
    if(d.ice){
      box(d.alum,x,y+7.615,u,14.816,.271,pitch-.078)
      box(ink,x,y+7.499,u,10.766,.101,pitch-.617)
      // The pressure passage has only a 55 mm reveal below the liner.
      // Two protected light slots and a central return grille, flush
      // with the original 7.40 m clear overhead on the moving bridge.
      box(felt,x,y+7.459,u,9.962,.082,pitch-.831)
      for(const s of hands){
        box(i%3?quartz:heater,x+s*3.677,y+7.421,u,.426,.036,pitch-1.043)
        if(mid)box(seal,x+s*2.411,y+7.432,u,1.433,.048,pitch-1.175)
      }
      if(mid)for(let k=-3;k<=3;k++)
        box(k===0?d.lip:rib,x+k*.396,y+7.428,u,.247,.044,pitch-1.091)
      if(fine)for(const s of hands)
        box(zinc,x,y+7.424,u+s*(pitch*.5-.457),9.762,.046,.081)
      if(mid)for(const s of hands)box(seal,x+s*6.217,y+7.463,u,.616,.093,pitch-.356)
    }else if(d.dry){
      box(rib,x,y+7.599,u,15.63,.285,1.112)
      box(pearl,x,y+7.462,u,6.977,.088,.645)
      if(mid)for(const s of hands){
        box(ink,x+s*4.517,y+7.588,u,2.42,.261,pitch-.526)
        if(fine)for(let j=-3;j<=3;j++)
          box(weld,x+s*4.517,y+7.456,u+j*.793,2.112,.091,.318)
      }
    }else{
      box(d.sheen,x,y+7.608,u,9.376,.264,pitch-.126)
      box(ivory,x,y+7.489,u,9.614,.117,.451)
      if(mid)for(const s of hands)box(zinc,x+s*2.314,y+7.48,u,.147,.137,pitch-.41)
    }
  }
  if(d.ice)return
  for(const s of hands){
    const a=x+s*(d.dry?2.347:5.184),z=(end+back)*.5
    box(d.dry?oxide:strake,a,y+7.569,z,1.036,.285,w-.512)
    box(d.dry?amber:pearl,a,y+7.444,z,.417,.076,w-.984)
  }
}
