// Hosted inspection for the Nami's real opening. Count only upholstered
// geometry visible through the slit, with the complete body in the z-buffer.
import {Works,root,library} from '../terrace/load.mjs'
import {createRequire} from 'node:module'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {fleet}=await library('../urban/fleet.ts')
const {vehicle}=await library('../urban/fleet/schedule.ts')
const {openTrim}=await library('mobility/workshop/marqueTrim.ts')
const {cross,sub,unit,dot}=await library('../vessel/geometry.ts')
const sheet=process.env.SHEET==='1'
const sharp=sheet?createRequire(new URL('station.ts',root))('sharp'):undefined
const W=705,H=476,spacing=7
const clips=[
  [[-1.317,1.789,-.04],[-.337,1.012,.486],1.334],
  [[-1.286,1.596,.824],[-.282,1.201,-.033],1.237],
  [[-1.182,1.536,.093],[.132,.963,.693],1.327],
]
const results=[],tiles=[],issues=[]
const at=(values,i)=>values.slice(3*i,3*i+3)
for(const lod of [1,2]){
  const t=new Works()
  const b=vehicle(t,'alpine',4,lod)
  openTrim(b)
  const w=new Works()
  fleet(w,'alpine',11,lod)
  const g=w.g
  const start=g.pos.findIndex((x,i)=>i%3===0&&x===t.g.pos[0]&&
    t.g.pos[1]===g.pos[i+1]&&t.g.pos[2]===g.pos[i+2]&&t.g.pos[11]===g.pos[i+11])
  assert(start>=0)
  assert(t.g.pos.every((x,i)=>x===g.pos[start+i]),'inspection did not find the production cabin')
  const first=start/3,last=(start+t.g.pos.length)/3
  const isTrim=i=>i>=first&&i<last
  const total=g.idx.length/3,extra=total-[5076,15844,40622][lod]
  console.log({lod,total,extra,physical:t.g.idx.length/3})
  if(extra> (lod===1?3850:6550))issues.push(['hidden cost',lod,extra])
  for(const [j,[eye,target,focal]] of clips.entries()){
    const metrics=inspect(g,isTrim,eye,target,focal)
    const {data, ...counts}=metrics
    console.log({lod,j,...counts})
    results.push({lod,j,total,extra,...counts})
    if(counts.visible<W*H*.013)issues.push(['sight blocked',lod,j,counts])
    if(sheet){
      const input=await sharp(data,{raw:{width:W,height:H,channels:3}}).png().toBuffer()
      tiles.push({input,left:j*(W+spacing),top:(lod-1)*(H+spacing)})
    }
  }
}
if(sheet){
  const create={width:W*3+spacing*2,height:H*2+spacing,channels:3,background:'#212d31'}
  await sharp({create}).composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('cushions.jpg')
}
writeFileSync('cushions.json',JSON.stringify(results))
console.log('issues',issues)
assert.equal(issues.length,0)

function inspect(g,isTrim,eye,target,focal){
  const f=unit(sub(target,eye)),r=unit(cross(f,[0,1,0])),up=unit(cross(r,f))
  const depth=new Float32Array(W*H).fill(Infinity),index=new Int32Array(W*H).fill(-1)
  const data=Buffer.alloc(3*W*H,207)
  const points=[]
  for(let i=0;i<g.pos.length/3;i++){
    const delta=sub(at(g.pos,i),eye),z=dot(f,delta)
    points.push(z<.032?undefined:[W*(.5+focal*dot(r,delta)/z),H/2-W*focal*dot(up,delta)/z,1/z])
  }
  const key=unit([-.724,.418,.37])
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>points[i])
    if(!a||!b||!c)continue
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001)continue
    const lo=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),hi=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],c[0])))
    const bottom=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),top=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],c[1])))
    if(lo>hi||bottom>top)continue
    const rgb=ids.map(i=>{
      const n=at(g.norm,i),view=Math.max(0,-dot(n,f)),bright=Math.max(0,dot(n,key))
      const stock=g.finish[2*i+1],metal=stock===65||stock===66
      const amount=.49+.48*(.5+.5*n[1])+.61*bright
      const stroke=metal?.12*Math.pow(bright,7)+.07*view*view:.054*Math.pow(1-view,3)
      return g.tint.slice(i*4,i*4+3).map(v=>255*(v*amount+stroke))
    })
    for(let y=bottom;y<=top;y++)for(let x=lo;x<=hi;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1],i=(dx*v[1]-dy*v[0])/D,k=(dy*u[0]-dx*u[1])/D
      if(i<0||k<0||i+k>1)continue
      const z=1/(a[2]+i*u[2]+k*v[2]),q=x+y*W
      if(z>=depth[q])continue
      depth[q]=z
      index[q]=ids[0]
      for(let p=0;p<3;p++)data[3*q+p]=Math.min(255,Math.round(rgb[0][p]*(1-i-k)+rgb[1][p]*i+rgb[2][p]*k))
    }
  }
  let visible=0,finish=0
  const colors=new Set(),cover=new Set()
  for(let k=0;k<index.length;k++)if(index[k]>=0){
    let ao=0
    for(const v of [1,-1,W,-W,W-1,W+1,1-W,-1-W]){
      if(depth[k+v*2]+.007<depth[k])ao+=.028
      if(depth[k+v*8]+.028<depth[k])ao+=.021
      if(depth[k+v*21]+.113<depth[k])ao+=.014
    }
    for(let c=0;c<3;c++)data[3*k+c]*=1-ao
    const i=index[k]
    if(!isTrim(i))continue
    visible++
    if(g.finish[2*i+1]===73)finish++
    colors.add(g.tint.slice(i*4,i*4+3).map(x=>Math.round(x*255)).join(','))
    cover.add(i)
  }
  return {data,visible,cloth:finish,pigments:colors.size,firstVertices:cover.size}
}

