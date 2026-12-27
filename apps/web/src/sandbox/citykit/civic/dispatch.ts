// Deliveries awaiting dispatch. The load datum is y=.284 on the centreline
// in all districts. No slab under the straps, frames carry the whole load.
import { metal } from '../../port/metalwork'
import { X,Y,Z,add,sub,cross,unit,tau,type V, type Coating, type Axes } from '../../vessel/geometry'
import { type Job } from './fabrication.ts'
import { cord } from './joinery.ts'
import { type Yard, nose, pair, yard } from '../mobility/coachwork.ts'
import {
  at, back, brass, burnish, cast, charcoal, clock, dark, die, gun, ivory, meter, mix,
  nickel, oxide, rect, rivet, screw, shade, shell, side, steel, top,
} from '../mobility/machining.ts'
import { stamp } from '../mobility/waybill.ts'
import { bleed, chip, fretting, rand, rust } from '../mobility/yardwear.ts'
import { skin, sector } from '../mobility/sectors.ts'

const bed=metal.cord(0x4c483b),stripe=metal.cord(0x282c2b),pitch=metal.elastic(0x262727)
const pine=metal.enamel(0x3b5351),cordite=metal.cord(0x675848),spall=metal.satin(0x815f45)
const board=metal.grit(0x88664a),flute=metal.grit(0x9b7954),tape=metal.satin(0x867257)
const kraft=metal.grit(0x675143),twine=metal.cord(0x9f9171),label=metal.grit(0xc8bc9e)
const enamel=metal.ceramic(0x717e80),jacket=metal.cord(0x414c52),brown=metal.grit(0x6e5141)
const scale=metal.grit(0x4d423b),tan=metal.enamel(0x966041)

// Handheld scanner label, peelable tail and abrasion tracking the edges.
function sticker(a:Yard,p:V,b:Axes,w:number,id:string){
  const {g,fine}=a
  const h=w*.668
  die(a,label,p,b,rect(w,h),.0022,.004,fine?2:1)
  if(!fine)return
  const roll=rand(Math.floor(p[0]*2000+650))
  const origin=at(p,b,-.397*w,.121*w)
  let t=0
  while(t<.758){
    const width=.007+.018*roll()
    g.box(shade,at(origin,b,t*w,0,.00019),[.00065,width*w,.182*w],0,b)
    t+=width+.009+.019*roll()
  }
  stamp(a,at(p,b,-.11*w,-.148*w),b,id,w*.105,gun)
  for(const i of pair)g.box(gun,at(p,b,.274*w,-w*(.152+i*.029),.00024),[.00076,.212*w,.013*w],0,b)
  fretting(a,at(p,b,-.036*w,.289*w),b,.667*w,.025*w,7,171)
}

/** The binding passes around the exterior. A narrow corner return tucks
 * below both the lid and the underside. No webbing disappears into a box. */
function bound(a:Yard,p:V,w:number,h:number,d:number,stock:Coating,id:string){
  const {g,fine}=a
  const [x,y,z]=p
  const H=y+h/2,F=z+d/2
  g.box(stock,p,[w,h,d],.009)
  for(const s of pair){
    const m=mix(stock,flute,s<0?.3:.14)
    g.box(m,[x,H-.001,z+s*d*.246],[w-.014,.009,d*.483],.003)
    g.box(kraft,[x+s*(w/2-.003),y,z],[.009,h-.015,d-.036],.004)
    if(fine) {
      for(const j of pair)g.box(kraft,[x+s*(w/2-.024),y+j*(h/2-.041),F-.0002],[.019,.028,.002],.0006)
      fretting(a,[x+s*(w*.413),y-.073,F],clock(nose,1.47),h*.333,.018,5,s+178)
    }
  }
  g.box(tape,[x,H+.003,z],[w+.003,.006,d*.117],.002)
  for(const s of pair){
    g.box(tape,[x+s*w/2,H-h*.156,z],[.005,h*.34,d*.115],.002)
    const q=x+s*w*.32,paint=s<0?stripe:cordite
    for(const j of pair){
      g.box(paint,[q,y+j*(h/2+.002),z],[.028,.011,d+.013],.003)
      g.box(paint,[q,y,z+j*(d/2+.003)],[.027,h+.005,.009],.003)
    }
    if(fine) {
      const l:V=[q,y+h*.171,F+.014]
      die(a,cast,l,nose,rect(.049,.055),.012,.004,2)
      g.box(stripe,[q,l[1],F+.015],[.021,.029,.004],.001)
      for(const r of pair)g.box(nickel,[q,l[1]+r*.017,F+.015],[.032,.005,.007],.001)
      for(let j=0;j<7;j++)g.box(mix(twine,bed,.42),[q-.009,y-h*.345+j*.014,F+.0074],[.0029,.007,.0013])
    }
  }
  sticker(a,[x-.011,H+.0052,z-d*.238],clock(top,-.066),Math.min(w*.417,d*.47),id)
  if(fine){
    chip(a,[x+w*.08,y-.033,F],nose,w*.184,.043,2681)
    g.box(kraft,[x,H-.077,F],[w*.288,.013,.002])
    stamp(a,[x,H-.039,F],nose,'DRY',.027,scale)
  }
}

function canvas(a:Yard){
  const {g,n,tube,fine}=a
  const short=metal.satin(0x555b56)
  // Bent trestles stand on separate retaining plates and are bolted through
  // the service walk. The thinner rail below is the canvas tension adjuster.
  for(const s of pair) {
    const x=.816*s
    die(a,gun,[x,.039,.011],top,rect(.242,1.102),.039,.047,fine?4:1)
    for(const j of pair){
      const z=.407*j
      g.band(cast,[x,0,z],.026,.088,.095,0,.011,n,top)
      g.band(steel,[x,0,z],.071,.148,.059,0,.009,n,top)
      if(fine)for(const k of pair)screw(a,[x+k*.081,.039,z+.078*j],top,.027)
    }
    tube(pine,[[x,.082,-.407],[x,1.043,-.407],[x,1.043,.213],[x,.777,.407],[x,.083,.407]],.036,.104)
    g.beam(short,[x,.119,-.386],[x,.801,.363],.047,.063,.008)
    g.beam(cast,[x,.121,.397],[x,.946,-.398],.043,.067,.007)
    for(const [h,z] of [[.95,-.411],[.648,.418],[.497,0]]) {
      const p:V=[x,h,z]
      g.band(steel,p,-.061,.06,.061,0,.006,n)
      g.band(s===1?brass:cast,p,.041,.079,.038,0,.003,n,side(s))
      g.band(dark,p,.073,.09,.014,0,.002,6,side(s))
      if(fine)screw(a,[x+s*.09,h,z],side(s),.019,burnish)
    }
    if(fine){
      for(let j=0;j<13;j++)g.band(j===7?twine:stripe,[x,1.043,.023-j*.021],-.011,.009,.041,.033,0,12,nose)
      rust(a,[x,.039,-.011],top,.111,.065,823+s)
    }
  }
  for(const d of pair){
    const h=d>0?.648:.95,z=d>0?.418:-.411
    g.pipe(steel,[-.844,h,z],[.844,h,z],.023,n)
    for(const s of pair)g.band(pine,[.721*s,h,z],-.055,.048,.034,0,.004,n)
  }
  g.pipe(gun,[-.83,.13,-.399],[.834,.13,-.399],.029,n)
  // One piece of creased waxed linen. The seams and carrying tapes follow
  // the same three-dimensional sag as the seat under the parcels.
  function seat(u:number,v:number):V{
    const x=(v-.5)*1.385
    const phi=u*Math.PI
    const d=Math.cos(phi),h=d>0?.364:.666
    const fold=.004*Math.sin(9*v+7*phi)*Math.sin(11*phi)*Math.sin(31*v)
    const flank=Math.pow(Math.max(0,(Math.abs(d)-.741)/.259),1.423)
    const edge=Math.pow(Math.max(0,(Math.abs(x)-.591)/.102),2)
    return [x,.269+(.015+h)*flank+.019*edge*(1-Math.abs(d))+fold,
      d*(.414+.005*d+.081*Math.pow(Math.sin(phi),2))+.008*Math.sin(phi*3)*Math.cos(v*19)]
  }
  skin(a,bed,cordite,seat,32,34,.009)
  die(a,cordite,[0,.284,0],top,rect(1.173,.659),.019,.027,fine?3:1)
  for(let j=0;j<6;j++){
    const x=.025+.19*j
    const web=(u:number,v:number):V=>{
      const [x1,y,z]=seat(u,x+(v-.5)*.034)
      return [x1,y+.001-.004*Math.sin(Math.PI*u),z+.008*Math.cos(Math.PI*u)]
    }
    skin(a,j===4?cordite:stripe,bed,web,28,3,.009)
    if(fine)for(const d of [0,1]){
      const [x,y]=web(d,.5)
      const q:V=[x,y-.018,d?-.429:.436]
      g.band(cast,q,-.028,-.002,.016,0,.002,9,d?back:nose)
      rivet(a,at(q,d?back:nose,0,0,-.002),d?back:nose,.009,nickel)
    }
  }
  bound(a,[-.311,.4985,-.06],.529,.414,.512,board,'N418')
  bound(a,[.284,.4495,.071],.527,.316,.464,kraft,'K729')
  bound(a,[.301,.7395,.032],.454,.234,.426,flute,'R916')
  // A wrapped sample roll bears on the retaining straps of the first carton.
  const roll:V=[-.31,.819,-.031]
  g.band(spall,roll,-.256,.256,.101,0,.004,fine?26:10)
  for(const s of pair){
    g.band(stripe,roll,s*.169-.015,s*.169+.015,.106,.096,.002,n)
    g.band(kraft,roll,.241,.269,.095,0,.009,n,side(s))
    g.band(gun,roll,.265,.276,.061,.044,.002,n,side(s))
  }
  if(fine) {
    g.band(tape,roll,-.089,.121,.102,.099,.001,24)
    sector(a,label,roll,[X,Y,Z],[[.077,.101],[-.062,.101],[-.062,.104],[.077,.104]],-.71,.77,19)
    for(let j=0;j<14;j++){
      const f=j%3?.002:.005,u=j*.007-.051
      sector(a,gun,roll,[X,Y,Z],[[u,.103],[u+f,.103],[u+f,.1046],[u,.1046]],.123,.56,9)
    }
  }
  die(a,stripe,[-.255,.607,.44],nose,rect(.321,.126),.028,.017,2)
  die(a,pine,[-.255,.607,.447],nose,rect(.31,.111),.011,.014,2)
  if(fine) {
    stamp(a,[-.256,.617,.447],nose,'ROUTE 4',.033,label)
    for(const t of pair)rivet(a,[-.255+t*.135,.588,.447],nose,.009)
    fretting(a,[-.253,.575,.447],nose,.169,.012,9,71)
    tube(twine,[[-.53,.649,.397],[-.462,.53,.47],[-.331,.473,.485],[-.189,.647,.411]],.007,.057)
  }
}

export function parcels(job:Job) {
  const a=yard(job.w,job.theme,job.fine)
  if(a.ice)coldChain(a)
  else if(a.dust)weighSling(a)
  else canvas(a)
}
/** Cold chain. Two wrap-around suspension straps isolate a vacuum mail
 * tube from vibration. One end carries the pressure cap. The other end
 * contains a short heat exchanger for the last few metres of transfer. */
function coldChain(a:Yard){
  const {g,fine,tube,n}=a
  const seg=fine?40:16,k=fine?3:1
  const caseTone=metal.enamel(0x4d646c),rim=metal.ceramic(0xa6abaa)
  const p:V=[0,.604,0],b:Axes=[X,Y,Z]
  const bed:V=[0,.284,0]
  // Recessed tray is attached to the return-side spine through two straps.
  for(const s of pair){
    const x=s*.396
    const o:V=[x,.604,0]
    const bar:V=[x,0,-.412]
    die(a,shade,[x,.058,-.031],top,rect(.263,1.078),.058,.061,k)
    die(a,cast,[x,.078,-.037],top,rect(.196,1.022),.024,.051,k)
    for(const j of pair)g.band(steel,[x+.052*j,0,.443],.072,.094,.023,0,.003,6,top)
    shell(a,caseTone,bar,top,[[.064,.108,.135,0,0,.59],[.145,.111,.136,0,0,.62],
      [.298,.079,.088,0,.009,.62],[.958,.074,.076,0,.041,.53],
      [1.042,.09,.087,0,.04,.58],[1.073,.069,.071,0,.03,.72]],fine?24:10)
    g.box(gun,[x,.214,.33],[.123,.293,.102],.017)
    g.beam(enamel,[x,.096,.441],[x,.358,.329],.117,.136,.012)
    g.band(nickel,[x,.345,.331],-.087,.085,.066,0,.008,n)
    // The two saddles are closed sections, tiled over the insulated web.
    sector(a,gun,o,b,[[-.088,.318],[-.088,.352],[-.067,.371],[.072,.371],[.088,.352],[.088,.318]],1.862,4.464,30)
    sector(a,caseTone,o,b,[[-.078,.353],[-.078,.383],[.078,.383],[.078,.353]],2.456,4.344,26)
    sector(a,jacket,o,b,[[-.062,.294],[-.062,.326],[.062,.326],[.062,.294]],1.691,4.775,30)
    g.band(nickel,[x,.524,.332],-.106,.102,.049,0,.007,n)
    g.pipe(gun,[x,.353,.338],[x,.517,.337],.049,n)
    for(const t of pair){
      const q:V=[x+t*.069,.492,.311]
      g.beam(steel,[q[0],.368,.332],q,.019,.042,.005)
      g.band(gun,[q[0],.522,.332],-.011,.012,.054,0,.002,n)
    }
    if(fine) {
      for(const j of pair) {
        screw(a,[x+.052*j,.094,.443],top,.021)
        screw(a,[x+.102*j,.524,.332],side(j),.029,steel)
        g.band(steel,[x,.417,.347],j*.033-.006,j*.033+.006,.057,.05,.001,n)
      }
      tube(dark,[[x,.104,-.211],[x,.172,-.113],[x,.241,.277],[x,.307,.318]],.019,.059)
      fretting(a,[x,.078,.128],clock(top,1.6),.231,.023,7,289+s)
    }
  }
  die(a,cast,bed,top,rect(.94,.135),.025,.021,k)
  g.pipe(gun,[-.46,.244,-.417],[.46,.244,-.417],.081,n)
  g.pipe(nickel,[-.422,1.021,-.455],[.422,1.021,-.455],.039,n)
  for(const s of pair){
    g.band(gun,[s*.396,1.021,-.455],.048,.104,.059,0,.009,n,side(s))
    g.band(nickel,[s*.396,1.021,-.455],.092,.108,.038,0,.003,n,side(s))
    g.band(dark,[s*.396,1.021,-.455],.104,.114,.026,0,.002,6,side(s))
  }
  tube(pitch,[[-.418,.387,.345],[-.418,.457,.466],[.418,.457,.466],[.418,.389,.342]],.029,.046)
  // Spun shell, swaged ferrules and a recessed keyed bayonet at the head.
  g.turn(rim,p,[[-.683,0],[-.683,.176],[-.665,.241],[-.582,.285],[-.535,.301],
    [.513,.301],[.55,.282],[.602,.221],[.623,.141],[.623,0]],seg)
  g.band(jacket,p,-.276,.254,.312,.293,.003,seg)
  for(const t of pair){
    const x=t*.564
    g.band(shade,p,x-.025,x+.026,.304,.25,.007,seg)
    g.band(steel,p,x-.012,x+.008,.308,.297,.002,seg)
    if(fine)for(let j=0;j<16;j++){
      const q=clock(b,Math.PI*j/8)
      screw(a,at(p,q,.302,0,x),[q[1],q[2],X],.019,cast)
    }
  }
  const l=side(-1)
  g.band(enamel,p,.628,.701,.252,0,.009,seg,l)
  g.turn(cast,p,[[.69,.131],[.69,.243],[.711,.248],[.724,.231],[.724,.192],[.706,.183]],seg,l)
  g.band(pitch,p,.695,.718,.19,0,.003,seg,l)
  g.band(caseTone,p,.714,.749,.163,0,.009,seg,l)
  g.band(gun,p,.743,.791,.073,0,.007,n,l)
  g.band(nickel,p,.788,.806,.04,0,.004,8,l)
  for(let j=0;j<6;j++){
    const q=clock(l,j*Math.PI/3+.34)
    const u=at(p,q,.194,0,.746)
    g.box(gun,u,[.056,.111,.049],.006,q)
    g.box(j===2?oxide:nickel,at(u,q,.013,0,.023),[.024,.065,.037],.004,q)
    if(fine){
      screw(a,at(u,q,-.035,0,.028),q,.019)
      g.pipe(cast,at(p,q,.052,0,.772),at(p,q,.153,0,.744),.014,8)
    }
  }
  // Right-hand condenser. Tube is continuous, including all hairpins.
  g.band(gun,p,.568,.671,.244,0,.013,seg,b)
  for(let j=0;j<6;j++){
    const x=.614+.032*j
    g.band(j===2?enamel:cast,p,x,x+.015,.251,0,.004,seg,b)
  }
  g.band(steel,p,.644,.811,.199,0,.008,seg,b)
  g.band(shade,p,.804,.823,.155,0,.011,n,b)
  if(fine){
    for(let j=0;j<7;j++){
      const y=.604+(j-3)*.033
      const w=.124*Math.sqrt(1-((j-3)/4)**2)
      g.box(cast,[.825,y,0],[.013,.011,2*w],.002)
    }
    const line:V[]=[]
    for(let j=0;j<4;j++){
      const q=clock(b,.872+j*.399),r=clock(b,1.072+j*.399)
      line.push(at(p,q,.249,0,.581),at(p,q,.256,0,.804),at(p,r,.256,0,.804),at(p,r,.248,0,.581))
    }
    tube(brass,line,.010,.021)
  }
  for(const d of pair){
    const x=.259*d
    tube(steel,[[x,.825,-.173],[x,1.038,-.177],[x,1.038,.171],[x,.828,.169]],.019,.041)
    g.band(pitch,[x,1.038,0],-.117,.117,.027,0,.004,n,nose)
  }
  const panel:V=[0,.597,.332]
  die(a,gun,panel,nose,rect(.515,.243),.071,.034,k)
  die(a,caseTone,[0,.597,.342],nose,rect(.495,.226),.017,.023,k)
  die(a,dark,[-.077,.643,.351],nose,rect(.251,.084),.016,.009,k)
  die(a,meter,[-.077,.643,.355],nose,rect(.236,.069),.007,.007,k)
  g.box(a.m.glow,[-.146,.643,.355],[.081,.006,.002])
  g.band(steel,[.142,.622,0],.327,.368,.06,0,.007,n,nose)
  g.band(gun,[.142,.622,0],.362,.376,.041,0,.003,n,nose)
  if(fine){
    stamp(a,[-.029,.646,.355],nose,'COLD',.028,ivory)
    stamp(a,[-.068,.553,.342],nose,'MAIL 02',.031,label)
    for(const t of pair)for(const j of pair)screw(a,[.22*t,.597+.09*j,.342],nose,.017)
    bleed(a,[.148,.558,.342],nose,.059,.023,37)
    g.box(enamel,[.14,.622,.376],[.052,.011,.007],.003)
    sticker(a,[.012,.92,.038],top,.239,'CX54')
    die(a,gun,[0,.919,.031],top,rect(.373,.199),.058,.017,k)
    chip(a,[.149,.919,.041],top,.027,.051,138)
    // The posted handling instructions are bonded to a curved collar.
    for(const s of pair) {
      const x=s*.398
      g.band(cast,p,x-.034,x+.034,.305,.297,.002,seg)
      for(const k of pair) {
        const z=x+k*.026
        g.band(nickel,p,z-.003,z+.003,.306,.301,0,seg)
      }
      const u:V=[x,.771,.262]
      die(a,gun,u,nose,rect(.084,.117),.069,.014,2)
      die(a,steel,[x,.771,.27],nose,rect(.073,.108),.016,.01,2)
      for(const j of pair)screw(a,[x,.771+.036*j,.27],nose,.015)
      g.box(mix(label,gun,.33),[x,.771,.27],[.053,.023,.002])
      bleed(a,[x-.013,.754,.27],nose,.028,.013,108+s)
      fretting(a,[x,.058,.487],top,.124,.007,6,38+s)
      rust(a,[x,.078,-.192],top,.071,.024,s+91)
      g.band(charcoal,[x,.464,.331],-.062,.069,.057,0,.009,n)
      for(let j=0;j<3;j++)g.box(steel,[x,.428+j*.026,.381],[.111,.014,.019],.004)
    }
  }
}
/** Woven dispatch sacks. Radius and centreline vary independently.
 * Coarse folds at the heel open into wind-loaded bulges before the neck.
 * Cords follow the low point of the gathered seam. */
function bag(a:Yard,x:number,z:number,w:number,h:number,seed:number,paint:Coating){
  const {g,fine}=a,steps=fine?36:16,base=.287
  const sections=[
    [-.004,.812],[.025,.916],[.117,.996],[.273,.973],[.52,.89],
    [.644,.819],[.718,.536],[.774,.255],[.811,.196],[.842,.225],[.976,.435],[1,.418],
  ]
  const sag=seed>1?.037:-.041,drift=seed>1?-.013:.037
  const P=(t:number,r:number,q:number):V=>{
    const ripple=.064*Math.sin(5*q+seed+t*4.3)+.037*Math.sin(q*10.2+seed*.35+t*6)
    const tie=.12*Math.sin(q*8+seed)
    const rad=r*w*(1+ripple*(t>.76?.31:1)+(t>.76?tie:tie*.33))
    const dip=(t<.04?.002:t>.86?.018:.011)*Math.sin(q*4+2*t+seed)
    const lip=Math.max(0,(t-.81)/.19),c=Math.cos(q)
    return [x+sag*t+rad*c+(seed>1?.031:-.027)*lip*lip,base+t*h+dip+lip*(seed>1?-.009-.009*c:.012*c),z+drift*t-rad*Math.sin(q)*1.067-.028*lip]
  }
  const rings=sections.map(([t,r])=>Array.from({length:steps},(_,i)=>P(t,r,tau*i/steps)))
  const out=rings.map((row,j)=>row.map((_,i)=>{
    const u=sub(row[(i+1)%steps],row[(i-1+steps)%steps])
    const v=sub(rings[Math.min(j+1,rings.length-1)][i],rings[Math.max(j-1,0)][i])
    return unit(cross(u,v))
  }))
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<steps;i++){
    const l=(i+1)%steps
    const row=rings[j],next=rings[j+1],p=out[j],q=out[j+1]
    const co=j===7||j===8?stripe:j===10?mix(paint,twine,.38):i%12===0?mix(paint,scale,.23):paint
    // The folded rim has a sharp crease. Do not blend the normals across it.
    const tip=j>=9
    g.face([row[i],row[l],next[l]],co,p[i],tip?undefined:[p[i],p[l],q[l]])
    g.face([row[i],next[l],next[i]],co,p[i],tip?undefined:[p[i],q[l],q[i]])
  }
  const centre:V=[x,base+.008,z]
  const peak:V=[x+sag+(seed>1?.022:-.02),base+h-.088,z+drift-.025]
  const rim=rings[rings.length-1]
  for(let j=0;j<steps;j++){
    const k=(j+1)%steps
    g.face([rings[0][j],rings[0][k],centre],paint,[0,-1,0])
    g.face([rim[j],peak,rim[k]],stripe,[0,1,0])
  }
  const neck:V=[x+sag*.811,base+.811*h,z+drift*.811]
  for(let j=0;j<(fine?3:1);j++) {
    const y=fine?(j-1)*.011:0
    g.band(j%2?cordite:twine,neck,y-.006,y+.005,w*.278,w*.166,.002,fine?20:10,top)
  }
  // The vertical tapes curve over the cargo. Each end is tucked inside
  // the neck binding or the reinforced floor of the bag.
  for(let j=0;j<3;j++){
    const phase=seed*.37+j*tau/3
    skin(a,mix(paint,kraft,.42),stripe,(u,v)=>{
      const t=8*v,i=Math.min(7,Math.floor(t)),q=(phase+.09*(u-.5))%tau
      const [h1,r1]=sections[i],[h2,r2]=sections[i+1]
      const p=P(h1,r1+.006,q),k=P(h2,r2+.006,q)
      return [p[0]+(k[0]-p[0])*(t-i),p[1]+(k[1]-p[1])*(t-i),p[2]+(k[2]-p[2])*(t-i)]
    },2,16,.009)
  }
  if(!fine)return
  const q=add(neck,[.025,-.002,w*.19])
  const b=add(q,[.081,-.11,.069])
  cord(g,twine,q,add(q,[.086,.068,.039]),add(b,[.036,.071,-.007]),b,.004,13)
  cord(g,scale,q,add(q,[.018,.033,.059]),add(b,[-.036,.071,.005]),b,.004,12)
  const sheet=add(b,[0,-.035,.002])
  die(a,label,sheet,clock(nose,-.17),rect(.058,.087),.005,.004,2)
  stamp(a,sheet,clock(nose,-.17),'RP',.019,gun)
  rivet(a,b,nose,.007)
  for(let j=0;j<3;j++){
    const u=j*.007
    cord(g,cordite,q,add(q,[-.065,0,.051]),add(q,[-.09-.007*j,-.035,.101]),add(q,[-.075+u,-.079-u,.143]),.003,11)
  }
}
/** A depot on a salvage run still weighs the dispatch by hanging the
 * entire tray between a pair of mechanical spring balances. The two
 * beams pivot out over the service covers for removal of the sling. */
function weighSling(a:Yard){
  const {g,fine,n,tube}=a
  const k=fine?3:1
  for(const s of pair) {
    const x=.828*s,u=side(s)
    const q:V=[x,0,-.261]
    g.box(scale,[x,.048,-.012],[.219,.096,1.136],.016)
    for(const j of pair) {
      die(a,gun,[x,.11,.406*j],top,rect(.24,.242),.058,.029,k)
      if(fine)for(const d of pair)screw(a,[x+d*.082,.11,.406*j],top,.03)
    }
    g.beam(brown,[x,.089,-.462],[x,1.001,-.237],.124,.109,.013)
    g.beam(cast,[x,.09,.43],[x,.941,-.241],.081,.078,.009)
    g.beam(spall,[x,.329,-.407],[x,.347,.259],.069,.04,.006)
    g.band(gun,[x,.956,-.249],-.094,.093,.119,0,.008,n)
    g.band(tan,[x,.956,-.249],.081,.11,.089,0,.006,n,u)
    g.band(steel,[x,.956,-.249],.094,.118,.048,0,.005,n,u)
    g.beam(spall,[x,1.038,-.254],[x*.836,1.042,.102],.112,.089,.007)
    g.pipe(nickel,[.623*s,1.038,.013],[x,1.038,.013],.038,n)
    g.pipe(steel,[.694*s,1.047,.012],[.694*s,.693,.012],.02,n)
    const v:V=[s*.694,0,.012]
    g.turn(gun,v,[[.715,.018],[.715,.048],[.762,.052],[.925,.063],[.939,.059],[.939,.017]],n,top)
    g.band(tan,v,.766,.917,.066,.048,.004,n,top)
    g.band(burnish,v,.694,.738,.036,0,.004,n,top)
    if(fine){
      g.band(nickel,v,.986,1.096,.052,0,.005,8,top)
      screw(a,add(v,[0,1.096,0]),top,.032)
      for(const t of pair)g.band(steel,v,.832+t*.064,.844+t*.064,.069,.058,.002,n,top)
      g.box(gun,[s*.694,.835,.08],[.083,.103,.016],.005)
      for(let j=0;j<8;j++)g.box(j===5?oxide:label,[s*.694,.804+.01*j,.088],[j===5?.059:.034,.003,.001])
      rust(a,[x,.096,-.101],top,.078,.053,38+s)
      for(const [h,z] of [[.342,-.407],[.347,.24],[.745,-.308],[.174,.385]]) {
        g.band(steel,[x,h,z],-.071,.071,.043,0,.004,n)
        screw(a,[x+s*.071,h,z],u,.027)
      }
      tube(charcoal,[[x,.126,-.437],[x,.872,-.51],[x,.991,-.322]],.024,.081)
      g.band(tape,[x,.442,-.483],-.076,.073,.027,0,.004,n,top)
    }
    g.band(gun,q,.301,.382,.058,0,.006,n,top)
    const hook:V=[v[0],.698,.012]
    g.band(gun,hook,-.033,.034,.055,.021,.005,n)
    for(const t of pair) {
      const z=.378*t
      const eye:V=[s*.68,.351,z]
      g.pipe(stripe,eye,hook,.015,n)
      g.band(nickel,eye,-.046,.043,.047,.024,.005,n)
      if(fine){
        const c:V=[s*.687,.51,z*.556]
        g.pipe(brass,c,[s*.688,.553,z*.425],.021,n)
      }
    }
    g.beam(cast,[s*.68,.341,-.391],[s*.68,.341,.397],.036,.038,.004)
    g.box(spall,[s*.637,.312,0],[.061,.146,.778],.007)
  }
  // Captive pins and an open angle frame. The forwarding rail sits lower.
  for(const t of pair){
    const z=.369*t
    const h=t>0?.492:.649
    tube(spall,[[-.637,.334,z],[-.637,h,z],[.637,h,z],[.637,.332,z]],.022,.056)
    g.box(steel,[0,.259,z],[1.302,.073,.044],.011)
    const N=t>0?5:8
    for(let j=0;j<N;j++){
      const x=(j-(N-1)/2)*(t>0?.23:.155)
      g.box(j===2?tan:brown,[x,.5*(h+.28),z],[.053,h-.261,.018],.004)
      if(fine)for(const y of [h-.022,.307])rivet(a,[x,y,z+t*.009],t>0?nose:back,.009)
    }
  }
  g.box(gun,[0,.233,0],[1.262,.06,.713],.009)
  die(a,bed,[0,.284,0],top,rect(1.227,.697),.031,.027,k)
  bag(a,-.326,-.026,.241,.788,1,metal.cord(0x785c43))
  bag(a,.292,-.118,.188,.491,2,metal.cord(0x515149))
  const f:V=[.261,.284,.228]
  const filter:Axes=[X,Y,Z]
  for(const j of pair){
    const y=f[1]+.105+(j>0?.209:0)
    const p:V=[f[0],y,f[2]]
    g.band(j===1?tan:mix(spall,gun,.27),p,-.254,.25,.101,0,.009,n,filter)
    for(const t of pair){
      g.band(stripe,p,.232,.265,.105,0,.003,n,side(t))
      g.band(cast,p,.265,.277,.089,0,.002,n,side(t))
      g.band(dark,p,.276,.28,.065,0,.001,n,side(t))
    }
    if(fine)for(let i=-1;i<=1;i+=2)g.band(steel,p,i*.117-.013,i*.117+.013,.104,.091,.002,n)
  }
  // Two restrained filter cores, lashed to anchors in the bed. The
  // cartridge ferrules bear directly on the ties at the crown.
  for(const t of pair){
    const x=f[0]+t*.117
    sector(a,stripe,[x,.598,.228],filter,[[-.019,.103],[-.019,.11],[.019,.11],[.019,.103]],-Math.PI/2,Math.PI/2,20)
    for(const d of pair){
      const z=.228+.106*d
      g.box(stripe,[x,.437,z],[.037,.326,.008],.002)
      g.box(brown,[x,.299,z],[.081,.048,.034],.008)
      if(fine){
        die(a,cast,[x,.528,z+.009],nose,rect(.049,.062),.015,.005,2)
        g.box(gun,[x,.536,z+.011],[.031,.027,.006],.002)
        for(const j of pair)g.box(nickel,[x,.536+j*.018,z+.012],[.041,.006,.009],.001)
      }
    }
  }
  g.pipe(tan,[-.818,.216,-.427],[.817,.216,-.427],.051,n)
  const tag:V=[-.24,.427,.396]
  die(a,redMetal,tag,nose,rect(.312,.141),.043,.017,k)
  if(!fine)return
  stamp(a,at(tag,nose,0,.014),nose,'WEIGH',.036,ivory)
  for(const s of pair)rivet(a,at(tag,nose,s*.133,.024),nose,.009)
  chip(a,at(tag,nose,-.033,-.042),nose,.102,.019,110)
}
const redMetal=metal.enamel(0x793d2b)
