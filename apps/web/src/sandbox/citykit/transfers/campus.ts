import { type Yard, sides, ink, zinc } from '../../urban/admiralty/works'
import { beacon, lamp, legend, pad, slab } from '../fabric/armour'
import { rail } from '../harbours/lofts/fabric'
import { blue, bronze, frost, glass, jade, leaf, moss, plum, shade } from './finishes'
import { deck, plant, suite } from './terminal'

// An instrumented wing, level in the open flow between the tower and
// teaching rooms. The span contracts in chord and thickness at each tip.
function airTable(d:Yard) {
  const {t,box,mid}=d
  pad(d,-2,9,9.48,5,deck-.07,11.33,.74,d.spine,.177)
  pad(d,-2,9,3.64,3.36,11.17,14.1,.418,d.service,.097)
  t.loft(frost,[
    [-12,.102,.671,.081,14.08,8.043],[-4,.536,2.56,.263,14.08,9.172],
    [0,.536,2.56,.263,14.08,9.172],[8,.102,.671,.081,14.08,8.043],
  ])
  for(const s of sides){
    const x=-2+s*10
    box(blue,x,14.08,8.067,.323,.343,1.643)
    box(s<0?jade:lamp,x+s*.168,14.08,8.44,.147,.233,.361)
  }
  if(!mid)return
  for(let i=-2;i<=2;i++)box(d.lip,-2+i*.652,12.793,10.672,.187,2.081,.228)
}

export function academy(d:Yard){
  const {box}=d
  suite(d,-26.4,-1,22.5,29.25,9.97,24.495,blue)
  suite(d,21.8,-4.2,13.9,14.9,9.96,32.85,d.spine,'through')
  suite(d,21.9,-4.2,20.8,19.2,32.67,39.13,frost)
  suite(d,0,-4.1,33.5,8.2,20.12,25.93,d.hull,'through')
  plant(d,-26.4,-8.18,16.62,7.2,24.495,4)
  pad(d,-26.4,5.3,18.891,10.373,24.387,25.397,1.76,shade,.176)
  for(let i=-2;i<=2;i++){
    const x=-26.4+3.239*i
    box(blue,x,26.136,5.274,.431,1.559,8.768)
    if(d.mid)box(zinc,x,26.922,5.274,.286,.133,8.115)
  }
  pad(d,21.9,-4.2,9.24,11.831,39.016,40.629,1.29,blue,.164)
  for(const s of sides)beacon(d,21.9+3.29*s,40.599,-4.2,.313,1.14)
  airTable(d)
}

export function medical(d:Yard){
  const {box,mid}=d
  suite(d,-5,-1.2,29,34,9.98,24.52,frost)
  suite(d,-29,2,14,25,9.96,17.57,d.hull)
  suite(d,-6.17,-6.38,23.9,18,24.34,37.6,frost)
  suite(d,24,-4.8,21,20.9,9.95,26.3,d.alum)
  suite(d,11.44,-6.9,8.72,6.8,15.07,20.979,plum,'through')
  plant(d,-6.17,-6.38,18.711,11.27,37.6,4)
  plant(d,-29,-1.62,9.83,12.36,17.57,3)
  // The Marlowe wing is supplied through a sealed roof hatch. Two
  // sliding covers move apart along a pair of exposed runner guides.
  pad(d,24,-4.8,18.99,18.77,26.181,27.37,3.022,shade,.11)
  for(const s of sides){
    const p=24+s*3.449
    pad(d,p,-4.8,6.633,13.178,27.229,27.934,.847,frost,.123)
    box(plum,p,27.962,-4.8,5.621,.127,1.576)
    box(plum,p+s*1.994,27.908,-4.8,1.456,.289,8.317)
    box(d.lip,24,27.51,-4.8+7.446*s,14.11,.411,.667)
    if(mid)for(let j=-3;j<=3;j++)box(zinc,24+j*1.865,27.723,-4.8+7.446*s,.331,.186,.721)
  }
  box(plum,-5,24.864,11.831,21.717,.874,1.429)
  box(lamp,-5,25.241,12.317,18.804,.287,.619)
}

// Winter gardens sit on the broad sheltered returns of the residential
// steps. Each deep planter has a drain lip and separate shelter louvres.
function garden(d:Yard,x:number,z:number,y:number,w:number) {
  const {box,mid,fine}=d
  pad(d,x,z,w,2.617,y-.099,y+.774,.431,d.service,.087)
  box(bronze,x,y+.661,z+1.292,w-.842,.114,.114)
  const n=Math.ceil(w/2.83)
  for(let j=0;j<n;j++){
    const u=x+w*((j+.5)/n-.5),height=[1.061,.786,.663,.884][j%4]
    box(moss,u,y+.629+height*.5,z,w/n-.107,height,2.119,mid?.163:0)
    if(fine)for(let i=-2;i<=2;i++)
      box(leaf,u+i*w/(n*5.4),y+.684+height*.5,z,.246,height,2.011)
  }
}

export function gardens(d:Yard){
  suite(d,0,-.94,71.5,32,9.99,16.9,d.service)
  suite(d,-7,-5,54,24,16.72,23.39,d.hull)
  suite(d,-13.4,-9.65,37.52,13.84,23.24,30.5,d.spine)
  garden(d,2,12.11,16.9,52.604)
  garden(d,-7,3.572,23.39,47.13)
  garden(d,-12,-5.095,30.5,33.432)
  rail(d,-31.1,31.1,16.9,14.613)
  rail(d,-31.3,17.3,23.39,6.524)
  pad(d,-20.6,-11.731,19.8,7.7,34.072,34.799,1.49,bronze,.105)
  for(const s of sides)for(let j=-1;j<=1;j++){
    d.box(s<0?leaf:bronze,-20.6+8.617*j,32.376,-11.731+2.661*s,.298,3.961,.347)
  }
  plant(d,-3.52,-11.907,10.412,6.713,30.5,3)
}

// Full daylight under the train indicator. The minute hand is a real
// shaft and pointer on a recessed clock, not a second translucent sign.
function indicator(d:Yard) {
  const {box,t,mid}=d
  pad(d,-18,-.52,30.348,11.638,30.573,37.295,1.769,d.service,.227)
  slab(d,[-18,33.854,24.81,5.117,.756],5.16,5.586,shade,.114)
  t.pipe(d.lip,[-26,33.854,5.48],[-26,33.854,5.748],2.29,mid?32:12)
  t.pipe(ink,[-26,33.854,5.685],[-26,33.854,5.826],2.076,mid?32:12)
  box(frost,-26,34.644,5.85,.113,1.758,.141)
  box(jade,-25.451,33.854,5.879,1.223,.154,.186)
  t.pipe(bronze,[-26,33.854,5.816],[-26,33.854,6.013],.217,12)
  if(mid)for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    box(frost,-26+1.813*Math.sin(a),33.854+1.813*Math.cos(a),5.831,.12,.118,.085)
  }
  legend(d,'CENTRAL',-15.059,33.859,5.61,13.139,1.896,jade)
  for(const s of sides)box(d.lip,-15.044,33.827+1.635*s,5.597,14.99,.184,.09)
}

export function commuter(d:Yard){
  for(const s of sides){
    suite(d,31.2*s,-.99,13.4,28,9.977,24.18,d.spine)
    pad(d,12*s,-.99,4.66,13.38,10.02,24.372,.714,d.hull,.14)
    d.box(leaf,12*s,17.116,5.593,2.341,12.243,.746)
    d.box(jade,12*s,17.246,5.982,.317,11.186,.217)
  }
  suite(d,0,-.99,73,18,23.81,30.7,d.alum,'through')
  plant(d,13.91,-.99,33.17,11.293,30.7,7)
  indicator(d)
}

export function cooperative(d:Yard){
  suite(d,-26.7,-.86,21.92,31.84,9.94,21.834,leaf)
  suite(d,24.1,5.63,23.88,17.91,9.921,17.087,d.hull)
  suite(d,22.3,-10.52,23.596,11.763,9.991,25.117,d.spine)
  suite(d,-2.461,-11.18,24.498,10.676,9.979,15.788,frost,'through')
  garden(d,-1.92,13.464,deck,19.127)
  garden(d,24.17,10.663,17.087,16.762)
  plant(d,22.3,-10.824,17.226,6.445,25.117,5)
  // A covered market stair court. Two independent skylight monitors
  // leave an open rain slot between the ridges.
  for(const s of sides){
    const x=-1.951+s*6.242
    for(const j of sides)for(const k of sides)
      d.box(d.lip,x+j*4.397,13.362,3.29+k*5.975,.36,6.764,.417)
    pad(d,x,3.29,11.761,15.592,16.341,17.109,1.23,d.alum,.147)
    pad(d,x,3.29,9.676,13.673,16.964,18.27,.782,glass,.177)
    for(let i=-3;i<=3;i++)d.box(s<0?frost:leaf,x,18.173,3.29+i*2.029,10.671,.526,.359)
  }
}
