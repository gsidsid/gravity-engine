import { bleed,fretting } from './yardwear.ts'
import { type Axes, type Coating, type V, tau, X, Y, Z } from '../../vessel/geometry'
import { type Yard, pair, rubber } from './coachwork.ts'
import {
  at, brass, burnish, cast, charcoal, clock, code, dark, die, dull, gun, ivory, mix,
  nickel, oxide, radium, ram, rect, rivet, screw, shade, side, steel, top, type XY,
} from './machining.ts'


// A rain trough, inner seam and rolled lip share a sweep. The radii below
// describe the underside, knuckle and crown relative to the tyre spindle.
function fender(a:Yard,p:V,h:number) {
  const {g,m}=a
  const half=h+.024
  const f=(m:Coating,lo:number,hi:number,profile:XY[],n:number)=>{
    const points=(t:number)=>profile.map(([x,r]):V=>[x,p[1]+r*Math.cos(t),p[2]+r*Math.sin(t)])
    let last=points(lo)
    g.face(last,m,[0,Math.sin(lo),-Math.cos(lo)])
    for(let j=1;j<=n;j++) {
      const t=lo+(hi-lo)*j/n, row=points(t), prev=t-(hi-lo)/n
      for(let i=0;i<row.length;i++) {
        const k=(i+1)%row.length
        const x=profile[k][0]-profile[i][0], r=profile[k][1]-profile[i][1], d=Math.hypot(x,r)
        const normal=(u:number):V=>[-r/d,x*Math.cos(u)/d,x*Math.sin(u)/d]
        const n1=normal(prev),n2=normal(t)
        g.face([last[i],last[k],row[k],row[i]],m,n1,[n1,n1,n2,n2])
      }
      last=row
    }
    g.face(last,m,[0,-Math.sin(hi),Math.cos(hi)])
  }
  const rear=-1.61, front=1.176
  const finish=m.panel
  f(dark,rear-.072,front+.04,[[-half+.004,.383],[half-.004,.383],[half-.003,.373],[-half+.003,.373]],32)
  // A central crown with side stampings and an exposed sacrificial rail.
  f(finish,rear,front,[[-half,.378],[-half+.007,.389],[-half+.024,.397],
    [half-.024,.397],[half-.007,.389],[half,.378]],40)
  for(const s of pair) {
    const x=s*(half-.012)
    f(mix(m.trim,nickel,.45),rear+.033,front-.031,[
      [x-.005,.387],[x-.003,.394],[x+.003,.394],[x+.005,.387],
    ],32)
    for(let j=0;j<6;j++) {
      const t=rear+.146+(front-rear-.292)*j/5,c=Math.cos(t),d=Math.sin(t)
      const b:Axes=[[0,c,d],X,[0,d,-c]]
      const base=at(p,b,s*(half-.034),0,.396)
      rivet(a,base,b,.0054,steel)
    }
  }
  // The outer band stops short of the two riveted overlap plates.
  f(m.inlay,rear+.153,front-.183,[[-.022,.396],[-.021,.3984],[.021,.3984],[.022,.396]],35)
  for(const t of [rear+.061,front-.064]) {
    const c=Math.cos(t),d=Math.sin(t)
    const b:Axes=[[0,c,d],X,[0,d,-c]], o=at(p,b,0,0,.401)
    die(a,cast,o,b,rect(half*1.69,.038),.01,.007,2)
    for(const s of pair)screw(a,at(o,b,s*(half*.69),0),b,.011)
    die(a,t<0?m.accent:m.trim,at(o,b,0,0,.001),b,rect(half*.811,.012),.002,.002,1)
  }
}

function motor(a:Yard,p:V,h:number,s:number) {
  const {g,m}=a
  const b=side(s)
  const o=at(p,b,0,0,.208), neck=h*.912-.208
  g.turn(gun,o,[[neck,0],[neck,.059],[neck+.003,.067],[-.059,.071],[-.04,.098],[-.009,.102],[-.009,0]],36,b)
  g.turn(mix(m.frame,shade,.38),o,[[-.061,.069],[-.058,.083],[-.039,.126],[-.023,.136],
    [-.006,.136],[.002,.128],[.002,.115],[-.009,.111]],48,b)
  g.turn(nickel,o,[[-.014,.133],[-.009,.137],[-.006,.1375],[-.004,.135]],48,b)
  g.turn(dark,o,[[-.003,.121],[.005,.122],[.008,.119],[.008,.104],[-.027,.104]],48,b)
  // Eight bolts retain the removable stator housing over the reducer.
  g.turn(s>0?m.panel:cast,o,[[.003,.113],[.012,.113],[.018,.106],[.018,.097],
    [.013,.092],[.009,.092],[.009,.074],[.021,.066],[.024,.061],[.024,0]],44,b)
  for(let j=0;j<8;j++) {
    const angle=tau*(j+.5)/8, face=clock(b,angle)
    const land=at(o,face,.104,0,.0175)
    screw(a,land,face,.0124)
    if(j%2===1) {
      const arm=at(o,face,.125,0,.0014)
      g.box(j===1?m.accent:steel,arm,[.005,.012,.019],.0016,face)
    }
  }
  g.band(shade,o,.003,.011,.093,.074,0,40,b)
  const count=24
  for(let j=0;j<count;j++) {
    const br=clock(b,tau*(j+.38)/count)
    const c=at(o,br,.083,0,.013)
    g.box(steel,c,[.007,.022,.008],.0012,clock(br,s*.328))
  }
  g.turn(steel,o,[[.023,.059],[.026,.058],[.03,.052],[.03,.039],[.024,.036]],32,b)
  g.turn(nickel,o,[[.023,.04],[.028,.041],[.033,.034],[.033,.025],[.028,.022]],32,b)
  g.turn(dark,o,[[.021,0],[.021,.023],[.03,.027],[.031,.025],[.031,0]],12,b,0,tau,true)
  g.turn(brass,o,[[.028,.017],[.032,.0174],[.034,.015],[.034,0]],6,b,0,tau,true)
  g.turn(gun,o,[[.033,.009],[.0345,.009],[.035,0]],6,b,0,tau,true)
  for(const d of pair) {
    const br=clock(b,d*.48)
    g.box(d===s?radium:oxide,at(o,br,0,-.045,.029),[.0036,.017,.004],.0008,br)
  }
}

function keel(a:Yard,s:number) {
  const {g,m}=a
  const b=side(s)
  // The main leg is a hollow fork with an external removable battery
  // cartridge. Leave a clear route under the heel for the parking arm.
  const piece=(x:number,stock:Coating,profile:XY[],depth:number,round:number,step=3)=>
    die(a,stock,[x*s,0,0],b,profile.map(([z,y])=>[-s*z,y]),depth,round,step)
  piece(.179,cast,[[-.155,.316],[.019,.32],[.041,.503],[-.007,.746],
    [-.048,.787],[-.147,.781],[-.193,.706],[-.188,.492]],.034,.024)
  piece(.194,gun,[[-.175,.477],[.019,.476],[-.021,.718],[-.071,.769],[-.155,.753],[-.185,.683]],.021,.016)
  piece(.211,m.seam,[[-.164,.493],[.009,.493],[-.032,.708],[-.076,.754],[-.157,.738],[-.178,.678]],.025,.015)
  piece(.217,m.panel,[[-.153,.499],[.002,.499],[-.041,.701],[-.082,.741],[-.151,.729],[-.172,.673]],.014,.014,5)
  // Die-cut enamel number field, service catch and charge window.
  piece(.219,shade,[[-.16,.618],[-.029,.621],[-.043,.693],[-.137,.713],[-.158,.686]],.004,.007)
  code(a,[.219*s,.659,-.094],b,s===1?'C12':'R31',.034,ivory)
  for (const [z,y] of [[-.135,.518],[-.016,.516],[-.142,.713],[-.062,.701]]) {
    screw(a,[.217*s,y,z],b,.0116)
  }
  const window:V=[.221*s,.584,-.089]
  die(a,dark,window,b,rect(.105,.027),.009,.006,3)
  for(let j=0;j<9;j++)g.box(j<5?m.signal:steel,at(window,b,(j-4)*.01,0,.0007),[.002,.006,.011],0,b)
  die(a,nickel,[.221*s,.545,-.103],b,rect(.059,.017),.008,.005,3)
  g.box(shade,[.223*s,.545,-.104],[.0046,.007,.039],.0016)
  fretting(a,[.217*s,.684,-.153],clock(b,Math.PI*.5),.047,.003,4,114)
  fretting(a,[.217*s,.505,-.091],b,.092,.004,7,38)
  bleed(a,[.217*s,.692,-.058],b,.047,.008,39)
  // A fast-release carriage. The two dovetails are exposed when the cell
  // is pulled upwards, and the main bus enters under the rotor guard.
  for(const d of pair) {
    const z=d<0?-.166:-.001
    const v:V=[s*.19,.48,z], e:V=[s*.19,.683,z-.02]
    g.beam(d<0?m.trim:nickel,v,e,.023,.014,.004)
  }
  // The wide desert tyre must clear both brace and return tube under load.
  const attach=.111
  const stanchion:V=[s*.161,.746,-.135], saddle:V=[s*attach,.618,-.333]
  g.beam(gun,stanchion,saddle,.047,.033,.006)
  g.pipe(steel,[s*(attach-.039),.618,-.333],[s*(attach+.024),.618,-.333],.016,14)
  screw(a,[s*(attach+.024),.618,-.333],b,.018)
  a.tube(steel,[[s*.163,.692,-.171],[s*.167,.654,-.297],
    [s*.168,.467,-.366],[s*.123,.434,-.351]],.012,.047)
  ram(a,[s*.155,.389,-.146],[s*.164,.68,-.272],.026,m.frame)
  // Outer quick-connect fitting and strain relief with a loop, clear of
  // the spring and the wheel. Lugs seat into the body below the cartridge.
  a.tube(dark,[[s*.178,.437,-.145],[s*.214,.478,-.225],[s*.216,.535,-.255],
    [s*.214,.573,-.202],[s*.179,.572,-.159]],.0075,.023)
  g.pipe(nickel,[s*.178,.573,-.165],[s*.206,.573,-.193],.014,10)
  // A formed steel rack protects the exposed damper on cobbled grades.
  a.tube(m.trim,[[s*.18,.454,-.159],[s*.188,.51,-.266],[s*.188,.642,-.301],
    [s*.181,.719,-.176]],.009,.024)
  g.box(charcoal,[s*.183,.58,-.287],[.031,.083,.043],.011)
  g.box(oxide,[s*.199,.582,-.288],[.005,.043,.028],.0018)
}

function pedal(a:Yard,s:number) {
  const {g,m}=a, p:V=[s*.293,.197,.121], b=side(s)
  // A splined hinge carries the running board. Six voids between the
  // pressed bars drain to the street instead of filling the tread with dirt.
  const angle=(z:number):V=>[s*.226,.199,z]
  g.beam(m.frame,[s*.177,.319,-.01],[s*.226,.183,.086],.069,.046,.013)
  g.pipe(nickel,angle(-.009),angle(.244),.016,16)
  for(let j=0;j<4;j++) {
    const c=angle(.019+.064*j)
    g.band(j%2===1?gun:cast,c,-.029,.028,.025,.015,.002,12,[Z,X,Y])
  }
  const outline:XY[]=[[-.066,-.137],[-.041,-.172],[.044,-.171],[.079,-.142],[.076,.114],[.047,.163],[-.064,.163]]
  die(a,m.frame,p,top,outline.map(([x,y])=>[x*s,y]),.029,.012,4)
  die(a,cast,at(p,top,0,0,.005),top,rect(.114,.277),.009,.013,4)
  for(let j=-3;j<=3;j++) {
    const c=at(p,top,0,j*.039,.012)
    die(a,charcoal,c,top,rect(.109,.026),.011,.0058,2)
    for(let k=-3;k<=3;k++) {
      const u=at(c,top,k*.014,0,.0006)
      g.box(j===2?dull:rubber,u,[.0027,.009,.017],0,clock(top,s*.29))
    }
  }
  for(const d of pair) {
    const v=at(p,top,-s*.036,d*.151,.001)
    screw(a,v,top,.011)
  }
  fretting(a,at(p,top,.028,.117,.012),top,.049,.003,5,70)
  die(a,shade,[s*.37,.182,.128],b,rect(.111,.022),.011,.006,2)
  for(let i=0;i<5;i++)g.box(m.accent,[.37*s,.182,.09+i*.019],[.003,.012,.014],0,b)
}

function support(a:Yard,s:number) {
  const {g,m}=a, x=.311*s
  const c:V=[x,.069,-.282], b=side(s)
  const anchor:V=[s*.209,.329,-.16], end:V=[x,.083,-.266]
  ram(a,anchor,end,.024,m.panel)
  g.pipe(steel,[s*.175,.329,-.16],[s*.235,.329,-.16],.034,18)
  screw(a,[.235*s,.329,-.16],b,.026)
  const h=.028
  g.turn(dark,c,[[-h,.046],[-h,.057],[-h*.8,.066],[-h*.4,.069],
    [h*.4,.069],[h*.8,.066],[h,.057],[h,.046],[-h,.046]],24)
  g.band(steel,c,-h*.926,h*.926,.048,.015,.003,18)
  g.band(m.trim,c,-h,h,.038,.027,.002,18)
  for(let j=0;j<8;j++) {
    const u=clock(b,tau*j/8)
    rivet(a,at(c,u,.023,0,h*.917),u,.0037,gun)
  }
  g.pipe(burnish,[x-h-.013,.069,-.282],[x+h+.013,.069,-.282],.0156,12)
  for(const d of pair)
    g.beam(cast,[x,.134,-.246],[x+d*(h+.006),.069,-.282],.018,.014,.003)
  g.pipe(shade,[x-.026,.131,-.246],[x+.026,.131,-.246],.021,12)
  g.band(gun,c,.036,.052,.012,0,.002,8,b)
  screw(a,at(c,b,0,0,.052),b,.015)
}

export function drive(a:Yard,p:V,_r:number,h:number) {
  fender(a,p,h)
  for(const s of pair) {
    keel(a,s)
    motor(a,p,h,s)
    support(a,s)
    pedal(a,s)
  }
}
