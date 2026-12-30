// Assembled Vesper geometry, including the underlying shared iron
// flanges. Check exposed paint on both formed returns, tunnel and
// divider depth, continuity and the foot positions relative to the rail.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=720,H=405,gapPixels=5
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
    const i=idx[n]*4,colour=g.tint.slice(i,i+3).map(v=>Math.round(v*4096)).join('/')
    triangles.push({colour,mat:g.finish[2*idx[n]+1],p,b,c,det,band,l:min(p[u],q[u],r[u]),h:max(p[u],q[u],r[u]),
      k:min(p[v],q[v],r[v]),j:max(p[v],q[v],r[v])})
  }
  return (s,t)=>{
    const out=[]
    for(const {l,h,k,j,p,b,c,det,band,mat,colour} of triangles){
      if(s<l-1e-6||s>h+1e-6||t<k-1e-6||t>j+1e-6)continue
      const i=((s-p[u])*c[v]-(t-p[v])*c[u])/det,w=((t-p[v])*b[u]-(s-p[u])*b[v])/det
      if(i>=-1e-7&&w>=-1e-7&&i+w<=1.0000001)out.push({d:p[a]+i*b[a]+w*c[a],band,mat,colour})
    }
    return out.sort((a,b)=>a.d-b.d)
  }
}

function compress(work){
  const p=work.g.pos
  for(const [start,end,v,u] of work.uniforms){
    if(abs(u-.343*.25)>1e-7||![-1.51,1.49].some(z=>abs(v+32+z)<1e-6))continue
    for(let i=start;i<end;i++){
      const q=i*3,y=p[q+1],z=p[q+2]+32+v
      if(y>=.0449)continue
      const cut=max(0,.343-Math.hypot(y-.343,z))
      const t=min(1,max(0,(cut-.008)/.025))
      p[q+1]+=max(0,.0119+cut-y)*(1-t*t*(3-2*t))
    }
  }
}

const mm=n=>+(1000*n).toFixed(3)
function street(center,[dx,dz],from,at,fov){
  const local=world=>{
    const [x,y,z]=sub(world,center)
    return [x*dz-z*dx,y,x*dx+z*dz]
  }
  return [local(from),local(at),.28125/Math.tan(fov/2)]
}
const poses=[
  street([865.4812603199953,431.9885,-6015.008574421347],[.6075719279401185,.7942646614190558],
    [869.390743530379,432.6784586,-6017.715643184189],[865.5298660742304,432.70423999999997,-6014.945033248433],.8853715777941633),
  [[2.081,.44,2.476],[.865,.325,2.061],2.062],
  [[-2.1,.617,-.714],[-.917,.477,-.883],1.92],
  [[1.607,.184,2.319],[.868,.248,2.169],2.04],
  [[-1.544,.613,3.313],[-.855,.369,2.09],1.577],
  [[-4.017,1.126,.906],[-.446,.571,-.643],.756]
]
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const work=new Works(),key=theme+'/'+d
    fleet(work,theme,10,d)
    const {g}=work,count=g.idx.length/3
    check(count<=[6000,26000,62000][d],key,'triangle budget',count)
    // Use both lateral faces, skip complete triangles buried below
    // the lower spindle housing or above the quarter intake.
    const idx=[]
    for(let n=0;n<g.idx.length;n+=3){
      const tri=g.idx.slice(n,n+3)
      if(tri.every(i=>abs(g.pos[i*3])<.771)||tri.every(i=>g.pos[3*i+1]>.655))continue
      if(tri.every(i=>g.pos[3*i+1]<.167))continue
      idx.push(...tri)
    }
    const sample=planes({idx,pos:g.pos,tint:g.tint,uv:g.uv,finish:g.finish},0)
    let rays=0,paint=0,total=0,step=0,slot=1,divider=1,lip=1,gap=0
    for(const sign of [-1,1]){
      const hit=(y,z)=>{
        rays++
        const p=sample(y,z).at(sign<0?0:-1)
        return {d:p?sign*p.d:0,colour:p?.colour}
      }
      const reference=hit(.609,.419)
      check(reference.d>.897&&reference.colour,key,'reference door',sign,reference.d)
      for(const [a,b] of [[1.923,2.109],[-1.943,-2.063]]){
        let previous=0
        for(let i=0;i<=48;i++){
          const z=a+(b-a)*i/48
          for(let j=0;j<=32;j++){
            const y=.22+j*.0047,p=hit(y,z)
            if(p.d<.796)gap++
            if(y>=.274&&y<=.338){
              if(reference.colour===p.colour)paint++
              else if(total-paint<10)console.log(key,'substrate',sign,y,z,p)
              total++
            }
          }
          const crown=hit(.319,z)
          if(previous)step=max(step,abs(crown.d-previous))
          previous=crown.d
          const shoe=hit(.23,z)
          lip=min(lip,shoe.d)
        }
      }
      // Survey the junction itself. The old test stopped 49 mm
      // short of the crack on the axle side. Only the 8 mm wide
      // seal on the two close models should interrupt body colour.
      {
        let gap=0,seam=0,strays=0,step=0,drop=0,guard=1,low=1,high=0
        const rear=Array(21).fill(0)
        for(let station=0;station<=164;station++){
          const z=-2.245+station*.00193
          for(let row=0;row<=20;row++){
            const y=.275+.0032*row
            const sample=hit(y,z)
            if(station)step=max(step,abs(rear[row]-sample.d))
            rear[row]=sample.d
            if(sample.d<.826)gap++
            if(sample.colour!==reference.colour){
              if(d&&abs(z+2.105-.037*(.342-.519))<=.004005)seam++
              else if(strays++<3)console.log(key,'exposed substrate',sign,y,z,sample)
            }
          }
          // First outward-facing edge found from the road. The old
          // curved foot recoiled 30 mm towards the centre of the car.
          for(let k=0;k<=36;k++){
            const y=.191+.002*k
            const p=hit(y,z)
            if(p.d<.835)continue
            if(station)drop=max(drop,abs(y-high))
            high=y
            low=min(low,y)
            guard=min(guard,hit(y+.019,z).d)
            break
          }
        }
        check(!gap&&!strays,key,'exposed heel',gap,strays)
        check(d?seam>=63&&seam<=105:!seam,key,'lost reveal',seam)
        check(step<.006,key,'steel step mm',mm(step))
        check(drop<.009&&guard>.845&&low<.212,key,'edge mm',mm(drop),mm(guard),mm(low))
        console.log(key,sign,'heel',{step:mm(step),drop:mm(drop),guard:mm(guard),low:mm(low),gap,seam,strays})
      }
      // A running highlight is only as straight as its rolling edge.
      // Measure each section of the painted cheek against both returns.
      if(d){
        let reveal=1,worst=0,low=1,high=0
        for(let j=0;j<=73;j++){
          const z=-2.07+j*.002
          const edge=hit(.342,z).d
          const width=edge-hit(.348,z).d
          const shoulder=edge-hit(.335,z).d
          reveal=min(reveal,width)
          worst=max(worst,abs(shoulder-.00318))
          low=min(low,shoulder);high=max(high,shoulder)
        }
        check(reveal>.0038,key,'lost lip',sign,mm(reveal))
        check(worst<.00177,key,'changing crown',sign,mm(low),mm(high))
        console.log(key,sign,'bead',{reveal:mm(reveal),min:mm(low),max:mm(high)})
      }
      // A lower rub strip and the deep shadow above are straight,
      // even through the door gap. A spare lifting point lives by the
      // rear seat and must remain below the top shoulder of this rail.
      for(let j=0;j<90;j++){
        const z=-.631+j*.0175
        const heel=hit(.197,z),rake=hit(.232,z),joint=hit(.259,z)
        check(abs(heel.d-.952)<.0001&&heel.colour!==reference.colour,key,'rub strip',sign,z,heel.d)
        check(heel.d-rake.d>.022&&joint.d>rake.d+.009,key,'rail undercut',sign,z,heel.d,rake.d,joint.d)
      }
      // Check the crest of the visible lip where the side return
      // takes over. Avoid the deliberate rolled edge at the base.
      let kink=0,narrow=1,span=0
      for(const y of [.2235,.2242,.2256,.2274,.2288]){
        const a=[]
        for(let i=0;i<112;i++){
          const z=2.145+i*.001
          const x=hit(y,z).d
          if(i)kink=max(kink,abs(x-a[i-1]))
          narrow=min(narrow,x)
          a.push(x)
        }
        span=max(span,max(...a)-min(...a))
      }
      check(kink<.0025&&span<.019&&narrow>.845,key,sign,'turned lip continuity',mm(kink),mm(narrow),mm(span))
      // Confirm that the very same bead station is used on both
      // panels, at every detail, rather than merely overlapping.
      let count=0
      const y=.214,skirt=(.513-y)/.319,t=(.894-.59)/.307
      const edge=[sign*(.894-.994*.015-.017*t*skirt),y,2.224+.11*.015-skirt*skirt*(.032+.017*t)*(.074/.221)]
      for(let i=0;i<g.pos.length;i+=3){
        if(abs(g.pos[i]-edge[0])<1e-6&&abs(g.pos[i+1]-y)<1e-6&&abs(g.pos[i+2]-edge[2])<1e-6)count++
      }
      check(count>=2,key,sign,'missing common seat',count,edge.join(' '))
      console.log(key,sign,'seated pressure lip',{count,kink:mm(kink),narrow:mm(narrow),span:mm(span)})
      // The taper from bumper to arch must carry a continuous sweep.
      // Catch an exposed cheek by looking past the old spat end.
      for(const y of [.278,.303,.331]){
        let last=0,step=0,low=99,high=0
        for(let i=0;i<=160;i++){
          const z=1.9001+.00219*i,a=hit(y,z)
          if(i)step=max(step,abs(a.d-last))
          low=min(low,a.d);high=max(high,a.d)
          last=a.d
        }
        check(low>.808&&high>.855&&step<.0075,key,'nose return',sign,y,mm(low),mm(high),mm(step))
      }
      for(const z of [-.994,-.964,-.927,-.904]){
        const wing=hit(.604,z),upper=hit(.533,z),lower=hit(.458,z),foil=hit(.4868,z)
        slot=min(slot,wing.d-max(upper.d,lower.d))
        divider=min(divider,foil.d-max(upper.d,lower.d))
        check(min(upper.d,lower.d)>.851,key,'open tunnel backing',sign,z,upper.d,lower.d)
      }
    }
    check(!gap,key,'open apron',gap)
    check(lip>.799,key,'skin retracted under apron',mm(lip))
    check(step<.009,key,'abrupt change at knee',mm(step))
    check(paint===total,key,'exposed substrate',paint,total)
    check(slot>(d?.019:.009),key,'intake wall depth',mm(slot))
    check(divider>(d?.017:.009),key,'foil depth',mm(divider))
    if(d===2)check(slot>.033&&divider>.026,key,'visible throat',mm(slot),mm(divider))
    console.log(key,JSON.stringify({count,rays,paint,total,slot:mm(slot),divider:mm(divider),step:mm(step),lip:mm(lip),gap}))
    if(!sharp)continue
    compress(work)
    for(const [i,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i%3*(W+gapPixels),top:(d===2?Math.floor(i/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('lacing-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
