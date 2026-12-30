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
  exposure?: number
  bark: Coating
}
const turn = 2.39996323
const fork = (p:V, bearing:number, reach:number, rise:number):V =>
  [p[0]+Math.cos(bearing)*reach,p[1]+rise,p[2]+Math.sin(bearing)*reach]
const grain = (c:number):Coating => [c,.91,74]
const colours = [
  // Cool ground foliage, new leaves, weather-facing outer sprays.
  // The bronze-leaved trees are rarer than the olive and ash forms.
  [0x253224,0x354831,0x49633f,0x687b4b,0x8e995c],
  [0x333623,0x424d31,0x586b42,0x768451,0x999c63],
  [0x223328,0x304634,0x405b42,0x5e7652,0x89945e],
  [0x372e23,0x523c29,0x755137,0x98683d,0xb68b58],
  // Copper acacias. Dusty grey olive, darker irrigated wood, dry
  // rust-tipped crowns. Keep their sunward sprays below pale plaster.
  [0x302e24,0x3a3c2e,0x4e543e,0x656b4a,0x817f53],
  [0x272b24,0x333b2d,0x3f4c37,0x506143,0x707e52],
  [0x342f22,0x433d2b,0x584e37,0x716546,0x8e7952],
  [0x1e2b26,0x293e34,0x354f40,0x536953,0x798a70],
  [0x1a2927,0x243932,0x30483f,0x49635b,0x73887c],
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

// A spray has two dissimilar, closed caps with a common ragged
// outline. Each end has a different normal and dye on the upper and
// underside. Smooth over adjacent leaves without smoothing round the
// rim. The first vertex of the underside on broadleaf stock and the
// first rim point on conifers are the actual join onto the parent.
type Tissue = {base:V;top:V;edge:V[]}
const tau=2*Math.PI
function spray(c:Crown,a:V,d:V,side:V,up:V,reach:number,w:number,rise:number,
               n:number,key:number,rank:number):Tissue {
  const {needle,thorn,leaves,g}=c
  const ring:V[]=[],uv:number[]=[],light:number[]=[]
  const lower=needle?-.57:0
  const centre=needle?add(a,mul(d,reach)):a
  const base=needle?add(centre,mul(up,lower*rise)):a
  const top=add(centre,mul(up,(needle?.43:1)*rise))
  // Terminal sprays are pinched where they emerge from the branch
  // and open towards the light. Keep one leading point along the midrib.
  const close=c.level===2
  const middle=c.level===1
  const tip=(close||middle)&&!needle&&n<=6
  const phase=needle?0:tip?(n===5?.628:0)+(random(key+111)-.5)*.387:random(key+111)*tau
  const yaw=random(key+59)*tau,cut=needle?.37:thorn?.27:.229
  const band=-61.02-.306*(needle?1:thorn?2:0)
  // U is a free interior strip on the leaf chart (street trees start at
  // .105). Preserve the original species and return-face values in V.
  const scale=Math.min(1,2.24/Math.max(reach,w))
  const u=.075+(random(key+38)-.5)*.004
  const v=band-.07+(random(key+31)-.5)*.008
  const rough=(.901+.207*random(key+61))*(c.exposure??1)
  const narrow=needle&&n%2!==0
  const half=Math.floor(n*.5)+(narrow&&random(key+113)<.5?1:0)
  for(let i=0;i<n;i++){
    const k=key+i*85
    const anchor=needle&&i===0
    const end=needle&&i===half
    const t=i+(anchor||end?0:(random(k+8)-.5)*.473)
    const sweep=narrow?(i<=half?t/half:1+(t-half)/(n-half))*.5:t/n
    const theta=Math.PI+phase+tau*sweep
    const nick=(i%3===1?1:.42)*cut*random(k+51)
    const lobe=Math.cos(theta),across=Math.sin(theta)
    const shape=tip?.906+.317*lobe:(close||middle)&&needle&&n>=7&&i%2===0?.673:1
    const f=(1.081-nick+.098*Math.cos(yaw+3*theta))*(.938+.128*random(k+37))*shape
    const x=anchor?-reach:end?reach:f*lobe*reach
    const z=anchor||end?0:f*across*w
    // A ledge just below the growing tip breaks up the silhouette at
    // each fork. The torn edge has alternating high and drooping lobes.
    const roughness=(random(k+6)-.5)*(needle?.738:.711)
      +.234*Math.cos(theta*2+yaw)-.143*Math.sin(theta*3-.61*yaw)
    const h=tip?.371+.263*lobe+.553*roughness:
      (close||middle)&&needle?-.389+.513*roughness+.301*lobe:(needle?-.243:thorn?.484:.449)+roughness
    const q=add(centre,add(mul(d,x),mul(side,z)))
    ring.push(anchor?a:end?q:add(q,mul(up,h*rise)))
    uv.push(x*scale,z*scale)
    light.push(rough*(.856+.24*random(k+47)+.088*h))
  }
  const front:V[]=[],rear:V[]=[]
  for(let i=0;i<n;i++){
    const p=ring[i],q=ring[(i+1)%n]
    front.push(unit(cross(sub(p,top),sub(q,top))))
    rear.push(unit(cross(sub(q,base),sub(p,base))))
  }
  const leaf=Math.min(3,Math.max(rank,1))
  const core=middle?mix(base,top,.492):base
  const index=g.vertex(top,up,stain(leaves[leaf+1],rough*((close||middle)?.868:.91)),u,v)
  g.vertex(base,mul(up,-1),stain(leaves[Math.max(0,leaf-(tip?1:2))],rough*((close||middle)?.949:.878)),u,v-.151)
  for(let i=0;i<n;i++){
    const prev=(i+n-1)%n,j=(i+1)%n
    // Split the crown's broad light into little shoulders. Avoid
    // normals folded across a deep notch between adjacent shoots.
    // A segment from the axis of a packet to a rim vertex points
    // out of all four adjacent triangles, even at a deep V-shaped
    // notch. Share this lighting direction across the closing edge.
    const radial=middle?unit(sub(ring[i],core)):unit(add(mul(d,uv[2*i]/reach),mul(side,uv[2*i+1]/w)))
    function normal(s:V[],face:number){
      if(middle&&Math.min(dot(s[i],radial),dot(s[prev],radial))>.019)return radial
      const m=unit(add(s[i],s[prev]))
      const sky=close?(tip?.681:needle?1.253:.922):(needle?.844:.441)
      const target=unit(add(mul(up,face*sky),mul(radial,.941)))
      const q=unit(mix(m,target,.834))
      return Math.min(dot(s[i],q),dot(s[prev],q))>.05?q:m
    }
    const l=u+.0064*uv[2*i+1],t=v-.022*uv[2*i]
    const pale=needle&&i===half?1:0
    g.vertex(ring[i],normal(front,1),stain(leaves[leaf+pale],light[i]),l,t)
    g.vertex(ring[i],normal(rear,-1),stain(leaves[leaf+pale],light[i]*(middle?.926:needle?.764:.853)),l,t-.151)
    const p=index+2*i+2,q=index+2*j+2
    g.idx.push(index,q,p,index+1,p+1,q+1)
  }
  return {base,top,edge:ring}
}
function junction(q:Tissue,i:number,t:number,top=.34) {
  return mix(mix(q.base,q.top,top),q.edge[i%q.edge.length],t)
}

// The outline retains the real bough spacing when a stand streams in.
// Newer growth is a group of short, differently lit lobes at a fork.
// Fractions along the crown axis and then out to a station on its rim
// lie inside the parent's two caps, including beside deep notches.
function flush(c:Crown,p:V,dir:number,r:number,key:number,rank:number,total:number) {
  const {thorn,silver,level}=c
  const h=r*(thorn?.614:silver?1.192:1.163)
  const pad=(at:V,phi:number,len:number,width:number,rise:number,tilt:number,
    points:number,seed:number,light:number) => {
    const x=Math.cos(phi),z=Math.sin(phi),co=Math.cos(tilt),si=Math.sin(tilt)
    return spray(c,at,[x*co,-si,z*co],[z,0,-x],[x*si,co,z*si],
      len,width,rise,points,seed,light)
  }
  const tilt=(.42+.56*random(key+621))*(thorn?.233:silver?.543:.373)
  const reach=level===0?(thorn?1.367:1.414):level===1?1.004:.988
  const count=level===0?(total===1?12:total===2?11:8):level===1?(total===3?11:12):17
  const main=pad(p,dir,reach*r,r*(thorn?1.078:.931)*reach,h*(level?.861:1.001),tilt,
    count,key,rank)
  if(!level)return
  for(let i=0;i<6;i++){
    const k=key+485*i+101
    const index=Math.floor((i+random(k)*.637)*count/6)
    const bough=sub(main.edge[index],p)
    const phi=Math.atan2(bough[2],bough[0])
    const old=i===2||i===4
    const axis=old?.08:i===1?.646:.209
    const amount=old?.793:i===1?.493:.733+.15*random(k+3)
    let base=junction(main,index,amount,axis)
    const size=(level===2?.596:.615)*(.869+.249*random(k+7))
    const slope=tilt*(1.85*random(k+1)-.793)+(silver&&old?.559:old?.307:.087)
    const tone=old?rank-1:rank
    if(level===2&&old){
      // Older shoots emerge from below the crown on short, kinked
      // branchlets. Their tips sag further under the birch foliage.
      const foot=mix(p,main.top,.052)
      base=fork(base,phi,.107*r,h*(silver?-.354:thorn?-.179:-.253))
      const elbow=fork(mix(foot,base,.526),phi+1.517,.062*r,-.087*h)
      limb(c,[[foot,.037*r],[elbow,.022*r],[base,.011*r]],3,k+2)
    }
    if(level===1){
      // Keep open slots between forks. On every second lateral the
      // outer shoot hangs from underneath, catching sky between tips.
      const hand=i%2===0?1:-1
      const ear=phi+(random(k+12)-.5)*.477
      const branch=pad(base,ear,r*size,r*size*(thorn?.871:.798),
        h*size*(thorn?.876:.961),slope+.054*hand,5,k+24,tone)
      if(total===3&&i===1)continue
      const pt=old?2:i%2===0?1:3
      const root=junction(branch,pt,.724+.141*random(k+5),old?.083:.534)
      const outward=sub(root,base),aim=Math.atan2(outward[2],outward[0])
      const young=r*size*(.383+.267*random(k+9))
      const drop=old?.686+.44*random(k+21):slope*.676+(random(k+9)-.55)*1.42
      pad(root,aim+hand*.272,young,young*(thorn?.52:.724),
        young*(thorn?.574:.937),drop,5,k+451,tone+(i===3?1:0))
      continue
    }
    const branch=pad(base,phi,r*size,r*size*(thorn?.927:.796),
      h*size*(thorn?.819:.957),slope,11,k+24,tone)
    const number=old?5:6
    for(let j=0;j<number;j++){
      const leaf=k+j*693+7,pt=(2*j+1)%11
      const root=junction(branch,pt,.832+.144*random(leaf),.173+.278*random(leaf+3))
      const growth=sub(root,base),yaw=Math.atan2(growth[2],growth[0])
      const r1=r*size*(.313+.273*random(leaf+5)),soar=(.649+random(leaf+2)*.422)
      const drop=slope+(random(leaf+9)-.28)*(thorn?.816:1.173)
      const height=r1*soar*(thorn?.527:1.014)
      if(j===0||j===3){
        // Split the outer edge into paired shoots. Younger growth runs
        // up into the light while the older tips curl under the branch.
        const sign=j?1:-1
        const joint=junction(branch,pt,.934,.716)
        pad(root,yaw+sign*.392,r1*.947,r1*(thorn?.301:.418),height*.549,
          drop+.275,5,leaf,tone)
        pad(joint,yaw-sign*(.531+.257*random(leaf+4)),r1*.808,r1*(thorn?.237:.341),
          height*.514,drop-.592,5,leaf+17,tone+1)
      }else {
        pad(root,yaw,r1*.949,r1*(thorn?.539:.714),height*.917,drop,6,leaf,tone)
      }
    }
  }
}

// A whorl is a bent branch with short downward-facing side sprays.
// Keep the broad bottom branches longer, but let light through between
// individual fingers of the branch. Only the leader rises vertically.
function bough(c:Crown,a:V,b:V,phi:number,w:number,salt:number,rank:number,tip:boolean) {
  const {level}=c
  const needles=(v:V,q:V,r:number,k:number,grade:number,count:number)=>{
    const run=sub(q,v),length=Math.hypot(...run),d=mul(run,1/length)
    const flat=unit(cross(Math.abs(d[1])>.965?Z:Y,d)),high=cross(d,flat)
    const roll=(random(k+77)-.5)*.943
    const side=add(mul(flat,Math.cos(roll)),mul(high,Math.sin(roll)))
    const span=Math.min(r,length*(level?.517:.614))
    return spray(c,v,d,side,cross(d,side),length*.5,span,
      span*(.647+.339*random(k+6)),count,k,grade)
  }
  const f=level===0?1.147:level===1?.699:.653
  const crown=needles(a,b,w*f,salt,rank,level===2?10:level===1?7:salt%3?5:6)
  if(!level)return
  const groups=level===1?3:5
  for(let i=0;i<groups;i++){
    const hand=i%2?1:-1,k=salt+341*i+61
    const n=crown.edge.length
    const row=level===1?(i===0?.31:i===1?.538:.79):i<2?.509:i===4?.267:.727
    const ix=Math.floor(n*row*.5+.5),index=hand<0?ix:n-ix
    const root=junction(crown,index,.32+.234*random(k+29))
    const sweep=level===1?.963:.844
    const reach=w*sweep*(.757+.42*random(k+3))*(i===4?.843:1)
    const lift=tip?.452:-.213-.33*random(k+27)
    const dir=phi+hand*(.683+.427*random(k+4))
    const point=fork(root,dir,reach,reach*lift)
    const key=k+271
    const spray=needles(root,point,w*(level===1?.48:.354),key,rank+(i===4?-1:0),
      level===1?5:8)
    if(level===1)continue
    for(const p of [3,6]){
      const leg=junction(spray,p,.692)
      const d=dir+(p===3?1:-1)*(.736+random(key+p+61)*.387)
      const t=reach*(.307+.307*random(key+p+3))
      const end=fork(leg,d,t,t*(.158-.613*random(key+p+35)))
      needles(leg,end,t*.46,key+p,rank+(p===3?0:-1),5)
    }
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
    const start=mix(base,stations[1][0],level===1?.646:.789)
    const toe=fork(start,level===1?angle+.33*(random(key+51+j)-.5):angle,.866*radius,-.176)
    const first=c.g.pos.length
    if(level===1)limb(c,[[start,.372*radius],[toe,.301*radius],[p,.114*radius]],3,key+21*j)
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
    const leader=!i,tilt=total===1?angle:angle+i*6.283/total
    const height=h*(leader?1:.687+.224*random(id+3))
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
    const leggy=thorn&&c.level>0
    if(leggy){
      // Growth on an old, wind-set acacia turns away above the heel
      // then stands up again before the head divides.
      const hip=fork(mix(heel,root,.383),tilt+1.711,.307*radius,.017)
      trunk(c,[path[0],path[1],[hip,.674*radius],...path.slice(2)],id+65)
    }else trunk(c,path,id+65)
    const number=silver?(total===3?5:7):14
    const scaffold:{dir:number; root:V; elbow:V; reach:V}[]=[]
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
      let home=mix(path[topId-1][0],path[topId][0],frac)
      const base=mix(root,pivot,layer*.871)
      const end=fork(base,dir,span,Math.max(home[1]+.351,seat)-base[1])
      // Gather secondary laterals on real wood, well out from the
      // main stem. The four large limbs are harvested in the same
      // order at every distance, retaining their weight and bend.
      const heavy=b<(silver?2:4)
      if(!heavy&&!spot){
        let closest=scaffold[0],score=-2
        for(const rail of scaffold){
          const d=Math.cos(dir-rail.dir)
          if(d>score){closest=rail;score=d}
        }
        const limbFrom=closest.root
        home=mix(limbFrom,closest.elbow,.463+.449*random(stamp+71))
        if(score>.57&&random(stamp+53)<.59)home=mix(closest.elbow,closest.reach,.161+.45*random(stamp+41))
      }
      const delta=sub(end,home),len=Math.hypot(...delta)
      const axis=Math.atan2(delta[2],delta[0])
      const curl=(random(stamp+43)-.5)*(heavy?.324:.289)
      let bend=fork(mix(home,end,.464),axis+Math.PI*.5,len*curl,
        len*(thorn?.042:-.011)+.142*len*(random(stamp+41)-.5))
      const size=radius*(heavy?.475-.212*layer:spot?.261:.283-.094*layer)
      let collar:V|undefined
      let knuckle=fork(mix(bend,end,.617),axis-Math.PI*.5,len*(.039+.61*curl),.026*len)
      if(leggy){
        // Turn from steep rising wood to the low frame of the outer
        // umbrella. Arc in the vertical plane perpendicular to the run.
        // Stations always progress along the limb, even on short forks.
        const u=Math.cos(axis),v=Math.sin(axis)
        const high:V=[-delta[1]*u,Math.hypot(delta[0],delta[2]),-delta[1]*v]
        const point=(t:number,rise:number,lateral:number)=>
          add(fork(mix(home,end,t),axis+Math.PI*.5,len*lateral,0),mul(high,rise))
        const lift=heavy?.103+.135*random(stamp+42):(random(stamp+44)-.357)*.308
        if(heavy)collar=point(.193,lift*.417,curl*.317-.027)
        bend=point(.454,lift,1.127*curl)
        knuckle=point(.763,lift*.442-.047,curl*.751+.123*(random(stamp+39)-.511))
      }
      if(heavy)scaffold.push({dir,root:collar??home,elbow:bend,reach:c.level===2||leggy?knuckle:end})
      if(c.level===0&&!heavy)limb(c,[[home,size],[end,.029]],3,stamp)
      else {
        const fall:Section[]=[[home,size],[bend,size*.642],[end,.018]]
        if(c.level===2||leggy)fall.splice(2,0,[knuckle,size*.362])
        if(collar)fall.splice(1,0,[collar,size*.882])
        limb(c,fall,3+c.level,stamp)
      }
      const shade=layer>.62?3:random(stamp+9)<.151?1:2
      if(thorn){
        // Keep an opening in the light on the long side of the
        // umbrella. Short, crowded interior boughs sit back in shade.
        // The scaffold is the same at every distance.
        const rim=Math.min(1,span/spread)
        c.exposure=.774+.183*rim+.076*random(stamp+19)
                    +.047*Math.cos(dir-tilt)+.034*layer
      }
      flush(c,end,dir,width,stamp+93,shade,total)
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
    const count=level?(double?(i?18:32):49):(double?(i?14:25):40)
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
      const p=fork(home,phi,level||tip?span:1.056*span,rise)
      const knee=fork(home,phi+.039,span*.551,rise*.438-.097*span)
      const size=tip?.373:span*(.469+random(branch+9)*.2)
      const rank=whorl<.377?1:whorl<.732?2:3
      if(level===2){
        const r=Math.max(.024,span*.027)
        limb(c,[[home,r],[knee,r*.668],[p,.013]],4,branch+13)
      }
      bough(c,home,p,phi,size,branch+77,rank,tip)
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
    silver?(shade<.23?2:1):shade>.935?3:shade>.44?0:2
  const bark=needle?0x574839:thorn?0x5e4939:silver?0x998e79:0x625447
  const c:Crown={g,beds:soil?[]:undefined,level,needle,thorn,silver,leaves:colours[variant],
    bark:stain(grain(bark),.849+.272*random(key+3))}
  const h=random(key+8)
  if(needle)windbreak(c,0,0,8.44+h*3.075,key)
  else hardwood(c,0,0,thorn?5.79+h*2.124:7.924+h*3.44,key)

  // Preserve the plant's grown outline at the nursery gauge. Compress
  // the entire crown if needed rather than shearing individual tips flat.
  const p=g.pos,n=g.norm,uv=g.content().uv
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
        // The wood is a tapered section with geometric face normals.
        // Foliage is shaded by radial vectors through the volume.
        // Carry those as rays with the crown. For any positive gauge M,
        // (M*r)·(Mu × Mv) = det(M) r·(u × v), so a tightly folded rim
        // cannot invert against either shoulder on a narrow planting.
        const line=uv[2*(j/3)+1],leaf=line< -61&&line> -62
        const r=leaf?n[j]*a:n[j]/a,s=leaf?n[j+1]*b:n[j+1]/b,t=leaf?n[j+2]*d:n[j+2]/d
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
