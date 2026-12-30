import { ink, rib, sides, zinc, type Yard } from '../../urban/admiralty/works'
import { type Coating, type Axes } from '../../vessel/geometry'
import { cast, intake, pad, safety, screw, slab, up, weld } from '../fabric/armour'
import { bronze, copper, frost, jade, leaf, moss, plum, routes, shade, slip } from './finishes'

const front:Axes=[[0,0,1],[1,0,0],[0,1,0]]

// Fork pockets are open end to end. All pallet loads sit on the same
// 352 mm cast skid, with the two replaceable outer runners wider.
function skid(d:Yard,x:number,z:number,w:number,v:number) {
  for(const k of [-1,0,1])
    d.box(ink,x+k*(w*.5-.312),.128,z,k?.349:.239,.256,v-.376,.044)
  pad(d,x,z,w,v,.219,.352,.191,rib,.028)
  if(d.mid)for(const k of sides)
    d.box(safety,x+k*(w*.5-.338),.274,z+v*.5,.267,.097,.069)
}

// Two independent refrigeration circuits. The smaller uncapped rack
// uses the same footprint as an outgoing insulated transfer case.
function cold(d:Yard,x:number,z:number,sealed:boolean) {
  skid(d,x,z,2.766,2.514)
  const {box,mid,fine,t}=d
  if(sealed){
    pad(d,x,z,2.546,2.253,.318,2.381,.214,frost,.076)
    for(const y of [.587,2.136])pad(d,x,z,2.647,2.341,y,y+.116,.203,plum,.034)
    slab(d,[x-.389,1.419,1.578,1.321,.198],z+1.084,z+1.198,d.spine,.054,d.lip)
    intake(d,x+.797,1.499,z+1.137,.56,.896,7)
    box(jade,x+.798,.891,z+1.156,.421,.109,.093)
    if(!mid)return
    box(d.sheen,x-.401,1.532,z+1.199,1.348,.759,.068)
    box(ink,x-.353,1.061,z+1.228,.843,.097,.204)
    for(const k of sides) {
      box(d.lip,x+k*.704,2.377,z,.179,.115,1.837,.021)
      if(fine)for(const s of sides)screw(d,x-.389+k*.672,1.422+s*.555,z+1.199,.041)
    }
  }else{
    // Liquid-nitrogen transfer vessels share a restraint cage and
    // carry individual gas collars with bronze bleed fittings.
    for(const s of sides)for(const k of sides){
      const a=x+1.149*s,b=z+1.01*k
      box(weld,a,1.147,b,.124,1.654,.113,.022)
      box(safety,a,1.901,b,.181,.091,.172,.022)
    }
    for(const s of sides) {
      box(plum,x,1.691,z+1.018*s,2.337,.145,.145)
      box(rib,x+1.142*s,1.677,z,.145,.176,2.017)
    }
    for(const q of [-1,0,1])for(const s of sides){
      const u=x+q*.722,b=z+s*.451
      t.turn(frost,[u,0,b],[[.336,0],[.336,.242],[.479,.316],
        [1.352,.316],[1.474,.198],[1.474,0]],fine?16:8,up)
      t.band(plum,[u,0,b],.911,1.064,.329,.302,.007,mid?12:8,up)
      t.pipe(bronze,[u,1.436,b],[u,1.657,b],.103,mid?10:6)
      if(mid)t.pipe(d.lip,[u-.143,1.571,b],[u+.146,1.571,b],.047,6)
    }
  }
}

// Open seedling racks are staggered so the drip manifold remains
// accessible. The small return crates contain soil plug trays only.
function seedlings(d:Yard,x:number,z:number,full:boolean) {
  const {box,mid,fine,t}=d
  skid(d,x,z,3.241,2.463)
  const h=full?2.531:1.213
  for(const s of sides)for(const k of sides)
    box(weld,x+s*1.356,h*.5+.189,z+k*.978,.116,h-.266,.135,.017)
  for(const y of full?[.442,1.517]:[.442]) {
    pad(d,x,z,2.951,2.127,y-.116,y+.123,.161,leaf,.044)
    box(moss,x,y+.132,z,2.583,.112,1.721)
    box(d.lip,x,y+.006,z+1.072,2.559,.061,.068)
    for(let j=-2;j<=2;j++)for(const k of sides) {
      const u=x+.483*j,a=z+.408*k
      if(full){
        const h=.391+.101*((Math.abs(j)*2+k+2)%3)
        t.pipe(moss,[u,y+.16,a],[u,y+.17+h,a],.207,mid?7:5,.104)
        if(mid)for(const s of sides)
          t.pipe(s===1?leaf:d.feature,[u,y+.248,a],[u+s*.174,y+.422+h*.394,a+.103*k],.077,fine?7:4,.119)
      }else box(k===1?d.service:moss,u,y+.214,a,.391,.177,.579,.031)
    }
  }
  if(full){
    pad(d,x,z,3.153,2.325,h-.086,h+.133,.194,d.hull,.054)
    box(jade,x,h-.103,z+.336,2.392,.123,.177)
    if(mid){
      t.pipe(bronze,[x+1.396,.419,z-.939],[x+1.396,2.612,z-.939],.073,9)
      for(let k=-1;k<=1;k++)box(slip,x+k*.831,h+.149,z,.593,.071,1.674)
    }
  }
}

function casework(d:Yard,x:number,z:number,count:number,paint:Coating) {
  skid(d,x,z,2.854,2.214)
  for(let i=0;i<count;i++){
    const y=.338+i*.689
    const m=i===1?d.lip:paint
    pad(d,x,z,2.677,1.957,y,y+.626,.157,m,.046)
    pad(d,x,z,2.703,2.022,y+.601,y+.714,.186,d.service,.023)
    d.box(ink,x-.388,y+.336,z+.973,.613,.188,.077)
    d.box(frost,x+.428,y+.352,z+.981,.419,.222,.039)
    if(!d.mid)continue
    for(const k of sides){
      d.box(rib,x+k*.991,y+.333,z+.99,.119,.531,.094)
      d.box(zinc,x+k*.996,y+.518,z+1.049,.137,.138,.061,.012)
    }
    if(d.fine)for(const k of [-1,0,1])
      d.box(cast,x+.423+.093*k,y+.38,z+1.004,.039,.105,.029)
  }
}

// An open ore skip, with real end plates, replaceable scuff strips and
// a spoil crest inside the retaining wall. Return skips travel empty.
function skip(d:Yard,x:number,z:number,full:boolean) {
  const {box,mid,fine,t}=d
  skid(d,x,z,3.619,4.126)
  pad(d,x,z,3.269,3.841,.314,.602,.163,cast,.051)
  for(const s of sides){
    box(d.spine,x+s*1.495,1.135,z,.184,1.258,3.71,.057)
    box(copper,x,1.141,z+s*1.815,3.167,1.297,.152,.026)
    box(weld,x+s*1.512,1.79,z,.238,.203,3.815,.036)
    box(rib,x,1.807,z+s*1.817,2.892,.182,.228,.034)
    if(mid)for(const q of [-1,0,1]){
      box(d.lip,x+s*1.598,1.063,z+q*1.336,.141,1.307,.181)
      box(rib,x+q*1.228,1.102,z+s*1.926,.188,1.166,.138)
    }
  }
  if(full){
    box(d.dry?d.hull:rib,x,1.071,z,2.879,1.087,3.518)
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const y=1.972+.082*(i+2*j)+.199*(1-Math.abs(i))
      const a=x+i*.822+.063*j,b=z+j*.91-.083*i
      t.pipe((i-j)%2?d.lip:d.spine,[a,1.473,b],[a+.123*i,y,b-.144*j],.571,fine?8:5,.258)
    }
  }else if(mid)for(let i=-1;i<=1;i++)box(slip,x+.811*i,.624,z,.61,.086,3.168)
}

// Rolled sheet, tyre sets and the umbilical reels all ride the same
// forkable cradle. The axial opening is real and the two saddles bear
// the roll on either side of its centre of gravity.
function roll(d:Yard,x:number,z:number,kind:number) {
  const {box,mid,fine,t}=d
  const tyre=kind===6,cable=kind===1
  const r=tyre?.742:cable?.937:1.168, y=.416+r
  const n=fine?28:mid?18:10
  skid(d,x,z,3.246,2.973)
  for(const s of sides){
    const h=tyre?.514:.616
    box(cast,x+s*.548,.481,z,.436,h,2.476,.072)
    if(mid)box(safety,x+s*.555,.519,z+1.203,.42,.18,.179,.039)
  }
  if(tyre){
    for(const i of [-1,0,1]){
      const a=z+i*.674
      t.band(ink,[x,y,a],-.299,.299,r,.387,.081,n,front)
      t.band(zinc,[x,y,a],-.193,.19,.418,.297,.028,n,front)
      if(mid)for(const s of sides)
        t.band(shade,[x,y,a],s*.094-.066,s*.094+.066,r+.012,r-.031,.011,n,front)
    }
  }else if(cable){
    t.band(bronze,[x,y,z],-.92,.92,r-.137,.383,.048,n,front)
    for(const s of sides)t.band(d.service,[x,y,z],s*.94-.082,s*.94+.082,r,.291,.031,n,front)
    if(mid)for(let i=-4;i<=4;i++)
      t.band(copper,[x,y,z],i*.185-.081,i*.185+.081,r-.104,r-.167,.021,n,front)
  }else{
    t.band(weld,[x,y,z],-1.019,1.019,r,.483,.023,n,front)
    for(const k of sides)t.band(d.service,[x,y,z],k*.662-.091,k*.662+.091,r+.034,r-.034,.011,n,front)
    if(mid)for(let i=0;i<4;i++){
      const q=.596+i*.144
      t.band(i===0?bronze:zinc,[x,y,z],1.007,1.041,q,q-.069,.005,n,front)
    }
  }
}

function pipes(d:Yard,x:number,z:number) {
  const {t,box,mid}=d
  skid(d,x,z,3.896,5.671)
  for(const k of sides){
    box(weld,x+k*1.579,1.072,z,.216,1.558,4.537,.046)
    box(rib,x,.506,z+k*1.872,3.478,.381,.337,.059)
  }
  for(let j=0;j<2;j++)for(let i=0;i<4-j;i++){
    const q=x+(i-1.5+j*.5)*.752
    const h=1.038+j*.614
    // Twelve sides at distance keep the contact vertices at sixty
    // degrees. An octagonal barrel would leave the upper row floating.
    t.band((i+j)%2?d.alum:weld,[q,h,z],-2.497,2.482-.074*i,.369,.271,.021,mid?24:12,front)
  }
}

// The load format depends on both the onward destination and direction
// of travel. The produce hall sends empty seed trays back to the grower.
export function freight(d:Yard,use:number,city:boolean){
  const paint=routes[use].paint
  switch(use) {
    case 1:
      roll(d,-1.826,3.299,1)
      casework(d,1.841,2.638,city?3:2,paint)
      if(!city)casework(d,1.837,5.59,1,d.hull)
      break
    case 2:
      cold(d,-1.962,3.132,true)
      cold(d,1.347,3.137,city)
      cold(d,1.347,6.734,!city)
      break
    case 3:
      seedlings(d,1.741,3.037,true)
      seedlings(d,-1.851,3.057,!city)
      seedlings(d,-1.851,6.358,city)
      break
    case 4:
      for(const q of sides)casework(d,q*1.824,3.195,q>0?3:2,q>0?d.lip:paint)
      casework(d,city?-1.856:1.832,6.175,1,d.hull)
      break
    case 5:
      skip(d,1.941,3.768,!city)
      skip(d,-1.935,5.55,true)
      break
    case 6:
      roll(d,-1.852,city?4.53:3.208,6)
      roll(d,1.856,3.193,1)
      casework(d,1.87,6.761,2,paint)
      break
    default:
      pipes(d,-1.824,3.852)
      roll(d,2.153,city?5.254:3.061,7)
      if(!city)roll(d,2.153,6.722,7)
  }
}

// A return consignment waits on the other side of the passenger lane.
// Protected by two breakaway end rails with a clear approach for forks.
export function returns(d:Yard,use:number,city:boolean){
  const z=city?8.24:5.763,x=city?.873:-.873
  if(use===2)cold(d,x,z,!city)
  else if(use===3)seedlings(d,x,z,city)
  else if(use===5&&!city)skip(d,x,z,false)
  else if(use===7||use===6)roll(d,x,z,city?use:6)
  else casework(d,x,z,city?2:1,routes[use].paint)
  for(const k of sides){
    const a=x+k*2.64
    for(const s of sides){
      const b=z+s*1.992
      pad(d,a,b,.691,.733,0,.189,.097,cast,.034)
      d.box(d.lip,a,.492,b,.214,.941,.244,.033)
    }
    d.box(safety,a,.891,z,.221,.214,4.42,.051)
    if(d.mid)d.box(ink,a,.497,z,.142,.129,4.114)
  }
}
