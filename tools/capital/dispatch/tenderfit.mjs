// Hosted Node 24. Independent taxi assemblies, contact patches on the
// four surveyed score boxes, boarding clearance and gate-frame cameras.
import {writeFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {commandYard}=await library('fabric/command.ts')
const {localPads}=await library('harbours/localair/locations.ts')
const {tender}=await library('harbours/localair/tender.ts')
const {sub,dot,cross,X,Y,Z}=await library('../vessel/geometry.ts')
const themes=process.argv.length>2?process.argv.slice(2):(process.env.THEMES??'alpine,ice,badlands').split(',')
const eps=.000001
const at=(a,i)=>a.slice(i*3,i*3+3)
const fmt=p=>p.map(x=>+x.toFixed(5)).join(',')
const name=q=>q.method+' '+fmt(q.low.map((a,i)=>(a+q.high[i])/2))
function inside(tris,x,z){
  return tris.some(t=>{
    const ring=t.map(([u,,v],i)=>{
      const [a,,b]=t[(i+1)%3]
      return (x-u)*(b-v)-(z-v)*(a-u)
    })
    return ring.every(k=>k>=-eps)||ring.every(k=>k<=eps)
  })
}
function zone(label,l,r,lo,hi,a,b){
  return {label,centre:[l+r,lo+hi,a+b].map(v=>v*.5),r:[r-l,hi-lo,b-a].map(v=>v*.5-eps)}
}
function strike(t,n,z){
  const {centre:c,r}=z
  function split(a){
    const h=Math.abs(a[0])*r[0]+Math.abs(a[1])*r[1]+Math.abs(a[2])*r[2]
    if(h<1e-12)return false
    const d=dot(c,a),u=dot(a,t[0]),v=dot(a,t[1]),w=dot(a,t[2])
    return Math.max(u,v,w)<d-h||Math.min(u,v,w)>d+h
  }
  if(split(X)||split(Y)||split(Z)||split(n))return false
  for(const [i,p] of t.entries()){
    const v=sub(t[(i+1)%3],p)
    if(split(cross(v,X))||split(cross(v,Y))||split(cross(v,Z)))return false
  }
  return true
}
const clear=[
  zone('accessible lift',-11.37,-8.663,.18,6.94,-1.142,1.142),
  zone('lift doorstep',-8.642,-7.079,4.421,6.94,-1.143,1.143),
  zone('top landing',7.061,8.712,4.421,6.94,-1.143,1.143),
  zone('toe',16.312,19.917,.176,2.696,-1.143,1.143),
]
for(const s of [-1,1])clear.push(zone('ramp route',s*19.679-1.42,s*19.679+1.42,.17,2.91,-23,1.143))
for(let j=0;j<24;j++){
  const a=8.726+j*.315,h=(24-j)*4.39/25
  clear.push(zone('stair '+j,a+.008,a+.311,h+.026,h+2.496,-1.12,1.12))
}

let draws=0,errors=0
for(const theme of themes){
  const p=localPads(theme)[2],base=[p.x,p.y,p.z]
  const local=a=>a.map((x,i)=>base[i]+x)
  const code=theme==='alpine'?'range':theme==='ice'?'frost':'copper'
  const cameras=[
    ['tail',[3,2.5,-37],[0,4,0],.83],
    ['cockpit',[-9.73,5.57,47.8],[0,6.2,5.2],.858],
    ['high-quarter',[42.6,23,-39.7],[0,5,0],.803],
    ['stairs',[24.7,2.07,-5.16],[6.21,5.42,-.84],.8],
    ['power',[24.82,7.31,-19.351],[10.18,5.11,-10.827],.754],
    ['wide',[-51,28,44],[0,5.6,0],.779]
  ].map(([n,a,b,f])=>[code+'-taxi-'+n,local(a),local(b),f])
  writeFileSync('tender-'+theme+'.json',JSON.stringify(cameras))
  for(const digit of process.env.DETAIL??'012'){
    const d=+digit,id=theme+'/'+d,issues=new Set(),w=new Works(),done=capture(w)
    tender(commandYard(w,theme,d),p)
    const parts=done(),g=w.g,{idx,pos,norm}=g,seen=new Set(),contacts=[],patch=[]
    for(let i=0;i<pos.length;i++)pos[i]-=base[i%3]
    for(const q of parts)for(let i=0;i<3;i++){
      q.low[i]-=base[i];q.high[i]-=base[i]
    }
    if(!idx.length||![pos,norm,g.uv,g.tint,g.finish].every(a=>a.every(Number.isFinite)))issues.add('stream')
    let area=0,top=-1,side=[0,0]
    for(let i=0,j=0;i<idx.length;i+=3){
      while(j+1<parts.length&&idx[i]>=parts[j].end)j++
      const q=parts[j],ids=idx.slice(i,i+3),t=ids.map(a=>at(pos,a)),[a,b,c]=t
      const n=cross(sub(b,a),sub(c,a)),key=t.map(fmt).sort().join('/')
      if(Math.hypot(...n)<1e-10||ids.some(a=>dot(n,at(norm,a))>=0))issues.add('winding '+name(q))
      if(seen.has(key))issues.add('repeated '+name(q))
      seen.add(key)
      for(const [x,y,z] of t){
        top=Math.max(y,top)
        if(y<-.051||y>14+eps||y>.16+eps&&(Math.abs(x)>18+eps||Math.abs(z)>18+eps||Math.hypot(x,z)>25+eps))
          issues.add('envelope '+name(q))
        if(y>3&&Math.abs(x)>16&&g.finish[2*ids[0]+1]===70)side[x<0?0:1]++
      }
      if(t.every(p=>Math.abs(p[1])<eps)&&n[1]>0){
        contacts.push(t);area+=.5*n[1]
      }
      if(q.high[1]>.16&&q.low[1]<6.95&&Math.min(...t.map(p=>Math.abs(p[0])))<23){
        for(const z of clear)if(strike(t,n,z))issues.add(z.label+' '+name(q))
      }
    }
    if(!side[0]||!side[1])issues.add('missing position lights')
    for(const s of [-1,1])for(const k of [-1,1]){
      let n=0
      for(const a of [-.44,0,.44])for(const b of [-.963,0,.963])
        if(inside(contacts,4.65*s+a,8.56*k+b))n++
      if(n<5)issues.add('missed survey target '+[s,k,n])
      patch.push(n)
    }
    if(area<12||top<11||top>=14)issues.add('contact or height')
    const planes=skins(g,parts)
    const loose=islands(g,parts).filter(row=>!row.every(q=>q.method==='face'&&q.high[1]<=.16))
    console.log(id,'tri',idx.length/3,'cap',+top.toFixed(3),'feet',+area.toFixed(3),patch.join(','),
      'sweeps',clear.length,'fit',issues.size,'planes',planes.length,'loose',loose.length)
    for(const [label,list] of [['fit',[...issues]],['planes',planes],['loose',loose.map(q=>q.length+' '+q.slice(0,3).map(name).join('/'))]])
      for(const t of list.slice(0,+(process.env.LIMIT??28)))console.log(id,label,t)
    draws++
    if(issues.size+planes.length+loose.length)errors++
  }
}
console.log({draws,errors})
if(!draws||errors&&process.env.STRICT!=='0')process.exitCode=1

// SHEET=1 draws all three craft from one frozen set of level and
// oblique cameras. Both products strip livery, lamps and weather.
if(process.env.SHEET==='1'){
  const {createRequire}=await import('node:module')
  const {root}=await import('../terrace/load.mjs')
  const sharp=createRequire(new URL('station.ts',root))('sharp')
  const pitch=+(process.env.PITCH??15),lod=+(process.env.SHEET_LOD??2)
  const names=['Range','Frost','Copper'],themes=['alpine','ice','badlands']
  const lenses=[
    {title:'TAIL',turn:180,rise:0},
    {title:'COCKPIT',turn:0,rise:0},
    {title:'BOARDING SIDE',turn:-90,rise:0},
    {title:'THREE-QUARTER',turn:-135,rise:28}
  ]
  const cap=52,edge=48,label=218,bar=17,ss=2
  const at=(x,y,z)=>[x,y,z]
  const ink=[24,44,47]

  function build(theme){
    const p=localPads(theme)[2],base=[p.x,p.y,p.z]
    const w=new Works(),done=capture(w)
    tender(commandYard(w,theme,lod),p)
    const g=w.g,parts=done(),pos=[],idx=[],norm=[]
    const remap=new Int32Array(g.pos.length/3).fill(-1)
    for(const q of parts){
      // The only paint faces at floor height are the two long routes
      // to the terminal. Keep the treads, shoes and lift in the study.
      if(q.method==='face'&&q.high[1]<p.y+.16)continue
      for(let j=q.start;j<q.end;j++){
        remap[j]=pos.length/3
        for(let k=0;k<3;k++){
          pos.push(g.pos[j*3+k]-base[k])
          norm.push(g.norm[j*3+k])
        }
      }
    }
    for(let i=0;i<g.idx.length;i+=3){
      const a=remap[g.idx[i]],b=remap[g.idx[i+1]],c=remap[g.idx[i+2]]
      if(Math.min(a,b,c)>=0)idx.push(a,b,c)
    }
    if(!idx.length||!pos.every(Number.isFinite))throw Error('invalid drawing '+theme)
    return {pos,idx,norm}
  }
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
        if(z[i+dir]>z[i]+.081)ao+=.076
        if(z[i+dir*7]>z[i]+.473)ao+=.037
        if(z[i+dir*19]>z[i]+1.32)ao+=.013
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

  function backdrop(width,height,views,rowHeight,shaded){
    const black='#162b2f',dark='#375359',faint='#adc0ba'
    const svg=[`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="DejaVu Sans, sans-serif">`,
      '<rect width="100%" height="100%" fill="#eef2ee"/>']
    const text=(x,y,value,size=24,fill=black,weight=400,anchor='start',spacing=0)=>
      svg.push(`<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" letter-spacing="${spacing}">${value}</text>`)
    const line=(x,y,a,b,f=faint,w=1)=>svg.push(`<line x1="${x}" y1="${y}" x2="${a}" y2="${b}" stroke="${f}" stroke-width="${w}"/>`)
    text(edge,60,'LOCAL AIR',30,'#29786f',700)
    text(edge+223,60,'Passenger liftcraft',38,black,700)
    text(width-edge,59,shaded?'NEUTRAL SHADING':'SILHOUETTES',19,dark,700,'end',2)
    text(edge,102,'Stand 03   /   Parked with boarding equipment deployed   /   Shared orthographic scale',21,dark)
    line(edge,127,width-edge,127,dark,2)
    const labels=['Observation cabin','Polar shuttle','Freight shuttle']
    let left=edge+label
    for(const view of views){
      text(left+view.w*.5,167,view.title,18,dark,700,'middle',2)
      for(let j=0;j<3;j++){
        const top=186+j*rowHeight
        if(view.rise===0)for(const h of [0]){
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
      text(edge,top+views[0].cy+6,'Pad level',17,dark)
    }
    line(edge,height-81,width-edge,height-81,dark,2)
    text(edge,height-34,'LOCAL AIR    /    ENGINEERING STUDY',18,dark,700,'start',1)
    const end=width-edge,beg=end-10*pitch
    line(beg,height-42,end,height-42,black,3)
    for(const x of [beg,end,(beg+end)*.5])line(x,height-52,x,height-32,black,2)
    text(beg-16,height-35,'10 m',19,dark,500,'end')
    return Buffer.from(svg.join('')+'</svg>')
  }

  async function board(){
    const meshes=themes.map(build)
    const views=lenses.map(lens=>camera(lens,meshes))
    // Use one vertical window for the level views and centre the
    // oblique view on its own projected extent, retaining the same scale.
    const rowHeight=Math.ceil(Math.max(...views.map(v=>v.b-v.h))*pitch)+cap
    for(const view of views){
      view.cx=view.w/2-pitch*(view.l+view.r)*.5
      view.cy=rowHeight/2-pitch*(view.h+view.b)*.5
      view.h=rowHeight
    }
    const width=edge*2+label+views.reduce((a,v)=>a+v.w,0)+bar*(views.length-1),height=267+3*rowHeight
    const rows=meshes.map(m=>views.map(v=>plot(m,v)))
    compare(views,rows)
    for(const kind of ['shape','shade']){
      const base=backdrop(width,height,views,rowHeight,kind==='shade')
      const layers=[]
      for(const [j,row] of rows.entries()){
        let left=edge+label
        for(const [k,picture] of row.entries()){
          layers.push({input:await picture[kind],left,top:186+j*rowHeight})
          left+=views[k].w+bar
        }
      }
      const file='tender-'+kind+'.png'
      await sharp(base).composite(layers).png().toFile(file)
      console.log(file,width,height,pitch+' px/m')
    }
  }
  await board()
}
