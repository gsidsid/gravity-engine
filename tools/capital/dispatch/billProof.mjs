// Contrast and stroke retention at true street pixel pitch, with bright
// glass behind both signs. Left-to-right = straight on, across the street,
// grazing view. Rows are old/new from -X, then old/new from +X.
// The control reuses only the lamps and footings that were unchanged.
// The two recorded spans below are the outgoing kerbopticd29 metalwork.
import assert from 'node:assert/strict'
import {registerHooks,createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const themes=(process.env.THEMES||'badlands,ice,alpine').split(',')
const oldMast=String.raw`
    box(skin,x,y-.091,v,.355,6.976,.238)
    box(nickel,x,y+3.316,v,.403,.185,.31)
    if(fine){
      for(const j of hands){
        const u=x+.392*j
        box(boot,u,base+.222,v,.193,.044,.255)
        t.pipe(brass,[u,base+.229,v],[u,base+.302,v],.074,6)
        t.beam(grey,[u,base+.212,v],[x+j*.107,foot+.695,v],.132,.117)
      }
      box(bronze,x,y+2.467,v+.119*k,.21,.338,.068)
    }
  }
  box(grey,x,roof-.135,z,.474,.153,3.943)
  box(seal,x,roof-.061,z,.51,.041,3.821)
  box(skin,x,roof+.058,z,.591,.201,4.037)
  box(black,x,foot+.184,z,.432,.34,3.742)
  box(steel,x,foot+.38,z,.356,.097,3.676)
  // Upper and lower sockets share the full-height inboard post.
  for(const a of [foot+.634,roof-.856]){
    box(black,x,a,17.053,.537,.524,.178)
    box(grey,x,a,17.663,.268,.243,1.226)
    if(fine){
      box(steel,x,a,18.084,.431,.364,.192)
      t.beam(copper,[x,a,17.103],[x,a+.414,18.153],.102,.096)
      eye(b,[x-.224,a,18.088],[-1,0,0],.106)
    }
  }
  if(fine){
    const m=z-1.403
    box(black,x,foot+.702,m,.332,.646,.361)
    box(bronze,x,foot+.834,m+.191,.24,.212,.109)
    flex(b,[x-.043,foot+.806,m+.206],[x+.041,foot+.359,z-.443],.306,.036,copper)
    flex(b,[x,roof-.792,17.52],[x,roof-.148,z-.617],.627,.047,boot)
    box(seal,x,roof-.21,z-.61,.216,.192,.213)
  }
  // Cold halls have a sealed, opal-faced case. The foundry district
  // keeps the hot side open between ceramic letter supports. The music
  // hall has a black acoustic grille behind a drawn ruby-glass spiral.
  const field=ice?enamel:dry?black:metal.satin(0x241820)
  box(field,x,y+.865,z,.206,4.644,3.168)
  box(skin,x,y-2.218,z,.296,1.407,3.191)
  box(steel,x,y-1.477,z,.348,.099,3.294)
  if(fine&&!ice)for(let i=0;i<12;i++)
    box(dry?bronze:grey,x,y-1.333+i*.395,z,.241,.042,3.177)

`
const oldLeg='          stroke(m,k*r,1.397-leg/2,.173,leg,.213)\n'
const hook=registerHooks({load(url,ctx,next){
 const f=next(url,ctx)
 if(url!==new URL('citykit/fitout/eveningBill.ts',root).href)return f
 const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
 const a=src.indexOf('export function eveningBill('),b=src.indexOf('    // A full-height inboard leg'),c=src.indexOf('  for(const s of hands){')
 const d=src.indexOf('          // Same dark flanges'),e=src.indexOf('          if(fine)stroke(bronze')
 assert(a>=0&&a<b&&b<c&&c<d&&d<e,'update the fitting control cutouts')
 const old=src.slice(a,b).replace('function eveningBill','function previous')+oldMast+src.slice(c,d)+oldLeg+src.slice(e)
 return {...f,source:src+'\n'+old}
}})
const {eveningBill,previous}=await library('fitout/eveningBill.ts')
hook.deregister()
const {buildingWorks}=await library('fabric/surfaces.ts')
const {address}=await library('../urban/fronts/site.ts')
const fixture=(theme,lod,op)=>{
 const w=new Works(),b=address(buildingWorks(w,theme),theme,4,lod)
 op(b)
 const target=[5.76,b.base+.328+3.424,b.v-2.166]
 return {g:w.g,target}
}
const ss=3,width=150,height=194,w=width*ss,h=height*ss
const at=(p,i)=>p.slice(3*i,3*i+3)
function read({g,target},side,offset) {
 const radius=35,angle=Math.PI/180*offset,dy=offset?10:0
 const [x0,y0,z0]=target,eye=[x0+side*radius*Math.cos(angle),y0-dy,z0+radius*Math.sin(angle)]
 const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
 const k=ss*.5*768/Math.tan(1.02*.5)
 const dp=new Float32Array(w*h),px=Buffer.alloc(w*h*3,249),mask=new Uint8Array(w*h)
 const sun=unit([-.498,.783,.532]),verts=[]
 for(let i=0;i<g.pos.length/3;i++) {
   const p=sub(at(g.pos,i),eye),d=dot(p,f)
   verts.push([w*.5-k*dot(r,p)/d,h*.5-k*dot(up,p)/d,1/d])
 }
 for(let idx=0;idx<g.idx.length;idx+=3) {
   const ids=g.idx.slice(idx,idx+3),[a,b,c]=ids.map(i=>verts[i]),p=sub(b,a),q=sub(c,a),d=p[0]*q[1]-p[1]*q[0]
   if(d<.00000001)continue
   const j=ids[0],lit=g.finish[j*2+1]===70,normal=at(g.norm,j)
   const label=g.pos[j*3+1]<y0-1.56
   const front=lit&&side*normal[0]>.999
   const type=front?(label?4:3):lit?2:1
   const lum=lit?1.28:.708+.526*Math.max(0,dot(normal,sun))-.207*dot(normal,f)
   const rgb=g.tint.slice(j*4,j*4+3).map(c=>Math.min(255,Math.round(255*c*lum)))
   const l=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),u=Math.min(w,Math.ceil(Math.max(a[0],b[0],c[0])))
   const t=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),v=Math.min(h,Math.ceil(Math.max(a[1],b[1],c[1])))
   for(let y=t;y<v;y++)for(let x=l;x<u;x++){
     const rx=x+.5-a[0],ry=y+.5-a[1],i=(rx*q[1]-ry*q[0])/d,j=(p[0]*ry-p[1]*rx)/d
     if(i<0||j<0||i+j>1)continue
     const depth=a[2]+p[2]*i+q[2]*j,index=y*w+x
     if(dp[index]>=depth)continue
     dp[index]=depth
     mask[index]=type
     px.set(rgb,3*index)
   }
 }
 const hist=[0,0,0,0,0]
 let naked=0,lightEdge=0
 for(let i=0;i<mask.length;i++){
   const a=mask[i];hist[a]++
   if(a!==3&&a!==4)continue
   for(const n of [i-1,i+1,i-w,i+w]){
     if(mask[n]===a||mask[n]===2)continue
     lightEdge++
     if(!mask[n])naked++
   }
 }
 return {hist,px,mask,exposed:naked/Math.max(1,lightEdge)}
}
let count=0
const errors=[]
for(const theme of themes) {
 const gallery=[]
 for(const lod of [1,2]) {
   const a=fixture(theme,lod,previous),b=fixture(theme,lod,eveningBill)
   console.log(theme,lod,'installation triangles',a.g.idx.length/3,b.g.idx.length/3)
   for(const side of [-1,1])for(const [col,slant] of [0,37,56].entries()) {
     const past=read(a,side,slant),now=read(b,side,slant)
     const row=side<0?0:2
     if(lod===1&&sharp)for(const [v,s] of [past,now].entries())gallery.push({input:await sharp(s.px,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer(),left:col*width,top:(row+v)*height})
     const key=theme+'/'+lod+'/'+side+'/'+slant
     let kept=0,same=0
     for(let i=0;i<past.mask.length;i++){
       if(past.mask[i]===4&&now.mask[i]===4)same++
       if(past.mask[i]===3&&now.mask[i]===3)kept++
     }
     const toPct=(s,n)=>+(100*s/Math.max(1,n)).toFixed(3)
     const label=toPct(same,past.hist[4]),symbol=toPct(kept,past.hist[3])
     const open=toPct(now.hist[0]-past.hist[0],w*h-past.hist[0])
     console.log(key,'lit pixels',Math.round(now.hist[3]/ss**2),'brand kept %',label,'tube kept %',symbol,'edge exposed %',toPct(now.exposed,1),'opening increase %',open)
     if(!(past.hist[3]>100&&past.hist[4]>70))errors.push(key+' control missing')
     if(label<99.8||symbol<97)errors.push(key+' occlusion')
     if(!slant&&now.exposed>.01||now.exposed>.09)errors.push(key+' glass leak')
     if(!slant&&open<7)errors.push(key+' silhouette unchanged')
     count++
   }
 }
 if(sharp)await sharp({create:{width:width*3,height:height*4,channels:3,background:'white'}}).composite(gallery).jpeg({quality:98}).toFile('billProof-'+theme+'.jpg')
}
console.log({count,errors})
assert.equal(errors.length,0)
