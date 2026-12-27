// Street notice stock. Narrow strips let a folded or rumpled page wrap
// around a drum without distorting the printed strokes into the shell.
import { type Coating,type V,add,mul,sub,unit,cross } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard } from '../mobility/coachwork.ts'
import { type XY } from '../mobility/machining.ts'
import { rand } from '../mobility/yardwear.ts'
import { alphabet } from '../market/signs.ts'

const news=metal.grit(0xb3a891),tar=metal.grit(0x353937),rust=metal.grit(0x823c29)
const blue=metal.grit(0x405154),rag=metal.grit(0x887961)
const carbon=metal.grit(0x2d3130),ink=metal.grit(0x3f3831),shade=metal.grit(0x6f6757)
const wheat=metal.grit(0xa79772),starch=metal.grit(0x9f9e8f)
type Corner={x:number,y:number,edge:boolean}
type Sheet=(u:number)=>{point:V,normal:V}
type Sample={p:V,q:V,n:V,lo:number,hi:number}
const up:V=[0,1,0]

function clip(path:Corner[],k:number,dir:number){
  const out:Corner[]=[]
  for(let i=0;i<path.length;i++){
    const a=path[i],b=path[(i+1)%path.length]
    const d=(a.x-k)*dir,f=(b.x-k)*dir
    if(d>=0)out.push(a)
    if(d*f<0){
      const t=d/(d-f)
      out.push({x:k,y:a.y+(b.y-a.y)*t,edge:d<0&&a.edge})
    }
  }
  return out
}

/** The fold path runs to the right as seen from the street, along X
 * in the flat reference pose. At least one vertical edge sits in a clip
 * or adhesive seam. A worn lower edge reveals a little of the lining. */
export function notice(a:Yard,curve:Sheet,w:number,h:number,seed:number,order:number){
  const {fine,g}=a,roll=rand(seed),M=fine?16:7
  const stock=[news,rag,blue,starch,wheat,tar][order%6]
  const pen=stock===tar||stock===blue?news:ink
  const secondary=stock===tar?starch:stock===blue?wheat:blue
  const lower=order%3===1?.12:.051
  const points:Sample[]=Array.from({length:M+1},(_,i)=>{
    const {point:p,normal:n}=curve(i/M)
    const lo=-.496+lower*roll()*(i%3?.36:1),hi=.496-.017*roll()
    return {p,n,q:sub(p,mul(n,.003)),lo,hi}
  })
  for(let i=0;i<M;i++){
    const l=points[i],r=points[i+1],n=unit(add(l.n,r.n))
    const row=({p,q,lo,hi}:Sample)=>{
      const c=mul(up,h*lo),d=mul(up,h*hi)
      return [add(p,c),add(p,d),add(q,c),add(q,d)]
    }
    const [a0,a1,b0,b1]=row(l),[c0,c1,d0,d1]=row(r)
    g.face([a0,c0,c1,a1],stock,n,[l.n,r.n,r.n,l.n])
    g.face([d0,b0,b1,d1],rag,mul(n,-1))
    g.face([a0,b0,d0,c0],shade,cross(sub(c0,a0),n))
    g.face([a1,c1,d1,b1],rag,cross(n,sub(c1,a1)))
    if(!i)g.face([a0,a1,b1,b0],shade,cross(n,up))
    if(i===M-1)g.face([c0,d0,d1,c1],rag,cross(up,n))
  }
  // Print in plate coordinates first. Cut the strokes at each fold and
  // use that strip's actual basis for the ink and its inset edge.
  const stroke=(polygon:XY[],stock:Coating,start=true,end=true)=>{
    const vertices=polygon.map(([x,y],i)=>({x:x*M,y,edge:i%2===0||(i===1?end:start)}))
    const xs=vertices.map(p=>p.x)
    const from=Math.max(0,Math.floor(Math.min(...xs))),to=Math.min(M,Math.ceil(Math.max(...xs)))
    for(let j=from;j<to;j++){
      const rim=clip(clip(vertices,j,1),j+1,-1)
      if(rim.length<3)continue
      const l=points[j],r=points[j+1],delta=sub(r.p,l.p)
      const n=unit(cross(delta,up))
      const seat=({x,y}:Corner,d:number)=>{
        const t=x-j
        return add(add(l.p,mul(delta,t)),add(mul(up,y*h),mul(add(mul(l.n,1-t),mul(r.n,t)),d)))
      }
      const p=rim.map(v=>seat(v,.00094))
      if(Math.hypot(...cross(sub(p[1],p[0]),sub(p[2],p[0])))<1e-10)continue
      g.face(p,stock,n)
      for(let i=0;i<rim.length;i++)if(rim[i].edge){
        const k=(i+1)%rim.length,q=p[i],s=p[k]
        if(Math.hypot(...sub(s,q))<1e-6)continue
        g.face([q,s,seat(rim[k],-.00087),seat(rim[i],-.00087)],stock,cross(sub(s,q),n))
      }
    }
  }
  const word=(text:string,x:number,y:number,size:number,stock:Coating)=>{
    const scale=h*size/8
    for(let i=0;i<text.length;i++) {
      if(text[i]===' ')continue
      const origin=x+(i-(text.length-1)/2)*7.1*scale/w
      for(const {rim,start,end} of alphabet[text[i]]){
        const path=rim.map(([u,v]):XY=>[origin+scale*u/w,y+v*size/8])
        stroke(path,stock,start,end)
      }
    }
  }
  const line=(x:number,y:number,l:number,d:number,m:Coating=pen)=>
    stroke([[x,y-d/2],[x+l,y-d/2],[x+l,y+d/2],[x,y+d/2]],m)
  const title=['SHIFT','FEES','DUCT','MILLS','LABOUR','LEVY','CLOSED','WET','PRESS','SALE','DOCK','APPEAL']
  const model=order%4,m=Math.min(.152,w/h*.177)
  const tint=order%2?rust:secondary
  if(!fine){
    line(.091,.31,.807,.098,pen)
    line(.094,.157,.409,.081,tint)
    line(.094,-.03,.747,.022,pen)
    line(.094,-.091,.629,.029,secondary)
    return
  }
  const titleText=title[order%title.length]
  word(titleText,.492,.342,Math.min(m,.958*w/h/titleText.length),pen)
  line(.056,.219,.872,.018,tint)
  const columns=(x:number,y:number,width:number,count:number,stock:Coating)=>{
    for(let k=0;k<count;k++){
      let u=x
      for(let j=0;j<3;j++){
        const l=width*(.139+roll()*.168)
        line(u,y-k*.042,l,.011+roll()*.009,stock)
        u+=l+.033*width
      }
    }
  }
  // Alternating trade and municipal print structures: repair district
  // tables, clamp-down orders, schedule cancellations, auction lots.
  if(model===0){
    word('N 64',.33,.092,.086,tint)
    columns(.081,-.012,.557,6,pen)
    columns(.618,.142,.333,10,secondary)
    line(.079,-.291,.497,.017,tint)
  }else if(model===1){
    word('09',.223,.032,Math.min(.141,.221*w/h),carbon)
    columns(.431,.141,.516,6,pen)
    line(.07,-.127,.853,.012,tint)
    columns(.081,-.191,.894,4,secondary)
  }else if(model===2){
    columns(.083,.071,.442,8,pen)
    columns(.543,.071,.426,8,pen)
    line(.063,.146,.864,.053,wheat)
    line(.056,-.303,.878,.016,tint)
  }else{
    line(.12,.134,.708,.029,tint)
    word(order===7?'PUMP':'LOT',.48,.028,.1,pen)
    columns(.142,-.089,.754,5,secondary)
  }
}
