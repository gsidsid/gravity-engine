import { formedTube, metal, milled } from '../../port/metalwork'
import { add, type V } from '../../vessel/geometry'
import { type Job, signs, vertical } from './fabrication.ts'
import { bolt, cable, chalk, cord, felt, oxide, rubber, stamp, zinc } from './joinery.ts'

const canvas=metal.grit(0x796959)
const olive=metal.grit(0x535948)
const tape=metal.cord(0x414538)
const paper=metal.grit(0xc9bf9e)

// A commuter's shoulder bag set upright with its buckle open. The handle
// and the strap meet separate pairs of bartacks, even where the liner
// curves away from the gusset.
export function satchel({g,m,fine}:Job,at:V) {
  const point=(x:number,y:number,z:number):V=>add(at,[x,y,z])
  g.loft(felt,[[-.012,.072,.146,.031],[.037,.098,.173,.044],[.08,.102,.175,.039]],at,vertical)
  g.loft(olive,[[.031,.093,.164,.036],[.126,.108,.18,.046],[.242,.094,.161,.048,-.016,.012],
    [.331,.064,.136,.037,-.023,.01],[.354,.033,.092,.018,-.024,.009]],at,vertical)
  if(!fine) {
    g.box(canvas,point(0,.143,.094),[.253,.151,.057],.014)
    g.box(tape,point(0,.245,.073),[.296,.084,.066])
    g.pipe(oxide,point(-.063,.338,-.028),point(.054,.363,-.038),.019,7)
    return
  }
  milled(g,canvas,point(0,.132,.104),.263,.148,.056,.031,.009,3)
  milled(g,tape,point(.009,.224,.081),.294,.109,.041,.024,.006,3)
  for(const s of signs) {
    const x=s*.089
    g.beam(tape,point(x,.071,.13),point(x+.006,.261,.092),.017,.031)
    g.box(oxide,point(x,.156,.128),[.044,.054,.021],.005)
    g.box(rubber,point(x,.156,.139),[.026,.028,.007])
    g.box(tape,point(s*.162,.193,0),[.047,.071,.052],.009)
    g.pipe(zinc,point(s*.166,.189,.007),point(s*.194,.189,.007),.016,7)
  }
  g.box(m.accent,point(-.023,.252,.106),[.074,.021,.013])
  formedTube(g,cable,[point(-.073,.311,-.039),point(-.072,.384,-.029),point(.069,.389,-.029),point(.082,.315,-.033)],.012,.028,7)
  cord(g,tape,point(-.176,.206,.01),point(-.215,.306,.107),point(-.062,.054,.222),point(.071,.033,.153),.011)
  cord(g,tape,point(.071,.033,.153),point(.183,.012,.169),point(.244,.041,.141),point(.178,.198,.005),.011)
  g.box(oxide,point(.061,.038,.15),[.042,.027,.034],.006)
}

export function flask({g,m,fine}:Job,at:V) {
  const n=fine?14:7
  g.turn(m.inlay,at,[[-.002,0],[-.002,.032],[.005,.041],[.147,.043],
    [.164,.032],[.183,.029],[.184,0]],n,vertical)
  g.band(rubber,at,.169,.202,.036,0,.004,n,vertical)
  if(fine) {
    g.band(zinc,at,.192,.217,.031,0,.004,n,vertical)
    g.band(felt,at,.063,.117,.045,.041,0,n,vertical)
    g.box(m.accent,add(at,[0,.09,.043]),[.029,.032,.008])
    g.pipe(bolt,add(at,[0,.216,0]),add(at,[0,.232,0]),.012,8)
  }
}

// Bound sheets include staggered edges, a creased corner and individual
// line lengths. Do not bake unrelated procedural text into the city atlas.
export function sheets({g,m,fine}:Job,at:V) {
  const p=(x:number,y:number,z:number):V=>add(at,[x,y,z])
  g.box(paper,at,[.182,.008,.254])
  if(!fine)return
  g.box(chalk,p(.007,.004,.005),[.181,.006,.249])
  for(let j=0;j<8;j++) {
    const width=.079+.013*((j*7)%5)
    g.box(j===2?m.accent:felt,p(-.054+width/2,.007,-.041+j*.016),[width,.003,.004])
  }
  g.box(oxide,p(-.074,.007,-.071),[.012,.007,.062])
  stamp(g,'B12',p(-.006,.007,-.083),.026,m.frame,[1,0,0],[0,0,-1])
  g.pipe(zinc,p(.076,.01,-.083),p(.089,.011,.066),.005,6)
}
