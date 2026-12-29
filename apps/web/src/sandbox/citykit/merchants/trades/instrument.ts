import { aluminium, cream, pool, taskLamp } from './watchTask'
import { circuitFeed } from './circuitFeed'
import { charging } from './watchCell'
import { benchKit } from './stockOptic'
import { metal } from '../../../port/metalwork'
import {
  type Rig, ahead, bench, bronze, chalk, ebony, edge, ember, glass, gun, linen, milk, nickel, oak, oil, pair, pearl, putty, seal, soot, steel, up, warm, zinc,
} from './kit'

const inlay=metal.ceramic(0xe7d9b8),blue=metal.enamel(0x203348),bakelite=metal.carbon(0x302022)
const lacquer=metal.enamel(0x713e33),blueGlass=metal.glass(0x204675)
const tau=Math.PI*2

// Three neighbouring workshops share a narrow sales window. At the
// repair bench a loupe can be brought over a workpiece on either hand.
function inspection(b:Rig,x:number,z:number){
  const {box,rod,at,fine,t,ice}=b
  bench(b,x,z,1.173,.966,.471,b.p.m.business==='keys'?ebony:steel)
  box(oil,x,.969,z,.918,.012,.369)
  const u=x-.422
  rod(steel,[u,.967,z],[u,1.075,z],.067,11,.049)
  const a=at(u,1.051,z)
  const q=at(x-.527,1.437,z-.052),s=at(x-.127,1.521,z-.031)
  for(const end of [a,s])t.beam(steel,end,q,.041,.037)
  for(const c of [a,q,s])t.pipe(nickel,c,[c[0],c[1],c[2]+.044],.041,fine?12:6)
  const y=1.505,v=x-.017
  t.band(ice?nickel:bronze,at(v,y,z-.012),-.025,.027,.121,.089,fine?.005:0,fine?18:10,up)
  rod(glass,[v,y-.005,z-.012],[v,y+.008,z-.012],.092,16)
  t.band(milk,at(v,y,z-.012),-.031,-.019,.114,.097,0,16,up)
  // Open case for the part under inspection, hinge and latch on opposite edges.
  box(bakelite,v,.996,z,.286,.049,.218,.018)
  box(steel,v,1.091,z-.094,.296,.193,.027,.012)
  box(inlay,v,1.091,z-.075,.249,.156,.018)
  box(bronze,v,1.004,z+.109,.054,.021,.014)
  t.band(nickel,at(v,1.019,z+.014),-.005,.024,.078,.056,0,19,up)
  rod(blueGlass,[v,1.018,z+.014],[v,1.039,z+.014],.057,17)
  if(!fine)return
  for(const s of pair){
    box(chalk,x+.331+s*.033,.984,z-.01,.018,.027,.254,.004)
    rod(steel,[x+.331+s*.033,.983,z+.096],[x+.331+s*.01,.977,z+.173],.009,8,.003)
  }
}

function wheel(b:Rig,x:number,y:number,z:number,r:number,count:number,phase:number){
  const {t,at,rod,fine}=b
  rod(gun,[x,y,.143],[x,y,z+.027],r*.195,9)
  t.band(bronze,at(x,y,z),-.016,.014,r,r*.883,.002,fine?24:12,ahead)
  for(let i=0;i<5;i++){
    const a=tau*i/5
    rod(bronze,[x+.14*r*Math.cos(a),y+.14*r*Math.sin(a),z],
      [x+.932*r*Math.cos(a),y+.932*r*Math.sin(a),z],.015,7,.011)
  }
  if(!fine)return
  rod(nickel,[x,y,z+.016],[x,y,z+.047],r*.113,7)
  for(let i=0;i<count;i++){
    const a=phase+tau*i/count
    const radial=(k:number)=>at(x+r*k*Math.cos(a),y+r*k*Math.sin(a),z)
    t.beam(bronze,radial(.971),radial(1+.018/r),.022,.023)
  }
}

// Regulator, open escapement, pendulum behind the frame. The hand
// positions vary with the tenancy, independent of the municipal clocks.
function regulator(b:Rig){
  const {mid:x,t,at,rod,plate,box,fine,ice,dry,p}=b
  const face=ice?blue:dry?bakelite:ebony,trim=ice?nickel:bronze
  const y=2.072
  plate(face,x,1.539,.217,1.617,2.519,.246,.132)
  plate(gun,x,.834,.35,.986,1.068,.069,.048)
  for(const s of pair){
    box(trim,x+.717*s,1.537,.333,.048,2.304,.073)
    box(dry?oak:steel,x+.783*s,.521,.394,.119,.164,.177,.019)
  }
  rod(oil,[x,1.142,.321],[x,1.142,.596],.077,10)
  const q=x+(p.index%2?.127:-.142)
  rod(trim,[x,1.188,.493],[q,.672,.549],.025,7,.016)
  rod(trim,[q,.621,.487],[q,.621,.602],.172,19,.141)
  rod(steel,[q,.621,.594],[q,.621,.64],.047,8)
  // Matching tooth pitch with one gear retarded by half a tooth.
  // Both rims turn in one plane behind the pendulum's pivot.
  const line=Math.atan2(-.108,.479)
  wheel(b,x-.304,1.128,.454,.266,26,line)
  wheel(b,x+.175,1.02,.454,.202,20,line+Math.PI/20)
  const n=fine?48:21,c=at(x,y,.523)
  rod(soot,[x,y,.309],[x,y,.539],.663,n)
  t.band(trim,c,-.139,.087,.689,.599,fine?.011:0,n,ahead)
  rod(inlay,[x,y,.53],[x,y,.576],.622,n)
  for(let j=0;j<(fine?60:12);j++){
    const a=tau*j/(fine?60:12)
    const major=!fine||j%5===0
    const point=(r:number)=>at(x+r*Math.sin(a),y+r*Math.cos(a),.58)
    t.beam(major?face:steel,point(major?.429:.524),point(.56),major?.031:.009,.016)
  }
  for(const s of pair){
    const a=s<0?tau*((p.index*7)%59)/60:tau*(2+p.index%7)/12,r=s<0?.481:.328
    const v=s<0?.634:.61
    rod(s<0?lacquer:blue,[x-.072*Math.sin(a),y-.072*Math.cos(a),v],
      [x+r*Math.sin(a),y+r*Math.cos(a),v],s<0?.021:.032,7,.011)
  }
  rod(bronze,[x,y,.564],[x,y,.668],.051,12)
  if(fine){
    t.band(steel,c,.049,.063,.398,.393,0,47,ahead)
    t.band(ice?pearl:warm,c,.065,.076,.616,.592,0,41,ahead)
    for(const s of pair)for(const k of pair)b.bolt(x+s*.717,1.531+k*1.092,.3695)
  }
}

// Collimation stand. The primary rides a pair of trunnions; a smaller
// finder has its own two collars, sitting above the optical tube.
function optics(b:Rig){
  const {mid:x,rod,at,t,fine,box,dry,ice}=b
  const material=dry?lacquer:ice?aluminium:blue
  box(steel,x,.074,.439,1.409,.119,.638,.017)
  for(const d of pair)rod(gun,[x+.596*d,.121,.415],[x-.161,1.217,.416],.081,10,.061)
  box(steel,x-.168,1.183,.429,.418,.215,.408,.041)
  const y=1.594
  const z=.453
  for(const s of pair){
    const q=z+s*.246
    rod(edge,[x-.171,1.224,q-s*.078],[x,y,q],.044,10)
  }
  rod(steel,[x,y,.152],[x,y,.778],.117,13)
  rod(bronze,[x,y,.753],[x,y,.796],.083,11)
  // Graduated elevation drum and the two opposing trim screws.
  rod(cream,[x,y,.789],[x,y,.804],.066,14)
  rod(gun,[x,y,.793],[x,y,.826],.024,8)
  if(fine){
    for(let j=-2;j<=2;j++){
      const theta=j*.61
      const a=(r:number)=>at(x+r*Math.sin(theta),y+r*Math.cos(theta),.804)
      t.beam(blue,a(.042),a(.059),.006,.005)
    }
    box(steel,x-.169,1.188,.644,.227,.112,.041,.014)
    for(const s of pair){
      const u=x-.17+.061*s
      rod(bronze,[u,1.194,.657],[u,1.194,.703],.04,12)
      rod(gun,[u,1.194,.697],[u,1.194,.721],.026,8)
    }
  }
  // All changes in finish are cut back from the next collar.
  const atTube=(d:number,lift=0)=>at(x+.911*d-.412*lift,y+.412*d+.911*lift,z)
  const n=fine?22:10
  const main=atTube(.171)
  t.pipe(material,atTube(-.896),main,.148,n,.222)
  t.pipe(ice?putty:linen,atTube(.159),atTube(.893),.219,n,.247)
  t.pipe(soot,atTube(.876),atTube(1.126),.269,n,.272)
  t.pipe(nickel,atTube(1.105),atTube(1.174),.281,n)
  t.pipe(blueGlass,atTube(1.168),atTube(1.183),.234,n,.202)
  t.pipe(zinc,atTube(-1.08),atTube(-.887),.094,n,.136)
  t.pipe(seal,atTube(-1.192),atTube(-1.062),.079,n)
  for(const d of [-.51,.09]){
    t.pipe(nickel,atTube(d-.041),atTube(d+.043),d<0?.197:.234,n)
    t.pipe(gun,atTube(d,.146),atTube(d,.331),.032,fine?9:6)
  }
  t.pipe(steel,atTube(-.681,.339),atTube(.321,.339),.045,n,.058)
  t.pipe(milk,atTube(.314,.339),atTube(.341,.339),.041,11)
  if(!fine)return
  for(let j=0;j<5;j++){
    const d=.342+.099*j
    t.pipe(material,atTube(d),atTube(d+.017),.244+.003*j,20)
  }
  t.pipe(steel,atTube(-.648,-.084),atTube(-.648,-.284),.058,10)
  t.pipe(nickel,atTube(-.648,-.251),atTube(-.648,-.307),.101,14)
  // A service finder chart features a real reticle and uneven star field.
  const u=x-.973
  box(blue,u,2.305,.127,1.428,1.107,.074)
  t.band(edge,at(u,2.305,.166),-.006,.006,.467,.461,0,29,ahead)
  box(steel,u,2.305,.168,.968,.017,.014)
  box(steel,u,2.306,.177,.014,.945,.031)
  for(let j=0;j<18;j++){
    const a=j*2.4,r=.176+.302*((j*17)%23)/23
    const v=u+Math.cos(a)*r,h=2.305+Math.sin(a)*r
    rod(j%4?pearl:ember,[v,h,.157],[v,h,.181+j*.0002],j%4?.011:.021,7)
  }
}

export function instrument(b:Rig){
  const {t,mid,p,span}=b
  const start=t.pos.length/3
  const lab=p.m.business==='optics',cell=p.m.business==='cells'
  if(lab)optics(b)
  else if(cell)charging(b)
  else regulator(b)
  taskLamp(b,start,mid,cell?2.533:2.974,cell?2.523:lab?2.89:1.93)
  if(cell)circuitFeed(b)
  // Seat the loupe in the service window. Its arm must stay away from
  // the outer jamb on a narrow frontage, and out of the public landing.
  const first=p.bays[p.hand===1?0:p.bays.length-1]
  const q=p.hand===1?first.l+.743:first.r-.743
  const desk=t.pos.length/3
  inspection(b,q,p.depth-.489)
  pool(b,desk,q-.017,1.479,p.depth-.432,.228)
  if(span<6.413)return
  const u=mid+(span*.5-1.138)*p.hand
  const spare=t.pos.length/3
  bench(b,u,.446,1.649,.931,.611,cell?aluminium:lab?blue:oak)
  benchKit(b,u,lab,cell)
  pool(b,spare,u,1.957,.614,1.14)
}
