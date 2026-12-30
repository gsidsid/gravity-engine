import { type Coating, X, Y, Z } from '../../vessel/geometry'
import { metal, press } from '../../port/metalwork'
import { type Site, alloy, copper, seal, shadow, sides } from './stock'

// EON. Three independent slit spectrometers share one optical bench.
// Keep daylight between the receivers, including on the approach model.
const axis=249

function receiver(b:Site,x:number,w:number,h:number,film:Coating){
  const {g,frame,paint,shell,cold,dry,lod}=b
  const t=g.g
  const a=w*.5,r=h*.5
  const lip=dry?copper:cold?shell:alloy
  // Cryostat, black baffle and a recessed focal plane. One segment per
  // corner cuts a straight mitre into each successive lip of the opening.
  t.loft(frame,[[-10.5,a,r,3.9],[3.85,a,r,3.9]],[x,axis,0],[Z,X,Y])
  press(t,paint,[x,axis,0],[
    [3.5,w-.5,h-.5,3.6],[10.5,w-.5,h-.5,3.6],
    [11.2,w-1.9,h-1.9,2.9,lip],[11.2,w-4.4,h-4.4,2.2,shell],
    [10.7,w-5.4,h-5.4,1.7,alloy],[3.63,w-5.4,h-5.4,1.7,seal],
  ],1)
  t.loft(film,[[3.72,a-2.48,r-2.48,1.62],[4.65,a-2.48,r-2.48,1.62]],[x,axis,0],[Z,X,Y])

  // A pair of heat exchangers straddles the spindle on the reverse.
  for(const k of sides){
    const y=axis+k*(r+3)*.5
    t.box(shadow,[x,y,-11.66],[w-3.2,r-11,2.73],lod?.48:0)
    if(!lod)continue
    t.box(lip,[x+a-2.83,y,-13.33],[1.64,r-12.15,1.07])
    const n=Math.floor((r-13)/(lod===2?1.23:2.73))
    for(let j=0;j<n;j++){
      t.box(frame,[x-1,y+(j-(n-1)*.5)*(r-13)/n,-13.39],[w-6.46,.51,1.16])
    }
    // The feed strips are bonded to the glass at the bottom of the well.
    t.box(metal.turned(0x6c8285),[x+k*(a-3.47),axis,4.71],[.37,h-11.9,.28])
    t.box(seal,[x,axis+k*(r-4.61)*.43,5.06],[w-5.04,.78,1.19])
  }

  if(dry){
    // Project the dust shade forward. Its blades span between the black
    // returns, leaving the intake slots open when seen from below.
    t.box(paint,[x,axis+r-2.2,14.31],[w-2.2,1.65,9.1],lod?.28:0)
    const n=x===0?7:5
    for(let j=0;j<n;j++){
      const y=axis+(j-(n-1)*.5)*(h-9)/n
      t.box(copper,[x,y,11.39],[w-4.3,.58,6.1])
      if(lod===2)t.box(shadow,[x,y-.24,14.37],[w-4.63,.43,.58])
    }
  }else if(cold){
    // Thick parked storm shutters run on external heated tracks.
    for(const k of sides){
      const y=axis+k*(r-(k>0?6.8:5.2)), span=k>0?8:4.8
      t.box(shell,[x,y,10.99],[w-3.4,span,.88],lod?.24:0)
      t.box(paint,[x+k*(a-1.46),axis,11.62],[.91,h-8.65,1.87],lod?.21:0)
      if(!lod)continue
      t.box(shadow,[x,y-k*(span*.5-.53),11.55],[w-4.46,.56,.59])
      t.box(copper,[x+k*(a-1.46),axis,12.6],[.33,h-9.88,.4])
    }
  }else{
    // Open service trays drain into two outboard downpipes. The sleeves
    // stand proud of the cheek plates without filling the inspection gap.
    t.box(paint,[x,axis-r+3.25,12.38],[w-2.8,1.19,4.18],lod?.24:0)
    for(const k of sides){
      const xx=x+k*(a+.04)
      t.pipe(alloy,[xx,axis-r+3.85,7.62],[xx,axis+r-3.85,7.62],.63,lod?12:8)
      t.box(frame,[x+k*(a-1.38),axis-r+4.1,9.6],[3.61,1.78,5.72])
      if(!lod)continue
      for(const j of [-1,0,1]){
        t.box(lip,[x+k*(a-.34),axis+j*(r-6),7.62],[2.32,.71,1.87])
      }
    }
  }

  if(lod!==2)return
  // Recess indexing strip and the retainers at both ends of the lens.
  for(const k of sides){
    const y=axis+k*(r-1.59)
    t.box(shadow,[x,y,11.26],[w-10.7,.61,.38])
    for(const j of sides){
      const xx=x+j*(a-3.88)
      t.pipe(alloy,[xx,y,11.09],[xx,y,11.48],.39,6)
    }
  }
}

export function collector(b:Site){
  if(b.detail)return
  const {g,basalt,frame,paint,cold,dry,lod}=b
  const t=g.g
  // The centre rests on the 22 x 24 m pier cap at Y=209. Both bearing
  // blocks are keyed into the inside faces of the clean rooms at X=±45.
  t.box(basalt,[0,211.2,-1.8],[15.6,9.6,15.4],lod?.56:0)
  t.box(frame,[0,213.4,-1.6],[19.9,3.42,19.27],lod?.48:0)
  t.pipe(alloy,[-45.61,axis,-3.7],[45.61,axis,-3.7],5.47,lod?20:12)
  for(const k of sides){
    t.box(basalt,[k*44.5,axis,-3.7],[5,36,23.6],lod?.77:0)
    t.box(paint,[k*41.6,axis,-3.7],[4.62,20.6,19.4],lod?.6:0)
    t.box(frame,[k*30.1,axis,-3.7],[4.73,16.6,16.3],lod?.53:0)
    t.box(frame,[0,axis+k*17,-6.4],[29.2,2.66,5.42])
    if(!lod)continue
    for(const j of sides){
      const y=axis+j*12.76
      t.box(frame,[k*42.5,y,-3.7],[3.28,4.27,19.16],.32)
      t.box(alloy,[k*42.16,y,5.84],[1.26,2.85,1.26])
    }
    for(const u of [33,38.32]){
      t.pipe(shadow,[k*(u-.76),axis,-3.7],[k*(u+.76),axis,-3.7],6.68,lod===2?24:12)
    }
  }
  const centre=metal.glass(cold?0x244359:dry?0x31474b:0x243c49)
  receiver(b,0,18.6,69.2,centre)
  for(const k of sides)receiver(b,k*21,17,56,metal.glass(k<0?0x182d37:0x22323e))
}
