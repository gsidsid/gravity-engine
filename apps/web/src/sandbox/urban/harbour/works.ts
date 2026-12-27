import { core,web } from '../../headhouses/section'
import { tile } from '../../port/kit'
import { label } from '../../port/legends'
import { type V, X,Y,Z } from '../../vessel/geometry'
import { formedTube,gland } from '../../port/metalwork'
import { type Wing,sides,alloy,steel,bronze,zinc,lining,entry,glow,idPlate,girder,cooler,hall,rail } from './shop'

// The Meridian hot test cell is 522 metres long. Two horizontal engines
// rest on full-depth cradles. The third station is a stripped travelling
// jig. All return lines turn inside the rear wall of the service gallery.
function powerHead(b:Wing,x:number){
  const {g,frame,trim,detail,ink}=b
  const center:V=[x,32,0]
  const t=g.g
  const rim=(a:number,r:number,z:number):V=>[x+r*Math.cos(a),32+r*Math.sin(a),z]
  if(!detail){
    t.turn(steel,center,[
      [-61,14],[-49,18],[-13,18],[0,13],[14,12],[39,18],[55,24],[57,24],[57,22],[39,16.5],[14,10],[3,9],[3,0],
    ],16,[Z,X,Y])
    t.turn(bronze,center,[[44,19],[54,24.6],[58,24.6],[58,21.4],[55,21.4]],16,[Z,X,Y])
    for(const z of [-38,-22]){
      t.turn(trim,center,[[z-2,17.4],[z-2,20],[z+2,20],[z+2,17.4]],12,[Z,X,Y])
    }
    for(let j=0;j<10;j++){
      const a=j*Math.PI/5
      t.pipe(zinc,rim(a,18,-30),rim(a,12.8,11),.89,6)
    }
    for(const k of sides){
      const px=x+k*19
      t.box(frame,[px,6,-27],[12,12,65])
      t.beam(b.oxide,[px,8,18],[x+k*15,24,42],7.8,7.14)
      t.beam(frame,[px,8,-20],[x+k*14,26,-20],7.1,6.9)
      glow(b,px,9,5.54,5.15,.55,ink)
    }
    return
  }
  // A segmented nozzle liner and distinct bolted jacket. The two faces
  // are separated by the actual wall thickness, including at the throat.
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16
    t.beam(alloy,rim(a,11.99,13),rim(a,18.56,39),1.03,.57)
    t.beam(b.flank,rim(a,18.56,39),rim(a,23.73,55),1.07,.57)
    t.pipe(zinc,rim(a,22.52,57.75),rim(a,22.52,58.68),.45,6)
  }
  for(const k of sides) {
    const run:V[]=[[x+14*k,33,-39],[x+k*31,33,-39],[x+k*31,8,-39],[x+k*31,8,-74]]
    formedTube(t,bronze,run,1.37,4.8,9)
    gland(t,[x+k*31,21,-39],Y,1.37,9)
  }
}

function hotShop(b:Wing){
  const {g,u,h,shell,flank,dark,trim,frame,detail}=b
  hall(b,0,-78,u-8,25,0,66,dark,tile.vent)
  for(const x of [-168,0,168]){
    if(x!==0)powerHead(b,x)
    else {
      hall(b,0,0,33,84,0,25,flank,tile.offices)
      entry(b,0,84,label.lift)
    }
  }
  const edge=u-12
  for(const z of [66,-49])girder(b,[-edge,60,z],[edge,60,z],[0,17,0],15,2.68,b.oxide)
  if(!detail){
    core(g,0,-9,[
      [74,u-9,82,9,lining],[79,u,94,11,shell],[84,u-6,89,9,frame],
    ])
    for(const k of sides){
      for(const px of [85,edge]){
        const x=k*px
        web(g,frame,x,17,[[54,-79],[54,-55],[70,-44],[79,-43],[79,-76]])
        web(g,frame,x,14,[[0,46],[0,85],[14,85],[75,76],[75,57]])
        g.g.beam(trim,[x,6,81],[x,71,76],7,7.35)
        g.g.beam(flank,[x,14,68],[x-k*31,64,66],5.14,5.71)
        glow(b,x,56,79.36,6.41,.67)
      }
      g.g.box(b.oxide,[k*168,70,69],[42,15,4])
      idPlate(b,k*168,70,71.06,k<0?'B1':'B2',8.1)
    }
    g.g.box(dark,[0,.055,94.12],[60,.11,17.76])
  }else{
    for(const k of sides) {
      const x=k*168
      rail(b,[x-70,5.9,5.69],[x-14,5.9,5.69])
      g.g.box(steel,[x-42,5.19,3.6],[57,1.47,5.21],.31)
      g.g.beam(frame,[x-62,.39,3.6],[x-62,5.73,3.6],2.5,3.3)
      for(const h of [32,46,53])g.g.pipe(alloy,[x-82,h,-53],[x+82,h,-53],.9,9)
    }
  }
  for(const k of sides)cooler(b,k*133,83,-13,56,36,h-83)
}

// East Slip. Three long shear stations share one travelling crane. The
// stringers under assembly are continuous folded hull frames, supported
// where the frame gauge changes, well inside the end clearance.
function ways(b:Wing){
  const {g,u,v,h,frame,flank,trim,dark,detail}=b
  const edge=u-18
  hall(b,0,-v+15,u-6,15,0,37,frame,tile.offices)
  for(const k of sides) {
    const start=k*edge
    hall(b,start,3,17.5,v-12,0,49,flank,tile.vent)
    if(!detail){
      core(g,start,0,[
        [48,17,v-11,6,dark],[53,18,v,6,trim],[h,16,v-3,6,frame],
      ])
    }
  }
  for(const z of [-24,37])girder(b,[-edge,44,z],[edge,44,z],[0,11,0],23,2.21,trim)
  for(let i=0;i<3;i++){
    const x=320*(i-1)
    if(!detail){
      core(g,x,0,[
        [0,143,25,7,dark],[6,142,25,7,frame],[8,135,22,6,b.rib],
      ])
      for(const k of sides) {
        const px=x+k*149
        g.g.beam(b.oxide,[px,0,37],[px,48,37],8.23,9.11)
        g.g.beam(frame,[px,14,37],[px-k*26,46,37],4.51,4.77)
      }
      const body=[
        [-132,8,12,3,21,4],[-105,9,18,4,21,4],[-42,11,23,6,22,4],[71,8,20,5,23,4],[135,4,7,2,26,4],
      ] as const
      g.g.loft(i===0?b.shell:flank,body.map(([a,w,d,c,y,z])=>[a,w,d,c,y,z]),[x,0,0])
      for(const k of [-118,-62,24,108]){
        g.g.box(steel,[x+k,11,4],[10,9,23])
      }
      for(const z of [-24,37])g.g.box(frame,[x-35,50,z],[22,9,10])
      g.g.beam(trim,[x-35,52,-26],[x-35,52,40],8.12,8.71)
      g.g.beam(dark,[x-35,35,12],[x-35,51,12],1.43,1.83)
      g.g.box(trim,[x-35,35,12],[12.66,3.66,13])
    }else{
      for(let j=0;j<8;j++){
        const px=x-102+j*23.15
        web(g,alloy,px,1.3,[[8,17],[8,24],[22,29],[24,26],[21,17]])
        g.g.beam(frame,[px,10,13],[px,10,24],2.11,4.11)
      }
    }
  }
  entry(b,-edge,v-9,label.cargo)
}

// Low-pressure plant. Each bank is one inspected pressure class. The
// upper collectors either face a thermal flue or feed an exposed manifold.
function manifold(b:Wing){
  const {g,u,v,h,site,frame,oxide,flank,detail,trim,dry}=b
  const ducts=site===4?7:site===0?4:site===2?3:site===5?5:3
  const level=h-(site===0?23:site===2?17:14)
  const front=v-13
  const spread=(u-18)/ducts
  hall(b,0,-5,u-5,v-9,0,level,frame,site===4?tile.vent:tile.offices)
  if(!detail) {
    core(g,0,-3,[
      [level-2,u-5,v-9,6,lining],[level,u,v-4,7,flank],[level+1.3,u-3,v-4,7,oxide],
    ])
    g.g.beam(trim,[-u+8,level-3,front+4],[u-8,level-3,front+4],1.98,4.77)
    for(const k of sides) {
      const x=k*(u-24)
      web(g,oxide,x,18,[[0,front-12],[0,v-1],[9,v],[level,front+5],[level,front-6]])
    }
  }
  entry(b,0,front-1,label.lift)
  if(site===5)waterLine(b,front,level)
  for(let j=0;j<ducts;j++){
    const x=(2*j+1-ducts)*spread
    const width=spread-5
    cooler(b,x,level+.7,-v*.16,width,v*.41,h-level-.7)
    if(!detail){
      const a=x-width,c=x+width
      for(const edge of [a+3,c-3]){
        const px=Math.sign(edge)*Math.max(17,Math.abs(edge))
        g.g.beam(oxide,[px,.7,front-2],[px,level,front+3.3],4.1,4.72)
        glow(b,px,level-3,front+6.46,2.56,.44)
      }
      if(site===4){
        for(let i=0;i<5;i++) {
          const px=a+width*.38*i+width*.24
          web(g,frame,px,2.33,[[level+1,-v*.36],[level+1,v*.52],[h-.73,v*.42],[h-3.71,-v*.39]])
        }
      }else{
        // Horizontal heat exchangers and two feed lines, well seated on
        // their saddles rather than scattered tank silhouettes.
        const radius=site===0?5.7:3.71
        const center:V=[a+4,level+radius+2,v*.46]
        const end:V=[c-4,center[1],center[2]]
        g.g.pipe(site===5?zinc:bronze,center,end,radius,12)
        for(const k of sides){
          const px=x+(width-8.13)*k
          g.g.box(frame,[px,level+3.5,v*.46],[4.44,8.17,2.3*radius])
          g.g.pipe(steel,[px-1.21,center[1],center[2]],[px+1.21,center[1],center[2]],radius*1.13,10)
        }
      }
    }else{
      for(const k of sides){
        const px=x+k*width*.48
        const r=dry?1.29:.87
        const z=v*.46
        formedTube(g.g,alloy,[
          [px,h-5,v*.15],[px,h-5,z],[px,level+2,z],[px,level+2,front],[px,level-7,front-2],
        ],r,2.4,10)
      }
    }
  }
}

export function works(b:Wing){
  if(b.site===1)hotShop(b)
  else if(b.site===3&&b.u>400)ways(b)
  else manifold(b)
}

// The purified branch and the salt return both pass over the personnel
// passage, then descend side by side through an inspection pit. Support
// the back of the long wet runs on brackets, well off the gallery glass.
function waterLine(b:Wing,z:number,level:number){
  const {g,detail,u,oxide,frame,flank}=b
  const t=g.g
  const end=u-62
  const y=level-5
  for(const k of sides){
    const a=k*end
    if(!detail) {
      core(g,a,z+3.1,[
        [0,12,7.71,2.87,frame],[1.4,11.6,7.43,2.6,oxide],[3.71,10,6.21,2.51,flank],
      ])
      for(let j=0;j<6;j++) {
        const x=k*(22+(end-39)*j/5)
        t.beam(frame,[x,y-3,z-3],[x,y-3,z+10],1.26,2.13)
        t.beam(flank,[x,y-7.27,z-2],[x,y-3,z+8],1.17,1.38)
      }
    }else{
      rail(b,[a-9,3.68,z+9],[a+9,3.68,z+9])
      for(const j of sides){
        const px=a+j*7
        t.box(lining,[px,4.89,z+6],[1.79,2.81,1.04],.31)
        t.box(b.light,[px,5.52,z+6.57],[1.39,.94,.13])
      }
    }
  }
  for(const k of sides){
    const run=z+5.41+k*2.25
    const height=y+1.26*k
    if(!detail) {
      formedTube(t,k<0?b.trim:zinc,[[-end,2.9,run],[-end,height,run],[end,height,run],[end,2.9,run]],1.72,7.1,9)
      for(const s of sides){
        const x=(end-16)*s
        t.pipe(oxide,[x-1.71,height,run],[x+1.71,height,run],2.24,12)
      }
    }else{
      for(const s of sides)gland(t,[end*s,8.1,run],Y,1.72,11)
      for(let j=-2;j<=2;j++)gland(t,[j*72,height,run],X,1.72,10)
    }
  }
}
