import { type V } from '../../vessel/geometry'
import { bole, mix, offset, random, stem, type Growth, type Plant } from './wood.ts'
import { flush, shelter } from './foliage.ts'

// The planting bed is just 1.84 m front to back. These are trained street
// cultivars, kept broad along the kerb and narrow across the footway.
function twig(p:Plant,root:V,knee:V,end:V,key:number,length:number,terminal=false){
  const {level}=p
  const gauge=length*.074
  const elbow=mix(knee,end,.573)
  const path:Growth[]=level===0?[[root,gauge],[knee,gauge*.766],[end,.013]]:
    [[root,gauge],[knee,gauge*.766],[offset(elbow,0,.035,.017),gauge*.511],[end,.011]]
  stem(p,path,[p.free?5:3,4,6][level],key)
  const axis=Math.atan2(end[2]-knee[2],end[0]-knee[0])
  flush(p,end,axis,length,key,terminal,knee)
}
type Limb=[station:number, x:number, y:number, z:number, length:number, terminal?:boolean]
function laterals(p:Plant,wood:Growth[],buds:Limb[],seed:number) {
  for(const [i,x,y,z,len,tip] of buds){
    const root=wood[i][0],end:V=[x,y,z],key=seed++
    const knee=offset(mix(root,end,.476),random(key*9)*.156-.078,
      p.bed.dust?.147:.111*random(key*9+1)-.127,(random(key*9+2)-.5)*.197)
    twig(p,root,knee,end,key,len,tip)
  }
}

// Two open crowns. One tree was headed back at a utility line, the
// other was allowed a second, lower scaffold on the street side.
function hornbeam(p:Plant){
  const k=p.variant
  const trunk:Growth[]=[
    [[-.847,.541,-.043],.233],[[-.852,.687,-.034],.161],
    [[-.834,.964,-.052],.125],[[-.768,1.28,-.07],.111],
    [[-.752,1.553,.013],.115],[[-.858,1.813,.079],.092],
    [[k?-1.153:-1.014,2.199,.081],.074],[[k?-1.353:-1.132,2.637,.027],.058],
    [[k?-1.406:-1.073,2.986,-.109],.044],[[k?-1.308:-1.01,3.511,-.038],.026],
    [[k?-1.244:-1.058,k?3.864:4.017,.025],.012],
  ]
  bole(p,trunk,31+k)
  const fork:Growth[]=k?[
    [trunk[4][0],.076],[[-.541,1.814,-.059],.069],[[-.311,2.119,-.162],.057],
    [[-.029,2.627,-.128],.043],[[.044,3.017,.043],.038],[[.091,3.566,.179],.017],
  ]:[
    [trunk[5][0],.079],[[-.646,2.195,.049],.067],[[-.421,2.597,.033],.056],
    [[-.353,3.021,.123],.047],[[-.26,3.455,-.032],.034],[[-.434,3.885,.059],.014],
  ]
  stem(p,fork,[4,6,10][p.level],71+k)
  laterals(p,trunk,k?[
    [5,-1.196,2.478,.491,.541],[6,-1.744,2.474,.063,.496],[6,-1.264,2.677,-.411,.443],
    [7,-1.837,3.147,-.136,.398],[7,-1.512,3.032,.478,.461],
    [8,-.796,3.036,-.435,.51],[8,-1.761,3.507,.038,.405,true],
    [9,-1.322,3.708,.397,.468,true],[9,-.89,3.69,-.169,.439,true],
  ]:[
    [5,-1.197,2.198,-.422,.486],[5,-1.488,2.167,.222,.489],
    [6,-1.133,2.674,.448,.531],[6,-1.741,2.729,-.127,.516],
    [7,-1.537,3.104,.28,.565],[7,-1.087,3.116,-.461,.466],
    [8,-1.622,3.452,-.189,.388,true],[8,-.913,3.489,.401,.537],
    [9,-1.38,3.821,.046,.489,true],
  ],199+k*127)
  laterals(p,fork,k?[
    [1,-.449,2.184,.279,.443],[2,.399,2.479,-.195,.456],
    [3,-.538,2.806,.456,.506],[3,.228,2.929,.399,.493],
    [4,-.353,3.41,-.36,.448],[4,.386,3.471,-.142,.408,true],
    [5,-.23,3.805,.218,.409,true],
  ]:[
    [1,-.454,2.269,.437,.523],[1,-.261,2.585,-.377,.482],
    [2,.067,2.773,.274,.578],[3,-.296,3.152,-.418,.566],
    [3,.212,3.183,.129,.498],[4,.019,3.603,-.142,.409,true],
    [4,-.466,3.653,.396,.462,true],
  ],446+k*127)
  flush(p,trunk[10][0],-1.03,.566,523+k,true)
  flush(p,fork[5][0],1.443,.513,657+k,true)
}

// Snow pressure bends the low fans down. The younger branches straighten
// nearer the leader. The second stock has a lost leader and a side shoot
// filling the gap. Whorls are staggered so the trunk still reads in gaps.
function fir(p:Plant) {
  const k=p.variant
  const trunk:Growth[]=[
    [[-.83,.54,-.063],.193],[[-.832,.682,-.061],.146],
    [[-.819,.94,-.052],.111],[[-.844,1.328,-.03],.096],
    [[-.823,1.829,.014],.088],[[-.817,2.273,.026],.074],
    [[-.842,2.758,-.012],.062],[[-.788,3.211,-.044],.051],
    [[k?-.891:-.749,3.672,.03],.032],[[k?-.912:-.74,k?3.918:4.097,.074],.014],
  ]
  bole(p,trunk,53+k)
  if(k){
    const fork:Growth[]=[[trunk[6][0],.047],[[-.482,3.006,.056],.043],
      [[-.341,3.334,.017],.03],[[-.309,3.821,.046],.014]]
    stem(p,fork,[4,6,9][p.level],76)
    flush(p,fork[3][0],1.963,.413,158,true)
    flush(p,fork[2][0],-.047,.405,145,true)
  }
  for(let i=0;i<6;i++){
    const n=i<2?4:3
    const root=trunk[i+3][0]
    for(let j=0;j<n;j++){
      const key=240+17*i+3*j+k*97
      const a=j*2*Math.PI/n+i*1.39+.243*k+.14*random(key)
      const l=(.763-.097*i+random(key)*.148)*(k?.937:1)
      const y=(random(key+3)-.512)*.318+.041*i
      const end=offset(root,l*Math.cos(a),y,.72*l*Math.sin(a))
      const elbow=offset(mix(root,end,.34),0,.104-.016*i,.033*Math.cos(a))
      twig(p,root,elbow,end,key,.571-.053*i,i===5)
    }
  }
  flush(p,trunk[9][0],3.649,.517,157+k*11,true)
}

// The smaller, drought trained cultivar carries its seed pods on strong
// horizontal forks. The two stems splay above the dripper, leaving a
// bright gap below the wind-flattened upper fan.
function acacia(p:Plant){
  const k=p.variant
  const trunk:Growth[]=[
    [[-.89,.537,-.037],.237],[[-.844,.675,-.026],.178],
    [[-.774,.878,.031],.133],[[-.873,1.179,.088],.121],
    [[-.927,1.464,.081],.118],[[k?-.66:-1.096,1.797,.011],.088],
    [[k?-.481:-1.269,2.082,-.085],.072],[[k?-.353:-1.271,2.636,-.095],.053],
    [[k?.033:-1.44,3.063,.037],.036],[[k?.213:-1.607,3.444,.127],.017],
  ]
  bole(p,trunk,89+k)
  const fork:Growth[]=k?[
    [trunk[4][0],.084],[[-1.167,1.897,.026],.078],[[-1.157,2.246,-.03],.062],
    [[-1.456,2.704,.126],.049],[[-1.644,2.921,.061],.019],
  ]:[
    [trunk[3][0],.087],[[-.472,1.575,.087],.079],[[-.281,2.187,.112],.062],
    [[-.213,2.671,-.013],.054],[[.221,3.088,-.086],.019],
  ]
  stem(p,fork,[4,7,10][p.level],95+k)
  laterals(p,trunk,k?[
    [5,-.281,2.001,.414,.463],[6,.067,2.318,-.311,.478],[7,.435,2.777,.36,.469],
    [7,-.362,3.13,-.288,.537],[8,.631,3.334,-.057,.449],
    [8,-.367,3.618,.241,.486],[8,.111,3.512,-.409,.416],
  ]:[
    [5,-1.576,2.108,.321,.472],[6,-1.718,2.595,-.41,.492],
    [7,-.785,2.872,-.313,.59],[7,-1.382,3.178,.437,.53],
    [8,-1.858,3.217,-.227,.491],[8,-1.189,3.514,-.366,.528],
    [9,-.968,3.734,.068,.463,true],
  ],614+k*128)
  laterals(p,fork,k?[
    [1,-1.581,1.961,-.063,.452],[2,-.996,2.582,.416,.523],
    [3,-1.731,2.912,-.326,.45],[3,-1.014,3.199,-.379,.493],
    [4,-1.394,3.327,.317,.471],
  ]:[
    [1,-.346,2.225,-.377,.417],[2,.138,2.585,.449,.52],
    [3,.351,3.132,.341,.506],[3,-.28,3.274,-.152,.563],
    [4,.539,3.37,-.306,.495],
  ],879+k*128)
  flush(p,trunk[9][0],1.856,.513,991+k,true)
  flush(p,fork[4][0],2.931,.516,893+k)
}

export function sapling(p:Plant) {
  const {bed:{g,dust,ice}}=p
  const start=g.pos.length
  if(ice)fir(p)
  else if(dust)acacia(p)
  else hornbeam(p)
  // Shoulder blades can overshoot a petiole by a few centimetres in a
  // tightly pruned fan. The same smooth limit also applies to that rim.
  for(let i=start;i<g.pos.length;i+=3){
    if(g.pos[i]>=-1.927&&Math.abs(g.pos[i+2])<=.671&&g.pos[i+1]<=4.22)continue
    const q=shelter([g.pos[i],g.pos[i+1],g.pos[i+2]])
    g.pos[i]=q[0]
    g.pos[i+1]=q[1]
    g.pos[i+2]=q[2]
  }
}
