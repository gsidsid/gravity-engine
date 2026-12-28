import { X, type V } from '../../../vessel/geometry'
import { type Rig, signs, glass } from '../../../motorpool/shop'
import { metal } from '../../../port/metalwork'
import { type ApronCell, apronU } from '../motor/apronGlass'

const frame=metal.carbon(0x333e44),bed=metal.elastic(0x141a20)
const nickel=metal.satin(0x798889),spring=metal.turned(0x99a5a5)
const k=Math.SQRT1_2,n:V=[0,k,k],up:V=[0,k,-k]

// All glazing belongs to the single opaque motorpool draw. Give each
// drop light a physical longitudinal coordinate rather than stretching
// a rectangular UV across a trapezoid. The lamp and wheel bands are
// intentionally left untouched.
function laminate(r:Rig,c:ApronCell,p:V[],normal:V,side:number) {
  const {uv}=r.g.g.content(),base=uv.length
  r.skin(r.frost?0x22333b:0x262e32,p,normal,glass)
  for(let j=0;j<p.length;j++){
    const [x,y,z]=p[j]
    const u=side?(z-c.back)/c.span:.5+.5*(x-c.x)/c.half
    uv[base+2*j]=apronU(c,side,u)
    uv[base+2*j+1]=-10-(y-c.sill)/c.rise
  }
}

function windscreen(r:Rig,c:ApronCell){
  const t=r.g.g,{x,sill,rise,front,half}=c
  const h=rise*k
  const at=(u:number,v:number,d:number):V=>[x+u,sill+rise*.5+k*(v+d),front-rise*.5+k*(d-v)]
  laminate(r,c,[at(-half,-h,0),at(half,-h,0),at(half,h,0),at(-half,h,0)],n,0)
  // Each external gasket folds down the reveal. Use the true physical
  // plane for the sill, crown, heating rails and wiper pivots.
  for(const s of signs){
    t.box(bed,at(0,s*h,-.009),[2*half+.045,.079,.052],0,[X,up,n])
    t.box(nickel,at(0,s*(h+.019),.018),[2*half-.009,.053,.038],0,[X,up,n])
    t.box(bed,at(s*(half-.023),0,.004),[.093,2*h+.026,.044],0,[X,up,n])
    if(!r.near)continue
    t.box(spring,at(s*(half-.053),0,.024),[.017,2*h-.072,.014],0,[X,up,n])
    const a=at(s*(half-.166),h+.022,.052)
    t.pipe(frame,at(s*(half-.166),h+.022,.028),a,.029,8)
    t.pipe(spring,at(s*(half-.166),h+.022,.046),at(s*(half-.166),h+.022,.061),.017,6)
    if(r.frost)t.box(nickel,at(s*(half-.071),0,.006),[.012,2*h-.038,.016],0,[X,up,n])
  }
  // A single pantograph on the two compact cabs. The tanker has two
  // smaller independent blades to clear the relief operator's view.
  if(c.id===6){
    t.box(frame,at(0,0,.021),[.088,2*h+.041,.072],0,[X,up,n])
    t.box(nickel,at(0,0,.065),[.041,2*h+.086,.031],0,[X,up,n])
  }
  const pair=c.id===0||c.id===6,brush=pair?half*.423:half*.745
  for(const s of pair?signs:[-1]){
    const offset=pair?s*half*.443:0
    const v=-h+.118
    const hub=offset+s*brush*.61
    t.pipe(frame,at(hub,-h+.016,.009),at(hub,-h+.016,.068),.041,r.near?12:7)
    t.beam(nickel,at(hub,-h+.016,.059),at(offset,v,.058),.028,.021)
    t.box(bed,at(offset,v,.039),[2*brush,.029,.048],0,[X,up,n])
    if(!r.near)continue
    t.pipe(spring,at(hub,-h+.016,.064),at(hub,-h+.016,.079),.021,6)
    t.box(frame,at(offset,v,.064),[2*brush-.082,.021,.018],0,[X,up,n])
    t.box(spring,at(offset,v,.062),[.081,.044,.046],0,[X,up,n])
    t.beam(frame,at(hub-s*.052,-h+.014,.049),at(offset-s*.079,v,.053),.016,.019)
  }
}

export function sash(r:Rig,c:ApronCell){
  const t=r.g.g,{x,w,sill,head,rise,front,back,half,span,visor}=c
  const enamel=metal.enamel(r.trim),trim=metal.ceramic(r.ivory)
  windscreen(r,c)
  for(const s of signs) {
    const x0=x+s*half,post=x+s*(w-.061)
    const n:V=[s,0,0]
    const at=(y:number,z:number,d:number):V=>[x0+s*d,y,z]
    laminate(r,c,[at(sill,back,0),at(sill,front,0),at(head,visor,0),at(head,back,0)],n,s)
    // The windscreen is a 1:1 rise. Both corner pillars carry straight
    // through the sill and stop inside the boxed header rail.
    const z=front-.027,mid=(sill+head)*.5
    t.beam(enamel,[post,sill-.039,z+.039],[post,head+.041,z-rise-.041],.129,.113)
    t.box(frame,at(mid,back+.023,.004),[.09,rise+.076,.109])
    const joint=back+span*.333
    // The post's rubber return tucks 13 mm under the upper seal.
    t.box(bed,at(mid,joint,.002),[.056,rise+.038,.103])
    t.box(enamel,at(mid,joint,.023),[.066,rise+.022,.071])
    t.box(nickel,at(sill,back+span*.497,.013),[.079,.078,span+.042])
    t.box(bed,at(head-.005,(back+visor)*.5,-.004),[.073,.074,visor-back+.083])
    if(!r.near)continue
    t.box(trim,at(mid,joint,.055),[.02,rise-.091,.031])
    t.box(nickel,at(head+.008,(back+visor)*.5,.041),[.046,.039,visor-back+.109])
    t.box(frame,at(sill+.044,(back+front)*.5,.008),[.061,.027,span-.055])
    // Top hung sliding panel. The catch pin and the sliding rail are
    // separate pieces, with their screws set inside the steel return.
    for(const d of [-.027,.029]){
      const z=back+.046
      t.pipe(spring,at(mid+.16*rise+d,z,.039),at(mid+.16*rise+d,z,.061),.017,6)
    }
    t.box(bed,at(sill+.123,joint+.058,.021),[.047,.118,.146])
    t.box(nickel,at(sill+.134,joint+.068,.048),[.03,.051,.127])
    t.box(frame,at(sill+.133,joint+.104,.069),[.023,.066,.042])
    if(c.id===2){
      // Drop sight marks at the boom-side quarter light.
      for(let j=0;j<4;j++)
        t.box(trim,at(sill+.079+.067*j,back+.083,.018),[.022,.009,j===1?.093:.054])
    }
  }
}
