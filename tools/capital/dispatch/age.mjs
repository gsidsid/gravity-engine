import { readFileSync,writeFileSync } from 'node:fs'
const load=name=>JSON.parse(readFileSync('apps/web/src/sandbox/urban/admiralty/'+name+'.json','utf8'))
const anchors=load('anchorages'),foundations=load('foundations')
function area(cuts) {
 const xs=[...new Set(cuts.flatMap(([x,z,u])=>[x-u,x+u]))].sort((a,b)=>a-b)
 let sum=0
 for(let i=1;i<xs.length;i++){
   const mid=(xs[i]+xs[i-1])/2
   let high=-Infinity,run=0
   for(const [a,c] of cuts.filter(([x,z,u])=>Math.abs(x-mid)<=u).map(([,z,,v])=>[z-v,z+v]).sort(([a],[b])=>a-b)){
      if(c>high)run+=c-Math.max(a,high)
      high=Math.max(c,high)
   }
   sum+=run*(xs[i]-xs[i-1])
 }
 return (sum/1e6).toFixed(4)
}
for(const [theme,boxes] of Object.entries(anchors)){
 const {axis:[x,z,h,c,s],wings}=foundations[theme]
 const full=[[0,160,336,378,-132,0],...wings.map(([a,b,u,v,y])=>[a,b,u,v,-148,y]),...boxes]
 const ranges=[full,full.filter(([, , , ,lo,hi])=>hi>=-105),full.filter(([, , , ,l])=>l+h<260)]
 console.log(theme,'frame',x,z,h,c,s,'areas total, upper, low km2',ranges.map(area).join(' '),'bounds',Math.min(...full.map(([a,b,u])=>a-u)),Math.max(...full.map(([a,b,u])=>a+u)),Math.min(...full.map(([a,b,u,v])=>b-v)),Math.max(...full.map(([a,b,u,v])=>b+v)))
 for(let a=-4200;a<4200;a+=200) {
   const row=[]
   for(let b=-4200;b<1200;b+=100) {
      const hits=full.filter(([x,z,u,v])=>Math.abs(a+100-x)<=u+100&&Math.abs(b+50-z)<=v+50)
      row.push(hits.length===0?'.':hits.some(r=>r[4]+h<260)?'#':hits.some(r=>r[5]>500)?'@':hits.some(r=>r[5]>150)?'O':'+')
   }
   if(row.join('').replace(/\./g,''))console.log(('     '+a).slice(-5),row.join(''))
 }
}
