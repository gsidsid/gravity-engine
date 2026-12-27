import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { beacon, pad, slab, weld } from '../fabric/armour'
import { returnWall } from '../harbours/reveal'
import { hands, boot, steel, rim, ochre } from './section'
import { bronze, frost, jade, shade } from '../transfers/finishes'

// The cast shear wall behind each feeder carries the crosshead. The
// rear conductor and front return follow separate ceramic bushings.
function feeders(d:Yard,ground:number,s:number) {
  const {box,t,mid,fine,dry,ice}=d
  const z=s*30.634
  const top=ice?32.727:dry?27.318:29.778
  const low=ground+5.32,h=top-low-14.313
  const m=low+h*.5,x=ice?54.324:dry?55.173:53.406
  pad(d,43.277,z,15.459,17.437,ground,top,2.576,d.spine,.464)
  pad(d,56.825,z,11.354,16.491,ground,ground+7.944,1.971,d.hull,.638)
  pad(d,50.197,z,22.734,19.442,top-16.42,top-8.113,2.712,d.service,.417)
  box(ink,50.767,m+.421,z,3.58,h+1.811,13.112,1.247)
  const rail=returnWall(d,x,z)
  const step=ice?45:dry?35:53
  const n=Math.ceil(h/step)
  if (ice) {
    // Sealed rectangular bus duct, with front access behind removable
    // pressure hatches. Two independent heated returns flank its throat.
    box(d.hull,x+.45,m,z,7.769,h,11.966,.814)
    box(shade,x+4.145,m-.29,z,1.587,h-.694,6.359,.297)
    for(const q of hands)
      t.pipe(d.lip,[x+4.156,low-.378,z+q*4.54],[x+4.156,top-13.776,z+q*4.54],1.013,mid?12:7)
  } else {
    for(const q of hands){
      const a=z+q*(dry?3.776:3.036)
      const r=dry?2.273:1.716
      t.pipe(q>0?d.lip:dry?bronze:d.service,[x,low,a],[x,top-13.883,a],r,fine?16:mid?10:7)
      if(mid)t.pipe(q>0?steel:rim,[x+r*.91,low+.432,a+q*.549],
        [x+r*.91,top-13.937,a+q*.549],.394,fine?10:6)
    }
  }
  for(let i=0;i<n;i++){
    const y=low+(i+.5)*h/n
    if(ice) {
      const v=h/n-2.339
      slab(rail,[0,y,5.367,v,1.148],4.63,5.667,i%4?d.lip:d.service,.276)
      if(!mid)continue
      rail.box(d.hull,0,y,5.78,4.117,v-.922,.612,.117)
      for(const q of hands)rail.box(i%4===0?jade:steel,0,y+q*(v*.5-1.267),6.108,3.414,.509,.23)
    } else {
      const a=dry?4.188:3.47
      box(i%4===0?d.feature:d.service,x-.371,y,z,8.222,2.796,14.397,.543)
      if(!mid)continue
      for(const q of hands){
        const u=z+q*(dry?3.776:3.036)
        t.pipe(q===1?weld:boot,[x,y-2.146,u],[x,y+2.146,u],dry?2.737:2.169,fine?14:8)
        if(fine)for(const k of hands)
          t.pipe(zinc,[x+3.439,y,u+k*.898],[x+a+.573,y,u+k*.898],.473,6)
      }
      if(!dry)box(rib,x+3.754,y-.148,z,.768,1.139,10.711)
    }
  }
  if(mid){
    const switchgear=returnWall(d,61.564,z)
    slab(switchgear,[0,top-12.413,11.308,5.546,.718],-.428,.542,rib,.193)
    for(let j=-2;j<=2;j++){
      switchgear.box(j===-1?ochre:steel,j*2.038,top-12.423,.637,1.413,4.239,.651)
      if(fine)switchgear.box(j===-1?d.light:ink,j*2.038,top-11.213,.962,.816,.631,.234)
    }
  }
  pad(d,43.621,z,17.982,18.917,top-.609,top+1.873,2.613,d.service,.271)
  // Narrow the exposed supports to a weather head. A capped insulator
  // and shielded obstruction light share the socket at the highest edge.
  const mast=top+(dry?7.172:4.951)
  pad(d,43.173,z,9.61,10.644,top+1.718,mast,1.037,dry?d.lip:frost,.207)
  beacon(d,43.173,mast-.061,z,.876,s<0?1.21:1.61)
}

export function power(d:Yard,ground:number) {
  for(const s of hands)feeders(d,ground,s)
}
