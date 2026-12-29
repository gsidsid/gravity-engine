// Hosted. Trace the real metal on both hands of each 36 m road
// drawing. Validate hidden roots using all six lands of every stud
// against the surrounding plate, including the tightest profile.
// THEMES=badlands node tools/capital/dispatch/shoeChecks.mjs
import { Works, library } from '../terrace/load.mjs'
const { deck }=await library('../urban/motorways/deck.ts')
const { bend }=await library('mobility/ordinary/curvature.ts')
const issues=new Set()
const counts={models:0,feet:0,cleanouts:0,openings:0,lands:0,tests:0}
let minEngagement=Infinity,maxBurial=0

// Project into one-metre bins. A view towards a bolt ignores all of
// its own triangles so it can only claim contact with another part.
function sections(g,axis){
  const {idx,pos}=g,V=3-axis
  const blocks=new Map()
  for(let i=0;i<idx.length;i+=3){
    const id=idx[i],j=id*3,u=idx[i+1]*3,v=idx[i+2]*3
    const x=pos[j],a=pos[j+V],b=pos[j+axis]
    const l=pos[u]-x,r=pos[v]-x,m=pos[u+V]-a,n=pos[v+V]-a
    const d=l*n-r*m
    if(Math.abs(d)<1e-10)continue
    const item={id,x,a,b,l,r,m,n,d,U:pos[u+axis]-b,V:pos[v+axis]-b}
    for(let k=Math.floor(x+Math.min(0,l,r)-.00001);k<=Math.floor(x+Math.max(0,l,r)+.00001);k++){
      if(!blocks.has(k))blocks.set(k,[])
      blocks.get(k).push(item)
    }
  }
  return (x,a,side=1,lo=-1,hi=-1)=>{
    const hits=[]
    for(const t of blocks.get(Math.floor(x))??[]){
      if(t.id>=lo&&t.id<hi)continue
      const X=x-t.x,A=a-t.a
      const P=(X*t.n-A*t.r)/t.d,Q=(A*t.l-X*t.m)/t.d
      if(P>=-.000003&&Q>=-.000003&&P+Q<=1.000003)hits.push(side*(t.b+P*t.U+Q*t.V))
    }
    counts.tests++
    return hits
  }
}
function model(theme,lod,code,open){
  const label=[theme,lod,code,open].join('/')
  const w=new Works(),g=w.g,turn=g.turn.bind(g),roots=[]
  g.turn=(m,at,profile,n,axes,...args)=>{
    const start=g.pos.length/3
    turn(m,at,profile,n,axes,...args)
    if(n===6&&profile.length===3&&profile[0][1]>0&&profile[0][1]===profile[1][1]
        &&profile[2][1]===0&&Math.abs(axes?.[0]?.[2])>.999)
      roots.push({start,end:g.pos.length/3,r:profile[0][1]})
  }
  deck(w,theme,lod,open,0,code)
  const p=g.pos,xy=sections(g,2),xz=sections(g,1)
  const bad=(a,...detail)=>{
    const key=label+' '+a
    if(issues.has(key))return
    if(issues.size<38)console.log('FAIL',key,...detail)
    issues.add(key)
  }
  const rows=bend(code)?.rows
  function offset(x){
    if(!rows)return 0
    let i=1
    while(i<rows.length-1&&x>rows[i].x)i++
    const a=rows[i-1],b=rows[i]
    return a.offset+(x-a.x)*(b.offset-a.offset)/(b.x-a.x)
  }
  const dry=theme==='badlands',ice=theme==='ice'
  const heel=dry?.299:ice?.401:.368
  const top=ice?.026:dry?.034:.029
  for(const s of [-1,1]){
    const front=(x,y)=>Math.min(...xy(x,y,s).map(v=>v-offset(x)*s).filter(v=>v>12.15))
    const back=(x,y)=>Math.max(...xy(x,y,s))
    const roof=(x,z,l,h)=>xz(x,z*s+offset(x)).filter(v=>v>=l&&v<=h)
    if(open===s){
      for(const x of [-17,-12,-8,0,8,12,17])
        if(back(x,.192)>12.052)bad('closed opening',s,x)
      continue
    }
    for(let x=-16;x<=16;x+=4){
      const frontEdge=back(x+.125,heel-.028),web=back(x+.237,heel-.028)
      const shoulder=frontEdge-web
      if(!(shoulder>.009&&shoulder<.129))bad('downstand '+s+' '+x,frontEdge,web)
      const y=Math.max(...roof(x+.164,12.639,heel-.056,heel+.087))
      if(!(Math.abs(y-heel-top)<.001))bad('bearing '+s+' '+x,y,heel+top)
      if(lod===2&&!(back(x,heel-.018)>frontEdge+.001))
        bad('buried tie '+s+' '+x,back(x,heel-.018),frontEdge)
      counts.feet++
    }
    if(!code&&lod===2){
      const h=ice?.092:dry?.079:.104
      for(const x of [-16,-8,0,8,16]){
        const u=x+.079
        const z=front(u,.059),lip=Math.min(...roof(u,12.408,.06,.12))
        if(!(z>12.491&&z<12.613&&Math.abs(lip-h+.011)<.0002))bad('return',x,s,z,lip)
        counts.openings++
      }
    }
    if(lod===2)for(const x of [-15.143,-7.143,7.143,15.143]){
      const y=ice?.249:dry?.198:.224,k=ice?1.292:dry?.71:1.093
      const a=front(x,y+.018*k),b=front(x,y-.014*k),c=front(x,y-.038*k)
      if(!(Math.abs(a-12.372)<.0002&&b-a>.039&&b-a<.048&&c-a>.021&&c-a<.033))
        bad('rebate '+s+' '+x,a,b,c)
      counts.cleanouts++
    }
  }
  // The inactive cap may be omitted only if the entire shaft
  // intersects the seat. Sample near every corner, not just the axis.
  for(const {start,end,r} of roots){
    if(end-start!==28){bad('profile',start,end);continue}
    for(let j=0;j<6;j++){
      const point=(start+j*2)*3
      const x=p[point],y=p[point+1],z=p[point+2],out=p[point+5]
      const stride=Math.sign(out-z),extent=Math.abs(out-z)
      const hits=xy(x,y,stride,start,end).map(d=>d-stride*z)
      const engaged=hits.filter(k=>k>=-.0001&&k<extent-.00001)
      if(!engaged.length)bad('unsupported '+[x,y,z].map(v=>v.toFixed(2)).join('/'),{x,y,z,out,r,hits})
      else {
        const grip=Math.max(...engaged)
        minEngagement=Math.min(minEngagement,grip)
        maxBurial=Math.max(maxBurial,grip/extent)
      }
      counts.lands++
    }
  }
  if(lod===2&&roots.length<(open?72:154))bad('missing active shanks',roots.length)
  counts.models++
  console.log(label,'triangles',g.idx.length/3,'studs',roots.length)
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  for(const detail of [1,2])for(const profile of [0,-7,7])model(theme,detail,profile,0)
  for(const open of [-1,1])model(theme,2,0,open)
}
console.log(counts,{minEngagement,maxBurial},'issues',issues.size)
if(issues.size)process.exitCode=1
