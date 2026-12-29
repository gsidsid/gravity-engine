// Hosted. Verify BOTH facets of each snowplough ramp after the
// profile bend, bake, heat mask and zinc mapping. The standard
// roadthroat sweep reads the invert and the landing at z=12.11.
import { Works,library } from '../terrace/load.mjs'
const {deck}=await library('../urban/motorways/deck.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {bend}=await library('mobility/ordinary/curvature.ts')
const problems=new Set()
let tests=0,facets=0,worst=1
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const h=theme==='ice'?.022:theme==='badlands'?.035:.029
  for(const level of [1,2])for(const code of [0,-7,7]){
    const w=new Works()
    deck(w,theme,level,0,0,code)
    const stream=prepareWorks(w,false,true)
    let next
    do{next=stream.next()}while(!next.done)
    const {data:{position:p,normal:n,indices},panel}=next.value
    const label=[theme,level,code].join('/')
    const rows=bend(code)?.rows
    const travel=i=>{
      const x=p[3*i]
      if(!rows)return Math.abs(p[3*i+2])
      let k=1
      while(k+1<rows.length&&x>rows[k].x)k++
      const a=rows[k-1],b=rows[k]
      const z=a.offset+(x-a.x)*(b.offset-a.offset)/(b.x-a.x)
      return Math.abs(p[3*i+2]-z)
    }
    const slopes=new Set()
    let parts=0
    for(let k=0;k<indices.length;k+=3){
      const i=indices[k]
      if(n[3*i+1]<.01||p[3*i+1]>h+.0001||p[3*i+1]<-.0001)continue
      const tri=[i,indices[k+1],indices[k+2]]
      const d=tri.map(travel)
      if(Math.min(...d)<12.0489||Math.max(...d)>12.0951)continue
      const ys=tri.map(j=>p[3*j+1])
      if(Math.max(...ys)-Math.min(...ys)<.001)continue
      const x=Math.round(p[3*i]/8)*8,s=Math.sign(p[3*i+2])
      const ramp=Math.min(...ys)<.001?0:1
      slopes.add([x,s,ramp].join('/'))
      parts++
      for(const j of tri){
        const up=n[3*j+1]
        worst=Math.min(worst,up)
        if(panel[4*j]>=-.5||up<=.7)problems.add(label+' '+[x,s,ramp]+' cold')
        tests++
      }
    }
    if(slopes.size!==10*level)problems.add(label+' coverage '+[...slopes].join(','))
    facets+=parts
    console.log(label,'stations and ramps',slopes.size,'faces',parts)
  }
}
console.log({tests,facets,worst},'issues',problems.size,[...problems].slice(0,12))
if(problems.size)process.exitCode=1
