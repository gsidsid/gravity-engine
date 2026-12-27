// Stock and fittings used by the three elevated walks. All bearing pins
// below are dimensioned from the outer cheek, independent of frame depth.
import { type Axes,type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Job,signs } from './fabrication.ts'
import { at,cast,dark,gun,nickel,rivet,screw,steel } from '../mobility/machining.ts'
import { yard } from '../mobility/coachwork.ts'
import { chip,fretting } from '../mobility/yardwear.ts'

export const fir=metal.grit(0x695343),pitch=metal.grit(0x45362e),green=metal.enamel(0x354643)
export const basalt=metal.grit(0x50504d),bronze=metal.satin(0x836746),verdigris=metal.satin(0x4e635c)
export const salt=metal.ceramic(0x929892),blue=metal.enamel(0x50636f),silver=metal.satin(0x69777d)
export const glass=metal.glass(0x1a303e),frost=metal.ceramic(0xb4b7ac)
export const fired=metal.grit(0x635145),iron=metal.satin(0x724c38),scale=metal.grit(0x533931)
export const kiln=metal.enamel(0x934531),sand=metal.grit(0x8d6b49),wire=metal.cord(0x343130)
export const caution=metal.enamel(0xbc7e38),marker=metal.optic(0xe76c3d)

export function pin(job:Job,p:V,b:Axes,r:number) {
  const {g,fine}=job,n=fine?16:9
  g.band(gun,p,-.27*r,.087*r,r,.46*r,.057*r,n,b)
  g.band(nickel,p,-.16*r,.144*r,.752*r,.433*r,.021*r,n,b)
  g.band(steel,p,-.287*r,.213*r,.531*r,0,.045*r,8,b)
  if(!fine)return
  screw(job,at(p,b,0,0,.213*r),b,.43*r,dark)
  for(const s of signs)rivet(job,at(p,b,s*.836*r,0,.087*r),b,.077*r,cast)
}

// Street-facing lights have a ribbed cage and a recessed lens behind
// the two returns. Their long edge follows the local horizontal axis.
export function stripLight(job:Job,p:V,b:Axes,w:number) {
  const {g,m,fine}=job,a=yard(job.w,job.theme,fine)
  g.box(gun,p,[.084,w,.146],.017,b)
  g.box(dark,at(p,b,0,0,.051),[.025,w-.053,.118],.007,b)
  g.box(m.glow,at(p,b,0,0,.064),[.027,w-.13,.061],.006,b)
  for(const s of signs) {
    g.box(cast,at(p,b,0,s*.055,.066),[.046,w-.097,.012],0,b)
    if(fine)screw(job,at(p,b,s*(w*.5-.046),0,.064),b,.024)
  }
  const n=Math.ceil(w/.184)
  for(let j=1;j<n;j++)g.box(steel,at(p,b,w*(j/n-.5),0,.085),[.019,.012,.115],0,b)
  if(fine){
    fretting(a,at(p,b,.104*w,.054,.089),b,.47*w,.008,7,132)
    chip(a,at(p,b,-.173*w,-.055,.089),b,.119*w,.009,373)
  }
}
