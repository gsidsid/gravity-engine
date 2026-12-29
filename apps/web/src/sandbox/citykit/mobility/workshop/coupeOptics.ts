import { type Car, alloy, steel, seal, iron } from '../../../urban/fleet/schedule'
import { type Coating, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { brake, diode } from '../../../motorpool/shop'
import { end } from '../heavy/form'
import { press } from '../motor/pressingDie'
import { flint, fog, orbit } from './marqueShell'
import { garnet, nickel } from './shop'
import { coupeLamps } from './coupePlan'

const red=metal.glass(0x451e1c),gold=metal.glass(0x845029)

// The tail moulding has one optical datum across the rear and around
// the corner. Each channel follows a common draw, including the emitter,
// its tinted conductor, its aluminium retainer and the closing seal.
function returnLight(b:Car,q:number){
  const {mid,fine,t}=b
  const turnX=.764, radius=.146, d=-coupeLamps[3]
  const section=(x:number,z:number,angle:number,lo:number,hi:number,h:number,k:number,w:number)=>{
    const r=Math.sin(angle),c=Math.cos(angle)
    const at=(y:number,inset:number):V=>[q*(x-r*inset),y,-z+c*inset]
    return {at,h,k,w,lo,hi,out:[q*r,0,-c] as V}
  }
  // The tail narrows between the boot recess and the side marker.
  // Keep the straight section on the measured brake and indicator plane.
  const cuts=[
    section(.194,d,0,.661,.739,.704,.689,.006),
    section(.252,d,0,.624,.742,.701,.674,.011),
    section(.403,d,0,.585,.747,.689,.632,.014),
    section(.676,d,0,.554,.748,.675,.611,.014),
    section(.704,d,0,.553,.747,.675,.611,.014),
    section(turnX,d,0,.556,.743,.675,.615,.014),
  ]
  const n=fine?18:mid?10:5
  for(let i=1;i<=n;i++){
    const u=i/n,a=u*Math.PI*.5,f=u*u
    cuts.push(section(turnX+radius*Math.sin(a),d-radius*(1-Math.cos(a)),a,
      .556+.052*f,.743-.006*f,.675+.015*f,.615+.028*f,.014-.003*f))
  }
  const z=d-radius
  cuts.push(section(turnX+radius,z-.041,Math.PI*.5,.628,.731,.693,.657,.009))
  cuts.push(section(turnX+radius,z-.101,Math.PI*.5,.649,.722,.695,.673,.004))
  cuts.push(section(turnX+radius,z-.111,Math.PI*.5,.652,.72,.693,.675,.003))
  const rows=cuts.map(({at,lo,hi})=>[
    at(lo+.004,.103),at(lo-.001,.031),at(lo+.005,.01),
    at(lo+.013,.007),at(lo+.019,.023),at(hi-.018,.023),
    at(hi-.011,.006),at(hi-.004,.007),at(hi,.015),at(hi-.002,.108),
  ])
  const panel=(m:Coating,a:number,c:number)=>press(b,m,rows,-q,a,c)
  if(mid){
    panel(b.ink,0,2)
    panel(seal,2,3)
    panel(iron,3,4)
    panel(red,4,5)
    panel(iron,5,6)
    panel(seal,6,7)
    panel(b.ink,7,9)
  }else{
    const stock=rows.map(a=>[a[0],a[2],a[4],a[5],a[7],a[9]])
    press(b,b.ink,stock,-q,0,1)
    press(b,red,stock,-q,1,4)
    press(b,b.ink,stock,-q,4,5)
  }
  for(const i of [0,rows.length-1]){
    const v=rows[i],out:V=i?[0,0,1]:[-q,0,0]
    // The lip folds back against the lens. Close the wings separately
    // so the back plate does not extend across either inset.
    for(const [a,r,c] of [[0,1,9],[1,4,9],[4,5,9],[5,8,9],[5,6,7],[5,7,8],[1,2,3],[1,3,4]])
      t.face([v[a],v[r],v[c]],seal,out)
  }
  const guide=(start:number,stop:number,lower:boolean,turn=false)=>{
    const m=turn?gold:garnet
    const track=cuts.slice(start,stop+1).map(({at,h,k,w})=>{
      const y=lower?k:h,r=lower?.71*w:w
      return [at(y-r*1.22,.029),at(y-r,.0028),at(y-r*.82,0),
        at(y+r*.82,0),at(y+r,.0028),at(y+r*1.22,.029)]
    })
    if(fine){
      press(b,m,track,-q,0,2)
      press(b,m,track,-q,3,5)
    }else{
      press(b,m,track.map(a=>[a[0],a[2]]),-q)
      press(b,m,track.map(a=>[a[3],a[5]]),-q)
    }
    // Register one optical chart per light pipe. Resetting U on each
    // bend facet would duplicate twelve diode sectors on every chord,
    // including the seal at the ends. The lens and its normal instead
    // follow the length of the real extrusion around the shoulder.
    const distance=[0],uv=t.content().uv
    for(let i=1;i<track.length;i++){
      const a=track[i-1][2],v=track[i][2]
      distance.push(distance[i-1]+Math.hypot(a[0]-v[0],a[1]-v[1],a[2]-v[2]))
    }
    const span=distance.at(-1)!
    for(let i=0;i<track.length-1;i++){
      const v=track[i],a=track[i+1],first=uv.length
      b.rig.skin(turn?0xffac29:0xff3121,[v[2],a[2],a[3],v[3]],
        cuts[start+i].out,turn?9:brake)
      for(let k=0;k<4;k++){
        const j=i+(k===1||k===2?1:0),u=first+2*k
        uv[u]=.018+.192*distance[j]/span
        const n=cuts[start+j].out
        for(let l=0;l<3;l++)t.norm[1.5*u+l]=n[l]
      }
    }
    for(const i of [0,track.length-1]){
      const v=track[i],out:V=i&&stop>5?[0,0,1]:[i?q:-q,0,0]
      t.face(v,m,out)
    }
  }
  guide(1,3,false)
  guide(4,cuts.length-2,false,true)
  guide(2,cuts.length-2,true)
  if(!mid)return
  // Polished upper rain edge and the heat sink behind the two guides.
  const clip=cuts.slice(1,-1).map(({at,hi})=>[at(hi-.015,.018),at(hi-.011,.009),at(hi-.009,.005)])
  press(b,nickel,clip,-q)
  for(let i=0;i<(fine?10:5);i++){
    const u=.435+i*(fine?.035:.071)
    t.beam(iron,[q*u,.648,-2.176],[q*(u+.014),.659,-2.193],.007,.008)
  }
}

// A deep projector well below a continuous daytime guide. The circuit
// breaks only at the boundary between the white light and the turn lens.
// In the corner the guide dives into the outer wing above the brake duct.
export function optics(b:Car,s:number,q:number){
  if(s<0)return returnLight(b,q)
  const {t,fine,mid}=b,d=coupeLamps[2]
  const cut=(x:number,z:number,a:number,lo:number,hi:number,h:number,w:number)=>{
    const l=Math.sin(a),k=Math.cos(a)
    return {lo,hi,h,w,out:[q*l,0,k] as V,at:(v:number,u:number):V=>[q*(x-l*u),v,z-k*u]}
  }
  const cuts=[
    cut(.153,d,0,.575,.617,.594,.002),
    cut(.241,d,0,.55,.622,.592,.006),
    cut(.363,d,0,.524,.631,.589,.01),
    cut(.47,d,0,.511,.639,.59,.012),
    cut(.552,d,0,.507,.645,.594,.012),
    cut(.656,d,0,.513,.654,.602,.012),
    cut(.679,d,0,.516,.656,.605,.0115),
    cut(.739,d,0,.534,.665,.614,.011),
  ]
  const sweep=fine?12:mid?6:4
  for(let i=1;i<=sweep;i++){
    const u=i/sweep,a=u*Math.PI*.5
    cuts.push(cut(.739+.129*Math.sin(a),d-.129*(1-Math.cos(a)),a,
      .534+.061*u,.665+.014*u,.614+.027*u,.011-.003*u))
  }
  cuts.push(cut(.868,2.028,Math.PI*.5,.617,.683,.65,.006),
    cut(.868,1.987,Math.PI*.5,.636,.684,.658,.004),
    cut(.867,1.963,Math.PI*.5,.638,.686,.665,.002))
  const profile=cuts.map(({at,lo,hi})=>[
    at(lo+.004,.13),at(lo-.003,.027),at(lo+.004,.009),
    at(lo+.012,.007),at(lo+.02,.037),at(hi-.016,.037),
    at(hi-.009,.006),at(hi-.004,.007),at(hi+.002,.025),at(hi-.009,.122),
  ])
  const band=(m:Coating,a:number,c:number)=>press(b,m,profile,q,a,c)
  if(mid){
    band(b.ink,0,2)
    band(seal,2,3)
    band(flint,3,4)
    band(orbit,4,5)
    band(iron,5,6)
    band(seal,6,7)
    band(b.ink,7,9)
  }else{
    const stock=profile.map(a=>[a[0],a[2],a[4],a[5],a[7],a[9]])
    press(b,b.ink,stock,q,0,1)
    press(b,orbit,stock,q,1,4)
    press(b,b.ink,stock,q,4,5)
  }
  for(const i of [0,profile.length-1]){
    const v=profile[i],out:V=i?[0,0,-1]:[-q,0,0]
    for(const [a,r,c] of [[0,1,9],[1,4,9],[4,5,9],[5,8,9],[5,6,7],[5,7,8],[1,2,3],[1,3,4]])
      t.face([v[a],v[r],v[c]],seal,out)
  }

  const guide=(start:number,stop:number,turn:boolean)=>{
    const rows=cuts.slice(start,stop+1).map(({at,h,w})=>[
      at(h-w*1.05,.041),at(h-w,.005),at(h-w*.81,0),
      at(h+w*.81,0),at(h+w,.005),at(h+w*1.05,.041),
    ])
    const m=turn?gold:fog,uv=t.content().uv
    if(fine){
      press(b,m,rows,q,0,2)
      press(b,m,rows,q,3,5)
    }else{
      press(b,m,rows.map(a=>[a[0],a[2]]),q)
      press(b,m,rows.map(a=>[a[3],a[5]]),q)
    }
    const dist=[0]
    for(let j=1;j<rows.length;j++){
      const v=rows[j-1][2],p=rows[j][2]
      dist.push(dist[j-1]+Math.hypot(v[0]-p[0],v[1]-p[1],v[2]-p[2]))
    }
    for(let j=1;j<rows.length;j++){
      const v=rows[j-1],p=rows[j],first=uv.length
      b.rig.skin(turn?0xffb041:0xe1f4ff,[v[2],p[2],p[3],v[3]],cuts[start+j-1].out,turn?9:diode)
      for(let k=0;k<4;k++){
        const u=first+2*k,i=j-(k===0||k===3?1:0)
        uv[u]=.018+.192*dist[i]/dist.at(-1)!
        const out=cuts[start+i].out
        for(let l=0;l<3;l++)t.norm[1.5*u+l]=out[l]
      }
    }
    t.face(rows[0],m,[-q,0,0])
    t.face(rows.at(-1)!,m,turn?[0,0,-1]:[q,0,0])
  }
  guide(1,5,false)
  guide(6,cuts.length-2,true)
  if(!mid)return
  const trim=cuts.slice(2,-2).map(({at,hi})=>[at(hi-.016,.02),at(hi-.009,.005),at(hi-.006,.007)])
  press(b,nickel,trim,q)
  const axis=end(1)
  for(const x of [.48,.552,.624]){
    const y=.548+(x-.552)*.035,v:V=[q*x,y,2.167],n=fine?14:8
    t.turn(iron,v,[[-.014,0],[-.014,.027],[.018,.027],[.02,.021],[.02,0]],n,axis)
    t.turn(alloy,v,[[.016,.026],[.022,.026],[.024,.022],[.018,.019]],n,axis)
    t.turn(fog,v,[[.017,.021],[.023,.019],[.03,.012],[.032,0]],n,axis)
    if(fine)t.pipe(orbit,[q*x,y,2.196],[q*x,y,2.201],.0084,9,.0048)
  }
  if(fine)for(let i=0;i<8;i++){
    const x=.433+.033*i
    t.beam(steel,[q*x,.61,2.166],[q*(x+.014),.62,2.176],.0028,.0047)
  }
}
