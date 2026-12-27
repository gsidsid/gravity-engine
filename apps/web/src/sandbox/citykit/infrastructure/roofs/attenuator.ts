/** Three ways to quiet an exhaust. The curb and coarse screen are
 * independent of the cartridge, cowling and resonator assemblies. */
import { type V, type Axes, type Coating, add, roll, mul } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, across, upright, line, gasket } from '../stock.ts'
import {
  aft,bearing,bolt,braid,bronzePatina,clip,cubic,hinge,iron,pinhead,
  scuff,side,spot,stamp,table,tag,tone,vents,zinc,
} from '../precision.ts'
import { bitumen,bleed,bluing,carbon,copperOxide,patch,rust,salt,tangent } from '../aging.ts'
import { membrane, hem, carbonWeave } from '../skins.ts'

export function splitters(a:Stock){
  if(a.frost)snowHoods(a)
  else if(a.dust)resonators(a)
  else cartridges(a)
}

/** Wrapped edge and removable top cap on each curved cartridge. Pull
 * handles sit above the slots and clear both grille retaining bars. */
function cartridges(a:Stock){
  const {g,m,cut,fine}=a
  for(let j=-4;j<=4;j++){
    const x=.179*j
    const warp=(u:number,v:number):V=>[x+.096*Math.sin((v-.5)*Math.PI*1.32)+.036,v*1.143+.363,(u-.5)*1.018]
    const stock=j===2?zinc:tone(m.inlay,carbon,.081*((j+4)%3))
    membrane(a,warp,[1,0,0],2,fine?17:6,.077,stock,carbonWeave)
    for(const s of [0,1])hem(a,k=>warp(s,k),fine?17:6,.021,iron)
    g.box(j===2?m.panel:m.trim,[x+.083,1.503,0],[.102,.049,1.099],cut*.29)
    if(j%2===0)line(a,iron,[[x+.082,1.491,-.109],[x+.083,1.598,-.109],[x+.083,1.598,.13],[x+.083,1.487,.13]],.018,.044)
    if(!fine)continue
    for(const s of signs){
      const z=.457*s
      pinhead(a,[x+.083,1.5275,z],table,.023)
      // Each ferrule grips the rolled seam, not the centre of the slot.
      for(const v of (s===1?[.322,.688]:[.469])){
        const u=warp(s<0?0:1,v)
        g.box(j===2?bronzePatina:scuff,add(u,[-.029,0,.008*s]),[.109,.059,.073],.008)
        pinhead(a,add(u,[-.026,0,.0445*s]),s>0?front:aft,.014)
      }
    }
  }
  for(const s of signs){
    g.box(m.panel,[.918*s,.946,0],[.105,1.183,1.158],cut)
    for(const y of [.541,1.412])g.box(iron,[0,y,.561*s],[1.997,.093,.112],cut*.48)
    const b=side(s),face:V=[.989*s,.965,-.031]
    stamp(a,m.inlay,face,b,clip(.791,.673,[.031,.114,.031,.121]),.074,.013)
    for(const j of signs)g.box(iron,[.939*s,.959,.519*j],[.152,1.191,.099],cut*.41)
    if(fine) {
      patch(a,spot(face,b,-.113,.133),b,.419,.241)
      tag(a,spot(face,b,.202,.15,.004),b,.224,'lift')
      vents(a,spot(face,b,.027,-.126,.014),b,.537,.149,4,scuff)
      bleed(a,spot(face,b,-.278,.001),b,.068,.257,m.inlay,carbon)
      for(const y of [.541,1.412])for(let j=-4;j<=4;j++)pinhead(a,[j*.18+.061,y,.617*s],s>0?front:aft,.019)
      for(const j of signs){
        const q:V=[.886*s,1.409,.583*j],face=j===1?front:aft
        stamp(a,zinc,spot(q,face,0,0,.066),face,clip(.151,.263,.019),.11,.009)
        for(const k of signs)bolt(a,spot(q,face,0,.083*k,.066),face,.026)
      }
    }
  }
  // Front and rear service grilles protect the cloth seams. The narrow
  // strips are staggered so they leave the camber of each vane visible.
  for(const j of signs){
    for(const y of [.746,.986,1.236])g.box(bluing,[0,y,.598*j],[1.812,.024,.026],cut*.18)
    for(const x of [-.853,.336,.861])g.box(iron,[x,.985,.619*j],[.047,.915,.039],cut*.21)
    const p:V=[-.597,.548,.655*j],b=j===1?front:aft
    stamp(a,m.frame,p,b,clip(.397,.189,.039),.068,.011)
    if(fine)tag(a,spot(p,b,0,0,.004),b,.262,'isolation')
  }
}

/** Pressed curved shell including the inside, two folded seams and a
 * return at each cut end. Its radial profile is constant across the bend. */
function hood(a:Stock,p:V,r:number,w:number,depth:number,paint:Coating) {
  const {g,fine}=a,n=fine?24:10,start=depth>.2?-1.744:-1.707,end=depth>.2?.921:.893,inner=r-depth
  const roll=Math.min(.021,w*.3)
  g.turn(paint,p,[[-w,inner],[-w+roll,r-.017],[-w+2*roll,r],
    [w-2*roll,r],[w-roll,r-.017],[w,inner]],n,across,start,end)
  const angle=(i:number)=>start+(end-start)*i/n
  const pt=(i:number,x:number):V=>add(p,[x,inner*Math.cos(angle(i)),inner*Math.sin(angle(i))])
  for(let i=0;i<n;i++)g.face([pt(i,-w),pt(i+1,-w),pt(i+1,w),pt(i,w)],
    bluing,[0,-Math.cos(angle(i+.5)),-Math.sin(angle(i+.5))])
}

function snowHoods(a:Stock){
  const {g,m,fine,cut}=a
  g.loft(m.inlay,[[.367,.594,.87,.084],[.551,.539,.831,.084],[1.172,.477,.816,.081]],[0,0,0],upright)
  for(const s of signs) {
    const x=.427*s,p:V=[x,1.15,0]
    hood(a,p,.869,.394,.091,m.panel)
    for(const j of signs){
      const edge=x+.349*j
      hood(a,[edge,1.15,0],.913,.052,.597,j===s?m.trim:zinc)
      g.box(m.frame,[edge,1.262,.048],[.082,.478,1.061],cut*.49)
      g.beam(m.inlay,[edge,.67,-.422],[edge,1.029,-.827],.077,.071,cut*.47)
    }
    // Backing grille behind four downward louvres. The eave projects
    // beyond the front lip so the heating loop can drain clear.
    const backing=roll(-.221)
    g.box(carbon,[x,1.406,-.332],[.663,.724,.066],cut*.47,backing)
    for(let i=0;i<4;i++){
      const y=1.208+i*.14,z=.157+.031*i
      const blade=roll(.164)
      g.box(i===0?m.inlay:bluing,[x,y,z],[.694,.047,.736],cut*.33,blade)
      g.box(i===2?scuff:m.trim,[x,y-.056,z+.348],[.684,.061,.063],cut*.32,blade)
    }
    g.beam(iron,[x,1.043,-.813],[x,.513,-.469],.093,.633,cut*.57)
    g.box(iron,[x,1.402,.593],[.041,.618,.079],cut*.38)
    g.box(m.panel,[x,.938,.515],[.685,.417,.153],cut)
    line(a,m.inlay,[[x-.266,.899,.51],[x-.278,.997,.637],[x+.271,.994,.637],[x+.273,.936,.489]],.027,.077)
    if(!fine)continue
    const i:V=[.862*s,.936,0],face=side(s)
    stamp(a,m.panel,i,face,clip(.711,.613,.056),.058,.011)
    vents(a,spot(i,face,0,-.083,.011),face,.492,.263,5,zinc)
    for(const j of signs)bolt(a,spot(i,face,.224*j,.227),face,.023)
    const q:V=[x,.874,.594]
    if(s===1)tag(a,add(q,[.059,0,.002]),front,.27,'lift')
    else vents(a,add(q,[0,.018,.008]),front,.311,.109,3,m.inlay)
    for(const j of signs){
      hinge(a,[x+.306*j,.881,.593],front,.142)
      const rim:V=[x+.348*j,1.15,0]
      for(const t of [-1.32,-.618,.069,.767]){
        const at=(r:number):V=>add(rim,[0,r*Math.cos(t),r*Math.sin(t)])
        g.pipe(iron,at(.884),at(.934),.028,8)
      }
    }
    bleed(a,[x-.256,.959,.5915],front,.085,.182,m.panel,salt)
    line(a,m.trim,[[x+.286*s,.654,.338],[x+.479*s,.746,.451],[x+.49*s,1.055,.431],[x+.358*s,1.214,.459]],.025,.072)
  }
  line(a,m.trim,[[-.613,.534,.417],[-.606,.567,.598],[.643,.567,.598],[.643,.546,.41]],.033,.074)
  if(fine)for(const j of signs)g.box(iron,[.362*j,.567,.562],[.131,.121,.142],cut)
}

/** Separate high and low frequency chambers feed downward-canted grilles.
 * Runners between the shoulders support removal of the outer sleeves. */
function resonators(a:Stock){
  const {g,m,fine,cut}=a,n=fine?24:10
  g.loft(m.tread,[[.344,.523,.821,.071],[.673,.447,.849,.092],[.917,.339,.807,.094]],[0,0,0],upright)
  for(const s of signs){
    const high=s>0,r=high?.336:.422,x=high?.481:-.419,h=high?1.483:1.192
    const p:V=[x,h,high?-.167:.044],ax=roll(high?.19:.087)
    const b:Axes=[ax[2],ax[0],ax[1]]
    const loc=(u:number,v:number,d:number)=>spot(p,b,u,v,d)
    const length=high?.581:.721
    g.loft(high?m.inlay:rust,[[.564,.396,.31,.048],[h-.16,.281,.257,.069],[h+.011,.221,.179,.041]],[x,0,-.089],upright)
    g.band(high?m.inlay:m.tread,p,-length,length,r,r*.741,.024,n,b)
    for(const j of signs){
      const face:Axes=j>0?b:[mul(b[0],-1),mul(b[1],-1),b[2]]
      const q=loc(0,0,length*j)
      g.band(iron,q,-.161,.051,r+.029,r*.712,.014,n,face)
      g.band(zinc,q,.034,.085,r*.917,r*.681,.008,n,face)
      g.band(carbon,q,-.118,-.081,r*.913,0,.016,n,face)
      for(let k=-2;k<=2;k++){
        const y=.228*k*r,L=Math.sqrt((.783*r)**2-y*y)
        g.box(k===1?rust:bluing,spot(q,face,0,y,.007),[2*L,.043,.134],cut*.31,roll((high?.19:.087)+.334*j))
      }
      g.beam(iron,spot(q,face,.162*s*j,-.257,0),[.744*s,.431,.431*j],.089,.081,cut)
      if(!fine)continue
      for(let k=0;k<9;k++){
        const t=k*2*Math.PI/9
        bolt(a,spot(q,face,(r-.019)*Math.cos(t),(r-.019)*Math.sin(t),.051),face,.019)
      }
      g.band(m.trim,q,-.123,-.089,r+.047,r-.061,.008,n,face)
      for(const t of signs)g.box(iron,spot(q,face,.108*t,.909*r,-.109),[.067,.097,.166],.009,ax)
    }
    g.band(m.trim,p,-.184,-.116,r+.044,r-.044,.011,n,b)
    if(fine) {
      const f=tangent(p,b,r,n,5,.286)
      bleed(a,f.c,f.axes,.69*f.w,.212,m.inlay,rust)
      for(const j of signs)g.beam(bluing,loc(r*.652*j,r*.719,-length+.083),loc(r*.652*j,r*.719,length-.076),.029,.038,.006)
      const q:V=[.822*s,.807,.026]
      g.box(m.frame,q,[.233,.466,.525],cut)
      stamp(a,m.inlay,add(q,[.134*s,0,0]),side(s),clip(.403,.324,.047),.062,.009)
      tag(a,add(q,[.138*s,.052,0]),side(s),.258,'warning')
      for(const u of signs)pinhead(a,spot(q,side(s),u*.131,-.087,.134),side(s),.017)
      braid(a,cubic(add(q,[0,.142,-.013]),loc(r*1.28*s,-.334,-.084),loc(r*1.296*s,.029,.152),loc(.982*r*s,0,.162)),.019,gasket)
    }
  }
  // Differential pressure taps return to a single inspection box.
  const control:V=[.137,.684,.5]
  g.box(iron,control,[.481,.323,.171],cut)
  line(a,copperOxide,[[-.213,1.019,.236],[-.184,.678,.487],[.018,.66,.514]],.023,.07)
  line(a,bronzePatina,[[.523,1.364,.156],[.504,.778,.514],[.309,.66,.534]],.026,.076)
  if(fine){
    bearing(a,add(control,[-.083,0,.087]),front,.099,scuff,12)
    vents(a,add(control,[.089,.011,.101]),front,.162,.157,4,zinc)
    g.box(bitumen,[.158,.53,.571],[.16,.074,.041],.006)
  }
}
