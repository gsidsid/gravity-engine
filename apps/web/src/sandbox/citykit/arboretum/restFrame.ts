import { metal } from '../../port/metalwork'
import type { Coating, V } from '../../vessel/geometry'
import { bronze, ink, iron, rubber, signs, weathered } from '../finishing/outline.ts'
import { stain, type Plant } from './wood.ts'

const base=metal.carbon(0x2e3536),boot=metal.elastic(0x262a2a)
const zinc=metal.satin(0x8d9593),pewter=metal.turned(0x90948f)
const liner=metal.enamel(0x426064),salt=metal.ceramic(0x8d9e9a)
const brick=metal.grit(0x865e41),oxide=metal.enamel(0x704733)
const rubberwood=metal.grit(0x624b38),stone=metal.grit(0x68645b)
const mid=1.294
const line=(y:number)=>-.305-(y-.55)*.167

type Section=[z:number,y:number][]

// Extrude across the seat. The die is a convex outline in the side view.
// The narrow edge of a folded part is mill finish, the return is shaded.
function press(p:Plant,m:Coating,x:number,w:number,profile:Section,end=m){
  const t=p.bed.g
  const side=(s:number):V[]=>profile.map(([z,y])=>[x+s*w*.5,y,z])
  const l=side(-1),r=side(1)
  const h=l.reduce((v,q)=>v+q[1],0)/l.length
  const d=l.reduce((v,q)=>v+q[2],0)/l.length
  t.face(l,end,[-1,0,0])
  t.face(r,end,[1,0,0])
  for(let j=0;j<l.length;j++){
    const i=(j+1)%l.length
    const n:V=[0,l[i][1]+l[j][1]-2*h,l[i][2]+l[j][2]-2*d]
    t.face([l[j],r[j],r[i],l[i]],m,n)
  }
}

// A complete compressible shoe, in contact with grade. The cast fins
// above it are open at the edges, so an oblique view reads through them.
function foot(p:Plant,x:number,hand:number){
  const {level,bed:{bar,ice,dust,g}}=p
  const frame=ice?liner:dust?oxide:iron
  const fine=level===2
  bar(boot,x,.029,-.046,.232,.058,.633)
  if(level){
    press(p,ice?zinc:dust?iron:stone,x,.215,[[-.347,.048],[.254,.048],[.234,.092],[-.336,.092]])
  }
  const low=level?.071:.046
  if(!level){
    // At range the web and its head are one continuous casting.
    press(p,frame,x,.165,[[-.236,low],[.176,low],[.337,.447],[-.383,.447]])
  }else if(ice){
    press(p,liner,x,.136,[[-.241,low],[-.137,low],[-.063,.384],[-.311,.384]],base)
    press(p,iron,x,.114,[[.038,low],[.135,low],[.249,.373],[.083,.373]],liner)
  }else if(dust){
    // Two replaceable blades carry the load. No enclosed volume for sand.
    for(const s of signs){
      press(p,s>0?oxide:base,x,.092,[[s*.036,low],[s*.154,low],[s*.298,.383],[s*.204,.383]])
    }
  }else {
    press(p,stone,x,.161,[[-.319,low],[-.039,low],[.074,.329],[.048,.388],[-.169,.388]])
    press(p,iron,x,.091,[[.103,low],[.167,low],[.298,.375],[.236,.375]])
  }
  // The rear spindle picks up the seat carriage below the slats.
  const back=(h:number)=>line(h)-.081
  press(p,frame,x,.093,[[back(.344)-.042,.344],[back(.344)+.042,.344],
    [back(.984)+.042,.984],[back(.984)-.042,.984]])
  if(level)press(p,frame,x,.176,[[-.425,.361],[.259,.353],[.389,.411],[.389,.449],[-.425,.449]],base)
  if(!fine)return
  // Recessed access from the outside of each assembly. The front and
  // rear outboard bolts are accessible with the seat still in place.
  for(const z of [-.271,.211]){
    const u=x+hand*.082
    g.pipe(pewter,[u,.076,z],[u,.107,z],.018,6)
  }
  const u=x+hand*(ice?.069:dust?.046:.08)
  const z=ice?-.169:dust?.166:-.082
  g.pipe(ink,[u-.021*hand,.213,z],[u+.012*hand,.213,z],.048,10)
  g.pipe(pewter,[u+.007*hand,.213,z],[u+.017*hand,.213,z],.026,6)
  bar(boot,x,.345,-.12,.169,.036,.445)
  // Replaceable isolator either side of the spindle.
  bar(ink,x,.523,line(.523)-.084,.102,.048,.093)
  bar(zinc,x,.543,line(.543)-.083,.115,.019,.101)
}

// Hand clearance is uninterrupted from the inward end of one grip to
// the next. A forged shoe runs down to the same rail that holds the pad.
function arm(p:Plant,x:number,hand:number){
  if(!p.level)return
  const {bed:{g,ice,dust,bar,wood}}=p
  const body=ice?liner:dust?iron:bronze
  const h=ice?.676:dust?.643:.654
  const z=dust?.231:ice?.265:.283
  const start=dust?.092:ice?.193:.226
  press(p,body,x,.066,[[start,.422],[start+.074,.422],[z+.005,h-.059],
    [z-.015,h-.029],[z-.113,h-.029]])
  press(p,body,x,.072,[[-.396,h-.057],[z-.006,h-.057],[z-.037,h],[-.396,h]])
  if(p.level<2)return
  const top=ice?boot:dust?oxide:wood
  press(p,top,x,.088,[[-.234,h-.018],[z-.042,h-.018],[z-.055,h+.012],
    [z-.074,h+.022],[-.201,h+.022],[-.234,h+.012]],ice?iron:top)
  // The socket shrouds the drilled ends of the seating extrusions.
  bar(ice?base:rubber,x,.499,start+.033,.087,.037,.107)
  const n=x+hand*.029
  g.pipe(ice?zinc:dust?bronze:iron,[n,h-.079,z-.043],[n+hand*.014,h-.079,z-.043],.023,8)
  bar(ice?zinc:dust?iron:weathered,x,h-.022,-.322,.108,.076,.069)
}

// Narrow individual returns are visible past the frame, especially from
// the road. Copper is an open vented ladder. Range has an oiled rail over
// dressed timber. The cold-weather back is a continuous draught shield.
function back(p:Plant){
  const {variant,level,bed:{ice,dust,wood,bar,g}}=p
  const m=ice?salt:dust?brick:wood
  const n=!level?1:ice?1:dust?(variant?5:4):(variant?2:3)
  const lo=ice?.562:dust?.581:.593,hi=ice?.954:dust?.928:.958
  const pitch=(hi-lo)/n
  for(let j=0;j<n;j++){
    const a=lo+j*pitch,b=a+pitch-(n===1?0:dust?.028:.018)
    const d=dust?.054:ice?.078:.071
    const q=level===2?.009:0
    const rim:Section=[[line(a)-d,a],[line(a),a],[line(b),b-q]]
    if(q)rim.push([line(b)-q,b])
    rim.push([line(b)-d,b])
    press(p,stain(m,1-j*.038-variant*.037),mid,1.861,rim,ice?liner:dust?oxide:rubberwood)
  }
  if(!level)return
  // A recessed rear spine on Frost links the back uprights and hides
  // the deck fixings. The other frames leave a clear view through the slats.
  if(ice)bar(base,mid,.782,line(.782)-.101,1.653,.079,.087)
  const hat=ice?liner:dust?iron:bronze
  const z=line(hi)-.047
  press(p,hat,mid,1.792,[[z-.053,hi-.021],[z+.037,hi-.021],[z+.047,hi+.015],[z-.097,hi+.036]])
  if(level!==2)return
  for(const s of signs){
    const x=mid+s*.726
    const y=hi-pitch*.51
    g.pipe(dust?bronze:zinc,[x,y,line(y)-.018],[x,y,line(y)+.012],.013,7)
    if(ice) {
      // Two insulated edges and a repairable strip of wear moulding.
      bar(base,x,.774,line(.774)-.122,.151,.124,.048)
      bar(zinc,x,.794,line(.794)-.15,.112,.069,.023)
    }
  }
  if(ice){
    const u=variant?.713:.663
    press(p,liner,mid,1.786,[[line(u)-.023,u],[line(u)+.018,u],
      [line(u+.043)+.013,u+.043],[line(u+.043)-.016,u+.043]])
    press(p,ink,mid,1.725,[[line(u)-.027,u-.039],[line(u)+.001,u-.039],
      [line(u)+.013,u+.011],[line(u)-.025,u+.011]])
  }else{
    bar(ink,mid,.729,line(.729)-.127,1.531,.052,.047)
  }
}

// Slats have a consistent, measurable top plane at the public seat
// socket. A little space between lengths is left open for rain and grit.
function pad(p:Plant){
  const {variant,level,bed:{bar,ice,dust,wood,g,heatedFloor}}=p
  const fine=level===2
  const skin=ice?liner:dust?brick:wood
  const colour=ice?base:dust?oxide:rubberwood
  const n=!level?1:ice?(variant?3:2):dust?(variant?6:5):(variant?5:4)
  const spacing=ice?.641/n:.733/n
  const rear=ice?-.302:-.341
  for(let j=0;j<n;j++){
    const lo=rear+spacing*j
    const hi=lo+spacing-(level?(ice?.018:dust?.023:.013):0)
    const y=.4915
    const seat:Section=fine?
      [[lo,.437],[hi-.015,.437],[hi,.452],[hi,y-.009],[hi-.009,y],[lo+.007,y],[lo,y-.007]]:
      [[lo,.437],[hi,.437],[hi,y],[lo,y]]
    const m=stain(skin,1.055-.029*j-.043*variant)
    if(ice){
      // The warmed part stops before each arm. The two unwarmed end
      // caps and front return take powder normally, including at L0.
      heatedFloor(()=>press(p,m,mid,1.334,seat,colour))
      for(const sign of signs) {
        press(p,salt,mid+sign*.783,.211,seat,base)
      }
    }else press(p,m,mid,1.859,seat,colour)
  }
  if(!level)return
  const nose=ice?.357:.395
  if(ice)press(p,salt,mid,1.827,[[.318,.431],[.402,.431],[.402,.463],[.38,.483],[.327,.483]])
  // A stiff front hem with a real dark break over the crash strip.
  press(p,ink,mid,1.842,[[.252,.379],[.364,.379],[.387,.418],[.369,.442],[.252,.442]])
  if(!fine)return
  for(const s of signs){
    const end=mid+s*.839
    const n=variant?.751:.777
    const face=ice?zinc:dust?iron:bronze
    // An extruded channel, its wear face and two return caps. The centre
    // joint stays open so the front line reads as two replaceable lengths.
    bar(face,mid+s*.42,.405,.377,.789,.048,.047)
    bar(ice?liner:dust?oxide:wood,mid+s*.439,.411,.401,n-.056,.018,.012)
    bar(rubber,end,.432,nose-.051,.074,.068,.164)
    const h=mid+s*.77
    g.pipe(pewter,[h,.406,.393],[h,.406,.416],.011,6)
  }
  if(ice){
    // Feedthrough under the centre pair. Heat runs in the extrusions,
    // never in the feet, planter, surrounding paving or back panel.
    g.pipe(boot,[.261,.276,-.174],[1.386,.276,-.174],.033,8)
    bar(base,1.343,.348,-.179,.155,.193,.144)
    bar(iron,1.328,.281,-.094,.127,.052,.043)
    for(const q of [.844,1.061])
      bar(zinc,q,.313,-.17,.037,.132,.087)
  }else{
    for(const sign of signs){
      const u=mid+sign*.853
      g.pipe(iron,[u,.467,.218],[u,.492,.218],.012,6)
      g.pipe(iron,[u,.468,-.088],[u,.493,-.088],.012,6)
    }
  }
}

export function seating(p:Plant){
  const {level,bed:{bar,ice,dust}}=p
  bar(ice?liner:dust?oxide:iron,.389,.286,-.081,.321,.138,.364)
  for(const s of signs){
    const x=mid+s*.726
    foot(p,x,s)
    arm(p,x,s)
  }
  if(level){
    if(ice)bar(iron,mid,.302,-.181,1.476,.144,.142)
    else if(dust)bar(base,mid,.235,-.183,1.513,.071,.102)
    else bar(ink,mid,.293,-.086,1.494,.137,.117)
  }
  pad(p)
  back(p)
}
