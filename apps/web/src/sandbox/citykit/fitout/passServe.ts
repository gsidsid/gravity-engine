import { metal } from '../../port/metalwork'
import { type V, type Coating, Y } from '../../vessel/geometry'
import type { Bay } from './courtBay'
import { hands } from './supportsKit'

const toast=metal.grit(0xa05b31),crust=metal.grit(0xc18b50),pastry=metal.grit(0xddb577)
const charcoal=metal.grit(0x482d20),char=metal.grit(0x713918)
const leaf=metal.grit(0x676829),broth=metal.ceramic(0x89432b),mash=metal.ceramic(0xc48d49)
const ironstone=metal.ceramic(0xc4b596),ivory=metal.ceramic(0xd7c9ae)
const fired=metal.ceramic(0x986448)

// The grill shuts across the bread. A hot bar creases the crust rather
// than leaving a straight black rod on top. A diagonal cut reveals the
// two folds of the pocket. Its flanks taper into the crimped ends.
const roll:[number,number,Coating][]=[
  [-.077,0,toast],[.084,0,char],[.115,.013,crust],[.128,.034,pastry],
  [.114,.047,charcoal],[.122,.054,leaf],[.111,.066,broth],
  [.128,.076,toast],[.119,.092,crust],[.089,.103,pastry],
  [.072,.106,toast],[.064,.098,char],[.053,.098,toast],
  [.047,.107,crust],[.016,.115,crust],[-.035,.11,toast],
  [-.046,.10,charcoal],[-.056,.103,char],[-.069,.108,toast],
  [-.104,.093,crust],[-.126,.073,toast],[-.13,.04,char],
  [-.117,.017,toast]
]

export function pressedBread(r:Bay,x:number){
  const {t,at}=r
  for(const s of hands){
    const center=-.182+.017*s
    const course=(a:number,b:number)=>{
      const jitter=(i:number)=>Math.sin(8.937*i+76.33*a+2.492*s)
      return roll.map(([d,h],i)=>{
        const k=b*.52+.48
        const z=d*b+jitter(i)*.002
        const u=s*a+.017+z*(.48-.36*a)
        const v=h*k+.015*(1-b)+(h>.006?.003*jitter(i+3):0)
        return at(x+u,1.324+v,center+z+.096*a)
      })
    }
    const stations=s<0?[.029,.109,.236,.308,.332,.349]:[.021,.082,.177,.242,.294,.312]
    const spread=[1,.992,1.049,.908,.796,.431]
    let row=course(stations[0],spread[0])
    const cut=at(x+s*stations[0]+.017,1.379,center+.096*stations[0])
    const out:V=[-s,0,s*.48]
    // Split the top crust down to the filling line before closing
    // the cut. A centre fan across the two grill grooves would fold
    // over their inlet edges when viewed from the opposite side.
    const seam=(i:number):V=>{
      const a=row[7],b=row[20],d=row[i][2]
      const f=(d-a[2])/(b[2]-a[2])
      return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,d]
    }
    for(let i=0;i<row.length;i++){
      const j=(i+1)%row.length
      if(i>=7&&i<20){
        const a=seam(i),b=seam(j)
        if(i!==7)t.face([row[i],row[j],a],pastry,out)
        if(j!==20)t.face([a,row[j],b],crust,out)
        t.face([a,b,cut],i%4===1?leaf:broth,out)
      }else{
        const m=i===3||i===20?crust:i===4?leaf:i===5?broth:i===6?char:pastry
        t.face([row[i],row[j],cut],m,out)
      }
    }
    for(let u=1;u<stations.length;u++){
      const next=course(stations[u],spread[u])
      for(let i=0;i<row.length;i++){
        const j=(i+1)%roll.length
        const n:V=[0,roll[i][0]-roll[j][0],roll[j][1]-roll[i][1]]
        const shade=roll[i][2]
        const color=i===14&&s<0&&u===2||i===9&&u===1?toast:i===5&&u===2?char:shade
        t.face([row[i],row[j],next[j]],color,n)
        t.face([row[i],next[j],next[i]],shade,n)
      }
      row=next
    }
    const end=stations[stations.length-1]
    const tip=at(x+s*(end+.023)+.017,1.366,center+.096*end)
    for(let i=0;i<row.length;i++)
      t.face([row[i],row[(i+1)%row.length],tip],i%3?toast:crust,[s,0,0])
  }
}

export function gratin(r:Bay,x:number,z:number){
  const {t,at}=r
  // An ovenproof stoneware flange, deep enough to shadow the
  // enamel under the rim. The dark flash is on the fired edge.
  const flange=(w:number,d:number,y:number)=>{
    const p:V[]=[]
    for(let i=0;i<4;i++){
      const u=i%3===0?1:-1,v=i<2?1:-1
      for(let j=0;j<=3;j++){
        const a=Math.PI*(i*.5+j/6)
        p.push(at(x+u*(w-.056)+.056*Math.cos(a),y,z+v*(d-.056)+.056*Math.sin(a)))
      }
    }
    return p
  }
  let ring=flange(.483,.248,1.357)
  const lip=(m:Coating,w:number,d:number,y:number,sign:number)=>{
    const row=flange(w,d,y)
    for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length
      const n:V=[(row[j][2]-row[i][2])*sign,sign?0:1,(row[i][0]-row[j][0])*sign]
      t.face([ring[i],ring[j],row[j]],m,n)
      t.face([ring[i],row[j],row[i]],m,n)
    }
    ring=row
  }
  lip(ironstone,.508,.267,1.378,1)
  lip(fired,.508,.267,1.387,1)
  lip(ivory,.499,.258,1.395,0)
  lip(ironstone,.445,.203,1.392,0)
  lip(fired,.437,.197,1.366,-1)
  // A large serving is missing. On the exposed edges, keep a narrow
  // creamy layer below the dark ridge at the top of the bake.
  const grid=(i:number,j:number)=>{
    const a=8.261*i+17.423*j
    const u=-.396+i*.088+.005*Math.sin(a),v=-.169+j*.056+.007*Math.cos(a)
    const h=1.431+.009*Math.sin(a*1.113)+.016*Math.sin(i*2.73+.579*j)
    return at(x+u,h,z+v)
  }
  const face=(p:V,q:V,n:V)=>{
    const u:V=[p[0],p[1]-.012,p[2]],v:V=[q[0],q[1]-.012,q[2]]
    const a:V=[p[0],1.376,p[2]],b:V=[q[0],1.376,q[2]]
    t.face([p,q,v,u],char,n)
    t.face([u,v,b,a],pastry,n)
  }
  const keep=(i:number,j:number)=>i>=0&&i<9&&j>=0&&j<6&&(i>2||j<3)
  for(let i=0;i<9;i++)for(let j=0;j<6;j++)if(keep(i,j)){
    const a=grid(i,j),b=grid(i+1,j),c=grid(i+1,j+1),d=grid(i,j+1)
    const k=(i*11+j*7+i*j)%13
    t.face([a,b,c],k<2?toast:k>10?crust:mash,Y)
    t.face([a,c,d],k===0?char:k<5?toast:mash,Y)
    if(!keep(i-1,j))face(a,d,[-1,0,0])
    if(!keep(i+1,j))face(b,c,[1,0,0])
    if(!keep(i,j+1))face(d,c,[0,0,1])
    if(!keep(i,j-1))face(a,b,[0,0,-1])
  }
  for(const [i,j] of [[4,2],[6,3],[7,1],[4,4],[2,1],[5,4]]){
    const p=grid(i,j)
    t.beam(leaf,[p[0]-.008,p[1]-.004,p[2]],[p[0]+.049,p[1]+.01,p[2]-.017],.009,.017)
  }
}
