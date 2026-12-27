import { core } from '../../headhouses/section'
import { type V, add } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import { label } from '../../port/legends'
import { facade } from '../../port/fabrication'
import { surface, foil } from '../terminal/profiles'
import { type Wing, sides, seal, alloy, zinc, hall, entry, glow, idPlate, rail, girder } from './shop'

// The track centre is the vehicle datum. Chines sweep towards the glass
// ends, leaving a full-width flat stop alignment at each pair of doors.
function train(b:Wing,x:number,z:number,length:number){
  const {g,detail,shell,oxide,trim}=b
  const a=length*.5
  if(!detail){
    g.g.loft(shell,[
      [-a,.92,1.41,.39,-.57],[-a+4,1.82,2.19,.7],[-a+9,2.17,2.26,.76],
      [a-9,2.17,2.26,.76],[a-4,1.82,2.19,.7],[a,.92,1.41,.39,-.57],
    ],[x,4.21,z])
    for(const k of sides){
      facade(g,tile.ribbon,[x,4.87,z+2.32*k],length-19,1.39,'z',k)
      g.g.beam(oxide,[x-a+8,3.36,z+2.24*k],[x+a-8,3.36,z+2.24*k],.51,.22)
      g.g.box(seal,[x+k*(a-13),1.88,z],[10.7,1.33,3.45])
      g.g.box(trim,[x+k*(a-8),6.21,z],[3.42,.38,2.57])
    }
    return
  }
  for(const k of sides){
    for(const s of sides){
      const px=x+s*(a-17)
      g.g.box(oxide,[px,4.18,z+2.29*k],[3.31,2.69,.17])
      facade(g,tile.door,[px,4.15,z+2.42*k],3.16,2.61,'z',k)
      g.g.box(alloy,[px,2.71,z+2.33*k],[3.11,.19,.63])
    }
    const p:V=[x+k*(a-4),6.11,z]
    const q:V=[x+k*(a-.44),4.76,z]
    g.g.face([add(p,[0,0,-1.21]),add(p,[0,0,1.21]),add(q,[0,0,1.07]),add(q,[0,0,-1.07])],b.glass,[k,1,0])
  }
}



// A barrel shell is open at both ends. Its upper and lower skins are
// distinct, including along the three translucent clerestory panels. The
// two spring lines remain fixed when the winter hall rises over the tracks.
function trainRoof(b:Wing,grand:boolean,datum:number,mid:number,r:number){
  const {g,u,h,site,cold,dry,frame,detail,glass,dark,trim,shell,oxide}=b
  const n=grand?12:8
  const main=grand?u*.43:u*.64
  const levels=grand?[.46,.73,1,1,.73,.46]:site===4?[.44,.89,1,.91,.63,.46]:
    site===3?[.8,.8,.92,1,.79,.44]:[.6,.78,1,1,.85,.64]
  const nodes=[-u,-u*.79,-main,main,u*.79,u]
  const skin=grand?3.61:2.47
  const ribs=grand?12:7
  function point(x:number,j:number,returnDepth=0):V{
    const p=Math.max(1,nodes.findIndex(a=>a>=x))
    const f=(x-nodes[p-1])/(nodes[p]-nodes[p-1])
    const fraction=levels[p-1]*(1-f)+levels[p]*f
    const a=j/n*2-1
    // The service hall uses sawback monitor lights, the cargo
    // interchange a fixed ridge. Passenger vaults are sky-lit arches.
    const roll=grand ? 1-a*a : site===1?1-Math.abs(a)**4:
      site===3 ? 1-Math.abs(a) : site===5 ? 1-Math.abs(a)**3 :
      site===4 ? Math.sqrt(Math.max(0,1-a*a)) : 1-a*a
    return [x,datum+(h-datum)*roll*fraction-returnDepth,mid+r*a]
  }
  if(!detail){
    for(let k=1;k<nodes.length;k++){
      const a=nodes[k-1],c=nodes[k]
      for(let j=0;j<n;j++){
        const glazing=grand?j===3||j===7||j===8:cold?j===3:j===2||j===5
        const roof=glazing?glass:j===0||j===n-1?oxide:(dry?b.flank:shell)
        const normal:V=[0,1,(j+.5)*2/n-1]
        surface(g,roof,point(a,j),point(c,j),point(c,j+1),point(a,j+1),normal)
        surface(g,glazing?glass:dark,point(a,j,skin),point(c,j,skin),point(c,j+1,skin),point(a,j+1,skin),[0,-1,-normal[2]])
      }
      for(const j of [0,n]){
        surface(g,trim,point(a,j),point(a,j,skin),point(c,j,skin),point(c,j),[0,0,j?1:-1])
      }
    }
    for(const k of sides)for(let j=0;j<n;j++){
      const x=u*k
      surface(g,frame,point(x,j),point(x,j+1),point(x,j+1,skin),point(x,j,skin),[k,0,0])
    }
  }
  for(let i=0;i<=ribs;i++){
    const x=(u-8)*(2*i/ribs-1)
    const width=grand?3.89:2.81
    const depth=skin+.96
    if(!detail){
      for(const k of sides){
        const z=mid+r*k
        g.g.beam(frame,[x,1,z],[x,datum-.37,z],6,6)
        g.g.beam(trim,[x,datum*.47,z],[x,datum-2,z-13*k],3.14,3.86)
      }
    }
    for(let j=0;j<n;j++){
      const p=point(x,j,depth), q=point(x,j+1,depth)
      if(!detail)g.g.beam(grand?b.rib:frame,p,q,width,width*1.12)
      else{
        const slip=add(p,[0,-width*.45,0]),end=add(q,[0,-width*.45,0])
        g.g.beam(zinc,slip,end,.41,width*1.19)
        g.g.beam(frame,add(p,[0,skin,0]),add(q,[0,skin,0]),1.25,width*.34)
        if(j===2||j===n-3)g.g.box(b.light,slip,[width*.46,.34,3.4])
      }
    }
  }
}

export function railHall(b:Wing,grand=false){
  const {g,h,u,v,cold,detail,frame,flank,oxide,dark,shell}=b
  const rise=grand?39:b.role===1?31:Math.min(29,h*.51)
  const mid=-v*.29,r=v*.63
  const front=mid+r
  const trainZ=mid+5
  const crossing=grand?u*.32:u*.43
  trainRoof(b,grand,rise,mid,r)
  const edge=u-4
  if(!detail) {
    core(g,0,mid,[
      [0,u,v+mid,5,frame],[1.15,u-1,v+mid-1,6,b.rib],
    ])
    for(const k of sides){
      const z=trainZ+k*1.38
      g.g.beam(alloy,[-edge,1.32,z],[edge,1.32,z],.36,.43)
      const landing=trainZ+k*11
      core(g,0,landing,[
        [1.08,u-3,7.17,2,dark],[2.81,u-4,7.31,2,b.flank],
      ])
      g.g.beam(oxide,[-edge,2.7,landing-k*7.31],[edge,2.7,landing-k*7.31],.3,.34)
      for(let i=0;i<6;i++){
        const x=(i-2.5)*(edge-12)/3
        g.g.beam(frame,[x,2.3,landing],[x,9.62,landing],.66,.76)
      }
      g.g.beam(shell,[-edge,9.62,landing],[edge,9.62,landing],1.31,11.41)
    }
  }else{
    for(const k of sides)rail(b,[-u+6,2.77,trainZ+k*17.95],[u-6,2.77,trainZ+k*17.95])
    for(const z of [mid+5,mid-21])for(let j=0;j<18;j++){
      const x=(j-8.5)*edge/9
      g.g.box(frame,[x,1.32,z],[.64,.37,5.2])
    }
  }
  train(b,0,trainZ,grand?187:127)
  feeder(b,trainZ,edge,grand)
  // The passage spans a stopped train and connects two end staircases,
  // with enough headroom for the power rail. Glazed on both long sides.
  for(const k of sides){
    const x=crossing*k
    hall(b,x,mid,11.3,r+3,12.8,21.8,frame,tile.ribbon,3.1)
    if(!detail){
      for(const t of sides){
        const z=mid+t*(r-9)
        core(g,x,z,[
          [1,9.8,8,2,frame],[13.7,8,8,2,oxide],
        ])
      }
    }
  }
  const length=grand?u*.91:u*.82
  const dept=(v-front-16)/2
  const center=v-14-dept
  hall(b,0,center,length,dept,0,rise-1.44,oxide,tile.glazing)
  entry(b,0,v-14,label.transit)
  if(!detail){
    core(g,0,center,[
      [rise-3,length,dept,6,dark],[rise-1,length+13,dept+11,7.2,shell],
      [rise+1.4,length+10,dept+10,6,frame],
    ])
    g.g.box(oxide,[0,rise*.62,v-12],[52,rise*.42,5.17])
    for(const x of [-20,20])g.g.beam(frame,[x,rise*.9,v-11],[x,rise*.63,v-19],1.6,2.9)
    idPlate(b,0,rise*.62,v-9.32,'RAIL',rise*.24)
    for(const k of sides) {
      const count=grand?10:6
      for(let j=0;j<count;j++){
        const x=k*(36+(length-52)*j/(count-1))
        g.g.beam(flank,[x,1.46,v-12.7],[x+k*6,rise-1,v-6],3.16,3.63)
        glow(b,x+k*6.1,rise-2,v-4.09,2.4,.72)
      }
    }
  }else{
    rail(b,[-length+7,rise+1.33,v-5],[length-7,rise+1.33,v-5])
    for(let i=0;i<12;i++){
      const x=(i-5.5)*length/6
      g.g.box(frame,[x,rise-3.05,v-9],[7.29,1.28,3.23],.21)
    }
  }
  girder(b,[-length,rise-.12,front],[length,rise-.12,front],[0,grand?-10:-6,0],grand?29:14,grand?1.7:1.18,cold?frame:oxide)
  if(grand){
    // Two long balconies sit under the winter vault; this is the only
    // interchange in the city laid out for the long regional train.
    for(const k of sides){
      const x=k*u*.52
      hall(b,x,-v*.73,u*.34,9.3,29,46,b.rib,tile.glazing,2)
      if(!detail){
        for(const m of sides) {
          const px=x+m*u*.28
          g.g.beam(frame,[px,1,-v*.87],[px,34,-v*.77],6.81,6.9)
        }
      }
    }
  }
}

// Tensioned feed conductor above the platform, three high portals over
// the contact wire and a single live collector. Keep the overhead below
// the pedestrian overpasses at 12.8 m.
function feeder(b:Wing,z:number,edge:number,grand:boolean){
  const {g,site,detail,frame,flank,oxide,trim,dark,cold}=b
  const t=g.g
  const heart=grand?44:22
  if(!detail){
    t.beam(zinc,[-edge,10.86,z],[edge,10.86,z],.38,.58)
    for(const pos of [-edge+21,0,edge-21]){
      t.beam(frame,[pos,11.51,z-14],[pos,11.51,z+14],1.07,1.23)
      t.box(oxide,[pos,10.94,z],[1.75,.93,2.16])
      for(const k of sides) {
        t.beam(frame,[pos,2.4,z+k*15],[pos,11.84,z+k*13],.86,.96)
        t.beam(flank,[pos,6.62,z+k*14],[pos,11.74,z+7*k],.62,.68)
      }
    }
    t.box(dark,[heart,6.46,z],[5.6,.53,2.85])
    t.beam(oxide,[heart,6.51,z],[heart+2.6,8.81,z],.49,.61)
    t.beam(frame,[heart+2.6,8.81,z],[heart,10.87,z],.41,.53)
    t.box(zinc,[heart,10.59,z],[.79,.3,3.23])
  }else{
    for(const k of sides) {
      t.beam(alloy,[heart,6.41,z+k*.71],[heart+2.6,8.81,z+k*.47],.11,.16)
      t.pipe(oxide,[heart+2.6,8.81,z+k*.39],[heart+2.6,8.81,z+k*.62],.26,10)
    }
  }
  // Each branch has its own departure end. Service trains have an open
  // steel throat. Public stations shelter the moving points and boarding
  // aisles with a swept visor, deepest on the dry side of the ridgeline.
  for(const k of sides) {
    const x=k*(edge-18)
    if(!detail){
      if(site===1||site===3) {
        for(const l of sides){
          const p=z+l*20
          t.beam(oxide,[x,1,p],[x,17,p],2.47,2.91)
          t.beam(trim,[x,9,p],[x,17,p-l*8],1.82,1.94)
        }
        t.beam(frame,[x,17,z-23],[x,17,z+23],2.44,3.71)
        t.box(dark,[x,14.61,z+9],[5.16,2.87,9.1])
        continue
      }
      const height=grand?22:18
      const width=site===4?28:21
      foil(g,[
        [x-21,height-1,z-width+3,z+width-3,2.6], [x,height+2,z-width,z+width,4.1],
        [x+21,height-1,z-width+3,z+width-3,2.6],
      ],cold?flank:b.shell,oxide,dark)
      for(const sign of sides){
        const p=z+sign*(width-4)
        t.beam(oxide,[x,1.14,p],[x,height+2,p],2.18,2.66)
        for(const j of sides)t.beam(frame,[x,9,p],[x+j*14,height-1,p-sign*4],1.43,2.71)
        t.beam(b.light,[x-12,height-1.4,p],[x+12,height-1.4,p],.44,.72)
      }
    }
  }
}
