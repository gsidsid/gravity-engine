import { type Yard, sides, ink } from '../../urban/admiralty/works'
import { type Axes, X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { coat, seat, seal, trench, web } from '../summits/section'
import { caliche, cinder, header, iron, liner, nickel, oxide, pipeway, residue, steps } from './scrubberLines'

const ochre=metal.grit(0xac703e)
const patina=metal.grit(0x738680)
const folded=metal.enamel(0x984c2e)
const s45=Math.SQRT1_2
const blades:Axes=[X,[0,s45,s45],[0,-s45,s45]]

// The front of the bearing wall is at z=126. Carry the existing lamp
// trough just beyond the nosing, and close the two exposed ends against
// the mitres in the deck. The low pan returns to the original undercroft.
function rim(d:Yard){
  coat(d,cinder,[1046,1723,-51.89,-39.26,122.67,172.446],3.81)
  coat(d,nickel,[1048.81,1721.15,-53.41,-50.91,155.73,174.131],1.05)
  coat(d,cinder,[1047.31,1721.43,-128.44,-114.82,111.27,155.72],4.7)
  coat(d,iron,[1052.48,1716.72,-123.84,-112.79,139.42,162.78],4.12)
  for(const [l,r] of [[1010.34,1067.62],[1705.41,1759.71]]){
    const x=(l+r)*.5
    seat(d,residue,[l,r,-126.7,-39.53,74.33,159.44],24.21)
    coat(d,cinder,[x-12.64,x+12.64,-117.29,-49.34,152.82,163.19],5.66)
    coat(d,oxide,[x-7.86,x+7.86,-110.61,-54.32,162.81,166.77],3.57)
    if(!d.mid)continue
    for(const y of [-99.61,-64.44]){
      coat(d,iron,[x-10.52,x+10.52,y-2.19,y+2.19,162.83,167.48],1.34)
      if(d.fine)for(const s of sides)
        d.t.pipe(nickel,[x+s*7.54,y,167.14],[x+s*7.54,y,168.29],.91,8)
    }
  }
}

// On the bearing lines of the overlying exchangers. The fixed end has
// a transverse trunnion. At the far end a sliding shoe accommodates the
// expansion of the bridge. Both load paths remain visible in silhouette.
function shoe(d:Yard,x:number,fixed:boolean){
  const {t,mid,fine}=d,n=steps(d)
  const u=fixed?49.3:39.4,gap=fixed?17.71:13.21
  coat(d,trench,[x-24.12,x+24.12,-113.31,-50.46,124.28,138.78],5.61)
  coat(d,oxide,[x-u+1.82,x+u-1.82,-125.81,-109.43,122.55,169.11],5.2)
  coat(d,iron,[x-u+3.87,x+u-3.87,-58.12,-50.64,128.49,164.43],2.19)
  for(const s of sides){
    const shape=[
      [gap,-119.16],[u-13.06,-119.16],[u,-106.10],[u,-50.33],
      [gap+13.18,-50.33],[gap,-63.51],
    ].map(([a,b]):[number,number]=>[x+s*a,b])
    web(d,caliche,s>0?shape:shape.reverse(),120.82,164.61,nickel)
    const p=x+s*(u+gap)*.5, w=(u-gap)*.5-4.34
    coat(d,fixed?header:oxide,[p-w,p+w,-106.35,-57.18,163.98,169.26],4.61)
    coat(d,liner,[p-w+2.79,p+w-2.79,-84.64,-61.27,168.75,170.79],2.13)
    if(!mid)continue
    coat(d,iron,[p-w+1.95,p+w-1.95,-104.11,-98.15,168.81,171.53],1.06)
    if(fine)for(const k of sides){
      const a=p+k*(w-3.91)
      t.pipe(nickel,[a,-101.51,171.12],[a,-101.51,172.79],.98,8)
    }
  }
  if(fixed){
    t.turn(iron,[x,-77.81,0],[
      [137.42,0],[137.42,11.82],[141.21,15.61],[145.76,15.61],[145.76,14.36],
      [157.56,14.36],[157.56,15.04],[162.29,15.04],[164.96,12.37],[164.96,0],
    ],n,[Z,X,Y])
    t.pipe(seal,[x,-77.81,164.34],[x,-77.81,165.76],9.93,n)
    t.pipe(ochre,[x,-77.81,165.38],[x,-77.81,168.17],6.43,n)
    if(fine)for(let i=0;i<8;i++){
      const a=i*Math.PI*.25,p=x+11.24*Math.cos(a),y=-77.81+11.24*Math.sin(a)
      t.pipe(nickel,[p,y,164.72],[p,y,166.13],.68,8)
    }
  }else{
    t.pipe(nickel,[x,-112.52,149.62],[x,-56.98,149.62],8.65,n)
    t.pipe(header,[x,-110.79,149.62],[x,-85.35,149.62],10.94,n)
    t.pipe(ochre,[x,-89.67,149.62],[x,-83.77,149.62],11.87,n)
    if(mid)t.pipe(iron,[x,-88.44,149.62],[x,-86.31,149.62],12.46,n)
  }
}

// A removable three-basket screen under the clear span. Inclined plates
// alternate with actual gaps to the black wet well. The light front edges
// pick up the sky while the lower jaws drain into a recessed catch pan.
function screen(d:Yard){
  const {t,mid,fine}=d
  coat(d,seal,[1153.17,1417.63,-116.73,-50.82,124.36,129.13],9.16)
  for(const [l,r] of [[1158.39,1228],[1228,1337],[1337,1411.93]]){
    for(let i=0;i<4;i++){
      const y=-62.47-i*12.52
      const a=l<1200?l+Math.max(0,-y-78.54):l
      const b=r>1400?r-Math.max(0,-y-78.54):r
      const x=(a+b)*.5,w=b-a
      t.box(i===0?iron:header,[x,y,141.86],[w,1.87,10.14],0,blades)
      t.box(i===3?ochre:nickel,[x,y-3.24,145.1],[w-.87,2.32,1.52],0,blades)
      if(fine)for(const s of sides)
        t.box(cinder,[x+s*(w*.5-7.83),y+.82,142.68],[1.08,.82,9.03],0,blades)
    }
  }
  for(const a of [1228,1337]){
    coat(d,iron,[a-5.31,a+5.31,-115.62,-51.21,123.82,156.74],2.18)
    coat(d,folded,[a-3.59,a+3.59,-106.43,-58.17,156.45,159.91],1.44)
    if(mid)coat(d,caliche,[a-1.71,a+1.71,-80.84,-61.26,159.63,160.89])
  }
  for(const s of sides){
    const a=s<0?1158.94:1411.38
    coat(d,iron,[a-4.13,a+4.13,-84.48,-50.72,123.71,158.49],2.31)
    t.beam(residue,[a,-79.52,144.87],[a-s*35.38,-114.90,144.87],9.84,29.34)
    t.beam(ochre,[a,-79.63,159.18],[a-s*34.72,-114.35,159.18],5.74,3.51)
    if(!mid)continue
    const b=a-s*44.14
    coat(d,iron,[b-14.63,b+14.63,-120.81,-107.78,140.84,165.59],2.97)
    coat(d,seal,[b-10.82,b+10.82,-117.12,-110.9,165.21,166.48],1.36)
  }
  coat(d,trench,[1186,1384,-116.79,-106.61,126.15,157.35],3.71)
  coat(d,caliche,[1193,1377,-114.29,-109.91,156.71,161.65],1.27)
}

// Two of the upper settling channels discharge into the jack line at
// x=1602. Keep both bends in one plane, with flanges at the bisectors
// of the long runs and a common receiver on the lower ledge.
function returns(d:Yard){
  const {t,mid,fine}=d,n=steps(d),p=146.86
  coat(d,trench,[1494.17,1707.39,-116.77,-50.42,124.81,130.38],8.43)
  coat(d,cinder,[1577.12,1635.43,-123.73,-109.57,127.56,160.83],4.91)
  pipeway(d,ochre,[[1552.21,-49.74,p],[1552.21,-63.84,p],[1566.47,-78.1,p],
    [1580.9,-78.1,p],[1596.57,-93.77,p],[1596.57,-115.21,p]],7.83,Z)
  pipeway(d,patina,[[1685.78,-49.87,p],[1685.78,-62.48,p],[1660.42,-87.84,p],
    [1629.27,-87.84,p],[1614.91,-102.2,p],[1614.91,-115.09,p]],6.54,Z)
  for(const [x,r] of [[1552.21,7.83],[1685.78,6.54]]){
    coat(d,oxide,[x-14.73,x+14.73,-57.37,-50.67,124.74,164.89],2.48)
    t.pipe(nickel,[x,-60.62,p],[x,-56.57,p],r+2.76,n)
  }
  for(const [x,r] of [[1596.57,7.83],[1614.91,6.54]])
    t.pipe(iron,[x,-112.23,p],[x,-106.47,p],r+1.58,n)
  coat(d,cinder,[1591.84,1644.31,-75.13,-50.97,129.57,151.23],5.12)
  coat(d,header,[1595.16,1640.53,-72.13,-55.29,150.94,155.73],3.42)
  if(mid){
    for(let i=0;i<3;i++){
      const a=1604.71+13.17*i
      coat(d,iron,[a-5.2,a+5.2,-69.83,-57.74,155.44,157.42],1.65)
      if(fine)for(let j=-1;j<=1;j++)
        d.box(i===0?ochre:nickel,a,-63.91+j*2.61,157.82,7.21,1.16,1.25)
    }
  }
}

// Reuse the six small inspection lights of the old lining at exactly
// their surveyed pitch, inset in the edge of the maintenance landings.
function inspection(d:Yard){
  const {box,mid,fine,t}=d
  if(!mid)return
  const pitch=127/4,y=-92.3
  for(const [i,j] of [[0,2],[1,1],[2,0],[2,3],[3,2],[4,1]]){
    const x=1121+i*132+(j-1.5)*pitch
    coat(d,iron,[x-14.64,x+14.64,y-2.24,y+2.17,156.97,174.72],1.24)
    box(ink,x,y,175.07,pitch*.676,1.43,.362)
    box(nickel,x,y,174.83,pitch*.782,2.12,.497)
    box(d.dim,x-pitch*.17,y,175.242,pitch*.278,.61,.26)
    for(const s of sides){
      const u=x+s*10.16
      t.beam(cinder,[u,-114.57,144.12],[u,-93.15,165.54],2.78,2.28)
      if(fine)box(caliche,u,y,175.14,.72,1.54,.596)
    }
  }
}

export function wash(d:Yard){
  rim(d)
  shoe(d,1104.5,true)
  shoe(d,1456,false)
  screen(d)
  returns(d)
  inspection(d)
}
