import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { pad, slab, jamb, beacon, cast, weld, signal, screw, intake, legend, identity } from './armour.ts'
import { station } from './local.ts'
import { sentry } from './watch.ts'

/** The restricted side of the field is carried on the existing plate.
 * The whole enceinte is inside +/-336 by +/-160, so terminal-clearance
 * can survey the walls and the four watch posts along with the two
 * occupied buildings. The open side faces both touchdown squares. */
export function rampart(d:Yard) {
  const {g,dry,ice}=d
  const high=dry?152:ice?138:112
  const low=dry?120:ice?117:86
  for(const s of sides){
    const turn=s===1?1:3
    station(g,306*s,0,0,turn,()=>wall(d,227,low,ice?3:4,true))
    station(g,306*s,0,124,0,()=>watchpost(d,low+39,s>0?'02':'01',true))
    station(g,306*s,0,-129,2,()=>watchpost(d,high+32,s>0?'04':'03',false))
  }
  station(g,0,0,-143.8,2,()=>wall(d,579,high,dry?9:ice?8:11,false))
}

function watchpost(d:Yard,h:number,id:string,approach:boolean) {
  const {mid,fine,box,dry,ice,hull,spine,lip,alum,service,feature,p,t,glass}=d
  const top=approach?22.421:21.817
  const cut=dry?3.917:ice?4.6:3.143
  box(cast,0,3.183,0,44.319,6.366,44.317)
  pad(d,0,0,47.911,47.381,2.016,13.581,4.223,spine,1.398)
  pad(d,0,0,44.86,44.642,12.852,h-17.836,cut,hull,.857)
  pad(d,0,0,42.494,42.194,h-18.278,h-9.921,4.212,ink,.492)
  pad(d,0,0,44.133,43.867,h-10.237,h-4.237,cut,lip,.941)
  pad(d,0,0,42.871,41.329,h-4.583,h,3.317,service,.582)
  for(let turn=0;turn<4;turn++)station(d.g,0,0,0,turn,()=>{
    const face=turn%2?22.43:22.321
    const z=turn%2?21.247:21.097
    // The deep aperture stays horizontal at all four corners. Set the
    // shutters on the outside, giving operators a view below the lip.
    box(glass,0,h-14,z+.086,30.588,5.714,.346)
    box(p.frame,0,h-16.992,z+.22,31.76,.613,1.247)
    for(const s of sides) {
      const x=16.213*s
      const height=h-20.316
      box(spine,x,height*.5+8.19,face-.351,4.293,height,5.353,.708)
      box(p.frame,x,h-14.61,z+.157,2.719,10.127,2.262)
      if(!mid)continue
      const n=Math.round(h/15)
      for(let i=0;i<n;i++){
        const y=15+(i+.5)*(h-38)/n
        const k=height/n
        box(i%4===0?feature:lip,x,y,face+2.331,2.842,k*.65,.352)
        if(fine)for(const j of sides)screw(d,x+j*.96,y+.23*k,face+2.508,.153)
      }
    }
    const chase=approach&&turn===0||!approach&&turn===0&&dry
    if(chase) {
      slab(d,[0,h-42.11,24.539,31.553,1.814],face-.139,face+1.138,service,.618,lip)
      legend(d,id,0,h-41.853,face+1.148,17.773,18.721,identity)
      box(d.light,0,h-54.557,face+1.177,15.331,.512,.253)
    }else{
      intake(d,0,h-34.21,face,24.672,16.653,ice?13:9)
      box(feature,0,h-45.923,face+.275,19.442,1.137,.817)
    }
    if(!mid)return
    const cap=chase?h-62.33:h-52.735
    for(let i=-3;i<=3;i++){
      box(lip,i*4.082,h-14.24,z+.332,.51,6.279,.778)
      if(fine)box(zinc,i*4.082,h-14.006,z+.756,.188,5.764,.16)
    }
    if(ice){
      slab(d,[0,(cap+17)*.5,24.378,cap-17,1.37],face-.19,face+.737,alum,.319)
      for(let i=-2;i<=2;i++){
        const x=i*4.31
        box(service,x,(cap+17)*.5,face+.758,1.436,cap-21,.278)
        box(zinc,x,(cap+19)*.5,face+.911,.42,cap-21.62,.149)
      }
    }else if(dry) {
      for(const s of sides) {
        const x=7.81*s
        t.pipe(p.frame,[x,12.926,face+1.32],[x,cap,face+1.32],1.77,fine?16:10)
        for(let j=18;j<cap-2;j+=9.238)box(lip,x,j,face+1.631,5.154,1.024,4.123,.37)
      }
      slab(d,[0,(cap+15)*.5,8.134,cap-15,1.232],face-.14,face+.631,service,.337)
    }else{
      // Alpine posts expose a protected route for the service lift.
      const b=(cap+16)*.5
      box(cast,0,b,face+.347,18.622,cap-16,1.126)
      box(glass,0,b,face+.959,14.327,cap-18.629,.251)
      const n=Math.round((cap-17)/6)
      for(let j=0;j<n;j++)box(j%3===0?alum:lip,0,17.725+j*(cap-19)/n,face+1.265,17.658,.612,.797)
    }
  })
  for(const s of sides)beacon(d,15.882*s,h-.068,-14.127,.832)
  // Each of the two front posts sees the open sky over the approach.
  // The rear telescope looks away from the arriving craft.
  sentry(d,h)
  if(!mid)return
  for(const side of sides) {
    const u=side*(top-3.847)
    box(rib,u,h+.157,0,.693,.671,31.729)
    box(lip,u,h+1.546,0,.192,.221,31.491)
    for(let j=-4;j<=4;j++)box(zinc,u,h+.819,j*3.881,.173,1.58,.203)
  }
}

function wall(d:Yard,length:number,h:number,count:number,side:boolean){
  const {mid,box,ice,dry,service,spine,hull,lip}=d
  // The bearings step back where a glazed bridge from a freight wing
  // comes through below the slab. Neither has a plug in its corridor.
  box(cast,0,3.478,0,length,6.956,20.023)
  pad(d,0,0,length-.487,22.72,4.112,13.647,2.037,spine,1.267)
  pad(d,0,0,length-.323,17.987,12.663,h-15.493,2.139,hull,.918)
  pad(d,0,0,length-1.106,16.31,h-16.053,h-10.718,1.839,cast,.674)
  pad(d,0,0,length-.689,19.699,h-11.219,h-5.16,1.351,lip,.697)
  pad(d,0,0,length-1.284,18.69,h-5.331,h,.998,service,.521)
  const w=(length-(side?25:17))/count
  for(let i=0;i<count;i++){
    const x=w*(i-(count-1)*.5)
    station(d.g,x,0,0,0,()=>deflector(d,w,h,i,side))
    if(!mid)continue
    station(d.g,x,0,0,2,()=> {
      const k=ice?6:dry?4:3
      for(let j=0;j<k;j++){
        const l=14.271+(h-32.6)*j/k
        const b=14.271+(h-32.6)*(j+1)/k
        const panel=[0,(l+b)*.5,w-3.373,b-l-1.264,2.121] as const
        slab(d,[...panel],8.863,9.559,(i+j)%4===2?service:spine,.324)
        if(j===k-1)intake(d,0,(l+b)*.5,9.526,w*.677,(b-l)*.629,6)
        else box(lip,0,b-2.12,9.577,w-8.162,.39,.383)
      }
    })
  }
}

function deflector(d:Yard,w:number,h:number,i:number,side:boolean) {
  const {dry,ice,mid,fine,box,t,spine,hull,alum,lip,service,p,feature}=d
  const end=h-17.69
  const half=w*.5
  const sleeve=dry?8.616:ice?5.347:6.417
  const a=half-sleeve*.5
  const panel=w-sleeve-2.071
  const skin=ice?alum:dry?hull:spine
  slab(d,[-a, h*.49,sleeve-1.179,h*.956,1.612],8.164,14.337,skin,.732)
  slab(d,[0, h-20.663,panel,5.053,1.671],8.688,10.514,d.p.frame,.421)
  box(d.glass,0,h-13.378,8.352,panel-1.652,3.23,.594)
  if(dry) {
    const split=(i%3===1?3:2)
    for(let j=0;j<split;j++){
      const u=15.361+j*(h-39.767)/split,v=15.361+(j+1)*(h-39.767)/split
      const steel=j===0?service:skin
      slab(d,[0,(u+v)*.5,panel,v-u-1.327,2.46],8.934,12.728,steel,1.27,spine)
      if(!mid)continue
      for(const s of sides){
        const x=(panel*.5-3.179)*s
        box(lip,x,(u+v)*.5,12.836,1.237,v-u-6.712,.561)
        if(fine)for(let k=u+5.312;k<v-3;k+=5.13)screw(d,x,k,13.172,.298)
      }
      if(j===0)intake(d,0,u+(v-u)*.411,12.597,panel*.55,(v-u)*.321,8)
      if(j===split-1)box(i%2?feature:lip,0,v-5.921,12.83,panel*.631,1.266,.472)
    }
  }else if(ice){
    slab(d,[0,(h-9.4)*.5,panel,h-40.491,4.632],8.716,11.194,hull,1.109)
    const top=h-30
    const ducts=i%2?4:3
    const pitch=panel/(ducts+1)
    for(let j=0;j<ducts;j++){
      const x=(j-(ducts-1)*.5)*pitch
      slab(d,[x,(top+19)*.5,pitch*.632,top-19,1.68],11.092,13.444,spine,.797)
      if(!mid)continue
      box(zinc,x,(top+22)*.5,13.53,pitch*.286,top-26,.328)
      for(let k=25;k<top-2;k+=11.83)box(service,x,k,13.794,pitch*.296,.53,.29)
    }
  }else{
    // An exposed braced gallery behind tall blast fins. A single
    // horizontal service floor links every bay on the alpine return.
    const H=h-43.19
    slab(d,[0,H*.5+16.18,panel,H,1.79],8.761,9.778,p.frame,.393)
    box(d.sheen,0,h-32.212,9.819,panel-4.513,5.318,.426)
    const opening=panel*.373
    for(const s of sides){
      const x=s*opening
      box(lip,x,(h-19)*.5,10.614,2.441,h-49,3.34,.38)
      t.beam(hull,[x,16.044,11.917],[0,h-40,11.917],2.786,2.541)
    }
    if(mid)for(let j=0;j<3;j++)box(service,0,20.31+j*(h-64)/2,10.152,panel-1.02,.988,1.427)
  }
  if(!mid)return
  const y=h-21.416
  box(ink,0,y,10.55,panel*.812,2.336,.372)
  for(let j=-2;j<=2;j++){
    box(j===0&&i%3===1?signal:lip,j*panel*.136,y,10.777,panel*.112,1.173,.206)
    box(lip,j*panel*.157,h-13.501,8.767,.553,4.519,.619)
  }
  const u=-a
  for(let j=18.951;j<end-3;j+=13.661){
    box((i+Math.floor(j))%7===0?feature:weld,u,j,14.332,sleeve-3.05,6.291,.314)
    if(fine)for(const q of sides)screw(d,u,j+q*2.109,14.511,.255)
  }
  const raised=side||i%3!==2
  if(raised){
    pad(d,0,0,w*.687,13.66,h-.38,h+2.094,1.032,lip,.278)
    box(ink,0,h+2.113,0,w*.527,.237,9.594)
    const n=fine?13:7
    for(let j=0;j<n;j++)box(j%2?spine:service,(j-(n-1)*.5)*w*.477/n,h+2.248,0,.43,.262,8.933)
  }
  if(i%2)beacon(d,-a+1,h-.031,4.921,.481)
  if(!fine)return
  const x=panel*.25
  for(const q of sides){
    const p=x*q
    jamb(d,[p,h-8,4.129,2.472,.436],9.694,.698,.214,lip)
    box(ink,p,h-8,9.997,3.829,2.13,.422)
    box(d.dim,p,h-8,10.263,2.851,.314,.241)
  }
}
