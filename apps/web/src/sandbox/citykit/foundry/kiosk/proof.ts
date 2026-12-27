// Silver, ferric and blue contact prints. The picture lives in the
// paper's vertex colours, so it follows the roll, keeps the matte ink
// response, and needs no atlas entry or separate draw. All views are
// drawn from scratch in normalised picture space.
import { mul, type Axes, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { coordinate, skin } from '../form.ts'
import type { Bench } from './fixtures.ts'

type Site='viaduct'|'intake'|'salt'
const cap=(n:number)=>Math.max(0,Math.min(1,n))
const frac=(n:number)=>n-Math.floor(n)
const bell=(n:number)=>Math.exp(-n*n)
const jag=(x:number)=>Math.abs(frac(x)-.5)
function grain(x:number,y:number){
  let h=Math.imul(x,199379)^Math.imul(y,343121)
  h=Math.imul(h^(h>>>16),0x7feb352d)
  return ((h^(h>>>15))>>>0)/4294967296
}

// An early freight crossing. Damp haze separates distant concrete from
// the nearest row of windows. The second line carries two cable cabs.
function viaduct(u:number,v:number){
  const x=u+.065*v
  let y=.48+.25*v+.27*bell((u-.64)*5)*bell((v-.39)*4)
  if(v>.331+.151*Math.sin(13*x)+.089*jag(x*15)-.071*jag(x*37))y=.492+.13*v
  const step=Math.floor(x*24)
  if(v>.213+.332*grain(step,17))y=.341+.239*v
  if(v>.373+.339*grain(Math.floor((x+.12)*14),8))y=.227+.15*v
  const stack=(a:number,b:number,t:number,lum:number)=>{
    if(x<a||x>b||v<t)return
    const lit=(frac((x-a)*49)<.433&&frac(v*22)<.328)&&grain(Math.floor(x*49),Math.floor(v*22))>.71
    y=lit?.776:lum+(x>a+(b-a)*.619?.148:.036)+.099*v
    if(frac(v*8)<.114)y*=.68
  }
  stack(.18,.306,.309,.19)
  stack(.329,.373,.182,.22)
  stack(.703,.835,.137,.273)
  stack(.017,.182,.046,.031)
  stack(.873,1.087,.256,.094)
  if(x<.051||x>.942&&v>.271)y*=.49
  for(const h of [.115,.198]){
    const t=v-(h+.247*u+.198*u*(1-u))
    if(Math.abs(t)<.006)y=.092
    if(h<.18)continue
    for(const z of [.247,.567]){
      if(Math.abs(u-z)<.007&&t>0&&t<.072)y=.095
      if(Math.abs(u-z)<.038&&t>.056&&t<.142)y=t>.079&&t<.099?.533:.073
    }
  }
  const arc=.766-.266*u+.14*u*u
  if(v>arc-.017&&v<arc+.059)y=.051
  if(v>arc+.046&&(Math.abs(u-.292)<.03||Math.abs(u-.78)<.019))y=.119
  if(v>arc-.061&&v<arc-.012&&frac(u*37)<.222)y=.09
  if(v>.795-.071*Math.sin(u*5)){
    y=.123+.252*bell((u+.049*v-.523)*8)*grain(Math.floor(u*53),Math.floor(v*64))
    if(v>.932&&u<.35)y=.067
  }
  return y
}

// Snow trough, stepped spillway and the two pylons of a cable-supported
// intake. The pale return flows converge on the warm lower pond.
function intake(u:number,v:number){
  let y=.528+.43*v+.084*Math.sin(u*9)
  const axis=.318+.098*Math.sin(u*11)+.127*Math.cos(u*21)
  const ice=axis+.153*jag(13*u)-.097*jag(39*u)+.031*jag(87*u)
  if(v>ice)y=.367+.416*jag((u+.127*v)*17)+.08*grain(Math.round(u*85),2)
  if(v>ice+.081+.068*jag(31*u))y=.32+.313*Math.sin(u*17)**2
  if(v>.674)y=.662-.237*jag(19*v+2*u)
  if(v>.828)y=.212+.531*jag(14*u-3*v)
  for(const x of [.267,.677]){
    if(Math.abs(u-x)<.027-.011*v&&v>.201&&v<.877)y=u<x?.172:.329
    if(Math.abs(u-x)<.044&&v>.184&&v<.242)y=.168
    for(const side of [-1,1]){
      const span=side*(u-x)
      if(span<0||span>.225)continue
      if(Math.abs(v-.23-1.442*span)<.008||Math.abs(v-.34-1.195*span)<.008)y=.21
    }
  }
  const head=.537+.047*u
  if(Math.abs(v-head)<.032)y=.117
  if(u>.226&&u<.731&&v>head+.023&&v<.796){
    y=frac(u*14)<.243?.205:.804+.093*jag(v*31)
  }
  if(u<.219&&v>.42+.49*u||u>.724&&v>.645-.203*(u-.62)){
    y=.103+.184*jag(v*24)
    if(frac(u*27)<.25&&frac(v*13)<.24)y=.67
  }
  return y
}

// Freight sink, cropped under an elevated viaduct. A hot sky behind
// the settling towers silhouettes the counterweights and pipe bridges.
function salt(u:number,v:number){
  let y=.267+.588*v+.314*bell((u-.35)*5.6)*bell((v-.43)*3)
  if((u-.35)**2+((v-.43)*.64)**2<.084**2)y=.98
  const hill=.617-.118*Math.cos(u*8)-.081*jag(u*15)-.094*jag(u*31)
  if(v>hill)y=.382+.116*v
  if(v>.741)y=.509+.13*jag(v*37)
  for(const x of [.155,.602,.693,.755]){
    const radius=x<.2?.026:.019
    if(v>.219+.145*x&&Math.abs(u-x)<radius*(v+.37))y=.072+.068*jag(v*47)
    if(v>.268+.145*x&&v<.305+.145*x&&Math.abs(u-x)<radius)y=.046
    if(v>.562&&v<.59&&Math.abs(u-x)<.104)y=.185
    if(v>.742&&Math.abs(x-u)<.082)y=.122
  }
  for(const a of [.44,.73]){
    const h=.812+.598*(u-a)
    if(u<a-.21||u>a+.182)continue
    if(Math.abs(v-h)<.022||v<h-.032&&v>h-.052)y=.068
    if(v>h&&Math.abs(u-a)<.013)y=.093
  }
  if(u>.926-.206*v&&v>.071)y=.089+.061*jag(v*16)
  if(v<.143-.206*u||v>.86+.112*u)y=.055
  return y
}
const views={viaduct,intake,salt}

export function develop(site:Site,u:number,v:number){
  const dark=site==='viaduct'?[20,24,24]:site==='intake'?[19,32,36]:[31,19,15]
  const light=site==='viaduct'?[204,201,177]:site==='intake'?[188,209,209]:[231,189,136]
  const r=cap(views[site](u,v)+.093*(grain(Math.round(377*u),Math.round(325*v))-.5)
    -.102*(Math.abs(u-.5)+Math.abs(v-.44))**4)
  const pick=(k:number)=>Math.round(dark[k]+(light[k]-dark[k])*r)
  return metal.grit((pick(0)<<16)+(pick(1)<<8)+pick(2))
}
const fibre=metal.grit(0xd3c9b0)
const unexposed=metal.grit(0x9a907a)

/** Anchor is the top edge. +axes[0] looks out of the image, with
 * +axes[2] up. Stroke and sheet follow one profile. The sheet is thick
 * enough to retain an edge when slipped through the pressure rollers. */
export function proof(b:Bench,site:Site,at:V,axes:Axes,w:number,h:number,curl:number,size=80){
  const {g,fine}=b
  const n=fine?size:14,m=Math.round(n*h/w)
  const border=fine?Math.max(2,Math.round(.042*n)):0
  const point=(i:number,t:number,d:number)=>{
    const u=1-i/m
    return coordinate(at,axes,d+curl*u*u,(t-.5)*w,-u*h+.42*curl*curl/h*u**3)
  }
  const paper=Array.from({length:m+1},(_,i)=>Array.from({length:n+1},(_,j)=>point(i,j/n,0)))
  skin(g,paper,(i,j)=> i<border||i>m-border||j<border||j>n-border?fibre:
    develop(site,(j-border)/(n-2*border),1-(i-border)/(m-2*border)))
  const back=Array.from({length:m+1},(_,i)=>[point(i,0,-.0011),point(i,1,-.0011)])
  skin(g,back,unexposed,false,true)
  for(const j of [0,1]){
    for(let i=0;i<m;i++)g.face([back[i][j],back[i+1][j],paper[i+1][n*j],paper[i][n*j]],
      fibre,mul(axes[1],2*j-1))
    g.face([back[m*j][0],back[m*j][1],paper[m*j][n],paper[m*j][0]],fibre,mul(axes[2],2*j-1))
  }
}
