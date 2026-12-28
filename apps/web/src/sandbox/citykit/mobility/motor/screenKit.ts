import { type Car, iron, steel, sides, seal } from '../../../urban/fleet/schedule'
import { type V, type Axes, add, mul, sub, unit, cross } from '../../../vessel/geometry'
import { black, cool, lens, obsidian, orange, edge, nrm } from './die'

type GlassPoint = (u:number,v:number)=>V

// A vehicle permit is fastened to the real plane, including rake and
// screen camber. Use the same two mounting ears on the commercial reader.
// The code bars are deliberately different for each class of service.
export function permit(b:Car,at:GlassPoint,work=false) {
  const {t,model,fine}=b
  const u=work?.686:.857
  const v=work?.67:model===3?.744:.687
  const centre=at(u,v),right=at(u+.016,v),low=at(u,v+.019)
  const normal=nrm(centre,right,low,[0,0,1])
  const across=unit(sub(right,centre)),up=unit(cross(normal,across))
  const axes:Axes=[normal,across,up]
  const p=(x:number,y:number,d:number)=>add(centre,add(mul(normal,d),add(mul(across,x),mul(up,y))))
  const w=work?.078:.063
  t.loft(seal,[[-.016,w,.041,.009],[.003,w,.041,.009],[.007,w-.004,.037,.007]],centre,axes)
  t.box(model===0?b.livery:steel,p(0,0,.008),[.006,2*w-.021,.059],0,axes)
  t.box(model===4?b.accent:work?orange:iron,p(-w+.029,0,.012),[.006,.031,.048],0,axes)
  if(!fine)return
  for(let j=0;j<5;j++){
    const a=1+(model>>j%3&1)
    t.box(black,p(-.004+j*.012,-.006,.0115),[.004,.003*a,.024+.004*a],0,axes)
  }
  t.box(iron,p(.019,.018,.012),[.005,.052,.007],0,axes)
  if(work)for(const s of sides)t.pipe(steel,p(s*w,0,-.008),p(s*w,0,.009),.007,6)
}

// Compact glass-mounted rain sensor. The lipped shell is part of the
// dark ceramic frit at the head, with the lens set back from its bezel.
export function sensor(b:Car,at:GlassPoint) {
  const {t,fine}=b
  const c=at(.5,.044),r=at(.517,.044),p=at(.5,.076)
  const n=nrm(c,r,p,[0,0,1]),x=unit(sub(r,c)),y=unit(cross(n,x))
  const axis:Axes=[n,x,y]
  t.loft(black,[[-.026,.088,.056,.017],[.012,.083,.052,.018],[.024,.071,.04,.011]],c,axis)
  const d=(u:number,v:number):V=>add(c,add(mul(n,v),mul(x,u)))
  t.pipe(iron,d(-.021,.014),d(-.021,.032),.029,fine?14:9)
  t.pipe(obsidian,d(-.021,.026),d(-.021,.036),.021,fine?14:9)
  if(fine){
    t.pipe(lens,d(-.021,.034),d(-.021,.039),.011,10)
    t.box(cool,d(.033,.024),[.007,.029,.008],0,axis)
  }
}

// A rear-facing parking head. Its exposed depth is held to 39 mm so
// the hinge carrier and number blade can stay where they were surveyed.
export function reversing(b:Car,x:number,y:number,z:number) {
  if(!b.mid)return
  const {t,fine}=b
  const p=(u:number,v:number,d:number):V=>[x+u,y+v,z-d]
  const axis:Axes=[[0,0,-1],[-1,0,0],[0,1,0]]
  t.loft(iron,[[-.057,.078,.047,.019],[.006,.071,.047,.018],[.019,.058,.034,.012]],p(0,0,0),axis)
  t.pipe(seal,p(0,-.004,.011),p(0,-.004,.033),.028,fine?14:9)
  t.pipe(lens,p(0,-.004,.029),p(0,-.004,.039),.019,fine?14:9)
  if(fine){
    t.beam(black,p(-.059,.033,.022),p(.059,.033,.022),.013,.023,.003)
    for(const s of sides)t.pipe(edge,p(s*.046,.002,.01),p(s*.046,.002,.023),.007,6)
  }
}
