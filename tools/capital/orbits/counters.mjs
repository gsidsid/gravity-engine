import { Works, library } from '../terrace/load.mjs'
import { examine, capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { inventory } = await library('../urban/fittings.ts')
const { forecourt } = await library('layers/forecourt.ts')
for(const theme of ['alpine','ice','badlands']) {
  const { entries } = inventory(theme)
  const totals = {draws:0,shops:0,kiosks:0,cost:0,low:1,high:0}
  const forms = new Set()
  for (const p of entries.values()) for(const near of [false,true]) {
    const w=new Works(),parts=capture(w)
    forecourt(w,theme,p,near)
    if(!w.g.idx.length) continue
    if(!p.floor||p.stock||!p.shop&&!p.id.startsWith('kiosk-')) throw Error(p.id+' ineligible')
    const ps=parts()
    const lower=p.depth/2,nearZ=p.depth/2+p.clear[2],limit=p.width/2+p.clear[0]
    if(ps.some(({low:[x,y,z],high:[u,h,v]})=>y<0||h>.018||v>nearZ||u>limit||x< -limit||z< -lower||
       (z<lower+.001 && x<p.width*.5+.001 && u> -p.width*.5-.001))) throw Error(p.id+' fit')
    const conflicts=skins(w.g,ps)
    if(conflicts.length||islands(w.g,ps).length) throw Error(p.id+' contact '+conflicts)
    if(theme==='ice' && !(w.heated?.[0][0]===0&&w.heated[0][1]===w.g.pos.length/3)) throw Error('unheated tray')
    const result=examine({width:2*limit,depth:2*nearZ,height:.018,placement:{mount:'floor'},
      draw:(s,t,b)=>forecourt(s,t,p,b)},theme,near)
    if(result.issues.length)throw Error(p.id+' '+result.issues)
    totals.draws++
    if(near)totals[p.shop?'shops':'kiosks']++
    forms.add(result.shape)
    totals.cost=Math.max(totals.cost,result.triangles)
    totals.low=Math.min(totals.low,result.low[1])
    totals.high=Math.max(totals.high,result.high[1])
  }
  console.log(theme,totals,'unique fitments',forms.size)
  if(!totals.shops||!totals.kiosks) throw Error('missing tenant types')
  for(const near of [false,true]){
    const p=entries.get('shopfront-relay-service'),w=new Works()
    p.build(w,near)
    const n=w.g.pos.length/3
    if(!w.lamps.length || theme==='ice'&&!(w.heated?.length>=3 && w.heated[0][0]===0))throw Error('relay plant offline')
    if(theme==='ice')for(let i=0;i<n;i++){
      const [x,y,z]=w.g.pos.slice(3*i,3*i+3)
      if(y>.086 && y<.105 && z<1.81 && Math.abs(x)<2.41 && w.g.norm[3*i+1]>.70 &&
        !w.heated.some(([a,b])=>i>=a&&i<b)) throw Error('Cold tread at '+[x,y,z])
    }
    forecourt(w,theme,p,near)
    console.log(theme,+near,'relay',w.g.idx.length/3,'lamps',w.lamps.length,'deiced',w.heated?.length||0)
    if(theme==='ice' && w.heated.at(-1)[0]!==n)throw Error('heating ranges')
  }
}
