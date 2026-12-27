import type { Yard } from '../../urban/admiralty/works'
import { type Coating, type V, Z, cross, sub, mul } from '../../vessel/geometry'
import { basalt, chalk, coat, marine, nickel, rescue, seal, sodium, trench } from './section'

/** A pressure door or intake needs a view past the jamb. One continuous
 * folded liner encloses the whole recess. Front and back are absolute
 * distances from the command datum. The cut is a real 45° mitre. */
export function throat(d:Yard,x:number,y:number,w:number,h:number,back:number,front:number,
  cut:number,t:number,shell:Coating,inner:Coating) {
  const loop=(z:number,e:number):V[]=>{
    const l=x-w/2+e,r=x+w/2-e,a=y-h/2+e,b=y+h/2-e,k=cut-(2-Math.SQRT2)*e
    return [[l+k,a,z],[r-k,a,z],[r,a+k,z],[r,b-k,z],[r-k,b,z],[l+k,b,z],[l,b-k,z],[l,a+k,z]]
  }
  const lip=t*.24
  const profile:[number,number,Coating][]=[
    [back,0,trench],[front-lip,0,basalt],[front,lip,nickel],[front,t-lip,shell],
    [front-lip,t,d.service],[back+t*.28,t,trench],
  ]
  let low=loop(back,0)
  for (let i=1;i<profile.length;i++) {
    const [z,e,m]=profile[i]
    const high=loop(z,e)
    for(let a=0;a<8;a++){
      const b=(a+1)%8
      const n=cross(sub(low[b],low[a]),Z)
      const normal=i<3?n:i===3?Z:mul(n,-1)
      const color=i===5?a===0?d.spine:a===4?seal:m:m
      d.t.face([low[a],low[b],high[b],high[a]],color,normal)
    }
    low=high
  }
  d.t.face(low,inner,Z)
  return back+t*.28
}

/** Removable desalination vanes, set into a common warm plenum. A
 * narrow vertical tie at each end holds the blades at the same pitch. */
export function screen(d:Yard,x:number,y:number,w:number,h:number,back:number,front:number,
  shroud:Coating=marine) {
  const t=Math.min(4.8,w*.084,h*.113)
  const z=throat(d,x,y,w,h,back,front,1.74*t,t,shroud,seal)
  const span=w/2-t, height=h/2-t, depth=front-z
  const n=Math.max(4,Math.round(h/6.1))
  const pitch=(height*2-1.38*t)/n
  for(let j=0;j<n;j++){
    const a=y+(j-(n-1)/2)*pitch
    const l=x-span+.52*t,r=x+span-.52*t
    coat(d,j===0?d.spine:d.service,[l,r,a-pitch*.261,a+pitch*.261,z-.14,front-depth*.19])
    if(d.mid){
      coat(d,j===n-1?d.lip:basalt,[l+.113,r-.113,a+.1*pitch,a+.217*pitch,front-depth*.22,front-depth*.145])
    }
  }
  if(!d.mid)return
  for(const s of [-1,1]) {
    const j=x+s*(span-t*.816)
    coat(d,basalt,[j-.674,j+.674,y-height+t*.53,y+height-t*.53,z-.15,front-.32],.31)
    if(!d.fine)continue
    // The smallest damper has less than eight metres between the two
    // seals. Keep the three cleats distinct even on that short rail.
    const half=Math.min(1.07,height*.237)
    for(const a of [y-height*.61,y,y+height*.53]){
      coat(d,nickel,[j-.542,j+.542,a-half,a+half,front-.378,front-.127],.155)
    }
  }
}

// A friction rail for a vertical carrier. The end housings support the
// rail if it runs in the open. Back is on the insulated shell.
export function runner(d:Yard,x:number,a:number,b:number,back:number,front:number,width:number,
  face:Coating) {
  const u=width/2,h=b-a,r=Math.min(1.6,width*.14)
  coat(d,trench,[x-u,x+u,a,b,back-.114,front-.84],r)
  coat(d,face,[x-u*.64,x+u*.64,a+1.173,b-1.173,front-.97,front],r*.62)
  const n=Math.max(2,Math.ceil(h/71))
  for(let i=0;i<=n;i++){
    const y=a+6+(h-12)*i/n
    coat(d,i===n?rescue:basalt,[x-u*1.04,x+u*1.04,y-2.218,y+2.218,front-1.61,front+.334],r*.49)
    if(!d.mid)continue
    coat(d,nickel,[x-u*.78,x+u*.78,y-.394,y+.394,front+.245,front+.519])
    if(d.fine)for(const t of [-1,1]){
      const v=x+t*u*.615
      coat(d,seal,[v-.183,v+.183,y-.284,y+.284,front+.477,front+.574],.067)
    }
  }
}

/** Amber and white edge of a level change. The lamp is in a hood with
 * a dark porcelain strip beneath it. Never used as a full facade light. */
export function hood(d:Yard,x:number,y:number,z:number,w:number,warm=true) {
  coat(d,trench,[x-w/2,x+w/2,y-.755,y+.839,z-.119,z+1.11],.387)
  coat(d,warm?sodium:d.fire,[x-w*.425,x+w*.425,y-.394,y+.339,z+.982,z+1.246],.137)
  if(d.fine) {
    coat(d,d.lip,[x-w*.46,x+w*.46,y+.531,y+.813,z+.94,z+1.527])
    for(const s of [-1,1]) {
      const j=x+s*w*.392
      coat(d,basalt,[j-.103,j+.103,y-.506,y+.52,z+1.072,z+1.324])
    }
  }
}

// White enamel dock numerals with open stencil joints. Every stroke
// extends into its carrier. The horizontal and vertical strokes never
// superimpose at the edges of the stencil.
export function dock(d:Yard,x:number,y:number,z:number,h:number,second:boolean) {
  const s=h/10
  const stroke=(l:number,r:number,a:number,b:number)=>
    coat(d,chalk,[x+l*s,x+r*s,y+a*s,y+b*s,z-.067,z+.11],.112*s)
  stroke(-6.8,-5.36,-4.04,4.04)
  stroke(-2.3,-.86,-4.04,4.04)
  stroke(-5.26,-2.4,3.6,5)
  stroke(-5.26,-2.4,-5,-3.6)
  if(second){
    stroke(.86,6.8,3.64,5)
    stroke(5.36,6.8,.758,3.54)
    stroke(.86,6.8,-.633,.633)
    stroke(.86,2.3,-3.54,-.758)
    stroke(.86,6.8,-5,-3.64)
  }else{
    stroke(3.04,4.5,-3.547,5)
    stroke(1.38,2.94,2.97,4.4)
    stroke(1.28,6.26,-5,-3.647)
  }
}
