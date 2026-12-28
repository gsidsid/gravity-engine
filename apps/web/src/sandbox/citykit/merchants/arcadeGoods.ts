import { metal, formedTube } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { type Stall, cabinet, register, pair, up, walnut, green, gold,
  tin, ash, nickel, lead, char, silt, skin, cold, cream, brick, porcelain, navy } from './arcadeKit'

const earth=metal.grit(0x34291d),fir=metal.grit(0x23462c),leek=metal.grit(0x607737)
const sap=metal.grit(0xaabd69),ochre=metal.ceramic(0xba783d),unglazed=metal.grit(0xba6546)
const ice=metal.ceramic(0xbbcace),silver=metal.satin(0x859698)
const scale=metal.satin(0x627b78),fin=metal.grit(0x475754),pulp=metal.grit(0xdf9a3d)

// Split, slightly cupped leaves emerge from an earthen plug, lit by
// the same low rail that carries the drip manifold.
function seedling(b:Stall,x:number,y:number,z:number,k:number,large:boolean){
  const {at,t,detail}=b
  const r=large?.214:.139,h=r*1.42,c=at(x,y,z)
  if(!detail||!large)t.turn(k%2?brick:green,c,[[-.007,0],[-.007,r*.681],[h-.038,r-.017],
    [h-.032,r],[h,r],[h,0]],detail?10:7,up)
  if(detail)t.band(earth,c,h-.016,h+.007,r-.013,0,0,10,up)
  const q=at(x,y+h-.006,z)
  const count=detail?5:3
  for(let j=detail&&large?3:0;j<count;j++){
    const a=j*2.394+k*.61
    const u=r*1.312*Math.sin(a),d=r*.878*Math.cos(a)
    const length=r*(1.416+.437*((2*k+j)%5))
    const colour=j===1?sap:j%2?fir:leek
    t.loft(colour,[[-.027-j*.004,.009,.017,0,.011*Math.cos(a),.023*Math.sin(a)],
      [length*.44,.034,r*.37,0,d*.43,u*.45],
      [length*.82,.017,r*.218,0,d*.84,u*.827],
      [length,.007,.009,0,d,u]],q,up)
  }
}

export function planting(b:Stall){
  const {box,rod,detail,field,ice}=b
  cabinet(b,-2.68,.094,3.817,.843,1.728,green,tin)
  cabinet(b,1.912,.078,5.222,.98,1.955,field,ash)
  if(!detail){
    for(const s of pair){
      box(lead,-2.677+s*1.723,1.764,-.568,.088,1.978,.122)
      box(green,-2.693+s*1.719,2.647,-.306,.116,.114,.837)
    }
    box(ash,-2.674,1.791,-.337,3.591,.107,.833)
    box(lead,-2.687,2.694,-.161,3.639,.121,.394)
    box(walnut,2.997,1.105,-.44,2.871,.282,.678)
  }else{
    rod(gold,[-4.39,2.572,-.185],[-.961,2.572,-.185],.037,9)
    box(ice?cream:cold,-2.686,2.631,-.066,3.189,.04,.091)
    for(let j=0;j<5;j++){
      const x=-4.059+.68*j
      rod(gold,[x,2.569,-.185],[x,2.434,-.185],.02,8,.034)
    }
    box(tin,.885,1.014,.321,.95,.084,.601,.014)
    box(earth,.893,1.053,.319,.817,.031,.516)
    for(let j=0;j<4;j++){
      const x=.531+.232*j
      box(j%2?skin:green,x,1.211,.261,.192,.327,.049)
      box(silt,x,1.291,.292,.147,.036,.018)
      rod(ochre,[x,1.193,.278],[x,1.193,.303],.044,9)
    }
  }
  register(b,-.163,.98,.636)
  for(let j=0;j<4;j++)seedling(b,-4.014+.887*j,.84,.412,j+1,true)
  if(detail)for(let j=0;j<6;j++)seedling(b,-4.061+.549*j,1.843,-.295,j+3,false)
  for(let j=0;j<3;j++)seedling(b,1.963+1.028*j,1.239,-.422,2*j+4,true)
}

// Lever-driven fruit press, a removable strainer and two ceramic
// chillers. The spouts end above actual drip trays on the bar.
export function pressing(b:Stall){
  const {t,box,at,rod,beam,field,detail,bead}=b
  cabinet(b,-2.964,-.03,3.183,1.078,1.953,field,porcelain)
  cabinet(b,1.656,.112,5.842,.941,1.797,walnut,nickel)
  const x=.12
  if(!detail){
    box(lead,x,1.008,.322,.902,.141,.901)
    box(field,x,1.608,.006,.228,1.142,.206)
    box(lead,x,1.984,.247,.277,.152,.594)
    rod(bead,[x,1.696,.427],[x,2.166,.427],.058,10)
    rod(brick,[x,1.635,.427],[x,1.784,.427],.224,14,.134)
    rod(nickel,[x,1.276,.427],[x,1.516,.427],.086,15,.258)
    rod(tin,[x,1.31,.451],[x,1.31,.031],.062,11)
    beam(gold,[x,2.121,.429],[x+.777,2.454,.414],.069,.076)
    box(tin,2.427,1.013,.079,1.882,.174,1.168)
    box(walnut,-2.869,1.172,.161,2.871,.227,1.154)
  }else{
    rod(char,[x+.627,2.385,.418],[x+.907,2.514,.406],.055,9)
    rod(ochre,[x,1.481,.427],[x,1.59,.427],.238,12,.134)
    rod(porcelain,[x,1.068,.431],[x,1.251,.431],.074,10,.102)
    box(lead,2.446,1.104,.416,1.623,.039,.384,.009)
    for(let i=0;i<10;i++)box(nickel,1.778+i*.151,1.127,.417,.07,.014,.298)
    for(let i=0;i<7;i++){
      const u=-4.023+.389*i
      rod(i%2?ochre:pulp,[u,1.23,.199],[u,1.427,.199],.155,9,.123)
      rod(b.dry?fir:leek,[u,1.398,.195],[u+.044,1.484,.199],.023,6,.008)
    }
  }
  for(const j of pair){
    const a=2.427+j*.436
    if(!detail)rod(j>0?porcelain:field,[a,1.087,-.114],[a,1.982,-.114],.334,16,.311)
    if(!detail)continue
    rod(bead,[a,1.928,-.114],[a,2.022,-.114],.327,14,.239)
    rod(char,[a,2.016,-.114],[a,2.092,-.114],.071,8)
    box(lead,a,1.688,.199,.124,.349,.094,.018)
    box(j>0?cream:cold,a,1.691,.243,.038,.241,.019)
    formedTube(t,nickel,[at(a,1.337,.179),at(a,1.337,.453),at(a,1.238,.453)],.027,.065,8)
    rod(brick,[a,1.332,.337],[a,1.459,.369],.032,8,.049)
  }
  register(b,4.001,.938,.576)
}

// Display fish lie across the ice with a dark back, pale gill and
// distinct fork in the tail. Banks step up away from the customer.
function mullet(b:Stall,x:number,y:number,z:number,k:number){
  const {at,t,rod}=b
  const c=at(x,y,z)
  t.turn(k%2?scale:silver,c,[[-.538,0],[-.499,.086],[-.301,.146],
    [.036,.139],[.331,.071],[.457,.044],[.489,0]],9)
  const iris=x-.398
  rod(char,[iris,y+.043,z+.072],[iris,y+.043,z+.12],.026,7)
  rod(skin,[iris,y+.043,z+.118],[iris,y+.043,z+.128],.012,7)
  for(const s of pair)t.loft(fin,[[.411+s*.004,.021,.02,0,.008*s,.005*s],
    [.513,.044,.015,0,.05*s,.005*s],[.625,.009,.007,0,.129*s,.005*s]],c)
  t.loft(fin,[[-.229,.017,.022,0,.115],[-.039,.031,.018,0,.163],
    [.087,.01,.012,0,.12]],c)
  rod(fin,[x-.293,y+.03,z+.119],[x-.196,y-.019,z+.147],.032,7,.01)
}

export function landed(b:Stall){
  const {box,rod,t,at,detail,field}=b
  cabinet(b,-1.481,.019,6.182,.867,2.183,navy,tin)
  cabinet(b,3.118,.041,2.898,1.021,1.932,field,nickel)
  if(!detail){
    box(lead,-1.466,1.002,-.036,5.931,.304,1.873)
    box(ice,-1.458,1.141,.281,5.752,.071,1.126)
    box(tin,-1.478,1.186,-.616,5.791,.158,.614)
    box(ice,-1.455,1.277,-.596,5.713,.065,.461)
    box(steelBlue,2.654,1.114,.189,1.184,.21,.934)
    rod(nickel,[2.654,1.19,-.181],[2.654,1.885,-.181],.049,11)
    rod(field,[2.654,1.817,-.277],[2.654,1.817,-.063],.295,20)
    rod(tin,[2.654,1.199,.299],[2.654,1.364,.299],.189,13,.397)
  }else{
    rod(porcelain,[2.654,1.817,-.085],[2.654,1.817,-.033],.254,18)
    t.beam(brick,at(2.534,1.96,-.027),at(2.693,1.761,-.026),.029,.026)
    for(let j=0;j<7;j++){
      const v=j*.491
      rod(lead,[2.654+.198*Math.cos(v),1.817+.198*Math.sin(v),-.045],
        [2.654+.198*Math.cos(v),1.817+.198*Math.sin(v),-.021],.014,6)
    }
    for(let j=0;j<4;j++)for(const s of pair)
      mullet(b,-3.567+j*1.371+(s<0?.097:0),s<0?1.384:1.243,s<0?-.564:.52,j)
    for(let j=0;j<5;j++){
      const x=-3.987+j*1.223
      box(navy,x,1.067,.922,.334,.17,.053,.009)
      box(porcelain,x,1.071,.944,.289,.109,.018)
      box(lead,x,1.084,.955,.187,.023,.011)
    }
    box(nickel,-1.447,.858,1.098,5.922,.079,.067)
  }
  register(b,4.002,1.019,.595)
}
const steelBlue=metal.satin(0x425a63)

function crock(b:Stall,x:number,y:number,z:number,m:Coating,r:number,h:number,k:number){
  const {at,t,detail}=b
  const c=at(x,y,z),n=detail?14:8
  const lip=k===1?r*.497:k===0?r:r*.829
  if(!detail||y>1.7)t.turn(m,c,[[-.008,0],[-.008,r*.579],[h*.152,r*.644],[h*.53,r],[h*.81,lip*.918],
    [h-.033,lip*.944],[h,lip],[h,lip-.029],[h-.084,lip-.037],[h-.112,0]],n,up)
  if(detail){
    t.band(k===1?gold:porcelain,c,h*.476,h*.546,r+.007,r*.889,0,n,up)
    if(k===2)formedTube(t,m,[at(x+r*.717,y+.745*h,z),at(x+1.32*r,y+.745*h,z),
      at(x+1.32*r,y+.348*h,z),at(x+r*.751,y+.348*h,z)],r*.109,r*.234,8)
  }
}

export function thrower(b:Stall){
  const {box,at,t,rod,field,detail}=b
  cabinet(b,-3.602,.019,1.871,1.068,1.81,field,ash)
  cabinet(b,2.054,.118,4.986,.872,1.864,brick,ash)
  const u=-1.538
  if(!detail){
    box(char,u,.113,.13,1.629,.226,1.437)
    rod(unglazed,[u,.191,.126],[u,.795,.126],.489,17,.317)
    rod(tin,[u,.781,.129],[u,.973,.129],.648,17)
    rod(walnut,[u,.928,.129],[u,1.031,.129],.598,18)
    for(const s of pair)box(lead,2.036+s*2.169,1.658,-.634,.121,1.718,.123)
    box(walnut,2.033,1.684,-.453,4.629,.137,.694)
    box(walnut,2.073,2.508,-.463,4.552,.092,.596)
  }else{
    box(cream,2.086,2.463,-.206,4.304,.028,.058)
    t.band(nickel,at(u,.964,.129),-.044,.019,.663,.638,0,23,up)
    box(lead,u+.572,.18,.713,.287,.173,.253)
    box(char,u+.557,.253,.731,.278,.068,.287,.017)
    for(let i=0;i<5;i++)crock(b,.264+i*.84,1.747,-.41,
      i%2?green:ochre,.228,.381+(i%3)*.083,i%3)
  }
  crock(b,u,1.028,.129,unglazed,.342,.783,1)
  for(let i=0;i<4;i++)crock(b,.214+i*1.049,.869,.4,
    [green,porcelain,ochre,navy][i],.257+i*.021,.528+(i%2)*.191,(i+1)%3)
  register(b,-3.639,1.066,.547)
}
