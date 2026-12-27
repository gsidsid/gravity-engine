import { Z, type Coating, type V } from '../../vessel/geometry'
import { type Bench, milk, led } from './craft.ts'

// Sign shop's square-cut channel alphabet. Paths use an eight-unit cap
// grid, with an open stencil joint wherever a different stroke meets it.
// The optical diffuser is a continuous ribbon around each mitred corner.
const paths:Record<string,string>={
  A:'070110405157 1444', B:'0007 104051524313 144455564717',
  C:'5140100106174756', D:'00405156470700', E:'50000757 1343',
  F:'500007 1343', G:'51401001061747565434', H:'0007 1343 5057',
  I:'1040 2126 1747', J:'10505647170605', K:'0007 502357',
  L:'000757', M:'0700235057', N:'07005750', O:'104051564717060110',
  P:'07004051534414', Q:'3717060110405155 3557',
  R:'07004051524313 2457', S:'514010010213435456471706',
  T:'0050 2127', U:'000617475650', V:'0004275450', W:'00071724475750',
  X:'0057 5033 2407', Y:'002450 2527', Z:'00500757',
  '0':'104051564717060110 1542', '1':'022026 0747',
  '2':'0140515243060757','3':'01104051524323 34445556471706',
  '4':'4047 000434','5':'500003435456471706',
  '6':'5140100106174756544313','7':'005017','8':'104051524313020110 144455564717060514',
  '9':'06475651401001021343',
}

type Point=[number,number]
function strokes(path:string) {
  const glyph:{rim:Point[],start:boolean,end:boolean}[]=[]
  for(const run of path.split(' ')){
    const p:Point[]=run.match(/../g)!.map(s=>[Number(s[0]),-Number(s[1])])
    const closed=run.slice(0,2)===run.slice(-2)
    const tangents:Point[]=p.slice(1).map(([x,y],j)=>{
      const a=x-p[j][0],b=y-p[j][1],len=Math.hypot(a,b)
      return [-b/len,a/len]
    })
    const edge=p.map(([x,y],i)=>{
      const [a,b]=tangents[i-1]??tangents[closed?tangents.length-1:0]
      const [u,v]=tangents[i]??tangents[closed?0:tangents.length-1]
      const t=.429/(1+a*u+b*v)
      return (s:number):Point=>[x-2.5+s*t*(a+u), y+3.5+s*t*(b+v)]
    })
    for(let i=1;i<edge.length;i++)
      glyph.push({rim:[edge[i-1](-1),edge[i](-1),edge[i](1),edge[i-1](1)],start:!closed&&i===1,end:!closed&&i===edge.length-1})
  }
  return glyph
}
export const alphabet=Object.fromEntries(Object.entries(paths).map(([name,path])=>[name,strokes(path)]))

export function letters({g}:Bench, text:string,[x,y,z]:V,cap:number,tint:Coating=milk){
  const scale=cap/8
  for(let i=0;i<text.length;i++)if(text[i]!==' '){
    const u=x+(i-(text.length-1)/2)*7.1*scale
    for(const {rim,start,end} of alphabet[text[i]]){
      const strip=rim.map(([a,b]):V=>[u+a*scale,y+b*scale,z])
      g.face(strip,tint,Z)
      // Press both side returns into the fascia. Continuous bends share
      // a mitre so there is no interior end wall or coplanar overlap.
      const depth=Math.max(.0035,.041*cap)
      for(let j=0;j<4;j++){
        if((j===1&&!end)||(j===3&&!start))continue
        const p=strip[j],q=strip[(j+1)%4]
        g.face([p,q,[q[0],q[1],z-depth],[p[0],p[1],z-depth]],tint,[q[1]-p[1],p[0]-q[0],0])
      }
    }
  }
}

// Counter terminal with a contactless reader and status legend. All
// controls stand proud of the cover plate, with a gasket behind the lens.
export function terminal(b:Bench,[x,y,z]:V,width:number,action:string){
  const {g,m,fine}=b
  const at=(a:number,c:number,d:number):V=>[x+a*width,y+c*width,z+d*width]
  const size=(a:number,c:number,d:number):V=>[a*width,c*width,d*width]
  g.box(m.frame,at(0,0,.102),size(1,1.352,.231),width*(fine?.092:.034))
  g.box(m.glass,at(0,.148,.221),size(.856,.865,.042),width*.019)
  g.box(m.inlay,at(0,-.443,.213),size(.811,.23,.067),width*.021)
  g.box(m.signal,at(-.212,-.447,.249),size(.224,.037,.013))
  letters(b,action,at(0,.369,.247),width*.161,m.signal)
  for(let i=0;i<3;i++)
    g.box(i===1?m.glow:led,at(-.2+i*.2,-.057,.245),size(.13,i===1?.235:.117,.016))
  if(fine){
    g.box(m.trim,at(.194,-.447,.247),size(.222,.106,.017),.003)
    for(let j=0;j<3;j++)g.box(m.seam,at(.139+.056*j,-.447,.255),size(.019,.064,.01))
    for(let j=0;j<4;j++)g.box(milk,at(-.275+.181*j,.172,.244),size(.135,.018,.009))
  }
}
