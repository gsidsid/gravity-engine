// Hosted only. THEMES=ice node tools/capital/dispatch/diningFinish.mjs
// Supplement dining.mjs (winding, skins, attachment, depth and signed glass)
// with actual seating, doorway hardware, interior gradients & batch counts.
import {Works,library} from '../terrace/load.mjs'
import assert from 'node:assert/strict'
const {cover,roomDrawing}=await library('merchants/diningStreet.ts')
const {diningRoom}=await library('merchants/diningPlan.ts')
const {estateIndex,firstAddition,familyLimit}=await library('../urban/estates/ledger.ts')
const {bench}=await library('tenants/workbench.ts')
const {abs,min,max,round}=Math
const themes=(process.env.THEMES??'alpine,badlands,ice').split(',')
const reference={alpine:698448,badlands:644756,ice:776515} // kerbclerestory, all 24 rooms, L1 + L2
let failed=0
for(const theme of themes){
 const counts={},seats={},seen=new Set()
 let layouts=0
 for(let f=16;f<familyLimit;f++){
   if(f>=46&&f<firstAddition)continue
   for(const side of [-1,1]){
    const p=diningRoom(theme,estateIndex(f),side)
    if(!p)continue
    layouts++
    const kinds=p.seats.map((_,j)=>cover(p,j)),variety=new Set(kinds)
    for(const k of kinds)seats[k]=(seats[k]??0)+1
    seen.add(p.sash)
    for(const lod of [1,2]){
      const w=new Works(),b=bench(w,theme,lod,[0,0,0],[0,0,1])
      roomDrawing(b,p)
      const {pos,norm,tint,finish}=w.g.content(),idx=w.g.idx,N=pos.length/3
      const issues=new Set()
      const tags=new Float32Array(4*N)
      w.chartStock?.(pos,tags)
      const cnt=counts[lod]??=( {triangles:0,vertices:0,peak:0,lights:0,lit:0} )
      cnt.triangles+=idx.length/3;cnt.vertices+=N;cnt.peak=max(cnt.peak,idx.length/3)
      if(!tint.every(v=>v>=0&&v<=1))issues.add('invalid coating')
      if(kinds.length>=4&&variety.size<2)issues.add('long repeated dining run')
      const powered=['grill','coffee'].includes(p.sash)
      const plate=kinds.map(()=>0)
      const band=[]
      let tints=0,shielded=0,control=0,litTable=0
      for(let k=0;k<N;k++){
        const a=k*3,j=k*4,x=side*pos[a],y=pos[a+1],z=pos[a+2],stock=finish[k*2+1]
        const c=tint[j]*255
        if(stock===70){cnt.lights++;continue}
        if(abs(y-.02)<.0001&&abs(x-p.start-.003)<.0001&&norm[a+1]>.99&&tags[j]===-2)shielded++
        const mod=abs(round(c)-c)>.0001
        if(mod){
          tints++
          if(tags[j]!==-2)issues.add('weather reaches graded surface')
          if(z>p.depth-1.05&&x>p.outer&&y>.68&&y<1.429)litTable++
        }
        // Isolate the inset illuminated lining at the axis of the door.
        if(abs(x-p.door)<.018&&abs(z-.179)<.00002&&norm[a+2]>.999)band.push(c)
        if(powered){
          if(z>p.depth+.135&&abs(x-(p.door-.772))<.086&&y>.948&&y<1.177)control++
        }else if(z>p.depth+.147&&abs(x-(p.door-.8915))<.031&&y>.611&&y<1.657)control++
        if(z<p.depth-1.04||z>p.depth-.082)continue
        for(let q=0;q<kinds.length;q++){
          const fit=kinds[q],place=p.seats[q]
          const top=fit==='rail'?1.024:fit==='settle'?.809:.767
          if(fit==='wait'||y<top+.009||y>top+.27||abs(x-place.x)>place.w*.451)continue
          if([64,69,73,74].includes(stock))plate[q]++
        }
      }
      if(!litTable||!tints)issues.add('no pendant wash')
      if(!shielded)issues.add('missing protected floor')
      if(!control)issues.add('missing exposed release')
      if(band.length<3||max(...band)-min(...band)<12)issues.add('missing lining gradient')
      for(let j=0;j<kinds.length;j++)if(kinds[j]!=='wait'&&plate[j]<6)
        issues.add('unserved '+kinds[j]+' '+j+' / '+plate[j])
      cnt.lit+=tints
      for(let j=0;j<idx.length;j+=3){
        const a=idx[j]*3,b=idx[j+1]*3,c=idx[j+2]*3
        if(max(pos[a+2],pos[b+2],pos[c+2])<=.842||
           min(pos[a+1],pos[b+1],pos[c+1])>=2.16||
           max(pos[a+1],pos[b+1],pos[c+1])<=.061)continue
        const x=side*pos[a],y=side*pos[b],z=side*pos[c]
        if(min(x,y,z)<p.door+.635&&max(x,y,z)>p.door-.635)
          issues.add('intrusion 1.27m '+[x,pos[a+1],pos[a+2]].map(v=>v.toFixed(4)))
      }
      if(issues.size||lod===2&&['LARK','BAKE'].includes(p.word)){
        console.log(theme,f,side,p.word,lod,kinds.join('/'),{plate,control,shielded,
          washed:tints,litTable,redRange:round(max(...band)-min(...band))},[...issues].slice(0,8))
      }
      if(issues.size)failed++
    }
   }
 }
 const ratio=(counts[1].triangles+counts[2].triangles)/reference[theme]
 console.log(theme,{layouts,counts,seats,sashes:[...seen],addedTrianglePercent:+(100*(ratio-1)).toFixed(2)})
 assert(layouts>=24&&seen.size===6&&Object.keys(seats).length>=4)
}
console.log({failed})
if(failed)process.exitCode=1
