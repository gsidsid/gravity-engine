import { type V, add, mul, sub } from '../../../vessel/geometry'
import { type Car, alloy, fibre, iron, seal, steel } from '../../../urban/fleet/schedule'
import { roadPane } from '../../../urban/fleet/cabin'
import { mix, nrm, sheet } from '../motor/die'
import { coal, glass } from './shop'

type Opening=[V,V,V,V]
// Top left clockwise, points on the centres of the surrounding posts.
// The glazing is a bowed chord in a rolled return, with its own optical
// slot and stock preserved from the approved cab drawing.
export function sash(b:Car,p:Opening,out:V,blind=false,arm=false){
  const {t,fine,mid}=b
  const side=!!out[0]
  const n=nrm(p[0],p[1],p[3],out)
  const dist=(i:number,j:number)=>Math.hypot(...sub(p[i],p[j]))
  const dx=Math.min(.21,(side?.044:.064)/Math.min(dist(0,1),dist(2,3)))
  const dy=Math.min(.19,(side?.051:.071)/Math.min(dist(1,2),dist(3,0)))
  const rise=side?.013:blind?.006:b.model===3?.073:.045
  const step=fine?(side?3:8):mid?(side?2:4):(side?1:2)
  const tiers=fine?[[0,0],[.49,0],[.57,.004],[.74,-.022],[1,-.029]]:
    mid?[[0,0],[.68,0],[1,-.022]]:[[0,0],[1,-.014]]
  const paint=fine?[b.ink,side?iron:steel,seal,coal]:[b.ink,seal]
  const at=(u:number,v:number,k:number):V=>{
    const [r,d]=tiers[k],x=u+(1-2*u)*r*dx,y=v+(1-2*v)*r*dy
    const pos=mix(mix(p[0],p[1],x),mix(p[3],p[2],x),y)
    return add(pos,mul(n,d+Math.min(1,2*r)*rise*4*u*(1-u)))
  }
  for(let k=1;k<tiers.length;k++)for(const v of [0,1]){
    const m=paint[k-1]
    for(let i=0;i<step;i++){
      const a=i/step,d=(i+1)/step
      sheet(b,m,at(a,v,k-1),at(d,v,k-1),at(d,v,k),at(a,v,k),n)
    }
    sheet(b,m,at(v,0,k-1),at(v,1,k-1),at(v,1,k),at(v,0,k),n)
  }
  const pos=(u:number,v:number)=>at(u,v,tiers.length-1)
  const uv=t.content().uv
  for(let j=0;j<step;j++){
    const l=j/step,r=(j+1)/step
    const pane=[pos(l,0),pos(r,0),pos(r,1),pos(l,1)]
    if(blind)sheet(b,glass,pane[0],pane[1],pane[2],pane[3],n)
    else {
      const first=uv.length
      roadPane(b,pane,n,side)
      for(let k=0;k<4;k++){
        const u=k===1||k===2?r:l,v=k<2?0:1
        const normal=nrm(pos(u-.001,v),pos(u+.001,v),pos(u,v+.002),n)
        const i=first+2*k
        uv[i]=(side?-1:1)*(.25+(b.model+.0625+.875*u)/32)
        // Upper half of glass stock 3. Stay inside its two guard
        // bands while retaining full vertical extent for the shader.
        uv[i+1]=-11.0625-.875*v
        for(let q=0;q<3;q++)t.norm[(i*3)/2+q]=normal[q]
      }
    }
    if(!fine)continue
    const inner=pane.map(a=>sub(a,mul(n,.008)))
    sheet(b,fibre,inner[0],inner[1],inner[2],inner[3],mul(n,-1))
    for(const k of [0,1,2,3]){
      if(k===1&&j+1<step||k===3&&j)continue
      const next=(k+1)%4
      sheet(b,seal,pane[k],pane[next],inner[next],inner[k],sub(pos(.5,.5),mix(pane[k],pane[next],.5)))
    }
  }
  if(!arm || !mid)return
  const count=dist(0,1)>.99?2:1
  for(let j=0;j<count;j++){
    const w=(u:number,v:number,d:number)=>add(pos((u+j)/count,v),mul(n,d))
    const a=w(.127,.997,.011),d=w(.507,.809,.024)
    t.pipe(iron,w(.127,.997,-.029),a,.021,8)
    t.beam(steel,a,d,.016,.017)
    const l=w(.093,.846,.026),r=w(.9,.763,.026)
    t.beam(seal,l,r,.015,.019)
    if(fine){
      t.pipe(alloy,d,w(.509,.801,.04),.016,10)
      t.beam(iron,w(.284,.992,-.006),mix(l,r,.598),.009,.011)
      t.beam(steel,mix(l,r,.237),mix(l,r,.783),.008,.023)
    }
  }
}
