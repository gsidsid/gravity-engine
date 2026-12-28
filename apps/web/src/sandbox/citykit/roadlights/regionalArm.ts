import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { pad, weld } from '../fabric/armour'
import { hands, ochre, steel } from '../interline/section'
import { outrigger } from './regionalSurvey'

export const aperture=(narrow:boolean)=>narrow?10.009:12.384

// The centre reservation has a 1.43 m steel seat. The haulway instead
// has a narrow poured shoulder. Its longer pocket closes over the outer
// rail and the two exposed cleats face along the span.
function socket(d:Yard,z:number,y:number) {
  const {box,t,mid,fine,ice,dry}=d
  const w=z?1.109:1.314
  const h=z?.929:1.031
  if(mid)pad(d,0,z,2.639,w,h,2.857,.198,steel,.083)
  else box(steel,0,(2.857+h)/2,z,2.639,2.857-h,w)
  const top=y+5.322
  if(ice){
    // A sealed plumb duct serves both heated feet and the arm.
    if(mid)pad(d,0,z,1.586,.898,2.698,top,.181,d.hull,.104)
    else box(d.hull,0,(top+2.698)/2,z,1.586,top-2.698,.898)
    for(const s of hands)box(d.service,s*.729,(y+3.06)/2,z,.367,y-2.521,.571,mid?.079:0)
    if(mid){
      box(d.feature,0,3.554,z,2.093,.859,1.049,.108)
      for(const s of hands){
        box(rib,.887*s,(y+4.216)/2,z,.188,y-4.69,.293)
        if(fine)for(let j=0;j<4;j++)
          box(weld,.925*s,4.288+(y-5.129)*j/3,z,.274,.147,.669,.029)
      }
    }
  }else{
    const pitch=dry?.687:.552,stock=dry?.583:.416
    for(const s of hands){
      box(dry?d.hull:steel,s*pitch,(top+2.703)/2,z,stock,top-2.703,
        dry?.799:.641,mid?.074:0)
      if(mid)box(rib,s*(pitch+stock*.444),(y+3.29)/2,z,.127,y-2.68,.317)
    }
    if(dry){
      // Folded abrasion guards with open slots for sand to fall through.
      box(ink,0,(y+3.251)/2,z,.909,y-2.291,.377)
      const n=mid?5:3
      for(let i=0;i<n;i++){
        const b=3.837+(y-4.717)*i/(n-1)
        box(i===0?d.feature:d.service,0,b,z,2.166,.588,.941,mid?.084:0)
        if(fine)for(const s of hands)box(weld,s*.733,b+.021,z,.281,.276,1.027,.048)
      }
    }else{
      box(d.feature,0,3.502,z,1.816,.502,.909,mid?.085:0)
      if(mid){
        // Replaceable crossheads lock the twin posts into an open web.
        for(let y0=4.19,j=0;y0+1.106<y-.06;y0+=1.491,j++){
          const p=j%2?pitch:-pitch
          t.beam(d.lip,[p,y0,z],[-p,y0+pitch*2,z],.207,.331)
        }
      }
    }
  }
  box(d.service,0,y+5.302,z,2.112,.652,1.048,mid?.132:0)
  if(!mid)return
  // Service lids with socket-head screws on both roadside returns.
  for(const sign of hands){
    box(ink,sign*1.267,2.121,z,.188,.931,.786,.054)
    box(ochre,sign*1.361,2.113,z,.037,.162,.663)
    if(fine)for(const other of hands)for(const v of hands)
      t.pipe(zinc,[sign*1.34,2.12+other*.309,z+v*.283],
        [sign*1.409,2.12+other*.309,z+v*.283],.052,6)
  }
}

// The crown follows a roughly eleven metre cantilever on both sizes.
// Range has external stays, Frost returns a heated lintel, Copper uses
// an open box truss with sacrificial impact panels at its joints.
function arm(d:Yard,z:number,sign:-1|1,y:number) {
  const {box,t,mid,fine,ice,dry}=d
  const a=(u:number)=>z+sign*u
  if(ice){
    // Terminate the 45° knees inside the insulated cap. Even the
    // innermost flange corner clears the opposite knee by 163 mm.
    t.beam(d.lip,[0,y+5.121,a(.336)],[0,y+1.076,a(4.381)],.719,.971)
    box(d.hull,0,y+1.712,a(5.768),1.537,.839,10.732,mid?.104:0)
    if(mid){
      for(const s of hands){
        box(weld,s*.754,y+1.739,a(5.895),.132,.286,10.184)
        if(fine)t.pipe(steel,[s*.691,y+1.982,a(1.066)],[s*.691,y+1.982,a(10.924)],.106,9)
      }
    }
  }else if(dry){
    t.beam(rib,[0,y+4.179,a(7.08)],[0,y+1.021,a(10.238)],.538,.722)
    for(let j=0;j<2;j++){
      const p=a(.898+j*3.114),q=a(4.012+j*3.114)
      t.beam(d.hull,[0,y+1.078,p],[0,y+4.192,q],.246,.581)
      if(mid){
        box(d.lip,0,y+2.576,q,.517,3.443,.379)
        if(fine)for(const s of hands)box(d.service,s*.261,y+2.55,q,.094,1.212,.463,.044)
      }
    }
  }else{
    // The anchor and ferrule share the exact slope of each cable.
    const u=.199,v=10.276, top=y+5.236, drop=4.11
    for(const s of hands){
      const x=s*.53
      t.pipe(rib,[x,top,a(u)],[x,top-drop,a(u+v)],.089,mid?9:5)
      if(mid)for(const j of [.047,.859])
        t.pipe(steel,[x,top-j*drop,a(u+v*j)],[x,top-(j+.095)*drop,a(u+v*(j+.095))],.154,fine?12:7)
      if(fine){
        box(d.feature,x,y+1.232,a(10.414),.276,.568,.669,.074)
        t.pipe(zinc,[x*.981,y+1.266,a(10.441)],[x*1.352,y+1.266,a(10.441)],.108,6)
      }
    }
  }
  box(d.feature,0,y+1.147,a(10.92),1.421,.915,.46,mid?.096:0)
}

export function regionalArm(d:Yard,narrow:boolean) {
  const {mid,fine,box,t}=d
  const z=narrow?outrigger:0,y=aperture(narrow)
  socket(d,z,y)
  const b=narrow?1.927:0
  box(d.service,0,y+1.029,b,1.162,.772,narrow?12.041:22.053,mid?.089:0)
  // The upper chord passes through both uprights as one rolled length.
  // The single-sided haul fixture retains its short tail past the mast.
  if(d.dry)box(steel,0,y+4.185,narrow?z-3.584:0,.963,.466,narrow?7.284:14.452)
  arm(d,z,-1,y)
  if(!narrow)arm(d,z,1,y)
  if(!mid)return
  for(const side of hands)for(const u of narrow?[3.35]:[4.5,9.9]){
    const v=side*u
    box(weld,0,y+.79,v,1.354,.36,1.127,.047)
    for(const k of hands){
      box(rib,k*.623,y+1.06,v,.163,.716,.739)
      if(fine)for(const end of hands)t.pipe(zinc,
        [k*.675,y+1.091,v+end*.209],[k*.744,y+1.091,v+end*.209],.085,6)
    }
  }
}
