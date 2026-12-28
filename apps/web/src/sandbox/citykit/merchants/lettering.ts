import type { Works } from '../../port/kit'
import { Z, cross, sub, type V, type Coating } from '../../vessel/geometry'
import type { Outline, Typeface } from '../letterpress/measure'
import type { Letter, Merchant } from './shops'
import { datum, finishes } from './paint'
import { device } from './marks'
import { mill } from './cutMill'
import { book } from './cutBook'
import { job } from './cutJob'
import { fine } from './cutFine'
import { optic } from './cutOptic'
import { hire } from './cutHire'
import { bus } from './cutBus'
import { coil } from './cutCoil'
import { press } from './cutPress'

// Commercial art never mutates the civic/flight type selector. Masters
// have 1024 units per cap. Lowercase descenders, pair spacing and optical
// overshoots are measured from the real painted silhouette of each word.
const die:Record<Letter,Typeface[0]>={mill,book,job,fine,optic,hire,bus,coil,press}
const bearing:Record<Letter,number>={mill:19,book:21,job:24,fine:27,optic:33,hire:39,bus:19,coil:0,press:25}
type Sort={origin:number,form:Outline}
type Pattern={sorts:Sort[],width:number,height:number,middle:number}
const masters=new Map<string,Pattern>()
function line(m:Merchant){
  const key=m.cut+' '+m.name
  const saved=masters.get(key)
  if(saved)return saved
  const {forms,pairs}=die[m.cut]
  const sorts:Sort[]=[]
  let u=0,l=Infinity,r=-Infinity,b=Infinity,t=-Infinity,last=''
  for(const ch of m.name){
    const form=forms[ch]
    if(last)u+=bearing[m.cut]+(pairs[last+ch]||0)
    const [advance,points]=form
    if(points.length){
      let left=Infinity,right=-Infinity
      for(let k=0;k<points.length;k+=2){
        left=Math.min(left,points[k])
        right=Math.max(right,points[k])
        b=Math.min(b,points[k+1])
        t=Math.max(t,points[k+1])
      }
      // Keep an air gap between independently folded return cans.
      // Italic and tightly kerned 'Ta' shapes are lap-painted instead.
      if(m.cut!=='book'&&m.cut!=='mill')u=Math.max(u,r+25-left)
      l=Math.min(l,left+u)
      r=Math.max(r,right+u)
      sorts.push({origin:u,form})
    }
    u+=advance
    last=ch
  }
  for(const s of sorts)s.origin-=(l+r)*.5
  const result={sorts,width:r-l,height:t-b,middle:(t+b)*.5}
  masters.set(key,result)
  return result
}

export type Treatment='signature'|'name'|'seal'
export function impression(m:Merchant,w:number,h:number,mode:Treatment='signature'){
  const p=line(m)
  const icon=mode!=='name'
  const emblem=mode==='seal'
  const glyphHeight=p.height
  const insignia=icon?(emblem?1:m.device==='cross'?1:m.cut==='hire'?.81:.935)*glyphHeight:0
  const gap=emblem||!icon?0:glyphHeight*(m.finish==='bronze'?.29:.218)
  const width=gap+insignia+(emblem?0:p.width)
  const scale=Math.min(w/width,h/glyphHeight)
  return {p,width:width*scale,height:glyphHeight*scale,scale,seal:insignia*scale,
    nameCentre:(insignia+gap)*.5*scale,sealCentre:(insignia-width)*.5*scale}
}

// c is the front plane, not the mounting bed. The keys run backwards
// into the actual fixture. On the distant edition each contour retains a
// single key. Letter counters are genuine apertures in every edition.
export function signature(g:Works,m:Merchant,c:V,w:number,h:number,depth:number,
                          lod:number,mode:Treatment='signature',n:V=Z,
                          paint?:Coating,accent?:Coating){
  if(!(w>0&&h>0&&depth>0))return
  const t=g.g,at=datum(c,n)
  const {p,scale,seal,nameCentre,sealCentre}=impression(m,w,h,mode)
  const mat=finishes(m)
  const cap=paint||mat.letter
  if(seal)device(t,m.device,at,n,sealCentre,seal,accent||paint||mat.rim,mat.wall,depth,lod>0)
  if(mode==='seal')return
  const normals=[n,n,n]
  for(const {origin,form:[,xy,ends,lid]} of p.sorts){
    const face:V[]=[],heel:V[]=[]
    for(let i=0;i<xy.length;i+=2){
      const x=nameCentre+(xy[i]+origin)*scale,y=(xy[i+1]-p.middle)*scale
      face.push(at(x,y,0))
      heel.push(at(x,y,-depth))
    }
    for(let k=0;k<lid.length;k+=3){
      t.face([face[lid[k]],face[lid[k+1]],face[lid[k+2]]],cap,n,normals)
    }
    let start=0
    for(const end of ends){
      for(let i=start;i<(lod?end:start+1);i++){
        const j=i+1<end?i+1:start,a=face[i],b=face[j]
        t.face([a,b,heel[j],heel[i]],mat.wall,cross(sub(b,a),n))
      }
      start=end
    }
  }
}
