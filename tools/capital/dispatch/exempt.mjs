import { library } from '../terrace/load.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
const anchors=JSON.parse(readFileSync('apps/web/src/sandbox/urban/admiralty/anchorages.json'))
const m=await library('harbours/dryward/map.ts')
const {spans}=await library('harbours/rangespan/layout.ts')
const {cliffs}=await library('harbours/iceward/cliff.ts')
const ice={}
cliffs((n,v)=>ice[n]=v)
const xy={alpine:spans,badlands:{feet:m.foundations.flatMap(([x,z])=>m.support(x,z)),
 west:m.west,east:m.east,station:m.station,north:m.northLock,south:m.southLock,beams:m.beamZ.flatMap(z=>m.bridge(z)),
 hoist:m.hoist,shell:m.shell,fitting:m.fitting,transfer:m.transfer,rolling:m.rolling},ice}
const runways={alpine:[[-1139,-367,-207,285],[-52,428,1665,2033]],badlands:[[-833,-295,-1364,-826],[367,721,-447,-153]],ice:[[216,714,-1789,-1291],[-84,702,-287,56]]}
const themes={alpine:'spaceport',ice:'snowport',badlands:'dustport'}
for (const [theme,items] of Object.entries(xy)) {
 const mission=themes[theme]
 for (const which of ['surveys','regional']) {
 const {pads,streets,gate,profile}=JSON.parse(readFileSync('saves/'+mission+'/'+which+'/'+mission+'.json'))
 const [east,south,y,h,c,s]=gate
 const seen=new Set()
 for (const [name,rows] of Object.entries(items)){
   for(const [i,row] of rows.entries()){
     const [x,z,u,v,lo,hi]=row
     const say=(e,p)=>seen.add([name,i,e,JSON.stringify(row),p].join(' '))
     if(Math.abs(east+x*c+z*s)-v<227)say('runway')
     if(!row.every(Number.isFinite)||u<0||v<0||lo>hi||hi>930||Math.abs(x)+u>4600||Math.abs(z)+v>4600)say('bound')
     for(const [a,b,d,f] of runways[theme])if(x+u>a&&x-u<b&&z+v>d&&z-v<f)say('launch',[a,b,d,f])
     for(const [a,b,r] of pads)if(Math.hypot(Math.max(0,Math.abs(x-a)-u),Math.max(0,Math.abs(z-b)-v))<r+12)say('pad',[a,b,r])
     if(lo+h<30){
       const grade=profile[Math.round((z+4200)/24)]?.[Math.round((x+3960)/24)]
       if(grade!=null&&(lo>grade||hi<grade))say('grade',grade)
     }
     for(const [a,b,A,B,r,g,t] of streets) {
       if(lo>Math.max(g,t)-y+19||hi<Math.min(g,t)-y-5)continue
       const l=A-a,j=B-b,d=Math.hypot(l,j)
       if(Math.abs(x-(a+A)*.5)<u+Math.abs(l)*.5+r+2&&Math.abs(z-(b+B)*.5)<v+Math.abs(j)*.5+r+2&&
         Math.abs((x-a)*j-(z-b)*l)<u*Math.abs(j)+v*Math.abs(l)+(r+2)*d)say('road',[a,b,A,B])
     }
   }
 }
 console.log(theme,which,'issues',seen.size)
 for (const v of seen) console.log(theme,which,v)
 }
 anchors[theme].push(...Object.values(items).flat())
}
writeFileSync('new.json','{\n'+Object.entries(anchors).map(([k,a])=>'  "'+k+'": [\n'+a.map(p=>'    '+JSON.stringify(p)).join(',\n')+'\n  ]').join(',\n')+'\n}\n')
