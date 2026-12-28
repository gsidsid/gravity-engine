import type { Yard } from '../../urban/admiralty/works'
import { pad, cast, recess, weld } from '../fabric/armour'
import { hands, steel, rim } from './section'
import { anchor, basalt, enamel, saddle } from './stayStock.ts'
import type { StayForm } from './staySurvey.ts'
import { transoms } from './stayFloor'

// The refining district can erect the A1 in balanced segments from a
// single pier. Its two haunches have different lengths. The tail carries
// ballast cassettes and a pair of capstans, clear of the next road grade.
function tailBlock(d:Yard,x:number,h:number,s:1|-1){
  const {box,t,mid,fine}=d,z=s*19.427
  pad(d,x,z,7.379,6.121,h-15.292,h+6.568,1.113,d.spine,.413)
  pad(d,x,z,6.958,6.383,h+3.571,h+8.487,.917,d.hull,.361)
  pad(d,x,z,5.631,4.771,h+8.172,h+9.571,.514,saddle,.161)
  box(cast,x,h-3.457,s*22.444,5.282,12.222,.673,.183)
  for(let j=0;j<6;j++)box(j===1?d.feature:d.lip,x,h-8.524+j*2.028,s*22.578,4.773,1.693,.727,.132)
  box(d.light,x,h+6.852,s*22.689,5.259,.411,.35,.071)
  if(!mid)return
  for(const k of hands){
    const a=x+k*2.741
    t.pipe(steel,[a,h-13.672,s*22.429],[a,h+3.791,s*22.429],.253,fine?10:6)
    box(d.lip,a,h+3.346,s*22.431,.849,.924,.875,.104)
    for(const j of hands){
      const b=x+k*3.321
      t.pipe(d.service,[b,h+6.097,z+j*1.333],[b+k*.516,h+6.097,z+j*1.333],1.154,fine?16:8)
      t.pipe(rim,[b+k*.372,h+6.097,z+j*1.333],[b+k*.611,h+6.097,z+j*1.333],.528,fine?12:6)
    }
    if(fine)for(let j=0;j<6;j++)box(recess,x+k*1.423,h-8.431+j*2.028,s*22.932,1.348,.249,.101)
  }
}
function trunnion(d:Yard,x:number,h:number,s:1|-1){
  const {box,t,mid,fine}=d,z=s*19.44
  pad(d,x,z,7.992,5.797,h-34.124,h+6.752,1.145,basalt,.364)
  pad(d,x,z,7.773,6.68,h-7.848,h+3.772,.831,d.hull,.457)
  box(saddle,x,h+4.018,s*20.441,6.883,3.018,4.761,.27)
  box(d.feature,x,h+5.447,z,7.338,.819,6.032,.134)
  box(d.light,x,h+3.241,s*22.818,4.293,.402,.191,.034)
  for(const a of [-28.513,-19.064]){
    const y=h+a
    t.pipe(d.service,[x,y,s*17.143],[x,y,s*22.462],3.525,mid?16:8)
    t.pipe(anchor,[x,y,s*22.276],[x,y,s*22.701],2.497,mid?16:8)
    t.pipe(cast,[x,y,s*22.559],[x,y,s*22.899],1.718,12)
    if(fine)for(let j=0;j<12;j++){
      const u=x+2.094*Math.cos(j*Math.PI/6),v=y+2.094*Math.sin(j*Math.PI/6)
      t.pipe(rim,[u,v,s*22.637],[u,v,s*22.893],.174,6)
    }
  }
  if(!mid)return
  for(const j of hands){
    box(cast,x+j*2.531,h-.951,s*22.747,.716,6.17,.313,.071)
    for(let k=0;k<4;k++)box(k===0?enamel:d.lip,x+j*2.531,h-3.072+1.375*k,s*22.911,.533,.924,.11)
  }
}

// Horizontal inspection ledge on each cast node, above a pinned lower
// chord. On the outer half the open truss exposes the pipe return.
function haunch(d:Yard,f:StayForm,s:1|-1,rear:boolean){
  const {box,t,mid,fine}=d,{span,rise,tail,level}=f
  const length=rear?f.back:span-15,n=rear?Math.max(2,Math.round(length/17.6)):f.count
  const x=(i:number)=>span+(rear?1:-1)*i*length/n
  const hi=(i:number)=>(rear?rise:level(x(i)))-8.578
  const lo=(i:number)=>hi(i)-4.363-17.534*(1-i/n)
  const z=19.331*s,dir=rear?1:-1
  t.beam(basalt,[span,hi(0),z],[x(n),hi(n),z],5.119,4.613,.386)
  t.beam(d.hull,[span,lo(0),z],[x(n),lo(n),z],4.007,rear?3.881:3.712,.357)
  t.beam(saddle,[span,hi(0)+2.538,z],[x(n),hi(n)+2.538,z],.958,5.595,.152)
  for(let j=1;j<=n;j++){
    const p=x(j-1),q=x(j),c=(p+q)*.5,a=hi(j),b=lo(j)
    // Pratt web, with the bottom pins always nearer the pier.
    t.beam(d.lip,[p+dir*.687,lo(j-1)+.421,z],[q-dir*.897,a-.046,z],2.175,rear?2.734:2.841,mid?.183:.047)
    if(j<n){
      pad(d,q,z,2.61,3.387,b-1.364,a+.531,.376,d.service,.212)
      box(d.hull,q,b,s*20.864,3.714,3.732,1.841,.308)
      t.pipe(d.lip,[q,b,s*21.553],[q,b,s*22.199],1.288,mid?12:8)
      if(mid)t.pipe(anchor,[q,b,s*22.046],[q,b,s*22.417],.667,10)
    }
    // Maintenance walk runs continuously along the fixed upper chord.
    const m=(a+hi(j-1))*.5
    box(steel,c,m+.874,s*21.883,length/n-.096,.549,1.931,.077)
    box(saddle,c,m-.584,s*21.577,length/n-.337,1.487,.53,.077)
    box(j%3===2?d.fire:d.light,c,m-.467,s*21.827,length/n*.443,.361,.197,.05)
    if(!mid)continue
    if(j===1)t.pipe(weld,[span,lo(0)-1.281,s*21.065],[x(n),lo(n)-1.281,s*21.065],rear?.537:.486,fine?10:6)
    for(const u of [-.386,0,.386]){
      const r=c+length/n*u
      box(d.lip,r,m+1.668,s*22.497,.197,1.316,.271)
      if(fine)box(saddle,r,m+1.214,s*22.477,.48,.234,.561,.043)
    }
    for(const v of [1.777,2.304])
      box(steel,c,m+v,s*22.491,length/n-.061,.129,.163)
    if(fine)for(const k of hands){
      const r=c+k*length/n*.351
      box(recess,r,m-.574,s*21.821,1.827,.941,.221)
      for(const u of [-1,0,1])box(rim,r+u*.462,m-.573,s*21.931,.211,.639,.096)
    }
  }
  if(rear)tailBlock(d,tail,rise,s)
}

// Heat exchangers are deliberately grouped at the pier rather than
// standing along the entire parapet. Deep sun fins shade each inlet.
function condensers(d:Yard,f:StayForm,s:1|-1){
  const {t,box,fine,mid}=d,{span,rise}=f
  for(const k of hands){
    const a=span+k*5.492,b=span+k*(k>0?Math.min(f.back-5.21,31.271):Math.min(span-21,43.407))
    const w=Math.abs(b-a),u=(a+b)*.5,z=19.335*s
    pad(d,u,z,w,4.766,rise-7.736,rise+2.972,1.516,d.service,.246)
    pad(d,u,z,w+.836,5.741,rise+2.731,rise+5.348,1.363,d.lip,.31)
    pad(d,u,z,w-.764,5.211,rise+5.038,rise+7.364,1.127,d.hull,.281)
    box(recess,u,rise+7.311,z,w-2.147,.31,3.047,.087)
    const n=Math.max(4,Math.floor(w/(mid?1.18:3.37)))
    for(let j=0;j<n;j++){
      const p=u+(j+.5-n*.5)*(w-2.316)/n
      box(steel,p,rise+7.583,z,(w-2.53)/n*.562,.394,2.81)
    }
    t.pipe(anchor,[a,rise+1.716,s*21.656],[b,rise+1.716,s*21.656],.614,mid?12:6)
    if(fine)for(let j=-2;j<=2;j++){
      const p=u+j*w*.172
      box(d.lip,p,rise+1.32,s*21.782,.613,3.437,1.412,.113)
      box(d.feature,p,rise+.781,s*22.486,.382,1.31,.126)
    }
  }
}
export function foundrySpan(d:Yard,f:StayForm){
  const {tail,rise,span}=f
  transoms(d,f)
  // The rear shoe only picks up the fixed counterweight arms. It does
  // not impose a second road connection after the slope break.
  pad(d,tail,0,7.547,42.63,rise-14.418,rise-12.083,1.18,basalt,.332)
  for(const s of hands){
    pad(d,15,s*19.381,3.53,4.785,-14.84,2.772,.581,d.lip,.287)
    trunnion(d,span,rise,s)
    haunch(d,f,s,false)
    haunch(d,f,s,true)
    condensers(d,f,s)
  }
}
