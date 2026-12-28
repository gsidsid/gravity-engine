import { metal } from '../../../port/metalwork'
import { type Yard, ink, rib, zinc } from '../../../urban/admiralty/works'
import { inscription } from '../../../urban/estates/front'
import { cast, intake, pad, slab, weld } from '../../fabric/armour'
import { inland } from '../../harbours/reveal'
import { hands, ochre, rim, steel } from '../section'

const screen=metal.glass(0x132631),shell=metal.ceramic(0xc2cace)
const clay=metal.enamel(0x813b27),brass=metal.turned(0xaf805a)
const check=metal.optic(0xb9ded5),heat=metal.optic(0xf3b669)

// The two control bays sit behind the solid highway railing. A service
// hatch faces the outside gallery. The opposite face looks into traffic.
function access(b:Yard){
  const {box,t,fine,mid}=b
  slab(b,[0,4.133,12.551,6.417,.643],21.041,22.036,b.service,.116)
  slab(b,[4.57,2.954,2.395,4.837,.432],21.817,22.194,cast,.156)
  slab(b,[4.577,3.713,1.636,1.977,.202],22.038,22.31,screen,.116)
  box(b.hull,-1.349,4.827,22.048,8.236,2.436,.398,mid?.174:0)
  if(!mid)return
  inscription(b.g,'CONTROL',[-1.349,4.894,22.233],7.243,1.439,check,true,true,.052)
  intake(b,-1.264,2.314,22.032,7.259,1.444,5)
  box(steel,4.018,2.1,22.218,.311,.757,.221)
  box(ink,3.167,3.273,22.046,.419,.827,.168)
  box(heat,3.166,3.481,22.136,.237,.137,.068)
  if(fine)for(const s of hands){
    box(rim,5.626,2.803+s*1.464,22.187,.323,.521,.221,.047)
    t.pipe(zinc,[4.018,2.109+s*.242,22.247],[4.018,2.109+s*.242,22.438],.077,8)
    for(let j=0;j<3;j++)box(ochre,-1.349+s*(3.519+j*.139),3.724,22.181,.077,.279,.184)
  }
  if(fine)t.pipe(rim,[4.018,1.831,22.421],[4.018,2.371,22.421],.063,8)
}

function code(r:Yard,x:number,y:number,z:number,id:string){
  r.box(rib,x,y,z,2.311,1.117,.394,r.mid?.127:0)
  if(!r.mid)return
  inscription(r.g,id,[x,y,z+.191],1.578,.839,check,true,true,.046)
  for(const s of hands)r.box(ochre,x+s*.963,y,z+.179,.127,.647,.113)
}

// Long corner glazing below the control room, beside an opaque instrument
// stair. Its two load posts connect directly to the occupied span above.
function lookout(r:Yard,id:string){
  const {box,t,mid,fine}=r
  pad(r,0,-18.828,13.931,6.454,2.186,3.193,.816,r.service,.184)
  pad(r,-1.791,-18.932,9.678,5.97,2.914,6.663,1.129,screen,.117)
  pad(r,4.831,-18.891,3.73,6.315,2.711,7.353,.59,r.hull,.196)
  pad(r,-.441,-18.746,14.372,7.191,6.287,7.704,.968,r.hull,.298)
  box(ink,-1.881,6.427,-15.539,9.824,.413,1.038)
  box(rim,-1.868,3.213,-15.594,9.947,.427,.791)
  for(const s of hands){
    pad(r,s*5.391,-16.734,1.739,1.843,7.483,9.593,.328,r.service,.164)
    box(weld,-1.764+s*3.605,4.786,-15.908,.644,3.556,.624,.096)
    if(mid)t.beam(r.lip,[-1.764+s*3.605,5.058,-15.946],[-1.764+s*2.169,6.494,-15.946],.226,.711)
  }
  code(r,4.81,5.542,-15.698,id)
  if(!mid)return
  for(let j=-2;j<=2;j++){
    const u=-1.755+j*1.231
    box(steel,u,4.738,-15.909,.139,3.314,.183)
    if(fine)box(rim,u,4.911,-15.815,.077,2.778,.073)
  }
  box(cast,-1.733,3.627,-15.916,6.138,.827,.187)
  inscription(r.g,'SCAN',[-1.742,3.644,-15.834],2.979,.567,check,true,true,.028)
  intake(r,4.797,3.956,-15.738,2.209,1.218,5)
  if(fine)for(const k of hands){
    const a=-1.739+k*2.278
    box(weld,a,3.624,-15.832,.989,.36,.167)
    for(let j=-1;j<=1;j++)box(j===-1?heat:ink,a+j*.261,3.643,-15.731,.157,.193,.076)
  }
}

// Two separately sealed view ports. The sills contain removable warm
// air cassettes, and the air knife is supplied through the jacket above.
function pressure(r:Yard,id:string){
  const {box,t,mid,fine}=r
  pad(r,0,-18.977,13.417,6.322,2.218,7.988,1.088,r.service,.238)
  pad(r,0,-18.891,14.579,7.819,6.443,8.239,1.31,shell,.336)
  for(const k of hands){
    const u=k*3.654
    slab(r,[u,4.879,4.77,4.043,.754],-16.451,-15.473,shell,.211)
    slab(r,[u,5.032,4.292,2.856,.566],-15.641,-15.177,ink,.156)
    slab(r,[u,5.138,3.821,2.237,.394],-15.249,-15.016,screen,.077)
    box(r.lip,u,3.593,-15.481,4.623,.637,1.089,.083)
    if(!mid)continue
    intake(r,u,3.604,-14.943,3.931,.404,2)
    box(heat,u,3.168,-15.429,2.976,.126,.211)
    for(const j of hands){
      const a=u+j*1.654
      box(rim,a,5.139,-15.024,.143,2.109,.164)
      if(fine)for(const y of [4.349,5.878])t.pipe(zinc,[a,y,-14.967],[a,y,-14.841],.056,6)
    }
    if(fine){
      t.beam(weld,[u-1.407,4.163,-14.868],[u+.04,5.61,-14.868],.083,.123)
      t.pipe(steel,[u-1.385,4.173,-15.142],[u-1.385,4.173,-14.736],.127,10)
    }
  }
  pad(r,0,-15.885,2.744,1.141,2.743,7.345,.366,r.lip,.177)
  code(r,0,4.689,-15.286,id)
  if(!mid)return
  intake(r,0,5.967,-15.322,1.757,.897,4)
  t.pipe(steel,[-5.792,6.818,-15.056],[5.789,6.818,-15.056],.222,fine?14:8)
  for(let j=-2;j<=2;j++)box(cast,j*2.724,6.809,-15.089,.324,.638,.77,.058)
}

// The offset cab occupies the upstream half of each control bay. The
// other half is an open filter rack. Dust pots drop below the copper
// collars and can be removed without interrupting the view of the lanes.
function dust(r:Yard,id:string){
  const {box,t,mid,fine}=r
  const a=-3.394
  pad(r,0,-18.957,13.549,6.127,2.078,2.894,.692,r.service,.117)
  pad(r,0,-19.825,12.793,4.335,2.724,7.781,.397,clay,.172)
  pad(r,a,-18.731,6.789,5.713,2.538,6.819,.683,r.hull,.151)
  pad(r,-.341,-18.946,14.438,6.361,6.626,7.936,.784,r.service,.266)
  slab(r,[a,4.991,6.659,2.957,.427],-16.416,-15.637,rib,.121)
  slab(r,[a,5.021,6.013,2.339,.396],-15.78,-15.512,screen,.079)
  box(steel,a,3.601,-15.703,6.514,.418,.846,.073)
  box(ink,a,3.031,-15.789,5.842,.616,.437)
  box(oxblood,.71,4.911,-16.421,1.771,4.693,3.623,.159)
  code(r,.397,4.854,-14.532,id)
  for(const s of hands){
    const x=s>0?5.141:2.967
    box(r.lip,a+s*1.591,5.021,-15.56,.252,2.447,.419)
    t.pipe(weld,[x,2.731,-16.587],[x,6.805,-16.587],.886,mid?14:8)
    t.pipe(brass,[x,3.518,-16.587],[x,5.327,-16.587],.961,mid?14:8)
    box(ochre,x,2.913,-16.166,1.348,.782,2.928,.096)
    if(!mid)continue
    for(const y of [3.622,5.289]){
      t.pipe(seal,[x,y-.126,-16.587],[x,y+.127,-16.587],1.017,fine?16:10)
      box(steel,x,y,-15.618,.883,.41,.27)
      if(fine)for(const k of hands)
        t.pipe(zinc,[x+k*.291,y,-15.578],[x+k*.291,y,-15.373],.081,6)
    }
    t.pipe(ink,[x,5.483,-16.571],[x,6.412,-16.571],.926,mid?14:8)
    box(steel,x,5.996,-15.691,.683,.537,.211)
    box(heat,x,5.983,-15.569,.441,.131,.113)
    // Cast outlets couple both separator heads to the return manifold.
    t.pipe(weld,[x,6.636,-15.934],[x,6.636,-15.457],.258,fine?12:8)
    box(steel,a+s*2.446,6.821,-15.438,.342,.956,1.744)
  }
  t.beam(r.hull,[a,7.219,-16.012],[a,6.437,-14.663],.228,7.313)
  if(!mid)return
  t.beam(ochre,[a,6.764,-15.857],[a,6.079,-14.539],.171,7.42)
  inscription(r.g,'INSPECT',[a,3.028,-15.587],4.34,.508,check,true,true,.046)
  t.pipe(brass,[2.184,6.636,-15.477],[5.933,6.636,-15.477],.186,fine?12:8)
  for(const x of [1.233,6.273]){
    box(oxblood,x,4.754,-15.764,.454,4.236,.791,.061)
    if(fine)for(const y of [3.633,5.327])box(rim,x,y,-15.426,.623,.29,.299,.047)
  }
}
const seal=metal.elastic(0x241f1f),oxblood=metal.enamel(0x6d2c1d)

export function inspectionCabin(d:Yard,s:1|-1){
  const b=inland(d,0,0),road=s<0?d:b
  pad(road,0,-18.981,13.682,6.037,.061,2.493,.731,d.spine,.182)
  access(s<0?b:d)
  if(d.ice)pressure(road,s<0?'AB':'CD')
  else if(d.dry)dust(road,s<0?'AB':'CD')
  else lookout(road,s<0?'AB':'CD')
}
