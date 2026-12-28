import type { counterBench } from '../fitout/dayBake'
import { cutBatch, flourFold, bagPress } from './diningBread'
import { metal } from '../../port/metalwork'
import { X,Y,Z } from '../../vessel/geometry'

type Bench=ReturnType<typeof counterBench>
type Product=(b:Bench,x:number,y:number,z:number,index:number)=>void
const steel=metal.satin(0x727e81),brass=metal.turned(0xa67739),stove=metal.carbon(0x292826)
const frost=metal.ceramic(0xb8c4bc),boot=metal.elastic(0x181718),oven=metal.enamel(0x28404c)
const band=metal.enamel(0x8c472b),cuff=metal.grit(0x9c633b),leaf=metal.grit(0xdcc899)
const clay=metal.grit(0x773524),brown=metal.grit(0x4c362c),flax=metal.cord(0xb89061)
const signal=metal.optic(0xe69e5d),cold=metal.optic(0x83c5d1)
const pair=[-1,1]

// A pair of insulated lockers with independently fed rails, visible
// wrapped tins and a separate extraction column. Each tray withdraws
// through a full-width opening. A paper sealer occupies the right end.
export function proofers(b:Bench,stock:Product){
  const {line,t,fine,mid,cap}=b
  line(oven,-2.222,1.078,.773,5.302,.113,.688,.021)
  line(steel,-2.219,1.11,1.109,5.248,.054,.048)
  for(const x of [-3.893,-2.172]){
    const h=x< -3?1.883:1.762
    line(boot,x,1.438,.51,1.649,.692,.166)
    for(const s of pair){
      const u=x+s*.794
      line(steel,u,(h+1.115)*.5,.775,.097,h-1.079,.638)
      line(frost,u,1.469,1.108,.076,.598,.066)
      if(fine)for(const q of pair)cap(u,1.47+q*.243,1.139,.012)
    }
    line(frost,x,h-.029,.763,1.633,.089,.678,.008)
    line(oven,x,h-.033,1.102,1.263,.074,.056)
    line(signal,x,h-.077,1.049,1.493,.029,.035)
    const rows=x< -3?2:1
    for(let r=0;r<rows;r++){
      const y=1.161+r*.334
      line(steel,x,y-.027,.759,1.534,.067,.547)
      line(oven,x,y-.02,1.042,1.511,.047,.092)
      if(rows===1){
        stock(b,x+.427,y,.82,1)
        bagPress(b,x-.292,y,.817)
      }else if(r){
        flourFold(b,x-.37,y+.004,.806)
        stock(b,x+.378,y,.827,2)
      }else cutBatch(b,x,y+.003,.798)
      if(mid)t.pipe(brass,[x-.772,y+.041,1.098],[x+.768,y+.041,1.098],.014,10)
    }
    if(rows===1){
      line(steel,x,1.605,.798,1.537,.188,.59)
      line(boot,x,1.611,1.071,1.438,.128,.092)
      if(mid)for(let j=0;j<13;j++)line(j===4?cold:steel,x+(j-6)*.103,1.612,1.124,.053,.079,.028)
    }
  }
  const a=-1.024
  line(steel,a,1.506,.805,.563,.825,.599,.057)
  line(oven,a,1.544,1.07,.491,.696,.127,.023)
  line(boot,a,1.559,1.136,.363,.411,.041,.019)
  t.pipe(frost,[a,1.695,1.133],[a,1.695,1.157],.161,mid?22:10)
  t.pipe(oven,[a,1.695,1.149],[a,1.695,1.172],.113,mid?22:10)
  if(mid){
    t.beam(signal,[a-.002,1.694,1.174],[a+.061,1.743,1.174],.019,.017)
    for(let i=0;i<4;i++)line(i===0?cold:steel,a+(i-1.5)*.069,1.417,1.159,.04,.078,.029)
  }
  line(frost,-.118,1.255,.614,1.093,.288,.279,.034)
  line(oven,-.114,1.313,.746,1.016,.193,.219)
  line(boot,-.099,1.312,.849,.837,.077,.033)
  line(leaf,-.108,1.303,.937,.567,.014,.213)
  line(leaf,-.108,1.219,1.032,.555,.183,.021)
  if(fine)for(let j=0;j<3;j++)line(stove,-.257,1.237+j*.027,1.042,.124+j*.048,.011,.009)
  // Cold return plenum under the pass with a bank of heat recovery fins.
  line(steel,-1.368,.545,1.093,8.128,.464,.128)
  for(let j=0;j<4;j++){
    const u=-4.346+j*1.993
    line(j===2?oven:frost,u,.557,1.163,1.959,.386,.067,.013)
    if(j===2){
      line(boot,u,.56,1.189,1.785,.316,.035)
      const n=mid?19:9
      for(let i=0;i<n;i++)line(steel,u+1.656*(i/(n-1)-.5),.546,1.209,.049,.268,.038)
    }else{
      line(oven,u,.585,1.188,.638,.174,.048)
      line(steel,u,.598,1.211,.527,.06,.047)
      if(fine)for(const s of pair)cap(u+s*.847,.418,1.195)
    }
  }
}

// A fired-clay hotstone and low open baskets for the dry market.
// Keep the turning paddle close to the plate. Waxed delivery sleeves
// and the folded bag stock occupy the former cup stand.
export function hotstone(b:Bench,stock:Product){
  const {line,t,mid,fine,cap}=b
  const n=fine?28:mid?16:9
  const a=-4.163
  line(brown,a,1.089,.743,1.422,.133,.701,.014)
  line(clay,a,1.358,.667,1.227,.463,.548,.072)
  line(stove,a,1.33,.921,.886,.311,.158,.029)
  line(boot,a,1.355,.998,.763,.164,.061)
  line(signal,a,1.312,1.024,.688,.037,.026)
  line(stove,a,1.595,.731,1.349,.083,.671,.025)
  for(const s of pair){
    const x=a+s*.321
    t.turn(steel,[x,1.619,.756],[[0,0],[0,.278],[.062,.261],[.063,0]],n,[Y,Z,X])
    if(s===-1)stock(b,x,1.675,.756,0)
  }
  if(mid){
    for(let j=0;j<5;j++)line(steel,a+(j-2)*.137,1.327,1.037,.041,.126,.022)
    t.pipe(flax,[a-.635,1.587,1.071],[a+.486,1.59,1.071],.026,10)
    line(steel,a+.522,1.584,1.075,.269,.022,.105)
  }
  for(let i=0;i<3;i++){
    const x=-2.871+1.119*i
    const deck=i===1?1.273:i===2?1.136:1.196
    line(i===1?band:brown,x,(deck+1.024)*.5,.77,1.094,deck-1.015,.647,.011)
    line(leaf,x,deck,.793,1.031,.034,.586)
    if(i===1)flourFold(b,x,deck+.015,.799)
    else if(i===0)stock(b,x+.068,deck+.015,.83,2)
    else bagPress(b,x-.015,deck+.016,.795)
    for(const s of pair)line(cuff,x+s*.505,deck+.037,.768,.066,.154,.616)
    line(brown,x,deck+.019,1.086,1.089,.131,.051)
    if(mid){
      for(let j=0;j<3;j++)line(j===1?clay:flax,x,deck-.016+j*.037,1.108,1.072,.024,.036)
      if(fine)for(let j=0;j<7;j++)line(j===2?band:flax,x+(j-3)*.152,deck+.017,1.127,.019,.125,.02)
    }
  }
  // Waxed sheets are clamped to the bed. The top one is folded over the bar.
  line(stove,.448,1.061,.794,.91,.087,.51)
  for(let j=0;j<(mid?4:2);j++)line(j===1?cuff:leaf,.449+(j%2?.012:-.022),1.123+j*.05,.795+(j%2?.014:-.011),.839,.053,.44)
  t.pipe(brass,[.059,1.075,.94],[.059,1.366,.94],.024,n)
  t.pipe(steel,[.047,1.352,.94],[.71,1.352,.94],.023,n)
  line(leaf,.29,1.356,.914,.299,.023,.284)
  line(brown,-1.37,.537,1.09,8.14,.494,.123)
  const slats=mid?28:15
  for(let j=0;j<slats;j++){
    const x=-1.37+(j-(slats-1)*.5)*8.08/slats
    const coat=j===2?band:j%4===3?brown:j%3===2?clay:cuff
    line(coat,x,.543,1.155,7.861/slats,.396-.022*(j%3),.074)
    if(fine&&j%2===0)cap(x,.685,1.192)
  }
  for(const s of pair)line(steel,-1.368,.536+s*.154,1.189,8.139,.034,.032)
}
