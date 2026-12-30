import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { Y, Z, add, sub, mul, unit, cross, dot, type Coating, type V } from '../../vessel/geometry'
import { random, mix, stain } from '../arboretum/wood.ts'

type Level = 0|1|2
type Section = [point:V, radius:number]
type Root = { start:number; at:V; toes:{ first:number; last:number; a:V; b:V }[] }
type Crown = {
  beds?: Root[]
  g: Works['g']
  level: Level
  needle: boolean
  thorn: boolean
  silver: boolean
  leaves: Coating[]
  bark: Coating
}
const turn = 2.39996323
const fork = (p:V, bearing:number, reach:number, rise:number):V =>
  [p[0]+Math.cos(bearing)*reach,p[1]+rise,p[2]+Math.sin(bearing)*reach]
const grain = (c:number):Coating => [c,.91,74]
const colours = [
  // Shade leaves, mature tissue, current growth, sun-facing buds.
  [0x294129,0x3c5e2b,0x5c8435,0x83a53f,0xb1bc57],
  [0x293e28,0x495e2a,0x738c39,0xa2ae42,0xc6c860],
  [0x213a2c,0x315531,0x497236,0x719a4c,0x9ab75b],
  [0x3c3923,0x654c28,0x99602a,0xc78032,0xe2ad4b],
  [0x2c392a,0x455637,0x66733e,0x8e934d,0xb8ab5e],
  [0x2e392a,0x495838,0x627a46,0x849551,0xabb468],
  [0x433f25,0x565d2b,0x7e8133,0xa2a44b,0xc7b863],
  [0x172e29,0x214538,0x316151,0x527c63,0x86a584],
  [0x152d2d,0x203e38,0x315753,0x4d7771,0x779890],
].map(row=>row.map((c,i):Coating=>[c,.86-i*.038,74]))

// Carry the buttress flutes through the lower stations. All of a limb's
// rings are parallel, even through a crook, so there are no open mitres.
// The seam uses the street arborist's one-turn, metre-scale bark chart.
function limb(c:Crown, stations:Section[], count:number, key:number, leader=false) {
  const {g}=c
  const end=stations.length-1
  const axis=leader?Y:unit(sub(stations[end][0],stations[0][0]))
  const side=unit(cross(axis,Math.abs(axis[1])>.89?Z:Y)),up=cross(axis,side)
  const ribs:V[]=[],tone:number[]=[]
  for(let i=0;i<count;i++){
    const angle=6.28318531*(i/count+random(key))
    const flute=leader?.084*Math.cos(angle*3.02)+.057*(i%2?1:-1):0
    ribs.push(add(mul(side,Math.cos(angle)*(1+flute)),mul(up,Math.sin(angle)*(1+flute))))
    tone.push(.809+.331*random(key+301+i)+flute*.89)
  }
  const wood=c.silver&&!leader?grain(0x746354):c.bark
  let last:V[]=[],length=0
  const full=dot(sub(stations[end][0],stations[0][0]),axis)
  for(let j=0;j<=end;j++){
    const [p,r]=stations[j],ring=ribs.map(dir=>add(p,mul(dir,r)))
    if(!j||j===end)g.face(ring,wood,j?axis:mul(axis,-1))
    if(j){
      const rise=dot(sub(p,stations[j-1][0]),axis)
      const height=length+rise*Math.min(1,4.865/full)
      const youth=c.silver&&leader
      const base=leader&&j===1?(youth?.443:.667):1
      const top=leader&&j===end?.829:1
      // Broad limbs run with their grain, short side twigs retain a
      // shallow faceted section so even the three-sided detail casts.
      for(let i=0;i<count;i++){
        const k=(i+1)%count
        const normal=unit(cross(sub(last[k],last[i]),sub(ring[i],last[i])))
        const shift=count>=6?.44:0
        const n1=shift?unit(mix(normal,ribs[i],shift)):normal
        const n2=shift?unit(mix(normal,ribs[k],shift)):normal
        const a=.05+.9*i/count,b=.05+.9*(i+1)/count
        const muted=youth&&j<=2&&random(key+43*j+i)<.17?.664:1
        const m=stain(wood,muted*tone[i])
        const n=g.vertex(last[i],n1,stain(m,base),a,-65.02-length)
        g.vertex(ring[i],n1,stain(m,top),a,-65.02-height)
        g.vertex(ring[k],n2,stain(m,top),b,-65.02-height)
        g.vertex(last[k],n2,stain(m,base),b,-65.02-length)
        g.idx.push(n,n+1,n+2,n,n+2,n+3)
      }
      length=height
    }
    last=ring
  }
}

// An opaque pleat. Six triangles give the two flanks a common high
// vein and a recessed underside. A warm tip and dark heel survive the
// collapse of several hundred little shoots into the remote drawing.
function pleat(c:Crown,a:V,b:V,w:number,angle:number,key:number,tone:number,depth:number) {
  const {g,needle,thorn,leaves}=c
  const d=unit(sub(b,a))
  const left=unit(cross(d,Math.abs(d[1])>.987?Z:Y)),up=cross(left,d)
  const side=add(mul(left,Math.cos(angle)),mul(up,Math.sin(angle))),n=cross(side,d)
  const t=.411+.231*random(key+13),p=mix(a,b,t)
  const spine=add(p,mul(n,w*depth)),edge=add(p,mul(n,-.184*w*depth))
  const l=add(edge,mul(side,-w)),r=add(edge,mul(side,w*(.742+.387*random(key+1))))
  const rank=Math.min(3,Math.max(1,tone))
  const dye=.881+.267*random(key+17)
  const mid=stain(leaves[rank],dye),tip=stain(leaves[rank+1],dye)
  const below=stain(leaves[rank-1],dye*.961),back=mul(n,-1)
  const band=-61.02-.306*(needle?1:thorn?2:0)
  const base=g.vertex(a,unit(add(n,mul(d,-.203))),below,.5,band)
  g.vertex(l,unit(add(n,mul(side,-.615))),mid,.105,band-.14*t)
  g.vertex(spine,n,mid,.5,band-.14*t)
  g.vertex(r,unit(add(n,mul(side,.615))),mid,.895,band-.14*t)
  g.vertex(b,unit(add(n,mul(d,.238))),tip,.5,band-.14)
  g.vertex(a,back,below,.5,band-.151)
  g.vertex(l,back,below,.105,band-.151-.14*t)
  g.vertex(r,back,below,.895,band-.151-.14*t)
  g.vertex(b,back,mid,.5,band-.291)
  g.idx.push(base,base+1,base+2, base,base+2,base+3,
    base+4,base+2,base+1, base+4,base+3,base+2,
    base+5,base+7,base+6, base+8,base+6,base+7)
}

// One pressed frond in the middle distance. Up close, resolve all the
// way to an irregular fan of paired leaflets, rooted along that same rib.
// Low fir tips turn down in the lee, birch shoots hang on longer petioles.
function fan(c:Crown,a:V,b:V,r:number,key:number,rank:number) {
  const {needle,thorn,silver}=c,d=sub(b,a),len=Math.hypot(...d)
  const slant=(random(key)-.5)*(needle?.946:thorn?1.071:2.344)
  const across=unit(cross(d,Math.abs(d[1])>.971*len?Z:Y))
  const w=Math.min(r,len*(needle?.593:thorn?.613:.701))
  const small=c.level===1
  pleat(c,a,b,w*(small?.917:.536),slant,key+4,rank,small?.671:.439)
  const lift=needle?-.284:thorn?.052:silver?-.336:.164
  const pairs=small?1:needle?5:7
  for(let j=0;j<pairs;j++){
    const k=key+21+j*28
    const hand=(j+key)%2===0?-1:1
    const t=small?.096:.054+(needle?.157:.098)*j+.07*random(k)
    const s=small?.868:t+(.572-.374*t)*(.844+.421*random(k+3))
    const curl=small?.513:.757+random(k+6)*.476
    const off=hand*w*curl*(1.236-.573*t)
    const dy=w*(lift+(random(k+1)-.5)*(thorn?.554:needle?.695:1.239))
    const end=add(add(mix(a,b,s),mul(across,off)),[0,dy,0])
    const tilt=slant*(small?-.749:.683)+hand*(random(k+7)-.42)*1.516
    const span=w*(small?.779:(.53-.14*t)*(.761+.424*random(k+4)))
    const phase=random(k+5)
    pleat(c,mix(a,b,t),end,span,tilt,k+9,rank+(phase<.27?-1:phase>.79?1:0),.351)
  }
}

// The deciduous crowns fork before their tips. Flat, widely spreading
// compound fans overlap in an umbrella on the dry trees. The cool-climate
// trees flush high around a light well with pendulous older outer shoots.
function flush(c:Crown,a:V,knee:V,p:V,dir:number,r:number,key:number,rank:number) {
  const {thorn,silver}=c
  const h=r*(thorn?.533:1.19)
  const out=fork(p,dir,r*1.33,h*(thorn?.429:.592))
  const top=fork(p,dir+.375,r*.272,h*1.096)
  if(!c.level){
    pleat(c,mix(a,p,.182),out,r*1.065,(random(key)-.5)*.569,key+2,rank,thorn?.409:.881)
    pleat(c,mix(a,p,.469),top,r*.902,thorn?.34:-1.093,key+37,rank,thorn?.397:.76)
    return
  }
  for(let j=0;j<8;j++){
    const k=key+51+201*j
    const twist=(j%2?1:-1)*(.243+Math.floor(j*.5)*.59+.215*random(k))
    const dy=j<5?-.592+.565*random(k+1):.337+.49*random(k+4)
    const tip=!j?out:j===1?top:fork(p,dir+twist,
      r*(.949+.314*random(k+2)),h*dy-(silver&&j<5?.227*r:0))
    const t=j<2?.334:j<5?.552+.172*random(k):.861
    const seat=t<.617?mix(a,knee,t/.617):mix(knee,p,(t-.617)/.383)
    fan(c,seat,tip,r*(thorn?.559:.658),k+13,rank+(j===1?1:j<4?-1:0))
  }
}

function trunk(c:Crown,stations:Section[],key:number) {
  const {level}=c
  const [base,radius]=stations[0]
  const tree:Root|undefined=c.beds?{start:c.g.pos.length,at:base,toes:[]}:undefined
  if(tree)c.beds?.push(tree)
  const detail:Section[]=level===0?stations.filter((_,j)=>j!==1):stations
  limb(c,detail,[4,7,11][level],key,true)
  if(!level)return
  const count=level===1?3:6
  for(let j=0;j<count;j++){
    const angle=turn*j+random(key+12)*6.283
    const p=fork(base,angle,radius*(1.731+1.218*random(key+j+72)),.082)
    const start=mix(base,stations[1][0],.789)
    const toe=fork(start,angle,.866*radius,-.176)
    const first=c.g.pos.length
    if(level===1)limb(c,[[start,.477*radius],[p,.114*radius]],3,key+21*j)
    else limb(c,[[start,.456*radius],[toe,radius*.376],[p,radius*.099]],5,key+21*j)
    tree?.toes.push({first,last:c.g.pos.length,a:start,b:p})
  }
}

// Secondary trees lean into the outside light. One side of the canopy
// is deliberately left more open, rather than growing a ring of clones.
function hardwood(c:Crown,x:number,z:number,h:number,key:number) {
  const {thorn,silver}=c
  const angle=6.283*random(key+1)
  const drift=(random(key+2)-.5)*1.692
  const total=thorn?1:silver?2+Number(random(key+22)<.519):1
  const habit=(thorn?.244:silver?.367:.246)+random(key+9)*.081
  const phase=thorn?2.594:turn
  for(let i=0;i<total;i++){
    const id=key+2617*i
    const heavy=!i,tilt=total===1?angle:angle+i*6.283/total
    const height=h*(heavy?1:.687+.224*random(id+3))
    const radius=height*(silver?.0218:thorn?.0517:.0385)*(.919+.183*random(id+5))
    const lean=silver?.998+.465*random(id+2):thorn?1.785*drift:1.028*drift
    const foot=fork([x,-.112,z],tilt,silver?.788+.573*random(id+15):0,0)
    const heel=fork(foot,tilt,.046+.056*random(id+39),.585)
    const root=fork(foot,tilt+.297,lean*(thorn?.469:.359),.112+height*habit)
    const elbow=fork(root,tilt+1.409,(thorn?.169:.116)+.402*drift,height*(thorn?.136:.176))
    const forkPt=fork(foot,tilt,.714*lean,.112+height*(thorn?.613:.676))
    const pivot=fork(foot,tilt,lean,.112+height*.811)
    const path:Section[]=[[foot,radius],[heel,radius*.696],[root,radius*.543],
      [elbow,radius*.461],[forkPt,radius*.305]]
    trunk(c,path,id+65)
    const number=silver?(total===3?5:7):14
    const head=angle+random(id+37)*1.451,spread=silver?1.642:thorn?3.502:2.669
    for(let b=0;b<number;b++){
      const stamp=id+b*2033+91
      const layer=b/(number-1),spot=b===number-1
      const dir=head+phase*b+(random(stamp+1)-.5)*.619
      const width=(.851+.282*random(stamp+3))*(silver?.976:thorn?1.264:1.38)
      const span=spot?.281:spread*(.729+.437*random(stamp+4))*(1-.362*layer)
      const top=height-width*(thorn?.545:1.165)
      const load=thorn?(1-layer)*(.086+.217*random(stamp+5)):(1-layer)*(.282+.18*random(stamp+6))
      const seat=top-height*load
      // Distribute the collars up the scaffold, with a single true
      // leader. Never float side wood at the joints omitted in D0.
      const topId=spot?4:layer<.431?3:4
      const frac=spot?1:.047+.907*(layer<.431?layer/.431:(layer-.431)/.569)
      const home=mix(path[topId-1][0],path[topId][0],frac)
      const base=mix(root,pivot,layer*.871)
      const end=fork(base,dir,span,Math.max(home[1]+.351,seat)-base[1])
      const curl=(random(stamp+43)-.5)*.425
      const bend=fork(mix(home,end,.464),dir+1.236,span*curl,
        height*(thorn?.052:-.016)+.091*span*(random(stamp+41)-.5))
      const size=radius*(.389-.166*layer)
      const knuckle=fork(mix(bend,end,.617),dir-1.206,span*(.049+.64*curl),.057)
      if(c.level===0)limb(c,[[home,size],[end,.038]],3,stamp)
      else {
        const fall:Section[]=[[home,size],[bend,size*.604],[end,.018]]
        if(c.level===2)fall.splice(2,0,[knuckle,size*.362])
        limb(c,fall,c.level===2?5:4,stamp)
      }
      const shade=layer>.62?3:random(stamp+9)<.151?1:2
      flush(c,c.level?bend:mix(home,end,.464),c.level===2?knuckle:mix(bend,end,.617),end,dir,width,stamp+93,shade)
    }
  }
}

// Staggered wind flagging on the leeward side leaves windows through
// the spruce. The lowest, oldest whorls are longest and most heavily
// bowed. Each year's flush lifts clear at the very end of the spray.
function windbreak(c:Crown,x:number,z:number,height:number,key:number) {
  const double=random(key+81)>.584,angle=(random(key+82)-.5)*1.729
  const lean=1.246*random(key+3)-.482
  const girth=double?2.612:2.923
  const bearing=angle+1.476
  const {level}=c
  for(let i=0;i<(double?2:1);i++){
    const salt=key+i*4341,h=height*(i?.558+random(salt+42)*.258:1)
    const foot=fork([x,-.112,z],angle,double?(i?1.98:-1.344):0,0)
    const trunkAt=(t:number)=>fork(foot,bearing,
      lean*t*t+.064*Math.sin(8.7*t),.112+t*h)
    const stem:Section[]=[[foot,h*.031],[trunkAt(.055),h*.022],[trunkAt(.274),h*.018],
      [trunkAt(.636),h*.012],[trunkAt(.932),.031]]
    trunk(c,stem,salt)
    const count=double?(i?18:32):49
    const wind=lean*(i?.756:1)
    for(let j=0;j<=count;j++){
      const branch=salt+817*j
      const tip=j===count,t=.194+.738*j/count
      const group=j%4
      const whorl=tip?.924:Math.min(.929,t+.007*(1.5-group)+.009*random(branch+5))
      const hpos=whorl*h
      const at=whorl<.274?1:whorl<.636?2:3
      const heel=stem[!level&&at===1?0:at][0]
      const next=stem[at+1][0]
      const home=mix(heel,next,(hpos-heel[1])/(next[1]-heel[1]))
      const phi=angle+turn*j+.316*random(branch+8)+j*.033
      const load=.802+.258*random(branch+2)+.173*Math.cos(phi-bearing)*wind
      const span=tip?.146:Math.min(hpos*1.319,girth*(i?.749:1)*load*(1.26-whorl*.947))
      const rise=tip?h*.078:h*(.099*whorl-.046)*(.873+.267*random(branch+3))
      const p=fork(home,phi,span,rise)
      const knee=fork(home,phi+.039,span*.551,rise*.438-.097*span)
      const size=tip?.373:span*(.469+random(branch+9)*.2)
      const rank=whorl<.377?1:whorl<.732?2:3
      if(!level){
        pleat(c,home,p,size,random(branch+42)-.52,branch,rank,.794)
        continue
      }
      // The needle spray encloses the inner branch through to the
      // leader. Resolve its load-bearing wood only within the yard.
      if(level===2){
        const r=Math.max(.024,span*.027)
        limb(c,[[home,r],[knee,r*.668],[p,.013]],4,branch+13)
      }
      for(let j=0;j<3;j++){
        const twig=branch+j*119+41
        const hand=j===1?-1:1
        const start=level===2?mix(home,knee,.173):home
        const fall=tip?.267:-.116*span+.117*random(twig+41)
        const q=j===0?p:fork(mix(knee,p,.231+.166*random(twig+34)),
          phi+hand*1.194,size*(.748+.296*random(twig)),fall)
        fan(c,j?start:home,q,size*(j?.643:.938),twig+3,rank+(j===2?1:0))
      }
    }
  }
}

/**
 * One rooted group, dimensions in metres. A seed fixes the scaffold,
 * pruned clearances and sap colour at every distance. No alpha-tested
 * cards or independent seasonal meshes.
 */
export function coppice(w:Works,theme:PortTheme,level:Level,x:number,y:number,z:number,seed:number,
                         soil?:(x:number,z:number)=>number):void {
  const g=w.g,first=g.pos.length
  const key=Math.imul(seed^0x341f1783,0x69069)>>>0
  const needle=theme==='ice',thorn=theme==='badlands'
  const silver=!needle&&!thorn&&random(key)>.592
  const shade=random(key+46)
  const variant=needle?7+Number(shade>.524):thorn?4+Math.floor(shade*3):
    silver?(shade<.23?2:1):shade>.867?3:shade>.44?0:2
  const bark=needle?0x574839:thorn?0x694732:silver?0xb09f80:0x685846
  const c:Crown={g,beds:soil?[]:undefined,level,needle,thorn,silver,leaves:colours[variant],
    bark:stain(grain(bark),.849+.272*random(key+3))}
  const h=random(key+8)
  if(needle)windbreak(c,0,0,8.44+h*3.075,key)
  else hardwood(c,0,0,thorn?5.79+h*2.124:7.924+h*3.44,key)

  // Preserve the plant's grown outline at the nursery gauge. Compress
  // the entire crown if needed rather than shearing individual tips flat.
  const p=g.pos,n=g.norm
  let rx=5.595,rz=4.595,ry=11.987
  for(let j=first;j<p.length;j+=3){
    rx=Math.max(rx,Math.abs(p[j]))
    ry=Math.max(ry,p[j+1])
    rz=Math.max(rz,Math.abs(p[j+2]))
  }
  const a=5.595/rx,d=4.595/rz
  // The draped bed has a specific elevation for each displaced trunk.
  // Stand the tree upright there. Only the root buttresses follow the
  // grade, with a separate shear from collar to toe on each side.
  const stand=(start:number,end:number,bed:number,b:number) => {
    const scale=a*b*d!==1
    for(let j=start;j<end;j+=3){
      p[j]=x+p[j]*a
      p[j+1]=bed+p[j+1]*b
      p[j+2]=z+p[j+2]*d
      if(scale){
        const r=n[j]/a,s=n[j+1]/b,t=n[j+2]/d
        const q=1/Math.hypot(r,s,t)
        n[j]=r*q;n[j+1]=s*q;n[j+2]=t*q
      }
    }
  }
  if(!soil||!c.beds){
    stand(first,p.length,y,11.987/ry)
    return
  }
  const ground=(q:V)=>soil(x+a*q[0],z+d*q[2])
  for(let i=0;i<c.beds.length;i++){
    const {at,start,toes}=c.beds[i],bed=ground(at)
    stand(start,c.beds[i+1]?.start??p.length,bed,(11.987-Math.max(0,bed-y))/ry)
    for(const root of toes){
      const dx=a*(root.b[0]-root.a[0]),dz=d*(root.b[2]-root.a[2])
      const slope=(ground(root.b)-bed)/(dx*dx+dz*dz)
      const u=slope*dx,v=slope*dz,ax=x+a*root.a[0],az=z+d*root.a[2]
      for(let j=root.first;j<root.last;j+=3){
        p[j+1]+=u*(p[j]-ax)+v*(p[j+2]-az)
        const t=n[j+1],r=n[j]-u*t,s=n[j+2]-v*t
        const q=1/Math.hypot(r,t,s)
        n[j]=r*q;n[j+1]=t*q;n[j+2]=s*q
      }
    }
  }
}
