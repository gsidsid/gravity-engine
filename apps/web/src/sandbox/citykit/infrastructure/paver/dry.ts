/** The exposed valley motor breathes above the awning. One side of the
 * roll cage opens to the step ladder. An empty sling seat, foot controls
 * and a pair of independent drive levers define its operating station. */
import { type V, Z, add, mul, unit } from '../../../vessel/geometry.ts'
import { type Stock, front, gasket, line, signs, oil, upright } from '../stock.ts'
import {
  bearing, bezel, bolt, braid, bronzePatina, clip, cubic, ferrule, grease, indicator,
  iron, number, pinhead, scuff, slip, stamp, table, tag, zinc,
} from '../precision.ts'
import { basalt, felt, membrane, rawhide } from '../skins.ts'

function diesel(a:Stock) {
  const {g,m,fine}=a
  const x=-.872
  g.box(m.frame,[x,1.349,-.816],[.856,.171,1.689],.036)
  g.pipe(iron,[x,1.463,-1.642],[x,1.463,.049],.192,14)
  for (const s of signs) {
    const r=unit([.467*s,1,0]), v:V=[r[1],-r[0],0]
    for(let j=0;j<4;j++) {
      const z=-1.343+j*.338,p: V=[x+.111*s,1.449,z], q=add(p,mul(r,.417))
      g.pipe(m.inlay,p,q,.148,fine?12:6)
      g.box(m.panel,add(q,mul(r,.011)),[.303,.119,.271],fine?.021:0,[v,r,Z])
      if(fine)g.box(zinc,add(q,mul(r,.071)),[.231,.041,.194],.009,[v,r,Z])
      if(!fine)g.pipe(bronzePatina,q,[x+s*.437,1.556,z],.041,6)
      if(fine) {
        for(let k=0;k<4;k++){
          const center=add(p,mul(r,.152+k*.052))
          g.pipe(scuff,center,add(center,mul(r,.021)),.166,10)
        }
        const out:V=[x+s*.543,1.611,z+.043]
        line(a,bronzePatina,[q,add(q,[s*.22,.138,.012]),out,[x+s*.374,1.586,z+.124]],.032,.068)
        ferrule(a,q,r,.033)
        braid(a,cubic([x+.019*s,1.964,z],[x+.111*s,2.097,z],[q[0],2.13,z],add(q,mul(r,.089))),.016)
        pinhead(a,add(q,mul(r,.094)),[r,v,[0,0,-1]],.026)
      }
    }
    g.pipe(iron,[x+s*.437,1.556,-1.571],[x+s*.437,1.556,-.127],.086,10)
  }
  g.box(m.trim,[x,1.921,-.87],[.231,.124,1.63],.021)
  const c:V=[x,1.674,.084]
  g.turn(m.frame,c,[[-.206,0],[-.141,.238],[-.095,.262],[.011,.253],[.038,.124],[.039,0]],16,front)
  if(fine)bearing(a,add(c,[0,0,.041]),front,.124,m.trim)
  for (const s of signs) {
    const q=add(c,[s*.272,-.018,-.068])
    g.band(iron,q,-.146,.061,.092,0,fine?.01:0,fine?12:8,front)
    g.pipe(m.accent,q,add(q,[0,0,.091]),.067,10)
    g.pipe(slip,add(q,[0,0,.074]),add(q,[0,0,.121]),.033,6)
    if(fine)g.beam(gasket,add(c,[0,.174,.008]),add(q,[s*.016,.061,.047]),.039,.038)
  }
  // A gooseneck carries the intake upwind of the cylinders. The eccentric
  // lipped bowl spins grit out of the air stream before the dry filter.
  line(a,m.inlay,[[x,1.74,-1.349],[x,2.241,-1.349],[x,2.241,-1.926],[-1.103,2.241,-1.926],[-1.103,2.691,-1.926]],.084,.088)
  const bowl: V=[-1.103,0,-1.926]
  g.turn(m.panel,bowl,[[2.513,.061],[2.647,.166],[2.784,.17],[2.84,.128],[2.878,.244],[2.969,.216],[2.982,0]],fine?22:10,upright)
  if(fine)g.band(zinc,bowl,2.787,2.817,.192,.123,0,16,upright)
  if (fine) {
    for(let j=0;j<14;j++){
      const t=2*Math.PI*j/14
      const p: V=[bowl[0]+.172*Math.cos(t),2.687,bowl[2]+.172*Math.sin(t)]
      g.beam(m.trim,p,add(p,[-.018*Math.sin(t),.097,.018*Math.cos(t)]),.017,.017)
    }
    g.box(iron,[x,1.966,-.414],[.316,.118,.276],.029)
    tag(a,[x,2.027,-.414],table,.173,'pressure')
    g.pipe(scuff,[-1.361,1.309,-1.613],[-1.059,2.471,-1.924],.026,10)
  }
}

function cage(a:Stock) {
  const {g,m,fine}=a
  const x=.411
  stamp(a,m.inlay,[x,1.368,-.794],table,clip(1.36,2.023,.125),.227,.019)
  for (const s of signs) {
    const p=x+s*.641
    line(a,m.frame,[[p,1.311,-1.648],[p,2.93,-1.716],[p,2.93,-.198],[p,2.607,.087],[p,1.353,.239]],.051,.12)
    g.beam(m.trim,[p,1.331,-1.554],[p,2.855,-1.046],.051,.054)
    g.box(m.inlay,[p,1.411,-.222],[.073,.163,.928],.021)
    g.pipe(m.trim,[p,1.567,-1.56],[p,1.567,-.893],.036,10)
    if(fine) {
      for(const z of [-1.551,-.386])g.pipe(zinc,[p,2.93,z],[p,3.192,z],.042,8)
      for(const z of [-1.586,-.294])g.box(m.accent,[p,2.929,z],[.124,.131,.097],.014)
      g.pipe(m.accent,[p,1.893,.161],[p,2.127,.142],.061,12)
    }
  }
  for (const z of [-1.68,-.26])g.pipe(iron,[x-.651,2.914,z],[x+.651,2.914,z],.053,10)
  for(const s of signs)g.beam(m.trim,[x+.609*s,1.427,-1.608],[x-.607*s,2.839,-1.689],.043,.061)
  g.box(m.frame,[x,1.677,.108],[1.192,.459,.202],.063)
  g.box(m.trim,[x,1.894,.103],[1.317,.088,.29],.021)
  // A shallow sand shield terminates below the clear sightline.
  g.loft(m.glass,[[-.592,.149,.019,.008],[.592,.149,.019,.008]],[x,2.023,.124])
  g.pipe(m.trim,[x-.59,2.176,.127],[x+.59,2.176,.127],.018,8)
  for(const s of signs)g.pipe(scuff,[x+.577*s,2.148,.125],[x+.641*s,2.115,.157],.019,8)
  if(fine) {
    number(a,'A21',[x,1.69,.209],front,.128)
    for (const s of signs) {
      const hub:V=[x+s*.397,1.711,.209]
      bezel(a,add(hub,[0,0,.019]),front,.195,.207,.039,.041,.018,iron,grease)
      for(const r of signs)
        g.pipe(r<0?indicator:m.signal,add(hub,[.041*r,0,-.007]),add(hub,[.041*r,0,.029]),.027,10)
    }
  }
}

function seat(a:Stock) {
  const {g,m,fine}=a,x=.374
  if(!fine){
    g.box(iron,[x,1.491,-.947],[.352,.361,.451])
    g.box(felt,[x,1.687,-.946],[.627,.179,.676])
    g.beam(rawhide,[x,1.686,-1.181],[x,2.424,-1.337],.108,.644)
    for(const s of signs)g.beam(m.frame,[x+.288*s,1.978,-1.251],[x+.351*s,1.977,-.503],.069,.066)
    return
  }
  g.pipe(iron,[x,1.317,-.947],[x,1.647,-.947],.183,12)
  g.box(m.frame,[x,1.642,-.967],[.618,.104,.662],.027)
  for(let i=0;i<3;i++)
    g.box(i===0?felt:rawhide,[x,1.722,-1.171+i*.215],[.589,.113,.207],.039)
  for (const s of signs) {
    const u=x+.293*s
    line(a,scuff,[[u,1.614,-1.164],[u,2.387,-1.384],[u,2.433,-1.157]],.037,.101)
    line(a,iron,[[u,1.628,-1.154],[u+s*.104,1.995,-1.078],[u+s*.104,1.982,-.486],[u+s*.085,1.411,-.489]],.026,.107)
    g.box(basalt,[u+s*.104,2.008,-.851],[.168,.101,.451],.032)
    const ctrl: V=[u+s*.104,2.09,-.563]
    g.pipe(slip,add(ctrl,[0,-.151,-.058]),add(ctrl,[0,.129,.027]),.019,8)
    g.pipe(gasket,ctrl,add(ctrl,[0,.149,.044]),.036,8)
    g.pipe(m.accent,add(ctrl,[0,.14,.041]),add(ctrl,[0,.159,.049]),.029,8)
    if(fine) {
      const p:V=[x+s*.193,1.453,-.258]
      g.box(m.trim,p,[.158,.028,.176],.01)
      g.beam(iron,[p[0],1.343,-.248],p,.048,.046)
      for(let j=0;j<5;j++)g.box(oil,add(p,[0,.019,j*.031-.063]),[.147,.017,.018])
      bolt(a,[p[0],1.468,p[2]+.066],table,.011)
    }
  }
  const back=(u:number,v:number):V=>[x+(u-.5)*.61,1.719+v*.641,-1.183-v*.182+.052*Math.cos(u*2*Math.PI)]
  membrane(a,back,Z,fine?10:4,3,.065,rawhide,felt)
  for(const s of signs)g.pipe(slip,[x+s*.166,2.252,-1.333],[x+s*.166,2.421,-1.231],.018,8)
  g.box(felt,[x,2.412,-1.236],[.469,.147,.168],.041)
  if(fine)for (const j of [0,1,2,3])
    g.pipe(iron,[x-.289,1.801+j*.156,-1.162-j*.044],[x+.289,1.801+j*.156,-1.162-j*.044],.009,6)
}

export function dryCab(a:Stock) {
  diesel(a)
  cage(a)
  seat(a)
}
