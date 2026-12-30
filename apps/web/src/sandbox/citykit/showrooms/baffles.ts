import { dais } from './paving.ts'
import type { Drawing } from './stock.ts'

// The chamber lights are long strips, not points near a particular lens.
// Project the actual dressed article once in chamber coordinates. Keep
// both faces of a column so a floor strip can be stopped by the keel and
// an overhead strip by the wing. Neither array is uploaded to the scene.
const scale=7, half=23*scale, size=2*half+1
const saturate=(v:number)=>Math.min(1,Math.max(0,v))

function envelope({t,h}:Drawing,first:number) {
  const {pos,idx}=t, roof=new Float32Array(size*size),sole=new Float32Array(size*size)
  sole.fill(40)
  let start=idx.length
  while(start&&idx[start-1]>=first)start--
  for(let i=start;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
    const ax=pos[a]*scale+half,az=pos[a+2]*scale+half
    const bx=pos[b]*scale+half,bz=pos[b+2]*scale+half
    const cx=pos[c]*scale+half,cz=pos[c+2]*scale+half
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)))
    const x1=Math.min(size-1,Math.floor(Math.max(ax,bx,cx)))
    if(x0>x1)continue
    const z0=Math.max(0,Math.ceil(Math.min(az,bz,cz)))
    const z1=Math.min(size-1,Math.floor(Math.max(az,bz,cz)))
    if(z0>z1)continue
    const dx=bx-ax,dz=bz-az,ex=cx-ax,ez=cz-az,det=dx*ez-dz*ex
    if(Math.abs(det)<1.e-8)continue
    const sx=ez/det,tx=-dz/det
    const ay=pos[a+1]-h.floor,dy=pos[b+1]-pos[a+1],fy=pos[c+1]-pos[a+1]
    for(let z=z0;z<=z1;z++){
      let u=((x0-ax)*ez-(z-az)*ex)/det
      let v=((z-az)*dx-(x0-ax)*dz)/det
      for(let x=x0;x<=x1;x++,u+=sx,v+=tx){
        if(u<-.000001||v<-.000001||u+v>1.000001)continue
        const k=z*size+x,y=ay+dy*u+fy*v
        if(y>roof[k])roof[k]=y
        if(y<sole[k])sole[k]=y
      }
    }
  }
  // A soft visibility test on the projected column. Use the covered
  // fraction, never a linear ramp from a high wing to the ground.
  function mask(plane:Float32Array,x:number,y:number,z:number,sign:number){
    const u=x*scale+half,v=z*scale+half,i=Math.floor(u),j=Math.floor(v)
    if(i<0||i>=size-1||j<0||j>=size-1)return 0
    const k=j*size+i,f=u-i,g=v-j
    const a=saturate((sign*(plane[k]-y)-.046)*2.4)
    const b=saturate((sign*(plane[k+1]-y)-.046)*2.4)
    const c=saturate((sign*(plane[k+size]-y)-.046)*2.4)
    const d=saturate((sign*(plane[k+size+1]-y)-.046)*2.4)
    return (1-g)*(a+f*(b-a))+g*(c+f*(d-c))
  }
  return function visible(x:number,y:number,z:number,dx:number,dy:number,dz:number,k:number){
    // Three footprints for contact, overlap and broad soft shadow.
    const sign=dy>=0?1:-1,plane=dy>=0?roof:sole
    const near=Math.min(.19,.344*k),mid=Math.min(.393,1.427*k),far=Math.min(.742,4.158*k)
    const a=mask(plane,x+dx*near,y+dy*near,z+dz*near,sign)
    const b=mask(plane,x+dx*mid,y+dy*mid,z+dz*mid,sign)
    const c=mask(plane,x+dx*far,y+dy*far,z+dz*far,sign)
    return 1-.87*Math.max(a,.831*b,.648*c)
  }
}

// A diagonal slot on an outer petal can see both light rails. The
// protective spindle deep inside the throat sees only the narrow mouth.
// Evaluate this after undoing the quarter turn of the installed ship.
function bell(pg:boolean,arc:boolean,u:number,v:number,y:number){
  const x=arc?-u:Math.abs(u),z=arc||pg?v:-v
  const aux=arc&&x< -9
  const r=pg?2.154:arc?aux?1.714:2.923:1.669
  const at=pg?18.43:arc?aux?9.227:17.99:18.766
  const station=(-z-at)/r
  if(station<.016||station>1.157)return 1
  const dx=(x-(pg?9.81:arc?aux?-13.114:-3:2.551))/r
  const dy=(y-dais-(pg?5.76:arc?aux?5.51:5.92:5.419))/r
  const radius=dx*dx+dy*dy
  if(radius>1.12)return 1
  const wall=saturate((radius-.662)*2.19)
  return .074+.926*Math.max(wall,saturate((station-.246)*1.107)**2)
}

export function baffles(d:Drawing,first:number,fixed:number,offset:number,reach:number){
  const {h,pg,arc}=d
  const visible=envelope(d,first)
  const crown=fixed-h.floor-.301
  const mitre=pg?3.891:arc?3.87:9.312
  return (x:number,y:number,z:number,nx:number,up:number,nz:number,stock:number)=>{
    const u=pg?x:z,v=pg?z:x,nu=pg?nx:nz,nv=pg?nz:nx
    const px=x+.081*nx,pz=z+.081*nz,py=y+.081*up
    const along=Math.abs(v),vh=v<0?-1:1,dy=crown-y
    let key=0
    for(let s=-1;s<=1;s+=2){
      // Closest point on the straight, 45-degree return, or the long
      // transverse end bar of Solstice. Match tracks() in lights.ts.
      const du=offset-s*u,dv=along-reach
      let a=du,b=-Math.max(0,dv)
      const t=Math.min(mitre,Math.max(0,(du+dv)*.5))
      const r=du-t,p=t-dv
      if(r*r+p*p<a*a+b*b){a=r;b=p}
      if(!pg&&!arc){
        const tip=Math.max(2.12,Math.min(offset-mitre,s*u))-s*u
        const end=22.162-along
        if(tip*tip+end*end<a*a+b*b){a=tip;b=end}
      }
      a*=s
      b*=vh
      const dot=nu*a+nv*b+up*dy
      if(dot>0){
        const rr=a*a+b*b+dy*dy
        const inv=1/Math.sqrt(Math.max(1,rr))
        const clear=visible(px,py,pz,pg?a:b,dy,pg?b:a,inv)
        key+=dot*inv*clear*(s<0?.657:.994)/(1+rr*.00081)
      }
      const side=(pg?15.286:15.981)*s-u,low=1.191-y
      const run=-vh*Math.max(0,dv)
      const facing=nu*side+nv*run+low*up
      if(facing>0){
        const rr=side*side+low*low+run*run
        const inv=1/Math.sqrt(Math.max(1,rr))
        const clear=visible(px,py,pz,pg?side:run,low,pg?run:side,inv)
        key+=.424*facing*inv*clear/(1+rr/127)
      }
    }
    const endLight=.183*Math.max(0,vh*nv)*saturate((along+4.8)/19.04)
    const shade=bell(pg,arc,u,v,y)*(.39+.61*saturate((y-dais)*.572))
    const optic=stock===71?.256:stock===67||stock===73?.347:stock===68?.693:1
    return saturate((.076+key+endLight)*shade*optic)
  }
}
