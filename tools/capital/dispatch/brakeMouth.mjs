// Run with the hosted citykit fixtures. Is the visible duct lined all
// the way back to the cooling pack? Project its actual triangles from
// three street approaches. Check the undisplaced pilot and mark planes.
import { Works, library } from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {badgeHeight}=await library('mobility/workshop/marqueShell.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
let rays=0,issues=0
const check=(pass,...message)=>{
  if(!pass&&issues++<20)console.log(...message)
}
const mm=x=>+(x*1000).toFixed(3)
function approach(g,s=1,sx=0,sy=0) {
  const {pos,idx,finish}=g,faces=[]
  const project=i=>{
    const d=s*pos[3*i+2]
    return [pos[3*i]-sx*(d-2.436),pos[3*i+1]-sy*(d-2.436),d]
  }
  for(let j=0;j<idx.length;j+=3){
    const a=idx[j],b=idx[j+1],c=idx[j+2]
    if(s*pos[3*a+2]<2.25&&s*pos[3*b+2]<2.25&&s*pos[3*c+2]<2.25)continue
    const [x,y,z]=project(a),[u,v,w]=project(b),[p,q,r]=project(c)
    const det=(u-x)*(q-y)-(v-y)*(p-x)
    if(Math.abs(det)<1e-12)continue
    faces.push([Math.min(x,u,p),Math.max(x,u,p),Math.min(y,v,q),Math.max(y,v,q),x,y,z,
      (q-y)/det,(x-p)/det,(y-v)/det,(u-x)/det,w-z,r-z,finish[2*a+1]])
  }
  return (x,y)=>{
    let d=-Infinity,stock=-1
    rays++
    for(const f of faces){
      if(x<f[0]||x>f[1]||y<f[2]||y>f[3])continue
      const u=x-f[4],v=y-f[5],a=u*f[7]+v*f[8],b=u*f[9]+v*f[10]
      if(a< -1e-8||b< -1e-8||a+b>1.00000001)continue
      const z=f[6]+a*f[11]+b*f[12]
      if(z>d){d=z;stock=f[13]}
    }
    return {mm:mm(d),stock}
  }
}
for(const theme of themes)for(const lod of [0,1,2]){
  const kit=new Works(),g=kit.g,key=theme+'/'+lod
  fleet(kit,theme,11,lod)
  const max=[-Infinity,-Infinity],indices=[0,0]
  for(let i=2;i<g.pos.length;i+=3){
    const z=g.pos[i],s=Number(z>0)
    if(Math.abs(z)>max[s]){max[s]=Math.abs(z);indices[s]=(i-2)/3}
  }
  for(let i=0;i<2;i++)check(Math.abs(max[i]-2.445)<1e-6,key,'stop',i,max[i],g.pos.slice(3*indices[i],3*indices[i]+3))
  const head=approach(g),tail=approach(g,-1)
  for(const q of [-1,1]){
    // Pressure bands on the existing front surface and both inlets
    // between blades. The lower lip must stand proud of the pack.
    for(const x of [.139,.217,.312,.413,.487]){
      for(const h of [.318,.378]){
        const a=head(q*x,h)
        check(a.stock===68&&Math.abs(a.mm-1000*(2.379-.074*.53*x))<.02,key,'hem',q*x,h,a)
      }
      const lip=head(q*x,.253)
      check(lip.mm>2433,key,'lip',x,lip)
      for(const h of [.277,.344,.392]){
        const a=head(q*x,h)
        check(a.stock===67&&a.mm>2304&&a.mm<2327&&lip.mm-a.mm>106,key,'throat',q*x,h,a)
      }
    }
    if(lod===2){
      const a=head(.0384*q,.3602)
      check(a.stock===71&&a.mm>2411,key,'rangefinder',q,a)
    }
    if(lod)for(const s of [-1,1]){
      const survey=s>0?head:tail,y=badgeHeight(11,s)
      const rim=survey(q*.0341,y+.0013),body=survey(q*.041,y+.0013)
      check(rim.stock===65&&rim.mm>2420&&body.mm===2412,key,'roundel',s,q,rim,body)
    }
  }
  const lining=[]
  for(const [sx,sy] of [[0,0],[.48,.21],[-.52,.32]]){
    const ray=approach(g,1,sx,sy)
    let matte=0,total=0,cavity=0
    for(const q of [-1,1])for(let i=0;i<16;i++)for(let j=0;j<47;j++){
      const x=q*(.178+.0163*i),y=.2713+.00257*j
      const a=ray(x,y)
      check(a.mm>2300&&a.mm<2437&&(a.stock===67||a.stock===68),key,'lining',sx,sy,x,y,a)
      if(a.stock===67)matte++
      if(a.mm<2330)cavity++
      total++
    }
    check(matte>.85*total&&cavity>.23*total,key,'visible width',sx,sy,matte,cavity,total)
    lining.push([+(matte/total).toFixed(3),+(cavity/total).toFixed(3)])
  }
  console.log(key,{stopMM:max.map(mm),matteAndDeep:lining,tri:g.idx.length/3})
}
console.log({rays,issues})
if(issues)throw Error('Nami duct, reach or roundel')
