import { metal, route } from '../../../port/metalwork'
import { add, mul, sub, dot, unit, along, cross, Y, Z, tau, type Coating, type Axes, type V } from '../../../vessel/geometry'
import { vertical, front, steel, shade, sides, skin, socketHead, coordinate, strand } from '../form.ts'
import { scuff } from '../wear.ts'
import { bronze, gum, black, iron, label, type as linen, type Bench } from '../kiosk/fixtures.ts'

// Common depot supplies. Each trade has its own ground pigments and finishes.
export const lead=metal.satin(0x474545), japanned=metal.enamel(0x292f2d)
export const bone=metal.ceramic(0xbcb6a2), nickel=metal.turned(0xb6ada0)
export const ink=metal.grit(0x373933), oak=metal.grit(0x815637), pitch=metal.elastic(0x171a1a)
export const vermilion=metal.enamel(0x974122), bottle=metal.glass(0x334740)
export const ochre=metal.grit(0xb5864a), chalk=metal.grit(0xc4baa1)
export const wick=metal.optic(0xf4b976), arc=metal.optic(0xa1c0c0)
export const down:V=[0,-1,0]

// Inspection stamp with a dropped ledge so the plate never floats over its host.
export function tag(b:Bench,c:V,w:number,h:number,text:string,field=black,paint=linen){
  const {g,fine}=b
  g.box(field,add(c,[0,0,.001]),[w,h,.005],fine?.0013:0)
  if(!fine)return
  label(b,add(c,[0,0,.0035]),text,Math.min(h*.57,w*.81/text.length),paint)
  for(const s of sides)socketHead(g,add(c,[s*.45*w,0,.0035]),Z,Math.min(.0038,h*.119))
}

// Hard-drawn helix. Radius and pitch are measured at the wire centre.
export function coil(b:Bench,p:V,axes:Axes,r:number,start:number,end:number,
  turns:number,d:number,tint=bronze,phase=0){
  const count=Math.ceil(turns*(b.fine?18:9))
  strand(b.g,tint,Array.from({length:count+1},(_,i)=>{
    const u=i/count,angle=phase+tau*turns*u
    return coordinate(p,axes,start+u*(end-start),r*Math.cos(angle),r*Math.sin(angle))
  }),d,b.fine?7:5)
}

export function footer(b:Bench,x:number,z:number,h:number,r:number) {
  const {g,fine,n}=b,p:V=[x,0,z]
  g.band(gum,p,0,h*.48,r,0,fine?r*.087:0,n,vertical)
  g.turn(iron,p,[[h*.39,r*.37],[h*.43,r*.9],[h*.57,r*.85],[h*.7,r*.58],
    [h,r*.6],[h,0]],n,vertical)
  if(fine){
    g.band(japanned,p,h*.64,h*.9,r*.83,0,.001,6,vertical)
    g.band(nickel,p,h*.193,h*.29,r*1.012,r*.948,.0005,n,vertical)
  }
}

// Cast iron spoked control. Neck, pressed rim, worn brass land and offset crank
// all follow the same rotation axis. Locating key sets the spoke phase.
export function handwheel(b:Bench,p:V,axes:Axes,r:number,key:number,tint:Coating=vermilion,crank=true){
  const {g,fine,n}=b
  const q=(d:number,l:number,a:number)=>coordinate(p,axes,d*r,l*r*Math.cos(a),l*r*Math.sin(a))
  g.turn(lead,p,[[-.29*r,0],[-.29*r,.23*r],[-.19*r,.29*r],[.05*r,.27*r],[.12*r,.18*r],[.12*r,0]],n,axes)
  g.turn(tint,p,[[-.13*r,.87*r],[-.114*r,.955*r],[-.035*r,r],[.045*r,r],[.12*r,.943*r],[.117*r,.862*r],
    [.037*r,.812*r],[-.075*r,.82*r],[-.13*r,.87*r]],n*2,axes)
  for(let j=0;j<3;j++){
    const a=key+tau*j/3
    g.pipe(iron,q(-.09,.16,a+.12),q(-.015,.85,a),r*.096,n>>1,r*.063)
    if(fine)g.pipe(steel,q(-.055,.24,a+.078),q(.032,.847,a+.001),r*.046,7,r*.027)
  }
  g.band(nickel,p,r*.088,r*.19,r*.179,0,.018*r,6,axes)
  if(fine){
    socketHead(g,add(p,mul(axes[0],r*.19)),axes[0],r*.107)
    g.band(bronze,p,.086*r,.128*r,.891*r,.85*r,r*.01,n*2,axes)
  }
  if(crank){
    const at=q(0,.89,key)
    g.band(steel,at,-.06*r,.44*r,.088*r,0,.018*r,n,axes)
    g.turn(gum,at,[[.29*r,.071*r],[.33*r,.122*r],[.51*r,.106*r],[1.035*r,.142*r],
      [1.11*r,.081*r],[1.11*r,0]],n,axes)
    if(fine)for(let i=0;i<7;i++){
      const d=.589+.056*i
      g.band(black,at,d*r,(d+.028)*r,r*(.119+.004*i),.096*r,.003*r,n,axes)
    }
  }
}

// Pressure gauge, units on the stem. The scale has a distinct overrun arc.
export function gauge(b:Bench,p:V,r:number,q:number,warning=.8){
  const {g,fine,n}=b
  g.turn(black,p,[[-.52*r,0],[-.52*r,.81*r],[-.47*r,.96*r],[.023*r,r],[.085*r,.92*r],[.085*r,0]],n*2,front)
  g.band(nickel,p,-.05*r,.134*r,.975*r,.813*r,.035*r,n*2,front)
  g.band(bone,p,.024*r,.106*r,.83*r,0,.019*r,n*2,front)
  const dial=(t:number,a:number,d:number):V=>add(p,[r*a*Math.cos(3.95-4.75*t),r*a*Math.sin(3.95-4.75*t),r*d])
  const count=fine?24:8
  for(let i=0;i<=count;i++){
    const t=i/count
    g.beam(t>=warning?vermilion:ink,dial(t,i%4?.65:.492,.109),dial(t,.751,.109),.024*r,(i%4?.018:.051)*r)
  }
  g.pipe(japanned,dial(q,-.24,.127),dial(q,.732,.127),.06*r,7,.013*r)
  g.band(bronze,p,.078*r,.163*r,.103*r,0,.012*r,n,front)
  if(fine)socketHead(g,add(p,[0,0,.163*r]),Z,.057*r)
}

export function rubbedTop(b:Bench,p:V,w:number,d:number,count:number,grain=oak){
  if(!b.fine)return
  const {g}=b
  for(let j=0;j<count;j++){
    const z=d*(j+.4+.2*Math.sin(j*7.4))/count-d*.5
    const a=add(p,[w*(-.499+.23*(1+Math.cos(j*2.31))),0,z])
    const e=add(p,[w*(.484-.177*(1+Math.sin(j*.993))),0,z+.002*Math.cos(j*1.7)])
    scuff(g,a,e,Y,Math.min(.0036,d*.21/count),j+101,shade(grain,.65+.25*(1+Math.cos(j*3.3))))
  }
}

// Corrugated hose with a continuous flared cuff. Pitch is measured along the
// neutral axis. Short elbows get one extra ring so they cannot collapse.
export function bellows(b:Bench,path:V[],r:number,bend:number,stock=pitch){
  const {g,fine}=b
  if(!fine){b.tube(stock,path,r,bend);return}
  const points=route(path,bend,7),n=12
  let side=along(path[0],path[1])[1],travel=0
  const rows:V[][]=[]
  for(let k=1;k<points.length;k++){
    const lo=points[k-1],hi=points[k],diff=sub(hi.p,lo.p)
    const length=Math.hypot(...diff),steps=1+Math.ceil(length/(r*.176))
    for(let j=k===1?0:1;j<=steps;j++){
      const t=j/steps,x=travel+t*length
      const p=add(lo.p,mul(diff,t)),a=unit(add(mul(lo.tangent,1-t),mul(hi.tangent,t)))
      side=unit(sub(side,mul(a,dot(a,side))))
      const frame:Axes=[a,side,cross(a,side)]
      const radius=r*(.977+.111*Math.cos(tau*x/(r*.698)))
      rows.push(Array.from({length:n},(_,i)=>coordinate(p,frame,0,radius*Math.cos(tau*i/n),radius*Math.sin(tau*i/n))))
    }
    travel+=length
  }
  skin(g,rows,(i)=>shade(stock,.959+.113*Math.sin(i*1.47)),true)
}
