import type { Site } from '../../urban/fronts/site'
import { type Shell, type V, Y, Z } from '../../vessel/geometry'
import { iron, nickel, steel } from './supportsKit.ts'

// Colour the actual sill and kick plate. The substrate stays continuous
// across every patch. A brushed centre and two exposed wheel tracks wear
// clean; dark water settles behind their edges and dust at the hinge.
function usedMetal(b:Site,x:number,floor:boolean,stock:boolean,side:number){
  const t:Shell=Object.create(b.t)
  const cold=b.ice,hot=b.dry
  const dry=hot?[108,68,41]:cold?[112,121,129]:[51,51,42]
  const clean=hot&&stock?[179,137,91]:cold&&floor?[182,153,96]:[158,161,153]
  const phase=b.id*8.167+side*.61
  const cap=(v:number)=>Math.max(0,Math.min(1,v))
  const out:[number,number,number]=[0,0,0]
  t.vertex=(p,n,m,u,v,a)=>{
    const d=(p[0]-x)*(floor?1:side)
    const y=floor?p[2]*2.715+.179:p[1]
    const grit=Math.sin(phase+d*66.3+y*14.72)*.193+Math.sin(phase+4.125-d*14.17+y*48.69)*.126
    const track=Math.abs(Math.abs(d)-(stock?.711:.451))
    const scuff=floor?Math.max(0,1-track*(stock?4.7:2.561)):
      cap(1-Math.abs(y-.139-grit*.106)*7.39)*cap(1.16-Math.abs(d+.169)*1.204)
    const edge=floor?cap((Math.abs(d)-1.183)*2.11):cap((Math.abs(d)-.393)*3.52)
    const muck=cap((floor?.344:.219)+edge*.398+grit+(1-cap(y*7.2))*.519-.623*scuff)
    const patina=1.015+scuff*.174+grit*.201
    let rgb=0
    for(let k=0;k<3;k++)
      rgb=rgb*256+Math.min(255,Math.max(0,Math.round((clean[k]*(1-muck)+dry[k]*muck)*patina)))
    out[0]=rgb
    out[1]=Math.max(.161,Math.min(.911,.397+muck*.454-.216*scuff))
    out[2]=m[2]
    return b.t.vertex(p,n,out,u,v,a)
  }
  return t
}

// From the public walk onto the grate. The folded edges actually turn
// into the sole plate. Keep every ridge below the existing 84 mm clear.
export function sillPlate(b:Site,x:number,stock:boolean){
  b.box(iron,x,.034,.009,3.454,.058,.191)
  const t=usedMetal(b,x,true,stock,1)
  const cross=[[-.086,.054],[-.058,.073],[.028,.076],[.083,.071],[.104,.052]]
  const cuts=[-1.726,-1.651,-1.281,-.911,-.706,-.437,-.137,.061,.317,.455,.703,.98,1.406,1.681,1.726]
  const at=(i:number,j:number):V=>[x+cuts[i],cross[j][1],cross[j][0]]
  for(let i=0;i<cuts.length-1;i++)for(let j=0;j<cross.length-1;j++)
    t.face([at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)],steel,Y)
}

// Stamped stainless facing. Narrow bands trace scraped metal low on
// each leaf. The higher, untouched area takes the drip from the seal.
export function kickPlate(b:Site,x:number,stock:boolean,side:number){
  b.box(iron,x,.182,-.67,1.431,.336,.118)
  const t=usedMetal(b,x,false,stock,side)
  const cuts=[-.714,-.672,-.504,-.347,-.189,-.048,.113,.347,.516,.677,.714]
  const rows=[.053,.089,.124,.146,.223,.342]
  const at=(i:number,j:number):V=>{
    const dx=cuts[i]
    const scratch=j===0||j===5?0:.0065*Math.sin(dx*19.4+side*3.17+b.id)
    return [x+dx,rows[j]+scratch,i===0||i===cuts.length-1?-.617:-.597]
  }
  for(let i=0;i<cuts.length-1;i++){
    for(let j=0;j<rows.length-1;j++)
      t.face([at(i,j+1),at(i+1,j+1),at(i+1,j),at(i,j)],stock?steel:nickel,Z)
    const a=at(i,5),c=at(i+1,5)
    t.face([a,c,[c[0],c[1],-.619],[a[0],a[1],-.619]],steel,Y)
  }
}

// Flush key reader on the weather jamb. The internal slots have a
// covered threshold for the lens, retaining bezel and lower release.
export function entryReader(b:Site,x:number,stock:boolean){
  const {p,box}=b
  const x0=x-1.841
  box(p.frame,x0,1.436,-.019,.348,.684,.26)
  box(iron,x0-.004,1.522,.107,.266,.367,.057)
  box(b.light,x0-.021,1.639,.131,.142,.036,.036)
  box(steel,x0,1.752,.096,.369,.062,.164)
  box(p.dark,x0-.006,1.487,.136,.188,.068,.027)
  box(stock?b.ink:nickel,x0-.014,1.284,.111,.186,.074,.036)
  box(p.dark,x0,1.203,.113,.212,.041,.027)
}
