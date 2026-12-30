import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, Y, unit, sub, cross } from '../../vessel/geometry'
import type { Pass } from './earth'

type Peg=(u:number,v:number)=>V
const tau=2*Math.PI
// Keep the coordinates of established clumps fixed. Individual blades
// fill in around them at eye height, never shift with the level of detail.
const grasses={
  alpine:[0x25352a,0x475837,0x5d7140,0x849350,0xa79556],
  badlands:[0x3d3925,0x565835,0x7e773f,0x9c8c57,0xbb985f],
  ice:[0x263731,0x374944,0x576557,0x738076,0x899790],
}
function mix(seed:number){
  let a=Math.imul((seed^0xc583d1)>>>0,0x9e3779b1)
  return ()=>((a=Math.imul(1664525,a)+1013904223)>>>0)/4294967296
}
export function verge(w:Works,theme:PortTheme,level:Pass,seed:number,extent:number,span:number,point:Peg) {
  const g=w.g,dust=theme==='badlands',ice=theme==='ice',hues=grasses[theme]
  const step=mix(seed)
  const n=Math.ceil((extent+span)/(dust?13:ice?14:9))
  function cushion(p:V,r:number,key:number){
    const roll=mix(key)
    const h=r*(ice?.74:dust?.51:.64)
    const size=level===0?5:level===1?8:11
    const rim:V[]=[],fringe:V[]=[]
    const hub:V=[p[0]-.07*r,p[1]+h,p[2]+.14*r]
    for(let j=0;j<size;j++){
      const t=tau*(j+.24*roll())/size
      const a=Math.cos(t)*r*(.71+.56*roll()),b=.647*Math.sin(t)*r
      rim.push([p[0]+a,Math.max(.006,p[1]-.41*r),p[2]+b])
      fringe.push([p[0]+.74*a,p[1]+h*(.48+.37*roll()),p[2]+.71*b])
    }
    for(let j=0;j<size;j++){
      const k=(j+1)%size
      const out:V=[rim[k][0]+rim[j][0]-p[0]*2,0,rim[k][2]+rim[j][2]-p[2]*2]
      const base=metal.grit(hues[0])
      g.face([rim[j],rim[k],fringe[k]],base,out)
      g.face([rim[j],fringe[k],fringe[j]],metal.grit(hues[1]),out)
      g.face([fringe[j],fringe[k],hub],metal.grit(hues[roll()>.27?2:3]),Y)
    }
    if(!level)return
    const count=level===1?12:38
    for(let j=0;j<count;j++){
      const i=j%size,t=j*2.39996+.42*roll()
      const reach=(.31+.27*roll())*r
      const o=fringe[i]
      const q:V=[o[0]+reach*Math.sin(t),o[1]+(.25+.53*roll())*reach,o[2]+reach*Math.cos(t)]
      const a:V=[.23*reach*Math.cos(t),0,-.23*reach*Math.sin(t)]
      const l:V=[o[0]+a[0],o[1]-.084*r,o[2]+a[2]]
      const b:V=[o[0]-a[0],o[1]-.085*r,o[2]-a[2]]
      const twinge=metal.grit(hues[roll()>.8?4:2])
      g.face([l,o,q],twinge,Y)
      g.face([o,b,q],metal.grit(hues[roll()>.84?3:1]),Y)
      g.face([l,b,q],metal.grit(hues[0]),[0,-1,0])
    }
  }
  // Folded fountain grass clumps inhabit the clefts along the drain.
  function spray(p:V,r:number,key:number) {
    const roll=mix(key),size=level===2?19:9
    for(let j=0;j<size;j++){
      const t=j*2.39996323+key,dx=Math.cos(t),dz=Math.sin(t)
      const length=r*(.63+.45*roll()),height=r*(.64+roll())
      const r0=(dust?.166:.079)*length
      const root:V=[p[0],p[1]-.039,p[2]]
      const tip:V=[p[0]+length*dx,p[1]+height*(dust?.87:.52),p[2]+length*dz]
      const middle:V=[p[0]+.41*length*dx,p[1]+height*.53,p[2]+.41*length*dz]
      const l:V=[middle[0]-r0*dz,middle[1],middle[2]+r0*dx]
      const b:V=[middle[0]+r0*dz,middle[1],middle[2]-r0*dx]
      const side=unit(cross(sub(tip,l),sub(b,l)))
      const top=metal.grit(hues[j%3===0?4:3]),base=metal.grit(hues[1])
      g.face([l,tip,b],top,side);g.face([l,tip,b],base,[-side[0],-side[1],-side[2]])
      g.face([root,l,b],metal.grit(hues[2]),Y);g.face([root,l,b],base,[0,-1,0])
    }
  }
  for(let j=0;j<n;j++){
    const along=.083+.834*(j+step())/n
    const bank=step()>.42?1.03+step()*.71:2.68+step()*.65
    const size=.64+step()*.83
    const pin=point(along,bank)
    const key=seed*151+13*j
    cushion(pin,size,key)
    if(level){
      const scale=mix(key*13)
      for(let r=0;r<(level===2?4:1);r++){
        const centre=point(along+(scale()-.5)*.109,bank+.347+.38*scale())
        spray(centre,.248+scale()*.378,key+r)
      }
    }
  }
}
