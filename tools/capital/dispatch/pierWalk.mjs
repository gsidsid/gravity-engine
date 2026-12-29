// Hosted. Run after pierSites.mjs, which locates and verifies the
// address using the actual #216 lens in the signed city survey.
// THEMES=ice node tools/capital/dispatch/pierWalk.mjs pierSites.json
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {library,Works} from '../terrace/load.mjs'
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
const {addressModel}=await library('../urban/models.ts')
const {address}=await library('../urban/fronts/site.ts')
const {arcade}=await library('fitout/supports.ts')
const {theme,plots,locations}=JSON.parse(readFileSync(process.argv[2]??'pierSites.json','utf8'))
if(process.env.THEMES)assert(process.env.THEMES.split(',').includes(theme))
const town={badlands:'copper',ice:'frost',alpine:'range'}[theme]
const plot=plots.find(p=>p.id===94&&locations.filter(q=>q.mark.startsWith(p.label+' pier aisle')).length===2)
assert(plot,'The #216 f94 pair is no longer in view')
const {lot,addr,id}=plot
const [X,Z,,,Y,,C,S]=lot
function world([x,y,z]){return [X+C*x+S*z,Y+y,Z-S*x+C*z]}
const b=new Works()
addressModel(b,theme,id,addr[6],2)
const plans=[]
for(const sign of [-1,1]){
  const seat=locations.find(q=>q.mark===plot.label+' pier aisle '+sign)
  const {x,z}=seat,w=new Works(),publicFace=sign===-1
  const label=town+'-pier-'+(publicFace?'counter':'return')
  const pi=address(w,theme,id-90,2)
  arcade(pi,sign,false)
  const from=[x-(publicFace?2.76:2.46),1.65,z+(publicFace?1.013:1.287)]
  const aim=[x-.405,publicFace?1.807:1.872,z-.041]
  const fov=publicFace?1.034:1.108
  // Both cameras are inside the measured lease, between the exterior
  // shop and the rear of the kerb. Verify the near plane and sightlines
  // against the complete model, including all hanging signs and shelves.
  const dir=unit(sub(aim,from)),right=unit(cross(dir,[0,1,0])),up=cross(right,dir)
  const reach=Math.tan(fov*.5)
  function faces(g){
    const areas=[]
    const at=i=>g.pos.slice(3*i,3*i+3)
    for(let i=0;i<g.idx.length;i+=3){
      const a=at(g.idx[i]),b=at(g.idx[i+1]),c=at(g.idx[i+2])
      if(Math.min(a[1],b[1],c[1])>3.2||Math.max(a[1],b[1],c[1])<.7)continue
      if(Math.max(a[0],b[0],c[0])<from[0]-.2||Math.min(a[0],b[0],c[0])>x+.56)continue
      if(Math.min(a[2],b[2],c[2])>from[2]+.1||Math.max(a[2],b[2],c[2])<z-.72)continue
      areas.push({a,e:sub(b,a),f:sub(c,a)})
    }
    return ray=>{
      let dist=Infinity
      for(const {a,e,f} of areas){
        const h=cross(ray,f),det=dot(e,h)
        if(Math.abs(det)<1e-10)continue
        const l=sub(from,a),s=dot(l,h)/det
        if(s<0||s>1)continue
        const p=cross(l,e),t=dot(ray,p)/det
        if(t<0||t+s>1)continue
        const d=dot(f,p)/det
        if(d>=0&&d<dist)dist=d
      }
      return dist
    }
  }
  const prop=faces(w.g),assembled=faces(b.g)
  let clear=Infinity,control=0,visible=0
  for(const u of [-1,0,1])for(const v of [-1,0,1]){
    const ray=dir.map((a,i)=>a+right[i]*reach*16/9*u+up[i]*reach*v)
    clear=Math.min(clear,assembled(ray))
  }
  for(const y of [1.108,1.315,1.412,1.657,1.934,2.228,2.491]){
    for(const dz of [-.164,-.069,.026,.126]){
      const v=sub([x-.396,y,z+dz],from),ray=unit(v)
      const cap=prop(ray),hit=assembled(ray)
      if(!Number.isFinite(cap))continue
      if(Math.abs(hit-cap)<.0012)visible++
      control++
      assert(Math.abs(dot(up,v))<reach*dot(dir,v)*.98,label+' cropped vertically')
      assert(Math.abs(dot(right,v))<reach*dot(dir,v)*1.7,label+' cropped horizontally')
    }
  }
  console.log(label,plot.label,{visible,control,clear})
  assert(clear>.28&&control>=21&&visible===control,label+' obscured')
  plans.push({name:label,from:world(from),at:world(aim),fov,metric:true,wait:184})
}
writeFileSync('pierWalk.json',JSON.stringify(plans,null,2))
