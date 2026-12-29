import type { Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, pair } from '../tenants/workbench'
import type { DiningRoom } from './diningPlan'
import { lightfall } from './diningLightfall'

const verdigris=metal.ceramic(0x3b7270),celadon=metal.ceramic(0x8caba0)
const iron=metal.carbon(0x2e3437),bronze=metal.turned(0xbf8946)
const saffron=metal.enamel(0xb7612d),lacquer=metal.enamel(0x652b25)
const paper=metal.grit(0xd4bf99),clay=metal.ceramic(0x995236)
const graphite=metal.grit(0x373237),ash=metal.grit(0x54362a)
const burl=metal.grit(0x946043),ink=metal.cord(0x282733),flax=metal.cord(0xc1a576)
type Cut=[number,number,number]

// A strip of intarsia has a visible face and the four edge returns into
// the wall lining. Vary the depth for the overlapping pieces. Coordinates
// here are in the visitor's frame, independent of tenancy handedness.
function strip(b:Bench,x:number,m:Coating,d:number,points:Cut[]){
  const {t,at,view}=b
  const end=points.length-1
  function edge(i:number,depth:number,top:boolean){
    const p=points[i]
    return at(x+p[0],top?p[2]:p[1],depth)
  }
  const back=.174
  for(let i=1;i<=end;i++){
    const a=i-1
    t.face([edge(a,d,false),edge(i,d,false),edge(i,d,true),edge(a,d,true)],m,view[0])
    t.face([edge(a,d,true),edge(i,d,true),edge(i,back,true),edge(a,back,true)],m,[0,1,0])
    t.face([edge(a,d,false),edge(i,d,false),edge(i,back,false),edge(a,back,false)],m,[0,-1,0])
  }
  for(const i of [0,end])
    t.face([edge(i,d,false),edge(i,d,true),edge(i,back,true),edge(i,back,false)],m,[i?1:-1,0,0])
}

function ridge(b:Bench,x:number,flip:number){
  const {box,ice,dry,fine}=b
  // Three independently sawn shelves. The wall wash catches each cut
  // edge. The exposed sky between the ridge and brass is the wall.
  const far=ice?paper:dry?clay:celadon
  const near=ice?celadon:dry?burl:verdigris
  const skyline=ice?[1.457,1.59,1.601,1.967,1.847,1.583,1.553,1.407,1.541,1.699]:
    dry?[1.767,1.714,1.657,1.251,1.128,1.19,1.716,1.717,1.511,1.413]:
    [1.39,1.624,1.653,1.486,1.766,1.994,1.624,1.529,1.671,1.591]
  const hill=ice?[1.177,1.28,1.32,1.603,1.347,1.244,1.174,1.217,1.43]:
    dry?[1.38,1.281,1.168,1.055,1.017,1.097,1.256,1.551,1.299]:
    [1.267,1.374,1.182,1.087,1.104,1.344,1.427,1.357,1.502]
  function range(y:number[],m:Coating,d:number,left:number,bottom:number){
    if(flip<0)y.reverse()
    strip(b,x,m,d,y.map((q,i)=>[left*(2*i/(y.length-1)-1),bottom,q]))
  }
  range(skyline,far,.194,.831,.926)
  range(hill,near,.212,.807,.856)
  range([1.116,1.186,.989,.941,.91,.904,1.005,1.252],
    dry?lacquer:ice?verdigris:iron,.232,.783,.788)
  box(bronze,x+.129*flip,.811,.213,.895,.02,.072)
  // A thin bank of low cloud glints under the lamp.
  box(bronze,x+.314*flip,1.877,.189,.754,.026,.037)
  box(far,x+.451*flip,1.829,.19,.573,.018,.046)
  if(fine){
    box(paper,x-.372*flip,.771,.205,.748,.012,.065)
    box(near,x-.128*flip,.724,.188,.481,.018,.029)
    box(bronze,x-.227*flip,.641,.188,.259,.01,.032)
  }
}

function roaster(b:Bench,x:number,sign:number){
  const {box,ice,dry,fine}=b
  // Hammered copper laminations on a bed of folded charred oak. An
  // interrupted pair of nested heat curves sits across the joints.
  const pitch=.196
  for(let k=-3;k<=3;k++){
    const u=x+k*pitch
    box(k%2===0?ash:graphite,u,1.372,.183,pitch-.009,1.34,.018)
    if(fine)box(iron,u-.062,1.374,.195,.021,1.287,.017)
  }
  const bands=[dry?bronze:clay,ice?paper:bronze,ice?verdigris:lacquer]
  for(let i=0;i<3;i++){
    const n=fine?16:9,dx=.732-.131*i
    const line:Cut[]=[]
    for(let k=0;k<=n;k++){
      const s=2*k/n-1,phi=sign*s
      const y=1.266+.141*i+.273*phi+.236*Math.cos(3.06*(phi+.187))
      const a=.103+.098*Math.sin(Math.PI*k/n)
      line.push([s*dx,y,y+a])
    }
    strip(b,x,bands[i],.225+.019*i,line)
  }
  for(let i=0;i<2;i++)box(i?bronze:iron,x+sign*(.119+.106*i),.922-.081*i,.197,
    i?.719:.937,.028,.068)
}

function mill(b:Bench,x:number,sign:number){
  const {box,dry,ice,fine}=b
  // Split veneers follow the timber figure. Each leaf runs to a real
  // end tenon at the central seam, with a few bands left dark.
  const w=.794
  for(const s of pair){
    const u=x+s*.413
    box(s===sign?ash:burl,u,1.392,.181,w,1.428,.034)
    for(let j=0;j<5;j++){
      const y=.741+.216*j
      const z=.216+j*.007+(s>0?.001:0)
      const c=j===1||j===4?dry?bronze:paper:j===2?ice?clay:saffron:j===0?iron:burl
      const line:Cut[]=[]
      for(let k=0;k<=5;k++){
        const t=k/5
        const width=.056+.051*Math.sin(t*3.141)
        const base=y+(.226+.075*(s===sign?1:0))*t+.057*Math.sin((t+.25*j)*4.812)
        line.push([s*(.042+.739*t),base,base+width])
      }
      if(s<0)line.reverse()
      strip(b,x,c,z,line)
    }
    if(fine)for(const h of [.758,2.041])b.bolt(u+s*.317,h,.198,.01)
  }
  box(bronze,x,1.354,.192,.021,1.57,.041)
}

function curtain(b:Bench,x:number,sign:number){
  const {box,dry,fine}=b
  // Three hung lengths of loom cloth. The shift in the hem and the
  // broken contour above it read through the ribbed noodle-house glass.
  box(bronze,x,2.109,.188,1.682,.051,.053)
  for(let j=0;j<3;j++){
    const u=x+sign*(j-1)*.507,y=[.666,.814,.757][j]
    const w=.478,c=j===1?dry?clay:verdigris:ink
    box(c,u,1.05+y*.5,.189,w,2.116-y,.041)
    const r=.049*j
    strip(b,u,j===2?bronze:flax,.226,[
      [-.221,1.02+r,1.047+r],[-.134,1.238+r,1.331+r],
      [-.028,1.289+r,1.461+r],[.036,1.577+r,1.69+r],
      [.121,1.809+r,1.888+r],[.218,1.862+r,1.89+r],
    ])
    if(fine){
      box(j===1?bronze:burl,u,y+.031,.211,w-.029,.026,.015)
      for(const s of pair)box(ash,u+s*.198,2.097,.214,.04,.121,.029)
    }
  }
}

function grill(b:Bench,x:number,sign:number){
  const {box,fine}=b
  // Heat-oxidised iron faces under a broad top rail. Three different
  // depths break up reflections from the hot pass on the opposite wall.
  box(ash,x,1.378,.183,1.608,1.305,.033)
  for(let i=-5;i<=5;i++){
    const a=x+i*.132*sign
    const height=.817+.209*Math.sin(i*.779)
    const v=1.386+.128*Math.cos(.642*i)
    const z=.214+.016*((6+i)%3)
    box(i===0?bronze:i<0?iron:clay,a,v,(z+.176)*.5,.106,height,z-.176)
    if(fine)box(i<0?burl:bronze,a,v-.284,z+.004,.069,.022,.019)
  }
  box(bronze,x,2.021,.203,1.64,.038,.059)
}

function vault(b:Bench,x:number,sign:number){
  const {box,ice,dry,fine}=b
  // A single large ceramic relief in three fragments, set into the
  // wall lining with an inlaid line of brass that catches the wash.
  const o=x-sign*.177
  box(iron,o,1.328,.182,1.081,1.347,.03)
  box(dry?paper:celadon,x+sign*.519,1.43,.185,.284,1.409,.034)
  const n=fine?16:9,arc:Cut[]=[]
  for(let i=0;i<=n;i++){
    const u=2*i/n-1
    const y=Math.sqrt(1-u*u)
    arc.push([.461*u,.981+.113*(u*sign+1),1.39+.529*y])
  }
  strip(b,o,ice?lacquer:clay,.221,arc)
  box(bronze,o,1.231,.215,.498,.034,.057)
  box(paper,o-sign*.171,.897,.206,.482,.05,.061)
  if(fine)for(let k=0;k<4;k++)box(iron,x+sign*.522,1.858-k*.261,.211,.261,.014,.034)
}

export function portrait(b:Bench,p:DiningRoom){
  const start=b.t.pos.length/3,x=p.door*p.side
  const sign=p.index%2?1:-1
  switch(p.sash){
    case 'tea':ridge(b,x,sign);break
    case 'coffee':roaster(b,x,sign);break
    case 'bread':mill(b,x,sign);break
    case 'steam':curtain(b,x,sign);break
    case 'grill':grill(b,x,sign);break
    case 'bistro':vault(b,x,sign);break
  }
  lightfall(b,start,x,2.369,.34,.798,true)
}
