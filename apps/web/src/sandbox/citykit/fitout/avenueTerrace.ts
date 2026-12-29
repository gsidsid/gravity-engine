import { metal, formedTube } from '../../port/metalwork'
import type { Drawing } from '../../urban/estates/drawing'
import { X, Y, Z } from '../../vessel/geometry'
import { type Bench, bench, brass, felt, gun, hands, iron, nickel, oxide, seal, steel } from './supportsKit.ts'

const clay=metal.enamel(0x9d452d),shadow=metal.grit(0x3e312a)
const coil=metal.cord(0x393d38),tin=metal.satin(0x9b8c70),leak=metal.grit(0x625242)
const endplate=metal.turned(0xaa805b),alloy=metal.satin(0x81786a)

// The lower court's wash station occupies the outside edge of one
// service bay. The inboard edge stays flush behind the railing to
// leave the continuous walk to the homes and the collector stair.
export function avenueTerrace(site:Drawing,end:number,z:number,pitch:number){
  const a=bench(site.g.g,site.theme,'Havel wash lock',0,z,true)
  const x=-end+pitch*.736
  reel(a,x)
  for(const k of [0,1]){
    const u=-end+k*pitch
    const h=k?7.891:8.192
    a.box(iron,u,(h+6.181)*.5,-.101,.293,h-6.181,.291)
    a.box(oxide,u-.016,6.663,.094,.384,.536,.183)
    a.box(tin,u,6.668,.192,.208,.193,.085)
    for(const hand of hands)a.stud(steel,u+hand*.108,6.466,.179,.042)
    a.box(tin,u,h-.197,.012,.26,.27,.551)
    a.box(gun,u,h-.071,.093,.373,.16,1.121)
    a.t.beam(oxide,a.at(u,h-.551,-.079),a.at(u,h-.083,.508),.139,.132)
  }
  // A pitched sheet over the drum, folded edges with a short rake
  // returned behind the bearing. The uphill cleat drains to the post.
  const m=-end+pitch*.5
  a.t.beam(tin,a.at(-end-.183,8.22,.111),a.at(-end+pitch+.224,7.889,.111),.134,1.276)
  a.t.beam(shadow,a.at(-end-.196,8.146,.664),a.at(-end+pitch+.216,7.819,.664),.176,.147)
  a.t.beam(clay,a.at(-end-.148,8.166,.751),a.at(-end+pitch+.183,7.843,.751),.083,.091)
  const u=m-.612
  a.box(gun,u,7.861,.322,1.173,.273,.281)
  a.box(iron,u+.019,7.716,.336,1.189,.109,.351)
  a.box(metal.optic(0xffd799),u+.011,7.658,.379,.936,.071,.198)
  // The screen protects the shutoff cock, with space below for the
  // hose connection. The dark backing belongs to the existing post.
  a.box(shadow,u,6.949,-.076,1.536,1.65,.298)
  a.box(felt,u-.088,7.145,.121,1.082,.872,.219)
  for(const k of hands){
    a.box(tin,u-.089+k*.533,7.143,.233,.078,.916,.105)
    a.box(iron,u-.067,7.135+k*.378,.257,1.101,.11,.097)
  }
  a.box(clay,u-.104,6.683,.101,1.212,.162,.371)
  a.t.pipe(brass,a.at(u-.374,6.414,.027),a.at(u-.374,6.414,.323),.14,8)
  a.t.pipe(steel,a.at(u-.374,6.414,.308),a.at(u-.374,6.414,.427),.089,6)
  a.box(oxide,u-.26,6.414,.405,.47,.088,.09)
  // Pipe feed runs behind the spool, bolted up to the copper manifold.
  formedTube(a.t,tin,[a.at(u+.038,6.478,.024),a.at(u+.038,6.478,.423),
    a.at(u+.638,6.478,.423),a.at(u+.871,6.776,.423),a.at(x,6.776,.329)],.067,.138,7)
  // The nearest two rain drains are different sizes. The short one
  // empties the cable race, the longer pair also take the terrace run.
  drain(a,-end+pitch*2,2*pitch)
  intake(a,-end+pitch*4)
}

function reel(a:Bench,x:number){
  const {t,at,box}=a,y=7.031
  box(gun,x,6.822,-.174,.341,1.482,.398)
  box(oxide,x,7.306,.025,1.207,.342,.302)
  t.pipe(steel,at(x,y,-.108),at(x,y,.623),.191,10)
  t.pipe(iron,at(x,y,.131),at(x,y,.214),.679,16)
  t.pipe(coil,at(x,y,.184),at(x,y,.499),.548,16)
  // Solid flared lip, five open spokes and a recessed drive hub.
  t.turn(clay,at(x,y,0),[
    [.451,.527],[.455,.663],[.504,.687],[.557,.662],[.561,.576],
    [.591,.529],[.554,.489],[.463,.48],[.451,.527],
  ],16,[Z,X,Y])
  for(let i=0;i<5;i++){
    const angle=i*Math.PI*.4-.313,c=Math.cos(angle),s=Math.sin(angle)
    t.beam(endplate,at(x+c*.098,y+s*.098,.562),at(x+c*.56,y+s*.56,.54),.11,.093)
  }
  t.pipe(shadow,at(x,y,.493),at(x,y,.644),.227,10)
  t.pipe(tin,at(x,y,.618),at(x,y,.695),.157,8)
  a.stud(nickel,x,y,.689,.072)
  // Free end is clipped in a double saddle on the side of the rail.
  const q=x+.559
  formedTube(t,coil,[at(x+.422,y+.153,.357),at(q,6.777,.357),at(q,5.661,.357),
    at(q+.313,5.465,.357),at(q+.809,5.465,.357),at(q+1.004,5.739,.357),
    at(q+1.004,6.399,.357)],.045,.196,7)
  box(iron,q+.484,6.226,.218,1.374,.174,.273)
  for(const u of [q,q+1.004]){
    t.pipe(brass,at(u,6.084,.357),at(u,6.324,.357),.099,8)
    box(tin,u,6.233,.394,.242,.136,.159)
  }
  t.pipe(steel,at(q+1.004,6.31,.357),at(q+1.004,6.689,.357),.078,8)
  t.pipe(seal,at(q+1.004,6.629,.357),at(q+1.004,6.748,.357),.112,8)
  box(clay,q+1.082,6.46,.362,.123,.226,.121)
}

function drain(a:Bench,x:number,w:number){
  const {t,at,box}=a
  // A dirty lower seam and a clean rolled edge follow a real fall.
  // The west fold stops beyond the swept end of the hose nozzle.
  const l=x-w*.352,r=x+w*.482
  t.beam(iron,at(l,6.593,.261),at(x,6.447,.261),.247,.311)
  t.beam(tin,at(l+.072,6.678,.389),at(x-.126,6.529,.389),.068,.119)
  t.beam(steel,at(x,6.453,.252),at(r,6.609,.252),.256,.288)
  t.beam(leak,at(x+.127,6.509,.373),at(r-.16,6.66,.373),.097,.137)
  for(const k of hands){
    const u=x+k*w*.258
    box(gun,u,6.374,.211,.239,.689,.519)
    box(oxide,u,6.362,.477,.153,.487,.071)
    a.stud(steel,u,6.39,.503,.041)
    const v=k<0?l+.106:r-.137
    box(iron,v,6.443,.159,.126,.508,.509)
    t.beam(steel,at(v,6.007,.094),at(v,6.485,.407),.102,.133)
  }
  a.shoe(shadow,x,.288,1.573,.515,5.782,6.234,.093)
  box(felt,x,5.979,.55,1.171,.289,.052)
  box(oxide,x-.017,5.791,.517,1.367,.122,.236)
  box(tin,x+.012,6.282,.268,1.801,.197,.741)
  box(iron,x+.036,6.444,.289,1.541,.222,.413)
  for(const k of hands){
    const u=x+k*.676
    box(steel,u,6.012,.533,.081,.511,.142)
    a.stud(nickel,u,6.113,.59,.037)
  }
  // Outlet into the gallery below. Two sleeves, one release collar.
  formedTube(t,alloy,[at(x,5.905,.335),at(x,5.412,.335),at(x,5.412,-.257)],.116,.191,9)
  t.pipe(gun,at(x,5.646,.335),at(x,5.813,.335),.178,9)
  t.pipe(brass,at(x,5.412,.187),at(x,5.412,.047),.149,9)
  box(shadow,x,5.441,.015,.537,.434,.141)
}
function intake(a:Bench,x:number){
  const {box,t,at}=a
  // A deep seasonal filter on the return side of the parapet. Only the
  // latch and the lower rub bar cross the reveal of the inlet.
  const u=x+.574
  box(gun,u,6.643,-.158,2.731,1.362,.644)
  box(felt,u+.426,6.753,.216,1.521,.691,.201)
  for(const k of hands){
    box(steel,u+.423,6.747+k*.326,.332,1.619,.109,.142)
    box(tin,u+.424+k*.757,6.746,.31,.099,.722,.133)
  }
  a.panel(oxide,u-.837,6.675,.235,.968,.98,.297,.075)
  a.panel(clay,u-.835,6.693,.401,.761,.778,.072,.052)
  box(iron,u-.636,6.722,.446,.106,.379,.085)
  t.pipe(tin,at(u-.716,6.763,.506),at(u-.543,6.763,.506),.054,7)
  box(alloy,u,7.348,.061,2.901,.169,.942)
  box(shadow,u+.009,7.247,.419,2.97,.122,.235)
  box(iron,u+.445,6.163,.221,1.746,.173,.559)
  for(const k of hands){
    const q=u+.453+k*.763
    box(steel,q,5.894,.071,.162,.596,.46)
    t.beam(gun,at(q,5.801,.121),at(q,6.152,.441),.132,.123)
  }
}
