import { metal } from '../../port/metalwork'
import { type Yard, ink, rib, zinc, sides } from '../../urban/admiralty/works'
import { pad, slab, screw, cast, weld } from './armour'

const patina=metal.enamel(0x345047)
const antiIce=metal.enamel(0x793a21)
const thermal=metal.satin(0x926846)

// A continuous level walk on both sides of the lift, with a clear gap
// over the moving cage. All stations are above the highest public door.
export function awning(d:Yard,side:number){
  const {box,mid,fine,dry,ice}=d
  for(const [a,b,n] of [[14.14,55.32,4],[72.89,158.32,8]]){
    const x=(a+b)*.5*side,w=b-a
    const nose=ice?158.57:dry?154.34:156.89
    const depth=nose-137.214,centre=nose-depth*.5
    const h=ice?14.253:dry?13.671:13.185
    const foot=11.266
    pad(d,x,centre,w,depth,foot,h-.15,1.17,d.spine,.144)
    slab(d,[x,(foot+h)*.5+.017,w-.344,h-foot-.017,.448],nose-2.44,nose+.174,dry?d.hull:ice?d.alum:patina,.124,d.lip)
    box(ink,x,11.626,nose+.184,w-1.47,.244,.143)
    for(let i=0;i<n;i++){
      const q=side*(a+w*(i+.5)/n)
      const pitch=w/n
      if(ice){
        // A stack of sacrificial snow baffles. Leave room for the
        // expansion boot at the portal and a drain across each end.
        slab(d,[q,13.019,pitch-.139,1.951,[.11,.11,.659,.659]],nose+.067,nose+.514,i%4?d.spine:antiIce,.145,zinc)
        box(d.light,q,12.682,nose+.518,pitch*.68,.117,.094)
        pad(d,q,nose-5.99,pitch-.237,9.69,h-.33,15.59,.692,d.hull,.242)
        if(mid)for(let j=0;j<3;j++){
          const z=nose-2.099-j*3.111
          box(weld,q,15.61,z,pitch-.811,.417,.549)
          if(fine)box(cast,q,15.843,z,pitch-1.133,.139,.319)
        }
      }else if(dry){
        // Dust settling trays over the return lines. Covers pull up
        // between the saddles without disturbing the transfer lobby.
        pad(d,q,nose-7.047,pitch-.316,12.68,h-.56,14.426,.563,d.service,.213)
        box(d.feature,q,12.731,nose+.226,pitch*.923,.393,.219)
        if(mid){
          box(rib,q,14.419,nose-5.88,pitch*.72,.227,5.776)
          for(let j=-2;j<=2;j++)box(weld,q,14.557,nose-5.83+j*.943,pitch*.68,.228,.39)
        }
      }else{
        // Deep clerestory cassette, with a two-stage rainwater return.
        pad(d,q,nose-6.314,pitch-.216,10.91,h-.586,13.857,.43,d.lip,.153)
        pad(d,q,nose-6.316,pitch-.836,10.21,13.73,13.979,.212,d.sheen)
        box(d.light,q,11.879,nose+.21,pitch*.735,.12,.21)
        if(mid)for(let j=-1;j<=1;j++)
          box(d.spine,q+j*2.16,13.989,nose-6.35,.147,.214,10.65)
      }
      if(mid){
        box(cast,q,11.183,nose-1.241,pitch*.853,.251,1.135)
        box(i%3?d.fire:d.light,q,11.041,nose-1.254,pitch*.781,.127,.779)
      }
      if(fine)for(const s of sides) {
        const u=q+s*pitch*.416
        box(d.lip,u,12.172,nose+.233,.157,1.071,.222)
        screw(d,u,12.611,nose+.348,.063)
      }
    }
    if(dry)for(const s of sides){
      const z=nose-8.71+s*1.829
      d.t.pipe(s===1?thermal:weld,[x-w*.49,15.896,z],[x+w*.49,15.896,z],.749,mid?12:8)
      for(let k=0;k<=n;k++){
        const u=x+(k/n-.5)*w*.963
        box(d.lip,u,14.986,z,.917,1.369,1.915)
        if(mid)d.t.pipe(cast,[u-.341,15.896,z],[u+.341,15.896,z],.949,12)
      }
    }
  }
}

// Independent compression shoes on the pavement. Knee braces meet the
// horizontal beam at a right-angled corner cut on a 45 degree diagonal.
export function pier(d:Yard,x:number){
  const {box,mid,ice,dry,t}=d
  pad(d,x,145.57,2.45,3.04,.491,12.391,.458,d.spine,.091)
  pad(d,x,145.57,3.46,3.711,.003,2.454,.391,d.p.frame,.1)
  box(d.feature,x,2.317,145.57,3.481,.584,3.832)
  box(d.hull,x,10.871,147.74,2.57,1.032,10.911,.167)
  t.beam(d.lip,[x,7.244,146.56],[x,10.933,150.249],ice?1.72:1.11,1.049)
  if(!mid)return
  box(ink,x,5.433,147.075,1.322,5.122,.319)
  box(dry?thermal:d.alum,x,5.284,147.237,.604,4.316,.113)
  box(d.light,x,.887,147.443,1.615,.169,.192)
  if(d.fine)for(const s of sides){
    box(d.lip,x+s*1.153,5.863,145.092,.221,6.882,1.131)
    screw(d,x+s*.573,1.994,147.429,.073)
  }
}
