// The optical axis is tilted inside the trunnions. The yoke rotates about
// the vertical bearing. All four leaf hinges turn with the barrel.
import { type V, type Axes, tau, along } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Yard, nose, pair } from '../../mobility/coachwork.ts'
import { at, back, brass, burnish, cast, charcoal, clock, dark, die, gun, nickel, rivet, screw, side, steel, top, type XY } from '../../mobility/machining.ts'
import { bleed, chip, fretting } from '../../mobility/yardwear.ts'
import { stamp } from '../../mobility/waybill.ts'
import { docket, feet } from '../../mobility/fleet.ts'
import { cover, crank, grip, journal, shoe, slideWear, winding } from '../../workshop/tooling.ts'
import { amber, basalt, brassplate, cable, ivory, knob, led, lens, oxide, shell, slate, socket, stage, tilt, trim, wire } from './stock.ts'

const phosphor=metal.optic(0xf6d79c)
const reflector=metal.glass(0x735b44), cell=metal.optic(0xb9dbd9)
const post=-.061

function optics(a:Yard) {
  const {g,ice,dust,fine}=a,n=fine?36:12
  const p:V=[0,0,0], r=ice?.186:dust?.141:.164
  const section:XY[]=[[-.271,0],[-.271,.566],[-.245,.802],[-.177,.946],[-.102,1],
    [.049,1],[.069,.896],[.148,.815],[.161,.834],[.164,.582],[.136,0]]
  g.turn(shell(a),p,section.map(([z,k])=>[z,k*r]),n,nose)
  g.band(steel,p,-.182,-.145,r*1.044,r*.821,.004,n,nose)
  g.band(gun,p,.042,.098,r*1.012,r*.764,.005,n,nose)
  g.band(trim(a),p,.121,.167,r*1.044,r*.714,.006,n,nose)
  if(ice) {
    // Individual cold-start reflector cells sit behind the retaining rim.
    g.band(slate,p,.156,.182,.183,0,.006,n,nose)
    for(let j=0;j<=6;j++){
      const q=at(p,clock(nose,tau*j/6),j?.104:0,0,.18)
      g.band(steel,q,-.009,.022,.051,.034,.003,fine?18:7,nose)
      g.turn(cell,q,[[.004,.041],[.021,.034],[.026,.024],[.029,0]],fine?18:7,nose)
      if(fine)g.band(dark,q,.011,.015,.049,.038,.001,18,nose)
    }
    g.band(trim(a),p,.179,.214,.193,.171,.004,n,nose)
    for(const s of pair) {
      const q:V=[s*.176,0,.167]
      g.beam(gun,at(q,top,0,.14),at(q,top,0,-.027),.036,.04,.006)
    }
  } else {
    // Alternating stepped annuli share a focal plane, with a shallow
    // central crown, an aperture stop and a two-piece retaining collar.
    g.turn(gun,p,[[.149,.73*r],[.159,1.108*r],[.192,1.112*r],[.201,1.044*r],
      [.202,.931*r],[.193,.871*r],[.168,.84*r],[.149,.73*r]],n,nose)
    g.band(reflector,p,.157,.177,.906*r,0,0,n,nose)
    if(fine)for(let i=0;i<7;i++) {
      const rad=(.876-.098*i)*r
      g.turn(i%3===1?amber:phosphor,p,[[.171,rad],[.18,rad],[.19,rad-.065*r],
        [.188,rad-.09*r],[.171,rad-.09*r]],n,nose)
    }
    g.turn(phosphor,p,[[.168,r*(fine?.201:.889)],[.184,r*(fine?.18:.831)],[.194,0]],n,nose)
    if(fine)g.band(nickel,p,.189,.201,1.039*r,.928*r,.003,36,nose)
  }
  if(dust) {
    // Sand-impact screen, separate from the optical window.
    g.band(brassplate,p,.184,.226,.151,.137,.002,n,nose)
    for(let j=-3;j<=3;j++) {
      const h=.036*j, d=Math.sqrt(.141**2-h*h)
      g.pipe(steel,[-d,h,.216],[d,h,.216],.003,fine?9:5)
    }
    for(const s of pair)g.pipe(cast,[s*.061,-.129,.219],[s*.061,.129,.219],.004,fine?9:5)
  }
  // Radial heat fins and a recessed fan on the rear motor cap.
  const count=fine?20:8
  for(let j=0;j<count;j++){
    const b=clock(nose,tau*j/count+.074)
    g.box(j%6?cast:trim(a),at(p,b,1.019*r,0,-.053),[.165,.036,.012],fine?.003:0,b)
    if(!fine)continue
    rivet(a,at(p,b,.969*r,0,ice?.214:.201),b,.0045)
    g.box(dark,at(p,b,.52*r,0,-.261),[.041,.097*r,.009],.001,b)
  }
  g.band(slate,p,-.281,-.24,.797*r,0,.006,n,nose)
  g.band(nickel,p,-.285,-.265,.731*r,.638*r,.003,n,nose)
  if(!fine)return
  for(let j=-5;j<=5;j++){
    const x=j*.016
    const len=Math.sqrt(Math.max(.001,(.682*r)**2-x*x))
    g.pipe(steel,[x,-len,-.284],[x,len,-.284],.0033,8)
  }
  g.band(gun,p,-.295,-.267,.079,0,.004,18,nose)
  stamp(a,[0,0,-.295],back,ice?'K7':dust?'D3':'L2',.043,ivory)
  for(let j=0;j<4;j++){
    const b=clock(nose,j*tau/4+.781)
    screw(a,at(p,b,r*.681,0,-.285),back,.013)
  }
}

function doors(a:Yard) {
  const {g,fine,ice,dust}=a
  const n=ice?2:4
  for(let j=0;j<n;j++){
    const t=(j+(ice?.5:0))*tau/n, b=clock(nose,t)
    const r=ice?.194:dust?.156:.181
    const pivot=at([0,0,0],b,r,0,ice?.186:.172)
    const c=ice?.686:dust?.889:.741, s=Math.sqrt(1-c*c)
    const length=ice?.112:dust?.191:j%2?.149:.181
    const u:V=[b[1][0]*s,b[1][1]*s,c]
    const out:V=[b[1][0]*c,b[1][1]*c,-s]
    const blade:Axes=[out,b[2],u]
    const w=ice?.291:j%2?.231:.206
    // Compound leaves spread wider towards their free end.
    const shape:XY[]=[[-.362*w,0],[.362*w,0],[.516*w,.787*length],
      [.413*w,length],[-.432*w,length],[-.509*w,.826*length]]
    die(a,ice?trim(a):dust?slate:basalt,pivot,blade,shape,.008,.007,fine?3:1)
    g.pipe(cast,at(pivot,b,0,-.11),at(pivot,b,0,.114),.009,fine?14:7)
    for(const d of pair){
      const q=at(pivot,b,0,d*.058)
      g.beam(gun,at(q,b,-.021,0,-.024),q,.026,.029,.003)
      if(!fine)continue
      g.pipe(brassplate,at(q,b,0,-.018),at(q,b,0,.018),.013,12)
      const h=at(pivot,blade,d*.053,.029)
      screw(a,h,blade,.012)
    }
    if(!fine)continue
    fretting(a,at(pivot,blade,0,.943*length),blade,w*.73,.009,11,j+16)
    chip(a,at(pivot,blade,.133*w,.67*length),blade,.033,.014,j+326)
  }
}

function cradle(a:Yard,y:number) {
  const {g,fine,dust,ice,tube}=a
  const angle=ice?.104:dust?.253:.173
  const b:Axes=[[0,-Math.sin(angle),Math.cos(angle)],[1,0,0],[0,Math.cos(angle),Math.sin(angle)]]
  const body=tilt(a,[0,y,post],b)
  optics(body)
  doors(body)
  g.beam(gun,[-.254,y-.311,post],[.251,y-.311,post],.057,.119,.009)
  for(const s of pair) {
    const x=.249*s, q:V=[x,y,post]
    const cheeks:XY[]=[[-.067,-.333],[.057,-.331],[.077,-.112],[.054,.042],[-.028,.063],[-.054,.049]]
    die(a,trim(a),[x+s*.019,y,post],side(s),cheeks,.04,.019,fine?3:1)
    g.pipe(cast,[s*.116,y,post],[s*.276,y,post],.034,fine?18:7)
    journal(a,[s*.274,y,post],side(s),.059)
    if(s>0)crank(a,[.304,y,post],side(1),.079,-.774,dust?brassplate:steel)
    if(!fine)continue
    const q1=at(q,side(s),0,-.181,.026)
    cover(a,shell(a),q1,side(s),.084,.163,.024,.014)
    for(const k of pair)screw(a,at(q1,side(s),0,k*.055),side(s),.017)
    slideWear(a,at(q1,side(s),0,.023),side(s),.067,.019,224+s)
  }
  g.band(steel,[0,y,post],-.393,-.303,.08,0,.008,fine?22:8,top)
  g.band(shell(a),[0,y,post],-.418,-.369,.094,0,.006,fine?22:8,top)
  tube(wire(a),[at([0,y,post],b,-.086,-.047,-.251),[-.194,y+.006,-.379],
    [-.31,y-.134,-.318],[-.311,y-.36,-.253],[-.168,y-.509,-.117],[0,y-.511,post]],.012,.126)
  if(fine) {
    g.band(charcoal,[0,y,post],-.369,-.351,.086,.069,.002,18,top)
    tube(cable,[[-.083,y-.025,-.294],[-.153,y+.088,-.319],[-.294,y-.013,-.103],
      [-.249,y-.249,-.103]],.005,.036)
  }
}

function dimmer(a:Yard,p:V) {
  const {g,fine}=a
  cover(a,slate,p,nose,.253,.223,.14,.032)
  const c=at(p,nose,0,0,.009)
  cover(a,gun,c,nose,.216,.18,.019,.019)
  socket(a,at(c,nose,-.063,-.041),nose,.027)
  knob(a,at(c,nose,.045,-.043),nose,.031,.669,oxide)
  cover(a,lens,at(c,nose,-.018,.041,.005),nose,.143,.046,.009,.006)
  if(!fine)return
  stamp(a,at(c,nose,-.016,.041,.005),nose,'62',.023,amber)
  for(const s of pair){
    rivet(a,at(c,nose,.082*s,.068),nose,.005)
    bleed(a,at(c,nose,.082*s,.064),nose,.052,.01,491+s)
  }
  g.box(led,at(c,nose,.074,.021,.001),[.011,.005,.004])
}

function arcStand(a:Yard,y:number){
  const {g,fine,tube}=a
  const p:V=[0,0,post]
  feet(a,[0,.061,-.006],.668,.572,.061,.027)
  cover(a,shell(a),[0,.369,-.057],top,.414,.402,.311,.041)
  dimmer(a,[0,.231,.189])
  g.band(cast,p,.342,.926,.061,0,.006,fine?24:8,top)
  g.band(burnish,p,.794,y-.373,.034,0,.003,fine?22:8,top)
  for(const s of pair){
    g.beam(steel,[s*.23,.064,-.089],[s*.052,.67,post],.051,.047,.005)
    tube(steel,[[s*.178,.266,-.194],[s*.176,.419,-.176],[s*.17,.432,.099],[s*.176,.246,.119]],.015,.038)
    if(!fine)continue
    for(let k=0;k<8;k++)g.box(gun,[s*.207,.134+.019*k,-.038],[.012,.009,.18],.001)
    screw(a,[s*.148,.369,.074],top,.019)
    slideWear(a,[s*.207,.31,-.051],side(s),.169,.047,s+377)
  }
  if(!fine)return
  winding(a,p,top,.621,1.157,.071,.009,6.5,cable)
  tube(cable,[[.071,.619,post],[.176,.557,-.114],[.143,.39,-.24],[.061,.269,-.222]],.009,.037)
  tube(cable,[[-.071,1.157,post],[-.087,1.236,post],[0,1.29,post]],.009,.036)
  docket(a,[0,.227,-.265],back,.256,.068,'ARC 84')
}

function coldStand(a:Yard,y:number) {
  const {g,fine,tube}=a
  const c:V=[0,0,post]
  g.band(charcoal,[0,0,-.02],0,.077,.369,0,.013,fine?32:12,top)
  g.turn(shell(a),c,[[.067,0],[.067,.326],[.104,.343],[.137,.326],[.222,.242],[.263,.197],
    [.518,.169],[.741,.097],[y-.442,.083],[y-.38,.069],[y-.38,0]],fine?32:12,top)
  g.band(trim(a),c,.111,.165,.344,.242,.006,fine?32:12,top)
  dimmer(a,[0,.406,.166])
  for(const s of pair) {
    tube(trim(a),[[s*.243,.165,-.167],[s*.177,.657,-.152],[s*.133,1.102,-.083],[s*.063,y-.39,post]],.021,.071)
    tube(steel,[[s*.261,.168,.021],[s*.17,.601,.04],[s*.107,.891,-.039]],.014,.05)
  }
  if(!fine)return
  for(let i=0;i<18;i++) {
    const b=clock(top,tau*i/18)
    g.beam(cast,at(c,b,.305,0,.15),at(c,b,.191,0,.267),.017,.034,.002)
    rivet(a,at(c,b,.324,0,.165),top,.009)
  }
  for(let j=0;j<10;j++)g.band(j===2?brass:gun,c,.832+.027*j,.851+.027*j,.108,.071,.006,18,top)
  tube(cable,[[0,.158,-.29],[.108,.26,-.262],[.129,.767,-.183],[0,1.073,-.073]],.012,.047)
}

function tripod(a:Yard,y:number) {
  const {g,fine}=a
  const p:V=[0,0,post]
  g.band(gun,p,0,.08,.121,0,.013,fine?22:10,top)
  g.band(nickel,p,.066,y-.39,.037,0,.006,fine?18:8,top)
  for(let j=0;j<3;j++){
    const q=clock(top,tau*j/3+Math.PI*.5)
    const v=at([0,0,0],q,.354,0,.061),end=at(p,q,.037,0,.879),b=along(v,end)
    shoe(a,v[0],v[2],.081,.062)
    g.pipe(brassplate,v,end,.027,fine?14:7)
    g.band(shell(a),v,.137,.494,.038,.024,.004,fine?16:8,b)
    g.pipe(steel,[0,.193,post],at(v,b,0,0,.231),.016,fine?12:6)
    if(fine) {
      for(const d of [.103,.436,.538])g.band(steel,v,d,d+.028,.043,.022,.002,16,b)
    }
  }
  const q:V=[0,.479,.086]
  dimmer(a,q)
  g.band(slate,p,.754,.936,.079,0,.006,fine?18:7,top)
  if(!fine)return
  for(const h of [1.016,1.394,1.507])g.band(cast,p,h,h+.043,.049,.028,.004,18,top)
  a.tube(cable,[[.031,.824,post],[.079,1.03,-.099],[.095,1.316,-.129],[.08,1.472,-.056],[0,1.521,post]],.008,.06)
  for(const h of [1.063,1.228,1.402]){
    g.pipe(steel,[.025,h,post],[.094,h,-.115],.008,12)
    g.band(oxide,[.031,h,post],-.01,.011,.023,0,.003,12,top)
  }
  g.pipe(gun,[0,.522,post],[0,.436,.059],.028,14)
  const k=along([0,.878,post],[.211,.946,post])
  g.pipe(steel,[0,.878,post],[.186,.942,post],.015,14)
  grip(a,[.112,.915,post],k,.128,.019)
  a.tube(wire(a),[[.036,.487,.03],[.183,.439,-.043],[.175,.756,-.106],[0,.969,post]],.011,.051)
}

export const lamp=stage(a=>{
  const y=a.ice?1.585:a.dust?1.935:1.773
  if(a.ice)coldStand(a,y)
  else if(a.dust)tripod(a,y)
  else arcStand(a,y)
  cradle(a,y)
})
