import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { V, Coating } from '../../vessel/geometry'
import { galleyHead } from './galleyHead'
import { merchant } from './shops'
import { signature } from './lettering'
import { finishes, edgeWear, datum } from './paint'

const rear:V=[0,0,-1], seal=metal.elastic(0x1c2121), rail=metal.satin(0x63584a)
const cotton=metal.grit(0xd6c5a7)
const pair=[-1,1]
// A roof exhaust blind, a stone grille and the laundry's roller shade
// occupy the old board seats. Use the surveyed wall as the bearing.
// These are working parts with no extra printed words or lamp sockets.
export function serviceHead(g:Works,theme:PortTheme,name:string,lod:number){
  const kitchen=name==='BROTH',steam=name==='STEAM PRESS'
  const hire=name==='TOOL HIRE'
  if(!kitchen&&!steam&&!hire&&name!=='BATHS')return
  const t=g.g,m=merchant(theme,name),{field,bead,wall}=finishes(m)
  const cold=theme==='ice',dry=theme==='badlands'
  const width=steam?6.723:kitchen?3.78:hire?8.228:3.531
  const c:V=steam?[0,3.703,-1.579]:kitchen?[0,4.177,-1.369]:hire?[0,3.921,-1.604]:[0,4.177,-2.004]
  const at=datum(c,rear)
  const box=(a:Coating,x:number,y:number,z:number,w:number,h:number,d:number)=>
    t.box(a,at(x,y,z),[w,h,d])
  if(kitchen&&theme!=='alpine')return galleyHead(g,m,lod)
  if(kitchen){
    // The flue on the opposite side exhausts here. The shadow slot
    // changes pitch with the filters and terminates at an access plate.
    const w=width-1.014
    box(wall,-.279,.03,.014,w+.114,.536,.081)
    box(seal,-.279,.011,.057,w,.418,.023)
    box(bead,-.279,.279,.047,w+.147,.056,.117)
    const count=dry?8:cold?4:6
    for(let i=0;i<count;i++){
      const pitch=.39/count
      box(i===0?bead:field,-.279,.211-(i+.5)*pitch,.076,w-.078,pitch*.54,.029)
    }
    for(const a of pair)box(rail,-.279+a*w*.29,.017,.084,.036,.441,.028)
    const x=1.401
    box(field,x,-.019,.012,.341,.339,.066)
    box(wall,x,.076,.053,.208,.044,.026)
    if(lod>1)edgeWear(t,m,(u,v,d)=>at(u-.279,v,d),rear,w-.064,.27,.1055)
  }else if(hire){
    // The pressed channel letters are individual cans, projecting from
    // the masonry between tool returns and trolley track. A smoke vent
    // and a real tool rail fill the rest of the clerestory.
    const side=dry?1:-1
    const x=side*(cold?1.47:dry?1.904:1.286)
    const run=dry?3.769:4.309
    const y=cold?.038:.072
    if(cold){
      box(field,x,y,.019,run+.293,.761,.086)
      box(rail,x,y+.402,.052,run+.524,.083,.132)
      for(const a of pair)box(bead,x+a*(run*.5+.143),y-.013,.054,.097,.807,.082)
    }else if(dry){
      // Stripped off the old corrugated red hoist housing, riveted
      // from the back. Keep the upper and lower folds visible.
      box(field,x,y,.012,run+.182,.789,.075)
      for(const a of pair){
        box(wall,x,y+a*.394,.075,run+.262,.059,.064)
        for(let i=-1;i<=1;i++)if(lod)
          t.pipe(rail,at(x+run*i*.452,y+a*.394,.098),at(x+run*i*.452,y+a*.394,.118),.018,8)
      }
    }else{
      // A short folded top channel. No extra rectangle behind the lettering.
      box(bead,x,y+.397,.039,run+.209,.076,.13)
      box(seal,x,y-.373,.022,run-.013,.036,.076)
    }
    signature(g,m,at(x,y,.103),run,cold?.639:dry?.613:.612,cold?.049:dry?.062:.111,lod,'signature',rear)
    const u=-side*(cold?2.456:dry?2.012:2.414)
    const w=dry?2.811:2.539
    box(seal,u,.131,.008,w,.497,.073)
    box(bead,u,.358,.047,w+.117,.128,.109)
    const count=cold?5:dry?12:8
    for(let i=0;i<count;i++){
      const pitch=(w-.099)/count
      box(i%4===0?bead:rail,u+pitch*(i+.5-count*.5),.073,.048,pitch*.483,.344,.078)
    }
    box(wall,u,-.248,.024,w+.134,.157,.102)
    if(lod)for(const a of pair){
      const k=u+a*w*.39
      box(rail,k,-.221,.051,.106,.279,.103)
      t.pipe(bead,at(k,-.226,.098),at(k,-.226,.125),.032,8)
    }
  }else if(steam){
    // Valance rolls between the two return cabinets. Suspend lengths
    // of folded duck with plated edges and a weighting bar at the hem.
    const sign=cold?1:-1
    const w=width*(dry?.542:.506),x=sign*1.928,r=cold?.071:.052
    t.pipe(wall,at(x-w*.5,.154,.038),at(x+w*.5,.154,.038),r,lod?12:6)
    for(const s of pair)box(bead,x+s*(w*.5-.05),.119,.024,.141,.264,.124)
    const count=cold?3:dry?6:4,step=(w-.27)/count
    for(let i=0;i<count;i++){
      const u=x+step*(i+.5-count*.5),h=.314+.032*Math.sin(i*1.857)
      box(i===0?field:wall,u,.15-h*.5,.067,step-.033,h,.022)
      box(bead,u,.15-h,.07,step-.046,.042,.036)
      if(lod)box(cotton,u,.175-h,.077,step-.102,.008,.009)
    }
    const u=-sign*2.072
    const h=cold?.618:dry?.503:.585
    box(wall,u,.107,.012,3.483,.452,.068)
    box(field,u,-.011,.048,3.254,h+.167,.044)
    // A textile hanging on two independent brass clasps, blind-stitched
    // hem below. A replacement dark roller is visible above the banner.
    t.pipe(bead,at(u-1.794,.356,.048),at(u+1.794,.356,.048),.05,lod?10:6)
    for(const a of pair){
      box(rail,u+a*1.556,.279,.041,.11,.189,.108)
      if(lod)t.pipe(bead,at(u+a*1.556,.241,.086),at(u+a*1.556,.241,.107),.028,8)
    }
    if(lod>1)edgeWear(t,m,(a,b,d)=>at(a+u,b,d),rear,2.949,-h*.5-.064,.07)
    signature(g,m,at(u,-.013,.094),2.788,h,.032,lod,dry?'signature':'name',rear,
      undefined,dry?cotton:undefined)
  }else{
    // Stone tiles over the warm entrance, black glass over the Frost
    // heat loop, or an open sand-coloured bronze grille in the dry city.
    const w=width-.182,s=cold?-1:1
    const side=cold?.652:dry?.858:.614
    const x=-s*(w-side)*.5,u=s*(side+.095)*.5
    box(wall,x,-.017,.011,side,.719,.086)
    box(seal,x,-.017,.056,side-.063,.622,.026)
    const count=cold?4:dry?7:5,pitch=(side-.081)/count
    for(let j=0;j<count;j++)box(bead,x+(j+.5-count*.5)*pitch,-.03,.074,pitch*.58,.541,.044)
    box(rail,x,.261,.054,side+.019,.047,.069)
    const l=w-side-.086
    if(dry){
      for(const a of pair)box(bead,u,a*.361,.027,l,.062,.112)
      signature(g,m,at(u,.021,.083),l-.214,.525,.091,lod,'name',rear)
    }else if(cold){
      box(seal,u,0,.008,l,.815,.062)
      box(field,u,0,.049,l-.053,.711,.041)
      box(bead,u,.39,.058,l+.052,.054,.084)
      signature(g,m,at(u,.013,.096),l-.257,.564,.033,lod,'name',rear)
    }else{
      // Thin mortared frieze, separate from the sign on the gate itself.
      box(field,u,-.021,.013,l,.727,.076)
      box(rail,u,-.373,.057,l+.126,.036,.07)
      signature(g,m,at(u,-.013,.078),l-.281,.503,.034,lod,'name',rear)
    }
  }
}
