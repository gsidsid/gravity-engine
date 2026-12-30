import type { Site } from '../../urban/fronts/site'
import { label, legend } from '../../port/legends'
import { metal } from '../../port/metalwork'
import type { Coating, Shell, V } from '../../vessel/geometry'
import {
  type Bench, bench, brass, gun, hands, iron, nickel, oxide, porcelain,
  seal, shell, steel,
} from './supportsKit.ts'

const stave=metal.grit(0x856143),lead=metal.satin(0x475d54)
const rim=metal.enamel(0xb7c5c0),copper=metal.turned(0xb6704b)
const warm=metal.optic(0xffdb9d),cream=metal.enamel(0xd9cfad)
type Header=Bench&{b:Site;y:number;show:boolean;freight:boolean;rear:boolean}

// The graphic uses the public direction atlas at both entrances. Its
// stamped perimeter now folds all the way back into the backing plate.
// Keep the datum, cell, field of view and clear space above the walk.
export function headrail(b:Site,s:number){
  const theme=b.ice?'ice':b.dry?'badlands':'alpine'
  const rear=s<0,show=!rear&&b.plan.street[0][1]==='ticket',freight=!rear&&b.id>=9
  const y=b.ceiling+.183
  const job=bench(b.t,theme,b.plan.street[0][0]+(rear?' return gate':' street gate'),0,0,b.fine)
  const a={...job,b,y,rear,show,freight}
  if(b.dry)gantry(a)
  else if(b.ice)casework(a)
  else timber(a)
  const {t,box}=job
  // The old slab also received the two purlins above the walk.
  // Preserve their 30 mm lap in a separate shoe behind each wing.
  if(!rear)for(const k of hands){
    const x=k*2.738
    box(b.p.frame,x,y-.037,-.0235,.297,.553,.379)
    if(b.fine){
      box(b.ice?rim:b.dry?oxide:lead,x,y-.267,-.091,.451,.143,.232)
      t.pipe(b.dry?brass:steel,[x,y-.318,-.077],[x,y-.36,-.077],.074,6)
    }
  }
  box(b.p.dark,0,y,.193,2.568,.642,.192)
  const corner=(i:number,j:number,z:number):V=>[1.2185*i,y+.28*j,z]
  for(const k of hands){
    t.face([corner(k,-1,.278),corner(k,1,.278),corner(k,1,.307),corner(k,-1,.307)],steel,[k,0,0])
    t.face([corner(-1,k,.278),corner(1,k,.278),corner(1,k,.307),corner(-1,k,.307)],gun,[0,k,0])
  }
  legend(t,rear?label.wayOut:freight?label.cargo:label.transit,[0,y,.307],2.437,.56,.222)
}

// A forward-facing route marker has a ceramic cup behind the glass.
// Keep street lighting confined to the exposed aperture. This local
// shell only wraps the two lens castings, including at middle distance.
function signals(a:Header,m:Coating){
  const t:Shell=Object.create(a.t)
  t.vertex=(p,n,c,u,v,k)=>a.t.vertex(p,n,n[2]>.99?c:cream,u,v,k)
  return (x:number,y:number,w:number,h:number)=>
    t.box(m,[x,y,.321],[w,h,.054])
}

// Laminated beams change section at the slings. The venue gets long
// illuminated cornices, the freight door short, armoured marker shoes.
function timber(a:Header){
  const {box,t,at,y,fine,b,show,rear,freight}=a
  const l=rear?3.262:freight?3.487:show?4.184:3.847
  const light=signals(a,show?warm:b.light)
  t.loft(freight?lead:stave,[
    [-l,.083,.147,0,.265],[-l+.396,.112,.172,0,.229],
    [-1.433,.179,.172,0,.061],[1.433,.179,.172,0,.061],
    [l-.396,.112,.172,0,.229],[l,.083,.147,0,.265],
  ],at(0,y,.097))
  box(lead,0,y+.012,.104,2.78,.726,.336)
  box(show?brass:b.ink,0,y+.399,.172,show?3.734:2.949,.105,.297)
  const run=show?1.635:freight?.569:rear?.806:1.191
  for(const k of hands){
    const x=k*(1.648+run*.5),u=k*(l-.436)
    box(gun,x,y-.068,.179,run+.284,.235,.254)
    box(b.ink,u,y+.08,.116,.271,.555,.297)
    light(x,y-.079,run,freight?.107:show?.056:.077)
    if(!fine)continue
    box(brass,u,y+.199,.253,.121,.337,.085)
    box(iron,u,y-.182,.175,.348,.101,.24)
    t.pipe(nickel,at(u,y+.198,.278),at(u,y+.198,.329),.046,7)
    const q=k*(1.701+run)
    t.beam(lead,at(q,y-.149,.129),at(u,y+.242,.108),.112,.143)
    box(porcelain,q,y-.083,.289,.058,.146,.058)
    const edge=1.322*k
    box(show?brass:stave,edge,y-.019,.269,.094,.654,.065)
    box(nickel,edge,y-.282,.257,.133,.067,.092)
    if(show)box(brass,x,y-.201,.198,run+.203,.057,.167)
  }
  if(fine){
    box(b.ink,0,y-.331,.20,2.728,.05,.168)
    box(steel,0,y+.351,.239,2.62,.039,.131)
  }
}

// A short insulated cassette with a folded ice hood. A split gasket
// separates the removable heated display from the two end blowers.
// Extract the filters through the outside faces without moving the name.
function casework(a:Header){
  const {t,at,box,b,y,show,freight,rear,fine}=a
  const x=rear?1.843:show?2.218:freight?2.37:1.939
  const end=x+(show?1.76:rear?.923:1.428)
  const light=signals(a,b.light),c=fine?1:0
  t.loft(shell,[
    [-end,.117,.134,.032*c,.068],[-end+.281,.204,.141,.057*c,.061],
    [-x,.201,.142,.04*c,.065],[x,.201,.142,.04*c,.065],
    [end-.281,.204,.141,.057*c,.061],[end,.117,.134,.032*c,.068],
  ],at(0,y,.121))
  t.loft(show?rim:b.ink,[
    [-x+.179,.232,.133,.053,.083],[-1.412,.374,.194,.062,.019],
    [1.414,.374,.194,.062,.019],[x-.177,.223,.126,.049,.071],
  ],at(0,y,.083))
  box(seal,0,y+.008,.213,2.661,.681,.145)
  box(steel,0,y+.416,.198,2*x-.346,.077,.294)
  for(const k of hands){
    const u=x*k,q=(end-.431)*k
    box(porcelain,u,y+.044,.179,.412,.687,.245)
    box(gun,u,y+.038,.252,.259,.524,.12)
    light(u,y+.038,freight?.157:.112,.447)
    if(!fine)continue
    box(b.p.flank,q,y+.041,.237,.457,.372,.115)
    for(let i=-1;i<=1;i++)
      box(steel,q,y+.054+i*.096,.299,.339,.047,.056)
    box(iron,u,y-.266,.231,.497,.094,.183)
    box(nickel,u,y+.379,.199,.46,.068,.208)
    const edge=k*1.403
    box(rim,edge,y-.149,.27,.116,.305,.068)
    t.pipe(steel,at(edge,y-.212,.288),at(edge,y-.212,.317),.039,7)
    if(show){
      box(b.ink,k*2.996,y+.246,.184,1.186,.165,.182)
      box(rim,k*2.912,y+.317,.223,.896,.074,.142)
    }
  }
  if(fine){
    box(rim,0,y+.413,.331,2*x-.431,.047,.033)
    box(nickel,0,y-.341,.221,2.365,.038,.143)
  }
}

// The exposed iron yard signs carry separated beacons on cantilevered
// end frames. Their backing beam and diagonals leave masonry visible
// behind each open bay. The signal lead is clamped under the top flange.
function gantry(a:Header){
  const {t,at,box,b,y,show,rear,freight,fine}=a
  const x=rear?2.611:freight?3.604:show?3.214:2.946
  const light=signals(a,b.light)
  box(iron,0,y+.254,.119,2*x+.86,.128,.279)
  box(oxide,0,y-.212,.167,2*x+.731,.091,.161)
  box(b.ink,0,y+.024,.138,2.789,.751,.249)
  for(const k of hands){
    const u=k*x,e=k*1.412,v=(e+u)*.5
    t.beam(steel,at(e,y-.201,.232),at(v,y+.237,.232),.083,.082)
    t.beam(iron,at(v,y+.246,.219),at(u,y-.197,.219),.116,.105)
    box(oxide,u,y+.03,.118,.623,.673,.329)
    box(gun,u,y+.017,.251,.553,.417,.108)
    light(u,y+.019,.401,freight?.229:.147)
    if(!fine)continue
    box(steel,e,y+.053,.147,.183,.675,.247)
    box(gun,e,y+.269,.227,.227,.163,.116)
    t.pipe(brass,at(e,y+.26,.271),at(e,y+.26,.328),.055,6)
    box(iron,v,y+.236,.248,.191,.192,.099)
    box(copper,u,y+.268,.225,.712,.096,.192)
    box(nickel,u,y-.195,.268,.436,.064,.107)
    const cord=y+.121
    t.pipe(seal,at(e,cord,.267),at(v,cord-.092,.267),.024,7)
    t.pipe(seal,at(v,cord-.092,.267),at(u,cord+.009,.267),.024,7)
    box(steel,v,cord-.076,.255,.092,.169,.093)
    t.beam(iron,at(v,cord-.062,.226),at(v,y+.206,.226),.056,.065)
  }
  if(fine){
    box(steel,0,y+.366,.183,2.663,.092,.223)
    box(copper,0,y-.329,.253,2.669,.054,.1)
  }
}
