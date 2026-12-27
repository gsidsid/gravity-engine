import {metal} from '../../../port/metalwork'
import {add,Y,Z,tau,type Axes,type Coating,type V} from '../../../vessel/geometry'
import {front,vertical,lateral,coordinate,sides,shade,socketHead,steel} from '../form.ts'
import {black,gum,bronze,iron,type Bench} from '../kiosk/fixtures.ts'
import {lead,nickel,ink,wick,arc,tag} from './hardware.ts'

export const umber=metal.ceramic(0x644335), khaki=metal.ceramic(0xb69b73)
export const nacre=metal.ceramic(0xb2b6aa), graphite=metal.carbon(0x393a39)
export const aqua=metal.enamel(0x47605e), wire=metal.satin(0x945636)
export const redoxide=metal.enamel(0x7b3426), foamed=metal.elastic(0x494f52)
export const resin=metal.enamel(0x785338), bakelite=metal.elastic(0x312929)

// Tangent torus around a turned centre line. Corona rings, elastomer seals
// and soft storage slings all have the same swept circular section.
export function ring(b:Bench,c:V,ax:Axes,r:number,d:number,metal:Coating){
  const n=b.fine?10:6
  b.g.turn(metal,c,Array.from({length:n+1},(_,i):[number,number]=>{
    const t=tau*i/n
    return [d*Math.sin(t),r+d*Math.cos(t)]
  }),b.n*2,ax)
}

// Each petticoat has a drainage lip and a longer return on its hidden face.
// Under the desert shed a second skirt shields the neck from particulate
// deposition. Ice uses alternating long and short resilient collars.
export function stack(b:Bench,o:V,ax:Axes,r:number,h:number,count:number,glaze?:Coating,guard=false){
  const {g,n,fine,theme}=b,wet=theme==='alpine',ice=theme==='ice'
  const stock=glaze??(wet?umber:ice?foamed:khaki)
  const pitch=h*.742/count
  const point=(d:number,x=0,y=0)=>coordinate(o,ax,d,x,y)
  g.turn(iron,o,[[0,0],[0,r*.741],[.028*h,r*.741],[.036*h,r*.663],
    [.114*h,r*.603],[.133*h,r*.417],[.869*h,r*.416],[.891*h,r*.614],
    [.941*h,r*.588],[.947*h,r*.551],[.947*h,0]],n,ax)
  g.band(black,o,h*.061,h*.109,r*.654,0,.021*r,n,ax)
  g.band(steel,o,h*.91,h*.96,r*.571,0,.024*r,n,ax)
  g.band(bronze,o,h*.946,h,r*.276,0,.023*r,6,ax)
  g.band(shade(stock,.824),o,.101*h,.922*h,r*(ice?.451:.439),0,.022*r,n*2,ax)
  for(let j=0;j<count;j++){
    const p=point(.126*h+(j+.5)*pitch),w=r*(ice&&j%2?.741:!ice&&!wet&&j%3===0?.889:1)
    const body=shade(stock,.944+.082*Math.sin(j*3.719),2*Math.cos(j*5.27))
    if(wet){
      g.turn(body,p,[[-.083*pitch,.411*r],[-.091*pitch,.619*w],
        [-.316*pitch,.811*w],[-.354*pitch,.959*w],[-.28*pitch,w],[-.158*pitch,w],
        [.136*pitch,.712*w],[.311*pitch,.531*w],[.39*pitch,.416*r]],n*2,ax)
      if(fine)g.band(shade(body,1.139),p,-.276*pitch,-.235*pitch,1.006*w,.962*w,.004*r,n*2,ax)
    }else if(ice){
      g.turn(body,p,[[-.102*pitch,.431*r],[-.228*pitch,.945*w],
        [-.184*pitch,w],[-.063*pitch,.998*w],[.197*pitch,.721*w],[.317*pitch,.422*r]],n*2,ax)
      if(j%2===1)g.band(nacre,p,.269*pitch,.392*pitch,.498*r,.411*r,.008*r,n,ax)
    }else{
      g.turn(body,p,[[.025*pitch,.412*r],[-.097*pitch,.673*w],
        [-.404*pitch,.871*w],[-.427*pitch,.937*w],[-.352*pitch,w],[-.226*pitch,.992*w],
        [.142*pitch,.728*w],[.377*pitch,.417*r]],n*2,ax)
      if(fine)g.turn(shade(body,.886),p,[[-.171*pitch,.412*r],[-.283*pitch,.51*r],
        [-.327*pitch,.634*r],[-.189*pitch,.618*r],[.029*pitch,.4*r]],n*2,ax)
    }
  }
  if(guard){
    const p=point(.949*h)
    ring(b,p,ax,1.21*r,r*.079,lead)
    for(let k=0;k<3;k++){
      const t=tau*k/3
      g.pipe(steel,point(.92*h,.287*r*Math.sin(t),.287*r*Math.cos(t)),
        point(.949*h,1.19*r*Math.sin(t),1.19*r*Math.cos(t)),r*.053,7)
    }
  }
  if(fine){
    for(let i=0;i<6;i++){
      const a=tau*i/6
      g.band(nickel,point(.027*h,.698*r*Math.cos(a),.698*r*Math.sin(a)),0,.114*r,r*.042,0,.003*r,6,ax)
    }
    socketHead(g,point(h),ax[0],r*.111)
    ring(b,point(.048*h),ax,r*.661,r*.034,bronze)
  }
}

// Arc-resistant ceramic lamellae held at a fixed pitch by split tie rods.
// A spare brass lug on the drawer identifies the supply end.
export function chute(b:Bench,p:V,w:number,h:number,d:number,leaves:number,dye=nacre){
  const {g,n,fine}=b
  g.box(lead,add(p,[0,h*.077,0]),[w,h*.154,d],.012)
  g.box(graphite,add(p,[0,h*.54,-.399*d]),[.973*w,h*.873,.177*d],.007)
  for(const s of sides){
    g.box(bakelite,add(p,[s*.441*w,.53*h,0]),[.081*w,h*.934,d*.982],.009)
    for(const y of [.276,.866]){
      const a=add(p,[s*.441*w,y*h,.476*d])
      g.band(steel,a,-.956*d,.077*d,.047*w,0,.004*w,n,front)
      g.band(bronze,a,.029*d,.101*d,.061*w,0,.003*w,6,front)
      if(fine)socketHead(g,add(a,[0,0,.101*d]),Z,.026*w)
    }
  }
  const pitch=.714*h/leaves
  for(let i=0;i<leaves;i++){
    const y=h*.178+(i+.5)*pitch
    g.loft(shade(dye,.912+.081*Math.cos(i*2.033)),[
      [-d*.382,.467*w,.322*pitch,.031*pitch],
      [d*.337,.463*w,.284*pitch,.041*pitch],[d*.409,.391*w,.207*pitch,.052*pitch]],
      add(p,[0,y,0]),front)
  }
  g.box(iron,add(p,[0,.969*h,.023*d]),[w,h*.09,d*1.084],.011)
  if(fine)tag(b,add(p,[0,.076*h,.5*d]),w*.68,.119*h,'ARC '+leaves)
}

export function meter(b:Bench,p:V,span:number,active:number){
  const {g,fine}=b
  g.box(graphite,p,[span,.207,.098],.019)
  g.box(steel,add(p,[0,0,.042]),[.94*span,.156,.056],.012)
  g.box(black,add(p,[0,0,.069]),[.889*span,.126,.037],.006)
  const w=.816*span/11
  for(let k=0;k<11;k++){
    const q=add(p,[(k-5)*w,0,.089])
    g.box(k<active?k<7?arc:wick:ink,q,[w*.811,.053,.009],.003)
    if(fine)g.box(k===7?redoxide:steel,add(q,[0,.041,0]),[w*.294,.014,.004])
  }
  if(fine)for(const s of sides)socketHead(g,add(p,[s*.453*span,0,.07]),Z,.0064)
}

// Annular test samples are carried on pegs or stacked flush on a shelf.
export function washers(b:Bench,p:V,layers:number,glaze=umber,r=.096){
  const {g,n,fine}=b
  g.band(gum,p,0,.021,r*1.068,0,.007,n*2,vertical)
  g.band(steel,p,.011,.047*layers+.076,r*.321,0,.004,n,vertical)
  for(let k=0;k<layers;k++){
    const q=add(p,[0,.021+.047*k,0]),stock=shade(glaze,.892+.08*Math.sin(k))
    g.turn(stock,q,[[0,.29*r],[0,.812*r],[.007,.955*r],[.016,r],[.03,.964*r],
      [.05,.531*r],[.047,.291*r],[.003,.286*r]],n*2,vertical)
    if(fine)g.band(wire,q,.011,.019,r*1.006,.923*r,.001,n*2,vertical)
  }
  if(fine){
    g.band(iron,p,.047*layers+.065,.047*layers+.088,.438*r,0,.002,6,vertical)
    socketHead(g,add(p,[0,.047*layers+.088,0]),Y,r*.128)
  }
}

export function bar(b:Bench,p:V,w:number){
  b.g.band(wire,p,-w/2,w/2,.017,0,.001,b.n,lateral)
  for(const s of sides){
    const q=add(p,[s*.439*w,0,0])
    b.g.box(lead,q,[.043,.079,.091],.006)
    if(b.fine)socketHead(b.g,add(q,[0,0,.0455]),Z,.011)
  }
}
