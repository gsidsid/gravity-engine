// Shop tooling. A cheek plate is a convex section specified in elevation
// (height, depth) and extruded across X. It keeps a flat bearing at either end.
import { type V, type Coating, X, Y, Z } from '../../vessel/geometry'
import { type Bench, sides, forward, coal } from './craft.ts'
import { aged, ash, bolt, iron, nickel, blueing, brass, scuffs } from './fabrication.ts'
import { linen, pewter, runoff, oxide, tar } from './salvage.ts'
import { letters } from './signs.ts'

export function cheek({g}:Bench,stock:Coating,x:number,w:number,path:[number,number][]){
  const [my,mz]=path.reduce(([y,z],[v,d])=>[y+v/path.length,z+d/path.length],[0,0])
  const face=(s:number):V[]=>path.map(([y,z])=>[x+s*w*.5,y,z])
  const a=face(-1),c=face(1)
  g.face(a,stock,[-1,0,0])
  g.face(c,stock,X)
  for(let i=0;i<path.length;i++){
    const j=(i+1)%path.length
    g.face([a[i],a[j],c[j],c[i]],stock,[0,a[i][1]+a[j][1]-2*my,a[i][2]+a[j][2]-2*mz])
  }
}

// A pair of opposing steel jaws pin the numbered fibre strip. The free end
// folds after the tear bar. Printed batch marks are on the hanging section.
export function punch(b:Bench,[x,y,z]:V,legend:string,w=.213){
  const {g,m,fine}=b
  const p=(u:number,v:number,d:number):V=>[x+u*w,y+v*w,z+d*w]
  const d=(u:number,v:number,h:number):V=>[u*w,v*w,h*w]
  g.box(iron,p(0,0,.119),d(1,.449,.305),.013)
  g.box(blueing,p(0,.037,.262),d(.835,.206,.049),.004)
  g.box(coal,p(0,.037,.282),d(.778,.148,.062),.002)
  g.box(pewter,p(0,.149,.273),d(.83,.07,.107),.005)
  for(const s of sides){
    g.box(ash,p(s*.389,-.051,.278),d(.09,.275,.125),.005)
    bolt(b,p(s*.39,-.041,.3405),.016)
  }
  g.box(m.signal,p(.248,-.124,.271),d(.159,.028,.013))
  g.beam(linen,p(-.039,.022,.304),p(-.039,-.073,.535),.003,.469*w)
  g.box(linen,p(-.039,-.34,.534),d(.465,.548,.014))
  letters(b,legend,p(-.039,-.276,.548),w*Math.min(.132,.397/legend.length),tar)
  if(!fine)return
  for(const s of sides)g.box(oxide,p(-.039,s*.119-.275,.541),d(.386,.009,.009))
  for(let j=0;j<11;j++)g.box(ash,p(-.18+j*.0285,-.504,.542),d(j%3?.01:.017,.063,.008))
  for(let i=0;i<16;i++)g.box(nickel,p((i-7.5)*.047,.114,.309),d(.026,.024,.031))
  scuffs(b,p(-.301,.145,.3265),X,Z,.48*w,.004,32)
}

// Tumbler counter. Split leaves turn on a shaft through the centre, with
// individually sprung pawls and a worn steel housing behind the drum.
export function flaps(b:Bench,[x,y,z]:V,h:number,reading:string,face:Coating=tar,type:Coating=linen){
  const {g,fine}=b
  const pitch=h*.773,w=pitch*reading.length
  const p=(a:number,d:number,t:number):V=>[x+h*a,y+h*d,z+h*t]
  const size=(a:number,d:number,t:number):V=>[h*a,h*d,h*t]
  g.box(blueing,p(0,0,.053),[w+.293*h,h*1.309,h*.195],h*.047)
  g.box(coal,p(0,.002,.132),[w+.123*h,h*1.078,h*.134])
  for(let i=0;i<reading.length;i++){
    const u=(i-(reading.length-1)*.5)*.773
    const d=.189+(i%3)*.004
    g.box(aged(face,i%2?.91:1),p(u,.005,d),size(.727,1,.11))
    letters(b,reading[i],p(u,.008,d+.055+.0013/h),.816*h,type)
    g.box(iron,p(u,-.022,d+.053),size(.736,.023,.051))
    if(fine){
      for(const s of sides){
        g.box(blueing,p(u+.304*s,-.023,d+.057),size(.081,.143,.062))
        g.pipe(pewter,p(u+.302*s-.042,-.02,d+.083),p(u+.302*s+.041,-.02,d+.083),h*.026,6)
      }
      g.box(ash,p(u+.016,.483,d+.045),size(.156,.169,.083))
    }
  }
  for(const s of sides){
    const u=s*(w*.5/h+.079)
    bolt(b,p(u,.438,.1505),h*.084)
    bolt(b,p(u,-.438,.1505),h*.084)
  }
}

export function push(b:Bench,c:V,r:number,stock:Coating=b.m.accent){
  const {g,n,fine}=b
  g.band(blueing,c,-r*.119,r*.337,r*1.229,0,r*.061,n,forward)
  g.band(nickel,c,r*.278,r*.498,r*1.149,r*.857,fine?r*.073:0,n,forward)
  g.band(coal,c,r*.262,r*.405,r*.944,0,0,n,forward)
  g.band(stock,c,r*.313,r*.62,r*.787,0,r*.131,n,forward)
  if(fine)scuffs(b,[c[0]-r*.499,c[1]-r*.072,c[2]+r*.62],X,Z,r,.009,41,brass)
}

// A field replaceable foundation shoe with a sill fillet, four anchor studs,
// paired fastener stains and a capillary break between the two courses.
export function shoe(b:Bench,x:number,z:number,w:number,d:number,h:number,body:Coating){
  const {g,fine}=b
  g.box(aged(body,.726),[x,h*.164,z],[w,h*.328,d],.012)
  g.box(coal,[x,h*.307,z],[w*.947,h*.228,d*.937],.013)
  g.box(body,[x,h*.684,z],[w*.981,h*.632,d*.961],.023)
  if(!fine)return
  for(const s of sides){
    for(const t of sides){
      const p:V=[x+s*(w*.487-.054),h,z+t*(d*.476-.057)]
      g.pipe(ash,[p[0],h-.003,p[2]],[p[0],h+.008,p[2]],.025,10)
      bolt(b,[p[0],h+.008,p[2]],.034,Y,nickel)
    }
    runoff(b,[x+s*(w*.457-.059),h*.741,z+d*.4805],Z,.049,h*.184,aged(body,.54),73+s,6)
  }
}
