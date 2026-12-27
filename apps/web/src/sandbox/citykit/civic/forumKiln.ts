import { metal } from '../../port/metalwork'
import { add, type V, mul, unit, X, Y, tau, cross, sub } from '../../vessel/geometry'
import { type Job, forward, signs } from './fabrication.ts'
import { blackened, bolt, cable, cord, fold, oxide, rubber, stamp, tint, zinc } from './joinery.ts'
import { noise, rust, seep } from './wear.ts'

const flame=metal.enamel(0xa94327)
const brass=metal.turned(0xb68753)
const soot=metal.grit(0x41352f)
const flax=metal.grit(0xb79a72)
const turquoise=metal.cord(0x256762)
const tar=metal.cord(0x313e4a)
const violet=metal.optic(0xd592c9)
const amber=metal.optic(0xffad50)

// Belt-driven winches on the old hearth piers open two bleached wings.
// Bow stays from the high central jamb carry their projecting corners.
function sail(job:Job,s:number) {
  const {g,m,fine}=job
  const outside:V=[s*3.174,4.66,-1.893],tip:V=[s*3.798,4.319,.519]
  const inner:V=[s*1.687,3.244,-.772],nose:V=[s*1.241,3.386,.311]
  const point=(t:number,u:number):V=>{
    const a=add(mul(outside,1-t),mul(tip,t)),b=add(mul(inner,1-t),mul(nose,t))
    const belly=Math.sin(Math.PI*u)
    const droop=(.086+.092*Math.sin(Math.PI*t))*belly
    return add(add(mul(a,1-u),mul(b,u)),[s*.037*belly,-droop+.038*Math.sin(6.027*t)*belly,-.286*t*belly])
  }
  g.pipe(oxide,outside,tip,.052,9)
  g.pipe(blackened,inner,nose,.047,9)
  g.pipe(brass,[s*3.048,4.939,-1.851],tip,.023,7)
  g.beam(m.frame,[s*3.352,3.409,-1.119],add(tip,[-s*.081,-.033,-.219]),.097,.107)
  g.pipe(oxide,outside,inner,.044,8)
  g.beam(oxide,[s*1.394,3.148,-.747],nose,.061)
  const pieces=fine?9:5,steps=fine?11:6
  for(let j=0;j<pieces;j++) {
    const stock=j===pieces-2?turquoise:j%3===1?flame:j%4===2?tar:flax
    const a=(j+.004)/pieces,b=(j+.99)/pieces
    const rows=Array.from({length:steps+1},(_,i)=>{
      const u=i/steps
      const p=point(a,u),q=point(b,u)
      const v=sub(point(a,u+.001),point(a,u-.001))
      return {a:p,b:q,n:unit(mul(cross(v,sub(q,p)),s))}
    })
    fold(g,tint(stock,.913+.067*s*Math.cos(2.927*j)),soot,rows,.019)
    if(!fine)continue
    for(const d of [0,1]) {
      const at=point(a,d)
      g.pipe(brass,add(at,[0,-.061,0]),add(at,[0,.069,0]),.026,6)
    }
  }
  for(let j=0;j<steps;j++) {
    const a=point(1,j/steps),b=point(1,(j+1)/steps)
    g.pipe(tar,a,b,.039,6)
    if(fine&&j!==3) {
      const off:V=[.036*s,-.036-.183*noise(j*2.311+s),.083]
      const p=add(mul(a,.48),mul(b,.52))
      g.beam(j%3===0?flame:flax,p,add(p,off),.014,.047)
    }
  }
  const barrel:V=[3.427*s,3.029,-.749]
  g.pipe(blackened,add(barrel,[0,0,-.251]),add(barrel,[0,0,.139]),.183,9)
  g.band(brass,barrel,.079,.177,.231,.16,0,fine?16:8,forward)
  g.pipe(flame,barrel,add(barrel,[0,0,.191]),.131,10)
  g.pipe(cable,add(barrel,[.156*s,0,.073]),tip,.027,7)
  if(fine) {
    for(let i=0;i<6;i++) {
      const a=tau*i/6
      const at=(r:number,d:number)=>add(barrel,[r*Math.cos(a),r*Math.sin(a),d])
      g.beam(zinc,at(.114,.159),at(.198,.164),.033,.024)
      g.pipe(blackened,at(.104,.179),at(.104,.217),.019,6)
    }
    g.pipe(bolt,add(barrel,[0,0,.179]),add(barrel,[0,0,.239]),.047,6)
    cord(g,cable,add(barrel,[.169*s,0,.086]),[s*3.926,2.817,-.914],[s*3.853,2.444,-1.496],[s*3.751,2.068,-1.158],.021)
  }
}

// Different horn sizes share a service gallery with spare voice coils,
// pressure equalisation lines and hinged end screens. Leave the throats
// fully open. Only flexible cabling spans between the two sail noses.
function hood(job:Job) {
  const {g,m,fine}=job
  for(const [j,r] of [.512,.717,.572].entries()) {
    const x=[-1.536,0,1.537][j],y=[3.317,3.973,3.432][j],z=j===1?-3.376:-3.512
    const c:V=[x,y,z]
    const p=(a:number,u:number,d:number):V=>add(c,[Math.sin(a)*u,Math.cos(a)*u,d])
    g.band(soot,c,-.099,.071,r*1.079,r*.931,0,fine?27:13,forward)
    g.band(j===2?flame:brass,c,.051,.099,r*1.063,r*.986,0,fine?27:13,forward)
    for(const s of signs) {
      const a=p(s*1.389,r*.993,.028)
      g.beam(blackened,a,[x+s*r*.893,y+.046,z-.564],.103,.086)
      g.pipe(oxide,a,p(s*1.389,r*1.077,.161),.071,7)
    }
    if(!fine)continue
    const steps=j===1?24:16
    for(let i=0;i<steps;i++) {
      const a=tau*(i+.39)/steps
      g.pipe(i===j*4?blackened:i%6===0?violet:m.glow,p(a,r*1.023,.083),p(a,r*1.023,.133),.024,6)
    }
    for(let i=-4;i<5;i++) {
      const a=(i-.5)*.257,b=(i+.5)*.257
      const rows=[a,(a+b)*.5,b].map(t=>({
        a:p(t,r*1.005,-.087),b:p(t,r*1.193,.233),n:[Math.sin(t),Math.cos(t),-.58] as V,
      }))
      fold(g,tint(j===1?turquoise:oxide,.854+.091*Math.sin(i*4.33)),soot,
        rows.map(t=>({...t,n:unit(t.n)})),.023)
    }
    const plug=p(-.017,r*1.058,-.04)
    cord(g,cable,plug,add(plug,[.233,.097,-.267]),[x+.182,j===1?4.503:4.228,-3.974],[x,4.303,-3.852],.026)
  }
  const sag=(t:number):V=>[1.241*t,3.187+.196*t*t,.309-.121*(1-t*t)]
  const n=fine?14:8
  for(let i=0;i<n;i++) {
    const a=i*2/n-1,b=a+2/n
    g.pipe(cable,sag(a),sag(b),.022,6)
    const p=sag(a)
    g.pipe(oxide,p,add(p,[0,-.09,0]),.031,7)
    g.pipe(i%3===0?m.signal:i===3&&fine?rubber:amber,add(p,[0,-.076,0]),add(p,[0,-.158,0]),.039,7,.053)
  }
}

function tally(job:Job,s:number) {
  const {g,m,fine}=job
  const c:V=[s*3.459,1.467,-.781]
  g.box(soot,c,[.442,1.46,.199],.044)
  g.box(turquoise,add(c,[0,0,.077]),[.369,1.349,.119],.029)
  g.box(m.frame,add(c,[0,0,.138]),[.31,1.248,.053],.019)
  for(const [j,code] of [...(s===1?'B12':'ARC')].entries()) {
    const p=add(c,[0,.336-.34*j,.163])
    stamp(g,code,p,.243,j===0?m.signal:m.glow,X,Y,.013)
  }
  if(!fine)return
  for(const d of signs) {
    const p=add(c,[0,d*.559,.162])
    g.box(oxide,p,[.255,.063,.057])
    for(const k of signs)g.pipe(zinc,add(p,[k*.098,0,.012]),add(p,[k*.098,0,.037]),.019,6)
  }
  seep(job,add(c,[0,.526,.1645]),.274,.292,s*2.113,rust)
  g.pipe(blackened,add(c,[.068,0,-.089]),[3.375*s,2.827,-.819],.019,7)
}

export function kilnStage(job:Job) {
  for(const s of signs) {
    sail(job,s)
    tally(job,s)
  }
  hood(job)
}
