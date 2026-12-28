import { core } from '../../headhouses/section'
import { metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { deck, rail, type Point } from '../transfer/folds.ts'
import { both, seal, edge, iron, nickel, copper, lamp, type Drawing } from './stock.ts'
import { layout } from './paving.ts'
import { baffles } from './baffles.ts'

const mint=metal.optic(0xb2dace),opal=metal.optic(0xd2cced),honey=metal.optic(0xefbd74)
const ceramic=metal.ceramic(0xbcb4a2),dark=metal.carbon(0x202428)
function lampPlan(d:Drawing) {
  const {h,pg,arc}=d
  return {
    offset:pg?17.68:arc?17.23:16.67,
    reach:pg?14.23:arc?19.44:12.85,
    fixed:h.soffit-(pg?7.17:arc?10.91:6.59),
    day:pg?mint:arc?opal:honey,
  }
}

// The existing columns are on the residential transfer grid. Two exposed
// milled rails hold the lift-off service face between the socket and head.
function columns(d:Drawing){
  const {h,g,pg,arc,mid,fine,post,box,face,rim,coat,neon}=d
  const {post:x,postR:r}=layout(d)
  const {floor:y,soffit:top}=h
  const foot=r+.33
  for(const s of both)for(const q of both){
    const u=s*x,z=q*(h.z-10.2)
    core(g,u,z,[
      [y-.141,foot,foot,.594,iron],[y+.51,foot,foot,.594,dark],
      [y+.847,foot,foot,.594,rim],[y+1.177,r,r,.402,edge],
      [top-4.154,r,r,.402,face],[top-3.771,r+.383,r+.383,.626,rim],
      [top-2.915,r+.383,r+.383,.626,iron],
      [top-2.669,r+.383,r+.383,.626,coat],[top+.169,r+.383,r+.383,.626,face],
    ])
    // Dark optical return on the inner face pointing across the berth.
    // The light height lines up with the hull of each individual article.
    const head=y+(pg?12.09:arc?16.4:9.82)
    post(seal,u-s*r,z,y+1.814,head,.207,r*1.091)
    post(neon,u-s*(r+.112),z,y+2.109,head-.39,.095,pg?.682:arc?.383:.921)
    post(edge,u+s*r,z,y+1.034,top-3.7,.221,.489)
    const m=pg?nickel:arc?ceramic:copper
    for(const k of both){
      const a=z+k*r
      if(pg){
        post(iron,u,a,y+1.128,top-3.843,.958,.302)
        post(m,u+.215*s,a+.156*k,y+1.56,top-4.543,.248,.176)
        box(mint,u-.17*s,y+5.098,a+.15*k,.226,6.871,.127)
      }else if(arc){
        post(m,u+s*.48,a,y+1.116,top-4.151,.298,.234)
        post(iron,u-s*.327,a,y+1.12,top-3.901,.67,.27)
        box(opal,u-.327*s,head-.726,a+.141*k,.537,1.117,.083)
      }else{
        post(dark,u,a,y+1.076,top-3.82,1.412,.286)
        for(const hand of both)post(m,u+.618*hand,a+k*.104,y+1.483,top-4.466,.196,.209)
        box(honey,u,y+3.613,a+.145*k,.748,3.957,.118)
      }
      if(!mid)continue
      const n=pg?4:arc?6:3
      for(let j=0;j<n;j++){
        const at=y+(pg?9.636:arc?4.143:7.851)+j*(pg?1.399:arc?1.125:.717)
        box(j===0?lamp:edge,u,at,a+.153*k,r*1.035,.174,.224,.024)
        if(fine)for(const hand of both)
          box(dark,u+hand*r*.426,at,a+.267*k,.081,.082,.057,.011)
      }
    }
  }
}

// Recessed strip optics hung from the transfer soffit. The mitred web and
// trough continue around bends. The lens and ceramic reflector stop inside
// both end caps. Each channel is a closed solid with a separate underside.
function tracks(d:Drawing){
  const {g,h,pg,arc,mid,fine,post,box,face,rim}=d
  const {offset:r,reach,day,fixed}=lampPlan(d)
  const {bay,instrumentZ,loungeZ}=layout(d)
  const f=deck(g)
  function track(path:Point[],width:number,bottom:number,bulb:Coating){
    const route=path.map(([x,z]):Point=>[x,-z])
    rail(f,route,width,bottom,bottom+.825,iron,face,rim)
    function inset(t:number){
      const a=route.slice()
      for(const i of [0,a.length-1]){
        const [x,z]=a[i],[u,v]=a[i?i-1:1]
        const k=t/Math.hypot(u-x,v-z)
        a[i]=[x+k*(u-x),z+k*(v-z)]
      }
      return a
    }
    rail(f,inset(.39),width*.797,bottom-.212,bottom+.071,dark,seal,dark)
    rail(f,inset(.623),width*.502,bottom-.301,bottom-.161,edge,bulb,bulb)
  }
  function stay(x:number,z:number,bottom:number){
    post(iron,x,z,bottom+.425,h.soffit+.117,.319,.361)
    if(!mid)return
    box(rim,x,bottom+.991,z,.774,.493,.779,.073)
    box(dark,x,h.soffit-.249,z,.782,.706,.804,.064)
    if(fine)post(nickel,x+.144,z-.162,bottom+1.145,h.soffit-.483,.128,.113,.019)
  }
  for(const s of both){
    const route:Point[]=pg?
      [[s*(r-3.891),-reach-3.891],[s*r,-reach],[s*r,reach],[s*(r-3.891),reach+3.891]]:
      arc? [[-reach-3.87,s*(r-3.87)],[-reach,s*r],[reach,s*r],[reach+3.87,s*(r-3.87)]]:
      [[-22.162,s*2.12],[-22.162,s*(r-9.312)],[-12.85,s*r],
        [12.85,s*r],[22.162,s*(r-9.312)],[22.162,s*2.12]]
    track(route,pg?1.938:arc?1.643:2.782,fixed,day)
    const anchor=(v:number):Point=>pg?[s*r,v]:[v,s*r]
    for(const q of both){
      const [x,z]=anchor(q*(reach-1.481))
      stay(x,z,fixed)
      if(!pg&&!arc)stay(q*22.162,s*4.794,fixed)
    }
    // Removable louvres constrain spill at the near ends. Their edges
    // remain proud of the optics and continue onto the anodised web.
    const n=mid?6:3
    for(let j=-n;j<=n;j++){
      const [x,z]=anchor((reach-.623)*j/n)
      const span=pg?2.19:arc?1.946:3.058
      box(j===0?nickel:iron,x,fixed-.17,z,pg?span:.194,.415,pg?.194:span,.033)
      if(fine)box(edge,x,fixed-.341,z,pg?span-.218:.137,.149,pg?.137:span-.218,.026)
    }
    // Independent sidelight over the component cutaway and the lounge.
    // A single glass-sided lightbox remains above their tallest elements.
    const u=s*bay,v=s<0?instrumentZ:loungeZ
    const low=fixed+(s<0?-.964:.893),w=s<0?8.774:7.671
    const side=pg?-1.277:arc?3.868:-2.143
    const run:Point[]=pg?[[u-w,v+side+3],[u-w,v+side],[u+w,v+side],[u+w,v+side+3]]:
      arc?[[u-w,v+side-2.48],[u-w+2.48,v+side],[u+w,v+side]]:
      [[u-w,v+side+3.061],[u-w+3.061,v+side],[u+w-3.061,v+side],[u+w,v+side+3.061]]
    track(run,s<0?1.812:1.21,low,s<0?day:lamp)
    for(const q of both){
      const x=u+q*(w-3.495)
      stay(x,v+side,low)
      if(mid)box(rim,x,low-.022,v+side,.244,.742,s<0?2.03:1.403,.037)
    }
  }
}

export function luminaires(d:Drawing){
  columns(d)
  tracks(d)
}
// Bake one scalar for the established gallery material. Work on the
// finished positions and normals after station(), in the hall's own frame.
// The bright vertical key is the nearest point on each trough and the
// secondary kick comes up from the line of lights around the berth.
// No per-exhibit shader, lights or extra screen passes are needed.
export function exposure(d:Drawing,first:number,zone:'floor'|'structure'|'article'|'cutaway'|'lounge'){
  const {t,h,pg,arc}=d
  const {pos,norm,uv,finish,tint}=t.content()
  const {bay,instrumentZ,loungeZ,x:half,z:depth}=layout(d)
  const {fixed,offset:distance,reach}=lampPlan(d)
  const code=pg?43:arc?44:45
  const article=zone==='article', wing=zone==='cutaway'||zone==='lounge',floor=zone==='floor'
  const chamber=article?baffles(d,first,fixed,distance,reach):undefined
  const localX=wing?(zone==='lounge'?bay:-bay):0
  const localZ=wing?(zone==='lounge'?loungeZ:instrumentZ):0
  const wick=pg?-1.277:arc?3.868:-2.143
  for(let i=first,n=pos.length/3;i<n;i++){
    const k=i*2,j=i*3,c=i*4,m=finish[k+1]
    if(uv[k]>-.5||uv[k+1]<-1.01||m===70)continue
    const x=pos[j]-localX,y=pos[j+1]-h.floor,z=pos[j+2]-localZ
    const nx=norm[j],up=norm[j+1],nz=norm[j+2]
    const metric=uv[k+1]>4&&uv[k+1]<7
    if(chamber){
      if(metric&&m===68&&Math.abs(up)<.72)continue
      // One negative-V slot, divided in thirds for the three lamp banks.
      // Keep U and the authored pigmented stock and roughness intact.
      const light=chamber(x,y,z,nx,up,nz,m)
      uv[k+1]=-51-(code-43+.056+.906*light)/3
      continue
    }
    let key=.181,paint=1
    if(wing){
      const u=z,v=x,nu=nz,nv=nx
      const height=fixed-pos[j+1]-(zone==='lounge'?-.592:1.265)
      const end=7.18
      const dv=Math.max(-end,Math.min(v,end))-v
      let light=0
      for(const s of both){
        const delta=(s<0?wick:-7.462)-u
        const dot=(delta*nu+height*up+dv*nv)/Math.sqrt(Math.max(1,delta*delta+height*height+dv*dv))
        light+=Math.max(0,dot)*(s<0?.451:.529)
        const arm=9.14*s-u
        const side=arm*nu+(1.191-y)*up+dv*nv
        const r=arm*arm+(1.191-y)*(1.191-y)+dv*dv
        light+=Math.max(0,side)*.53/Math.sqrt(Math.max(1,r))/(1+r/157)
      }
      // A soft photographic edge on the exposed cheeks. Leave bare
      // seals, dark glazing and the shadows between plates unpolished.
      const rim=Math.min(1,Math.abs(nv)*.628+Math.max(0,nu)*.291)
      const shadow=Math.max(0,1-y*.39)
      key=.194+.771*light+.328*rim-.158*shadow
      const dark=m===67||m===71,lit=m===65||m===66
      const max=Math.max(tint[c],tint[c+1],tint[c+2])
      const lift=(1-max)*(dark?.071:lit?.451:.336)
      paint=.919+lift*(.47+light+.33*rim)+.078*rim-.23*shadow
      if(m===64)paint*=.944
      if(dark)key*=.49
    }else if(floor){
      const a=Math.abs(x),b=Math.abs(z)
      const well=a<half&&b<depth
      const offset=well?Math.abs((pg?a:b)-(pg?15.286:15.981)):
        Math.max(0,Math.abs(a-bay)-9)+Math.abs(z-(x<0?instrumentZ:loungeZ))
      const source=1/(1+.082*offset*offset)
      const shade=well?Math.max(0,1-Math.max(a/half,b/depth)):0
      paint=.871+.192*source-.409*shade
      key=(well?.218:.164)+.389*source+.157*Math.max(0,up)-.341*shade
      if(y<.031){paint*=.672;key*=.48}
    }else{
      const shoulder=Math.max(0,1-Math.abs(pos[j+1]-fixed)*.102)
      key=.183+.242*shoulder+.127*Math.max(0,-up)
    }
    if(paint!==1)for(let k=0;k<3;k++)tint[c+k]=Math.min(.974,tint[c+k]*paint)
    // Retain the authored metric grime, ribbing and grain coordinates on
    // the broad aisle beds, steel columns and vertical pressure hulls.
    // An entire flat always has the same coating and geometric normal.
    if(metric&&!wing&&(zone==='structure'||m===74||m===68))continue
    uv[k+1]=-code-Math.max(.052,Math.min(.968,key))
  }
}
