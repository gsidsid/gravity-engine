import { type Coating, type V } from '../../vessel/geometry'
import { setLine, type Standard } from '../letterpress/measure'
import type { Stand } from './merchStand'

export type Sheet=(u:number,v:number,d:number)=>V
type Point=[x:number,y:number]
const black=0x0a1018,bone=0xdbc9a6,bronze=0xc0975e

// The printer's stock is matte on both film sheets and jacket spines.
// Interpolate the dyes across the paper. Keep the paper's substrate
// constant, including when the ink passes from near black to cream.
function plate(q:Stand,width:number,height:number,normal:V,sheet:Sheet){
  const {t}=q
  const dot=(x:number,y:number,d:number,rgb:number)=>
    t.vertex(sheet((x-.5)*width,(y-.5)*height,d),normal,[rgb,.758,74],-2,-1)
  function tri(a:number,b:number,c:number,points:Point[],first:number){
    const [x,y]=points[a],[u,v]=points[b],[s,r]=points[c]
    if((u-x)*(r-y)>(v-y)*(s-x))t.idx.push(first+a,first+c,first+b)
    else t.idx.push(first+a,first+b,first+c)
  }
  function ink(d:number,colour:number|number[],...points:Point[]){
    const first=t.pos.length/3
    for(let i=0;i<points.length;i++){
      const [x,y]=points[i]
      dot(x,y,d,typeof colour==='number'?colour:colour[i])
      if(i>1)tri(0,i-1,i,points,first)
    }
  }
  const rect=(d:number,m:number,x:number,y:number,w:number,h:number,n=m)=>
    ink(d,[m,m,n,n],[x,y],[x+w,y],[x+w,y+h],[x,y+h])
  function stroke(d:number,m:number,a:Point,b:Point,r:number){
    const x=b[0]-a[0],y=b[1]-a[1],k=.5*r/Math.hypot(x,y)
    ink(d,m,[a[0]-k*y,a[1]+k*x],[b[0]-k*y,b[1]+k*x],
      [b[0]+k*y,b[1]-k*x],[a[0]+k*y,a[1]-k*x])
  }
  // Share each measured counter and contour between the cap triangles.
  // The title has its own optical scale. Small credits follow the same
  // printer's baseline on the press and in the full-size window.
  function type(font:Standard,text:string,x:number,y:number,w:number,h:number,
                colour:number,bold=false,lean=0,d=.022){
    const line=setLine(font,text,1,10,bold)
    for(const {x:advance,form:[,xy,,lid]} of line.sorts){
      const points:Point[]=[],first=t.pos.length/3
      for(let j=0;j<xy.length;j+=2){
        const v=xy[j+1]/1024-.5
        const px=x+(advance+xy[j])*line.scale*w/line.width+lean*v
        const py=y+v*h
        dot(px,py,d,colour)
        points.push([px,py])
      }
      for(let j=0;j<lid.length;j+=3)tri(lid[j],lid[j+1],lid[j+2],points,first)
    }
  }
  return {ink,rect,stroke,type}
}
type Print=ReturnType<typeof plate>

// TIDE. A searchlight cuts across the mist behind a listing coaster.
// The broken amber line follows its stern down the tidal channel.
function tide({ink,rect,stroke,type}:Print){
  rect(.002,0x778886,0,0,1,1,0x071725)
  rect(.004,0x768887,0,.352,1,.281,0x314351)
  rect(.004,0x081722,0,0,1,.352,0x305364)
  for(let i=0;i<14;i++){
    const x=.024+.071*i
    rect(.006,0x364955,x,.352,.069,.027+.013*((i*7)%6))
  }
  ink(.008,[0x566975,0x536274,0xdcb578],[0,.492],[0,.608],[.789,.521])
  ink(.009,[0x697a79,0xeac480,0x617574],[0,.539],[.789,.521],[0,.571])
  ink(.01,black,[.739,.339],[.768,.509],[.809,.509],[.842,.339])
  rect(.012,0x192729,.746,.506,.086,.052)
  rect(.014,0xffcc81,.753,.509,.071,.022)
  stroke(.013,black,[.79,.541],[.79,.628],.009)
  ink(.012,0x111e25,[.048,.39],[.61,.336],[.545,.289],[.167,.301])
  ink(.013,0x18252b,[.144,.381],[.171,.463],[.363,.445],[.376,.355])
  stroke(.014,black,[.247,.423],[.264,.652],.012)
  stroke(.014,black,[.213,.579],[.302,.571],.012)
  stroke(.014,black,[.263,.627],[.097,.386],.004)
  stroke(.014,black,[.258,.602],[.498,.361],.004)
  for(let i=0;i<4;i++)rect(.015,0xdb9c66,.186+i*.036,.416-.003*i,.022,.012)
  for(let i=0;i<20;i++){
    const x=i%2?.078+.053*(i%9):.763+.029*(i%3)-.01*i/20
    const y=.119+.0111*i
    rect(.017,i%2?0x42636d:i%4?0x9e7b57:0xe2ad6c,x-.034,y,.026+.007*(i%8),.004+.003*(i%3))
  }
  type('flight','T I D E',.491,.811,.792,.152,bone)
  type('flight','F 17',.821,.077,.171,.038,0xadc2be)
  rect(.021,0x729697,.086,.076,.56,.006)
}

// NADIR. Tiered gallery floors, bridge trusses and suspended lines
// converge on a narrow open furnace several storeys below.
function nadir({ink,rect,stroke,type}:Print){
  rect(.002,0x0e1219,0,0,1,1,0x461f1b)
  ink(.004,[0x351712,0xd04e25,0x251715],[0,1],[.46,.488],[1,1])
  ink(.004,[0x11141f,0xd75f31,0x3e211e],[0,.13],[.46,.488],[0,1])
  ink(.004,[0x491c17,0xc05a2d,0x141621],[1,1],[.46,.488],[1,.13])
  ink(.006,[0x231819,0x8f3319,0xe08446,0x482022],
    [.203,.287],[.404,.583],[.518,.611],[.758,.281])
  rect(.008,0xf38741,.447,.386,.041,.323,0xffdb91)
  for(const s of [-1,1]){
    const edge=s<0?0:1
    for(let j=0;j<4;j++){
      const f=.113+j*.085,tip=.464+s*f
      const y=.59+.063*j,foot=.394-.029*j
      const light=s<0?0x7e3221:0x88412a
      ink(.01+j*.002,[light,0x281b1a,0x13151c,0x1b1012],
        [tip,y],[edge,1],[edge,.203],[tip,foot])
      rect(.011+j*.002,0x150f11,tip-.009,foot,.017,y-foot)
      stroke(.011+j*.002,0x301c19,[tip,y],[edge,.983],.026)
      stroke(.012+j*.002,0xd56232,[tip,y-.008],[edge,.957],.006)
      for(let i=0;i<3;i++)rect(.011+j*.002,0xe59450,tip+s*.033-.008,foot+.027*i,.017,.008)
    }
  }
  for(const x of [.221,.628,.652])rect(.018,black,x,.557,.008,.443)
  stroke(.019,black,[.152,.736],[.731,.887],.041)
  stroke(.02,0xbf5b34,[.152,.714],[.732,.865],.006)
  type('badlands','NADIR',.487,.158,.686,.171,0xf1d2a4,true)
  type('badlands','70 MM',.491,.039,.194,.028,0xb49071)
}

// VEIL. A torn silk curtain crosses a narrow shaft of light. Folds
// double back in the wake of the falling edge, with a cold lining.
function veil({ink,rect,stroke,type}:Print){
  rect(.002,0x180f1b,0,0,1,1,0x27162c)
  ink(.004,[0x45253c,0xd19a89,0x572f41],[.217,0],[.559,1],[.97,1])
  const curves=[0,.071,.208,.385,.516,.672,.787,.892,1]
  const edge=[.654,.635,.581,.397,.319,.331,.421,.634,.723]
  const dye=[0x231827,0xa67970,0x693444,0x291322,0x7d3d51,0xb98b82,0x41273a,0x211826]
  for(let i=0;i<8;i++){
    const lo=curves[i],hi=curves[i+1],a=edge[i],b=edge[i+1]
    for(let j=0;j<7;j++){
      const fold=(h:number,u:number,k:number)=>h+k*(.03+.009*Math.sin(6*u+k*.116))
      const c=dye[j],d=dye[j+1]
      ink(.008,[c,c,d,d],[lo,fold(a,lo,j)],[hi,fold(b,hi,j)],
        [hi,fold(b,hi,j+1)],[lo,fold(a,lo,j+1)])
    }
    stroke(.015,0xe1a88b,[lo,a],[hi,b],.008)
  }
  type('ice','VEIL',.343,.179,.501,.137,bone,false,.044)
  type('flight','ACT II',.807,.133,.218,.034,0xbf8f87)
  rect(.021,0xb48671,.083,.06,.831,.006)
}

// FLUX. Blue ice held in split columns. Each face catches a different
// fraction of the sky down to the thin lead in the channel floor.
function flux({ink,rect,stroke,type}:Print){
  rect(.002,0x092338,0,0,1,1,0xb4cdce)
  ink(.004,[0x194769,0xc9e4d5,0x277194],[.22,1],[.442,.259],[.86,1])
  const levels=[0,.227,.416,.618,.841,1]
  for(const s of [-1,1]){
    const x=s<0?[0,.031,.068,.113,.21,.332]:[1,.962,.908,.805,.737,.593]
    for(let i=0;i<5;i++){
      const h=x[i],k=x[i+1],a=levels[i],b=levels[i+1]
      const shade=i%2?0x195273:0x23738b
      const u=.421+s*(.09+.12*b)
      ink(.006,[0x0b273d,shade,0x112840],[h,a],[u,b],[k,b])
      ink(.007,[0x193649,0x092233,shade],[h,a],[.421+s*.067,.209],[u,b])
      stroke(.011,0x5c9eaa,[k,b],[u,b],.006)
    }
  }
  ink(.014,[0x142534,0x101722,0x27465b,0x10243b],[0,0],[1,0],[1,.31],[0,.201])
  stroke(.016,0xafc9bc,[.392,.249],[.207,.087],.013)
  type('alpine','FLUX',.676,.155,.462,.127,bone,true)
  type('flight','F 09',.726,.052,.164,.034,rime)
}

const rime=0x8eb1b6
const plates=[tide,nadir,veil,flux]
export function film(q:Stand,id:number,w:number,h:number,n:V,s:Sheet){
  plates[id](plate(q,w,h,n,s))
}

const volumes=[
  ['TIDE','flight',0x173133,0x375454,0xb9bcaa],
  ['NADIR','badlands',0x291f24,0x60322a,0xd89b5c],
  ['VEIL','ice',0x392334,0x713c53,0xd2a89a],
  ['FLUX','alpine',0x1e3043,0x385d72,0x9dbabf],
] as const
const pages:Coating=[0xaa9277,.862,74]

// The section varies between the stitched short edition and the boxed
// programme. A sleeve wraps the fore edge on the collector's copies.
export function copies(q:Stand,x:number,y:number,z:number,n:number,id:number){
  const {t}=q
  const [title,font,cloth,binding,foil]=volumes[id]
  for(let i=0;i<n;i++){
    const key=(id*3+i)%5
    const w=.623-.014*key,h=[.079,.101,.061,.092,.082][key],d=.409-.006*(i%3)
    const angle=[.043,-.051,.072,.022,-.013][key],c=Math.cos(angle),s=Math.sin(angle)
    const right:V=[c,0,-s],out:V=[s,0,c]
    const a=x+.014*key,b=y+h*.5,f=z+.019*(i%2)
    const at:Sheet=(u,v,r)=>q.at(a+u*c+r*s,b+v,f-u*s+r*c)
    const wrap=i===n-1||key===1
    const stock:Coating=[wrap?binding:cloth,.681,74]
    t.box(stock,at(0,0,0),[w,h,d],0,[right,[0,1,0],out])
    const front=plate(q,w-.006,h-.004,out,(u,v,r)=>at(u,v,d*.5+r))
    front.rect(.002,black,0,0,1,.123,binding)
    front.rect(.002,cloth,0,.774,1,.204,wrap?foil:binding)
    front.rect(.003,wrap?foil:binding,.069,.12,.021,.762)
    front.rect(.003,foil,.912,.089,.013,.783)
    if(wrap){
      front.type(font,title,.461,.478,.511,.471,foil,id===1,0,.005)
      front.rect(.005,foil,.812,.359,.046,.246)
    }else{
      front.rect(.003,foil,.161,.332,.079,.26)
      front.rect(.003,key===2?bronze:binding,.293,.412,.392,.147)
      for(let j=0;j<3;j++)front.rect(.004,foil,.756+j*.038,.336,.012,.271)
    }
    const edge=w*.5+.003
    for(const sign of [-1,1]){
      const u=sign*edge,v=h*.5-.013
      t.face([at(u,-v,-d*.456),at(u,v,-d*.456),at(u,v,d*.422),at(u,-v,d*.422)],
        wrap?pages:stock,[sign*c,0,-sign*s])
    }
    if(i===n-1){
      // A foil blind stamp and the cut edge of the top jacket.
      const lid=plate(q,w,d,[0,1,0],(u,v,r)=>at(u,h*.5+r,-v))
      lid.rect(.003,cloth,.066,.089,.012,.823)
      lid.rect(.003,foil,.122,.698,.536,.026)
      lid.rect(.003,foil,.786,.719,.108,.152)
    }
    y+=h-.001
  }
}
