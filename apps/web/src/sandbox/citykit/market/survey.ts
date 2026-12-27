// Survey tools are drawn in local metric coordinates. The trunnion is
// the origin of the telescope. All lens cells share the same optical axis.
import { type V, type Coating, X, Y, Z, add, mul, sub, tau, along } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, coal, forward, sides, upright } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, label, nickel, rust, scuffs } from './fabrication.ts'
import { haze, linen, mill, oxide, pewter, runoff, tar } from './salvage.ts'
import { letters } from './signs.ts'

const lens=metal.glass(0x264047),engraved=metal.turned(0x928b76),clad=metal.satin(0x434944)
export const lithic=metal.grit(0x656059), lacquer=metal.enamel(0x36413d)

export function telescope(b:Bench,c:V,axis:V,r:number,finish:Coating){
  const {g,m,fine,n}=b
  const frame=along(c,add(c,axis))
  const [a,u,v]=frame
  function ring(s:Coating,x:number,y:number,o:number,i=0,d=.028){
    g.band(s,c,r*x,r*y,r*o,r*i,d*r,n*2,frame)
  }
  const p=(h:number,w=0,d=0)=>add(c,add(mul(a,h*r),add(mul(u,w*r),mul(v,d*r))))
  // The objective is shaded behind a thin black hood with internal
  // stops. The rear sight has a sliding collar and an ocular cup.
  g.turn(finish,c,[[-2.34*r,0],[-2.34*r,.394*r],[-2.13*r,.629*r],[-.913*r,.719*r],[-.747*r,.886*r],
    [1.944*r,.883*r],[2.311*r,r],[2.397*r,.924*r],[2.169*r,.846*r],[2.071*r,0]],n*2,frame)
  ring(aged(m.trim,.741),-2.467,-1.967,.641)
  ring(aged(iron,.651),-2.967,-2.354,.476)
  ring(coal,-3.117,-2.792,.574,.337)
  ring(lens,-3.044,-2.961,.371)
  ring(aged(clad,.753),-.744,.649,.984)
  ring(nickel,.664,.907,.923)
  ring(mill,1.906,2.496,1.077,.898)
  ring(finish,2.313,2.881,1.031,.893)
  ring(blackened,2.796,2.93,1.054,.869)
  ring(lens,2.203,2.388,.925)
  if(!fine)return
  for(let j=0;j<4;j++){
    ring(aged(iron,.88),2.419+.083*j,2.451+.083*j,.908,.867,.007)
    ring(aged(engraved,.687),-2.89+.121*j,-2.811+.121*j,.508,.449,.011)
  }
  for(let j=0;j<12;j++){
    const t=tau*j/12,x=.912*Math.cos(t),y=.912*Math.sin(t)
    g.pipe(mill,p(.684,x,y),p(.876,x,y),.037*r,6)
  }
  for(const s of sides){
    g.pipe(nickel,p(0,.841*s,0),p(0,1.099*s,0),r*.177,9)
    g.pipe(aged(m.trim,.697),p(0,1.043*s,0),p(0,1.151*s,0),r*.13,7)
  }
}
const blackened=metal.satin(0x222628)

export function tripod(b:Bench,[x,y,z]:V,aim:V,stock:Coating){
  const {g,m,n,fine}=b
  const c:V=[x,y,z]
  for(let j=0;j<3;j++){
    const a=tau*j/3+.379
    const point=(h:number,d:number,t=0):V=>[x+d*Math.cos(a)-t*Math.sin(a),y+h,z+d*Math.sin(a)+t*Math.cos(a)]
    const foot=point(0,.593)
    g.band(iron,foot,-.003,.041,.071,0,.008,n,upright)
    g.pipe(pewter,point(.021,.593),point(.148,.557),.039,n)
    g.beam(aged(m.trim,.69),point(.111,.568),point(.781,.231),.054,.074,.009)
    for(const d of sides){
      g.beam(aged(stock,.733),point(.42,.428,.041*d),point(1.129,.098,.041*d),.073,.036,.009)
    }
    for(const [h,w] of [[.431,.421],[.647,.322],[1.061,.122]]){
      g.beam(aged(mill,.764),point(h-.041,w+.019),point(h+.041,w-.019),.104,.137,.014)
      if(fine){
        g.pipe(brass,point(h,w,-.082),point(h,w,.081),.021,10)
        for(const s of sides)g.pipe(aged(iron,.747),point(h,w,s*.067),point(h,w,s*.09),.027,7)
      }
    }
    g.beam(iron,point(.583,.351),point(.653,.038),.023,.034,.006)
  }
  g.band(aged(iron,.741),c,.588,.681,.076,0,.008,n,upright)
  g.pipe(nickel,[x,y+.648,z],[x,y+1.131,z],.039,n)
  g.band(m.frame,c,1.079,1.183,.179,0,.009,n*2,upright)
  g.band(aged(m.trim,.718),c,1.174,1.236,.166,0,.007,n*2,upright)
  g.band(ash,c,1.229,1.278,.129,0,.007,n*2,upright)
  for(const s of sides){
    const u=x+.132*s
    g.box(aged(stock,.894),[u,y+1.389,z],[.073,.313,.134],.014)
    g.pipe(iron,[u-.067,y+1.472,z],[u+.071,y+1.472,z],.063,n)
    g.pipe(nickel,[u+.043*s,y+1.472,z],[u+.093*s,y+1.472,z],.046,10)
    bolt(b,[u+.093*s,y+1.472,z],.021,[s,0,0])
  }
  telescope(b,[x,y+1.471,z],aim,.109,aged(m.panel,.798))
  if(!fine)return
  for(let i=0;i<28;i++){
    const a=tau*i/28
    const p=(h:number):V=>[x+.167*Math.cos(a),y+h,z+.167*Math.sin(a)]
    g.pipe(tar,p(1.19),p(i%4===0?1.221:1.203),.003,6)
  }
  g.pipe(ash,[x-.116,y+1.127,z+.091],[x-.241,y+1.221,z+.41],.017,9)
  g.pipe(aged(stock,.671),[x-.188,y+1.182,z+.314],[x-.261,y+1.241,z+.447],.026,11)
  g.box(mill,[x,y+1.143,z+.164],[.131,.082,.063],.007)
  label(b,[x,y+1.146,z+.1955],.101,.048,'V9',linen,tar,true)
}

// Graduated staff and the target used for near-field alignment.
export function staff(b:Bench,[x,y,z]:V,h:number,stock:Coating){
  const {g,fine,n}=b
  const rows=fine?20:10
  g.box(ash,[x,y+h*.5,z],[.144,h,.089],.011)
  for(let i=0;i<rows;i++){
    const v=y+h*(i+.5)/rows,step=h/rows
    g.box(i%2?stock:linen,[x,v,z+.042],[.123,step-.003,.023])
    if(!fine)continue
    g.box(i%2?linen:tar,[x-.036,v,z+.054],[.014,step*.71,.004])
    for(const k of [-1,0,1])g.box(i%2?linen:tar,[x-.014,v+k*step*.311,z+.056],[.047,.009,.003])
    if(i%2)letters(b,''+Math.round((i+1)/2),[x+.031,v,z+.055],.027,linen)
  }
  for(const v of [.114,h-.173])g.box(mill,[x,y+v,z-.061],[.23,.077,.177],.013)
  const c:V=[x,y+.671*h,z+.076]
  g.band(iron,c,-.031,.031,.174,0,.009,n*2,forward)
  g.band(tar,c,.023,.043,.151,0,.006,n*2,forward)
  for(const s of [0,Math.PI])g.turn(linen,c,[[.036,.024],[.036,.14],[.045,.14],[.045,.023]],n,forward,s,s+Math.PI/2)
  g.pipe(rust,[x,c[1],c[2]+.029],[x,c[1],c[2]+.057],.023,11)
}

export function bearings(b:Bench,[x,y,z]:V,w:number){
  const {g,n,fine}=b
  g.box(blueing,[x,y+.026,z],[w,.053,.48],.011)
  for(let j=-1;j<=1;j++){
    const u=x+j*w*.31
    const c:V=[u,y+.049,z]
    g.band(j===0?aged(brass,.676):aged(pewter,.71),c,0,.063,.127,0,.011,n*2,upright)
    g.band(j===0?haze:tar,c,.057,.071,.114,0,.003,n*2,upright)
    g.band(aged(linen,.87),c,.068,.076,.096,0,.003,n*2,upright)
    g.pipe(iron,[u,y+.119,z],[u,y+.138,z],.011,n)
    const angle=j*.572+.631
    const needle=(d:number):V=>[u+d*Math.sin(angle),y+.126,z+d*Math.cos(angle)]
    g.pipe(rust,needle(-.071),needle(.092),.01,7,.003)
    if(fine){
      for(let i=0;i<16;i++){
        const t=i*tau/16
        const line=(r:number):V=>[u+r*Math.cos(t),y+.125,z+r*Math.sin(t)]
        g.beam(ash,line(i%4?.082:.065),line(.095),.004,.004)
      }
      bolt(b,[u,y+.138,z],.012,Y)
      g.box(iron,[u,y+.054,z+.172],[.155,.041,.061],.008)
      label(b,[u,y+.057,z+.2025],.123,.034,'N'+(9+j),linen,tar,true)
    }
  }
}

export function collimator(b:Bench,c:V){
  const {g,m,fine}=b,[x,y,z]=c
  g.box(aged(m.frame,.759),[x,y+.064,z],[1.597,.132,.592],.027)
  for(const s of sides){
    const v=z+s*.136
    g.pipe(aged(brass,.816),[x-.829,y+.133,v],[x+.838,y+.133,v],.041,11)
    for(const t of sides)g.box(mill,[x+t*.651,y+.131,v],[.149,.13,.124],.014)
  }
  g.box(aged(m.inlay,.79),[x+.117,y+.239,z],[.661,.186,.39],.021)
  g.box(aged(iron,.836),[x-.572,y+.317,z],[.173,.351,.264],.031)
  telescope(b,[x+.122,y+.443,z],X,.151,aged(m.panel,.774))
  g.pipe(coal,[x-.644,y+.446,z],[x-.47,y+.446,z],.101,13)
  g.pipe(nickel,[x-.474,y+.446,z],[x-.412,y+.446,z],.084,10)
  g.pipe(lens,[x-.434,y+.446,z],[x-.384,y+.446,z],.058,11)
  for(const s of sides)g.box(ash,[x+.122+s*.239,y+.336,z],[.084,.167,.131],.013)
  const d=add(c,[.112,.233,.211])
  g.pipe(iron,sub(d,[0,0,.094]),add(d,[0,0,.074]),.046,b.n)
  g.pipe(engraved,add(d,[0,0,.027]),add(d,[0,0,.109]),.091,12)
  bolt(b,add(d,[0,0,.109]),.021)
  if(fine){
    boltSet(b,[x+.116,y+.242,z+.195],.524,.109,.017)
    scuffs(b,[x-.636,y+.049,z+.296],X,Z,1.221,.013,27,nickel,13)
    runoff(b,[x+.11,y+.262,z+.195],Z,.424,.112,oxide,17,9)
  }
}
