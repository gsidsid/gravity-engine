// Hosted only. THEMES=ice SHEET=1 node tools/capital/dispatch/vaneGuides.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=724,H=424,gapPixels=5
const flags=new Set()
const check=(ok,...message)=>{if(!ok&&flags.size<42)flags.add(message.join(' '))}
const {min,max,abs}=Math
function image(g,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,222)
  const projected=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(point(g.pos,i),from),z=dot(q,f)
    projected.push([width*(.5+dot(q,right)*focal/z),height*.5-width*dot(q,up)*focal/z,1/z])
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>projected[i])
    if(a[2]<=0||b[2]<=0||c[2]<=0)continue
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001)continue
    const left=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),rightmost=Math.min(width,Math.ceil(Math.max(a[0],b[0],c[0])))
    const top=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),base=Math.min(height,Math.ceil(Math.max(a[1],b[1],c[1])))
    const rgb=ids.map(i=>{
      const n=point(g.norm,i),view=-dot(n,f)
      const amount=g.finish[2*i+1]===70?1.49:.58+.59*Math.max(0,.83*n[1]-.44*n[0]+.32*n[2])+.28*Math.max(0,view)
      return g.tint.slice(i*4,i*4+3).map(v=>amount*v*255)
    })
    for(let y=top;y<base;y++)for(let x=left;x<rightmost;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1],i=(dx*v[1]-dy*v[0])/D,k=(dy*u[0]-dx*u[1])/D
      if(i<0||k<0||i+k>1)continue
      const z=1/(a[2]+i*u[2]+k*v[2]),j=x+width*y
      if(z>=depth[j])continue
      depth[j]=z
      for(let c=0;c<3;c++)data[3*j+c]=Math.min(255,Math.round(rgb[0][c]*(1-i-k)+rgb[1][c]*i+rgb[2][c]*k))
    }
  }
  for(let k=0;k<depth.length;k++)if(Number.isFinite(depth[k])){
    let ao=0
    for(const j of [1,-1,width,-width,width+1,width-1,-width+1,-width-1]){
      if(depth[k+j]+.013<depth[k])ao+=.037
      if(depth[k+j*6]+.081<depth[k])ao+=.022
      if(depth[k+j*23]+.28<depth[k])ao+=.019
    }
    for(let c=0;c<3;c++)data[k*3+c]*=1-ao
  }
  return {data,depth}
}

function planes(g,a,lo=-Infinity){
  const {pos,idx,uv}=g
  const triangles=[],u=(a+1)%3,v=(a+2)%3
  for(let n=0;n<idx.length;n+=3){
    const [p,q,r]=idx.slice(n,n+3).map(i=>point(pos,i))
    if(max(p[a],q[a],r[a])<lo)continue
    const b=sub(q,p),c=sub(r,p),det=b[u]*c[v]-b[v]*c[u]
    if(abs(det)<1e-12)continue
    const band=Math.floor((-4-uv[2*idx[n]+1])*.5)
    triangles.push({mat:g.finish[2*idx[n]+1],p,b,c,det,band,l:min(p[u],q[u],r[u]),h:max(p[u],q[u],r[u]),
      k:min(p[v],q[v],r[v]),j:max(p[v],q[v],r[v])})
  }
  return (s,t)=>{
    const out=[]
    for(const {l,h,k,j,p,b,c,det,band,mat} of triangles){
      if(s<l-1e-6||s>h+1e-6||t<k-1e-6||t>j+1e-6)continue
      const i=((s-p[u])*c[v]-(t-p[v])*c[u])/det,w=((t-p[v])*b[u]-(s-p[u])*b[v])/det
      if(i>=-1e-7&&w>=-1e-7&&i+w<=1.0000001)out.push({d:p[a]+i*b[a]+w*c[a],band,mat})
    }
    return out.sort((a,b)=>a.d-b.d)
  }
}

// Measure only visible surfaces of the production car. Test the
// opening between each pair of blades, the window above, registration
// die, the actual emitting ribbons, lower ducts and glazed rail return.
const {atZ}=await library('mobility/workshop/gtPlan.ts')
const mm=x=>+(x*1000).toFixed(2),range=a=>[mm(min(...a)),mm(max(...a))]
const poses=[
  [[-2.887,1.51,-4.982],[-.164,.682,-.834],1.05],
  [[-.027,.589,-4.478],[.011,.584,-2.104],1.129],
  [[.962,2.144,-3.12],[.114,.832,-1.88],.957],
  [[-1.278,.908,-2.994],[-.526,.654,-2.151],1.182],
  [[.574,.308,-3.399],[.172,.402,-2.171],1.082],
  [[2.873,.78,-2.427],[.812,.566,-1.793],1.41],
]
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const work=new Works(),key=[theme,d].join('/')
    fleet(work,theme,17,d)
    const {g}=work,idx=[],vent=[],glass=[]
    const count=g.idx.length/3
    check(count<=[6000,26000,62000][d],key,'triangle budget',count)
    for(let i=0;i<g.idx.length;i+=3){
      const ids=g.idx.slice(i,i+3),v=ids.map(n=>point(g.pos,n))
      if(v.some(p=>p[2]< -1.966)&&v.some(p=>p[1]<.897))idx.push(...ids)
      if(v.some(p=>p[2]< -1.733)&&v.some(p=>p[1]>.789))vent.push(...ids)
      if(v.some(p=>p[2]< -1.067)&&v.some(p=>p[1]>.918))glass.push(...ids)
    }
    const face=planes({pos:g.pos,idx,uv:g.uv,finish:g.finish},2)
    const deck=planes({pos:g.pos,idx:vent,uv:g.uv,finish:g.finish},1)
    const view=planes({pos:g.pos,idx:glass,uv:g.uv,finish:g.finish},2)
    const end=(x,y)=>face(x,y)[0]
    let airknife=0,track=0,bladeRays=0,glazing=0,signal=0,dark=0,plate=0,sections=0
    const depths=[],curls=[],rails=[],fins=[],lenses=[]
    for(const s of [-1,1]){
      for(const k of [.011,.133,.254,.326,.401]){
        const x=s*k,a=[]
        let exposed=false,blades=0
        for(let i=0;i<=270;i++){
          const z=-1.769-i*.001
          const p=deck(z,x).at(-1)
          if(!p){check(false,key,'absent bed',x,z);continue}
          const h=p.d-atZ(z)[4]
          if(h>.008&&!exposed)blades++
          exposed=h>.008
          a.push(h)
          bladeRays++
        }
        check(blades===3&&min(...a)<-.021&&max(...a)>.031,key,'louvers',x,blades,...range(a))
        const peak=[0,1,2].map(j=>max(...a.slice(j*91,(j+1)*91)))
        check(peak[0]>peak[1]+.001&&peak[1]>peak[2]+.001,key,'foil rake',x,...peak.map(mm))
        depths.push(max(...a)-min(...a))
      }
      for(let j=0;j<24;j++)for(let i=0;i<=21;i++){
        const x=s*(.009+.019*j),y=1.017+.0045*i
        const p=view(x,y)[0]
        check(p?.band===3,key,'backlight',x,y,p?.band,p?.d)
        glazing++
      }
      // The serviceable inboard reverse port displaces the lower
      // stop blade. The upper blade changes to amber after a 27 mm
      // unlit divider. Check every millimetre against the production
      // SEN guide stations, including the two intentional openings.
      for(const k of [.273,.378,.453,.552,.607,.649,.667,.708,.765]){
        const x=s*k,h=[],turn=[],runs=[]
        let exposed=false
        for(let j=0;j<=249;j++){
          const y=.532+j*.001
          const p=end(x,y)
          if(!p){check(false,key,'belt hole',x,y);continue}
          const stop=k>=.359&&abs(y-.605)<.019*.518*.82
          const upper=k<=.654&&abs(y-.709)<.019*.748*.82
          const amber=k>=.681&&abs(y-.709)<.019*.37*.82
          const expected=stop||upper?6:amber?9:0
          const actual=p.band===6||p.band===9?p.band:0
          check(actual===expected,key,'guide cross section',mm(x),mm(y),expected,actual)
          if(d&&k===.273&&abs(y-.605)<.011)
            check(p.mat===71&&abs(p.d+2.199)<1e-6,key,'reverse recess',x,y,p.mat,p.d)
          if(p.band===6||p.band===9){
            if(!exposed)runs.push(y)
            exposed=true
            check(abs(-p.d-2.205)<.00001,key,'light plane',x,y,p.d)
            if(p.band===6)h.push(y)
            else turn.push(y)
            signal++
          }else exposed=false
          if(y>.568&&y<.73)lenses.push(p.d)
          if(y>.584&&y<.725&&p.mat===69)dark++
          sections++
        }
        const depth=2.205+max(...lenses)
        const red=(k>=.359?17:0)+(k<=.654?23:0)
        const amber=k>=.681?11:0
        const cells=(k<.359||k>.654&&k<.681)?1:2
        check(runs.length===cells&&h.length===red&&turn.length===amber,key,'guide spans',x,runs.length,h.length,turn.length)
        // Keep the registered emitting surfaces at their original
        // plane. The deeper blind rebate draws up toward the shoulder.
        const bed=k<.359?.048+.005*(k-.257)/.102:k<=.654?.053-.004*(k-.359)/.295:
          k<.681?.049-.003*(k-.654)/.027:.046-.012*(k-.681)/.108
        check(abs(depth-bed)<.0001,key,'reflector rebate',x,mm(depth),mm(bed))
        rails.push(depth)
        lenses.length=0
      }
      for(let j=0;j<=22;j++){
        const x=s*(.327+.016*j),a=[]
        for(let i=0;i<=151;i++){
          const p=end(x,.348+.001*i)
          if(p)a.push(p.d)
        }
        const drop=max(...a)-min(...a)
        if(d)check(a.length===152&&drop>.015&&drop<.089,key,'cooling fins',x,a.length,mm(drop))
        if(d){
          // Each side has two air knives against a continuous dark
          // interior. Count peaks above each local trough. Ignore the
          // rolled outer sill at either end of the sample interval.
          const parts=[a.slice(15,61),a.slice(85,127)]
          for(const bank of parts){
            const crown=min(...bank),bed=max(...bank)
            check(crown> -2.181&&bed-crown>.013,key,'extractor buried',x,mm(-crown),mm(bed-crown))
            airknife++
          }
        }
        fins.push(drop)
      }
      for(let i=0;i<=20;i++){
        const x=s*(.191+.014*i),a=[]
        for(let j=0;j<=36;j++){
          const p=end(x,.755+.0031*j)
          if(p)a.push(p.d)
        }
        check(a.length===37,key,'pressure lip',x,a.length)
        curls.push(max(...a)-min(...a))
        for(const j of [0,1,2,3]){
          const depth=2.069+j*.025
          const step=deck(-depth,x).at(-1)?.d
          check(Number.isFinite(step)&&step>.87&&step<.956,key,'lip track',x,depth,step)
          track++
        }
      }
    }
    check(!dark,key,'paint through the lamp tray',dark)
    for(let i=-12;i<=12;i++)for(let j=-10;j<=10;j++){
      const x=i*.005,y=.452+j*.0043
      const t=end(x,y)
      check(t?.mat===72&&abs(-t.d-2.176)<1e-5,key,'registration',x,y,t?.d,t?.mat)
      plate++
    }
    console.log(key,JSON.stringify({triangles:count,airknife,track,bladeRays,glazing,signal,sections,plate,
      foilMM:range(depths),railMM:range(rails),lipMM:range(curls),finsMM:range(fins),paint:dark}))
    if(!sharp)continue
    for(const [i,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i%3*(W+gapPixels),top:(d===2?Math.floor(i/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('keystone-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
