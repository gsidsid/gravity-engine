import { formedTube, metal } from '../../port/metalwork'
import { X,Y,Z,roll,tilt,type V,type Axes } from '../../vessel/geometry'
import { type Yard,iron,seal,steel,nickel,sides } from './yard'

// Tank centre and its service hardware share the same setback.
export const cycloneSetback=1.629

const mill=metal.satin(0x756755)
const foundry=metal.carbon(0x493d34)
const burn=metal.grit(0x6a5644)
const clay=metal.enamel(0x965034)
const zinc=metal.satin(0x968874)
const leather=metal.elastic(0x352d28)

// A steel stool takes the separator load. Leave daylight between the
// removable fines bin and its legs. The slide drives reach opposite ends
// of alternate frames so a pair can share one hydraulic service gallery.
export function collector(b:Yard,x:number,step:number,i:number){
  const {v,t,box,fine,mid}=b
  const s=i%2===0?-1:1,p=step*.5-.473,a=v-1.322
  box(iron,x,2.376,v-1.477,step-.594,.315,2.211)
  for(const hand of sides){
    const u=x+hand*p
    box(foundry,u,1.335,v-1.454,.261,2.247,2.119)
    if(!mid)continue
    box(iron,u,.451,v-.871,.367,.253,1.139)
    box(b.frame,u,1.557,v-.433,.354,1.683,.221)
    if(!fine)continue
    box(steel,u,1.453,v-.303,.073,1.439,.098)
    box(mill,u,.652,v-.308,.338,.362,.237)
    for(const y of [.577,.748])t.pipe(iron,[u,y,v-.231],[u,y,v-.143],.044,6)
  }
  const w=Math.min(2.76,step-1.749)
  box(i%3===2?b.frame:burn,x,.887,a,w,.903,1.803)
  t.loft(i%2===0?clay:mill,[[1.541,.417,.52,mid?.061:0],[2.179,.874,w*.462,mid?.114:0],
    [2.288,.889,w*.463,mid?.118:0]],[x,0,a],[Y,Z,X])
  box(iron,x,1.448,a+.044,1.362,.257,1.067)
  if(!mid)return
  box(iron,x,.441,v-1.328,w+.091,.195,1.915)
  box(leather,x,1.342,a,1.141,.198,1.142)
  box(b.frame,x,1.287,v-1.312,w+.105,.168,1.944)
  box(mill,x,1.583,v-1.247,1.436,.112,1.291)
  const tx=x+s*(p-.23)
  t.pipe(steel,[x,1.461,v-.755],[tx,1.461,v-.755],.059,fine?9:6)
  t.pipe(mill,[x+s*.779,1.461,v-.755],[tx+s*.215,1.461,v-.755],.13,fine?10:6)
  box(iron,tx,1.477,v-.804,.289,.408,.638)
  separator(b,x,i)
  // Replaceable bottom skid with two recessed forklift sockets.
  const pitch=w*.226
  // The lift channels are open right through the skirt. Keep the
  // dark rear plates a full 220 mm back from the steel scuff pads.
  box(foundry,x,.926,v-.451,w-.144,.287,.383)
  box(foundry,x,.497,v-.454,w-.137,.118,.384)
  box(burn,x,.671,v-.46,2*pitch-.35,.349,.367)
  for(const sign of sides){
    const u=x+sign*pitch
    const margin=w*.5-pitch-.237
    box(foundry,u+sign*(margin*.5+.184),.673,v-.461,margin,.337,.389)
    box(seal,u,.672,v-.434,.406,.319,.064)
    box(mill,u,.787,v-.328,.497,.071,.262)
    box(mill,u,.559,v-.326,.493,.069,.271)
    for(const hand of sides)box(mill,u+hand*.196,.662,v-.33,.072,.246,.254)
    if(fine){
      t.box(zinc,[u,.565,v-.21],[.373,.037,.091],0,roll(.183))
      box(iron,u,1.189,v-.329,.188,.337,.236)
      box(leather,u,1.172,v-.212,.131,.203,.031)
      t.pipe(steel,[u-.118,1.218,v-.225],[u+.118,1.218,v-.225],.034,8)
      box(mill,u,1.168,v-.188,.073,.166,.039)
      box(zinc,u,1.083,v-.226,.103,.037,.144)
      t.pipe(foundry,[u,1.091,v-.246],[u,1.091,v-.14],.023,6)
      box(foundry,u,.962,v-.267,.299,.032,.064)
    }
  }
  if(!fine)return
  // Eccentric bearing boss and over-centre handle on the slide, kept
  // behind the skid. Service hose and anti-rattle block at the far leg.
  t.pipe(foundry,[x,1.482,v-.782],[x,1.482,v-.447],.177,12)
  t.pipe(zinc,[x,1.482,v-.483],[x,1.482,v-.409],.086,8)
  t.pipe(iron,[x,1.482,v-.428],[x,1.482,v-.382],.044,6)
  t.beam(steel,[x,1.482,v-.444],[x-s*.426,1.614,v-.444],.071,.056)
  t.pipe(iron,[x-s*.426,1.614,v-.451],[x-s*.426,1.614,v-.304],.055,8)
  // The hose takes a slight bow away from the pin. A hard elbow
  // and two shoulders connect it to the existing pressure line.
  const jack=tx-s*.041
  formedTube(t,leather,[[jack,1.57,v-.643],[jack,1.692,v-.443],
    [jack-s*.141,1.937,v-.398],[jack-s*.136,2.201,v-.468],
    [jack-s*.107,2.337,v-.646]],.028,.093,6)
  t.pipe(steel,[jack,1.624,v-.627],[jack,1.698,v-.464],.049,7)
  box(mill,jack-s*.132,2.187,v-.499,.191,.084,.216)
  box(zinc,jack-s*.107,2.249,v-.635,.129,.188,.112)
  // Rod wiper and the split collar of the hydraulic cylinder.
  const collar=x+s*.821
  t.pipe(iron,[collar-s*.062,1.461,v-.755],[collar+s*.061,1.461,v-.755],.156,12)
  t.pipe(zinc,[collar-s*.102,1.461,v-.755],[collar-s*.059,1.461,v-.755],.111,12)
  box(b.frame,x,1.862,v-.655,.527,.141,.143)
  box(leather,x,1.876,v-.585,.378,.077,.047)
  t.box(mill,[x,1.951,v-.617],[.568,.042,.238],0,roll(.259))
  box(b.frame,x,2.239,v-.531,w+.072,.089,.318)
  for(const j of sides)
    t.pipe(iron,[x+j*w*.342,2.238,v-.432],[x+j*w*.342,2.238,v-.336],.034,6)
}

// The breather sheds dust above the controls. A full palm can pass
// behind the wheel at standing height, well clear of the ramp wall.
// The wet return and drop bowl are separately serviceable from the front.
export function diverter(b:Yard,x:number){
  const {v,t,box,fine}=b
  const u=x-.264,h=1.512
  box(iron,x,2.216,v-.284,1.774,3.074,.258,.039)
  box(mill,x,1.591,v-.213,1.566,1.664,.122)
  box(seal,x,2.967,v-.208,1.505,1.017,.143)
  box(foundry,x,2.385,v-.175,1.594,.146,.186)
  for(const s of sides){
    const a=x+s*.747
    box(b.frame,a,2.949,v-.164,.118,1.088,.178)
    box(iron,a,1.587,v-.156,.071,1.485,.079)
  }
  // A rolled edge faces down, away from the air stream. The return
  // stops just shy of each stile to allow for thermal movement.
  const blade=roll(.58)
  for(let i=0;i<5;i++){
    const y=2.574+i*.187
    t.box(i?mill:foundry,[x,y,v-.129],[1.445,.051,.221],0,blade)
    if(fine){
      const front=y+.105*blade[2][1]
      box(i===2||i===3?zinc:burn,x,front-.018,v-.129+.105*blade[2][2],
        1.372,.057,.031)
    }
  }
  box(iron,u,h,v-.166,.746,.842,.054)
  t.pipe(b.frame,[u,h,v-.231],[u,h,v-.119],.188,fine?12:8)
  t.pipe(foundry,[u,h,v-.171],[u,h,v-.094],.148,fine?12:8)
  t.pipe(steel,[u,h,v-.13],[u,h,v-.053],.059,fine?9:7)
  t.band(clay,[u,h,v],-.069,-.024,.289,.251,fine?.009:0,fine?20:10,[Z,X,Y])
  for(let j=0;j<3;j++){
    const a=-.218+2*Math.PI*j/3,c=Math.cos(a),d=Math.sin(a)
    t.box(clay,[u+.144*c,h+.144*d,v-.056],[.254,.034,.023+j*.002],0,tilt(a))
  }
  t.pipe(mill,[u,h,v-.087],[u,h,v-.031],.084,8)
  const k=x+.406
  box(iron,k,1.624,v-.143,.368,1.285,.123)
  t.pipe(leather,[k,2.048,v-.113],[k,2.048,v-.054],.156,fine?14:8)
  t.pipe(zinc,[k,2.048,v-.091],[k,2.048,v-.048],.128,fine?14:8)
  box(leather,k,1.48,v-.098,.141,.655,.084)
  t.pipe(mill,[k,1.166,v-.073],[k,1.813,v-.073],.046,fine?9:6)
  box(b.paint,k,1.453,v-.051,.068,.093,.066)
  for(const s of sides)box(steel,k,1.488+s*.306,v-.081,.238,.079,.104)
  if(!fine)return
  // The trim sits on a steel pressing with a graphite well. A single
  // clipped brass pointer is backed by a swept oxide fault sector.
  t.pipe(nickel,[u,h,v-.051],[u,h,v-.017],.041,6)
  t.pipe(foundry,[k,2.048,v-.059],[k,2.048,v-.038],.111,14)
  t.box(nickel,[k+.023,2.077,v-.035],[.124,.011,.012],0,tilt(.889))
  t.pipe(mill,[k,2.048,v-.043],[k,2.048,v-.021],.016,7)
  for(let i=0;i<5;i++){
    const a=.211+i*.684
    t.box(i<2?clay:zinc,[k+.089*Math.cos(a),2.048+.089*Math.sin(a),v-.037],
      [.023,.011,.009],0,tilt(a))
  }
  // Shaft housing keys into a cast isolation valve, with a flanged
  // connection above and below. The small pipe stays behind the rim.
  for(const s of sides){
    const a=u+s*.291
    for(const d of sides)t.pipe(steel,[a,h+d*.319,v-.16],[a,h+d*.319,v-.109],.028,6)
    box(iron,a,3.534,v-.179,.127,.227,.153)
    const p=x+s*.731
    t.pipe(zinc,[p,2.385,v-.147],[p,2.385,v-.056],.041,7)
    t.pipe(steel,[p,.885,v-.147],[p,.885,v-.081],.033,6)
  }
  t.pipe(iron,[u,.814,v-.215],[u,2.384,v-.215],.071,9)
  for(const y of [1.006,2.09]){
    t.pipe(b.frame,[u,y-.052,v-.171],[u,y+.056,v-.171],.11,10)
    t.pipe(mill,[u,y-.032,v-.171],[u,y+.031,v-.171],.118,10)
  }
  box(foundry,x,3.508,v-.168,1.568,.119,.143)
  box(steel,x,3.584,v-.161,1.59,.066,.21)
  box(mill,k,2.231,v-.12,.374,.041,.197)
  box(iron,k,1.016,v-.111,.239,.156,.151)
  t.pipe(zinc,[k,.84,v-.098],[k,.994,v-.098],.062,8)
  box(leather,k,.869,v-.051,.098,.038,.043)
}

// Service from the side of the cone. Face the hatches into the spaces
// between separators. The cover and dogs stand clear of the handrail.
function separator(b:Yard,x:number,i:number){
  const {t,v,fine}=b
  const z=v-cycloneSetback
  const hatch=i%2===1||b.family===99
  const hand=hatch?1:-1,s=.8660254037844386*hand,c=.5
  const out:V=[s,0,c],right:V=[c,0,-s],axes:Axes=[right,Y,out]
  const point=(u:number,y:number,d:number):V=>[x+s*d+c*u,y,z+c*d-s*u]
  if(hatch){
    const y=i===1?4.978:4.913
    t.pipe(foundry,point(0,y,.614),point(0,y,.756),.259,fine?14:8)
    t.pipe(mill,point(0,y,.707),point(0,y,.775),.203,fine?14:8)
    if(!fine)return
    t.band(iron,point(0,y,0),.736,.797,.216,.194,0,14,[out,right,Y])
    // The cast bridge and captive dogs clamp the plate against a dry
    // gasket. Their studs land behind the existing maintenance path.
    t.box(zinc,point(.004,y,.813),[.516,.053,.083],0,axes)
    for(const k of sides){
      t.box(b.frame,point(k*.22,y,.726),[.078,.142,.207],0,axes)
      t.pipe(steel,point(k*.219,y,.809),point(k*.219,y,.868),.036,6)
    }
    t.pipe(iron,point(0,y,.799),point(0,y,.888),.043,7)
    // Rubbed seam beneath the upper shell ring.
    t.band(i===1?burn:mill,[x,0,z],6.006,6.058,.71,.661,0,18,[Y,Z,X])
    return
  }
  // A short rocking bar dislodges packed material on the companion
  // vessel. The lower end has an insulated grip on a replaceable pin.
  t.box(foundry,point(0,5.121,.694),[.246,.211,.169],0,axes)
  t.box(b.frame,point(-.008,4.882,.786),[.064,.557,.108],0,axes)
  if(!fine)return
  t.pipe(zinc,point(-.149,5.093,.795),point(.134,5.093,.795),.045,8)
  t.pipe(leather,point(-.009,4.56,.8),point(-.009,4.747,.8),.055,7)
  if(i!==0)return
  // Shared flush riser on the first bay, with the pipe cleated via
  // the annular seam and entering the return plenum behind the drum.
  formedTube(t,mill,[[x-.617,4.801,z+.107],[x-.86,4.975,z+.167],
    [x-.874,6.716,z+.127],[x-.9,6.939,z-.41],[x-.387,7.19,z-.669]],.045,.154,7)
  b.box(iron,x-.754,6.57,z+.149,.422,.108,.197)
  t.pipe(steel,[x-.862,5.19,z+.162],[x-.863,5.294,z+.16],.067,9)
}
