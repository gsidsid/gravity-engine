import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Coating, type V, X, Y, Z } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'

const rim=metal.satin(0x999e97),seal=metal.elastic(0x242728)
const bar=metal.turned(0xa8aea7),ink=metal.carbon(0x263033),slip=metal.grit(0x4b5252)
const cream=metal.stripe(0xe1dfcc),amber=metal.stripe(0xe0a94c)
const red=metal.enamel(0x9b412a),iceBlue=metal.enamel(0x5c7078)

/** Flange-mounted edge containment. The public side has only two short
 * shoes returning the cut A1 check rails to the new parapet. */
export function portGuard(g:Works,theme:PortTheme,lod:number){
  const t=g.g,ice=theme==='ice',dry=theme==='badlands'
  const fine=lod===2,mid=lod>0
  const paint=dry?red:ice?iceBlue:metal.enamel(0x3b5b58)
  for(const s of [-1,1]){
    // Both barrier extrusions die inside the end pad, including the
    // underside ledge. The polymer nose is inboard of the solid wall.
    t.box(slip,[s*13.121,.803,11.034],[.544,1.846,1.474],mid?.081:0)
    t.box(seal,[s*13.127,1.984,10.967],[.459,.874,1.194],mid?.116:0)
    t.box(paint,[s*13.146,2.311,10.966],[.493,.25,1.127],mid?.052:0)
    for(const y of [.451,.798,1.147])
      t.box(y<.7?cream:amber,[s*13.123,y,11.762],[.463,.149,.064])
    if(mid){
      t.box(ink,[s*13.121,1.979,11.569],[.312,.341,.064],.031)
      t.box(amber,[s*13.121,1.997,11.601],[.191,.214,.033],.018)
      for(const a of [-1,1])t.pipe(rim,[s*12.963,.248,11.038+a*.44],[s*12.808,.248,11.038+a*.44],.063,8)
    }
  }
  function railing(s:number){
    const rear=s===0,a=rear?-15.741:-17.6345,b=rear?15.741:10.31
    const pt=(u:number,h:number,r=0):V=>rear?[u,h,-18.025+r]:[s*(15.526-r),h,u]
    const rail=(m:Coating,x:number,h:number,r:number,w:number,j:number,k:number,c=0)=>{
      t.box(m,pt(x,h,r),rear?[w,j,k]:[k,j,w],mid?c:0)
    }
    const centre=(a+b)*.5,span=b-a
    rail(slip,centre,.303,0,span,.606,.781,.084)
    rail(paint,centre,.598,0,span-.044,.162,.513,.035)
    rail(ink,centre,1.146,.177,span-.086,.227,.169,.039)
    rail(ice?rim:bar,centre,ice?1.993:1.756,.047,span-.106,.166,.224,.031)
    const n=rear?8:7
    for(let i=0;i<=n;i++){
      const u=a+.264+i*(span-.528)/n
      const h=ice?2.011:1.762
      rail(paint,u,(h+.565)/2,0,.146,h-.565,.215,.021)
      if(mid){
        rail(ink,u,.682,0,.394,.14,.436,.031)
        rail(i%3?cream:amber,u,1.241,.241,.421,.106,.106,.012)
        if(fine)for(const d of [-1,1])
          t.pipe(rim,pt(u+d*.129,.695,.117),pt(u+d*.129,.787,.117),.037,6)
      }
      if(i===n)continue
      const k=(span-.528)/n
      if(ice){
        // Staggered ice deflectors clear the outer sill drain.
        rail(iceBlue,u+k*.5,1.49,-.086,k-.077,.871,.083,.016)
        if(mid)rail(ink,u+k*.5,1.857,-.129,k-.124,.047,.052)
      }else if(dry&&mid){
        t.beam(slip,pt(u,.763,-.043),pt(u+k,1.658,-.043),.128,.119,.016)
      }else if(fine){
        rail(rim,u+k*.5,.367,.392,k-.635,.143,.103,.013)
      }
    }
  }
  for(const s of [-1,0,1])railing(s)
}

/** Sight datum for a pilot in the 9.90 m inbound lane. The 4.18 m
 * cassette faces +X and the exit panel faces the returning driver. */
export const directory={x:2.473,y:3.322,z:10.46}
export function portDirectory(g:Works,theme:PortTheme,lod:number){
  const ice=theme==='ice',dry=theme==='badlands',mid=lod>0,fine=lod===2
  const t=g.g
  const paint=dry?red:ice?iceBlue:metal.enamel(0x24635d)
  const glow=metal.optic(ice?0xffdbac:dry?0xffe0bf:0xc9efe2)
  const face=metal.carbon(0x1a2f32)
  const box=(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,r=0)=>
    t.box(m,[x,y,z],[w,h,d],mid?r:0)
  // A low cast plinth carries both the route blade and the power feed.
  t.loft(slip,[[.51,.089,2.819,.031],[.951,.089,3.243,.031],
    [9.511,.089,3.243,.031],[9.934,.089,2.817,.031]],[0,.089,0],[Z,Y,X])
  box(ink,.012,.209,5.198,5.624,.102,8.383,.047)
  box(paint,-.947,1.105,4.69,2.838,1.764,4.866,.128)
  box(ink,-.938,2.014,4.662,2.932,.147,4.907,.051)
  box(rim,-.926,2.114,4.653,2.879,.106,4.859,.019)
  if(ice){
    box(iceBlue,-.923,2.285,4.663,3.048,.266,4.896,.048)
    for(let j=0;j<3;j++)box(rim,-.919,2.426,3.091+j*1.572,2.982,.088,.141,.017)
  }else if(dry){
    for(let j=0;j<(mid?8:3);j++)
      box(ink,-.967,2.259,2.626+j*(mid?.58:1.973),2.378,.241,mid?.257:.654,.051)
  }else{
    for(const x of [-1.679,-.184])box(slip,x,2.221,4.572,1.238,.197,3.693,.056)
  }
  const {x,y,z}=directory
  for(const q of [7.213,9.024]){
    box(seal,1.863,.319,q,1.063,.194,.791,.062)
    box(rim,1.863,.473,q,.931,.176,.697,.044)
    box(paint,1.867,1.704,q,.364,2.411,.332,.046)
    box(rim,1.924,2.611,q,.628,.187,.391,.034)
    if(fine)for(const s of [-1,1])for(const a of [-1,1])
      t.pipe(ink,[1.863+s*.347,.506,q+a*.234],[1.863+s*.347,.612,q+a*.234],.054,7)
  }
  // The forward offset keeps the low-side legend visible over the
  // entry shoe and outside the line of the A1 shoulder light stands.
  box(rim,1.869,2.572,9.727,.396,.178,5.713,.033)
  t.beam(paint,[1.864,1.816,9.064],[1.864,2.576,11.626],.172,.227,.022)
  box(rim,1.974,3.181,z,.854,1.338,4.271,.107)
  box(ink,2.227,3.188,z,.405,1.263,4.14,.082)
  box(face,2.441,3.196,z,.062,1.172,4.07,.062)
  box(paint,2.107,3.836,z,.941,.134,4.323,.024)
  box(glow,2.519,3.786,z,.093,.064,3.87)
  const word=(text:string,k:number,h:number,w:number,v:number,col:Coating)=>
    castText(t,'flight',text,w,v,col,X,(a,b,d)=>[x+.002+d,h+b,k-a],0,col,true)
  word('EV',z+1.419,y-.135,.947,.476,glow)
  word('CHARGE',z-.462,y,2.32,.456,cream)
  if(mid)word('DC  01',z-.591,2.849,1.275,.217,glow)
  t.face([[x+.003,2.776,z+.829],[x+.003,3.65,z+.829],
    [x+.003,3.65,z+.772],[x+.003,2.776,z+.772]],amber,X)
  // The second board is deliberately lower, aimed across the island
  // at the car leaving the charging lane. Its mast keys into the skid.
  box(ink,-1.37,1.038,8.252,.421,1.654,.499,.068)
  box(rim,-1.349,1.848,8.239,.483,.313,.677,.051)
  box(paint,-1.439,2.074,8.238,.487,.846,2.497,.069)
  box(face,-1.693,2.073,8.238,.079,.719,2.397,.057)
  castText(t,'flight','EXIT',1.701,.441,cream,[-1,0,0],
    (u,v,d)=>[-1.736-d,2.076+v,8.239+u],0,cream,true)
  if(!mid)return
  for(const s of [-1,1]){
    const a=-.947+s*1.42
    for(let i=0;i<3;i++){
      const v=3.13+1.544*i
      box(ink,a,1.218,v,.09,1.232,1.402,.041)
      box(ice?rim:slip,a+s*.043,1.238,v,.055,1.154,1.32,.026)
      box(seal,a+s*.081,1.273,v+.483,.057,.249,.117,.013)
      if(fine)for(let j=0;j<6;j++)box(ink,a+s*.069,.815+j*.084,v-.112,.033,.036,.849)
    }
  }
  for(const x of [-2.688,2.721]){
    box(rim,x,.353,2.774,.304,.313,.447,.037)
    box(amber,x,.829,2.783,.181,.838,.243,.041)
    box(ink,x,1.054,2.781,.207,.169,.271,.034)
  }
}
