// Run with the hosted fleet fixtures. Sample the real Vesper pressing
// by its plan stations. Find the height of the two external rolls from
// vertex positions alone. Both must rise smoothly into the front wing.
import { Works, library } from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const stations=[
  [.506,2.438,.009,1], [.543,2.437,.013,1], [.573,2.436,.017,1],
  [.602,2.435,.021,1], [.628,2.434,.026,1], [.671,2.433,.035,.999],
  [.739,2.433,.098,.995], [.771,2.428,.224,.974],
]
const mm=x=>+(1000*x).toFixed(3)
let count=0,issues=0
function check(ok,...what){
  if(!ok&&issues++<24)console.log(...what)
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(','))for(const lod of [0,1,2]){
  const kit=new Works()
  fleet(kit,theme,10,lod)
  const key=theme+'/'+lod,{pos}=kit.g,limits=[]
  const course=lod?stations:stations.filter((_,j)=>[1,3,5,6].includes(j))
  for(const sign of [-1,1]){
    const vertices=[]
    for(let i=0;i<pos.length;i+=3){
      const x=pos[i]*sign,y=pos[i+1],z=pos[i+2]
      if(x>.49&&x<.79&&y>.227&&y<.466&&z>2.35)vertices.push([x,y,z])
    }
    for(const [label,depth,lo,hi] of [['sill',.029,.245,.282],['brow',.023,.403,.446]]){
      const points=[]
      for(const [x,z,u,v] of course){
        const corner=Math.max(0,(x-.59)/.307)
        const found=vertices.filter(([a,y,c])=>{
          if(y<lo||y>hi)return false
          const t=(.513-y)/.319
          return Math.abs(a-x+u*depth+.017*corner*t)<1e-6&&
                 Math.abs(c-z+v*depth+t*t*(.032+.017*corner))<1e-6
        })
        const h=new Set(found.map(p=>mm(p[1])))
        check(h.size===1,key,sign,label,x,'distinct rises',Array.from(h))
        if(!found.length)continue
        points.push(found[0])
        count++
      }
      if(points.length!==course.length)continue
      const [x,y]=points[0],[u,v]=points.at(-1)
      const residual=points.map(([a,b])=>mm(b-y-(v-y)*(a-x)/(u-x)))
      const slope=points.slice(1).map(([a,b],i)=>(b-points[i][1])/(a-points[i][0]))
      check(slope.every(s=>s>0&&s<.083),key,sign,label,'slope reversal or kink',slope)
      const bow=Math.max(...residual)-Math.min(...residual)
      check(bow<1.4,key,sign,label,'draw scallop mm',residual)
      if(sign>0)limits.push([label,'bow mm',+bow.toFixed(3),'total rise mm',mm(v-y)])
    }
  }
  console.log(key,limits)
}
console.log({count,issues})
if(issues)throw Error('Vesper outer duct ruling')
