import { add, cross, mul, sub, unit, type Coating, type V } from '../../vessel/geometry'
import { mix, offset, random, stain, type Plant } from './wood.ts'

// Nutrient and light gradients run up each shoot. A waxy exposed blade
// has a warmer, paler tip than one growing against the trunk. The cold
// stock retains grey-blue old needles under its paler current-year tips.
const leaves=[
  [0x273d2c,0x395130,0x4f693a,0x738449,0x99a760,0x9e7641],
  [0x152f30,0x284039,0x3b574e,0x577367,0x83947a,0xa7b3a6],
  [0x3b4031,0x535837,0x717142,0x818558,0xaa9d6b,0xa2693f],
].map(row=>row.map((c,i):Coating=>[c,i<2?.784:.635,74]))
const twigs:Coating[]=[[0x635635,.89,74],[0x514737,.918,74],[0x85623c,.91,74]]

// A crease and a separate dark, folded return. A hornbeam has a broad
// curved shoulder, an acacia a narrow leathery taper, and a fir spray
// resolves into opposed needle pads with a slit almost to the rachis.
type Sample=[point:V,normal:V,transverse:number,axial:number]
function blade(p:Plant,start:V,end:V,span:number,seed:number,tone:number,crease:boolean,split=0){
  const {bed:{g,ice,dust}}=p
  const palette=leaves[ice?1:dust?2:0]
  const d=unit(sub(end,start))
  const left=unit(cross(d,Math.abs(d[1])>.985?[0,0,-1]:[0,1,0]))
  const top=cross(left,d)
  const roll=(random(seed)-.5)*(ice?1.27:dust?2.041:1.9)
  const side=add(mul(left,Math.cos(roll)),mul(top,Math.sin(roll)))
  const n=unit(cross(side,d))
  const t=.414+random(seed+2)*.195
  const centre=mix(start,end,t)
  const w=span*(.862+.185*random(seed+7))
  const ridge:Sample=[add(centre,mul(n,(ice?.384:.305)*w)),n,0,t]
  const fold:Sample=[add(centre,mul(n,-.225*w)),mul(n,-1),0,t]
  const f=.893+.186*random(seed+1)
  const body=palette[Math.min(4,Math.max(1,tone))]
  const exposed=stain(random(seed+4)<.053?palette[5]:body,f*1.138)
  const lower=stain(palette[Math.max(tone-1,0)],f*.937)
  const join=stain(body,f*.845)
  // The face writer leaves its vertices in order after resolving winding.
  // A measured chart follows the fold even where an end tapers to a point.
  const chart=g.content().uv,row=61.02+.306*(ice?1:dust?2:0)
  function face(a:Sample,b:Sample,c:Sample,m:Coating,hint:V,back:boolean){
    const at=chart.length,v=-row-(back?.151:0)
    g.face([a[0],b[0],c[0]],m,hint,back?undefined:[a[1],b[1],c[1]])
    chart[at]=.5+.395*a[2];chart[at+1]=v-.14*a[3]
    chart[at+2]=.5+.395*b[2];chart[at+3]=v-.14*b[3]
    chart[at+4]=.5+.395*c[2];chart[at+5]=v-.14*c[3]
  }
  for(const s of [-1,1]){
    const upper=unit(add(n,mul(side,s*.331)))
    const under=unit(add(mul(n,-1),mul(side,s*.216)))
    const root:Sample=[start,unit(add(upper,mul(d,-.127))),0,0]
    const high:Sample=[end,unit(add(upper,mul(d,.154))),0,1]
    const width=s*w*(s<0?1:.824+.304*random(seed+3))
    const curve=(u:number,r:number,height:number):Sample=>[
      add(mix(start,end,u),add(mul(n,height*w),mul(side,r*width))),
      unit(add(add(n,mul(side,s*.431*r)),mul(d,.217*(u-.5)))),s*r,u,
    ]
    const skew=s*(.026+.058*random(seed+9))
    const chain:Sample[]=[root]
    if(split===2){
      if(ice)chain.push(curve(t*.568+skew*.38,.918,-.117),curve(t,.239,.014),curve(t+(1-t)*.543+skew,.763,-.098))
      else if(dust)chain.push(curve(t*.48,.591,.048),curve(t+skew,.934,-.076),curve(t+(1-t)*.663,.409,.041))
      else chain.push(curve(t*.556+skew,.752,-.101),curve(t+skew*.33,1,.018),curve(t+(1-t)*.557,.651,-.134))
    }else if(split===1){
      chain.push(curve(t*.669+skew*.5,.872,-.064),curve(t+(1-t)*.358+skew*.5,dust?.657:.921,-.092))
    }else chain.push(curve(t+skew*.5,1,-.062))
    chain.push(high)
    for(let i=1;i<chain.length;i++){
      const a=chain[i-1],b=chain[i]
      face(ridge,a,b,i===1?join:i===chain.length-1?exposed:body,upper,false)
      if(crease)face(fold,b,a,lower,under,true)
      else if(i>1)face(root,b,a,lower,under,true)
    }
  }
}

// The clipping envelope belongs to the crew who prune the trees. Roll
// long growth back into the canopy near the kerb. The first derivative
// stays continuous, avoiding visibly flattened crowns at the survey edge.
export function shelter([x,y,z]:V):V{
  const rim=(v:number,b:number,r:number)=>v<=b?v:b+r*Math.tanh((v-b)/r)
  return [-rim(-x,1.927,.296),rim(y,4.22,.336),Math.sign(z)*rim(Math.abs(z),.671,.191)]
}

// One burst of shoots at an actual limb endpoint. All levels share the
// same axes. From a distance a folded spray represents a group of blades.
// At the kerb it separates into a rachis with alternating lateral leaves.
export function flush(p:Plant,tip:V,axis:number,reach:number,key:number,leader=false,knee?:V){
  const {level,bed:{ice,dust,g}}=p
  const species=ice?1:dust?2:0
  // Needles arise along a full branch. Deciduous side shoots start at
  // alternate axils along the outer half. Pin all of them to the real
  // segmented centreline, including the droop behind a snow-laden tip.
  const fan=ice&&knee&&!leader
  const count=fan?(level?7:5):dust?6:7
  for(let i=0;i<count;i++){
    const seed=key*353+31*i
    const step=i/(count-1), hand=i%2?-1:1
    const t=fan?.056+.892*step:knee?(i%3===0?1:.203+.725*random(seed+16)):1
    const b=knee??tip
    const joint=level?offset(mix(b,tip,.573),0,.035,.017):mix(b,tip,.573)
    const c=t<.573?mix(b,joint,t/.573):mix(joint,tip,(t-.573)/.427)
    const q=fan?hand*(1.54-1.177*step)+.35*(random(seed)-.5):i*2.3999632+.459*random(seed)
    const a=axis+q
    const angle=fan?-.103-.921*random(seed+2)
      :leader?.205+random(seed+2)*.972:dust?-.18+.84*random(seed+2):-.79+1.716*random(seed+2)
    const k=reach*(.969+.359*random(seed+3))*(fan?1.356-.401*step:dust?1.091:1.086)
    const long=k*Math.cos(angle)
    const end=shelter(offset(c,long*Math.cos(a),k*Math.sin(angle),long*Math.sin(a)*.709))
    const d=unit(sub(end,c)),across=unit(cross(d,[0,1,0]))
    const rank=Math.max(1,Math.min(4,Math.floor(1.441+1.717*random(seed+16)+
      (c[1]-1.8)*.404+angle*.37+(ice?.3:0))))
    if(!level) {
      blade(p,c,end,k*(ice?.314:dust?.283:.303),seed+12,rank,false,i===0&&(!ice||key%2===0)?1:0)
      continue
    }
    const bark=twigs[species]
    const pivot=offset(mix(c,end,.617),0,(ice?.014:.038)*k,0)
    if(level===2)g.pipe(bark,c,pivot,.007,4,.003)
    const sideCount=level===2?(ice?4:5):2
    blade(p,level===2?mix(c,pivot,.884):c,end,k*(level===2?(ice?.139:.129):.177),seed+27,rank,level===2,
      level===2?2:!ice||i===0?1:0)
    for(let j=0;j<sideCount;j++){
      const hand=j%2?-1:1
      const step=j/(sideCount-1)
      const width=k*(ice?.336:dust?.266:.315)*(1-.215*step)
      const begin=level===2?mix(c,pivot,.069+.828*step):c
      const take=level===2?.349+.509*step:.591+.127*step
      const branch=add(mix(c,end,take+.112*random(seed+j+38)),mul(across,hand*width))
      const fall=ice?.121+.353*random(seed+j+41):dust?-.37+.646*random(seed+j+41):random(seed+j+41)-.54
      const terminal=shelter(offset(branch,0,-k*fall*(.8-.284*step),0))
      const w=k*(level===2?(ice?.11:dust?.099:.116):ice?.153:.172)
      blade(p,begin,terminal,w,seed+61+j*11,Math.max(1,rank-((j+1)%3===0?1:0)),level===2,
        level===2&&j<2?1:0)
    }
  }
}

// Narrow foliage used on the remaining compact-outline planters. Keep the
// same signed footprint on seed carts and rails without scaled tree blobs.
export function tuft(p:Plant,c:V,w:number,h:number,d:number,key:number){
  const {ice,dust}=p.bed
  const n=ice?9:11
  for(let i=0;i<n;i++){
    const seed=41*i+177*key
    const q=i*2.399963+key, rise=.52+.457*random(seed)
    const r=.948-.54*(i/n)+.108*random(seed+4)
    const end=offset(c,w*Math.cos(q)*r,h*rise,d*Math.sin(q)*r)
    blade(p,c,end,Math.min(w,d,h)*(ice?.171:dust?.176:.232),seed+17,1+i%4,false)
  }
}
