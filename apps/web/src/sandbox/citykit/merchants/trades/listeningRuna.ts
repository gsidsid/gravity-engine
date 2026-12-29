import { metal } from '../../../port/metalwork'
import {
  type Rig, ahead, glass, gun, milk, nickel, pair, pearl, seal, steel, up,
} from './kit'
import { listeningPlan } from './listeningPlan'
import { ivory, lit, porchLamp, smoke, track } from './listeningLight'

const spruce=metal.cord(0x3d6664),denim=metal.cord(0x344456)
const aqua=metal.enamel(0x34878d),cloud=metal.enamel(0xcbd6cb),chalk=metal.grit(0xc2ad81)
const amber=metal.optic(0xc98f46),blue=metal.optic(0x64becd),slate=metal.enamel(0x304150)

// Face-on headband with a second sprung leaf. The rear clevis bears
// on a peg, leaving the full opening visible between the ear cushions.
function phones(b:Rig,x:number,y:number,z:number,pale:boolean,onStand=false){
  const {t,at,rod,box,fine}=b
  const c=at(x,y,z),shell=pale?cloud:aqua,n=fine?14:8
  t.turn(shell,c,[[-.021,.105],[-.023,.119],[.022,.119],[.023,.105]],
    n,ahead,-.062,Math.PI+.062)
  t.turn(seal,c,[[-.018,.089],[-.019,.107],[.02,.107],[.021,.091]],
    n,ahead,.341,Math.PI-.341)
  for(const s of pair){
    const a=x+.112*s,q=y-.055
    box(nickel,a,y-.022,z,.016,.079,.022)
    rod(seal,[x+s*.066,q,z],[x+s*.103,q,z],.049,11,.062)
    rod(shell,[x+s*.101,q,z],[x+s*.131,q,z],.061,12,.046)
    if(fine){
      rod(steel,[a,q,z+.036],[a,q,z+.067],.018,9)
      box(gun,a,q+.027,z+.05,.012,.067,.009)
    }
  }
  if(fine){
    const l=x-.11
    rod(seal,[l,y-.094,z],[l+.008,y-.146,z-.013],.006,6)
    rod(seal,[l+.008,y-.146,z-.013],[x+.031,y-.185,z-.034],.006,6)
    if(onStand)rod(seal,[x+.031,y-.185,z-.034],[x+.008,y-.209,z-.128],.006,6)
    else rod(seal,[x+.031,y-.185,z-.034],[x+.081,y-.209,z-.193],.006,6)
  }
}

function booth(b:Rig,x:number,lean:number,pale:boolean){
  const {t,at,rod,box,plate,fine}=b
  const k=t.pos.length/3
  const skin=pale?cloud:aqua
  const v=at(x,1.51,.119)
  // The padded cradle sits in a thick, folded acoustic hood. One end
  // carries a standing-height shelf, the other an accessible lower deck.
  plate(slate,x,1.333,.147,1.124,2.558,.101,.133)
  t.loft(skin,[[-.019,.55,.953,.145],[.127,.545,.952,.142],[.206,.51,.915,.138]],v,ahead)
  plate(pale?spruce:denim,x,1.533,.308,.925,1.668,.124,.137)
  const level=pale?.879:1.064
  for(const s of pair){
    const u=x+s*.486
    t.loft(skin,[[.097,.062,.874,.029],[.396,.067,.863,.037],[.563,.042,.672,.017,0,.124]],
      at(u,1.543,.124),ahead)
    if(fine)box(slate,u,1.655,.685,.033,1.209,.022)
  }
  box(slate,x,level-.108,.363,.945,.174,.509)
  box(chalk,x,level-.043,.513,.995,.086,.619,.014)
  box(skin,x,level-.041,.802,.941,.068,.058)
  box(gun,x,2.333,.49,.919,.117,.532)
  plate(cloud,x,2.36,.714,.972,.147,.141,.043)
  box(porchLamp,x,2.267,.665,.711,.027,.131)
  const a=x+lean*.106,y=level+.642
  rod(steel,[a,y+.081,.353],[a,y+.081,.635],.032,10)
  rod(skin,[a,y+.081,.603],[a,y+.081,.644],.044,10)
  phones(b,a,y,.54,pale)
  // Preamp and an upright paper catalogue card on the clear side.
  box(smoke,x,level+.069,.543,.591,.143,.315)
  plate(ivory,x,level+.071,.701,.556,.113,.034,.018)
  const q=x+lean*.179
  rod(nickel,[q,level+.067,.708],[q,level+.067,.753],.039,11)
  box(glass,x-.056*lean,level+.069,.719,.226,.062,.013)
  box(blue,x-.091*lean,level+.071,.725,.097,.011,.009)
  const f=x-lean*.274
  box(slate,f,level+.627,.375,.162,.359,.046)
  box(cloud,f,level+.64,.396,.129,.306,.014)
  if(fine){
    box(aqua,f,level+.704,.402,.115,.103,.011)
    for(let i=0;i<3;i++)box(gun,f,level+.528+.037*i,.403,.095-.013*i,.009,.006)
    for(const s of pair)b.bolt(x+.403*s,level-.042,.831,.011)
  }
  lit(b,k,x,2.255,.73,.721)
}

// Shallow open book bins and a pair of individually lit record cubbies.
// Spine groups have clear stops and paper dividers instead of a solid wall.
function archive(b:Rig,x:number,w:number){
  const {t,box,p,plate,rod,fine}=b,start=t.pos.length/3
  const n=fine?8:5
  box(spruce,x,1.356,.142,w,2.663,.09)
  box(slate,x,.469,.356,w-.062,.786,.487)
  box(cloud,x,.84,.45,w+.013,.068,.648)
  for(const s of pair){
    box(chalk,x+s*(w*.5-.043),1.386,.264,.084,2.512,.33)
    box(skin(s),x+s*(w*.229),.505,.59,w*.433,.552,.083)
    box(steel,x+s*(w*.229),.714,.633,.294,.054,.034)
  }
  function skin(s:number){return s*p.hand>0?aqua:ivory}
  const columns=Math.max(2,Math.min(4,Math.floor((w-.107)/.504)))
  const run=(w-.186)/columns
  for(let row=0;row<2;row++){
    const y=.903+row*.57
    box(chalk,x,y,.358,w-.097,.069,.484)
    for(let j=0;j<columns;j++){
      const a=x+run*(j-(columns-1)*.5)
      if(j)box(slate,a-run*.5,y+.285,.323,.032,.527,.384)
      if((row+j)%3===0){
        plate(ivory,a,y+.247,.405,.387,.439,.079,.012)
        rod(skin(row?1:-1),[a,y+.274,.433],[a,y+.274,.46],.127,17)
        rod(amber,[a,y+.274,.459],[a,y+.274,.466],.026,10)
      }else{
        const count=n-((j+row+p.scheme)%3)
        const pitch=.377/n
        for(let i=0;i<count;i++){
          const f=a+pitch*(i-(n-1)*.5)
          const r=.362+.021*((j*3+row+i)%4)
          box(i===2?ivory:(i+j)%3===0?slate:chalk,f,y+.031+r*.5,.332,
            pitch-.005,r,.312+.01*((i+1)%3))
          if(i===2||i===count-1)box(aqua,f,y+.146,.49,pitch-.013,.117,.031)
        }
      }
    }
  }
  box(slate,x,2.085,.385,w-.094,.124,.569)
  box(milk,x,2.019,.567,w-.214,.023,.13)
  plate(denim,x,2.339,.212,w-.245,.325,.106,.053)
  lit(b,start,x,2.011,.628,w-.194)
}

// The audition copy on the street side uses sprung stands on a stone
// table with a slightly sloped remote and a two-piece converter stack.
function kiosk(b:Rig,x:number,z:number){
  const {t,at,box,rod,plate,fine}=b,first=t.pos.length/3
  t.turn(slate,at(x,0,z),[[.014,0],[.014,.234],[.093,.219],[.14,.136],
    [.817,.104],[.84,.212],[.899,0]],fine?19:10,up)
  box(cloud,x,.899,z,1.366,.119,.552,.032)
  box(aqua,x,.878,z+.257,1.237,.066,.076)
  const a=x-.301,y=1.332
  rod(steel,[a,.93,z-.059],[a,y+.084,z-.059],.014,9)
  rod(chalk,[a,y+.081,z-.063],[a,y+.081,z+.122],.032,12)
  rod(steel,[a,.947,z-.059],[a,.967,z-.059],.126,14)
  phones(b,a,y,z+.071,true,true)
  for(let j=0;j<2;j++){
    const q=x+.243,h=1.005+.091*j
    plate(j?slate:steel,q,h,z,.559-.061*j,.101,j?.362:.389,.017)
    plate(j?cloud:smoke,q,h+.007,z+.194,.528-.055*j,.082,.032,.011)
    box(j?glass:blue,q-.079,h+.012,z+.211,.144,.025,.009)
    rod(j?steel:nickel,[q+.152,h,z+.198],[q+.152,h,z+.241],.037,11)
    if(fine)box(j?blue:amber,q-.074,h+.018,z+.216,.079,.007,.004)
  }
  box(gun,x+.217,1.195,z-.001,.298,.113,.154)
  box(pearl,x+.193,1.213,z+.076,.12,.019,.01)
  track(b,first,x,2.4,z+.254,1.302)
}

export function runa(b:Rig){
  const {p,t,rod,box,fine}=b
  const q=listeningPlan(p)
  for(const s of pair)booth(b,q.sample+s*.593,s,s===p.hand)
  const shelf=Math.min(q.bay-.327,2.84)
  archive(b,q.far,shelf)
  if(p.bays.length>2){
    const x=b.mid,k=t.pos.length/3
    box(slate,x,1.477,.135,1.923,2.063,.111)
    box(denim,x,1.55,.19,1.77,1.817,.123)
    for(const s of pair){
      box(chalk,x+s*.693,1.389,.264,.13,1.899,.157)
      box(porchLamp,x+s*.698,1.575,.339,.028,1.402,.022)
      box(cloud,x+s*.313,1.5,.341,.471,.487,.186)
      rod(aqua,[x+s*.313,1.519,.416],[x+s*.313,1.519,.49],.174,16)
      if(fine)rod(ivory,[x+s*.313,1.519,.479],[x+s*.313,1.519,.504],.056,14)
    }
    box(steel,x,2.391,.312,1.541,.137,.248)
    box(porchLamp,x,2.316,.347,1.359,.034,.071)
    lit(b,k,x,2.302,.347,1.35)
  }
  const z=p.depth-.516
  kiosk(b,q.far,z)
  // A low rotating perch by each booth leaves the aisle between free.
  for(const s of pair){
    const a=b.at(q.sample+s*.593,0,z-.023),n=fine?16:9
    t.turn(steel,a,[[.013,0],[.013,.224],[.049,.214],[.086,.048],[.47,.038],[.507,0]],n,up)
    t.turn(s===p.hand?spruce:denim,a,[[.457,0],[.457,.178],[.48,.222],[.547,.229],[.579,.2],[.586,0]],n,up)
  }
}
