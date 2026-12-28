import { metal } from '../../port/metalwork'
import { X, Y, Z } from '../../vessel/geometry'
import { type Patch, concrete, cord, edging, felt, mortar, sheet, sides, trench } from './vergeKit.ts'
import { mark, print, spruce, slate, midnight, tannin } from './noticePaper.ts'
import { bolt, chalk, heading, iron, light, nickel, pine, rearKit, runoff } from './noticeHardware.ts'
import { wallPaper } from './noticePrint.ts'
import { yardNotice } from './noticeYard.ts'

const enamel=metal.enamel(0x486461),rail=metal.satin(0x677978),drain=metal.turned(0xa1835b)
const fibre=metal.grit(0x8f8a77)

// A high-water curb, two stanchions and a replaceable, recessed
// posting surface. The copper leader runs down the lower end of the
// gutter. Its cleanout is accessible above the spray band.
function waterNotice(p:Patch){
  const {t,box,fine,edition}=p
  const hand=edition===1?-1:1
  const heel=edition===0?.173:edition===1?.139:.211
  t.loft(mortar,[
    [0,.352,1.516,.097],[heel-.043,.352,1.516,.097],[heel,.315,1.479,.087],
  ],[0,0,-.008],[Y,Z,X])
  box(concrete,0,(heel+.597)*.5,-.022,2.936,.628-heel,.502)
  box(enamel,0,.562,.169,2.821,.099,.253)
  box(iron,0,1.313,-.049,2.704,1.548,.212)
  box(edition===2?slate:fibre,0,1.317,.066,2.644,1.471,.067)
  wallPaper(p,0,1.326,.0995,2.522,1.335)
  rearKit(p,0,-.155,2.728,2.006)
  for(const s of sides){
    const x=s*1.391
    const leader=s===hand
    box(pine,x,1.315,-.062,.216,2.351,.442)
    box(chalk,x,1.373,.173,.209,2.071,.147)
    box(iron,x,.389,.146,.226,.446,.237)
    box(sheet,x,.578,.178,.241,.073,.238)
    box(rail,x,2.275,.092,.273,.365,.412)
    if(leader){
      t.pipe(drain,[x,.442,.264],[x,2.289,.264],.054,fine?10:6)
      box(pine,x,.489,.268,.189,.26,.204)
      if(fine){
        for(const y of [.682,1.36,2.036]){
          box(iron,x,y,.211,.154,.072,.191)
          t.pipe(nickel,[x,y-.031,.264],[x,y+.034,.264],.067,8)
        }
        t.pipe(iron,[x,.475,.344],[x,.475,.393],.069,9)
        bolt(p,x,.475,.388,.039)
      }
    }else{
      box(rail,x,1.478,.232,.137,1.431,.096)
      if(fine){
        box(felt,x,1.558,.275,.091,.417,.057)
        box(steel,x,1.672,.298,.061,.108,.019)
        for(const y of [.847,1.235,1.982])bolt(p,x,y,.281,.021)
      }
    }
    if(!fine)continue
    box(sheet,x,2.317,.241,.164,.179,.149)
    for(const y of [.284,2.301])bolt(p,x,y,y<1?.267:.318,.022)
    box(mortar,x,.163,-.133,.259,.192,.385)
    bolt(p,x,.215,-.326,.018,true)
    bolt(p,x,.215,.264,.018)
  }
  box(trench,0,2.268,-.046,2.768,.431,.333)
  heading(p,0,2.292,.171,2.596)
  // A drip channel, weather ledge and a separate light tray. Neither
  // the rain hood nor the lettering masks the upper edge of a notice.
  box(pine,0,2.487,.011,3.057,.123,.746)
  box(rail,0,2.55,.007,3.096,.092,.777)
  box(nickel,0,2.483,.391,3.002,.119,.052)
  box(iron,0,2.078,.137,2.694,.079,.349)
  light(p,hand*.291,2.044,.278,1.397)
  if(edition===2)mark(print(p,-.167,.363,.229,1.056,.266,-.043))
  if(!fine)return
  for(const s of sides){
    box(chalk,s*1.276,1.343,.114,.043,1.389,.064)
    t.pipe(cord,[s*1.32,.669,.147],[s*1.32,2.025,.147],.019,6)
    box(edging,s*1.32,1.917,.141,.053,.071,.083)
    const x=s*1.056
    box(pine,x,2.095,.231,.167,.137,.205)
    bolt(p,x,2.079,.33,.024)
    box(spruce,s*1.424,2.541,-.137,.108,.139,.472)
    runoff(p,s*.948,(heel+.526)*.5,.229,.657,.477-heel,8,s<0?61:121)
    for(let i=0;i<5;i++){
      const x=s*(.697+i*.103)
      box(rail,x,.546,.29,.004,.041,.026)
    }
  }
  for(let j=0;j<4;j++){
    const x=-1.187+j*.783
    box(trench,x,2.557,.042,.032,.107,.682)
    box(rail,x,2.588,.041,.046,.044,.693)
  }
  const docket=print(p,-hand*.94,.788,.115,.479,.139,-.051)
  docket.die([[-.5,.5],[.5,.5],[.5,-.5],[-.5,-.5]],tannin,.009,-.019)
  docket.type('R-0'+(edition+2),0,0,.729,.429,midnight,true,.0118)
}
const steel=metal.satin(0xc1c0ac)

export function notice(p:Patch){
  if(p.ice)return
  if(p.dry)yardNotice(p)
  else waterNotice(p)
}

