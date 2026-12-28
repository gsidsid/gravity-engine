import { metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { type Bench, pair, seal, soot, zinc } from '../tenants/workbench'
import type { ReturnLight } from '../tenants/returnsPlan'

const basalt=metal.grit(0x47443d),ochre=metal.grit(0x9a6846)
const enamel=metal.ceramic(0xacc5b8),moss=metal.ceramic(0x38645a)
const red=metal.enamel(0x77382b),ink=metal.carbon(0x26323b)
const bronze=metal.turned(0x925f38),iron=metal.satin(0x6d6963)
const rubber=metal.elastic(0x252727),ash=metal.grit(0x836849)

// Public windows were all delivered on the same carrier. The plinths
// below weather the service line, not a repeated run of cupboard doors.
// Nothing may sit proud of the sill nosing, 76 mm beyond glazing.
export function serviceBase(b:Bench,p:ReturnLight,trim:Coating){
  const {box,ice,dry,fine,lod,wear,bolt}=b
  const d=p.liner-p.glass,w=p.span
  if(p.name==='BATHS'){
    // A local stone upstand contains the condensate drain, with shallow
    // glazed tiles above. Fluted faience, cedar blocks or salt-fired clay.
    const foot=dry?ochre:ice?basalt:ash,body=ice?enamel:dry?ochre:moss
    box(foot,0,.176,d-.005,w-.021,.227,.066)
    box(body,0,.488,d-.013,w-.028,.421,.052)
    box(ice?iron:bronze,0,.278,d+.018,w-.078,.031,.042)
    const drain=ice?w*.137:dry?w*.348:-w*.219
    box(soot,drain,.158,d+.029,.612,.116,.024)
    if(lod){
      for(let j=-3;j<=3;j++)box(ice?zinc:bronze,drain+.075*j,.162,d+.04,.029,.098,.012)
      const n=ice?20:dry?9:14
      for(let i=0;i<n;i++){
        const u=(w-.107)*((i+.5)/n-.5)
        if(ice){
          // Half-round vertical reed over each ceramic bed joint.
          const {t,at}=b
          t.pipe(i%4===0?zinc:enamel,at(u,.289,d+.011),at(u,.68,d+.011),.03,fine?9:6)
        }else if(dry){
          box(i===3||i===7?red:i===8?trim:foot,u,.491,d+.012,(w-.126)/n-.017,.352,.031)
          if(fine&&i%3!==0)wear(u,.637,d+.0275,.269,.037,4,u)
        }else{
          box(i%6===2?trim:moss,u,.49,d+.011,(w-.134)/n-.012,.369,.027)
          if(fine)box(ash,u,.486,d+.025,.019,.337,.018)
        }
      }
    }
  }else if(p.name==='STEAM PRESS'){
    // Only the heat recovery plant needs a low air intake. The rest
    // is an enamel kick rail with sacrificial wood or enamel laths.
    const skin=dry?red:ice?enamel:trim
    const a=-w*.39,l=w*.218
    box(skin,0,.421,d-.004,w-.019,.548,.041)
    box(ice?iron:ash,0,.192,d+.014,w-.084,.056,.061)
    box(ink,a,.448,d+.015,l-.119,.342,.046)
    box(soot,a,.444,d+.033,l-.193,.279,.023)
    const m=lod?(ice?6:dry?4:5):2
    for(let i=0;i<m;i++){
      const v=.338+.216*i/(m-1)
      box(ice?iron:dry?bronze:trim,a,v,d+.047,l-.267,.031,.032)
    }
    const width=w-l-.111
    if(ice){
      box(zinc,l*.5,.542,d+.017,width,.079,.024)
      box(rubber,l*.5,.52,d+.034,width-.032,.036,.037)
    }else if(dry){
      box(bronze,l*.5,.343,d+.022,width,.097,.04)
      if(lod)for(let i=0;i<4;i++){
        const u=l*.5+width*(i/4-.382)
        box(red,u,.473,d+.021,.182,.377,.022)
        box(ink,u,.345,d+.032,.128,.106,.035)
      }
    }else{
      for(const v of [.336,.638])box(ash,l*.5,v,d+.023,width,.062,.047)
    }
    if(lod){
      const n=dry?7:ice?4:6
      for(let i=1;i<n;i++){
        const u=l*.5+width*(i/n-.5)
        box(ice?zinc:ink,u,.452,d+.018,.017,.438,.019)
      }
      for(const s of pair)bolt(a+s*(l*.5-.085),.452,d+.038,.013)
      wear(l*.5,.194,d+.0445,width-.134,.019,17,l)
    }
  }else if(p.name==='TOOL HIRE'){
    // Hoists occasionally return on wheels. A continuous impact bar
    // takes the hit. Tyre buffers sit on separate replaceable cheeks.
    const rail=dry?red:ice?trim:ink
    box(rail,0,.437,d-.007,w-.012,.487,.036)
    box(ice?zinc:dry?ink:iron,0,.418,d+.016,w-.037,.142,.041)
    box(rubber,0,.417,d+.04,w-.052,.097,.034)
    const corners=ice?[-.431,-.23,.247,.436]:dry?[-.399,-.084,.413]:[-.467,-.344,.357,.471]
    for(const v of corners){
      const u=v*w
      box(rail,u,.396,d+.021,.219,.563,.043)
      box(zinc,u,.418,d+.045,.176,.493,.031)
      box(seal,u,.408,d+.062,.128,.291,.022)
      if(!lod)continue
      for(const s of pair)bolt(u,.411+s*.192,d+.0605,.013)
    }
    if(lod){
      for(const v of [.242,.621])box(rail,0,v,d+.017,w-.157,.037,.029)
      const x=ice?.063*w:dry?-.285*w:.205*w
      box(soot,x,.594,d+.033,.87,.095,.024)
      for(let i=0;i<3;i++)box(i===1?iron:b.accent,x-.224+.224*i,.592,d+.047,.173,.038,.014)
      wear(0,.471,d+.0365,w-.261,.026,29,w)
    }
  }
}
