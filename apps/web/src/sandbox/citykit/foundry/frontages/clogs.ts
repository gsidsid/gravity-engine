import {metal} from '../../../port/metalwork'
import {add,Y,Z,tau,type Axes,type V} from '../../../vessel/geometry'
import {vertical,front,forge,skin,sides,coordinate,strand,shade,steel,socketHead} from '../form.ts'
import {cast,slag,basalt} from '../mineral.ts'
import {scuff,weep} from '../wear.ts'
import {gum,bronze,black,iron,boltSet,louvre,sector,type Bench} from '../kiosk/fixtures.ts'
import {lead,bone,pitch,nickel,oak,japanned,vermilion,arc,tag,gauge,coil} from './hardware.ts'

const rubber=metal.elastic(0x494642), weave=metal.cord(0x83694e), cork=metal.grit(0x997458)
const shell=metal.enamel(0x556160), felt=metal.grit(0x695c48)

// Bath clogs use a vented saddle spanning a moulded tread. The two cut edges
// have a binding bead. Local z is the toe end, local y the shelf normal.
export function clog(b:Bench,p:V,yaw:number,index:number){
  const {g,fine,theme}=b, c=Math.cos(yaw),s=Math.sin(yaw)
  const frame:Axes=[[s,0,c],[c,0,-s],Y]
  const at=(x:number,y:number,z:number):V=>coordinate(p,frame,z,x,y)
  const ice=theme==='ice', sand=theme==='badlands'
  const upper=ice?rubber:sand?weave:shade(shell,.98+.12*Math.sin(index))
  const bed=ice?pitch:sand?felt:oak
  forge(g,bed,p,frame,[
    [-.142,.029,.007,0,.016,4],[-.126,.047,.011,0,.011,7],
    [-.063,.045,.012,0,.012,9],[.066,.057,.013,0,.013,7],
    [.116,.054,.012,0,.018,5],[.144,.022,.008,0,.023,5],
  ],fine?12:8)
  forge(g,ice?lead:cork,p,frame,[
    [-.135,.027,.004,0,.022,3],[-.106,.042,.005,0,.023,7],
    [.073,.054,.005,0,.026,8],[.115,.047,.005,0,.028,6],[.139,.02,.003,0,.031,3],
  ],fine?12:8)
  const rows=(k:number)=>Array.from({length:4},(_,i)=>{
    const z=(i-1.5)*.03+.039
    const n=fine?14:7
    return Array.from({length:n+1},(_,j)=>{
      const a=Math.PI*j/n
      return at((.053+.0012*i+k*.003)*Math.cos(a),.017+(.083-.008*i+k*.003)*Math.sin(a)**.756,
        z+(i-1)*.009*Math.cos(a*2))
    })
  })
  const inner=rows(-1),outer=rows(0)
  skin(g,outer,upper)
  skin(g,inner,shade(upper,.773),false,true)
  for(const j of [0,3]){
    skin(g,[outer[j],inner[j]],upper,false,j===0)
    if(fine)strand(g,sand?felt:gum,outer[j],.0022,5)
  }
  if(!fine)return
  for(let k=0;k<6;k++){
    const z=-.105+.014*k
    g.pipe(shade(bed,1.224),at(-.028,.028,z),at(.029,.028,z),.00184,5)
  }
  if(sand){
    for(let j=1;j<3;j++)
      strand(g,shade(cork,1.15),outer[j],.0018,5)
    for(let j=1;j<8;j++){
      const k=2*j-1
      strand(g,shade(weave,.762),outer.map(row=>row[k]),.0017,5)
    }
  }else{
    for(const j of [4,6,8,10]){
      const a=outer[1][j]
      g.band(gum,a,-.003,.0015,.004,0,.0006,7,vertical)
    }
    if(ice)strand(g,bone,outer[2],.003,6)
  }
}

function claim(b:Bench,p:V,num:number){
  const {g,fine,n}=b
  g.band(black,p,-.006,.008,.034,0,.003,n,front)
  g.band(bronze,p,.007,.012,.031,.024,.001,n,front)
  if(fine)tag(b,add(p,[0,0,.008]),.037,.026,String(num),lead)
}

function carousel(b:Bench){
  const {g,n,fine,m}=b
  const center:V=[0,0,0]
  g.band(pitch,center,0,.043,.254,0,.007,n*2,vertical)
  g.turn(iron,center,[[.028,0],[.029,.232],[.052,.284],[.078,.331],[.097,.368],
    [.13,.379],[.14,.368],[.136,.354],[.106,.331],[.081,.196],[.075,0]],3*n,vertical)
  g.turn(japanned,center,[[.061,0],[.061,.156],[.097,.125],[.124,.114],
    [.241,.061],[.948,.061],[.966,.043],[.966,0]],2*n,vertical)
  for(const y of [.241,.557]){
    g.band(lead,center,y-.063,y+.002,.107,0,.008,n*2,vertical)
    g.band(bronze,center,y+.001,y+.039,.09,0,.002,n*2,vertical)
    for(let j=0;j<7;j++){
      const a=tau*j/7+(y>.5?.407:0),c=Math.cos(a),s=Math.sin(a)
      const point=(x:number,v:number,d:number):V=>[d*s+x*c,y+v,d*c-x*s]
      const frame:Axes=[[s,0,c],[c,0,-s],Y]
      const occupied=!(y<.3&&j===0||y>.5&&j===4)
      g.beam(lead,point(0,-.034,.043),point(0,-.023,.368),.026,.032,.005)
      g.loft(m.panel,[[-.147,.051,.0115,.003],[-.078,.083,.0115,.004],[.142,.087,.0115,.004],[.147,.082,.007,.003]],point(0,-.012,.274),frame)
      for(const q of sides){
        g.pipe(steel,point(.079*q,-.004,.151),point(.079*q,.017,.41),.007,n>>1)
        g.pipe(steel,point(.079*q,.016,.41),point(.079*q,-.018,.41),.007,n>>1)
      }
      if(occupied)clog(b,point(0,-.0005,.271),a,j)
      if(fine){
        for(const v of [-.049,.052])
          g.box(shade(black,.86),point(v,-.001,.253),[.177,.008,.002],0,frame)
        const p=point(0,-.014,.41)
        g.box(black,p,[.033,.095,.049],.003,frame)
        socketHead(g,point(0,-.014,.4265),[s,0,c],.012)
      }
    }
  }
  g.band(m.frame,center,.771,.858,.17,0,.009,n*2,vertical)
  g.band(oak,center,.852,.893,.214,0,.007,n*3,vertical)
  g.band(black,center,.886,.901,.201,0,.002,n*3,vertical)
  // Keys left on the pickup crown. Two vacant spokes mark the current loan.
  for(let j=0;j<7;j++){
    const a=tau*j/7,p:V=[.146*Math.sin(a),.9,.146*Math.cos(a)]
    g.band(steel,p,-.009,.078,.007,0,.001,n>>1,vertical)
    if(j!==2&&j!==5){
      g.band(j%2?bronze:vermilion,p,.001,.025,.029,.011,.002,n,vertical)
      if(fine)g.band(nickel,p,.021,.029,.024,.009,.001,n,vertical)
    }
  }
  b.tube(iron,[[-.129,.882,0],[-.129,1.062,0],[.129,1.062,0],[.129,.882,0]],.015,.046)
  g.box(lead,[0,1.002,.018],[.307,.094,.034],.007)
  tag(b,[0,1.002,.035],.281,.077,'TOKEN')
  if(fine){
    coil(b,center,vertical,.063,.372,.475,7,.005,steel)
    for(let k=0;k<18;k++){
      const a=tau*k/18
      g.pipe(black,[.18*Math.cos(a),.078,.18*Math.sin(a)],[.299*Math.cos(a),.098,.299*Math.sin(a)],.004,5)
    }
  }
}

function dryDeck(b:Bench){
  const {g,fine,m}=b
  g.box(gum,[0,.026,-.04],[1.172,.052,.584],.012)
  cast(g,basalt,[0,.129,.347],front,1.231,.167,.736,fine,{ties:[4,1],lot:16})
  g.loft(lead,[[.194,.558,.354,.029],[.37,.557,.332,.026,0,.026],
    [.459,.529,.196,.031,0,.159],[.786,.505,.139,.023,0,.213]],
    [0,0,0],vertical)
  g.box(m.inlay,[0,.316,.302],[1.123,.237,.162],.019)
  for(const x of [-.386,.377])louvre(b,[x,.326,.381],.305,.161,6,iron)
  gauge(b,[0,.317,.405],.071,.47)
  for(let i=0;i<2;i++){
    const y=.46+.344*i,z=.19-.364*i
    g.box(iron,[.002,y-.033,z],[1.14,.067,.382],.012)
    g.box(steel,[0,y-.004,z],[1.135,.012,.373],.004)
    g.box(black,[0,y-.027,z+.191],[1.026,.034,.018],.004)
    for(let j=0;j<3;j++){
      const x=(j-1)*.342
      claim(b,[x,y-.029,z+.204],42+3*i+j)
      for(const s of sides){
        const u=x+s*.075
        g.box(m.panel,[u,y+.003,z],[.137,.021,.321],.007)
        if(i!==0||j!==1)clog(b,[u,y+.0135,z],s*.009,j)
        if(fine)for(let k=0;k<6;k++){
          const a=z-.117+k*.043
          g.box(black,[u,y+.013,a],[.102,.002,.009],.0005)
        }
      }
    }
  }
  // The empty pair receives a warm purge, fed from the back plenum.
  g.box(black,[0,.603,-.014],[1.042,.141,.079],.017)
  for(let k=0;k<6;k++){
    const x=(k-2.5)*.162
    g.band(lead,[x,.623,.016],-.018,.066,.051,0,.004,16,front)
    g.band(gum,[x,.623,.016],.061,.074,.047,.035,.003,16,front)
    g.band(k===2||k===3?arc:pitch,[x,.623,.016],.049,.067,.036,0,.002,16,front)
  }
  g.box(m.frame,[0,.84,-.348],[1.118,.399,.098],.016)
  g.box(m.panel,[0,1.027,-.232],[1.178,.091,.381],.019)
  g.box(black,[0,.981,-.101],[.942,.031,.054],.008)
  g.box(arc,[0,.963,-.094],[.851,.016,.031],.003)
  tag(b,[.267,1.027,-.0415],.374,.061,'DRY CYCLE')
  if(fine){
    for(const s of sides){
      for(let j=0;j<7;j++)socketHead(g,[s*.54,.46,.03+j*.048],Y,.006)
      scuff(g,[.372*s,.449,.381],[.461*s,.445,.381],Z,.008)
      weep(g,[s*.193,.334,.383],[.004,-.079,0],Z,.021)
    }
  }
}

function gritRack(b:Bench){
  const {g,fine,m,n}=b
  const root:V=[-.213,0,0]
  cast(g,slag,[-.032,.103,.347],front,1.132,.206,.661,fine,{ties:[3,1],batter:[-.046,.057],lot:311})
  g.box(m.inlay,[-.114,.222,.024],[.993,.054,.619],.014)
  for(const s of sides){
    b.tube(iron,[[-.552,.216,s*.277],[-.552,.721,s*.277],[.312,.701,s*.277],[.292,.215,s*.277]],.018,.064)
    g.beam(japanned,[-.55,.27,s*.278],[.262,.687,s*.278],.026,.019,.003)
  }
  // Mesh bins are staggered to let grit fall down into the side scupper.
  for(let j=0;j<2;j++){
    const x=-.32+j*.371,y=.326+j*.237
    for(let i=0;i<10;i++)
      g.pipe(iron,[x-.161,.239,i*.051-.232],[x-.161,y+.029,i*.051-.232],.0065,6)
    for(const z of [-.228,.228])g.pipe(bronze,[x-.201,y-.011,z],[x+.183,y-.011,z],.015,n)
    for(let k=0;k<11;k++){
      const u=x-.159+k*.032
      g.pipe(shade(oak,.98+.116*Math.cos(k)),[u,y,-.24],[u,y,.248],.009,n>>1)
    }
    for(const s of sides)clog(b,[x+s*.077,y+.006,.056],.012*s,j)
    g.box(lead,[x,y-.004,.273],[.344,.079,.038],.008)
    tag(b,[x,y-.004,.292],.227,.059,j?'RETURN':'LOAN')
  }
  const post:V=[.41,.715,-.062]
  g.loft(m.frame,[[.161,.105,.12,.019],[.313,.079,.099,.024],
    [.724,.062,.082,.026,.011,.031]],[.412,0,.001],vertical)
  g.band(steel,post,-.243,.258,.036,0,.003,n,front)
  g.band(japanned,post,-.156,.144,.142,0,.008,n*2,front)
  sector(g,m.panel,post,[[-.236,.16],[-.227,.203],[.227,.211],[.235,.179],[.23,.16]],n*2,front,-.4,3.13)
  for(let j=0;j<12;j++){
    const a=tau*j/12, p=add(post,[.141*Math.cos(a),.141*Math.sin(a),0])
    g.pipe(j%2?weave:rubber,add(p,[0,0,-.171]),add(p,[0,0,.17]),.021,n>>1)
  }
  g.band(lead,post,.148,.194,.12,0,.006,n*2,front)
  g.band(nickel,post,.185,.204,.077,0,.004,n,front)
  g.band(gum,post,.201,.252,.046,0,.003,6,front)
  tag(b,[root[0],.114,.347],.439,.093,'REMOVE GRIT')
  if(fine){
    for(let j=0;j<8;j++){
      const a=tau*j/8
      socketHead(g,add(post,[.097*Math.cos(a),.097*Math.sin(a),.194]),Z,.008)
    }
    boltSet(g,[.016,.23,.3335],.485,.022,.006)
  }
}

export function clogRack(b:Bench){
  if(b.theme==='alpine')carousel(b)
  else if(b.theme==='ice')dryDeck(b)
  else gritRack(b)
}
