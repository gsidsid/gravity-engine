import { type Mast, dark, edge, mill, salt, steel } from './mastShop'

// The two hold-downs share a single recessed median shoe. Everything
// below the crosshead fits within the 440 mm coping before skew.
export function tower(a:Mast){
  const {t,p,h,near,lod,underpass,ice,dry,pillar,cover,pin,band}=a
  pillar(p.frame,0,1.039,1.526,2.371,.429,.077)
  if(!lod){
    if(ice)pillar(p.rib,0,1.407,h-1.144,1.381,.298,.042)
    else for(const s of [-1,1])pillar(p.frame,s*.688,1.401,h-1.154,.477,.303,.047)
    pillar(p.rib,0,1.432,3.011,1.94,.358,.071)
    return
  }
  t.box(steel,[0,1.488,0],[2.407,.113,.433],.02)
  if(ice){
    // A closed twin-wall service spine. The dark central relief
    // houses the non-freezing return from both heating manifolds.
    pillar(p.frame,0,1.462,h-1.184,1.512,.249,.059)
    for(const s of [-1,1]){
      pillar(salt,.552*s,1.45,h-1.58,.591,.342,.063)
      t.box(dark,[0,(1.49+h-1.273)*.5,s*.124],[.436,h-2.763,.061])
      t.box(p.flank,[.079,(2.846+h-1.301)*.5,s*.166],[.101,h-4.147,.055])
    }
  }else{
    const span=dry?.829:.686
    for(const s of [-1,1]){
      pillar(dry?p.flank:p.frame,s*span,1.448,h-1.043,dry?.357:.434,.304,.046)
      if(near)for(const q of [-1,1]){
        const y=(2.632+h-1.187)*.5
        t.box(dry?mill:steel,[s*span,y,q*.151],[.139,h-3.819,.044])
      }
    }
    if(dry){
      // Open web so abrasive dust blows through. The horizontal
      // service ties support alternate diagonals at the same height.
      const n=underpass?2:8
      const start=(h-1.692*n+1.252)*.5
      for(let i=0;i<n;i++){
        const x=i%2===0?-.846:.846,y=start+i*1.692
        t.beam(p.rib,[x,y,0],[-x,y+1.692,0],.168,i%2===0?.149:.127,near?.022:0)
      }
    }else{
      pillar(steel,.321,2.456,h-1.286,.109,.183,.026)
      pillar(dark,-.159,2.44,h-1.286,.081,.127,.02)
    }
  }
  const n=underpass?2:ice?5:dry?4:6
  for(let j=0;j<n;j++){
    const u=(j+.42)/n
    const y=3.132+(h-5.875)*u
    t.box(j===0?p.trim:p.frame,[0,y,0],[dry?2.083:1.854,.209,.397],near?.043:0)
    if(near)for(const s of [-1,1]){
      for(const x of [-.722,.722])pin(x,y,.1985,.044,s)
      if((j&1)===0)cover(band,s,0,y,.21,.424,.117,.037,.032)
    }
  }
  // Driver cabinet below the service ties. Both approaches see
  // a clipped hazard panel and the diverging feed protectors.
  pillar(mill,0,1.508,2.911,1.906,.362,.059)
  for(const s of [-1,1]){
    cover(p.rib,s,0,2.218,.198,1.756,1.249,.044,.129)
    cover(dark,s,.235*s,2.186,.209,.914,.787,.034,.074)
    t.box(band,[.519*s,2.654,.196*s],[.487,.087,.038])
    if(!near)continue
    for(const i of [-1,0,1])
      t.beam(band,[s*(i*.216+.129),2.036,s*.208],
        [s*(i*.216+.34),2.247,s*.208],.084,.017,.006)
    for(const x of [-.722,.722])for(const y of [1.772,2.739])pin(x,y,.198,.036,s)
    for(let i=0;i<5;i++)t.box(steel,[-.478*s,1.98+i*.12,s*.198],[.341,.055,.03])
    for(const x of [-1.056,1.056])t.pipe(edge,[x,1.518,.127*s],[x,1.599,.127*s],.057,6)
  }
}
