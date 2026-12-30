import { Z } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import { formedTube, metal } from '../../port/metalwork'
import { type Yard, iron, nickel, ochre, seal, sides, steel, rear } from './yard'
import { fan } from './structure'
import { intake } from './regulator'

// The two transfer shafts of the mountain garage have independent
// heights. A service gallery hangs between their upper equipment rooms.
function alpine(b:Yard){
  const {g,t,box,slab,h,u,v,mid,fine,family}=b
  const split=family===99?1:family===100?-1:1
  const low=h-(family===100?12.67:family===99?6.81:19.21)
  for(const s of sides){
    const x=s*(u*.5+1.617),w=u-6.43
    const top=s===split?h-1.463:low
    const z=v-(s===split?3.141:6.641)
    const back=-v+(s===split?4.26:2.45)
    slab(b.stone,x-w*.5,x+w*.5,back,z,9.184,top)
    const count=Math.max(2,Math.round((top-9.44)/5.9)),rise=(top-9.761)/count
    box(b.skin,x,top-.391,(z+back)*.5,w+2.171,.953,z-back+2.144)
    for(const hand of sides){
      const a=x+hand*(w*.5-.179)
      box(b.earth,a,(top+9.39)*.5,z+.149,.962,top-9.606,3.391)
      box(b.skin,a,(top+9.807)*.5,z+1.602,.68,top-10.184,.898)
      if(mid)box(b.frame,a,(top+9.907)*.5,z+1.989,.277,top-10.718,.282)
    }
    if(mid){
      for(let j=0;j<count;j++){
        const y=9.821+rise*j
        const span=w-2.147
        box(b.frame,x,y+rise*.527,z+.167,span,rise*.895,.622)
        const n=Math.max(2,Math.floor(span/5.416))
        for(let k=0;k<n;k++){
          const d=span/n,a=x+d*(k-(n-1)*.5),q=z+.486
          const lo=y+rise*.364,hi=y+rise*.828
          if(k===n-1)intake(b,a,lo,hi,q,.902*d,j,count,s)
          else g.sheet(tile.ribbon,0x455655,[[a-d*.451,hi,q],[a+d*.451,hi,q],
            [a+d*.451,lo,q],[a-d*.451,lo,q]],Z)
          if(fine)box(steel,a+d*.47,y+rise*.535,z+.449,.17,rise*.887,.292)
        }
        box(b.skin,x,y+rise*.117,z+.272,span+.277,rise*.223,1.273)
        if(j===0||j===count-1)box(b.paint,x,y+rise*.202,z+.913,span,.136,.125)
        // Rear lee wall has a different pattern of service hatches.
        const p=back-.008
        g.sheet(tile.equipment,b.frame[0],[[x-span*.39,y+.49,p],[x+span*.39,y+.49,p],
          [x+span*.39,y+rise-.49,p],[x-span*.39,y+rise-.49,p]],rear)
        box(b.frame,x,y+.407,back-.109,span-.283,.183,.278)
      }
      for(const d of sides){
        const axis=x+d*w*.5
        box(b.frame,axis,(top+9.579)*.5,back+3.471,.534,top-9.867,4.412)
        for(let i=0;i<3;i++){
          const p=axis+d*.012,z0=back+7.587+(z-back-7.861)*i/3
          const z1=z0+(z-back-7.861)*.288
          g.sheet(tile.cladding,b.skin[0],[[p,11,z0],[p,top-1.191,z0],
            [p,top-1.191,z1],[p,11,z1]],[d,0,0])
          box(b.earth,axis,(top+9.336)*.5,z0-.267,.646,top-9.674,.447)
        }
      }
    }
    fan(b,x+1.75,top+.071,-3.25,3.021)
    box(steel,x-3.429,top+.319,-5.54,2.762,.696,8.821)
  }
  slab(b.frame,-6.94,6.94,-v+5.23,v-9.96,low-5.791,low-1.724)
  box(b.skin,0,low-5.245,v-9.824,12.3,.586,.572)
  for(const s of sides){
    const x=s*3.289
    t.beam(b.frame,[x,9.358,v-14],[x,low-4.673,v-14],.44,.663)
    if(fine)formedTube(t,nickel,[[x,9.448,v-10.363],[x,low-6.064,v-10.374],
      [x,low-6.06,v-12.355],[x,low-4.153,v-12.355]],.096,.426,10)
  }
  if(mid)b.sign(family===99?'GATE 9':family===100?'RIDGE':'DEPOT',0,low-3.718,v-9.851,6.547,1.721)
}

// The warm core is almost entirely enclosed. An external air receiver
// feeds pairs of vertical extraction flues, clear of the leeward gallery.
function thermal(b:Yard){
  const {g,t,box,slab,h,u,v,mid,fine,family}=b
  const top=h-(family===99?5.874:family===100?9.421:13.472)
  const tower=family===99?u-8.814:family===100?-u+10.221:u-13.443
  slab(b.earth,-u+2.741,u-2.741,-v+3.771,v-4.857,9.143,top)
  slab(b.skin,-u+1.681,u-1.681,-v+2.539,v-3.549,top-1.526,top+.149)
  slab(b.frame,tower-5.312,tower+5.312,-v+5.119,v-6.955,top-.538,h-.75)
  box(b.skin,tower,h-.626,.623,11.612,1.142,2*v-11.231)
  for(const hand of sides){
    const a=tower+hand*2.173
    box(iron,a,(h+9.482)*.5,v-3.983,3.412,h-10.746,5.417)
    box(b.skin,a,(h+9.553)*.5,v-2.452,3.167,h-11.03,3.04)
    box(b.paint,a,h-1.778,v-2.677,3.517,1.435,3.526)
    if(mid){
      t.pipe(steel,[a,top-3.028,v-4.223],[a,h-.018,v-4.223],1.126,fine?16:8)
      for(let i=0;i<4;i++)box(seal,a,h-2.247+i*.284,v-.879,2.784,.149,.163)
    }
  }
  const width=u*2-7.12,count=Math.floor(width/6.714)
  const r=(width-.32)/count
  for(let i=0;i<count;i++){
    const a=r*(i-(count-1)*.5)
    box(b.skin,a,(top+9.48)*.5,v-4.471,r-.154,top-9.691,1.189,.139)
    if(!mid)continue
    const h1=top-4.647,z=v-3.86
    if(Math.abs(a-tower)>r*.5+3.767){
      g.sheet(i%3?tile.ribbon:tile.vent,0x444f5b,[[a-r*.412,h1,z],[a+r*.412,h1,z],
        [a+r*.412,h1+1.902,z],[a-r*.412,h1+1.902,z]],Z)
      box(b.frame,a,h1-.109,z+.033,r-.469,.249,.57)
      if(fine)for(let j=0;j<2;j++){
        const x=a+(j-.5)*r*.421
        box(steel,x,(h1+10.1)*.5,z,.083,h1-10.117,.113)
        box(b.paint,x,10.981,z+.031,.219,.486,.216)
      }
    }
    box(b.frame,a,(top+9.377)*.5,-v+3.601,r-.226,top-10.222,.719)
    const d=-v+3.232
    g.sheet(tile.cladding,b.stone[0],[[a-r*.434,11.1,d],[a+r*.434,11.1,d],
      [a+r*.434,top-2.637,d],[a-r*.434,top-2.637,d]],rear)
  }
  for(const side of sides){
    const x=side*(u-2.612)
    for(let j=0;j<4;j++){
      const z=(j-1.5)*(v*.39)
      box(b.frame,x,(top+8.671)*.5,z,2.1,top-9.976,2.613,.195)
      if(mid)box(b.skin,x+side*.941,(top+8.913)*.5,z,.76,top-10.673,1.489)
    }
    if(mid)box(b.paint,x+side*.96,top-4.227,0,1.038,1.303,v*1.67)
  }
  for(let i=0;i<2;i++)fan(b,-tower*.53,top+.126,4.983*(i?1:-1),3.721)
}

// An open hot-climate lifting gantry. The two reeving drums and cable
// falls sit over a mobile load spreader, outside the occupied return.
function gantry(b:Yard){
  const {g,t,box,slab,h,u,v,mid,fine,family}=b
  const run=u-8.127,span=2*run,load=family===99?-3.629:family===100?7.824:-11.277
  const level=h-(family===101?17.77:family===99?8.581:11.907)
  const rust=metal.grit(0x794736)
  slab(b.earth,-u+4.178,u-4.178,-v+3.031,v-7.183,9.352,level)
  slab(b.frame,-u+3.518,u-3.518,-v+2.971,v-5.486,level-.739,level+.112)
  for(const side of sides){
    const x=side*run
    box(b.paint,x,(h+9.186)*.5,1.18,5.438,h-9.832,v*.661)
    box(b.frame,x,h-1.329,2.742,6.747,2.593,v*.917)
    for(const hand of sides){
      const a=x+hand*2.06
      box(rust,a,(h+9.241)*.5,v-4.921,1.512,h-10.511,2.118)
      box(steel,a,h-1.473,v-6.421,1.738,1.699,5.983)
      if(mid){
        box(b.paint,a,(h+10.277)*.5,v-3.962,1.777,h-11.791,.419)
        t.pipe(iron,[a,9.602,v-3.827],[a,h-2.013,v-3.827],.194,9)
      }
    }
    if(mid)for(let j=0;j<4;j++){
      const z=(j-1.5)*v*.375
      const q=side*(u-4.164),wide=v*.144
      g.sheet(tile.vent,b.earth[0],[[q,10.647,z-wide],[q,level-1.344,z-wide],
        [q,level-1.344,z+wide],[q,10.647,z+wide]],[side,0,0])
      box(b.frame,q,11.118,z,.363,1.171,2*wide+.323)
    }
  }
  // Covered rows for pallet retrieval. Each curtain retracts independently.
  const usable=span-7.281,n=Math.floor(usable/6.048),pitch=usable/n
  if(mid)for(let j=0;j<n;j++){
    const x=(j-(n-1)*.5)*pitch,z=v-7.169
    g.sheet(tile.shutter,b.frame[0],[[x-pitch*.417,10.376,z],[x+pitch*.417,10.376,z],
      [x+pitch*.417,level-1.432,z],[x-pitch*.417,level-1.432,z]],Z)
    box(b.skin,x,10.166,z+.422,pitch-.212,.448,1.426)
    for(let k=0;k<3;k++)
      t.beam(b.paint,[x-pitch*.445,level-1.261-.543*k,z+.426],
        [x+pitch*.445,level-1.261-.543*k,z+.426],.202,1.864)
    if(fine){
      const a=x-pitch*.483
      t.beam(steel,[a,9.558,z+.183],[a,level-.713,z+.183],.264,.397)
    }
  }
  const z=v-4.739
  box(b.frame,0,h-2.115,z,span+5.802,1.642,3.138)
  box(ochre,0,h-2.953,z+1.183,span+5.414,.243,.427)
  box(b.skin,load,h-1.313,z,8.837,1.921,4.994,.157)
  const lift=level+1.646
  box(iron,load,lift,z,9.131,.701,2.631)
  for(const s of sides){
    const x=load+s*3.547
    box(b.paint,x,lift-.528,z,.711,1.273,3.141,.093)
    t.pipe(steel,[x,lift,z],[x,h-2.289,z],.104,mid?9:5)
    if(mid){
      t.pipe(iron,[x-.041,h-1.419,z+1.189],[x-.041,h-1.419,z+2.841],.783,fine?16:9)
      t.pipe(ochre,[x-.041,h-1.419,z+2.721],[x-.041,h-1.419,z+2.981],.646,12)
      for(const d of sides)t.pipe(seal,[x+d*.209,lift+.21,z+.76],[x+d*.209,h-1.609,z+.76],.059,7)
    }
  }
  for(const s of sides)fan(b,s*(u*.26),level+.092,-7.444,3.746)
}

export function crown(b:Yard){
  if(b.ice)thermal(b)
  else if(b.dry)gantry(b)
  else alpine(b)
}
