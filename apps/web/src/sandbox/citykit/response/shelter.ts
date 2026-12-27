import { type Unit,sign,warning,white } from './work'
import { casing,folded,sides,iron,charcoal,steel,zinc,copper,cast,caution } from '../crown/shop'
import { fan,fins,flue } from '../crown/machine'
import { hatch,channel } from '../crown/service'
import { berth,monitor,tender } from './tender'

// The two deep girders stay outside the truck's swept width. They take
// the shutters, the door mechanism and an overhanging illuminated lintel.
function frame(a:Unit,edge:number) {
  const { block,bar,hot,cold,near,lod }=a
  const x=berth
  const span=edge+12.37
  casing(a,x,-11.265,[[0,13.1,4.723,.466,iron],[.46,13.782,4.901,.592,a.seam],
    [6.715,13.782,4.901,.592,cast]],a.paint)
  for(const s of sides) {
    const u=x+5.726*s
    block(iron,u,6.363,edge-.5*span,1.437,.962,span)
    if(cold) {
      block(a.paint,u,3.145,-3.227,1.272,6.29,12.057)
      block(a.pane,u+s*.621,4.551,-3.143,.163,1.839,10.717)
    }
    const v=edge-2.167
    if(!lod){
      block(a.red,u,3.012,v,1.153,6.024,1.742)
      continue
    }
    for(const q of [v,-6.493]){
      const U= cold ? u+s*.173:u
      casing(a,U,q,[[0,1.424,2.071,.214,iron],[.43,1.424,2.071,.214,zinc],
        [.786,.927,1.574,.17,hot?a.red:a.paint],[4.531,.927,1.574,.17,a.seam],
        [5.899,1.267,2.371,.269,charcoal]],a.paint)
      if(!near)continue
      block(iron,U,2.633,q+.766,.491,3.608,.193,.037)
      for(const k of [-1,0,1])block(k?caution:cast,U,1.674+k*.388,q+.877,.401,.147,.077)
      block(white,U,3.955,q+.854,.209,.581,.086)
    }
    bar(a.seam,[u,4.628,v],[u,6.367,v+1.719],.538,.808)
    bar(a.seam,[u,3.569,v],[u,6.193,v-2.624],.441,.764)
    block(a.red,u+s*.68,6.179,edge-.5*span,.199,.523,span-.192)
    if(!near)continue
    for(let j=0;j<4;j++){
      const q=edge-3.123-(span-5.112)*(j+.5)/4
      block(cold?a.red:zinc,u+s*.764,6.213,q,.117,.811,.243)
    }
    if(!cold)bar(zinc,[u,2.06,-6.7],[u,5.884,-2.876],.231,.187)
  }
  const y=6.911
  block(a.red,x,y,edge-.34,13.624,1.679,.984,.121)
  sign(a,'FIRE',x,y+.017,edge+.166,6.713,1.59,a.red)
  for(const s of sides) {
    const u=x+4.86*s
    block(iron,u,y-.053,edge+.109,2.253,.783,.257)
    block(warning,u,y-.017,edge+.263,1.719,.279,.101)
    a.w.lamp(a.at(u,y-.017,edge+.336),warning[0],1.857,1)
  }
  if(!lod)return
  block(iron,x,2.879,-8.784,9.711,5.507,.388)
  block(cold?a.insulator:a.paint,x,3.141,-8.593,9.234,4.878,.286)
  block(steel,x,5.793,-8.511,10.181,.273,.591)
  if(!near)return
  block(white,x,5.697,-8.266,7.991,.114,.139)
  for(let i=0;i<9;i++)block(i===0?a.band:cast,x,1.011+.486*i,-8.432,8.843,.078,.126)
  for(const s of sides){
    block(a.red,x+s*3.332,6.083,-3.051,.176,.27,11.676)
    bar(steel,[x+s*5.721,5.664,-4.138],[x+s*3.308,6.654,-4.138],.216)
  }
}

function cover(a:Unit,edge:number){
  const { block,near,hot,cold,lod }=a
  const x=berth,start=-13.828,end=edge-.494,depth=end-start,z=(start+end)*.5
  if(hot){
    // Paired sand screens with a narrow drop between the banks. Each
    // shutter is an edged physical extrusion, not an image over a lid.
    const pitch=depth/7
    block(iron,x,6.732,z,.581,.839,depth-.274)
    for(let j=0;j<7;j++){
      const q=start+j*pitch,h=j<3?7.097:6.829
      for(const s of sides){
        const u=x+3.694*s
        folded(a,u-3.611,u+3.611,[[q,h,a.seam],[q,h+.603,a.red],
          [q+.281,h+.884,s===1?a.seam:a.paint],[q+pitch-.293,h+.884,a.band],
          [q+pitch-.073,h+.664,cast],[q+pitch-.073,h+.087,iron]],cast)
        if(!near)continue
        block(iron,u,h+.846,q+pitch*.455,6.664,.126,pitch*.492)
        for(let k=0;k<3;k++){
          block(k===0?zinc:cast,u,h+.914,q+pitch*(.319+.14*k),6.411,.057,.064)
        }
      }
    }
    if(lod)for(const s of sides)block(copper,x+s*.168,7.235,z,.174,.296,depth-.268)
    return
  }
  if(cold) {
    // A deep, insulated ice deflector. The clear shed face slopes aft so
    // the lower sill empties into a heated collection channel.
    folded(a,x-7.682,x+7.682,[[start,6.532,a.seam],[start,7.232,a.paint],
      [start+1.774,9.006,a.insulator],[end-1.334,9.006,a.red],
      [end,7.672,cast],[end,6.532,iron]],a.paint)
    if(lod){
      for(let j=0;j<5;j++){
        const u=x+(j-2)*2.886
        block(a.seam,u,9.047,z+.221,2.723,.143,depth-4.114)
        block(j===1?a.pane:a.insulator,u,9.154,z+.222,2.441,.086,depth-4.422)
        if(near){
          for(const s of sides)block(copper,u+s*.973,9.192,z+.224,.092,.057,depth-4.896)
        }
      }
    }
  }else{
    casing(a,x,z,[[6.617,13.942,depth-.654,.691,a.seam],[7.348,15.404,depth+.808,1.12,zinc],
      [7.694,15.404,depth+.808,1.12,a.red],[7.842,15.108,depth+.512,1.033,a.paint]],a.paint)
    if(!lod)return
    const v=z-.669
    casing(a,x-1.615,v,[[7.842,8.915,depth*.765,.918,iron],
      [8.617,7.365,depth*.765-1.55,.464,cast]],cast)
    for(const j of [-1,0,1]){
      const q=v+j*3.096
      if(near)hatch(a,x-1.597,q,8.617,6.518,2.827,j===-1?a.red:a.seam,.189)
      else block(a.seam,x-1.597,8.701,q,6.511,.168,2.823)
    }
    const X=x+4.588
    block(iron,X,7.921,v,3.166,.174,depth*.716)
    const n=near?16:5
    for(let j=0;j<n;j++){
      const q=v+depth*.672*((j+.5)/n-.5)
      block(j%5?zinc:a.band,X,8.066,q,2.802,.174,depth*.43/n)
    }
  }
  if(near)for(const s of sides){
    const X=x+s*7.61
    const top=cold?7.076:7.539
    const q=start+1.371
    block(iron,X,top,z,.332,.377,depth-1.726)
    a.g.pipe(zinc,a.at(X,.254,q),a.at(X,top,q),.134,12)
    block(iron,X,.156,q,.468,.312,.522)
    for(const y of [1.14,4.64,6.93])block(copper,X,y,q,.37,.147,.48)
  }
}

// The store for hose and breathing sets also takes the station's air
// filter, alarm repeater, illuminated roller door and a deluge manifold.
function stores(a:Unit) {
  const { block,hot,cold,lod,near }=a
  const x=8.796,z=-5.349,top=cold?9.142:hot?7.832:8.55
  const l=12.061,d=14.461,front=z+d*.5
  casing(a,x,z,[[0,l-.623,d-.623,1.11,charcoal],[.741,l,d,1.394,a.seam],
    [top-2.598,l,d,1.394,a.red],[top-2.394,l,d,1.394,a.pane],[top-.617,l,d,1.394,a.paint],
    [top-.232,l+.39,d+.39,1.508,zinc],[top,l-.074,d-.074,1.372,a.seam]],a.seam)
  const u=x+2.386
  if(!lod)return
  block(iron,x-.791,2.612,front,6.717,4.717,.458)
  block(cold?a.insulator:a.paint,x-.785,2.624,front+.214,6.213,4.326,.281)
  block(a.red,x,top-2.639,front+.128,10.516,.363,.812,.065)
  for(const k of [-2,-1,0,1,2])block(zinc,x+k*1.826,top-1.563,front,.13,1.963,.313)
  sign(a,'RESCUE',x,top-1.562,front+.15,6.979,1.322,iron)
  if(near){
    for(let j=0;j<12;j++)block(j<2?a.red:iron,x-.778,.633+j*.331,front+.364,5.957,.062,.046)
    block(iron,x-.794,4.953,front+.238,6.274,.201,.387)
    block(a.light,x-.788,4.993,front+.434,5.496,.078,.166)
    block(iron,x+3.582,2.249,front,.833,3.625,.511)
    for(let j=0;j<4;j++)block(j===3?a.light:cast,x+3.577,1.362+.411*j,front+.274,.681,.237,.107)
    for(const s of sides) {
      const X=x+s*l*.5
      block(iron,X,3.267,z,.253,4.966,10.217)
      for(let j=0;j<6;j++){
        const q=z+1.611*(j-2.5)
        block(j%3?a.paint:a.red,X+s*.131,3.359,q,.179,4.391,1.493)
        block(zinc,X+s*.229,4.676,q,.065,.093,1.112)
      }
    }
  }
  if(!hot) {
    casing(a,x-1.343,z-.879,[[top,7.579,8.382,.671,iron],[top+1.739,7.579,8.382,.671,
      a.paint],[top+2.181,6.695,7.498,.412,a.seam]],zinc)
    if(cold)hatch(a,x-1.343,z-.879,top+2.181,5.736,6.716,a.insulator,.488)
    else fan(a,x-1.343,top+2.181,z-.879,2.559,.88,12)
    fins(a,x-1.636,top+.979,z+3.312,5.857,.951,1,cast,6)
    if(near)channel(a,cold?copper:iron,x,top,.531,4.849,.62,1,7)
  }else{
    casing(a,x,z-.316,[[top,10.483,9.639,1.21,iron],[top+1.838,10.483,9.639,1.21,a.seam]],cast)
    for(const s of sides)flue(a,x+s*2.274,top+1.838,z-.873,1.999,s===1?2.312:1.517,a.paint)
    fins(a,x,top+.983,z+4.503,7.639,1.104,1,a.seam,8)
  }
  if(!hot)block(charcoal,u+1.712,top+.281,z+.47,1.472,.562,7.352)
}

function standpipe(a:Unit){
  const { block,lod,near,turn }=a
  const x=8.373,z=8.8
  casing(a,x,z,[[0,7.006,6.187,.937,iron],[.536,7.006,6.187,.937,a.red],
    [.963,6.152,5.333,.687,a.seam]],cast)
  turn(a.red,x,.943,z,[[0,1.996],[.663,1.996],[1.021,1.521],[2.24,1.521],[2.24,0]],lod?16:8)
  monitor(a,x,3.183,z)
  if(!lod)return
  const n=near?16:10
  const r=1.028
  for(const s of sides){
    const u=x+2.102*s
    a.g.pipe(a.seam,a.at(u,.897,z),a.at(u,2.387,z),.382,n)
    a.g.pipe(steel,a.at(u-.895*s,2.317,z),a.at(u,2.317,z),.317,n)
    block(a.paint,u,2.319,z,.775,.811,.792,.137)
    block(iron,u,1.267,z,.863,.143,.887)
    const q=x+s*r
    a.g.pipe(zinc,a.at(q,1.842,z+.823),a.at(q,1.842,z+1.637),.26,n)
    a.g.pipe(iron,a.at(q,1.842,z+1.62),a.at(q,1.842,z+1.842),.218,n)
    if(!near)continue
    for(const v of [-1,1])block(a.band,u+v*.237,2.331,z+.388,.093,.499,.058)
  }
  // Keep the supply out of the roller door. The protected feed enters
  // the service curb and runs up through its own wall sleeve.
  a.tube(a.cold?copper:cast,[[x+1.86,1.139,z],[x+2.678,1.139,z],
    [x+3.562,2.023,z-.884],[x+3.562,2.023,5.492],[x+4.067,1.518,4.987],
    [x+4.067,1.518,1.743]],.231,.313,near?12:8)
  block(iron,x+4.067,.842,3.562,.86,1.684,.753,.052)
  block(a.band,x+4.067,1.625,3.567,.868,.361,.411)
  if(near){
    a.g.pipe(zinc,a.at(x+4.067,1.518,1.926),a.at(x+4.067,1.518,2.498),.365,14)
    for(const q of [-1,0,1])block(steel,x+q*.446,.652,z+2.958,.28,.517,.186)
    for(const s of sides){
      const v=z+3.575
      block(iron,x+s*2.331,.747,v,.349,1.494,.342,.058)
      block(caution,x+s*2.331,1.277,v,.392,.257,.386)
      block(steel,x+s*2.331,1.502,v,.319,.132,.318)
    }
  }
}

// Parked alarm post outside the egress. Lamp mode 1 flashes locally and
// cannot be mistaken for any one of the three approach signal sequences.
function alarm(a:Unit){
  const { block,bar,lod,near }=a
  const x=14.682,z=5.889
  casing(a,x,z,[[0,3.632,3.684,.581,iron],[.549,3.632,3.684,.581,a.red],
    [2.683,2.79,2.842,.334,cast],[2.957,2.242,2.294,.173,a.seam]],a.seam)
  if(!lod)block(a.paint,x,7.511,z,.86,9.454,.83)
  else{
    for(const s of sides)block(a.seam,x+s*.621,7.417,z,.271,9.377,.727)
    for(let i=0;i<6;i++) {
      const y=3.034+i*1.461
      const s=i%2?1:-1
      bar(i===0?a.red:zinc,[x+.644*s,y,z],[x-.644*s,y+1.286,z],.223,.261)
    }
    block(iron,x,6.427,z-.44,.378,7.482,.269)
    block(a.red,x,10.423,z,2.413,2.664,1.344,.154)
    if(near){
      for(let k=0;k<6;k++)block(iron,x,9.724+.209*k,z+.674,1.711,.094,.179)
      block(white,x,11.329,z+.679,1.952,.191,.114)
    }
  }
  block(iron,x,12.303,z,2.734,.693,1.996,.102)
  block(warning,x,12.852,z,2.281,.519,1.414,.121)
  if(near){
    for(const k of [-3,-1,1,3])block(steel,x+k*.312,12.847,z,.079,.598,1.638)
    for(const side of sides){
      block(a.paint,x+side*1.077,11.443,z,.394,1.198,1.707)
      bar(zinc,[x+side*.701,8.411,z],[x+side*1.138,9.338,z],.122)
    }
  }
  block(steel,x,13.18,z,2.342,.179,1.656)
  a.w.lamp(a.at(x,12.847,z+.751),warning[0],2.282,1)
}

export function shelter(a:Unit){
  const edge=a.cold?4.679:a.hot?2.794:3.128
  frame(a,edge)
  cover(a,edge)
  stores(a)
  standpipe(a)
  alarm(a)
}

export function station(a:Unit){
  tender(a)
  shelter(a)
}
