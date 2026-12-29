// Match every installed sheet to the extrusions of the corresponding
// street and passage windows. Include off-axis city lots at flight scale.
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {address}=await library('../urban/fronts/site.ts')
const {passageGlass,shopCasement}=await library('glazing/passageCase.ts')
const {shopDepth,upstand}=await library('fitout/refectoryKit.ts')
const {packLights}=await library('tenants/returnsFilm.ts')
const {cross,sub,dot}=await library('../vessel/geometry.ts')
const issues=[]
const {abs,cos,sin,hypot}=Math
const at=(buf,i)=>Array.from(buf.slice(3*i,3*i+3))
const themes=(process.env.THEMES||'alpine,ice,badlands').split(',')
let rooms=0,frames=0,panes=0,checked=0,largest=0
for(const theme of themes)for(let id=0;id<12;id++){
  const b=address(new Works(),theme,id,2),lots=[]
  for(const hand of [-1,1])for(const inner of [false,true]){
    const unit=(inner?b.plan.hall:b.plan.street)[hand<0?0:1]
    if(!shopDepth(...unit))continue
    const w=inner?b.front-b.back:b.edge-b.side
    const work=new Works(),end=capture(work)
    const centre=-hand*w*.174,width=Math.min(11.81,w*.396),low=upstand(...unit)
    shopCasement(address(work,theme,id,2),centre,width,low,unit)
    const cuts=end(),{g}=work
    const key=[theme,id+90,unit[0]].join('/')
    for(const p of skins(g,cuts).slice(0,6))issues.push([key,'overlap',p])
    // Each separate subassembly must terminate at the installed head
    // or bed directly on the metal threshold (top at low + .0065).
    for(const group of islands(g,cuts))
      if(!group.some(p=>p.low[1]<=low+.007||p.high[1]>=3.19))
        issues.push([key,'loose',group.length,group[0].low])
    for(let i=0;i<g.idx.length;i+=3){
      const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(j=>at(g.pos,j)),n=cross(sub(b,a),sub(c,a))
      const area=hypot(...n)
      if(!(area>1e-12)||ids.some(j=>dot(n,at(g.norm,j))>-.38*area))issues.push([key,'wind',a])
      if([a,b,c].some(([x,y,z])=>abs(x-centre)>width/2-.0899||z<-.022||z>.201||y<low-.01||y>3.29))
        issues.push([key,'reveal',a])
    }
    const posts=cuts.filter(p=>p.high[1]-p.low[1]>2.1&&p.low[2]<-.014)
      .map(p=>(p.high[0]+p.low[0])*.5-centre)
    lots.push({hand,inner,centre,width,low,posts,key})
    rooms++
    frames+=g.idx.length/3
  }
  for(const angle of [0,-Math.PI/2,Math.PI,.386,2.097]){
    const c=cos(angle),s=sin(angle)
    const m=Float32Array.of(c,0,-s,0,0,1,0,0,s,0,c,0,3179.56,379.8,-2571.98,1)
    const list=[]
    passageGlass({set:(panel,x,y,z,c,s)=>list.push({panel,x,y,z,c,s})},m,id)
    if(list.length!==lots.length)issues.push([theme,id,'units',list.length,lots.length])
    for(let j=0;j<list.length;j++){
      const {hand,inner,centre,width,low,posts,key}=lots[j]
      const {p,axis,spec,index}=packLights([list[j]],1,theme)
      const worldX=inner?hand*(b.side+.014):hand*(b.edge+b.side)*.5+centre
      const worldZ=inner?(b.front+b.back)*.5+hand*centre:b.front-.014
      const bars=[-width/2+.0715,...posts,width/2-.0715]
      if(index.length!==6*(bars.length-1))issues.push([key,'bars',bars,index.length])
      for(let i=0;i<p.length/3;i++){
        const [x,y,z]=at(p,i),[nx,ny,nz]=at(axis,i)
        const dx=c*(x-m[12])-s*(z-m[14])-worldX,dz=s*(x-m[12])+c*(z-m[14])-worldZ
        const u=inner?dz*hand:dx,v=inner?-hand*dx:dz
        const right=i%4===1||i%4===2
        const a=bars[Math.floor(i/4)+Number(right)]+(right?-.019:.019)
        const nh=inner?-hand*(nx*c-nz*s):nx*s+nz*c
        const error=hypot(a-u,v,y-m[13]-(i%4<2?low+.011:3.194))
        largest=Math.max(largest,error)
        if(!(nh>.9999&&error<.00032&&spec[i*4]>1.15&&spec[i*4+1]>2.8))issues.push([key,'seal',i,error,nh,a,u])
        checked++
      }
      for(let i=0;i<index.length;i+=3){
        const [a,b,c0]=[...index.slice(i,i+3)].map(j=>at(p,j))
        if(!(dot(cross(sub(b,a),sub(c0,a)),at(axis,index[i]))<-.2))issues.push([key,'pane winding'])
      }
      panes+=index.length/6
    }
  }
}
console.log({rooms,frames,panes,checked,maxGapMM:largest*1000,flags:issues.length},issues.slice(0,12))
if(issues.length||rooms!==30*themes.length||panes<60*themes.length*5)process.exitCode=1
