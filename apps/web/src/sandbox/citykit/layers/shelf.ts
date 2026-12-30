import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { drawCityPlacement, type CityAsset } from '../index.ts'

export const benchHeight=.786
const black=metal.elastic(0x1f2528),frame=metal.carbon(0x374247)
const rail=metal.turned(0x938c7b),tray=metal.grit(0x504d46)

// Low-voltage outlet at a protected cable take-up. Put the tool on a
// dry plinth even where the floor is checked plate or an open drain.
export function serviceShelf(w:Works,theme:PortTheme,a:CityAsset,width:number,depth:number){
  const t=w.g,h=benchHeight,v=depth*.5
  const cold=theme==='ice',dry=theme==='badlands'
  const lid=metal.enamel(cold?0x71878c:dry?0x895d46:0x486056)
  const pilot=metal.optic(dry?0x97d9c5:cold?0xffb163:0xf8cf89)
  const u=width*.5-.098,f=v-.031
  t.box(tray,[0,.05,0],[width-.04,.1,depth-.035],.018)
  t.box(frame,[0,.398,-.027],[width-.131,.658,depth-.124],.031)
  t.loft(lid,[[h-.11,v-.046,width*.5-.034,.041],[h-.074,v,width*.5,.06],
    [h-.025,v,width*.5,.06],[h,v-.016,width*.5-.016,.044]],
    [0,0,0],[[0,1,0],[0,0,1],[1,0,0]])
  for(const s of [-1,1]){
    const x=s*u
    t.box(rail,[x,.397,f-.079],[.053,.573,.063],.009)
    t.box(black,[x,.163,f-.049],[.036,.069,.022])
    t.box(black,[x,.606,f-.049],[.036,.069,.022])
  }
  t.box(black,[0,.396,f-.078],[width-.299,.451,.05],.016)
  t.box(lid,[0,.428,f-.043],[width-.367,.351,.036],.011)
  const l=(width-.365)*.5
  if(cold){
    // Insulated blanking flap over the pack outlet.
    t.box(frame,[0,.414,f-.023],[l*1.61,.211,.047],.014)
    t.box(rail,[0,.522,f-.013],[l*1.53,.037,.049],.007)
  }else if(dry){
    // Dust trap slats under a short folded rain lip.
    t.box(black,[0,.398,f-.024],[l*1.67,.201,.018])
    for(let i=0;i<4;i++)t.box(rail,[0,.339+i*.042,f-.013],[l*1.47,.018,.027])
  }else{
    // Recessed cable gland and a turned quarter-lock fitting.
    t.pipe(frame,[0,.389,f-.039],[0,.389,f+.009],.092,12)
    t.pipe(rail,[0,.389,f+.003],[0,.389,f+.021],.063,10)
    t.pipe(black,[0,.389,f+.014],[0,.389,f+.027],.047,10)
  }
  t.box(pilot,[0,.572,f-.021],[l*1.06,.019,.017])
  drawCityPlacement(w,{id:a.id,at:[0,h,0],yaw:0},theme,false)
}
