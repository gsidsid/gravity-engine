// One actual estate wing, excluding roofs and all game rendering.
import {Works,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const at=p=>import(new URL('urban/estates/'+p+'.ts',root))
const {drawing,corner,outline,roofline}=await at('drawing')
const {coping}=await at('terraces')
const {elevation}=await at('elevation')
const [index='0',which='1',theme='badlands',range='012',face='all']=process.argv.slice(2)
const record=[]
for(const tier of range){
 const w=new Works(),site=drawing(w,theme,+index,+tier)
 const wing=site.wings[+which]
 const [l,r,b,f,lo,high,skin]=wing
 const plan=outline(wing,corner(wing,+tier))
 const top=roofline(site,wing).y+coping(site,wing),g=w.g
 const done=capture(w)
 let sheets=0
 const original=w.sheet
 w.sheet=function(...args){sheets++;return original.apply(this,args)}
 const tally=[]
 for(let i=0;i<plan.length;i++){
   if(face!=='all'&&+face!==i)continue
   const t=g.idx.length
   elevation(site,wing,plan[i],plan[(i+1)%plan.length],top)
   tally.push((g.idx.length-t)/3)
 }
 if (process.env.PLATE) {
   const {inspect}=await import('../terrace/materials.mjs')
   const {createRequire}=await import('node:module')
   const {fileURLToPath}=await import('node:url')
   const sharp=createRequire(new URL('../../../apps/web/package.json',import.meta.url))('sharp')
   sharp.concurrency(1)
   const width=416,height=246
   await sharp(inspect(g,width,height,-22,38),{raw:{width,height,channels:3}}).png().toFile(fileURLToPath(new URL([index,which,theme,tier,face].join('-')+'.png',import.meta.url)))
 }
 const parts=done(),p=g.pos,n=g.norm
 assert(p.every(Number.isFinite)&&n.every(Number.isFinite)&&g.finish.every(Number.isFinite))
 const issues=[]
 let low=[1e6,1e6,1e6],upper=[-1e6,-1e6,-1e6]
 for(let i=0;i<p.length;i++){
   const j=i%3
   low[j]=Math.min(low[j],p[i])
   upper[j]=Math.max(upper[j],p[i])
 }
 const sub=(i,j)=>[p[i]-p[j],p[i+1]-p[j+1],p[i+2]-p[j+2]]
 const seen=new Set()
 for(let k=0;k<g.idx.length;k+=3){
   const [a,b,c]=g.idx.slice(k,k+3).map(i=>3*i)
   const [x,y,z]=sub(b,a),[u,v,h]=sub(c,a)
   const nx=y*h-z*v,ny=z*u-x*h,nz=x*v-y*u
   if(!(nx*(n[a]+n[b]+n[c])+ny*(n[a+1]+n[b+1]+n[c+1])+nz*(n[a+2]+n[b+2]+n[c+2])< -1e-10))issues.push('winding '+k/3)
   const key=[a,b,c].map(i=>p.slice(i,i+3).map(x=>Math.round(x*1e5)).join(',')).sort().join('/')
   if(seen.has(key))issues.push('duplicate '+k/3)
   seen.add(key)
 }
 for(const hit of skins(g,parts))issues.push('plane '+hit)
 if(upper[0]>site.u+.001||upper[1]>site.height+.001||upper[2]>site.v+.001||
   low[0]<-site.u-.001||low[1]<0||low[2]<-site.v-.001)issues.push('bounds')
 const detached=islands(g,parts)
 for(const grp of detached) {
   const a=grp[0]
   issues.push('island '+grp.length+' '+a.method+' '+a.low.map((x,i)=>((x+a.high[i])/2).toFixed(3)))
 }
 const result={name:site.lease.name,which,wing,theme,tier,top,tri:g.idx.length/3,sheets,windows:w.faces.length,low,upper,tally,issues}
 record.push(result)
 console.log(result.name,skin,theme,tier,result.tri,'tri',sheets,'sheets',w.faces.length,'windows',tally.join('/'),issues.length,'issues',issues.slice(0,6))
}
const phase=process.env.BEFORE?'before':'after'
writeFileSync(new URL([index,which,theme,range,face,phase].join('-')+'.json',import.meta.url),JSON.stringify(record,null,2)+'\n')
