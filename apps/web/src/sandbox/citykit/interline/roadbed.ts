import { type Trace, roll } from '../mobility/abrasion/places'
import { resurface } from '../mobility/abrasion/course'
import { Y, type V, type Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Drawing, ash, ochre, rubber, tar } from './section'

const pale=metal.asphalt(0x46484a),raked=metal.asphalt(0x303538)
const binder=metal.wheelpath(0x232629),burn=metal.wheelpath(0x15191c)
const seal=metal.elastic(0x191b1c)
const black=metal.asphalt(0x272a2d),lead=metal.grate(0x707678)
const joint=metal.grate(0x484d52),bronze=metal.turned(0x947452)
const ivory=metal.stripe(0xe2ddc7)
type Stretch = [number,number,Coating]
type Ribbon = [number,number,number,number,Coating]

/** Inlay every mark in the wearing surface. Both tyre paths and the
 * broken edge of a patch use the same vertex on either side of the cut.
 * In particular no thin floating decals fight the tarmac from altitude.
 * Travel is +x in the template. The opposite carriageway is a half turn. */
export function course(d:Drawing,id:number,lane:0|1,event?:Trace){
  const {mid,fine,side:s,top,t}=d
  const lo=lane?7.284:1.768,hi=lane?12.562:7.116,centre=lane?9.9:4.5
  if(event&&lane===(event.damage==='dent'||roll(event.seed,8)<.58?1:0)){
    resurface(t,event,fine,centre,-32,32,lo,hi,tar,rubber,.857,.249,d.dry)
    return
  }
  const strip=(a:number,b:number,rows:Ribbon[])=>{
    let i=lo,j=lo
    function draw(u:number,v:number,coat:Coating){
      const p:V[]=[[a*s,0,i*s],[b*s,0,j*s]]
      if(v>j)p.push([b*s,0,v*s])
      if(u>i)p.push([a*s,0,u*s])
      if(p.length>2)t.face(p,coat,Y)
      i=u;j=v
    }
    for(const [l,r,u,v,coat] of rows){
      draw(l,r,tar);draw(u,v,coat)
    }
    draw(hi,hi,tar)
  }
  const band=(a:number,b:number,rows:Stretch[])=>{
    let start=lo
    for(const [u,v,coat] of rows){
      if(u>start)top(start,u,tar,a*s,b*s)
      top(u,v,coat,a*s,b*s)
      start=v
    }
    if(hi>start+1e-7)top(start,hi,tar,a*s,b*s)
  }
  function plain(a:number,b:number){
    if(a>=b)return
    if(!mid){top(lo,hi,tar,a*s,b*s);return}
    const pair:Stretch[]=[]
    for(const c of [centre-.857,centre+.857]){
      if(fine)pair.push([c-.349,c-.209,rubber],[c-.209,c+.157,raked],[c+.157,c+.315,rubber])
      else pair.push([c-.249,c+.249,rubber])
    }
    band(a,b,pair)
  }
  function arrow(a:number){
    const u=centre
    band(a,a+3.71,[[u-.196,u+.196,ash]])
    strip(a+3.71,a+5.33,[
      [u-1.181,u-1.181,u-1.181,u-.196,ivory],
      [u-.196,u-.196,u+.196,u+.196,ash],
      [u+1.181,u+.196,u+1.181,u+1.181,ivory],
    ])
    // Splayed wings butt into the arrowhead at a common transverse cut.
    strip(a+5.33,a+6.62,[[u-1.181,u-.625,u+1.181,u+.625,ash]])
    strip(a+6.62,a+7.828,[[u-.625,u,u+.625,u,ivory]])
  }
  function reader(x:number,toll:boolean){
    const a=centre-1.377,b=centre+1.377
    const bar=toll?bronze:lead
    band(x,x+.12,[[a,b,bar]])
    band(x+.12,x+1.63,[[a,a+.104,bar],[a+.104,b-.104,raked],[b-.104,b,bar]])
    band(x+1.63,x+1.75,[[a,b,bar]])
  }
  if(id===8||id===9){
    // Coupling loops, lane confirmation arrows and induction sample
    // plates under the two axle cameras of the port checkpoints.
    plain(-32,-27)
    arrow(-27)
    plain(-19.172,-13.744)
    band(-13.744,-13.334,[[lo+.131,hi-.131,id===8?ochre:ash]])
    plain(-13.334,-6.5)
    reader(-6.5,id===9)
    plain(-4.75,4.75)
    reader(4.75,id===9)
    plain(6.5,18)
    arrow(18)
    plain(25.828,32)
  }else if(id===7&&s<0){
    // Progressively closer speed bars give a useful cue in poor visibility.
    let a=-32
    for(const x of [-28,-16,-6,2,8,12]){
      plain(a,x)
      band(x,x+.313,[[lo+.105,lo+1.32,ochre],[hi-1.32,hi-.105,ochre]])
      a=x+.313
    }
    plain(a,19)
    arrow(19)
    plain(26.828,32)
  }else if(id===5){
    plain(-32,-9)
    arrow(-9)
    plain(-1.172,32)
  }else if(id===6){
    // Laminated expansion joint. Alternate the keying plates across the
    // two transverse cuts so the surface stays sealed on either grade.
    plain(-32,-.411)
    band(-.411,-.299,[[lo,hi,black]])
    band(-.299,-.23,[[lo,hi,joint]])
    if(fine){
      for(const k of [-1,1]){
        const rows:Stretch[]=[],n=21
        for(let j=0;j<n;j++)rows.push([lo+j*(hi-lo)/n,lo+(j+1)*(hi-lo)/n,j%2===(k>0?0:1)?lead:seal])
        band(k===-1?-.23:0,k===-1?0:.23,rows)
      }
    }else band(-.23,.23,[[lo,hi,seal]])
    band(.23,.299,[[lo,hi,joint]])
    band(.299,.411,[[lo,hi,black]])
    plain(.411,32)
  }else if((id===1&&lane===1&&s>0)||(id===2&&!lane&&s<0)){
    const h=id===1?1:-1,c=centre+.732*h
    const width=id===1?1.387:.963,a=id===1?-15.157:3.814,b=id===1?.517:11.327
    plain(-32,a-.127)
    const rect=(l:number,r:number,m:Coating)=>{
      const k=.062
      return [[l,l+k,binder],[l+k,r-k,m],[r-k,r,black]] as Stretch[]
    }
    band(a-.127,a,[[c-width,c+width,binder]])
    band(a,b,rect(c-width,c+width,id===1?raked:pale))
    band(b,b+.139,[[c-width,c+width,binder]])
    plain(b+.139,32)
  }else if((id===3&&s>0&&!lane)||(id===4&&s<0&&lane)){
    // A short, wavering lock-up. Miss a few blocks as the axle unloads,
    // then leave a pair of dark crescents. The reset side never repeats
    // on the opposite lane of the same carriageway.
    const start=id===3?-22:-7,end=id===3?5.731:17.9
    plain(-32,start)
    const n=fine?26:mid?13:6
    const at=(k:number)=>start+(end-start)*k/n
    const y=(k:number)=>centre+(id===3?1:-1)*(.19+1.617*(k/n)**2-2.879*(k/n)**3)
    for(let i=0;i<n;i++){
      const rows:Ribbon[]=[],q=i/n
      for(const r of [-1,1]){
        const a=y(i)+r*.858,b=y(i+1)+r*.858
        const w=.11+.089*q
        const dark=q<.17?rubber:q<.38||q>.88?binder:burn
        if(fine&&i%8===2)continue
        if(fine)rows.push([a-w-.071,b-w-.071,a-w,b-w,rubber])
        rows.push([a-w,b-w,a+w,b+w,dark])
        if(fine)rows.push([a+w,b+w,a+w+.043,b+w+.043,rubber])
      }
      strip(at(i),at(i+1),rows)
    }
    plain(end,32)
  }else if(id===2&&lane===1&&s<0){
    plain(-32,12)
    const points=[-.447,-.283,-.629,-.531,-.261,-.396,-.938,-1.236,-1.032,-1.209,-1.116,-1.47]
    for(let i=0;i<points.length-1;i++){
      const a=centre+points[i],b=centre+points[i+1]
      strip(12+i*.717,12+(i+1)*.717,[[a-.041,b-.041,a+.041,b+.041,seal]])
    }
    plain(12+(points.length-1)*.717,32)
  }else plain(-32,32)
}
