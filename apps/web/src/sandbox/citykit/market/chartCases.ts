import { type V, type Axes, type Coating, X, Y, Z, add, mul, cross, unit, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, upright, forward, coal, steel, web } from './craft.ts'
import { aged, blueing, bolt, brass, buff, iron, label, nickel, noise, scuffs } from './fabrication.ts'
import { linen, mill, oxide, pewter, runoff, scale, tar, webbing } from './salvage.ts'
import { cubic, strand } from './tailor.ts'
import { line, bag, covering, fitted, stencil } from './weave.ts'
import { vellum, leather } from './editions.ts'
import { letters } from './signs.ts'

const copper=metal.satin(0x936747), green=metal.enamel(0x394f46), wood=metal.grit(0x69482e)
const blue=metal.enamel(0x334e5d), pale=metal.ceramic(0x9ca7a6), night=metal.grit(0x374453)
const canvas=metal.grit(0x655239), claret=metal.grit(0x773527), red=metal.enamel(0x8b4026)

// A hollow sheet wound on itself. The free tail reaches a different
// seam on each chart and the registration stamp follows the roll axis.
function scroll(b:Bench,c:V,h:number,r:number,lean:V,j:number,paper:Coating){
  const {g,n,fine}=b
  const axis=unit(lean), side=unit(cross(axis,Z)), front=cross(side,axis)
  const frame:Axes=[axis,front,side],tile:Axes=[side,axis,front]
  const p=(x:number,y:number,z:number)=>add(c,add(mul(axis,y),add(mul(front,z),mul(side,x))))
  const strap=[leather,claret,green,night][j%4],m=fine?24:10
  g.turn(paper,c,[[0,r*.58],[0,r],[h,r],[h,r*.581],[0,r*.58]],m,frame)
  g.band(aged(paper,.677),c,.003,h+.007,r*.704,r*.506,0,m,frame)
  if(fine){
    // Top-sheet end section rolls inward, with a narrow shadow gap.
    const edge=line(42,t=>{
      const a=t*tau*1.87+j*.773,q=r*(1-.49*t)
      return p(q*Math.sin(a),h+.0006+.0063*t,q*Math.cos(a))
    })
    strand(b,aged(paper,.74),edge,r*.039,5)
    const u=j%2?-.787:.901
    const x=r*Math.sin(u),z=r*Math.cos(u)
    g.pipe(aged(paper,.791),p(x,.01,z),p(x,h-.004,z),.0014,5)
    for(let k=0;k<7;k++){
      const y=h-.074+.007*k
      g.box(aged(strap,.91),p(.005,y,r-.0006),[.018*noise(j+k)+.005,.0027,.002],0,tile)
    }
  }
  const y=h*(j%2?.775:.727)
  g.band(aged(strap,.873),c,y-.024,y+.027,r+.003,r-.006,.001,n,frame)
  g.box(aged(brass,.821),p(0,y,r+.001),[.039,.039,.009],.002,tile)
  g.box(aged(strap,.72),p(0,y,r+.006),[.032,.031,.003],0,tile)
  stencil(b,buff,String(j+1),.018,(u,v,t)=>p(u,y+v,r+.0075+t))
}

function sorter(b:Bench){
  const {g,n,fine,tube}=b
  const c:V=[0,0,-.008]
  g.band(coal,c,0,.017,.139,0,.003,n*2,upright)
  g.turn(aged(green,.718),c,[[.011,0],[.011,.144],[.021,.158],[.035,.154],[.053,.088],[.068,.086],[.071,.146],[.076,.157],[.094,.157],[.094,0]],n*2,upright)
  g.band(copper,c,.061,.073,.111,.064,.003,n*2,upright)
  // Spring steel register, two raised hand grips and five separate
  // sockets in a rotary tray. The front slot is cut down for short charts.
  for(let j=0;j<5;j++){
    const a=tau*j/5,x=.091*Math.sin(a),z=.091*Math.cos(a),d=.116
    const base:V=[x,.087,z+c[2]],v:V=[x*d*9,1,z*d*9]
    const t:V=[Math.sin(a),0,Math.cos(a)],u:V=[Math.cos(a),0,-Math.sin(a)]
    const h=[.384,.537,.701,.612,.459][j]
    const r=j===0?.045:.041
    scroll(b,base,h,r,v,j,aged(j===3?buff:vellum,.806+noise(9+j)*.168))
    const axis=unit(v),frame:Axes=[axis,cross(u,axis),u]
    const high=.144+.039*(j%3)
    g.band(aged(wood,.878+j*.051),base,-.004,high,r+.009,r-.001,.002,n,frame)
    g.band(copper,base,high-.019,high+.008,r+.011,r-.002,.002,n,frame)
    g.pipe(aged(iron,.774),add(base,mul(t,.033)),add(add(base,mul(t,.046)),mul(v,high)),.004,n)
  }
  for(const s of sides){
    const x=s*.156
    tube(pewter,[[x,.044,-.014],[x,.307,-.014],[x,.373,-.069],[x,.373,-.117],[x,.185,-.117]],.008,.021)
    g.pipe(wood,[x,.191,-.117],[x,.332,-.117],.013,n)
    g.pipe(copper,[x,.183,-.117],[x,.183,-.031],.009,n)
    bolt(b,[x,.129,-.006],.011)
  }
  g.band(green,c,.118,.182,.161,.149,.003,n*2,upright)
  g.box(aged(iron,.838),[0,.145,.151],[.148,.066,.021],.006)
  label(b,[0,.145,.1615],.128,.044,'N 04',buff,tar,true)
  if(fine)for(let j=0;j<17;j++){
    const a=tau*j/17
    g.pipe(brass,[.112*Math.sin(a),.041,c[2]+.112*Math.cos(a)],[.137*Math.sin(a),.041,c[2]+.137*Math.cos(a)],.003,5)
  }
}

function tubes(b:Bench){
  const {g,n,m,fine,tube}=b
  // Two pressure sleeves. The caps interlock with quarter-turn dogs
  // and have folding wire handles, separate from the insulated yoke.
  g.box(coal,[0,.013,-.022],[.372,.026,.239],.01)
  g.loft(blue,[[.021,.132,.193,.044],[.044,.142,.212,.049],[.117,.132,.201,.039],[.134,.113,.197,.041]],[0,0,-.018],upright)
  g.box(blueing,[0,.331,-.129],[.138,.593,.062],.017)
  for(const s of sides){
    const x=.102*s,h=s<0?.684:.548,c:V=[x,0,.003]
    g.band(blueing,c,.098,.157,.097,0,.007,n*2,upright)
    g.band(s<0?pale:aged(pale,.831),c,.146,h,.086,0,.009,n*2,upright)
    for(const y of [.193,h-.094]){
      g.band(blue,c,y-.017,y+.019,.093,.081,.004,n*2,upright)
      g.box(aged(blue,.739),[x,y,-.087],[.102,.057,.091],.007)
    }
    g.band(coal,c,h-.023,h+.008,.088,.076,.002,n*2,upright)
    g.turn(blue,c,[[h-.006,.082],[h-.006,.094],[h+.036,.094],[h+.045,.089],[h+.048,.075],[h+.048,0]],n*2,upright)
    g.band(aged(nickel,.873),c,h+.043,h+.055,.065,0,.002,n,upright)
    for(let k=0;k<8;k++){
      const a=tau*(k+.5)/8
      const p:V=[x+.094*Math.sin(a),h+.014,.003+.094*Math.cos(a)]
      g.box(aged(blue,1.34),p,[.021,.043,.015],.002,[[Math.cos(a),0,-Math.sin(a)],Y,[Math.sin(a),0,Math.cos(a)]])
    }
    tube(steel,[[x-.048,h+.05,.003],[x-.048,h+.105,.003],[x+.048,h+.105,.003],[x+.048,h+.05,.003]],.006,.021)
    // Each lock has its own vertical tie and spring hinge. Pulling the
    // lever retracts the dog immediately above the blue sealing ring.
    const u=x+.079*s
    g.box(aged(blue,.734),[u,(.196+h-.095)*.5,.028],[.024,h-.267,.043],.006)
    g.box(pewter,[u+s*.011,h-.043,.027],[.019,.113,.042],.005)
    g.pipe(steel,[u+.012*s,h-.019,-.002],[u+.012*s,h-.019,.059],.011,n)
    bolt(b,[u+.012*s,h-.019,.059],.011)
    g.beam(red,[u+s*.009,h-.017,.032],[u+s*.028,h-.092,.032],.016,.019,.002)
    if(fine)for(let k=0;k<4;k++){
      const y=.226+.029*k
      g.box(tar,[u+.012*s,y,.029],[.004,.012,.021],.001)
      g.box(blue,[u+.014*s,y-.005,.029],[.006,.005,.023],.001)
    }
    g.box(blueing,[x,h-.181,.088],[.086,.123,.018],.006)
    label(b,[x,h-.156,.097],.072,.041,s<0?'U8':'U9',buff,tar)
    for(let i=0;i<6;i++)g.box(i===1?m.glow:pewter,[x,h-.191-i*.006,.097],[.04+.019*(i%2),.003,.002])
    if(fine){
      runoff(b,[x,h-.134,.097],Z,.052,.031,aged(blue,.663),11,5)
      for(const t of sides)bolt(b,[x+.029*t,h-.228,.097],.01)
    }
  }
  g.box(blueing,[0,.089,.123],[.244,.083,.041],.011)
  g.box(m.glass,[.019,.091,.145],[.153,.051,.011],.003)
  letters(b,'SEAL',[.018,.092,.151],.026,m.signal)
  g.band(pewter,[-.089,.089,.142],-.004,.018,.024,0,.003,n,forward)
  bolt(b,[-.089,.089,.16],.017)
  scuffs(b,[-.074,.059,.1435],X,Z,.159,.003,37,steel,8)
}

function courier(b:Bench){
  const {g,n,fine,tube}=b
  // Lower cradles ride on a vented A-frame. The rolls rake aft against
  // a felt pad and can be pulled out without lifting the dust apron.
  for(const s of sides){
    const x=.192*s
    g.box(aged(tar,.824),[x,.017,0],[.05,.034,.313],.008)
    tube(oxide,[[x,.021,.136],[x,.141,.136],[x,.503,-.064],[x,.492,-.134],[x,.015,-.134]],.011,.031)
    g.pipe(aged(wood,.776),[x,.049,-.134],[x,.389,-.134],.019,n)
  }
  g.box(mill,[0,.045,.051],[.401,.051,.193],.011)
  g.box(aged(canvas,.684),[0,.295,-.089],[.389,.389,.046],.011)
  for(let j=0;j<3;j++){
    const c:V=[(j-1)*.117,.059,.071]
    scroll(b,c,[.472,.681,.572][j],j===1?.055:.05,[.048*(j-1),1,-.241],j+2,[buff,aged(linen,1.18),aged(vellum,.797)][j])
  }
  const belt=bag(b,canvas,[[.041,.083,.171,.067],[.069,.094,.185,.071],[.177,.098,.19,.039],[.258,.101,.194,.019],[.308,.098,.19,.007]],6,
    (a,h,i)=>[.006*Math.cos(14*a+.77*i)+.003*Math.cos(21*a-i),.005*Math.sin(7*a+.43*i)],fine?72:32,true)
  for(const h of [.067,.294])strand(b,aged(leather,1.109),line(fine?82:36,t=>belt(t*tau,h,.001)),.008,6,false)
  const patch=fitted((u,v,d)=>belt((u-.5)*1.551,.122+v*.118,d),20,6)
  covering(b,aged(oxide,.752),patch,20,6,.006,.003)
  stencil(b,linen,'W 18',.027,(x,y,h)=>patch(.5+x*4.81,.5+y*8,.006+h))
  for(const s of sides){
    const x=s*.122
    web(b,aged(webbing,1.128),x,.027,.007,[[.071,.157],[.212,.142],[.301,.111],[.341,.047],[.338,-.083],[.119,-.114]])
    g.box(aged(scale,.771),[x,.19,.148],[.054,.063,.018],.005)
    g.box(aged(brass,.788),[x,.19,.158],[.042,.043,.009],.003)
    g.pipe(aged(iron,.814),[x-.024,.189,.164],[x+.024,.189,.164],.005,n)
    bolt(b,[x,.208,.163],.009)
    if(fine)strand(b,webbing,cubic([x,.409,-.098],[s*.251,.553,-.14],[s*.257,.129,-.112],[x,.139,-.101],16),.008,6)
  }
  g.pipe(aged(leather,.88),[-.198,.401,-.115],[.198,.401,-.115],.018,n)
  g.box(red,[.193,.231,-.126],[.043,.091,.046],.007)
}

export function atlas(b:Bench){
  if(b.theme==='alpine')sorter(b)
  else if(b.theme==='ice')tubes(b)
  else courier(b)
}
