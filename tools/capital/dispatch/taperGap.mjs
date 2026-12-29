// Hosted. Clearance between each upper strike and the high point
// of the little hold-down below it, measured after profile shaping.
// THEMES=ice node tools/capital/dispatch/taperGap.mjs
import { Works,library } from '../terrace/load.mjs'
const { deck }=await library('../urban/motorways/deck.ts')
let clips=0,probes=0,min=1
for(const theme of (process.env.THEMES??'ice').split(',')){
  const heel=theme==='ice'?.401:theme==='alpine'?.368:.299
  for(const profile of [0,-3,3,-7,7]){
    const w=new Works(),g=w.g,ties=[],turn=g.turn.bind(g)
    g.turn=(m,v,ring,...rest)=>{
      if(Math.abs(Math.abs(v[2])-13.089)<1e-5&&ring[0][1]===.019&&v[1]<heel)
        ties.push(g.pos.length)
      turn(m,v,ring,...rest)
    }
    deck(w,theme,2,0,0,profile)
    const p=g.pos,tri=g.idx
    if(ties.length!==18)throw Error(theme+' missing tie set')
    let gap=1
    for(const tie of ties){
      const x=p[tie],y=p[tie+1]
      // The first pair of vertices tracks the top of a vertical
      // hex point along the stud. Sample clear of its outer disk.
      for(const portion of [.692,.765,.826]){
        const z=p[tie+2]*(1-portion)+p[tie+5]*portion
        let nearest=Infinity
        for(let i=0;i<tri.length;i+=3){
          const a=3*tri[i],b=3*tri[i+1],c=3*tri[i+2]
          if(a>=tie&&a<tie+84||Math.abs(p[a]-x)>.3||Math.abs(p[a+2]-z)>.22)continue
          const l=p[b]-p[a],r=p[c]-p[a],m=p[b+2]-p[a+2],n=p[c+2]-p[a+2]
          const d=l*n-r*m
          if(Math.abs(d)<1e-10)continue
          const u=((x-p[a])*n-(z-p[a+2])*r)/d,v=((z-p[a+2])*l-(x-p[a])*m)/d
          if(u<-.00001||v<-.00001||u+v>1.00001)continue
          const h=(1-u-v)*p[a+1]+u*p[b+1]+v*p[c+1]
          if(h>.387&&h<.422)nearest=Math.min(nearest,h-y)
        }
        if(!Number.isFinite(nearest)||nearest<.0035){
          if(clips++<8)console.log('FAIL',theme,profile,x,y,z,nearest)
        }
        gap=Math.min(gap,nearest)
        probes++
      }
    }
    min=Math.min(gap,min)
    console.log(theme,profile,'clearance mm',gap*1000)
  }
}
console.log({probes,clips,min})
if(clips)process.exitCode=1
