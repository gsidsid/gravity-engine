import { metal } from '../../port/metalwork'
import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { cast, intake, recess, screw, slab, weld } from '../fabric/armour'
import { hands, steel, rim } from '../interline/section'
import { basalt, bearing, brass, chalk, fluorine, icebox, rust, sand, seal } from '../interline/headworksStock'

const amber=metal.optic(0xf49532),red=metal.optic(0xe94628)
const glass=metal.glass(0x17232d),chrome=metal.turned(0x859096)
const gum=metal.elastic(0x242321),indigo=metal.enamel(0x1b2f41)

// The unmarked half of each overhead sign faces vehicles leaving the
// gantry. It carries the back of the removable road-sign cassettes.
// Locate each one against the steel receiver, clear of both arrowheads.
export function cassette(d:Yard,x:number,y:number){
  const {mid,fine,box,t}=d
  const u=-x
  // Ladder rails are carried on the beam above 6.4 m, even where the
  // Copper gantry uses a separate pair of overhead suspension hangers.
  box(cast,u,6.886,.318,12.831,.482,.94,.069)
  box(steel,u,9.746,.281,12.719,.311,1.056,.069)
  if(d.ice){
    // Intake to the heated curtains. Only the outer six vanes sit
    // above the roof where wind-borne snow can reach them.
    slab(d,[u,y,12.526,3.481,.481],.42,.772,indigo,.086)
    for(let i=-1;i<=1;i++){
      const q=u+i*3.887
      intake(d,q,y+.134,.77,3.519,1.839,7,d.spine)
      if(mid)box(i===0?amber:chrome,q,7.279,.746,2.834,.097,.163)
    }
  }else if(d.dry){
    // Slit screens filter grit before it reaches the lane detectors.
    // The heavy bottom hinge is locked every quarter span.
    box(rib,u,y+.066,.352,12.663,2.848,.723,.075)
    for(let j=-2;j<=2;j++){
      const q=u+2.391*j
      slab(d,[q,y-.063,2.274,2.438,.319],.642,.917,j===-1?sand:rust,.117)
      if(mid){
        box(ink,q,8.376,.927,1.712,.601,.13)
        for(const s of hands)box(d.lip,q,8.391+.16*s,.984,1.587,.082,.154)
        t.pipe(weld,[q-.897,7.213,.89],[q+.897,7.213,.89],.13,8)
      }
    }
  }else{
    // A light perforated back with compression latches, diagonal braces,
    // a covered power tray and a low-profile inspection walker.
    box(rib,u,y+.144,.23,12.445,2.386,.298)
    for(const j of [-1,0,1]){
      const q=u+4.107*j
      slab(d,[q,y+.261,3.959,2.157,.207],.346,.548,j===0?basalt:seal,.059)
      if(mid){
        const p=j===-1?1:-1
        t.beam(zinc,[q-1.799*p,7.783,.573],[q+1.799*p,9.481,.573],.14,.163)
        for(const k of hands)box(cast,q+k*1.683,8.612,.592,.161,1.794,.175,.034)
      }
    }
    if(mid)for(const k of hands)
      t.pipe(k>0?gum:d.lip,[u-5.938,7.263+k*.157,.476],[u+5.938,7.263+k*.157,.476],.137,7)
  }
  if(!mid)return
  const end=d.ice?1.181:d.dry?1.203:.993
  const shell=d.dry?brass:chrome
  box(weld,u,6.739,end-.221,12.321,.203,.683,.021)
  // Distinct red clearance marks on the *back*, a white arrow on the
  // facing board. The three lenses on each head are independent parts.
  for(const k of hands){
    box(weld,x,8.395+k*1.522,.716,11.848,.096,.133,.017)
    if(fine)for(let i=-2;i<=2;i++){
      const v=u+i*2.47
      box(shell,v+k*.467,6.858,end-.14,.11,.481,.698,.029)
    }
  }
  for(const a of hands){
    const q=u+a*3.14
    slab(d,[q,6.806,1.192,.444,.119],end-.092,end+.211,ink,.078)
    for(let i=-1;i<=1;i++)
      t.pipe(red,[q+i*.341,6.798,end+.175],[q+i*.341,6.798,end+.267],.073,8)
    const j=x+a*6.028
    box(zinc,j,8.219,.736,.101,1.743,.141)
    if(fine){
      for(const h of [7.126,9.583])screw(d,j,h,.708,.064)
    }
  }
  box(ink,x+2.688,y,.703,.092,2.446,.111)
  box(rim,x+2.689,y,.771,.045,2.292,.073)
}

// World +z here points out of the heated enclosure, toward the belt.
// The header lip is at z=1.6415 and its minimum clear height is 10.308.
export function weatherLock(d:Yard){
  const {t,box,mid,fine}=d
  slab(d,[0,11.731,31.261,2.32,[.659,.659,.211,.211]],1.498,2.114,basalt,.135)
  box(ink,0,10.599,2.099,27.381,.322,.684,.075)
  for(let j=-3;j<=3;j++){
    const x=j*4.19
    slab(d,[x,11.866,4.048,1.786,.276],2.012,2.293,icebox,.089)
    if(!mid)continue
    if(j===0){
      slab(d,[0,11.936,2.886,1.184,.224],2.202,2.472,d.feature,.093)
      bearing(d,0,11.934,2.471,.473,d.lip)
    }else intake(d,x,11.904,2.291,3.546,1.203,6,d.lip)
    box(fluorine,x,10.602,2.431,3.461,.141,.153,.025)
    if(fine)for(const side of hands)
      screw(d,x+side*1.894,11.829,2.282,.067)
  }
  for(const side of hands){
    const x=side*14.976
    // Replaceable copper heat trace, drain and inspection covers on
    // the two jambs. Below the rail it joins the return manifold.
    slab(d,[x,6.303,1.814,9.433,.476],1.002,1.537,d.lip,.147)
    box(ink,x,6.131,1.549,1.211,7.638,.186,.076)
    t.pipe(chrome,[x,1.783,1.663],[x,11.543,1.663],.277,mid?12:7)
    if(!mid)continue
    for(const j of [-1,1])
      t.pipe(j===1?brass:steel,[x+side*j*.353,2.281,1.647],
        [x+side*j*.353,10.719,1.647],.093,fine?10:6)
    for(let j=0;j<5;j++){
      const y=2.514+j*1.793
      box(j===2?d.feature:cast,x,y,1.754,1.316,.373,.457,.062)
      box(j%2===0?amber:icebox,x,y,1.993,.867,.144,.099)
      if(fine)for(const i of hands)screw(d,x+i*.531,y,1.97,.058)
    }
    // Soffit tubes follow the driving lanes inside the shed, with
    // sealed terminations where the cross trusses carry them.
    for(const lane of [4.5,9.9]){
      const u=side*lane
      for(let j=0;j<3;j++){
        const z=-4.915-j*8.881
        box(weld,u,10.282,z,.943,.547,7.917,.129)
        box(ink,u,9.973,z,.619,.317,7.592,.081)
        box(fluorine,u,9.844,z,.339,.217,7.314,.049)
        if(fine)for(let i=-2;i<=2;i++)
          box(steel,u,9.987,z+i*1.529,.758,.479,.131,.021)
      }
    }
  }
}

// The high rack on a desert bridge is the *counterweight* side.
// Two sliding bearing cases and the exposed spring stack distinguish
// its silhouette from the suspended alpine beam at the same socket.
export function takeUp(d:Yard){
  const {t,box,mid,fine}=d
  for(const s of hands){
    const x=s*14.823
    slab(d,[x,10.872,1.746,4.763,.442],1.814,2.287,steel,.196)
    slab(d,[x,10.993,1.144,3.871,.296],2.113,2.443,ink,.081)
    bearing(d,x,11.476,2.476,.59,sand)
    box(brass,x,8.893,1.964,1.381,.864,.723,.145)
    if(!mid)continue
    for(const j of hands){
      const u=x+j*.614
      t.pipe(zinc,[u,9.259,2.266],[u,12.229,2.266],.098,fine?10:7)
      for(let i=0;i<6;i++){
        const h=9.393+i*.251
        t.pipe(i===2?brass:rust,[u,h,2.318],[u,h+.178,2.318],.143,8)
      }
    }
    for(let j=0;j<4;j++){
      const u=s*(3.397+2.912*j)
      slab(d,[u,11.422,2.562,1.284,.267],1.048,1.428,j===1?weld:rust,.083)
      box(ink,u,11.433,1.438,1.971,.584,.11)
      for(let i=-1;i<=1;i++)box(i===0?amber:d.lip,u+.633*i,11.436,1.508,.501,.193,.11)
    }
  }
}

export function hangers(d:Yard){
  const {box,mid,fine,t}=d
  for(const s of hands){
    const x=s*14.803
    const z=s===1?1.936:.682
    slab(d,[x,6.424,1.116,9.078,.309],z-.193,z+.243,s<0?cast:seal,.102)
    if(!mid)continue
    for(let i=0;i<3;i++){
      const y=2.784+i*2.773
      box(zinc,x,y,z+.173,.967,.268,.368,.054)
      box(i===2?chalk:amber,x,y,z+.371,.628,.117,.131)
      if(fine)for(const j of hands) screw(d,x+j*.46,y,z+.332,.05)
    }
    // Outward-facing video head, arranged outside the route shield.
    slab(d,[x,9.972,1.189,.868,.146],z+.18,z+.777,seal,.11)
    slab(d,[x,9.923,.997,.617,.11],z+.669,z+.908,ink,.049)
    t.pipe(glass,[x,9.927,z+.861],[x,9.927,z+1.036],.206,fine?14:8)
    t.pipe(recess,[x,9.927,z+.982],[x,9.927,z+1.093],.126,8)
  }
}
