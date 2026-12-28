import { formedTube, metal } from '../../../port/metalwork'
import {
  type Rig, ahead, bench, bronze, chalk, ebony, edge, ember, flax, glass, gun, jade,
  linen, milk, nickel, oak, oil, pair, pearl, putty, seal, soot, steel, up, warm, zinc,
} from './kit'

const inlay=metal.ceramic(0xe7d9b8),blue=metal.enamel(0x203348),bakelite=metal.carbon(0x302022)
const copper=metal.turned(0xb36e4c),lacquer=metal.enamel(0x713e33),blueGlass=metal.glass(0x204675)
const green=metal.optic(0x9deca6),rubber=metal.elastic(0x1c2123)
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
  if(!fine)return
  t.band(milk,at(v,y,z-.012),-.031,-.019,.114,.097,0,16,up)
  // Open case for the part under inspection, hinge and latch on opposite edges.
  box(bakelite,v,.996,z,.286,.049,.218,.018)
  box(steel,v,1.091,z-.094,.296,.193,.027,.012)
  box(inlay,v,1.091,z-.075,.249,.156,.018)
  box(bronze,v,1.004,z+.109,.054,.021,.014)
  t.band(nickel,at(v,1.019,z+.014),-.005,.024,.078,.056,0,19,up)
  rod(blueGlass,[v,1.018,z+.014],[v,1.039,z+.014],.057,17)
  for(const s of pair){
    box(chalk,x+.331+s*.033,.984,z-.01,.018,.027,.254,.004)
    rod(steel,[x+.331+s*.033,.983,z+.096],[x+.331+s*.01,.977,z+.173],.009,8,.003)
  }
}

function wheel(b:Rig,x:number,y:number,z:number,r:number){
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
  for(let i=0;i<21;i++){
    const a=tau*i/21+.031
    const radial=(k:number)=>at(x+r*k*Math.cos(a),y+r*k*Math.sin(a),z)
    t.beam(bronze,radial(.971),radial(1.058),r*.109,.023)
  }
}

// Regulator, open escapement, pendulum behind the frame. The hand
// positions vary with the tenancy, independent of the municipal clocks.
function regulator(b:Rig){
  const {mid:x,t,at,rod,plate,box,fine,ice,dry,p}=b
  const face=ice?blue:dry?bakelite:ebony,trim=ice?nickel:bronze
  const y=2.163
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
  wheel(b,x-.298,1.244,.482,.264)
  wheel(b,x+.185,1.132,.428,.208)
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
  const material=dry?bronze:ice?steel:blue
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

// Two isolated prismatic cells fed by an open, split-rail charger. The
// high-current straps run to different polarities on the ceramic tops.
function charging(b:Rig){
  const {box,rod,t,at,mid:x,ice,dry,fine,plate}=b
  const skin=ice?putty:dry?lacquer:jade
  bench(b,x,.459,2.873,.846,.694,steel)
  plate(blue,x,1.492,.227,2.612,1.752,.253,.096)
  plate(steel,x,2.183,.386,2.413,.264,.183,.034)
  plate(soot,x,2.18,.477,2.069,.179,.024,.028)
  for(const s of pair){
    const u=x+.561*s
    box(gun,u,.938,.568,.916,.193,.448,.022)
    box(skin,u,1.282,.559,.781,.614,.423,.032)
    plate(iron,u,1.263,.772,.653,.527,.045,.035)
    for(const k of pair){
      const v=u+.206*k
      box(steel,v,1.568,.563,.183,.131,.342,.018)
      rod(linen,[v,1.596,.526],[v,1.71,.526],.078,10,.049)
      rod(copper,[v,1.678,.526],[v,1.756,.526],.036,9)
      formedTube(t,k===s?rubber:dry?bronze:copper,[at(v,1.744,.526),
        at(v,1.834+.022*k,.526),at(v+.122*k,1.889,.357),at(v+.122*k,2.153,.357)],.017,.044,fine?9:6)
      if(!fine)continue
      const c=u+.354*k
      box(steel,c,1.292,.772,.033,.519,.037)
      for(const y of [1.103,1.517])b.bolt(c,y,.7905)
    }
    for(let j=0;j<(fine?9:4);j++)box(oil,u,1.094+j*(fine?.044:.087),.797,.49,.021,.019)
    box(s===1?green:warm,u,2.184,.493,s===1?.529:.307,.056,.013)
  }
  if(fine){
    box(steel,x,.557,.42,1.762,.514,.658,.025)
    box(soot,x,.566,.744,1.706,.461,.059)
    for(let j=0;j<16;j++)box(zinc,x-.713+.094*j,.572,.778,.029,.394,.035)
  }
}
const iron=metal.carbon(0x454c52)

export function instrument(b:Rig){
  const {box,mid,p,span,ice,fine}=b
  const lab=p.m.business==='optics',cell=p.m.business==='cells'
  if(lab)optics(b)
  else if(cell)charging(b)
  else regulator(b)
  const first=p.bays[p.hand===1?0:p.bays.length-1]
  const q=p.hand===1?first.l+.865:first.r-.865
  inspection(b,q,p.depth-.489)
  const width=Math.min(span-.881,4.818)
  box(steel,mid,2.924,.351,width,.079,.531,.014)
  box(ice?pearl:milk,mid,2.873,.491,width-.266,.033,.154)
  for(const k of pair){
    const v=mid+k*(width*.5-.127)
    box(steel,v,2.942,.19,.063,.234,.182)
  }
  // On longer leases, a second bench carries a service cell or a set of
  // removable optical filters. Small leases leave room to unpack cases.
  if(span<6.413)return
  const u=mid+(span*.5-1.138)*(cell?-1:p.hand)
  bench(b,u,.446,1.649,.931,.611,cell?steel:lab?blue:oak)
  const rack=cell?bronze:lab?glass:chalk
  box(oil,u,.979,.412,1.319,.104,.426)
  for(const s of pair){
    const v=u+.327*s
    if(cell){
      box(rack,v,1.156,.431,.36,.273,.271,.031)
      box(rubber,v,1.303,.426,.242,.081,.168,.014)
    }else if(lab){
      b.rod(nickel,[v,1.011,.404],[v,1.312,.404],.025,10)
      b.rod(rack,[v,1.337,.378],[v,1.337,.449],.179,16)
      b.t.band(steel,b.at(v,1.337,.422),-.047,.051,.192,.161,0,fine?20:10,ahead)
    }else{
      box(flax,v,1.084,.399,.412,.136,.254,.036)
      box(ebony,v,1.258,.27,.422,.369,.048,.017)
      b.t.band(bronze,b.at(v,1.283,.303),-.017,.027,.134,.121,0,fine?18:9,ahead)
      b.rod(inlay,[v,1.283,.278],[v,1.283,.316],.129,16)
    }
  }
}
