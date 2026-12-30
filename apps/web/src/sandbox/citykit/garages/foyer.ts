import { rainCase } from './rainCase'
import { formedTube, metal } from '../../port/metalwork'
import { tile } from '../../port/kit'
import { boothWindow } from './regulator'
import { type V, Z } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import { indoors } from '../merchants/shelter'
import { type Yard, iron, nickel, ochre, openLight, paper, seal, sides, steel } from './yard'

// The reader is on the public side of the separation wall. An operator
// facing -Z from the through walk can approach without crossing a lane.
export function pay(b:Yard,x:number,z:number){
  indoors(b.g,()=>{
    machine(b,x,z)
    if(b.mid)rainCase(b,x,z)
  })
}

function machine(b:Yard,x:number,z:number){
  const {box,lid,t,fine,mid,light,frame,paint}=b
  const steelFace=metal.satin(b.ice?0x94a4ac:b.dry?0x9c8772:0x8f9992)
  const lens=metal.enamel(0x1e3639),rubber=metal.elastic(0x292e2b)
  box(frame,x,1.247,z-.476,1.429,2.467,1.116,.051)
  box(paint,x,2.061,z-.044,1.573,.612,.424,.056)
  box(iron,x,1.127,z-.039,1.316,1.498,.431,.047)
  box(steel,x,.337,z-.027,1.389,.514,.449,.041)
  if(!mid)return
  lid(steelFace,x,1.164,z+.216,1.217,1.324,.084,.036)
  lid(seal,x-.121,1.386,z+.246,.826,.602,.073,.029)
  lid(lens,x-.121,1.405,z+.271,.746,.493,.056,.017)
  lid(frame,x+.423,1.327,z+.294,.239,.421,.096,.018)
  lid(openLight,x+.423,1.441,z+.306,.143,.038,.039,.009)
  lid(seal,x-.094,.97,z+.268,.684,.158,.123,.014)
  lid(nickel,x-.094,.918,z+.326,.708,.044,.114,.012)
  box(rubber,x,.516,z+.197,1.136,.084,.095,.014)
  box(iron,x,2.361,z+.178,1.679,.117,.622,.023)
  box(light,x,2.299,z+.352,1.363,.031,.12)
  const label=(word:string,a:number,y:number,q:number,w:number,h:number,ink=paper)=>
    castText(t,b.theme,word,w,h,ink,Z,(u,v)=>[x+a+u,y+v,z+q+.0021],0,ink,true)
  // The screen carries the hourly rate. The slot and reader are
  // identified by the shapes of the ticket and the magnetic stripe.
  label('P',-.321,2.069,.168,.32,.294,light)
  for(const a of sides){
    lid(iron,x+.027+a*.139,2.078,z+.174,.214,.264,.063,.019)
    box(ochre,x+.031+a*.139,2.132,z+.176,.143,.031,.016)
  }
  label('3 C / H',-.141,1.513,.271,.513,.097,light)
  if(!fine)return
  for(let i=0;i<3;i++)box(steelFace,x+.421,1.271+.035*i,z+.294,.08+.032*i,.012,.005)
  for(let i=0;i<6;i++)box(i===2?openLight:steel,x-.059+i*.047,1.216,z+.269,.033,.033,.013)
  // AC service key, punched speaker and the receipt trough sit on
  // separate removable plates. A warm line grazes the steel controls.
  for(const s of sides){
    t.pipe(nickel,[x+s*.539,.628,z+.193],[x+s*.539,.628,z+.224],.019,8)
    for(const y of [.748,1.753])t.pipe(nickel,[x+s*.563,y,z+.201],[x+s*.563,y,z+.228],.014,7)
    for(let j=0;j<4;j++)box(rubber,x+s*.331,.29+j*.051,z+.195,.437,.018,.034)
  }
  for(let k=0;k<6;k++)box(seal,x+.421,.743+k*.033,z+.221,.187,.012,.019)
  t.pipe(iron,[x+.42,1.568,z+.189],[x+.42,1.568,z+.248],.054,11)
  t.pipe(ochre,[x+.42,1.568,z+.24],[x+.42,1.568,z+.263],.038,11)
  box(openLight,x-.26,1.328,z+.271,.341,.018,.011)
  box(steel,x-.174,1.276,z+.269,.518,.019,.015)
  box(paper,x-.061,.978,z+.268,.49,.026,.016)
  box(steelFace,x-.076,.952,z+.302,.579,.021,.083,.004)
  box(seal,x+.016,.728,z+.213,.469,.141,.039,.013)
  box(steelFace,x+.012,.727,z+.24,.332,.024,.029,.008)
  for(const s of sides)box(nickel,x+s*.743,1.392,z+.037,.041,1.823,.218,.012)
  // Side feeder descends behind the machine, clamped at the bend.
  formedTube(t,steel,[[x+.557,2.247,z-.473],[x+.965,2.247,z-.471],
    [x+.969,2.645,z-.492],[x+.962,2.646,z-.954]],.038,.129,9)
  box(frame,x+.969,2.411,z-.482,.141,.119,.115,.014)
  b.g.lamp([x,2.14,z+.48],light[0],.972,-1)
}

function counter(b:Yard,left:number,right:number,q:number){
  const {box,g,t,mid,fine,ice,dry}=b
  const width=right-left,x=(left+right)*.5
  box(b.frame,x,1.774,q-.168,width,3.487,.52,.04)
  if(ice){
    box(b.skin,x,.571,q+.11,width-.114,1.055,.302,.042)
    box(b.paint,x,2.907,q+.285,width+.131,.493,.61,.033)
  }else if(dry){
    box(b.earth,x,.817,q+.198,width-.316,1.605,.531,.053)
    box(ochre,x,2.866,q+.474,width+.332,.137,1.184)
  }else{
    box(b.skin,x,.641,q+.156,width-.174,1.259,.342,.048)
    box(b.stone,x,1.079,q+.474,width-.051,.191,.973,.036)
  }
  if(!mid)return
  const cells=Math.max(2,Math.round(width/(ice?1.45:dry?3.25:2.45)))
  const gap=(width-.522)/cells
  for(let i=0;i<cells;i++){
    const a=x+gap*(i-(cells-1)*.5)
    if(dry){
      box(b.frame,a,2.17,q+.196,gap-.066,1.33,.384,.028)
      for(let j=0;j<(fine?6:3);j++){
        const y=1.731+j*(fine?.176:.367)
        t.beam(steel,[a-gap*.458,y,q+.427],[a+gap*.458,y,q+.427],fine?.077:.126,.233)
      }
      if(fine){
        box(iron,a,.839,q+.474,gap-.127,1.237,.193,.026)
        box(b.paint,a,.826,q+.611,gap-.241,1.034,.153,.021)
        for(const s of sides)box(nickel,a+s*gap*.28,.853,q+.686,.209,.033,.107)
      }
    }else{
      const low=ice?1.112:1.208,high=ice?2.622:2.749,z=q+.101
      if(ice)g.sheet(tile.equipment,0x5a6870,[[a-gap*.461,high,z],[a+gap*.461,high,z],
        [a+gap*.461,low,z],[a-gap*.461,low,z]],Z)
      else boothWindow(b,a,low,high,z,.922*gap,i===0,i)
      box(steel,a-gap*.5,1.989,q+.174,.094,1.933,.268)
      if(fine)box(b.frame,a,.529,q+(ice?.246:.326),gap-.056,.788,.109,.023)
    }
  }
  if(ice){
    box(steel,x,1.067,q+.351,width+.083,.122,.61,.015)
    for(const k of [-1,1])box(b.light,x+k*.21*width,2.647,q+.366,.315*width,.074,.161)
  }else if(dry){
    for(const s of sides)t.beam(iron,[x+s*.43*width,2.581,q+.223],
      [x+s*.43*width,2.817,q+.922],.071,.065)
  }else{
    box(nickel,x,1.156,q+.909,width-.318,.043,.132)
    box(b.frame,x,2.833,q+.262,width-.197,.154,.538)
  }
}

// The porch lies entirely inside the signed garage lot. There is a low
// wheel stop on the service side and no plinth across the pedestrian side.
export function foyer(b:Yard,right:number){
  const {v,t,mid,fine,box,slab,g,ice,dry}=b
  const left=3.398,back=v-4.198,rx=5.553
  const width=right-left,x=(left+right)*.5
  const pts:V[]=[[3.38,0,v],[right,0,v],[right,.044,v-.399],[3.38,.044,v-.399]]
  g.heatedFloor(()=>t.face(pts,b.asphalt,[0,1,0]))
  slab(b.stone,left,right,v-10.27,back,.026,3.671)
  box(b.frame,right-.194,1.794,v-2.373,.456,3.544,4.398,.043)
  box(b.skin,x,3.438,v-2.228,width-.023,.462,4.327,.044)
  box(b.paint,x,3.153,v-.362,width-.219,.26,.457,.026)
  if(!ice){
    const base=dry?.281:.196
    box(b.frame,3.644,1.719,v-.953,base,3.394,dry?.634:.331,.026)
    if(mid){
      const front=v-(dry?.641:.795)
      box(b.paint,3.644,1.221,front,.211,1.617,.078,.014)
      box(b.light,3.644,1.984,front+.023,.14,.064,.053)
      if(fine)for(const y of [.224,2.243])box(steel,3.644,y,front-.151,.279,.211,.364,.021)
    }
  }
  pay(b,rx,v-3.33)
  indoors(g,()=>counter(b,7.243,right-.543,back+.36))
  if(!mid)return
  box(steel,rx,2.749,back+.127,3.328,.684,.414)
  b.lid(b.frame,rx,2.788,back+.402,3.197,.561,.127,.037)
  for(let j=0;j<9;j++){
    const u=rx+(j-4)*.331
    box(j===4?openLight:seal,u,2.795,back+.397,.294,.367,.072,.023)
    if(fine&&j!==4)box(nickel,u,2.716,back+.417,.149,.061,.049)
  }
  // Keep the public side open. The heated sill on the snow porch has
  // a deep two-stage air curtain. Desert shade projects over the controls.
  if(ice){
    box(b.frame,rx,3.112,v-1.09,3.906,.289,.891,.047)
    box(b.light,rx,2.973,v-.883,3.446,.064,.182)
    for(const a of [3.646,7.529]){
      box(b.skin,a,1.792,v-1.003,.289,3.523,.716,.045)
      box(ochre,a,.772,v-.65,.211,.301,.032)
      if(fine)box(steel,a,1.991,v-.655,.134,1.871,.083,.014)
    }
    indoors(g,()=>{
      box(seal,rx,.045,v-.837,3.357,.017,.541)
      if(fine)for(let i=0;i<31;i++)box(steel,rx+(i-15)*.106,.057,v-.831,.064,.014,.488)
    })
  }else if(dry){
    const n=fine?9:4
    for(let j=0;j<n;j++)box(iron,rx,2.989,v-.692-j*(1.549/n),3.241,.109,1.087/n,.012)
    for(const s of sides)
      box(b.frame,rx+s*1.432,3.174,v-1.371,.078,.519,2.113,.011)
    box(b.light,rx,3.137,v-2.612,2.631,.174,.114)
  }else{
    box(b.frame,x,3.034,v-2.162,width-.337,.41,.368,.041)
    for(const a of [rx,right-2.779]){
      box(iron,a,2.831,v-2.174,2.518,.111,.374,.023)
      box(b.light,a,2.778,v-2.138,2.237,.043,.119)
    }
  }
  if(!fine)return
  indoors(g,()=>{
    for(const a of [rx-1.027,rx+1.034]){
      box(iron,a,.056,v-2.393,.193,.039,.778,.007)
      for(let i=0;i<4;i++)box(ochre,a,.071,v-2.685+i*.19,.147,.026,.084,.011)
    }
  })
  box(steel,right-.469,.536,v-.493,.123,.912,.381,.031)
  box(ochre,right-.441,.883,v-.319,.128,.147,.064)
  for(const a of [.232,.813,1.396])box(nickel,right-.422,a,v-.396,.094,.173,.177,.017)
}
