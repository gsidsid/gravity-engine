import type { Works } from '../../port/kit'
import { metal, press } from '../../port/metalwork'
import { web } from '../../headhouses/section'
import { Z, type Coating, type V } from '../../vessel/geometry'
import { impression, signature, type Treatment } from './lettering'
import { datum, finishes } from './paint'
import type { Merchant } from './shops'

const oxide=metal.satin(0x373631),frame=metal.carbon(0x24292a)
const boot=metal.elastic(0x1b2021),tin=metal.turned(0xb1b0a4),felt=metal.grit(0x262b2c)
const bronze=metal.satin(0x95734c),porcelain=metal.ceramic(0xe9dfc7)
const glass=metal.glass(0x1a303c),phosphor=metal.optic(0x97ddc1),cream=metal.optic(0xffd89a)
const pair=[-1,1] as const

// An overhang is a lease improvement. The business chooses both its span
// and its construction. Leave the existing jambs and threshold in place.
function contractor(m:Merchant) {
  switch(m.business){
    case 'medical': case 'dispensary': case 'spa': return 'lightwell'
    case 'sound': case 'theatre': case 'optics': return 'marquee'
    case 'news': case 'bindery': case 'keys': return 'folio'
    case 'bank': case 'mill': return 'masonry'
    case 'loom': case 'textile': case 'produce': case 'loaf': return 'sail'
    case 'tea': case 'nursery': return 'glashouse'
    case 'coffee': case 'dining': case 'galley': return 'grill'
    case 'courier': case 'supply': return 'manifest'
    default: return 'channel'
  }
}

function contract(m:Merchant,w:number,hand:number) {
  const style=contractor(m)
  const sign:Treatment=style==='manifest'||style==='folio'&&hand>0?'seal':
    style==='masonry'||style==='lightwell'||style==='grill'||style==='sail'?'signature':'name'
  const height=style==='manifest'?.773:style==='folio'?.646:style==='marquee'?.619:
    style==='channel'?.694:style==='sail'?.477:style==='lightwell'?.586:.493
  const limit=Math.max(.66,Math.min(w-1.556,w*(style==='masonry'?.502:style==='folio'?.443:.668)))
  const line=impression(m,limit,height,sign)
  const run=line.width+(style==='masonry'?.985:style==='manifest'?.516:style==='sail'?.437:.623)
  const free=(w-run)*.5-.284
  const offset=hand*free*(style==='folio'?.841:style==='manifest'?.795:
    style==='sail'?-.351:style==='channel'?.411:style==='glashouse'?-.208:style==='grill'?.69:0)
  return {style,sign,height,line,limit,run,offset}
}

// Front surfaces sit inside the 2.85 m setback, including pressure
// plates, standoff keys, type and the rolled return on the shop blind.
// The sign can be tested independently against its mounting plane.
export function faceplate(g:Works,m:Merchant,c:V,w:number,hand:number,lod:number){
  const {style,sign,height,line,limit,run,offset:x}=contract(m,w,hand)
  const {field,leaf,bead,letter,wall,rim}=finishes(m)
  const near=lod>0,t=g.g,at=datum(c,Z),r=run*.5
  const bar=(coat:Coating,u:number,v:number,d:number,a:number,b:number,e:number,q=0)=>
    t.box(coat,at(x+u,v,d),[a,b,e],near?q:0)
  const type=(z:number,key:number,paint=letter,accent=leaf,y=0)=>
    signature(g,m,at(x,y,z),limit,height,key,lod,sign,Z,paint,accent)
  const stud=(u:number,y:number,z:number)=>{
    if(!near)return
    t.pipe(tin,at(x+u,y,z-.02),at(x+u,y,z+.008),.022,10)
    t.pipe(boot,at(x+u,y,z+.005),at(x+u,y,z+.012),.011,6)
  }
  // A folded planar stamping. Each outline is convex. The face and
  // returns share actual corner positions so the rake camera sees depth.
  const stamp=(skin:Coating,edge:Coating,back:number,front:number,p:[number,number][])=>{
    const a=p.map(([u,v])=>at(x+u,v,back)), b=p.map(([u,v])=>at(x+u,v,front))
    t.face(a,edge,[0,0,-1])
    t.face(b,skin,Z)
    for(let i=0;i<p.length;i++){
      const j=(i+1)%p.length
      const v=p[j][1]-p[i][1],u=p[i][0]-p[j][0]
      t.face([a[i],a[j],b[j],b[i]],edge,[v,u,0])
    }
  }

  if(style==='sail'){
    // The drop is cut on the bias. Eyelets hang from a projecting rod
    // and the two corners have different length leather end stays.
    const dy=m.business==='textile'?.177:.073
    stamp(field,wall,-.011,.035,[[-r,-.429],[r,-.422+dy],[r,.392],[-r,.392]])
    t.pipe(bead,at(x-r-.102,.379,.031),at(x+r+.057,.379,.031),.041,near?12:6)
    t.beam(bead,at(x-r+.009,-.4,.037),at(x+r-.012,-.393+dy,.037),.025,.034)
    if(near)for(const s of pair){
      bar(wall,s*(r-.061),.29,.041,.079,.196,.041,.007)
      stud(s*(r-.061),.25,.059)
    }
    type(.054,.025,leaf,rim,.027)
  }else if(style==='lightwell'){
    // A raised inspection-glass edge surrounds the white enamel seed.
    // Only the token and the line below the name remain lit overnight.
    const a=line.sealCentre
    const body=run-line.seal-.16
    const right=r-.023
    const u=right-body*.5
    bar(frame,0,.019,.004,run-.083,.451,.051)
    bar(field,u,.024,.043,body,.759,.068,.036)
    const h=line.seal+.147
    press(t,wall,at(x+a,.003,0),[[-.009,h,h,.13],[.061,h,h,.13],[.081,h-.044,h-.044,.11,bead]],near?5:2,true)
    bar(phosphor,u,-.316,.083,body-.159,.017,.017)
    if(near)for(const s of pair)stud(u+s*(body*.5-.061),.331,.076)
    type(.109,.054,porcelain,rim)
  }else if(style==='marquee'){
    // Open channel letters in front of the ribbed acoustic cavity.
    // The gaps stay dark even under full day lighting.
    bar(felt,0,.009,.006,run,.808,.053)
    if(near)for(let j=0;j<9;j++)bar(oxide,0,-.335+.087*j,.042,run-.098,.023,.033)
    for(const s of pair){
      bar(bead,0,s*.416,.051,run+.187,.076,.139,.016)
      bar(rim,0,s*.412,.121,run-.017,.016,.018)
    }
    type(.136,.114,letter,rim)
  }else if(style==='masonry'){
    // A cast frieze with leaded brass letters and a hand-finished lower edge.
    // The die runs into the bed, rather than resting on its outer skin.
    const battered=m.business==='mill'
    stamp(battered?metal.grit(m.ground):field,bead,-.015,.073,
       [[-r+.243,-.415],[r-.047,-.415],[r,-.363],[r,.39],[-r,.39],[-r,-.198]])
    bar(bronze,.074,-.369,.078,run-.483,.027,.027)
    if(near)for(const s of pair){
      bar(wall,s*(r-.138),.068,.094,.095,.416,.061,.009)
      stud(s*(r-.138),.19,.124)
      stud(s*(r-.138),-.058,.124)
    }
    type(.116,.059,leaf,letter)
  }else if(style==='folio'){
    // Folded zinc pocket over separate enamel leaves. The projecting
    // lower leaf is held by two screwed tabs at its binding.
    bar(wall,-.083,.037,-.009,run,.851,.069)
    bar(bead,-.046,.014,.038,run-.041,.852,.036)
    bar(field,.028,-.039,.065,run-.055,.842,.044,.019)
    bar(bronze,-r+.095,-.037,.092,.061,.781,.029)
    for(const y of [-.29,.19])stud(-r+.095,y,.109)
    type(.103,.026,sign==='seal'?porcelain:letter,rim,-.023)
  }else if(style==='glashouse'){
    // Etched light, supported at the corners. The wall can be seen
    // between the pads and outer bead when viewed along the arcade.
    bar(glass,0,.012,.037,run,.733,.051)
    for(const s of pair){
      bar(bead,s*(r-.085),.024,.031,.088,.859,.119,.012)
      stud(s*(r-.085),-.252,.089)
    }
    bar(field,0,.301,.064,run-.193,.043,.033)
    type(.084,.031,leaf,rim,-.027)
  }else if(style==='grill'){
    // Wedge cut heat shield on a steel armature with a narrow ruby edge.
    stamp(field,frame,-.012,.051,[[-r,-.402],[r-.26,-.402],[r,-.126],[r,.391],[-r,.391]])
    bar(bead,-.12,-.365,.059,run-.348,.052,.058)
    bar(cream,-.16,-.34,.084,run-.477,.017,.021)
    if(near)for(const s of pair)stud(s*(r-.115),.288,.052)
    type(.088,.054,letter,leaf,.022)
  }else if(style==='manifest'){
    // Counterweighted triangular direction vane. A small public
    // carrier uses a single emblem here, no repeat of a route label.
    stamp(field,wall,-.013,.062,[[-r,-.491],[r-.243,-.491],[r,0],[r-.243,.491],[-r,.491]])
    bar(bead,-r+.054,0,.068,.054,.883,.038)
    type(.091,.048,rim,rim)
    if(near)for(const s of pair)stud(-r+.054,s*.348,.085)
  }else{
    // Separate channel letters pass through their mounting cleats.
    // There is no continuous white plastic face between the letters.
    for(const s of pair){
      bar(frame,0,s*.183,.008,run-.065,.118,.084)
      bar(bead,s*(r-.064),0,.031,.098,.772,.111,.019)
      stud(s*(r-.064),.281,.093)
      stud(s*(r-.064),-.281,.093)
    }
    type(.124,.137,letter,leaf)
  }
}

// The signs above carry their own light and shape. Below, the carrying
// section runs from the existing glass head all the way to that sign.
// Keep support positions and silhouette unchanged between street drawings.
export function arcade(g:Works,m:Merchant,origin:V,w:number,hand:number,lod:number){
  const {style,run,offset:x}=contract(m,w,hand)
  const {field,bead,wall,rim}=finishes(m)
  const hot=m.theme==='badlands',cold=m.theme==='ice',near=lod>0
  const reach=hot?2.462:cold?1.637:2.043
  const edge=reach-(style==='folio'?.286:style==='lightwell'?.085:style==='manifest'?.112:0)
  const t=g.g,at=datum(origin,Z),half=w*.5
  const box=(coat:Coating,u:number,y:number,d:number,a:number,b:number,e:number,k=0)=>
    t.box(coat,at(u,y,d),[a,b,e],near?k:0)
  const hanger=(u:number,y:number,z:number,v:number,d:number,b:number,k:Coating)=>
    t.beam(k,at(u,y,z),at(u,v,d),b,b*.81,near?b*.12:0)
  const shoe=(a:number,top:number,z:number)=>{
    if(!near)return
    box(frame,a,3.236,.619,.19,.67,.804,.021)
    hanger(a,3.054,.923,top,z,.107,bead)
    box(oxide,a,3.095,.994,.215,.196,.125,.017)
    t.pipe(tin,at(a,3.084,1.035),at(a,3.084,1.079),.039,8)
  }
  const slat=(lo:number,hi:number,y:number,z:number,angle:[number,number],count:number,color:Coating)=>{
    if(!near)return
    const sep=(hi-lo)/count
    for(let i=0;i<count;i++){
      const a=lo+sep*(i+.5)
      hanger(a,y,z,y+angle[0],z+angle[1],Math.min(.069,.72*sep),color)
    }
  }
  // A masonry head under a pale wash, an enamel carrier under glass.
  // In both cases it is the projecting billet which holds the inscription.
  if(style==='masonry'||style==='lightwell'){
    const doctor=style==='lightwell',h=doctor?3.996:4.084
    const u=doctor?.44*w:Math.min(.488*w,run*.5+.52)
    box(doctor?porcelain:metal.grit(0x6c6b61),0,4.207,edge*.44,u*2,.815,edge*.815,.071)
    box(doctor?wall:bronze,0,h,edge-.167,u*2+.068,.928,.334,.035)
    box(doctor?rim:cream,0,3.636,edge-.328,u*2-.414,.037,.085)
    for(const s of pair){
      const a=s*(u-.121)
      if(doctor)box(glass,a,3.672,edge*.554,.223,.121,edge*.887,.027)
      else box(frame,a,3.749,edge*.48,.316,.334,edge*.851,.031)
      if(near){
        box(tin,a,4.483,edge-.103,.131,.138,.274,.014)
        if(doctor){
          const b=s*(run*.5+.471)
          if(b*s<u-.239)for(let k=0;k<3;k++)
            box(k?bead:phosphor,b,4.147-k*.092,edge+.008,.273-k*.064,.022,.028)
        }
      }
    }
    faceplate(g,m,at(0,h,edge),w,hand,lod)
    return
  }
  if(style==='sail'||style==='glashouse'){
    // Tensioned cover on a pitched run of rafters. The row of shallow,
    // separate spans leaves a real negative space between neighbouring
    // signs. The plant nursery uses translucent lights in narrow bays.
    const panes=style==='glashouse'
    const pitchCount=panes?(cold?6:5):m.business==='textile'?3:4
    const length=w-(panes?.289:.192),pitch=length/pitchCount
    const slope=panes?.291:hot?.36:.449
    const start=panes?4.606:4.73, low=start-slope
    const pz=edge-.182
    box(frame,0,start,.215,length+.052,.192,.381,.034)
    box(bead,0,low,pz,length+.117,.132,.171,.025)
    for(let i=0;i<pitchCount;i++){
      const a=(i+.5)*pitch-length*.5
      const fabric=panes?glass:i%2&&m.business==='produce'?wall:field
      const small=panes?.079:.049
      const section=(x:number,startY:number,endY:number,width:number)=>{
        web(g,fabric,origin[0]+x,width,[
          [origin[1]+startY,origin[2]+.234],[origin[1]+endY,origin[2]+pz+.031],
          [origin[1]+endY+small,origin[2]+pz+.031],[origin[1]+startY+small,origin[2]+.234]])
      }
      section(a,start,low,pitch-.025)
      if(!panes&&near){
        const valance=m.business==='textile'?.284:.197
        box(fabric,a,low-.122,pz,pitch-.052,valance,.039)
        box(wall,a,low-.122-valance*.5,pz+.011,pitch-.051,.027,.051)
      }
      if(i===0||near)hanger(a-pitch/2,start-.026,.228,low,pz,.081,bead)
    }
    hanger(length/2,start-.026,.228,low,pz,.081,bead)
    for(const s of pair){
      const a=x+s*run*.378
      hanger(a,low+.037,pz,3.919,edge-.058,.064,oxide)
      shoe(s*(half-.672),low,pz)
    }
    box(frame,x,panes?3.927:3.894,edge-.089,run+.072,panes?.722:.471,.178,.024)
    faceplate(g,m,at(0,panes?3.927:3.894,edge),w,hand,lod)
    if(near)box(panes?phosphor:cream,0,start-.109,.421,length-.58,.062,.094,.012)
    return
  }

  if(style==='marquee'){
    const radius=Math.min(half-.157,run*.5+.891)
    // The tuner projects past a narrow pair of inverted steps. Empty
    // end pockets carry a grille or a small bank of phosphor bars.
    box(frame,0,4.35,edge*.468,radius*2-.237,.464,edge*.91,.048)
    box(oxide,0,3.736,edge*.457,radius*2,.318,edge*.9,.023)
    box(felt,0,4.011,edge-.115,radius*2-.104,.852,.23)
    for(const s of pair){
      const a=s*(radius-.097)
      box(field,a,3.997,edge-.191,.19,.857,.461,.038)
      box(bead,0,4.003+s*.46,edge-.188,radius*2+.168,.103,.46,.018)
      box(rim,0,4.003+s*.459,edge+.045,radius*2+.072,.034,.036)
      shoe(s*(radius-.29),3.693,edge*.693)
      if(near)for(let j=0;j<6;j++){
        const gap=(radius-run*.5-.397)/6
        if(gap<.025)break
        const high=.108+.321*Math.sin(Math.PI*(j+.5)/6)
        box(j%3?rim:bead,s*(run*.5+.155+gap*(j+.5)),4.017,edge+.016,
          .56*gap,high*(.59+.38*Math.cos(j*2.7)),.061,.005)
      }
    }
    if(near)slat(-radius+.3,radius-.3,3.573,.257,[0,edge*.712],18,tin)
    faceplate(g,m,at(0,4.011,edge),w,hand,lod)
    return
  }

  if(style==='folio'||style==='manifest'){
    // The binding or delivery vane sits at one end. Below the long
    // horizontal ledge is the collection window, not a second name.
    const paper=style==='folio'
    const y=paper?3.917:4.067
    box(frame,0,4.349,edge*.457,w-.194,.163,edge*.893,.029)
    box(paper?bronze:field,0,4.297,edge-.177,w-.229,.147,.254,.016)
    box(oxide,x,y,edge-.163,run+.048,.781,.326,.014)
    const u=(w-run-.98)*.5
    if(u>.226){
      const center=-hand*(half-.342-u)
      box(boot,center,4.04,edge-.203,2*u,.519,.187)
      if(paper){
        // A bank of journal spines are keyed along a dark back rail.
        const n=near?Math.ceil(2*u/.18):5
        for(let k=0;k<n;k++){
          const h=.271+.127*Math.cos(.6*k+2.3)
          box(k%6===2?rim:k%2?bead:wall,center-u+(k+.5)*2*u/n,3.868+h*.5,
            edge-.098,Math.min(.073,u/n),h,.062)
        }
      }else{
        for(let j=0;j<(near?5:2);j++)
          box(j===1?rim:bead,center,3.924+j*.069,edge-.094,2*u-.083,.036,.061)
      }
    }
    for(const s of pair)shoe(s*(half-.689),4.317,edge-.251)
    faceplate(g,m,at(0,y,edge),w,hand,lod)
    return
  }
  const hotbox=style==='grill'
  const y=hotbox?3.929:4.029
  // Vented kitchen hood or roller-door rail. The hollow soffit exposes
  // an extract duct and two folded coolant lines. The return casts a
  // distinct shadow on the shutter or the counter below it.
  box(frame,0,4.414,.331,w-.218,.514,.607,.036)
  box(hotbox?bead:wall,0,4.379,edge*.511,w-.14,.208,edge*.841,.019)
  box(hotbox?oxide:frame,0,y,edge-.112,w-.31,.522,.224,.029)
  box(felt,x,y,edge-.019,run+.103,.779,.046)
  for(const s of pair){
    const a=s*(half-.405)
    box(wall,a,4.236,edge*.516,.276,.374,edge*.911,.036)
    shoe(s*(half-.674),4.158,edge-.32)
    if(near){
      box(bead,a,4.107,edge-.119,.193,.56,.287,.021)
      t.pipe(tin,at(a,4.039,edge-.016),at(a,4.039,edge+.071),.054,10)
      const q=s*(half-.831)
      t.pipe(oxide,at(q,4.055,.338),at(q,4.055,edge-.147),.142,16)
      t.pipe(bead,at(q,4.055,edge-.421),at(q,4.055,edge-.341),.166,16)
    }
  }
  if(near){
    slat(-half+1.193,half-1.193,4.264,.462,[0,edge-.713],hotbox?19:7,hotbox?bead:oxide)
    box(hotbox?cream:rim,0,y-.261,edge-.197,w*.581,.04,.092)
  }
  faceplate(g,m,at(0,y,edge),w,hand,lod)
}
