import { metal } from '../../port/metalwork'
import { type WorksBench, dark, alloy, edge, darkBrass, oxidised, rust, seal, chalk, ivory, duo } from './rigWorksBench'

const ochre=metal.satin(0x8c6850),copper=metal.turned(0x9c6842),fired=metal.ceramic(0xa28e74)

// The wash rack is the bearing at the low-pressure end. A pull-out
// strainer and the two rinse channels can be reached from the pavement
// deck without lifting the dry screen. Keep the sun knives horizontal.
export function clarifier(q:WorksBench){
  const {h,w,b,rise,pitch,columns,rows,fore,d,block,t,at,lathe,close,large,bolt,pipe,riser,label}=q
  const width=fore?2.089:1.061
  const hand=large?1:-1
  const x=hand>0?w-.736-width*.5:.736+width*.5
  const nose=fore?d+.673:d-.049
  block(dark,x,h*.5,nose*.328,width+.237,h-.067,nose*.684,.047)
  block(darkBrass,x,h*.5,nose*.697,width+.067,h-.215,nose*.157,.021)
  for(const s of duo){
    const a=x+s*width*.42
    block(ochre,a,h*.5,nose*.804,fore?.221:.151,h-.379,.272,.051)
  }
  if(fore){
    for(const s of duo){
      const a=x+s*.342
      const r=s>0?.166:.207
      riser(a,nose-.208,.003,h-.153,r,s>0?fired:copper)
      for(let j=0;j<rows;j++){
        const y=rise*j+.326
        block(oxidised,a,y,nose-.337,.607,.352,.639,.044)
        if(close){
          pipe(edge,[a,y-.041,nose-.211],[a,y+.077,nose-.211],r+.058,13)
          block(dark,a,y+.019,nose+.011,.224,.107,.091)
        }
      }
    }
  }
  const posts=Math.max(2,Math.round(columns/(large?2.64:3.42)))
  const step=pitch*columns/posts
  for(let k=0;k<=posts;k++){
    const u=.186+k*(step-.372/posts)
    if(Math.abs(u-x)<width*.56)continue
    block(oxidised,u,h*.5,d*.304,.177,h-.059,d*.649,.039)
    block(ochre,u+.029,h*.5,d*.713,.146,h-.167,d*.233,.024)
    if(q.b.fine)block(edge,u-.011,h*.5,d*.824,.033,h-.311,.09)
  }
  const a=hand>0?.138:x+.5*width+.052
  const end=hand<0?w-.139:x-.5*width-.052
  const n=fore?3:2
  for(let j=1;j<=rows;j++){
    const y=j*rise-.235
    const depth=fore?d+(j===rows?.926:.582):d-.078
    block(dark,(a+end)/2,y,d*.284,end-a,.218,d*.608)
    for(let k=0;k<n;k++){
      const bay=(end-a)/n
      const u=a+bay*(k+.5),half=bay*.5-.033
      const m=k===0&&large?fired:darkBrass
      if(close){
        t.loft(m,[[.097,half,.113,.028],[depth-.347,half,.113,.033],
          [depth-.204,half,.084,.031,0,-.143],[depth,half-.125,.061,.019,0,-.143]],
          at(u,y,0),lathe)
        block(oxidised,u,y-.202,depth-.066,2*half-.314,.074,.185,.017)
        block(edge,u,y-.207,depth+.019,2*half-.41,.053,.047)
      }else block(m,u,y-.11,depth*.51,bay-.064,.149,depth*.974)
    }
    if(b.fine){
      block(oxidised,(a+end)/2,y-.432,d*.277,end-a-.142,.116,d*.587)
      if(fore){
        block(copper,(a+end)/2,y-.416,d*.682,end-a-.276,.137,d*.344,.018)
        block(dark,(a+end)/2,y-.499,d*.819,end-a-.441,.056,.119)
      }
    }
  }
  if(!fore)return

  const y=rise-.827,z=nose+.061
  block(rust,x,y,nose-.298,width-.053,1.407,.847,.084)
  block(seal,x,y,z+.083,width-.282,1.157,.12,.057)
  label(x,y+.186,z+.151,large?'RINSE 2':'RAW 1',width-.406)
  if(!close)return
  for(let i=-5;i<=5;i++)block(i%5?alloy:fired,x+i*.128,y-.234,z+.161,.053,.329,.092,.011)
  for(const s of duo){
    block(dark,x+s*.941,y,z+.042,.152,1.073,.196,.019)
    for(const v of duo)bolt(x+.951*s,y+.423*v,z+.137,edge,.032)
  }
  block(ivory,x,y-.507,z+.136,.841,.035,.051)
  for(let k=0;k<=3;k++){
    const u=a+.15+(end-a-.3)*k/3
    block(dark,u,1.117,d*.355,.157,2.061,d*.756,.027)
    block(chalk,u,1.071,d*.749,.084,.248,.066)
  }
}
