import { add, mul, sub, unit, Y, Z, type V, type Coating } from '../../../vessel/geometry'
import { metal, formedTube } from '../../../port/metalwork'
import { alloy, carbon, shade, sides, skin, socketHead, steel, strand, tau } from '../form.ts'
import { type Bench, black, bronze, cord, gum, iron, up } from './fixtures.ts'

const fibre=metal.grit(0x6d593e)
const tracer=metal.cord(0xbc995d)
const salvage=metal.cord(0x4c4136)
const ash=metal.cord(0x3d4843)

export function bobbin(b:Bench,at:V,r:number,h:number,dye:Coating=ash){
  const {g,fine}=b,n=fine?28:9
  const end=(y:number)=>add(at,[0,y,0])
  g.band(black,at,-.007,.017,1.175*r,0,.003,n,up)
  g.band(bronze,at,.012,h+.031,r*.375,0,.003,n,up)
  g.turn(iron,at,[
    [.011,r*.31],[.011,r*1.056],[.018,r*1.064],[.024,r*1.04],[.026,r*.34],
  ],n,up)
  g.turn(dye,at,[
    [.019,.5*r],[.023,.933*r],[.031,r],[h*.704,.969*r],
    [h*.909,.9*r],[h,.805*r],[h,.34*r],
  ],n,up)
  g.band(steel,at,h-.003,h+.01,.952*r,.33*r,.003,n,up)
  g.band(carbon,at,h+.006,h+.032,.494*r,0,.003,n,up)
  g.band(alloy,at,h+.025,h+.047,r*.237,0,.002,6,up)
  if(!fine)return
  for(let j=0;j<4;j++){
    const a=tau*j/4
    socketHead(g,add(end(h+.01),[r*.734*Math.sin(a),0,r*.734*Math.cos(a)]),Y,.005)
  }
  // The return winding crosses the first layer off pitch. It climbs a
  // tapered spool, stopping short of both cheeks and the clamp nut.
  for(const s of sides){
    const path=Array.from({length:244},(_,i):V=>{
      const u=(s>0?i:243-i)/243, y=.028+(h-.036)*u
      const q=tau*(i/24+.354*s)
      const d=r*(.999-.032*u-.154*Math.max(0,(y/h-.7)/.3))
      return add(at,[d*Math.sin(q),y,d*Math.cos(q)])
    })
    strand(g,s>0?shade(dye,1.33):shade(dye,.66),path,.002,5)
  }
}

// The loaded belt goes from the back of the feed table to the hanging
// buckle in front. The curving edges, stitch rows and both layers use the
// same arc length at the bend so that the stitches cannot lift off.
export function webbing(b:Bench,x:number,feedZ:number,edge:number,base:number,width:number){
  const {g,fine}=b
  const N=fine?31:6,m=fine?18:4,k=fine?9:4,c=fine?23:6
  const count=N+k+c
  const radius=.051
  function at(j:number,u:number,thickness:number):V{
    let y=base+.0046,z=feedZ,ang=0
    if(j<=N){
      z+=j*(edge-feedZ)/N
    }else if(j<=N+k){
      ang=(j-N)/k*Math.PI*.5
      z=edge+radius*Math.sin(ang)
      y+=radius*(Math.cos(ang)-1)
    }else{
      ang=Math.PI*.5
      const s=(j-N-k)/c
      y-=radius+.253*s
      z=edge+radius+.009*Math.sin(s*3.51)+.004*s
      y+=.0046*s*u
    }
    const twist=Math.max(0,(j-N-k)/c)
    const lift=thickness+.0015*Math.sin(u*5.8+j*.43)*twist-.0032*twist*u*u
    const bow=.027*twist*twist
    return [x+u*width*.5+bow,y+Math.cos(ang)*lift,z+Math.sin(ang)*lift]
  }
  const roll=(d:number)=>Array.from({length:count+1},(_,j)=>
    Array.from({length:m+1},(_,i)=>at(j,2*i/m-1,d)))
  const outside=roll(.004),inside=roll(-.0048)
  skin(g,outside,(j,i)=>{
    const stripe=i===1||i===m-1
    const grain=.12*Math.cos(i*8.3+j*2.17)+.084*Math.sin(j*6.01-i*3.216)
    const edgeWear=.079*Math.cos(i*47.63+j*89.54)
    return shade(stripe?metal.grit(0x9a7b50):fibre,.945+grain+edgeWear)
  },false,true)
  skin(g,inside,shade(fibre,.64))
  for(const s of sides){
    const i=s>0?m:0
    skin(g,[outside.map(r=>r[i]),inside.map(r=>r[i])],salvage,false,s<0)
  }
  skin(g,[outside[0],inside[0]],salvage)
  skin(g,[outside[count],inside[count]],salvage,false,true)
  // A crimped load buckle with two separable cheeks, spring gate, keeper
  // bar and a strip of old webbing folded back through the slit.
  const buckle=at(count,0,.004)
  const end=(x:number,y:number,z:number)=>add(buckle,[x,y,z])
  const half=width*.569
  for(const s of sides){
    const v=half*s
    g.box(iron,end(v,-.018,0),[.017,.125,.03],.004)
    g.box(black,end(v,-.059,-.003),[.021,.053,.028],.004)
    if(fine)for(const h of [-.051,.023])socketHead(g,end(v,h,.015),Z,.006)
  }
  g.pipe(steel,end(-half,.028,-.004),end(half,.028,-.004),.014,fine?16:7)
  g.pipe(black,end(-half,-.068,-.006),end(half,-.068,-.006),.011,fine?16:7)
  g.box(iron,end(0,-.016,-.0011),[2*half,.028,.024],.003)
  g.pipe(bronze,end(-half*.31,-.074,.001),end(-half*.31,-.026,.001),.006,fine?12:6)
  if(!fine)return
  for(const s of sides){
    const path=outside.map((_,j)=>at(j,.972*s,.002))
    strand(g,s===1?salvage:cord,path,.0027,7)
    for(let j=.31;j<count-.6;j+=.67){
      const u=s*.828
      g.beam(j>N+6&&j<N+11?salvage:tracer,at(j,u,.004),at(j+.413,u,.004),.0016,.0028)
    }
    for(const h of [-.025,.033])g.pipe(black,end(s*half*.78,h,.004),end(s*half*.78,h,.015),.004,8)
  }
  // A broken corner and pulled warp strands on the loose end.
  for(let i=0;i<9;i++){
    const p=at(count-1.1,.95-i*.0203,.003)
    const q=add(p,[.01+.0031*i,-.017-.008*i,.006])
    const way=[p,add(p,[.004,-.009,.003]),q,add(q,[-.001*i,-.012,.004])]
    strand(g,i%2?tracer:salvage,way,.00072,5)
  }
  const nick=at(N*.739,0,.004)
  for(let i=0;i<9;i++){
    const center=add(nick,[-.044+i*.01,0,.019*Math.sin(6.3*i)])
    g.beam(salvage,add(center,[-.003,0,-.011]),add(center,[.003,0,.011]),.0011,.0022)
  }
}

/** Armoured wiring follows the bend radius marked on the outer jacket.
 * Split rings clamp the last two corrugations at each termination. */
export function loom(b:Bench,points:V[],d:number){
  const {g,fine}=b
  formedTube(g,cord,points,d,2.6*d,fine?12:6)
  if(!fine)return
  for(const s of sides){
    const i=s===1?0:points.length-1,p=points[i]
    const v=unit(sub(points[i+s],p))
    for(let j=0;j<3;j++)g.pipe(j===1?gum:iron,add(p,mul(v,d*(.2+j*.91))),
      add(p,mul(v,d*(.97+j*.91))),d*(1.42-.083*j),12)
  }
}

/** Scanner mounted flush with the receipt shelf. Its clear area registers
 * a freight tag, not the larger pile of salvage on the work surface. */
export function reader(b:Bench){
  const {g,fine}=b,p:V=[.338,.907,.554]
  const pigment=b.theme==='alpine'?iron:b.theme==='ice'?carbon:bronze
  g.box(pigment,add(p,[0,.003,0]),[.254,.012,.207],.009)
  g.box(gum,add(p,[0,.008,0]),[.221,.007,.173],.007)
  g.box(metal.glass(0x373d38),add(p,[0,.011,0]),[.18,.006,.131],.005)
  g.box(metal.optic(0xb7b890),add(p,[-.061,.011,.077]),[.052,.003,.005])
  if(!fine)return
  for(const s of sides)for(const t of sides){
    socketHead(g,add(p,[s*.117,.009,t*.089]),Y,.0038)
    const v:V=add(p,[s*.084,.014,.056*t])
    g.pipe(steel,v,add(v,[-s*.022,0,0]),.00072,6)
    g.pipe(steel,add(v,[0,0,-t*.0005]),add(v,[0,0,-t*.017]),.00078,6)
  }
  for(let j=0;j<22;j++){
    const x=.015+.0032*j
    g.box(j%3?alloy:carbon,add(p,[x,.0116,.076]),[.0016,.00089,j%2?.009:.011])
  }
}
