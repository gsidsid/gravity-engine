import { type Car, sides, seal, iron, steel, fibre } from '../../../urban/fleet/schedule'
import { brake } from '../../../motorpool/shop'
import { roadPane } from '../../../urban/fleet/cabin'
import { type V, add, mul, sub, Y } from '../../../vessel/geometry'
import { black, edge, mix, nrm, sheet, rubber, obsidian } from './die'
import { permit, sensor } from './screenKit'
import { type Frame, rib } from './monocoque'

// Lower and upper stations can move separately. The hire C-post fans
// out to the rear wheel while the tram pillars register at both sills.
export type Post = [foot:number, head:number, width:number, height:number]
type Hole = [V,V,V,V]
const len = (a:V,b:V)=>Math.hypot(...sub(a,b))

function aperture(b:Car, p:Hole, out:V, side:boolean, backed:boolean, blind=false, crown=0, shoulder=0) {
  const { t, fine, mid, model } = b
  const h = (len(p[0],p[3])+len(p[1],p[2]))/2
  const w = (len(p[0],p[1])+len(p[3],p[2]))/2
  const thin = side && w<.5
  const x = Math.min(.172, (thin?.033:side?.047:.068)/w)
  const y = Math.min(.175, (model===3?.078:.055)/h)
  const bow = side ? Math.min(.017,w*.012) : model===3?.064:.052
  const n = nrm(p[0],p[1],p[3],out)
  const point = (u:number,v:number,d:number,camber:number):V=>
    add(mix(mix(p[0],p[1],u),mix(p[3],p[2],u),v),mul(n,d+camber*4*u*(1-u)))
  const levels = fine ? [
    [0,0,0,0],[x*.51,y*.58,.005,bow*.81],[x*.68,y*.75,.003,bow],
    [x*.83,y*.88,-.024,bow],[x,y,-.032,bow],
    [x*1.16,y*(side?1.15:out[2]>0?1.49:1.25),-.031,bow],
  ] : mid ? [[0,0,0,0],[x*.74,y*.72,0,bow],[x,y,-.029,bow]] :
    [[0,0,0,0],[x,y,-.021,bow]]
  const paint = fine ? [side?black:b.ink,model===4?edge:iron,rubber,seal,blind?black:obsidian] :
    mid ? [side?black:b.ink,seal] : [side?black:b.ink]
  const count = fine ? (side?3:8) : mid ? (side?2:4) : (side?1:2)
  const at = ([du,dv,d,k]:number[],u:number,v:number) =>
    point(du+(1-2*du)*u,dv+(1-2*dv)*v,d,k)
  for(let i=1;i<levels.length;i++) {
    const a=levels[i-1],c=levels[i]
    for(let j=0;j<count;j++)for(const q of [0,1]){
      const u=j/count,v=(j+1)/count
      sheet(b,paint[i-1],at(a,u,q),at(a,v,q),at(c,v,q),at(c,u,q),n)
    }
    for(const q of [0,1])
      sheet(b,paint[i-1],at(a,q,0),at(a,q,1),at(c,q,1),at(c,q,0),n)
  }
  const last=levels.at(-1)!
  const pos=(u:number,v:number)=>at(last,u,v)
  const uv=t.content().uv
  for(let j=0;j<count;j++) {
    const l=j/count, r=(j+1)/count
    const plane=[pos(l,0),pos(r,0),pos(r,1),pos(l,1)]
    if(blind) {
      sheet(b,obsidian,plane[0],plane[1],plane[2],plane[3],n)
    } else {
      const first=uv.length
      roadPane(b,plane,n,side)
      // All chords share a single optical aperture. Interpolate the
      // normal and UV along it, so each reflection crosses the glass
      // continuously, with only the real pillar getting a second seal.
      for(let q=0;q<4;q++) {
        const u=q===1||q===2?r:l
        const v=q<2?0:1
        // A ruled pane stretches one small luminaire over its full height.
        // Use the tangent of the specified longitudinal bow at the head
        // and sill, retaining the transverse crown, surveyed gasket,
        // wash arm and cabin rays on the original chords.
        const dv=pos(u,v+.004)
        // A shallow fourth-order roll picks up the pressed corner
        // without kinking the sight line down the middle. Use a symmetric
        // tangent so the return leaves the vertical draw independent.
        const turn=8*shoulder*(1-2*u)**3
        const left=pos(u-.002,v),right=pos(u+.002,v)
        const tangent=crown ? add(dv,mul(n,.004*4*crown*(1-2*v))) : dv
        const normal=nrm(turn?add(left,mul(n,-.002*turn)):left,
          turn?add(right,mul(n,.002*turn)):right,tangent,n)
        const i=first+2*q
        uv[i]=(side?-1:1)*(.25+(model+.0625+.875*u)/32)
        uv[i+1]=-10-v
        for(let k=0;k<3;k++)t.norm[i*1.5+k]=normal[k]
      }
    }
    if(fine) {
      // Return the laminate and the headlining on the actual chords.
      // This closes the upper corners at grazing angles, including the
      // short, very raked quarter panes at the foot of the screen.
      const inside=plane.map(a=>sub(a,mul(n,.011)))
      const back=mul(n,-1)
      // An opaque inner card belongs to a sealed bay or blind quarter
      // panel. Between two passenger windows it would hide the street
      // behind the far leaf even when the near glass transmits light.
      if(blind || backed)sheet(b,fibre,inside[0],inside[1],inside[2],inside[3],back)
      const seam=(i:number,k:number,a:V,c:V)=>{
        const inner=sub(pos(.5,.5),mix(plane[i],plane[k],.5))
        sheet(b,rubber,inside[i],inside[k],plane[k],plane[i],inner)
        sheet(b,fibre,a,c,inside[k],inside[i],back)
      }
      seam(0,1,mix(p[0],p[1],l),mix(p[0],p[1],r))
      seam(3,2,mix(p[3],p[2],l),mix(p[3],p[2],r))
      if(!j)seam(0,3,p[0],p[3])
      if(j+1===count)seam(1,2,p[1],p[2])
      // The rear heater and terminal tabs on passenger laminates are
      // printed in continuous pane coordinates by roadGlass. Do not fit
      // protruding steel wires across that same film.
    }
  }
  if(!side && out[2]<0 && model!==3) {
    // High stop repeater on the rear screen follows the crown of the
    // laminate. Fold the two long edges back into the bonded seal so
    // the lit strip still has a dark housing in a grazing rear view.
    const step=.013/h
    const tip=(u:number,v:number,d:number):V=>add(pos(u,.058+v*step),mul(n,d))
    for(const q of [-1,1]) {
      const i=.5+q*.159
      const lens=[tip(.5,-1,.028),tip(i,-1,.028),tip(i,1,.028),tip(.5,1,.028)]
      b.rig.skin(0xff402a,lens,n,brake)
      for(const k of [-1,1]){
        const side=mul(sub(pos(.5,.21),pos(.5,.08)),k)
        sheet(b,black,tip(.5,k,.028),tip(i,k,.028),tip(i,1.63*k,-.009),tip(.5,1.63*k,-.009),side)
      }
      sheet(b,iron,tip(i,-1,.028),tip(i,1,.028),tip(i,1.63,-.009),tip(i,-1.63,-.009),
        sub(pos(i,.058),pos(.5,.058)))
    }
  }
  if(!mid)return
  if(!side&&out[2]>0) {
    permit(b,pos)
    if(model!==3)sensor(b,pos)
  }
  // The utility hatch has its own wash arm. It parks against the
  // lower line of the defroster with the pivot through the black border.
  if(!side && out[2]<0 && model===4) {
    const bar=(u:number,v:number,d:number):V=>add(pos(u,v),mul(n,d))
    const a=bar(.245,.878,.012), c=bar(.614,.914,.016)
    t.beam(rubber,a,c,.022,.021)
    t.beam(iron,mix(a,c,.463),bar(.694,.981,.025),.019,.021)
    t.pipe(steel,bar(.694,.981,-.013),bar(.694,.981,.038),.022,12)
    t.pipe(black,bar(.694,.981,.032),bar(.694,.981,.049),.016,10)
  }
  if(!side && out[2]>0) for(const offset of [.034,.506]){
    const bar=(u:number,v:number,d:number):V=>add(pos(u+offset,v),mul(n,d))
    const a=bar(.048,.847,.013),c=bar(.377,.923,.014)
    t.beam(rubber,a,c,.019,.018)
    t.beam(steel,mix(a,c,.54),bar(.027,1,-.002),.015,.014)
    t.pipe(iron,bar(.027,1,-.008),bar(.027,1,.031),.024,fine?10:7)
    if(fine){
      t.beam(black,bar(.107,.859,.006),bar(.321,.911,.006),.012,.019)
      t.pipe(steel,bar(.027,1,.026),bar(.027,1,.043),.012,6)
    }
  }
}

// The card meets the floor between the axles. At a wheel tower its
// lower return instead follows the actual opening in the pressed wing.
// Split at the two floor tangencies and at the same fixed angles on
// either side of a pillar. A straight chord joining the bottoms of two
// adjacent doors can otherwise run right through the tyre.
export function innerCard(b:Car,f:Frame,s:number,a:V,c:V){
  const floor=f.floor??(b.model===3?.476:.548)
  const r=b.r,radius=f.arch+.012
  const stations=[a[2],c[2]]
  const steps=b.fine?18:10, arc=Math.acos((floor-r)/radius)
  for(const at of b.axles){
    if(at+radius<=a[2] || at-radius>=c[2])continue
    for(let i=0;i<=steps;i++){
      const z=at+radius*Math.sin(arc*(2*i/steps-1))
      if(z>a[2]+.00001 && z<c[2]-.00001)stations.push(z)
    }
  }
  const base=(p:V):V=>{
    let h=floor
    for(const at of b.axles){
      const z=p[2]-at,y=radius*radius-z*z
      if(y>0)h=Math.max(h,r+Math.sqrt(y))
    }
    return [p[0]-s*.051,h,p[2]]
  }
  stations.sort((a,c)=>a-c)
  let p=a,d=base(a)
  for(let i=1;i<stations.length;i++){
    const u=(stations[i]-a[2])/(c[2]-a[2])
    const next=i===stations.length-1?c:mix(a,c,u),last=base(next)
    sheet(b,fibre,p,next,last,d,[-s,0,0])
    p=next;d=last
  }
}

type Opening = {hand:number;index:number;draw:(b:Car,p:Hole)=>void}
type SideTrim = {
  sail:(side:number,p:Hole)=>void
  divider:number
  post?:(side:number,head:V,foot:V)=>void
}
export function glasshouse(b:Car, f:Frame, posts:Post[], solid=-1, opening?:Opening,
    roof?:(b:Car,s:number)=>void, backed=b.model===3,
    // The landau callback on gauge four belongs to the Ordo alone.
    // Other curved lights opt in at the body drawing.
    backlightBow=b.model===4 && roof ? .012 : 0, backlightShoulder=0, trim?:SideTrim) {
  const {t,model,mid}=b
  const foot=(i:number,s:number):V=>{
    const [z]=posts[i],r=rib(f,z)
    return [s*r[5],r[6]-.011,z]
  }
  const head=(i:number,s:number):V=>{
    const [,z,x,h]=posts[i]
    return [s*x,h,z]
  }
  const last=posts.length-1
  for(const s of sides) {
    const i=s>0?last:0
    const a=head(i,-s), c=head(i,s), d=foot(i,s), e=foot(i,-s)
    const crown=s<0 ? backlightBow : 0
    aperture(b,[a,c,d,e],[0,0,s],false,backed,false,crown,s<0?backlightShoulder:0)
    // Continuous lintel behind the pressure seal, tied to the top skin.
    if(!roof)t.beam(black,add(a,[0,.016,-s*.016]),add(c,[0,.016,-s*.016]),.068,.063)
    for(let j=1;j<=last;j++){
      const a=head(j-1,s),c=head(j,s),d=foot(j,s),e=foot(j-1,s)
      if(trim && j===solid)trim.sail(s,[a,c,d,e])
      else if(opening?.hand===s && opening.index===j)opening.draw(b,[a,c,d,e])
      else aperture(b,[a,c,d,e],[s,0,0],true,backed,j===solid)
      if(mid) {
        innerCard(b,f,s,e,d)
        // Stop the scraper at a pressed sail. The folded metal runs
        // straight into the haunch and has no moving pane above it.
        if(!trim || j!==solid){
          const a0=add(e,[0,.016,0]),a1=add(d,[0,.016,0])
          t.beam(rubber,mix(a0,a1,.011),mix(a0,a1,.989),.031,.027)
        }
      }
      // A stamped sail has its own folded edge. A bonded quarter only
      // needs the narrow dark web between the two pressure seals.
      if(trim && j===trim.divider){
        if(b.fine)t.beam(rubber,c,d,.028,.032,.004)
      }else if(trim?.post && j!==last && j!==solid && b.mid){
        trim.post(s,c,d)
      }else if(j!==last && b.fine && !(trim && j===solid)){
        const dir:V=[s,0,0]
        t.beam(j===solid?b.ink:black,c,d,.053,.062,.009)
        t.beam(steel,add(c,mul(dir,.027)),add(d,mul(dir,.027)),.011,.019)
      }
    }
    if(roof)roof(b,s)
    else {
      const h=model===3?.128:model===4?.094:.078
      // The metal roof rises from independently surveyed rain rails.
      const rim=(i:number):V[]=>{
        const [,z,x,y]=posts[i]
        return [[s*x,y,z],[s*(x+.004),y+.018,z],[s*(x-.017),y+.039,z],
          [s*(x-.069),y+h*.82,z],[s*x*.533,y+h,z],[0,y+h+.006,z]]
      }
      for(let j=1;j<=last;j++) {
        const u=rim(j-1),v=rim(j)
        for(let k=1;k<u.length;k++)
          sheet(b,k===1?seal:k===2?edge:k===3?black:b.ink,u[k-1],v[k-1],v[k],u[k],k===1?[s,0,0]:Y)
        const h0=head(j-1,s),h1=head(j,s)
        sheet(b,black,h0,h1,[0,h1[1],h1[2]],[0,h0[1],h0[2]],[0,-1,0])
      }
      for(const k of [0,last]){
        const u=rim(k)
        const origin:V=[0,u[0][1],u[0][2]]
        for(let j=1;j<u.length;j++) t.face([origin,u[j-1],u[j]],iron,[0,0,k?1:-1])
      }
    }
    if(mid){
      const stay=(q:V):V=>[q[0]-.015*s,q[1],q[2]]
      t.beam(model===4?b.accent:b.ink,stay(c),stay(d),.047,.064,.011)
    }
  }
}
