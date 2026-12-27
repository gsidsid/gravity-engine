import {metal} from '../../../port/metalwork'
import {add,Z,Y,tau,type V,type Axes} from '../../../vessel/geometry'
import {sides,vertical,front,lateral,coordinate,shade,socketHead} from '../form.ts'
import {black,gum,iron,bronze,type Bench} from '../kiosk/fixtures.ts'
import {tag,lead,pitch,wick,nickel,vermilion} from './hardware.ts'

const crown=metal.glass(0x304347), flint=metal.glass(0x694536)
export const violet=metal.glass(0x373548),oxide=metal.enamel(0x87482e)
export const gunblue=metal.carbon(0x333a40),wash=metal.ceramic(0x8b938b)
export const pearl=metal.enamel(0x959384),cloth=metal.grit(0x323328)

// A cemented optical doublet set into a blackened, rolled brass rebate.
// Stock 71 is an opaque black-backed filter in the port's single batch.
export function optic(b:Bench,c:V,axis:Axes,r:number,d:number,tint=crown,ring=nickel){
  const {g,fine}=b,n=r<.057?(fine?9:6):b.n
  g.band(gunblue,c,-d*.392,d*.269,r*.975,0,.079*d,2*n,axis)
  g.band(ring,c,.042*d,.469*d,r,.814*r,.071*d,2*n,axis)
  g.band(pitch,c,.231*d,.429*d,r*.851,r*.729,d*.038,n*2,axis)
  g.turn(tint,c,[[.19*d,.799*r],[.366*d,.783*r],[.445*d,.556*r],
    [.492*d,.347*r],[.517*d,.112*r],[.518*d,0]],n*2,axis)
  if(fine){
    for(const s of sides){
      const p=coordinate(c,axis,.469*d,s*r*.914,0)
      g.box(lead,p,[.042*d,.132*r,.051*r],0,axis)
    }
    g.band(shade(ring,.63),c,.458*d,.493*d,.863*r,.829*r,.002*d,2*n,axis)
  }
}

// Multi-position iris with separate blades. Each passes below its neighbour
// along a ruled axial slope. The centre is a sight hole through to the optic.
export function iris(b:Bench,c:V,axis:Axes,r:number,ratio=.47){
  const {g,fine,n}=b
  optic(b,c,axis,r*1.038,r*.491,violet,lead)
  g.band(black,c,r*.161,r*.368,r*1.017,r*.816,.039*r,n*2,axis)
  g.band(nickel,c,r*.29,r*.371,r*.972,r*.913,.017*r,n*2,axis)
  const count=11
  for(let k=0;k<count;k++){
    const a=tau*k/count,p=tau/count
    const q=(t:number,h:number,v:number)=>coordinate(c,axis,r*v,r*h*Math.cos(a+t),r*h*Math.sin(a+t))
    const corners=[q(0,.863,.283),q(p,.863,.331),q(p+.287,ratio,.335),q(.287,ratio,.286)]
    const ink=shade(lead,.721+.228*Math.sin(k*1.315))
    g.face(corners,ink,axis[0])
    const edge=corners.map(w=>add(w,axis[0].map(x=>x*r*-.019) as V))
    g.face(edge,ink,axis[0].map(x=>-x) as V)
    for(const j of [1,2,3]){
      const l=(j+1)%4
      const delta=corners[l].map((v,i)=>v-corners[j][i]) as V
      const [u,v,w]=axis[0],[x,y,z]=delta
      g.face([corners[j],edge[j],edge[l],corners[l]],iron,[y*w-z*v,z*u-x*w,x*v-y*u])
    }
    if(fine){
      const guide=q(.022,.879,.367)
      socketHead(g,guide,axis[0],r*.024)
    }
  }
  if(fine)for(let k=0;k<42;k++){
    const a=tau*k/42
    const p=(h:number)=>coordinate(c,axis,.371*r,h*r*Math.cos(a),h*r*Math.sin(a))
    g.pipe(k===14?vermilion:gum,p(k%7?.932:.914),p(.972),.006*r,5)
  }
}

// Each trial has a folded clip on the marked handle and a hand-cut blank.
// Width across the brass is 60 mm. The carrier can store it by the stem.
export function trial(b:Bench,p:V,axis:Axes,num:number){
  const {g,fine,n}=b
  const rim=num%3===1?bronze:num%3?nickel:oxide
  const q=(d:number,m:number,u:number)=>coordinate(p,axis,d,m,u)
  if(fine)optic(b,p,axis,.03,.011,num%2?crown:flint,rim)
  else{
    g.band(rim,p,-.005,.005,.03,.019,.0007,n,axis)
    g.band(crown,p,-.004,.003,.022,0,.0007,n,axis)
  }
  g.box(rim,q(0,0,.042),[.007,.013,.038],.001,axis)
  g.box(cloth,q(.001,0,.058),[.01,.021,.022],.002,axis)
  if(fine){
    g.band(nickel,q(.003,0,.058),-.004,.004,.006,.002,.0005,9,axis)
    g.band(num%2?oxide:pearl,q(.001,0,.038),-.004,.004,.007,0,.001,6,axis)
  }
}

// Precision slide with dovetail cheeks and an engraved metric rule.
export function way(b:Bench,at:V,w:number,m=iron){
  const {g,fine}=b
  g.box(black,at,[w,.058,.197],.009)
  for(const t of sides){
    const v:V=add(at,[0,.027,.076*t])
    g.band(nickel,v,-w*.485,w*.485,.015,0,.002,b.n,lateral)
  }
  g.box(m,add(at,[0,.028,0]),[w*.983,.027,.118],.005)
  g.box(lead,add(at,[0,0,.102]),[w*.961,.036,.01],.002)
  const total=Math.round(w*(fine?82:18))
  for(let i=0;i<total;i++){
    const h=i%5?.011:.024
    g.box(i%10===0?wick:pearl,add(at,[w*.891*((i+.5)/total-.5),.012-h*.5,.1067]),
      [.0021,h,.0016])
  }
  if(fine)for(const s of sides){
    for(const j of sides)socketHead(g,add(at,[w*.482*s,.0415,j*.035]),Y,.004)
  }
}

export function benchMeter(b:Bench,[x,y,z]:V,span:number,state:string){
  const {g,fine}=b
  g.box(lead,[x,y,z],[span,.166,.046],.012)
  g.box(pitch,[x,y,z+.027],[span*.912,.125,.031],.009)
  g.box(crown,[x,y,z+.044],[span*.817,.094,.014],.006)
  tag(b,[x+.211*span,y+.019,z+.051],span*.337,.05,state,pitch,wick)
  const count=fine?19:9
  for(let j=0;j<count;j++){
    const u=j/(count-1)
    const v=state==='AXIS'?.013+.053*Math.exp(-((u-.58)**2)*129):
      state==='FOCUS'?.019+.043*Math.abs(Math.cos(Math.PI*u*3.54)):
      state==='RPM'?.01+.052*((j%5+2)/6):.037+.026*Math.sin(u*7.368)
    g.box(j===3?vermilion:wick,[x+span*(u*.397-.376),y-.034+v*.5,z+.0513],
      [.286*span/count,v,.003])
  }
  if(fine)for(const s of sides)for(const t of sides)
    socketHead(g,[x+s*span*.446,y+t*.061,z+.036],Z,.005)
}

export function vial(b:Bench,p:V,dye=flint,scale=1){
  const {g,fine,n}=b
  const h=scale
  g.turn(dye,p,[[0,0],[0,.027*h],[.011*h,.034*h],[.119*h,.034*h],
    [.133*h,.022*h],[.148*h,.022*h],[.148*h,0]],n,vertical)
  g.band(black,p,.142*h,.173*h,.026*h,0,.0016*h,n,vertical)
  g.band(wash,p,.034*h,.091*h,.0347*h,.031*h,.001*h,n,vertical)
  if(fine)tag(b,add(p,[0,.065*h,.034*h]),.046*h,.026*h,'74')
}

export function sight(b:Bench,c:V,r:number){
  iris(b,c,front,r)
  tag(b,add(c,[0,-r-.038,-.046]),r*1.024,.063,'STOP')
}
