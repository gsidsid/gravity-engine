import { eaveLeg } from '../fitout/eaveLeg'
import { eaveApron } from '../fitout/eaveApron'
import { tile } from '../../port/kit'
import { tenancy } from '../merchants/trades/plan'
import { Z } from '../../vessel/geometry'
import { type Yard, sides, ink, rib, zinc } from '../../urban/admiralty/works'
import { marketBay, marketCase } from '../fitout/supportsMarket.ts'
import { intake, pad, screw } from '../fabric/armour'
import { amber, oxide, shoe, slate, warm } from './lockwork'

// Residential wings keep the civic lockers and transit fare dispensers.
function municipal(d:Yard,x:number,mail:boolean,s:number,span:number) {
  const {box,fine}=d
  const w=Math.min(span-.7,mail?5.224:4.834)
  if(mail){
    const shade=d.lip,stock=d.service
    box(rib,x,1.573,.696,w,3.146,1.198)
    const n=fine?8:5
    const pitch=(w-.136)/n
    for(let i=0;i<n;i++){
      const a=x+pitch*(i-(n-1)/2)
      const rows=fine?2+(i%3):2
      const h=2.687/rows
      for(let j=0;j<rows;j++){
        const y=.219+h*(j+.5)
        box((j+i)%4===2?shade:stock,a,y,1.347,pitch-.032,h-.035,.17)
        if(!fine)continue
        box(slate,a+s*.146,y-.079,1.437,.128,.169,.038)
        box((i+j)%3?d.lip:amber,a+s*.147,y-.041,1.459,.074,.021,.017)
        box(ink,a-.063*s,y+h*.259,1.432,.271,.034,.018)
      }
    }
    box(warm,x,3.021,1.289,w-.272,.048,.071)
    return
  }
  box(rib,x,1.579,.336,w,3.158,.548)
  box(warm,x,2.823,.632,w-.131,.041,.161)
  for(const a of sides){
    const u=x+a*.947
    pad(d,u,.874,1.341,.977,.018,1.129,.073,d.hull,.018)
    box(slate,u,1.673,.873,1.113,1.246,.445)
    box(ink,u,1.816,1.113,.858,.731,.102)
    box(d.lip,u,1.268,1.145,.974,.228,.221)
    box(ink,u,1.263,1.253,.496,.117,.042)
    box(a>0?amber:warm,u,1.349,1.259,.421,.019,.033)
    if(fine) {
      box(rib,u,1.601,1.161,.781,.038,.031)
      box(d.service,u,.817,1.35,.536,.115,.115)
      box(ink,u,.835,1.404,.401,.048,.042)
    }
  }
}

// One bay carries the open counter. Fixed glazing and maintenance
// shutters behind it continue to the host's existing end pier.
function returns(d:Yard,s:number,a:number,b:number,line:string,index:number) {
  const {box,fine}=d
  const n=Math.max(1,Math.round((b-a)/(line==='greenhouse'?3.817:5.131)))
  const pitch=(b-a)/n
  for(let i=0;i<n;i++){
    const x=s*(a+pitch*(i+.5))
    const serviceBay=(i+index+(s===1?1:0))%4===0
    const u=pitch*.5
    box(d.spine,x,.446,.482,pitch-.033,.881,.964)
    box(rib,x,4.208,.335,pitch-.042,1.701,.742)
    if(serviceBay){
      intake(d,x,2.438,.182,pitch-.442,2.486,9,d.service)
      box(ink,x,1.284,.144,pitch-.181,.192,.211)
    } else {
      const w=u-.128
      d.g.sheet(tile.glazing,d.dry?0x746859:d.ice?0x778895:0x526d71,
        [[x-w,3.658,.153],[x+w,3.658,.153],[x+w,.751,.153],[x-w,.751,.153]],Z)
      box(zinc,x,2.073,.164,.121,2.926,.14)
      box(d.lip,x,3.232,.164,pitch-.249,.093,.216)
      if(fine)for(const q of sides)box(rib,x+q*pitch*.223,2.124,.151,.068,2.966,.118)
    }
    const v=x+s*(u-.204)
    box(index%2?d.lip:d.hull,v,2.529,.58,.347,4.975,1.339)
    box(d.lip,v,1.186,1.236,.139,1.731,.076)
    if(fine) {
      for(let j=0;j<4;j++)box(d.service,x,3.729+j*.18,.724,pitch-.611,.089,.107)
      box(index%2?warm:oxide,x,4.663,.718,pitch-.717,.058,.131)
    }
    eaveApron(d,s,x,pitch,serviceBay)
  }
}

export function shopline(d:Yard,s:number,u:number,word:string,index:number,line:string) {
  const {box,fine}=d
  eaveLeg(d.g,d.ice?'ice':d.dry?'badlands':'alpine',index,s,u,.1295,fine)
  const p=tenancy(d.ice?'ice':d.dry?'badlands':'alpine',index,s)
  if(p){
    const far=p.start+p.w,span=u-far
    box(slate,s*(far+span*.5),2.531,-.021,span,5.062,.301)
    const inner=p.start-entryEdge
    box(slate,s*(entryEdge+inner*.5),2.531,-.021,inner,5.062,.301)
    returns(d,s,far+.184,p.end,line,index)
    return
  }
  const bay=marketBay(d.ice?'ice':d.dry?'badlands':'alpine',s,u,word)
  const {role,start,end,w,x}=bay
  const leg=w*.5-.293
  const depth=role==='post'?1.223:d.dry?1.986:1.49
  const width=u-entryEdge
  box(slate,s*(entryEdge+width*.5),2.531,-.021,width,5.062,.301)
  returns(d,s,start+w+.184,end,line,index)
  municipal(d,x,role==='post',s,w-.888)
  for(const q of sides){
    const a=x+leg*q
    pad(d,a,depth*.5,.432,depth+.117,0,4.798,.068,d.hull,.027)
    shoe(d,a,depth+.0585,.447)
    if(fine) {
      box(d.service,a,1.92,depth+.077,.274,2.707,.082)
      for(let j=0;j<3;j++)screw(d,a,1.057+j*.486,depth+.117,.016)
    }
  }
  marketCase(d,bay)
}
const entryEdge=4.452
