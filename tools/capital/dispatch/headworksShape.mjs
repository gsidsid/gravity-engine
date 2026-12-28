// Hosted Node 24 with apps/web's installed sharp. Build actual A1 meshes
// at matching dimensions, strip every tint and hold all cameras fixed.
// Orthographic projection allows a true common metre scale on the sheet.
import { createRequire } from 'node:module'
import { Works,library,root } from '../terrace/load.mjs'
const sharp=createRequire(new URL('station.ts',root))('sharp')
const {stay}=await library('interline/stay.ts')
const {stayForm}=await library('interline/staySurvey.ts')
const {interline}=await library('interline/index.ts')
const {interlinePier}=await library('interline/piers.ts')
const {bay}=await library('interline/bay.ts')
const {atrium}=await library('interline/atrium.ts')

const lod=+(process.env.DETAIL??2),pitch=+(process.env.PITCH??3.25)
const span=144,depth=128,names=['Range','Frost','Copper'],themes=['alpine','ice','badlands']
const lenses=[
  {title:'SIDE',turn:0,rise:0},
  {title:'FRONT',turn:-90,rise:0},
  {title:'THREE-QUARTER',turn:-36,rise:18}
]
const cap=68,edge=48,label=199,bar=24,ss=2
const at=(x,y,z)=>[x,y,z]
const ink=[24,44,47]

function build(theme,station){
  const w=new Works(),g=w.g
  function road(a,b){
    const n=Math.ceil((b-a)/64),width=(b-a)/n
    for(let j=0;j<n;j++){
      const base=g.pos.length
      interline(w,theme,lod,1)
      for(let i=base;i<g.pos.length;i+=3)g.pos[i]=a+(j+.5)*width+width*g.pos[i]/64
    }
  }
  if(station){
    atrium(w,theme,lod,depth)
    road(21,85)
  }else{
    const {tail}=stayForm(span,0,depth)
    bay(w,theme,lod,1,depth,true)
    stay(w,theme,lod,span,0,depth)
    const base=g.pos.length
    interlinePier(w,theme,lod,1,depth+7.36)
    for(let i=base;i<g.pos.length;i+=3)g.pos[i]+=span
    road(21,span)
    road(span,tail+12)
  }
  if(!g.idx.length||!g.pos.every(Number.isFinite))throw Error('invalid drawing '+theme)
  console.log(station?'terminal':'approach',theme,'triangles',g.idx.length/3)
  return {pos:g.pos,idx:g.idx,norm:g.norm}
}

// Use one set of field limits across the three climates. Both cameras
// below the horizon stay level, and each height datum is shared.
function camera(lens,meshes){
  const t=Math.PI*lens.turn/180,a=Math.PI*lens.rise/180
  const c=Math.cos(t),s=Math.sin(t),u=Math.sin(a),v=Math.cos(a)
  const project=(x,y,z)=>{
    const k=-s*x+c*z
    return at(c*x+s*z,-v*y+u*k,v*k+u*y)
  }
  let l=Infinity,r=-Infinity,b=-Infinity,h=Infinity
  for(const {pos} of meshes)for(let i=0;i<pos.length;i+=3){
    const [x,y]=project(pos[i],pos[i+1],pos[i+2])
    l=Math.min(l,x);r=Math.max(r,x);h=Math.min(h,y);b=Math.max(b,y)
  }
  return {...lens,l,r,h,b,project,w:Math.ceil((r-l)*pitch)+cap}
}

function plot({pos,idx,norm},view){
  const {project,w,h,cx,cy}=view,W=ss*w,H=ss*h
  const z=new Float32Array(W*H).fill(-Infinity),light=new Uint8Array(z.length)
  const p=new Float32Array(pos.length)
  for(let i=0;i<pos.length;i+=3){
    const q=project(pos[i],pos[i+1],pos[i+2])
    p[i]=ss*(cx+q[0]*pitch);p[i+1]=ss*(cy+q[1]*pitch);p[i+2]=q[2]
  }
  for(let i=0;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
    const x=p[a],y=p[a+1],ax=p[b]-x,ay=p[b+1]-y,bx=p[c]-x,by=p[c+1]-y
    const determinant=ax*by-ay*bx
    if(Math.abs(determinant)<1e-7)continue
    const x0=Math.max(0,Math.floor(x+Math.min(0,ax,bx))),x1=Math.min(W-1,Math.ceil(x+Math.max(0,ax,bx)))
    const y0=Math.max(0,Math.floor(y+Math.min(0,ay,by))),y1=Math.min(H-1,Math.ceil(y+Math.max(0,ay,by)))
    const az=p[b+2]-p[a+2],bz=p[c+2]-p[a+2]
    const n=project(norm[a],norm[a+1],norm[a+2])
    const value=84+114*Math.max(0,-n[0]*.36-n[1]*.679+n[2]*.639)-24*n[1]
    for(let j=y0;j<=y1;j++)for(let k=x0;k<=x1;k++){
      const U=k+.5-x,V=j+.5-y
      const du=(U*by-V*bx)/determinant,dv=(V*ax-U*ay)/determinant
      if(du<0||dv<0||du+dv>1)continue
      const q=j*W+k,d=p[a+2]+az*du+bz*dv
      if(d<=z[q])continue
      z[q]=d;light[q]=value
    }
  }
  const shade=Buffer.alloc(W*H*4),shape=Buffer.alloc(W*H*4),mask=new Uint8Array(W*H)
  const dirs=[1,-1,W,-W,W+1,W-1,-W+1,-W-1]
  for(let i=0,j=0;i<z.length;i++,j+=4)if(Number.isFinite(z[i])){
    let ao=0
    for(const dir of dirs){
      if(z[i+dir]>z[i]+.48)ao+=.076
      if(z[i+dir*7]>z[i]+2.37)ao+=.037
      if(z[i+dir*19]>z[i]+6.4)ao+=.013
    }
    const value=Math.max(34,Math.round(light[i]*(1-ao)))
    shade[j]=value-7;shade[j+1]=value;shade[j+2]=value+2
    shape[j]=ink[0];shape[j+1]=ink[1];shape[j+2]=ink[2]
    shape[j+3]=shade[j+3]=255;mask[i]=1
  }
  const reduce=buf=>sharp(buf,{raw:{width:W,height:H,channels:4}}).resize(w,h).png().toBuffer()
  return {shape:reduce(shape),shade:reduce(shade),mask}
}

function compare(views,rows){
  for(const [v,{title}] of views.entries()){
    for(const [a,b] of [[0,1],[0,2],[1,2]]){
      const l=rows[a][v].mask,r=rows[b][v].mask
      let union=0,intersection=0
      for(let i=0;i<l.length;i++){
        union+=l[i]|r[i];intersection+=l[i]&r[i]
      }
      if(!union||union===intersection)throw Error('missing or identical projections '+title)
      console.log(title,names[a],names[b],'shared silhouette / union',+(intersection/union).toFixed(4))
    }
  }
}

function backdrop(width,height,views,rowHeight,station,shaded){
  const black='#162b2f',dark='#375359',faint='#adc0ba'
  const svg=[`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="DejaVu Sans, sans-serif">`,
    '<rect width="100%" height="100%" fill="#eef2ee"/>']
  const text=(x,y,value,size=24,fill=black,weight=400,anchor='start',spacing=0)=>
    svg.push(`<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" letter-spacing="${spacing}">${value}</text>`)
  const line=(x,y,a,b,f=faint,w=1)=>svg.push(`<line x1="${x}" y1="${y}" x2="${a}" y2="${b}" stroke="${f}" stroke-width="${w}"/>`)
  const route=station?'Highway transfer tower':'Lift house and approach span'
  text(edge,60,'A1',34,'#29786f',700)
  text(edge+91,60,route,38,black,700)
  text(width-edge,59,shaded?'NEUTRAL SHADING':'SILHOUETTES',19,dark,700,'end',2)
  text(edge,102,(station?'64 m approach':'144 m first span')+'   /   128 m lift travel   /   Shared orthographic scale',21,dark)
  line(edge,127,width-edge,127,dark,2)
  const labels=station?['Rescue post','Heat recovery','Service crane']:['Cable stays','Snow gallery','Box truss']
  let left=edge+label
  for(const view of views){
    text(left+view.w*.5,167,view.title,18,dark,700,'middle',2)
    for(let j=0;j<3;j++){
      const top=186+j*rowHeight
      if(view.rise===0)for(const h of [0,-depth]){
        const y=top+view.cy-h*pitch
        line(left,y,left+view.w,y,'#cad8d3',1.5)
        line(left,y,left+11,y,dark,2.5)
      }
    }
    left+=view.w+bar
  }
  for(let j=0;j<3;j++){
    const top=186+j*rowHeight
    line(edge,top,width-edge,top)
    text(edge,top+49,'0'+(j+1),20,'#29786f',700)
    text(edge,top+95,names[j],34,black,700)
    text(edge,top+127,labels[j],18,dark)
    text(edge,top+views[0].cy+6,'Road  ±0 m',17,dark)
    text(edge,top+views[0].cy+depth*pitch+6,'Lift  −128 m',17,dark)
  }
  line(edge,height-81,width-edge,height-81,dark,2)
  text(edge,height-34,'A1    /    ENGINEERING STUDY',18,dark,700,'start',1)
  const end=width-edge,beg=end-50*pitch
  line(beg,height-42,end,height-42,black,3)
  for(const x of [beg,end,(beg+end)*.5])line(x,height-52,x,height-32,black,2)
  text(beg-16,height-35,'50 m',19,dark,500,'end')
  return Buffer.from(svg.join('')+'</svg>')
}

async function board(station){
  const meshes=themes.map(theme=>build(theme,station))
  const views=lenses.map(lens=>camera(lens,meshes))
  // Use one vertical window for the two level views and centre the
  // oblique view on its own projected extent, retaining the same scale.
  const rowHeight=Math.ceil(Math.max(...views.map(v=>v.b-v.h))*pitch)+cap
  for(const view of views){
    view.cx=view.w/2-pitch*(view.l+view.r)*.5
    view.cy=rowHeight/2-pitch*(view.h+view.b)*.5
    view.h=rowHeight
  }
  const width=edge*2+label+views.reduce((a,v)=>a+v.w,0)+2*bar,height=267+3*rowHeight
  const rows=meshes.map(m=>views.map(v=>plot(m,v)))
  compare(views,rows)
  for(const kind of ['shape','shade']){
    const base=backdrop(width,height,views,rowHeight,station,kind==='shade')
    const layers=[]
    for(const [j,row] of rows.entries()){
      let left=edge+label
      for(const [k,picture] of row.entries()){
        layers.push({input:await picture[kind],left,top:186+j*rowHeight})
        left+=views[k].w+bar
      }
    }
    const file='a1-'+(station?'terminal-':'')+kind+'.png'
    await sharp(base).composite(layers).png().toFile(file)
    console.log(file,width,height,pitch+' px/m')
  }
}
await board(false)
if(process.env.STATION==='1')await board(true)
