import { metal } from '../../port/metalwork'
import { X,Y,Z,roll,tilt } from '../../vessel/geometry'
import { type Yard,iron,seal,steel,nickel,sides } from './yard'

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
  // Replaceable bottom skid with two recessed forklift sockets.
  box(foundry,x,.761,v-.462,w-.144,.614,.417)
  for(const sign of sides){
    const u=x+sign*w*.275
    box(mill,u,.681,v-.292,.592,.327,.223)
    box(seal,u,.66,v-.199,.446,.193,.109)
    if(fine){
      box(zinc,u,.549,v-.188,.472,.071,.101)
      box(iron,u,1.189,v-.329,.177,.346,.236)
      t.pipe(steel,[u-.118,1.218,v-.225],[u+.118,1.218,v-.225],.049,8)
    }
  }
  if(!fine)return
  // Eccentric bearing boss and over-centre handle on the slide, kept
  // behind the skid. Service hose and anti-rattle block at the far leg.
  t.pipe(foundry,[x,1.482,v-.782],[x,1.482,v-.447],.177,12)
  t.pipe(zinc,[x,1.482,v-.483],[x,1.482,v-.409],.086,8)
  t.beam(steel,[x,1.482,v-.444],[x-s*.426,1.614,v-.444],.071,.056)
  t.pipe(iron,[x-s*.426,1.614,v-.451],[x-s*.426,1.614,v-.304],.055,8)
  t.pipe(leather,[tx,1.611,v-.517],[tx,2.257,v-.517],.043,8)
  box(mill,tx,1.973,v-.584,.289,.087,.252)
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

// Cabinet on the terminal pier. The upper handwheel isolates the line;
// a separate shrouded breather at its foot keeps dust off the filter.
export function diverter(b:Yard,x:number){
  const {v,t,box,fine}=b
  box(iron,x,2.216,v-.284,1.774,3.074,.258,.039)
  box(mill,x,2.712,v-.21,1.582,1.814,.187)
  box(seal,x,1.247,v-.215,1.485,.928,.144)
  for(const s of sides){
    const u=x+s*.718
    box(b.frame,u,1.229,v-.149,.117,.904,.152)
    if(fine)t.pipe(iron,[u,1.923,v-.136],[u,1.923,v-.064],.042,6)
  }
  const rollBlade=roll(.659)
  for(let i=0;i<4;i++)
    t.box(zinc,[x,.919+.196*i,v-.109],[1.367,.038,.156],0,rollBlade)
  box(foundry,x,1.686,v-.147,1.589,.148,.196)
  const u=x-.264,h=2.628
  box(b.frame,u,h,v-.132,.798,.921,.094)
  t.pipe(iron,[u,h,v-.117],[u,h,v-.057],.147,fine?12:7)
  t.band(clay,[u,h,v],-.081,-.039,.344,.295,fine?.01:0,fine?20:10,[Z,X,Y])
  for(const a of [-.183,Math.PI*.5-.183])
    t.box(clay,[u,h,v-.064],[.631,.042,a>0?.032:.026],0,tilt(a))
  box(iron,x+.429,h,v-.122,.329,1.393,.142)
  if(!fine)return
  t.pipe(nickel,[u,h,v-.092],[u,h,v-.026],.059,6)
  // A covered sight flask with float and high / low stops beside the
  // isolation wheel. The cup and jackets protect it from a passing bin.
  t.pipe(leather,[x+.429,3.028,v-.088],[x+.429,3.028,v-.032],.124,12)
  t.pipe(zinc,[x+.429,3.028,v-.044],[x+.429,3.028,v-.024],.091,12)
  box(leather,x+.433,2.551,v-.067,.147,.524,.06)
  t.pipe(mill,[x+.428,2.325,v-.059],[x+.428,2.789,v-.059],.042,9)
  box(b.paint,x+.427,2.479,v-.051,.068,.093,.066)
  for(const s of sides){
    box(steel,x+.427,2.547+s*.249,v-.064,.213,.081,.068)
    const q=x+.429+s*.121
    t.pipe(zinc,[q,2.128,v-.073],[q,2.128,v-.032],.022,6)
  }
  box(mill,x+.429,3.21,v-.121,.374,.039,.182)
  box(steel,x,3.584,v-.161,1.59,.066,.21)
}
