import { feeder } from '../streetside/feeder.ts'
import { type V } from '../../vessel/geometry'
import { type Outline, compensate, amber, bronze, grey, ink, iron, rubber, signs, soot, stop, tarmac, weathered } from './outline.ts'

export type UtilityProfile='supply'|'link'|'service'|'case'|'cradle'|'skip'

// One continuous square-section insulated conductor. Construct the
// joins directly, without tiny open gaps or overlapping caps at bends.
function span(a:Outline,z:number,y:number,sag:number){
  const r=.011
  const knots=(x:number):V[]=>{
    const height=y-sag*(1-x*x)
    return [[.431*x,height-r,z-r],[.431*x,height-r,z+r],[.431*x,height+r,z+r],[.431*x,height+r,z-r]]
  }
  const hints:V[]=[[0,-1,0],[0,0,1],[0,1,0],[0,0,-1]]
  let last=knots(-1)
  for(let j=1;j<=7;j++) {
    const next=knots(j/3.5-1)
    for(let i=0;i<4;i++){
      const k=(i+1)%4
      a.g.face([last[i],last[k],next[k],next[i]],rubber,hints[i])
    }
    last=next
  }
}

function supply(a:Outline) {
  const {ice,dust,bar,pier,glow,housing,deck}=a
  for(const s of signs) {
    const x=.431*s
    pier(tarmac,x,0,-.014,.114,.167,.621,.043,.091,.461)
    bar(iron,x,.543,-.053,.039,.891,.169)
    const y=dust?.941:ice?.909:.948
    bar(weathered,x,y,.001,.074,.067,.912)
    if(s<0) {
      const u=.287*s
      pier(housing,u,0,-.007,.157,.276,.866,.062,.163,.758)
      bar(ink,u,.127,.399,.124,.16,.081)
      bar(glow,u,.158,.441,.061,.036,.027)
      bar(iron,.36*s,.182,-.067,.113,.068,.266)
    }
    if(ice)deck(grey,x,.971,-.011,.098,.032,.926,-.054)
    if(dust)bar(bronze,x,.446,-.014,.069,.186,.353)
  }
  const h=dust?.951:ice?.922:.947
  const sag=ice?.159:dust?.283:.239
  for(const z of [-.199,.241])span(a,z,h,sag)
}

function service(a:Outline) {
  const {ice,dust,p,bar,pier,cast,deck,duct,housing,glow}=a
  pier(ink,0,0,0,.926,.151,.849,.072)
  cast(housing,-.14,.397,.015,.594,.594,.796,.112)
  bar(rubber,-.129,.456,.427,.431,.196,.067)
  bar(glow,-.183,.479,.461,.251,.043,.027)
  if(ice) {
    cast(p.rib,.246,.464,-.019,.316,.704,.633,.085)
    deck(iron,.034,.916,-.041,.811,.091,.756,-.104,.862)
  }else if(dust) {
    duct(soot,.257,.124,-.069,.523,.196,.137)
    bar(iron,.276,.778,-.092,.127,.318,.27)
    bar(bronze,.063,.906,-.094,.583,.091,.23)
  }else {
    duct(iron,.252,.149,-.236,.819,.112,.072,10)
    deck(weathered,-.011,.727,-.018,.831,.083,.772,-.044,.741)
  }
}

function cradle(a:Outline) {
  const {ice,dust,bar,pier,deck,brace,housing}=a
  pier(iron,0,0,.026,.948,.131,.834,.091)
  bar(housing,.126,.167,-.041,.536,.192,.742)
  for(const s of signs){
    const z=s*.274
    if(dust) {
      brace(bronze,[.26,.146,z],[-.137,.876,z],.081,.069)
      brace(iron,[-.284,.13,z],[-.139,.864,z],.061,.045)
    }else if(ice) {
      bar(grey,.286,.489,z,.136,.818,.093)
      brace(iron,[-.411,.089,z],[.279,.705,z],.079,.049)
    }else{
      brace(housing,[.323,.144,z],[-.338,.767,z],.078,.063)
      brace(iron,[.339,.776,z+.066],[-.338,.117,z+.066],.073,.059)
    }
  }
  deck(ice?grey:dust?bronze:iron,-.017,.784,-.012,.958,.099,.873,.003)
  bar(ink,-.018,.878,-.238,.892,.159,.316)
  bar(amber,.353,.919,-.069,.084,.044,.023)
  bar(stop,-.349,.919,-.069,.082,.044,.023)
}

function load(a:Outline,skip:boolean){
  const {bar,pier,deck,ice,dust,housing}=a
  const top=skip?.778:ice?.853:.809
  for(const s of signs)bar(ink,s*.302,.064,-.011,.112,.128,.763)
  pier(skip?soot:housing,0,.079,-.02,.747,top-.079,.689,.06,.928,.839,.037)
  if(skip) {
    const lip=ice?grey:dust?bronze:iron
    bar(ink,0,.781,.003,.771,.046,.681)
    for(const s of signs) {
      bar(lip,s*.422,.829,.023,.103,.167,.866)
      bar(lip,0,.82,s*.384+.018,.768,.137,.094)
    }
    if(ice)deck(grey,-.019,.932,-.043,.859,.062,.687,-.038)
    else if(dust)bar(tarmac,-.156,.819,.021,.411,.288,.329)
    else bar(weathered,.212,.822,-.056,.247,.227,.416)
  } else {
    deck(ice?grey:dust?soot:iron,0,top+.027,.004,.941,.118,.894,.012,.97)
    for(const s of signs){
      const x=s*(ice?.327:dust?.173:.244)
      bar(ink,x,top*.666,.44,.067,top*.718,.063)
    }
    bar(weathered,-.043,.698,.436,.212,.079,.053)
  }
}

export function utilities(a:Outline,kind:UtilityProfile) {
  switch(kind){
    case 'supply':
      // This family has exactly one inventory gauge. Restore it on
      // placement without moving the service panel or duplicating it.
      return compensate(a,[0,0,0],[1/10.608,1/6.62,1/1.58],()=>feeder(a,0))
    case 'link':return supply(a)
    case 'service':return service(a)
    case 'cradle':return cradle(a)
    case 'case':
    case 'skip':return load(a,kind==='skip')
  }
}
