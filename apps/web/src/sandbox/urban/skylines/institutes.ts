import { type Coating, type V, X, Y, Z, add, mul } from '../../vessel/geometry'
import { tile, tau } from '../../port/kit'
import { core } from '../../headhouses/section'
import { facade } from '../../port/fabrication'
import { metal } from '../../port/metalwork'
import { type Site, alloy, beam, canopy, copper, lumen, plant, rooms, shadow, sides } from './stock'
import { letters } from './entry'

// EON. A spectral collector in an octagonal gimbal carried by two clean
// room towers. The entire field behind the lens remains open to the sky.
function concentrator(b:Site) {
  const {g,frame,dry,cold,ink}=b
  const center:V=[0,249,0]
  const rim=(m:Coating,profile:[number,number][])=>g.g.turn(m,center,profile,8,[Z,X,Y],0,tau,true)
  const at=(a:number,r:number,z:number):V=>[r*Math.cos(a),249+r*Math.sin(a),z]
  if(!b.detail) {
    rim(frame,[[-19,37],[-16,44],[-11,47],[13,47],[17,41],[17,31],[12,28],[-12,28],[-19,34],[-19,37]])
    rim(dry?copper:alloy,[[14.8,42],[18.5,40.1],[18.5,38],[16.2,37]])
    rim(metal.glass(cold?0x28679c:dry?0x36767b:0x323d79),[[-14,0],[-12,17],[-7,29],[8,29],[13,17],[16,0]])
    for(let j=0;j<8;j++){
      const a=j*tau/8,c=(j+1)*tau/8
      const point=(f:number,r:number):V=>add(mul(at(a,r,17.11),1-f),mul(at(c,r,17.11),f))
      g.sheet(tile.ice,ink,[point(.21,35),point(.79,35),point(.79,34),point(.21,34)],Z)
      if(j%2===1)g.lamp(point(.5,34),ink,4.29,-1)
    }
    for(const k of sides){
      // The clevises grip the rim on both faces and enter the abutments
      // without crossing the clear aperture.
      for(const t of sides){
        const y=249+t*31
        beam(b,b.paint,[k*55,y,0],[k*30,y,0],6.82,19)
      }
      beam(b,copper,[k*59,249,0],[k*42,249,0],15,24)
    }
    return
  }
  rim(alloy,[[-13,46],[-11,48],[-8,48],[-7,46]])
  rim(b.paint,[[2,46],[4,49],[6,49],[7,46]])
  for(let j=0;j<8;j++){
    const a=tau*j/8
    g.g.beam(copper,at(a,44.8,-14),at(a,44.8,14),5.6,4.57,.53)
    g.g.beam(frame,at(a,27.61,7.38),at(a,16.45,12.97),.66,.71,.11)
    for(const k of sides){
      const p=at(a+k*.044,39.04,18.31)
      g.g.pipe(shadow,p,add(p,[0,0,.98]),.83,10)
      g.g.pipe(alloy,p,add(p,[0,0,1.12]),.52,6)
    }
  }
}

export function institute(b:Site){
  const {g,h,base,dry,detail,shell,basalt,frame,paint}=b
  rooms(b,0,0,81,39,base-.49,157,tile.glazing,frame)
  canopy(b,0,0,80,43,160,6.52,basalt)
  for(const k of sides) {
    const x=62*k
    const height=h
    rooms(b,x,-2,17,32,157,height-13,tile.offices,frame)
    plant(b,x,-2,16,25.84,height-14,height)
    for(const t of sides) {
      const bearing:V=[k*78,142,t*26]
      beam(b,basalt,[k*78,base-1,t*26],bearing,11.8,12)
      beam(b,shell,bearing,[k*78,height-16,t*26],8.8,9)
      beam(b,paint,[k*52,159,t*16],[k*52,220,t*16],7.87,7.1)
    }
    if(!detail){
      core(g,k*63,34,[
        [base-.27,14,11,1.31,shadow],[101,14,11,1.31,paint],
        [151,14,11,1.31,basalt],[177,14,11,1.31,frame],[224,14,11,1.31,paint],
      ])
      // The reserve instrumentation floor looks across the intake well.
      g.g.box(frame,[x,212,42.91],[16,21,8.2])
      facade(g,tile.equipment,[x,212,47.11],11.33,16.38,'z',1)
    } else {
      for(let i=0;i<5;i++){
        const y=203+i*4.42
        g.g.beam(alloy,[x-7,y,47.21],[x+7,y,47.21],.65,1.58,.11)
      }
      for(let j=0;j<8;j++){
        const y=39+j*12
        g.g.box(frame,[x,y,46],[12,2.4,6.3],.27)
        facade(g,tile.vent,[x,y,49.21],10.33,1.67,'z',1)
      }
    }
  }
  for(const k of sides){
    beam(b,paint,[k*8,157,8],[k*8,207,8],6.6,8.94)
    beam(b,frame,[k*8,157,-8],[k*8,207,-8],6.6,8.94)
  }
  if(!detail){
    g.g.box(frame,[0,205,0],[22,8,24])
    g.g.box(dry?copper:paint,[0,121,40.45],[59,24,3.9])
  }
  letters(b,0,121,42.4,11.4)
  lumen(b,0,113,42.51,22,.27)
  concentrator(b)
}

// VEIL. The optical baseline is the spacing between two plumb piers.
// A narrow, vibration-isolated service link sits beneath the collection
// heads. Rectangular shutters park on guide rails behind their optics.
// A street gallery and the occupied viewing floor span the opening below.
export function observatory(b:Site){
  const {g,h,base,detail,cold,dry,basalt,frame,shell,paint}=b
  const deck=cold?274:286
  const depth=cold?33.1:dry?27.8:30.4
  const stage=h-(cold?48:dry?36:42)
  for(const k of sides){
    const x=55*k
    rooms(b,x,0,26.5,36,base-.72,deck,tile.offices,shell)
    rooms(b,x,0,23.1,depth,328,stage,tile.offices,frame)
    canopy(b,x,0,23.41,depth+.33,stage+.06,4.51,basalt)
    const centreZ=depth-.62
    for(const t of sides){
      const z=t*34
      beam(b,paint,[k*77,base-.8,z],[k*77,deck-.13,z],6.61,6.47)
      beam(b,frame,[k*32,base-.9,z],[k*32,deck-.11,z],5.63,5.38)
      const upper=t*centreZ
      beam(b,paint,[k*73.8,329,upper],[k*73.8,stage-.62,upper],3.69,3.77)
      beam(b,shell,[k*36.3,329,upper],[k*36.3,stage-.62,upper],3.03,3.22)
    }
    if(detail){
      for(let i=0;i<11;i++){
        const y=48+i*20.2
        g.g.box(basalt,[x,y,37.2],[29,1.6,3.69],.31)
        g.g.box(frame,[x,y+.8,38.03],[28.4,.571,2.33])
      }
      for(let y=350;y<stage-6;y+=cold?31:19){
        g.g.box(alloy,[x,y,-depth-.37],[34,.58,.97])
        for(const t of sides)g.g.box(shell,[x+t*14,y,-depth-.78],[1.92,1.64,1.8],.19)
      }
    }
    // Heavy probe rooms sit on short insulated plinths. The black
    // optical recess and bright nickel return remain visible in flight.
    const radius=dry?9.1:cold?7.8:8.41
    const face=depth-8,y0=(stage+h)*.5
    plant(b,x,0,15.4,face,stage-.37,h)
    if(!detail){
      g.g.box(shadow,[x,y0,face+.73],[23.7,22,1.87],.62)
      g.g.turn(cold?frame:copper,[x,y0,face],[[1.41,radius],[3.21,radius],[3.21,radius-1.43],[1.71,radius-1.43]],12,[Z,X,Y])
      g.g.turn(metal.glass(dry?0x49271f:0x293c50),[x,y0,face],[[1.79,radius-1.27],[1.79,0]],20,[Z,X,Y])
      for(const t of sides){
        const xx=x+t*12.31
        g.g.box(shell,[xx,y0,face+.61],[1.46,h-stage-3.61,2.11],.18)
        g.g.box(alloy,[xx,y0+9,face+1.84],[2.04,1.36,1.34],.21)
      }
      g.lamp([x,h-.44,-face],0xff4022,4.6,1)
    }else{
      for(const t of sides)for(const m of sides){
        const xx=x+t*9.48,yy=y0+m*8.76
        g.g.pipe(shadow,[xx,yy,face+1.52],[xx,yy,face+2.42],.47,10)
        g.g.pipe(alloy,[xx,yy,face+2.34],[xx,yy,face+2.69],.28,6)
      }
      const n=cold?9:dry?5:7
      for(let i=0;i<n;i++)g.g.box(alloy,[x,y0-5+i*10/(n-1),-face-.376],[23.7,.26,1.08])
    }
  }
  rooms(b,0,0,28.95,27,base-.71,119,tile.glazing,frame)
  canopy(b,0,0,29.61,27.51,123,5.8,paint)
  rooms(b,0,0,80.3,36.3,deck,327,tile.glazing,basalt)
  canopy(b,0,0,80.56,36.68,deck+1,4.14,frame)
  canopy(b,0,0,80.47,36.51,330,4.52,basalt)
  rooms(b,0,0,32.16,13.74,stage-23,stage-9,tile.ribbon,paint)
  canopy(b,0,0,32.43,14.06,stage-21.72,3.93,frame)
  if(!detail)g.g.box(paint,[0,303,37.18],[52,18,2.72])
  letters(b,0,303,38.54,8.94)
  for(const k of sides){
    lumen(b,k*51,302,36.38,18,.42)
    beam(b,frame,[-32.41,stage-9.16,13.8*k],[32.41,stage-9.16,13.8*k],1.72,2.18)
  }
}
