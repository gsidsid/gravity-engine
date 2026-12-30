// Hosted only. Check the actual Nami submission plus the independent
// physical cabin. Vehicle coordinates are local metres, Y up, Z forward.
import { Works, library } from '../terrace/load.mjs'
const { fleet }=await library('../urban/fleet.ts')
const { vehicle }=await library('../urban/fleet/schedule.ts')
const { sub, dot, cross }=await library('../vessel/geometry.ts')
const { rib }=await library('mobility/motor/monocoque.ts')
const { nami }=await library('mobility/workshop/marqueNami.ts')
const { namiRails }=await library('mobility/workshop/namiPlan.ts')
const { openTrim }=await library('mobility/workshop/marqueTrim.ts')
const { abs,max,min,hypot }=Math
const errors=new Set()
function expect(ok,...why){
  if(!ok&&errors.size<52)errors.add(why.join(' '))
}
const p3=(v,i)=>v.slice(i*3,i*3+3)
const mm=x=>Number((x*1000).toFixed(2))
function triangles(g,key){
  const out=[]
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3)
    const [a,b,c]=ids.map(j=>p3(g.pos,j))
    if(max(a[1],b[1],c[1])<.735)continue
    const u=sub(b,a),v=sub(c,a),n=cross(u,v)
    const magnitude=hypot(...n)
    const box=f=>a.map((x,k)=>f(x,b[k],c[k]))
    const hi=box(max),lo=box(min)
    if(lo[2]<1.85&&hi[2]>-2.05){
      expect(magnitude>1e-11 && ids.every(j=>dot(n,p3(g.norm,j))<-.501*magnitude),
        key,'area or winding',ids[0],a.map(mm))
    }
    const j=ids[0]
    out.push({a,u,v,lo,hi,stock:g.finish[2*j+1],colour:g.tint.slice(j*4,j*4+3),
      tag:Math.floor((-4-g.uv[2*j+1])*.5)})
  }
  return out
}

// Collect the signed distances of all crossed surfaces along an axis.
let rays=0
function hits(tris,axis,h,k){
  rays++
  const [e,f]=axis===0?[2,1]:axis===1?[0,2]:[0,1]
  const list=[]
  for(const face of tris){
    const {a,u,v,lo,hi}=face
    if(h<lo[e]||h>hi[e]||k<lo[f]||k>hi[f])continue
    const det=u[e]*v[f]-v[e]*u[f]
    if(abs(det)<1e-13)continue
    const p=((h-a[e])*v[f]-(k-a[f])*v[e])/det
    const q=((k-a[f])*u[e]-(h-a[e])*u[f])/det
    if(p< -1e-7||q< -1e-7||p+q>1+1e-7)continue
    list.push({face,d:a[axis]+p*u[axis]+q*v[axis]})
  }
  return list.sort((a,b)=>a.d-b.d)
}

for(const [i,[z,y,w,q,h,x]] of namiRails.entries()){
  const r=rib(nami.frame,z),p=nami.posts[i]
  expect(max(abs(r[5]-w),abs(r[6]-.011-y),abs(p[0]-z),abs(p[1]-q),abs(p[2]-x),abs(p[3]-h))<1e-6,
    'renderer hard point',i)
}
const [toe,base,,head,top]=namiRails.at(-1)
const rake=Math.atan2(top-base,toe-head)*180/Math.PI
expect(rake>28&&rake<34,'screen rake',rake)
expect(namiRails.length===5&&abs(toe-1.062)<.001&&abs(head-.291)<.001,'front glass span',toe,head)
expect(namiRails[1][0]-namiRails[0][0]>.32&&namiRails[1][3]-namiRails[0][3]>.12,'D-post breadth')
for(const theme of (process.env.THEMES??'alpine,badlands,ice').split(',')){
  for(const d of [0,1,2]){
    const kit=new Works(),key=theme+'/'+d
    fleet(kit,theme,11,d)
    const g=kit.g,t=triangles(g,key)
    const crown=hits(t,1,.083,-.258).at(-1)?.d
    const hood=hits(t,1,.106,1.562).at(-1)?.d
    expect(crown>1.445&&crown<1.452,key,'roof height',crown)
    expect(hood>.879&&hood<.938,key,'hood height',hood)
    let lowest=Infinity
    for(const s of [-1,1]){
      const side=(z,y)=>hits(t,0,z,y).at(s>0?-1:0)
      for(const [z,y] of [[-1.414,1.123],[-.632,1.201],[.353,1.012],[-1.261,1.208],[.186,1.068]]){
        const h=side(z,y)
        expect(h?.face.tag===3&&s*h.d>.62,key,'clear window',s,z,y,h?.d,h?.face.tag)
      }
      const sail=side(-1.688,1.151)
      expect(sail?.face.stock===69&&s*sail.d>.67,key,'painted rear sail',s,sail?.face.stock)
      for(const [z,span] of [[-.974,.761],[-.213,1.275]]){
        // A sweep at shoulder level must cross an opaque post at each
        // actual door shut. The neighbouring lights should remain open.
        const jamb=side(z,.991)
        expect(s*jamb?.d>.74&&jamb?.face.tag!==3,key,'post misses door shut',z,s)
        expect(side(z+span*.44,1.047)?.face.tag===3,key,'passenger view',z,s)
      }
      const upper=side(.182,1.224)
      const lowered=theme==='alpine'&&s<0
      expect(lowered?s*upper?.d<.63:upper?.face.tag===3&&s*upper.d>.64,key,'sash',s,upper?.d)
    }
    if(d>0){
      const trim=new Works()
      openTrim(vehicle(trim,theme,4,d))
      const cabin=triangles(trim.g,key+'/cabin')
      for(const s of [-1,1]){
        const pads=[]
        for(const [z,y] of [[-.08,s<0?1.208:1.172],[-1.035,1.107]]){
          const x=s*.337
          const pad=hits(cabin,2,x,y).filter(h=>abs(h.d-z)<.13).at(-1)
          expect(pad,key,'missing headrest',s,z)
          if(pad)pads.push(pad.face.colour)
          for(const u of [-.067,0,.067])for(const v of [-.019,0,.021]){
            const cushion=hits(cabin,1,x+u,z+v).at(-1)?.d
            const roof=hits(t,1,x+u,z+v).find(h=>h.d>y+.044&&h.d>cushion+.001)?.d
            const gap=roof-cushion
            expect(cushion>y+.017&&gap>.085&&gap<.28,key,'head restraint clearance',s,z,u,v,gap)
            lowest=min(lowest,gap)
          }
        }
        expect(pads.length===2&&pads[0].every((v,i)=>abs(v-pads[1][i])<1e-6),key,'mismatched materials',s)
        for(const [z,y] of [[-.974,.938],[-.213,.916]]){
          const b=hits(cabin,0,z,y).filter(v=>s*v.d>.61&&s*v.d<.73)
          expect(b.length>0,key,'belt misses sill',z,s)
        }
      }
    }
    console.log(key,{tri:g.idx.length/3,verts:g.pos.length/3,roofMM:mm(crown),hoodMM:mm(hood),
      headroomMM:d?mm(lowest):'far',rakeDeg:+rake.toFixed(2)})
  }
}
console.log({rays,errors:[...errors]})
if(errors.size)process.exitCode=1
