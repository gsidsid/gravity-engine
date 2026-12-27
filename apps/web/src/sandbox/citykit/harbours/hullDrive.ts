import type { Yard } from '../../urban/admiralty/works'
import { type V, Z, tau, mul, add, cross } from '../../vessel/geometry'
import { coat } from '../summits/section'
import { axis, waist, shell, bone, patch, ash, pump, raw, lining, forged, copper, stain,
  ochre, lamp, hoop, panel, mandrel } from './hullStock'

// Static cold engines in the turning jig. The hot end rolls over into
// the nozzle interior, which recedes 64 m to the fuel injection head.
function bell(d:Yard,x:number,y:number) {
  const n=d.fine?48:d.mid?36:24
  const turn=mandrel(d,x,y,n)
  turn(ash,[[150,0],[150,31.9],[176,31.9],[179,28.9],[204,28.9],[207,31.9],[219,31.9]])
  turn(forged,[[219,31.9],[224,36.9],[238,36.9],[246,28.9],[254,28.9]])
  turn(copper,[[254,28.9],[258,32.9],[264,32.9],[282,50.9],[292,50.9]])
  turn(raw,[[292,50.9],[294,52.9],[298,52.9],[300,50.9],[314,50.9],[317,53.9],[323,53.9]])
  turn(forged,[[323,53.9],[327,49.9],[327,45.8],[324.2,43]])
  turn(ash,[[324.2,43],[305,43],[304,44],[294,44],[271,21],[266,21]])
  turn(copper,[[266,21],[266,17.4],[261.6,17.4],[261.6,14.5]])
  turn(lining,[[261.6,14.5],[259,14.5],[259,0]])
  // Bearing rings are separate lathe sections, buried into the barrel.
  turn(pump,[[185,28.2],[185,34],[191,34],[191,28.2]])
  turn(forged,[[195,28.34],[195,33],[199,33],[199,28.34]])
  turn(lining,[[242.1,31.9],[242.1,34.1],[245.5,34.1],[245.5,29]])
  if(d.mid){
    turn(lining,[[285,50.4],[285,51.85],[288,51.85],[288,50.4]])
    turn(copper,[[315.4,43.5],[315.4,42.13],[312.7,42.13],[312.7,43.5]])
    turn(patch,[[259,7.9],[264,7.9],[265,6.9],[265,4.3],[260.6,4.3],[260.6,0]])
  }

  // Longitudinal replaceable refractory shoes sit on the barrel between
  // the clamp rings. All twelve returns meet the drive casting directly.
  for(let i=0;i<12;i++){
    const a=i*tau/12,u:V=[Math.cos(a),Math.sin(a),0],t=cross(Z,u)
    const at=(r:number,z:number):V=>add([x,y,z],mul(u,r))
    panel(d,i%3===0?raw:ash,at(50.35,308),t,u,22.77,17.86,3.2,3.22,.79)
    if(!d.mid)continue
    panel(d,i%4===1?copper:forged,at(53.57,308.2),t,u,5.65,11.8,1.76,1.13,.38)
    const p=at(30.5,249.4)
    d.t.beam(raw,p,at(49.6,281.7),3.61,4.1,.67)
    if(i%2===0)d.t.pipe(stain,at(32,246.7),at(33,259.5),2.17,10)
    if(!d.fine)continue
    for(const k of [-1,1]){
      const v=mul(t,k*7.2)
      d.t.pipe(forged,add(at(53.37,309.5),v),add(at(54.57,309.5),v),1.07,8)
    }
    const px=at(11.2,258.8),q=at(11.2,260.63)
    d.t.pipe(raw,px,q,1.72,10)
  }
}

function jacket(d:Yard,x:number,y:number,s:number) {
  const cut={x,y,u:53,h:53,k:31}
  // The octagonal gimbal carries eight independent removable cowls.
  // One side is exposed on the lift for regulator replacement.
  hoop(d,cut,[[216,2.1,patch],[218.1,0,raw],[224.7,0,forged],[227,2.3,pump],
    [227,9.8,patch],[225,11.8,ash],[217,11.8,raw],[216,10.8,pump]])
  for(let i=0;i<8;i++){
    const a=i*tau/8,u:V=[Math.cos(a),Math.sin(a),0],t=cross(Z,u)
    const at=(r:number,z:number):V=>add([x,y,z],mul(u,r))
    const c=at(41,159.1),b=at(41,223.6)
    d.t.pipe(i%2?patch:copper,c,b,i%2?4.26:5.7,d.fine?16:10)
    d.t.beam(ash,at(40.2,217.1),at(32,225.3),9,12,1.53)
    const sealed=s>0||i===0||i>=5
    if(sealed){
      const color=i===4?stain:i===6?raw:i===2?bone:shell
      panel(d,color,at(53,189.4),t,u,42.55,99.8,9.1,5,1.83)
      panel(d,i%2?pump:patch,at(58,207.7),t,u,29.9,44.8,7.4,2.37,1.08)
      if(d.mid){
        panel(d,lining,at(60.37,209.2),t,u,23.18,31.4,4.72,.77,.31)
        for(let k=0;k<4;k++)
          panel(d,raw,at(61.14,202.14+k*6.15),t,u,18.2,3.4,1.16,1.7,.42)
        panel(d,i===2?ochre:pump,at(58,162.8),t,u,36.14,10.4,3.1,.58,.22)
      }
    }else{
      const p=mul(t,11)
      d.t.pipe(forged,add(c,p),add(at(41,219.5),p),2.27,10)
      if(d.mid)for(const z of [174.3,201.6]){
        d.t.pipe(raw,at(41,z-4.1),at(41,z+4.1),7.3,d.fine?16:12)
        d.t.beam(stain,at(46.5,z),add(at(41,z),p),3.6,4.12,.62)
      }
    }
    if(d.fine&&i%2===0)for(const q of [-1,1]){
      const v=mul(t,q*6.7)
      d.t.pipe(patch,add(at(47.7,226.6),v),add(at(47.7,228.55),v),1.61,10)
    }
  }
}

export function drive(d:Yard,s:number) {
  const x=axis+s*68,y=waist
  coat(d,ash,[x-59.6,x+59.6,y-57.5,y+57.5,90.8,156.1],27.3)
  coat(d,pump,[x-61,x+61,y-59,y+59,117.8,139.1],29.1)
  coat(d,patch,[x-55.7,x+55.7,y-54.4,y+54.4,155.4,166.7],28.6)
  jacket(d,x,y,s)
  bell(d,x,y)

  // Roll control motors on independent thrust blocks. The split skirt
  // and their short exhausts are readable beside the main nozzles.
  const v=axis+s*145
  coat(d,raw,[v-25,v+25,y-24,y+24,68.3,167.2],11.7)
  coat(d,s<0?shell:patch,[v-21.5,v+21.5,y-31,y+31,133.4,196.5],14.7)
  coat(d,ash,[v-18,v+18,y-28.7,y+28.7,194,200],11.3)
  for(const h of [-12.5,12.5]){
    const turn=mandrel(d,v,y+h,d.fine?24:d.mid?16:12)
    turn(forged,[[198.7,0],[198.7,10.7],[205.6,10.7],[210.6,5.7]])
    turn(copper,[[210.6,5.7],[215.7,10.8],[226,10.8],[227.4,9.4],[227.4,7.8]])
    turn(lining,[[227.4,7.8],[217.9,7.8],[214,3.9],[214,0]])
  }
  coat(d,lamp,[v-8,v+8,y-1.1,y+1.1,199.5,200.6],.76)
  d.g.lamp([v,y,200.65],lamp[0],3.9)
}
