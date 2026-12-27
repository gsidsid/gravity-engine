import { metal } from '../../port/metalwork'
import { type V, type Coating, X, Y, Z, tau, along, mul, sub, add, unit, cross } from '../../vessel/geometry'
import { type Bench, sides, upright, reed, tin } from './craft.ts'
import { aged, noise, iron, buff, ash, scuffs, brass, label } from './fabrication.ts'
import { sewn, skin, strand, cubic } from './tailor.ts'
import { letters } from './signs.ts'

const grain=metal.grit(0xae773d), flour=metal.grit(0xd0bf95)
const toast=metal.grit(0x724427), crumb=metal.grit(0xcca35e)
const cloth=metal.grit(0x8e7255), paper=metal.grit(0xb19666)
const earthenware=metal.ceramic(0x776d56), herb=metal.grit(0x4e5736)

// Heat from the stone scorches the perimeter first. A local gradient
// follows the baked contour so stacked loaves do not share a uniform tint.
function crust({g}:Bench,rows:V[][],seed:number){
  const steps=rows[0].length,base=g.pos.length/3
  const even=.857+.16*noise(seed*1.743)
  for(const [i,row] of rows.entries()){
    const low=rows[Math.max(0,i-1)],high=rows[Math.min(rows.length-1,i+1)]
    for(let j=0;j<steps;j++){
      const left=(j+steps-1)%steps,right=(j+1)%steps
      const normal=unit(cross(sub(row[right],row[left]),sub(high[j],low[j])))
      const a=tau*j/steps,heat=Math.max(0,Math.sin(a*5+seed)+.64*Math.cos(a*9-seed))
      const edge=i/(rows.length-1),color=.798+.287*Math.sin(2.14*edge)+.149*noise(i*32+j+seed)-.237*heat*(1-edge)
      g.vertex(row[j],normal,aged(grain,even*color))
      if(i){
        const a=base+(i-1)*steps+left,b=base+(i-1)*steps+j
        g.idx.push(a,a+steps,b+steps,a,b+steps,b)
      }
    }
  }
}

// Foot, crown and edge have independent profiles. The small raised blisters
// are part of the mesh, not a line drawn on a perfectly round countertop disc.
export function loaf(b:Bench,[x,y,z]:V,r:number,seed:number){
  const {fine,g}=b
  const angle=.73+Math.sin(seed*4.62)*.49,u=Math.cos(angle),v=Math.sin(angle)
  const local=(a:number,h:number,c:number):V=>[x+u*a-v*c,y+h,z+v*a+u*c]
  const edge=(a:number)=>r*(.969+.049*Math.cos(3*a+seed)+.032*Math.sin(5*a+seed*.127))
  const crown=(x:number,z:number)=>{
    const q=Math.min(1,Math.hypot(x,z/.807)/r)
    return .039+.025*Math.cos(1.486*q)+.0038*Math.sin(58*x+seed)*Math.cos(z*69)
  }
  const steps=fine?27:10
  const ring=(radius:number,h?:number)=>Array.from({length:steps},(_,j)=>{
    const a=j*tau/steps,sz=radius*edge(a),dx=sz*Math.sin(a),dz=sz*.807*Math.cos(a)
    return local(dx,h??crown(dx,dz),dz)
  })
  const profile=[ring(.76,0),ring(.904,.006),ring(1,.023),ring(.982,.036)]
  const top=(fine?[.926,.841,.743,.625,.493,.378,.227,.088]:[.85,.54,.12]).map(r=>ring(r))
  g.face(profile[0],toast,[0,-1,0])
  skin(b,aged(toast,.846+.37*noise(seed)),profile.slice(0,3))
  crust(b,[profile[2],profile[3],...top],seed)
  g.face(top[top.length-1],grain,Y)
  if(!fine)return
  // A scored slash with two raised flanks and a yellow exposed crumb.
  for(const side of [-1,0,1]){
    const dz=side*r*(.278+.043*noise(seed))
    const path=Array.from({length:11},(_,j)=>{
      const t=(j-5)/5, dx=t*r*(side===0?.59:.397),z=dz+.007*Math.sin(t*3+seed)+.014*t*Math.cos(seed*2.67)
      return local(dx,crown(dx,z)-.0012,z)
    })
    strand(b,crumb,path,path.map((_,j)=>.002+.006*Math.sin(Math.PI*j/10)),6)
    strand(b,toast,path.map((p,j)=>add(p,[.003,.004+.003*Math.sin(Math.PI*j/10),-.003])),.0017,5)
  }
  for(let j=0;j<8;j++){
    const a=seed+tau*j/8,radius=(.576+.202*noise(j+seed))*r
    const dx=Math.sin(a)*radius,dz=Math.cos(a)*radius*.81
    const base=local(dx,crown(dx,dz)-.0038,dz)
    const radiusX=.004+noise(a)*.009
    g.turn(j%3?grain:toast,base,[[-.006,radiusX],[.003,radiusX*.77],[.007,0]],7,upright)
  }
}

// Open wire proofing rack. The turned perimeter sits on four rolled skids.
// Bars are cut short at the raised side rails rather than colliding at the corners.
export function basket(b:Bench,[x,y,z]:V,w:number,d:number){
  const {g,tube,fine}=b
  g.box(iron,[x,y+.011,z],[w,.025,d],.011)
  g.box(buff,[x,y+.025,z],[w-.033,.009,d-.031],.004)
  for(const s of sides){
    const a=x+s*(w/2-.018)
    tube(brass,[[a,y+.012,z-d/2+.02],[a,y+.104,z-d/2+.02],[a,y+.104,z+d/2-.02],[a,y+.012,z+d/2-.02]],.006,.032)
    for(const t of sides)g.pipe(reed,[a,y+.059,z+t*d*.253],[a,y+.109,z+t*d*.253],.008,8)
    g.pipe(brass,[x-w/2+.012,y+.055,z+s*(d/2-.017)],[x+w/2-.012,y+.055,z+s*(d/2-.017)],.005,8)
    g.pipe(reed,[x-w/2+.012,y+.087,z+s*(d/2-.018)],[x+w/2-.012,y+.087,z+s*(d/2-.018)],.007,8)
    if(fine){
      for(let j=-4;j<=4;j++){
        const px=x+j*w*.101
        const a:V=[px,y+.013,z+s*(d/2-.019)]
        g.pipe(brass,a,[px,y+.093,a[2]],.004,6)
      }
    }
  }
}

export function packet(b:Bench,[x,y,z]:V,w:number,h:number,depth:number,seed:number,sku='04'){
  const {g,fine}=b
  const d=depth/2,r=w/2,offset=noise(seed)*.029
  const stock=aged(paper,.866+.211*noise(seed+.39))
  g.loft(stock,[
    [0,d*.827,r*.943,.018],[.049,d,r,.012],[h*.574,d*.937,r*.994,.015,0,offset*.213],
    [h*.893,d*.446,r*.963,.011,-d*.21,offset*.57],[h,.012,r*.94,.006,-d*.33,offset],
  ],[x,y,z],upright)
  g.box(aged(stock,.76),[x+offset,y+h-.012,z-d*.324],[w*.976,.032,.034],.006)
  if(fine){
    g.box(iron,[x+offset,y+h-.006,z-d*.096],[.019,.018,.008],.003)
    // Folded gussets and the paper tape cover the sealed top edge.
    for(const s of sides){
      g.beam(buff,[x+s*r*.817,y+.028,z+d*.914],[x+s*r*.876+offset*.375,y+h*.641,z+d*.868],.005,.009)
    }
    g.box(buff,[x,y+h*.374,z+d*.976],[w*.731,.104,.018],.003)
    label(b,[x,y+h*.381,z+d*.976+.009],w*.679,.067,sku,buff,ash,true)
  }
}

export function urn(b:Bench,[x,y,z]:V,h:number,r:number,body:Coating,legend:string){
  const {g,n,fine}=b
  const c:V=[x,y,z]
  g.turn(body,c,[[0,0],[0,r*.851],[.102*h,r],[h*.676,r],[h*.75,r*.952],[h*.847,r*.675],[h*.901,r*.669],[h*.902,0]],n,upright)
  g.band(ash,c,h*.807,h*.94,r*.733,0,0,n,upright)
  g.band(brass,c,h*.889,h,r*.816,0,.004,n,upright)
  g.band(aged(buff,.941),c,h*.212,h*.603,r*1.018,r*.982,0,n,upright)
  if(!fine)return
  // Printed stock label follows the cylindrical paper, with an overlap
  // at the seam behind the pot. The abbreviation is a separate stamp.
  g.box(buff,[x,y+h*.406,z+r*.961],[r*1.221,h*.28,r*.186],.004)
  letters(b,legend,[x,y+h*.41,z+r*1.054+.0012],Math.min(h*.192,r*.375),ash)
  for(let j=0;j<3;j++)
    g.band(aged(brass,.787),c,h*(.91+.033*j),h*(.918+.033*j),r*.832,r*.771,0,n,upright)
}

export function flourBag(b:Bench,[x,y,z]:V,r:number,h:number){
  const {g,n,fine}=b
  const c:V=[x,y,z]
  const seams=(a:number,t:number)=>r*.058*Math.sin(7*t+2*a)*Math.cos(13*a)+r*.025*Math.cos(t*9-a*7.171)
  sewn(b,cloth,c,[
    [0,r*.79,r*.816],[.09*h,r,r*1.028],[.33*h,r*.887,r*1.137,.021],
    [.531*h,r*.93,r*1.083,0,.017],[.71*h,r*.741,r*.816,-.009],
    [.821*h,r*.727,r*.761,-.013],[.95*h,r*.631,r*.728],[h,r*.609,r*.678],
  ],upright,n*2,seams)
  g.band(ash,c,0,h*.051,r*.83,0,0,n,upright)
  g.turn(flour,c,[[h*.911,r*.697],[h*.944,r*.543],[h*.981,r*.331],[h*.996,0]],n,upright)
  sewn(b,buff,c,[
    [.861*h,r*.731,r*.847,-.012],[.954*h,r*.71,r*.788],
    [1.01*h,r*.653,r*.739],[1.011*h,r*.591,r*.681],[.908*h,r*.535,r*.663],
  ],upright,n*2,seams)
  if(fine){
    g.box(buff,[x,y+h*.513,z+r*.906],[r*.916,h*.236,.017],.006)
    label(b,[x,y+h*.518,z+r*.906+.0085],r*.848,h*.163,'MEAL',buff,ash)
    const a:V=[x,y+h*.952,z],d:V=[x+.187,y+h+.174,z-.008]
    const axis=along(a,d)
    g.turn(tin,a,[[0,0],[.017,.061],[.048,.043],[.057,.016]],12,axis)
    g.pipe(reed,add(a,mul(axis[0],.044)),d,.013,10,.018)
    g.band(brass,a,.045,.061,.029,.008,.003,10,axis)
  }
}

export function pantry(b:Bench,[x,y,z]:V,w:number){
  const {g,m,fine}=b
  for(const s of sides){
    g.box(iron,[x+s*(w*.5-.058),y+.27,z],[.047,1.464,.062],.008)
    for(const v of [-.141,.329,.792]){
      g.beam(iron,[x+s*(w*.5-.058),y+v-.185,z],[x+s*(w*.5-.058),y+v,z+.234],.026,.031)
      if(fine)g.pipe(brass,[x+s*(w*.5-.058),y+v-.179,z+.013],[x+s*(w*.5-.058),y+v-.179,z+.042],.017,8)
    }
  }
  const colors=[earthenware,m.inlay,herb,aged(m.panel,.71),reed,ash]
  for(let i=0;i<3;i++){
    const shelf=y-.14+i*.469
    g.box(m.frame,[x,shelf,z+.122],[w,.054,.288],.012)
    g.box(m.trim,[x,shelf+.017,z+.261],[w-.018,.049,.024],.007)
    const count=i===1?4:3
    for(let j=0;j<count;j++){
      const px=x+w*((j+.5)/count-.5),pz=z+.112+.028*Math.sin(i*6.01+j*5.651)
      const seed=19*j+i
      if(i===0&&j===2)packet(b,[px,shelf+.027,pz],.128,.29,.108,seed)
      else urn(b,[px,shelf+.026,pz],.202+.177*noise(seed),w/(count*2)*(.607+.149*noise(seed+2)),colors[(i*3+j)%6],['RYE','OAT','OIL','TEA','SALT','FIG'][(i*3+j)%6])
    }
    if(fine)scuffs(b,[x-w*.426,shelf+.025,z+.273],X,Z,w*.78,.009,67+i,iron,5)
  }
}

export function tongs(b:Bench,a:V,c:V){
  const {g,fine}=b
  const reach=sub(c,a)
  for(const s of sides){
    const hook=add(c,[.043*s,.013,0])
    strand(b,tin,cubic(a,add(a,add(mul(reach,.26),[.019*s,.027,0])),
      add(c,[.067*s,.016,.003]),hook,fine?9:4),.0055,6)
    g.box(iron,hook,[.026,.022,.063],.007)
  }
  g.pipe(ash,add(a,[0,-.009,0]),add(a,[0,.009,0]),.012,8)
}

// A commercial planetary mixer. The interrupted bowl profile leaves space
// for the dough surface and the hook inside its removable safety cage.
export function mixer(b:Bench,[x,y,z]:V){
  const {g,m,n,fine,tube}=b
  const col=metal.enamel(0x7e4030),steel=metal.satin(0x898e8a)
  const origin:V=[x,y,z],axis:V=[x,y,z+.094]
  g.band(m.frame,origin,-.005,.074,.289,0,.017,n*2,upright)
  g.box(col,[x,y+.363,z-.127],[.289,.641,.203],.069)
  g.box(iron,[x,y+.441,z-.226],[.207,.447,.091],.029)
  g.band(ash,axis,.041,.164,.163,0,.026,n,upright)
  g.turn(tin,axis,[[.133,0],[.133,.113],[.174,.177],[.24,.218],[.367,.239],[.395,.252],[.408,.246],[.406,.224],[.221,.192]],n*2,upright)
  g.turn(flour,axis,[[.251,.201],[.31,.211],[.331,.126],[.334,0]],n,upright)
  g.loft(col,[[-.227,.091,.091,.034],[-.164,.116,.158,.059],[.162,.123,.163,.051],[.269,.104,.112,.046],[.285,.084,.054,.029]],
    [x,y+.716,z],[[0,0,1],[0,1,0],[-1,0,0]])
  g.band(iron,axis,.559,.637,.114,0,.009,n,upright)
  g.band(brass,axis,.531,.603,.043,0,.008,n,upright)
  tube(tin,[[x,y+.563,z+.094],[x,y+.436,z+.094],[x-.086,y+.388,z+.113],[x-.062,y+.295,z+.174]],.014,.041)
  g.box(ash,[x,y+.724,z+.281],[.124,.101,.038],.013)
  g.box(m.signal,[x,y+.739,z+.299],[.059,.015,.009])
  if(fine){
    for(let j=0;j<9;j++){
      const a=-1.267+j*.322,s=Math.sin(a),c=Math.cos(a)
      strand(b,steel,[[x+s*.241,y+.397,z+.094+c*.241],[x+s*.216,y+.513,z+.094+c*.216],
        [x+s*.11,y+.571,z+.094+c*.11]],.004,6)
    }
    g.band(steel,axis,.411,.421,.245,.232,.002,28,upright)
    for(const s of sides){
      const u=x+s*.224
      tube(m.trim,[[u,y+.341,z+.044],[u+.067*s,y+.341,z+.044],[u+.067*s,y+.341,z+.146],[u,y+.341,z+.146]],.009,.026)
      g.pipe(tin,[x+s*.115,y+.665,z-.142],[x+s*.176,y+.665,z-.142],.043,10)
    }
    for(let j=0;j<3;j++)g.box(j===2?m.accent:m.panel,[x+(j-1)*.033,y+.702,z+.299],[.023,.019,.009])
    strand(b,ash,cubic([x,y+.136,z-.192],[x-.179,y+.046,z-.36],[x+.128,y+.052,z-.376],[x+.264,y-.014,z-.272],16),.009,7)
  }
}
