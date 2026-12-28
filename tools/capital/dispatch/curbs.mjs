// Hosted Node, no scene or render context. Survey the complete nominal
// and sheared joints, all shoulders, every merge hand and repair rack.
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { deck }=await library('../urban/motorways/deck.ts')
const { workSide }=await library('mobility/ordinary/index.ts')
const { first,pitch }=await library('../urban/motorways/timetable.ts')
const themes=(process.env.THEMES||'alpine,ice,badlands').split(',')
const failures=new Set()
let labels=0
const check=(ok,name,detail)=>{
  if(ok||failures.has(name))return
  if(labels++<28)console.log(name,detail)
  failures.add(name)
}
const eps=1e-6
const same=(x,y)=>Math.abs(x-y)<eps
const centre=p=>p.method+' '+p.low.map((u,k)=>((p.high[k]+u)/2).toFixed(4)).join()
const profiles=new Map()
let variants=0,triangles=0,seams=0
for(const theme of themes)for(const [open,work] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]])
  for(const lod of [0,1,2]){
    const label=[theme,open,work,lod].join('/')
    const w=new Works(), c=capture(w)
    deck(w,theme,lod,open,work)
    const parts=c(),g=w.g,{pos:p,idx,norm:n,finish}=g
    check([p,n,finish].every(a=>a.every(Number.isFinite)),label+' stream')
    check(w.heated?.length===2,label+' de-icing strips')
    let area=0,cap=0,cut=0,bad=0,worst=0
    const lip=[new Set(),new Set()]
    const sockets=[new Map(),new Map()]
    const gates=[false,false]
    let passive=true,fixtures=0
    for(let j=0;j<p.length;j+=3){
      const x=p[j],y=p[j+1],z=p[j+2],s=z>0?1:-1,k=s>0?1:0
      const v=Math.abs(z)
      if(Math.abs(x)>18+eps||y>1.34+eps||y< -12.87-eps||v>13.163+eps)
        check(false,label+' bounds',[x,y,z])
      if(y>.041&&v>.44+eps&&(v<11.955||open===s))
        check(false,label+' lane or merge clearance',[x,y,z])
      if(y>1.05+eps&&v<.221)check(false,label+' lamp footing',[x,y,z])
      if(y>.051&&v>11.95&&v<12.368)fixtures++
      if(finish[2*j/3+1]===70)passive=false
      if(same(y,1.34)&&same(v,13.04))gates[k]=true
      if(same(Math.abs(x),18)&&y>=-.89-eps&&
        (y>.01||v<.44+eps||v>=12.38-eps)&&(!same(y,0)||v<.441||v>12.379)){
        // Ignore road tessellation on the horizontal lane plane.
        const k=y.toFixed(4)+','+z.toFixed(4)
        lip[x>0?1:0].add(k)
        sockets[x>0?1:0].set(k,[x,y,z])
      }
    }
    for(let i=0;i<idx.length;i+=3) {
      const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3
      const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
      const u=p[c]-p[a],v=p[c+1]-p[a+1],r=p[c+2]-p[a+2]
      const dx=y*r-z*v,dy=z*u-x*r,dz=x*v-y*u
      const length=Math.hypot(dx,dy,dz)
      if(!(length>1e-11))bad++
      for(const j of [a,b,c])if((dx*n[j]+dy*n[j+1]+dz*n[j+2])>-.48*length)bad++
      if(same(p[a],p[b])&&same(p[a],p[c])&&same(Math.abs(p[a]),18))cut++
      if(same(p[a+1],0)&&same(p[b+1],0)&&same(p[c+1],0)&&dy<0)area-=.5*dy
      if(same(p[a+1],1.05)&&same(p[b+1],1.05)&&same(p[c+1],1.05)&&dy<0)cap-=.5*dy
      // Every lane carries a 2.4 m truck. Compare both tyre contact
      // offsets to the surface margins at every side of the seam.
      for(const j of [a,b,c])if(p[j+1]>.043){
        const z=Math.abs(p[j+2])
        for(let lane=0;lane<3;lane++)worst=Math.max(worst,1.2-Math.abs(first+pitch*lane-z))
      }
    }
    const expected=36*(2*(12.38-.44)+(open?.02:0))
    check(same(area,expected),label+' wearing area',{area,expected})
    check(same(cap,36*.44),label+' median cap',cap)
    check(gates[0]===(open!==-1)&&gates[1]===(open!==1),label+' shoulder opening',gates)
    check(worst===0,label+' truck intrudes',worst)
    check(passive,label+' unswitched optics')
    check(!work||fixtures>0,label+' no repair rack',fixtures)
    check(!bad&&!cut,label+' triangles',{bad,cut})
    const key=theme+'/'+open
    const left=[...lip[0]].sort().join('|'),right=[...lip[1]].sort().join('|')
    if(!profiles.has(key))profiles.set(key,left)
    check(left===right&&left===profiles.get(key),label+' mismatched seam')
    for(const scale of [.323,1,2.72,13.77])for(const skew of [-.57,0,.43]){
      // Express each measured boundary vertex in a shared road frame.
      // Matrix column 0 follows each chord. Column 2 stays parallel to
      // the common cut even when the next chord bends in the other hand.
      const matrix=(scale,shear,x,z)=>([u,v,w])=>[x+u*scale,v,z+u*shear+w]
      const entry=matrix(scale,skew,18*scale,18*skew)
      const exit=matrix(.872,-.116,36*scale+18*.872,36*skew-18*.116)
      for(const [key,vertex] of sockets[1]){
        const q=sockets[0].get(key)
        if(!q){check(false,label+' missing cut '+key);continue}
        const a=entry(vertex),b=exit(q)
        check(a.every((x,k)=>same(x,b[k])),label+' skew seat',{a,b})
        seams++
      }
    }
    const overlap=skins(g,parts)
    check(!overlap.length,label+' overlaps',overlap.slice(0,8))
    // Raise the datum so the island finder also catches fittings below
    // the road. Pins hidden inside solid beams must still reach a skin.
    for(let j=1;j<p.length;j+=3)p[j]+=14
    for(const q of parts){q.low[1]+=14;q.high[1]+=14}
    const loose=islands(g,parts)
    const describe=q=>q.map(p=>{p.low[1]-=14;p.high[1]-=14;return centre(p)})
    check(!loose.length,label+' loose',loose.slice(0,8).map(q=>describe(q.slice(0,2))))
    console.log(label,'triangles',idx.length/3,'planes',overlap.length,'loose',loose.length)
    variants++
    triangles+=idx.length/3
  }

const sides=[0,0]
for(let owner=1;owner<=20;owner++)for(let i=1;i<15;i++){
  let last=-100
  for(let k=0;k<84;k++){
    const side=workSide(owner,i,k,84,36)
    check(side===workSide(owner,i,k,84,36),'unstable shoulder')
    check(!workSide(owner,i,k,84,28)&&!workSide(owner,i,k,84,50),'stretched work rack')
    if(!side)continue
    check(k>0&&k<83&&k-last>=29&&Math.abs(side)===1,'work spacing')
    last=k
    sides[side>0?1:0]++
  }
}
check(sides.every(n=>n>0),'one-sided repair selection')
console.log({variants,triangles,seams,sides,failures:[...failures]})
if(failures.size&&process.env.STRICT!=='0')process.exitCode=1
