import type { District } from '../../urban/strata/station'
import { X, Y, Z } from '../../vessel/geometry'
import { bench, brass, felt, gun, hands, iron, nickel, seal, steel } from './supportsKit.ts'
import { post } from './soffitPost.ts'

// The long girder runs uninterrupted between the portal columns.
// All sign hangers are behind the removable backing plate. At Forum
// the existing gallery drops below 7 m. The sign goes under that lip.
export function stationHall(b:District,z:number,h:number){
  const {p,ice,dry,concrete,glow}=b
  const {box,t,at,stud,fine}=bench(b.t,b.theme,b.name+' canopy',0,z,b.fine)
  const y=Math.min(6.354,h-1.194)
  box(b.iron,0,4.612,1.864,36.821,.792,3.982)
  box(p.frame,0,4.317,3.941,37.517,.416,.538)
  box(p.rib,0,4.952,3.056,36.413,.237,2.175)
  box(ice?p.flank:b.accent,0,y,4.596,29.426,2.157,1.308)
  box(b.iron,0,y-.007,5.294,28.427,1.794,.193)
  box(p.frame,0,y-.963,5.208,29.637,.204,.37)
  for(const s of hands){
    const x=s*16.347
    post(b,x,z+2.083,h,s,true,false)
    box(concrete,x,4.661,2.681,1.707,1.103,3.793)
    box(p.rib,x,4.328,4.478,1.819,.463,.681)
    const q=s*13.62
    t.beam(b.band,at(x,3.695,2.874),at(q,6.422,3.146),.462,.78)
    box(b.iron,q,5.539,3.525,.347,2.081,1.254)
    // Outside the type panel, a return over each column leads the
    // eye back to the structure and shields the hearing induction box.
    const edge=14.531*s
    box(p.frame,edge,y,5.263,.293,1.971,.267)
    if(!fine)continue
    box(p.rib,edge,y,5.366,.155,1.712,.113)
    for(const k of hands)stud(nickel,edge,y+k*.772,5.404,.043)
    box(gun,x,4.318,4.733,1.011,.331,.212)
    box(p.flank,x,4.327,4.833,.841,.244,.08)
    box(glow,x,4.323,4.877,.566,.096,.047)
    box(steel,q,5.884,3.316,.516,.254,1.536)
    box(p.rib,x,4.742,4.532,1.242,.383,.255)
    for(const k of hands)stud(steel,x+.394*k,4.689,4.647,.061)
  }
  for(const x of [-9,0,9]){
    // The spacing follows the cubicles, including the short centre
    // chamber. Each portal has its own glazing rail and overhead gear.
    box(b.bearing,x,5.321,3.577,2.407,1.121,.984)
    box(p.frame,x,4.154,.953,6.873,.234,1.251)
    if(ice){
      box(p.shell,x,4.214,2.475,7.863,.312,2.445)
      box(b.iron,x,4.106,2.924,6.762,.17,.832)
      if(fine){
        for(let j=0;j<4;j++)box(steel,x,4.031,2.647+.19*j,6.529,.089,.079)
        for(const k of hands){
          box(p.rib,x+k*3.594,4.175,2.803,.569,.376,1.767)
          box(glow,x+k*3.576,4.008,2.778,.181,.106,1.376)
        }
      }
    }else if(dry){
      box(p.rib,x,4.138,2.522,8.054,.263,.411)
      for(const k of hands){
        const q=x+k*2.676
        box(b.band,q,4.202,2.817,.32,.331,3.306)
        if(!fine)continue
        box(b.iron,q,4.098,2.811,.516,.181,3.137)
        box(glow,q,4.012,2.213,.127,.056,1.617)
        t.pipe(brass,at(q,4.412,4.201),at(q,4.412,4.536),.194,10)
        stud(gun,q,4.406,4.528,.098)
      }
      if(fine)for(let i=0;i<3;i++)
        box(i===2?steel:p.flank,x,4.159,1.688+.73*i,5.482,.147,.167)
    }else{
      box(concrete,x,4.182,2.472,7.928,.259,2.785)
      box(gun,x,4.069,2.292,3.551,.153,.721)
      if(fine){
        box(b.band,x,4.033,2.303,3.419,.166,.401)
        box(glow,x,3.967,2.29,3.133,.089,.217)
        for(const k of hands){
          const q=x+k*3.423
          box(p.rib,q,4.107,2.628,.321,.223,3.233)
          box(steel,q,4.284,4.135,.54,.41,.347)
          stud(brass,q,4.224,4.302,.077)
        }
      }
    }
    if(fine)for(const k of hands){
      const q=x+k*2.651
      box(p.frame,q,5.366,3.692,.348,1.063,.88)
      box(seal,q,5.219,4.062,.553,.147,.203)
      box(steel,q,5.332,4.061,.208,.216,.139)
    }
  }
  return y
}

// A deep setback distinguishes the service shutters from the public
// shops. The lighting shelf spans the full width of the clear opening.
// Freight roller and air-knife mechanisms are on opposite sides.
export function stationBay(b:District,s:number,k:number,start:number,w:number,z:number,h:number,service:boolean){
  const {ice,dry,p,band,glow}=b
  const x=s*(start+w*.5)
  const pier=s*(start+1.873)
  post(b,pier,z+2.267,h,s,false,service)
  const {box,t,at,stud,fine}=bench(b.t,b.theme,b.name+' '+k,x,z,b.fine)
  const run=w-.473,clear=w-3.241
  const mid=s*.803
  box(p.frame,0,4.691,.517,run,.724,1.421)
  // A working shutter terminates here, well below the occupied
  // gallery. Above the winding beam are the vent and service doors.
  // At the public counters the same opening is a glazed fanlight.
  const high=h-5.63,bandY=5.63+high*.5
  box(ice?p.rib:b.bearing,0,h-.161,.394,run-.078,.383,1.016)
  box(b.iron,0,5.389,.208,run-.092,.803,.628)
  if(service){
    box(ice?p.shell:dry?p.flank:b.bearing,mid,5.431,.675,clear+.61,.686,.827)
    for(const d of hands){
      const q=mid+d*(clear*.5-.074)
      box(p.frame,q,5.47,.891,.636,.89,.894)
      // End each drive jamb inside the header. Its foot stays at 5.50 m.
      box(dry?b.accent:band,q,bandY-.082,.277,.347,high+.096,.618)
      if(!fine)continue
      box(gun,q,5.437,1.331,.454,.583,.159)
      t.pipe(steel,at(q,5.483,1.368),at(q,5.483,1.478),.157,9)
      stud(d===s?brass:nickel,q,5.487,1.467,.089)
    }
    const n=Math.max(2,Math.round(clear/5.77))
    const gap=(clear-.789)/n
    for(let j=0;j<n;j++){
      const q=mid+(j+(1-n)*.5)*gap
      const hatch=ice||j===k%n
      box(hatch?p.rib:b.iron,q,bandY,.151,gap-.071,high-.14,.479)
      if(!fine)continue
      if(!hatch){
        for(let u=-1;u<=1;u++)
          box(steel,q,bandY+high*u*.161,.408,gap-.361,.097,.227)
      }else{
        box(p.frame,q,bandY-high*.144,.384,gap*.477,.182,.087)
        box(steel,q,bandY-high*.14,.43,gap*.356,.067,.074)
      }
    }
    if(fine){
      box(b.iron,mid,5.248,1.084,clear-.852,.105,.119)
      box(steel,mid,5.737,1.073,clear-.691,.097,.184)
    }
  }else{
    const n=Math.max(3,Math.ceil(clear/4.52))
    box(ice?b.concrete:p.flank,0,5.457,.554,run-.22,.301,.461)
    for(let j=0;j<=n;j++){
      const q=mid+(j/n-.5)*clear
      box(p.rib,q,bandY-.021,.22,.264,high+.159,.569)
      if(fine)box(b.accent,q,bandY,.481,.125,high-.193,.099)
    }
    if(dry||ice){
      const y=bandY-(ice?.206:.056)*high
      box(ice?b.concrete:p.frame,mid,y,.404,clear+.549,ice?.362:.164,ice?.677:1.136)
      if(fine)box(ice?p.rib:band,mid,y-.081,ice?.726:.946,clear+.384,.167,.138)
    }
  }
  box(service?band:p.rib,0,4.818,1.447,run-.147,.407,.861)
  box(b.iron,mid,4.429,1.347,clear+.627,.311,.763)
  box(p.dark,mid,4.334,1.813,clear+.492,.31,.254)
  if(ice){
    box(p.shell,mid,4.624,1.197,clear+.712,.523,1.12)
    box(b.bearing,mid,4.296,.837,clear+.499,.211,.764)
  }else if(!dry){
    box(b.bearing,mid,4.545,.677,clear+.613,.629,1.573)
    box(b.accent,mid,4.887,1.87,clear+.671,.106,.116)
  }
  if(!fine)return
  const half=clear*.5-.093
  for(const k of hands){
    const a=mid+k*half
    const q=mid+k*clear*.341
    box(p.frame,a,4.61,1.106,.232,.841,1.721)
    box(steel,a,4.327,1.917,.196,.201,.133)
    stud(nickel,a,4.33,1.969,.05)
    const span=service?clear*.248:clear*.31
    box(gun,q,4.334,1.908,span+.093,.195,.116)
    box(glow,q,4.331,1.964,span,.088,.057)
    if(ice){
      box(felt,q,4.226,1.094,span+.207,.146,.799)
      for(let j=0;j<4;j++)box(steel,q,4.156,.819+j*.17,span,.065,.071)
      box(p.flank,q,4.841,1.863,span+.144,.192,.132)
    }else if(dry){
      t.loft(p.flank,[
        [.209,.334,.167,0,4.452],[.936,.334,.167,0,4.452],
        [1.676,.179,.167,0,4.607],
      ],at(q,0,0),[Z,Y,X])
      box(b.accent,q,4.559,1.844,.378,.132,.239)
    }else{
      box(p.rib,q,4.294,.619,.262,.266,1.298)
      box(p.frame,q,4.551,1.546,.218,.634,.771)
      box(nickel,q,4.582,1.9,.147,.207,.091)
    }
  }
  if(dry){
    t.pipe(brass,at(mid-half,4.26,.621),at(mid+half,4.26,.621),.087,8)
    t.pipe(seal,at(mid-half,4.274,.878),at(mid+half,4.274,.878),.062,7)
    box(b.iron,mid,4.282,.796,.341,.271,.944)
  }
  if(service){
    const q=mid+s*(half-.617)
    box(p.frame,q,4.624,1.872,.608,.581,.173)
    t.pipe(iron,at(q,4.652,1.918),at(q,4.652,1.999),.188,9)
    stud(steel,q,4.649,1.996,.101)
  }else{
    box(b.iron,mid,4.807,1.883,clear*.279,.269,.129)
    for(let j=-1;j<=1;j++)
      box(j===0?b.accent:steel,mid+j*clear*.083,4.807,1.933,clear*.077,.138,.079)
  }
}

