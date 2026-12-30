import { type Yard, sides, rib, zinc, front } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { tile } from '../../port/kit'
import { slab, pad, jamb, recess, weld, cast, identity, intake } from './armour'

const basalt=metal.grit(0x3c4042)
const copper=metal.satin(0x95664d)
const enamel=metal.enamel(0x995131)

// The public walks are outside the hoist travel. Step them into the
// curtain wall, with a full boarding door at the opposite end from
// the well. The gallery returns stop short of the neighbouring lobby.
export function balconies(d:Yard,x:number,levels:readonly number[]) {
  const {box,mid,fine,ice,dry,feature,light,lip,hull,service,spine} = d
  const sign=Math.sign(x)
  const lengths=x<0 ? (ice?[30,17,25]:dry?[49,24,13]:[27,35,17])
    : (ice?[26,49,27]:dry?[21,33,42]:[52,28,19])
  for (let j=0;j<levels.length;j++) {
    const y=levels[j], L=lengths[j], q=8.535
    const at=(u:number)=>x+sign*(q+u)
    const centre=at(L*.5), door=at(L-4.271)
    const eave=ice?150.834:dry?148.674:151.39
    const z=eave-1.048
    pad(d,centre,(139.984+eave)*.5,L,eave-139.984,y-.963,y,1.055,spine,.173)
    box(cast,centre,y-.575,eave-.077,L-1.675,.497,.358)
    box(feature,at(L-4.527),y-.494,eave+.089,5.937,.158,.106)
    slab(d,[door,y+1.957,6.427,4.526,.627],139.914,143.049,service,.122,lip)
    slab(d,[door,y+1.748,5.074,3.586,.252],142.861,143.215,recess,.056)
    for(const s of sides) {
      const p=door+1.14*s
      box(d.sheen,p,y+1.63,143.218,2.236,3.323,.183)
      if(mid) box(lip,p,y+.477,143.306,2.185,.427,.113)
    }
    box(light,door,y+3.824,143.053,4.677,.153,.175)
    const sealed=ice||(!dry&&j===2)||(dry&&j===0&&x<0)
    // Sheltered galleries use single-storey room sheets recessed behind
    // a pressure gasket. The blind expansion bays hold the duct returns.
    if (sealed) {
      pad(d,centre,(141.12+eave)*.5,L-.325,eave-141.12,y+4.685,y+5.507,1.328,hull,.149)
      const n=Math.ceil(L/5.7)
      for(let i=0;i<n;i++){
        const a=at((i+.5)*(L-1.994)/n+.936)
        const w=(L-1.994)/n
        const window=(i+j)%4!==0
        slab(d,[a,y+2.416,w-.073,4.839,.338],z-.463,z+.041,window?service:d.glass,.067)
        if(window){
          jamb(d,[a,y+2.773,w-.538,2.889,.231],z+.023,.197,.236,spine)
          const l=a-(w-.781)*.5,r=a+(w-.781)*.5,face=z+.082
          d.g.sheet(tile.ribbon,ice?0x6b7882:dry?0x6c5f54:0x49636b,[
            [l,y+4.076,face],[r,y+4.076,face],[r,y+1.435,face],[l,y+1.435,face],
          ],front)
        }
        if(mid) {
          box(i===n-1?feature:lip,a-sign*w*.5,y+2.4,z-.158,.211,5.097,.597)
          box(i%4?d.dim:identity,a,y+4.421,z+.039,w-.374,.108,.121)
        }
      }
      for(const u of [1.02,L-1.117])
        box(service,at(u),y+2.39,(z+142.46)*.5,.261,4.927,z-141.99)
      box(lip,centre,y+1.239,z+.037,L-1.427,.259,.297)
    } else {
      // Open balustrade including its return down the free end.
      const n=Math.ceil((L-2)/2.774)
      box(lip,centre,y+1.193,z,L-1.506,.162,.181)
      box(rib,centre,y+.187,z,L-1.657,.562,.226)
      for(let i=0;i<=n;i++){
        const a=at(1+i*(L-2)/n)
        box(weld,a,y+.543,z,i===0||i===n?.194:.129,1.324,.147)
        if(fine&&i<n){
          for(let k=1;k<6;k++)
            box(zinc,a+sign*k*(L-2)/(6*n),y+.857,z,.043,.91,.059)
        }
      }
      const end=at(L-1)
      const back=(z+141)*.5
      for(const a of [1,L-1]){
        box(weld,at(a),y+1.193,back,.139,.13,z-140.962)
        // The free return stops inside the end post, behind its face.
        box(rib,at(a),y+.24,back,.179,.49,z-140.97)
        if(mid) box(zinc,at(a),y+.613,back,.108,1.256,.134)
      }
      if (mid) {
        box(lip,centre,y+.768,z,L-1.816,.089,.101)
        box(feature,end,y+1.348,z,.305,.254,.294)
      }
    }
    if(!mid)continue
    // Gussets return to the room sill. The long eaves carry their own
    // linear service bar above the pedestrian eye line.
    const count=Math.ceil(L/7)
    for(let k=0;k<count;k++){
      const p=at((k+.5)*L/count)
      box(cast,p,y-1.175,(eave+141)*.5,.417,.531,eave-141.169)
      box(lip,p,y-1.759,142.888,.544,1.212,3.911)
      if (!fine) continue
      box(zinc,p,y-1.207,z,.498,.271,.627)
      box(d.fire,p,y-1.371,z,.284,.096,.457)
    }
  }
}

// Operators must be able to see the active car. On cold faces thick
// recessed returns guard the transparent part of the shaft. The mill
// instead takes contaminated air out through an exposed exhaust riser.
export function weatherLock(d:Yard,x:number) {
  const {t,box,mid,fine,ice,dry,service,hull,feature,alum,light,spine} = d
  const side=Math.sign(x)
  if (ice) {
    jamb(d,[x,26.834,14.086,40.923,[1.413,1.413,2.563,2.563]],153.774,3.079,1.988,hull)
    for(const s of sides) {
      const a=x+s*6.149
      slab(d,[a,29.314,.973,29.268,.463],156.734,157.034,service,.088)
      for(const y of [17.145,26.249,35.561]) {
        box(feature,a,y,157.042,.69,3.992,.147)
        if(mid)box(d.fire,a,y+1.396,157.121,.296,.914,.137)
      }
      if(!mid)continue
      for(let i=0;i<9;i++){
        const y=16.73+3.208*i
        box(spine,x+s*7.991,y,154.491,1.937,.237,2.136)
      }
    }
    for(const y of [15.716,27.052,37.754]) {
      slab(d,[x,y,12.567,1.062,.269],153.419,156.459,alum,.144,spine)
      if(mid) box(service,x,y-.107,156.418,9.458,.236,.121)
    }
  } else if (dry) {
    const p=x+side*7.527
    t.pipe(copper,[p,15.931,156.061],[p,48.332,156.061],.926,mid?16:10)
    slab(d,[p,46.92,4.423,4.472,[.783,.783,1.245,1.245]],153.047,157.641,service,.274)
    intake(d,p,46.799,157.614,3.369,2.85,8)
    for(const y of [17.329,23.75,30.605,37.421,43.735]){
      box(basalt,p,y,155.874,2.736,.697,2.723)
      if (mid) box(feature,p,y,157.208,1.963,.316,.142)
    }
    // Shallow steel dust deflectors face the intake. The centre is open
    // to maintenance, with a separate protected inspection landing.
    for(const y of [9.374,26.211,37.065,45.093]) {
      slab(d,[x,y,13.53,1.709,.398],152.808,154.864,basalt,.182,weld)
      box(enamel,x,y+.367,154.879,12.207,.373,.338)
      if(mid)for(let i=-2;i<=2;i++)box(cast,x+i*2.319,y+.119,154.816,.291,1.742,.872)
    }
    if(mid)for(const s of sides) {
      const u=x+s*5.473
      box(weld,u,27.057,153.315,.21,40.761,.296)
      const n=fine?34:14
      for(let i=0;i<n;i++)box(cast,u,7.611+38.561*i/n,153.39,1.674,.134,.304)
    }
  } else {
    // The rain channel empties into a shoe above the pavement. The two
    // canopies use the outside mullion as their shared water downpipe.
    for(const y of [16.282,37.578]){
      pad(d,x,155.01,16.164,5.048,y-.622,y,1.427,service,.135)
      box(hull,x,y-.344,157.448,13.378,.679,.549)
      box(feature,x,y-.497,157.724,9.311,.204,.157)
    }
    const p=x+side*8.59
    box(cast,p,22.986,155.653,.824,45.972,1.089)
    box(d.lip,p,23.477,156.241,.696,45.179,.338)
    box(service,p,1.275,156.288,1.383,2.55,1.794)
    intake(d,p,1.197,157.182,1.014,1.734,7)
    for (const y of [16.043,37.339])
      box(weld,p-.941*side,y,156.096,2.617,.835,1.596)
    if (mid)for (let i=0;i<13;i++)
      box(zinc,p,3.683+3.356*i,156.084,.995,.152,1.096)
    for(const s of sides) {
      const a=x+s*5.725
      box(weld,a,26.319,153.444,.218,40.893,.367)
      if(mid)for(const y of [16.978,27.551,38.216])
        box(light,a,y,153.601,.154,.934,.165)
    }
  }
}
