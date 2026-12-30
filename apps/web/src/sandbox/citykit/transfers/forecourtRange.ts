// The inspection versions of the tug, portable air bench and shore
// reel each have hundreds of small fittings. Keep their load, wheel
// positions and actual power faces in the two longer-range batches.
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { ink, rib, sides, yard, type Yard } from '../../urban/admiralty/works'
import { safety, weld } from '../fabric/armour'
import { palette } from '../asset'
import { linkHeight } from '../mobility/connector'
import { bronze, frost, slip } from './finishes'

function tractor(d:Yard) {
  const {box,t,mid,ice,dry}=d,m=palette(d.theme)
  const bed=dry?.803:ice?.688:.667
  box(rib,0,.39,0,1.074,.376,2.337)
  box(m.panel,0,bed-.124,-.018,1.481,.248,2.517,.088)
  box(m.frame,0,.627,-1.179,.726,.542,.293)
  t.pipe(ink,[0,linkHeight,-1.47],[0,linkHeight,-1.267],.138,10)
  box(m.accent,0,bed+.16,.972,1.319,.426,.689,.079)
  // Seat the drawbar on the chassis below the desert tug's taller
  // working deck. Its pin stays at the surveyed 496 mm coupling height.
  box(ink,0,.496,1.237,.397,.158,.315)
  for(const s of sides){
    box(m.glow,s*.478,bed+.168,1.317,.234,.093,.064)
    if(ice){
      box(ink,s*.636,.267,0,.354,.534,2.312,.133)
      box(m.frame,s*.782,.253,.012,.103,.263,1.934)
      if(mid)for(let j=-2;j<=2;j++)
        t.pipe(weld,[s*.798,.23,.417*j],[s*.847,.23,.417*j],.172,8)
    }else{
      const r=dry?.327:.259,a=dry?.636:.597,k=dry?.142:.107
      for(const z of dry?[-.862,-.112,.783]:[-.842,.804]){
        t.pipe(ink,[s*(a-k),r,z],[s*(a+k),r,z],r,mid?12:8)
        if(mid)t.pipe(m.trim,[s*a,r,z],[s*(a+k+.025),r,z],r*.493,8)
      }
    }
  }
  if(ice){
    box(m.frame,0,1.192,-.423,1.282,1.129,1.44,.169)
    box(m.panel,0,1.269,-.494,1.431,.836,1.236,.099)
    box(m.trim,0,1.771,-.462,1.173,.17,1.193,.071)
  }else if(dry){
    for(const s of sides){
      const u=s*.315
      box(rib,u,.888,-.316,.398,.279,1.201)
      t.pipe(s>0?frost:m.panel,[u,1.188,-1.09],[u,1.188,.431],.298,mid?12:8)
      box(m.frame,s*.694,1.171,-.334,.08,.902,.184)
    }
    box(slip,0,1.647,-.345,1.515,.119,1.632,.042)
  }else{
    box(rib,0,.765,-.227,1.166,.258,1.478)
    t.band(bronze,[0,1.266,-.303],-.681,.681,.439,.097,.033,mid?16:8)
    for(const s of sides)
      box(m.frame,s*.716,.964,-.291,.085,.676,1.017)
  }
  box(m.trim,0,bed+.571,.889,.078,.586,.132)
  box(ink,0,bed+.826,.887,.643,.109,.145)
}

function rectifier(d:Yard){
  const {box,t,mid,ice,dry}=d,m=palette(d.theme)
  box(ink,0,.076,-.109,.966,.152,.736)
  box(m.frame,0,.698,-.084,.602,1.276,.539,.076)
  box(m.panel,0,.772,.188,.553,.491,.325,.066)
  t.pipe(rib,[0,linkHeight,.311],[0,linkHeight,.52],.136,10)
  if(ice){
    box(m.panel,0,1.49,-.04,.973,1.009,.747,.101)
    box(m.signal,0,1.528,.345,.587,.091,.086)
    if(mid)for(let i=-2;i<=2;i++)box(rib,.143*i,1.247,.339,.091,.224,.071)
  }else{
    const y=dry?1.431:1.553
    t.band(dry?m.accent:ink,[0,y,-.062],-.389,.389,.379,.078,.034,mid?16:8)
    t.pipe(m.trim,[-.487,y,-.062],[.492,y,-.062],.093,8)
    for(const s of sides) {
      box(m.frame,s*.398,y-.31,-.061,.127,.879,.195)
      box(m.trim,s*.304,y-.585,-.067,.282,.186,.213)
      if(mid)t.band(weld,[0,y,-.062],s*.341-.038,s*.341+.038,.411,.269,.021,12)
    }
    box(m.signal,0,1.029,.186,.416,.079,.126)
  }
}

function airBench(d:Yard){
  const {t,box,mid}=d,m=palette(d.theme)
  if(d.ice)for(const s of sides)box(ink,s*.283,.092,0,.142,.184,.798)
  else for(const s of sides)t.pipe(ink,[s*.27,.145,-.153],[s*.411,.145,-.153],.145,8)
  box(rib,0,.213,-.024,.663,.212,.516)
  t.pipe(m.accent,[-.409,.399,-.082],[.407,.399,-.082],.191,mid?12:8)
  box(m.frame,.168,.663,.011,.274,.531,.384,.044)
  t.band(ink,[-.158,.574,.125],-.162,.148,.244,.043,.017,mid?12:8)
  box(safety,.081,.914,.032,.47,.136,.276)
  if(mid)for(const s of sides)t.pipe(frost,[.083+.122*s,.91,.17],[.083+.122*s,.91,.209],.075,8)
}

export function serviceItem(w:Works,theme:PortTheme,lod:number,role:'tug'|'shore'|'air') {
  const d=yard(w,theme,lod)
  if(role==='tug')tractor(d)
  else if(role==='shore')rectifier(d)
  else airBench(d)
}
