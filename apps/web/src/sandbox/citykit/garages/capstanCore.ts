import { metal } from '../../port/metalwork'
import { sides, seal } from './yard'
import { type Bed, bronze, joint, lap, porcelain, rail, shoe, signal, slot } from './capstanBed'

const stone=metal.grit(0x766159),lacquer=metal.grit(0x652e32)
const jade=metal.grit(0x326964),carbon=metal.grit(0x303a3d)
const manganese=metal.grit(0x794b38),primer=metal.grit(0x78593b)

// ROTHE. Lift the central two-piece bearing cover on its opposed keys.
// The bronze cross and the stone quadrants are let into one another.
export function spindle(d:Bed,q:number){
  const {rect,along,lip,mid,keys,bed}=d
  const half=.079
  if(!mid){
    rect(stone,-q,q,-q,q)
    return
  }
  along(-half,half,-q,[[-.278,bed],[-.223,lip],[-.109,seal],
    [.109,bronze],[.223,seal],[.278,lip],[q,bed]])
  for(const hand of sides){
    const l=hand<0?-q:half,r=hand<0?-half:q
    rect(steelStone(hand),l,r,-q,-half)
    rect(steelStone(-hand),l,r,half,q)
    const u=hand*.487
    rect(lacquer,l,u-.066,-half,half)
    keys(u-.066,u+.066,-half,half,bronze,1)
    rect(lacquer,u+.066,r,-half,half)
  }
}
const steelStone=(s:number)=>s<0?stone:lap

// SEN. A nonconductive top over two separately serviceable induction
// cassettes. The pale inner rails locate the pack. The green side strips
// can be taken up to access the wiring without disturbing the tread.
export function induction(d:Bed,q:number){
  const {rect,rim,along,keys,lip,bed,mid,fine,rubber,track}=d
  for(const s of sides){
    const inlay=(l:number,r:number)=>s<0?[-r,-l] as const:[l,r] as const
    const lane=(l:number,r:number,m:typeof bed)=>{
      const [x,y]=inlay(l,r)
      rect(m,x,y,-q,q)
    }
    lane(.498,.647,rubber)
    lane(.647,.881,track)
    lane(.881,1.053,rubber)
    if(!mid){
      lane(1.053,1.277,jade)
      lane(1.277,q,bed)
      continue
    }
    lane(1.053,1.148,shoe)
    const [l,r]=inlay(1.148,1.29)
    along(l,r,-q,[[-1.24,jade],[-.865,porcelain],[.865,lip],[1.24,porcelain],[q,jade]])
    lane(1.29,1.355,seal)
    const [a,b]=inlay(1.355,1.667)
    if(fine)along(a,b,-q,[[-1.291,bed],[-1.254,joint],[-.573,jade],[-.549,joint],
      [.549,bed],[.573,joint],[1.254,jade],[1.291,joint],[q,bed]])
    else rect(bed,a,b,-q,q)
    const [c,h]=inlay(1.667,q)
    keys(c,h,-q,q,carbon,4)
  }
  if(!mid){rect(shoe,-.498,.498,-q,q);return}
  rect(seal,-.498,.498,-.018,.018)
  for(const s of sides){
    const a=s<0?-q:.018,z=s<0?-.018:q
    rim(shoe,-.498,.498,a,z,.082,.004)
    rim(s>0?lip:jade,-.416,.416,a+.082,z-.082,.057,0,.004)
    rect(carbon,-.359,.359,a+.139,z-.139)
  }

}

// HARROW. Replaceable strips span the two box girders. Outboard
// perforations discharge grit to an independent removable sand trap.
// The replaceable crossing pieces age differently under the wheel.
export function tread(d:Bed,q:number){
  const {rect,along,rubber,track,cut,keys,dry,mid,fine}=d
  const edge=.966
  const n=fine?10:mid?6:2
  for(const s of sides){
    const x=s<0?-q:edge,r=s<0?-edge:q
    if(!mid){rect(manganese,x,r,-q,q);continue}
    const l=x+.126,h=r-.126
    keys(x,l,-q,q,cut,5)
    keys(h,r,-q,q,dry?primer:carbon,5)
    rect(manganese,l,l+.138,-q,q)
    rect(manganese,h-.138,h,-q,q)
    along(l+.138,h-.138,-q,[[-1.392,manganese],[-1.256,signal],[-1.185,shoe],
      [-1.084,signal],[1.084,slot],[1.185,signal],[1.256,shoe],[1.392,signal],[q,manganese]])
  }
  const pitch=2*q/n
  for(let i=0;i<n;i++){
    const a=i*pitch-q,z=(i+1)*pitch-q,c=mid?a+.022:a
    if(mid){
      const p=d.point,m=(a+c)*.5
      d.face(joint,p(-edge,a),p(-edge,m,.006),p(edge,m,.006),p(edge,a))
      d.face(shoe,p(-edge,m,.006),p(-edge,c),p(edge,c),p(edge,m,.006))
    }
    const left=i===2||i===7?rubber:track,right=i===1||i===8?rubber:track
    rect(left,-edge,-.542,c,z)
    rect(right,.542,edge,c,z)
    if(!mid){rect(rail,-.542,.542,c,z);continue}
    const r=fine?c+.043:z
    rect(i%3===0?cut:rail,-.542,.542,c,r)
    if(fine){
      if(i===2||i===7){
        d.rim(joint,-.542,.542,r,z,.022,.004)
        d.keys(-.52,-.417,r+.022,z-.022,manganese,1,.004)
        rect(primer,-.417,.417,r+.022,z-.022,.004)
        d.keys(.417,.52,r+.022,z-.022,manganese,1,.004)
      }else rect(i===3?primer:i===8?manganese:cut,-.542,.542,r,z)
    }
  }
}
