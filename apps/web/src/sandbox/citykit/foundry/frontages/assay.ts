import {metal} from '../../../port/metalwork'
import {add,mul,sub,along,Y,Z,tau,type Axes,type Coating,type V} from '../../../vessel/geometry'
import {lateral,vertical,front,sides,socketHead,steel,shade,coordinate,skin} from '../form.ts'
import {scuff} from '../wear.ts'
import {gum,black,bronze,iron,sector,type Bench} from '../kiosk/fixtures.ts'
import {nickel,ink,pitch,lead,arc,wick,tag} from './hardware.ts'

export const brass=metal.turned(0x937042), worn=metal.satin(0x906649), silver=metal.satin(0xa8a39a)
export const leadglass=metal.glass(0x343734), aubergine=metal.enamel(0x49444a)
export const felt=metal.grit(0x493b36), paper=metal.grit(0xa7997c), faded=metal.grit(0x736347)
export const green=metal.enamel(0x394a43), carbon=metal.carbon(0x353637)

// Cooled bullion from the reclaim counter. Ripples on the cooled crown turn down
// into the shoulder at each end, beside three raised assay marks.
export function ingot(b:Bench,p:V,dye=silver,w=.184){
  const {g,fine}=b,k=w/.184
  g.loft(dye,[[0,.089*k,.044*k,.009*k],[.006*k,.092*k,.046*k,.009*k],
    [.044*k,.081*k,.038*k,.005*k],[.049*k,.074*k,.031*k,.005*k]],p,vertical)
  if(fine){
    const rows=Array.from({length:8},(_,i)=>Array.from({length:18},(_,j):V=>{
      const t=j/17-.5,v=i/7-.5
      const y=i===0||j===0||i===7||j===17?-.00063:.0012*Math.sin(i*.73)*Math.cos(j*.832)+.00047
      return add(p,[t*.129*k,(.049+y)*k,v*.047*k])
    }))
    skin(g,rows,(i,j)=>shade(dye,.857+.119*Math.cos(i*1.9+j*.866)),false,true)
    for(let j=0;j<3;j++)g.box(shade(dye,.611),add(p,[(.027+j*.008)*k,.049*k,0]),[.004*k,.002*k,.028*k])
    scuff(g,add(p,[-.06*k,.049*k,.013*k]),add(p,[-.011*k,.049*k,.009*k]),Y,.004,21,dye)
  }
}

// Calibrated reference mass with turned neck and eccentric tamper mark.
export function mass(b:Bench,c:V,r:number,h:number,stock=brass){
  const {g,n,fine}=b
  g.turn(stock,c,[[0,0],[0,r*.887],[.059*h,r],[.614*h,r],
    [.715*h,.808*r],[.753*h,.467*r],[.831*h,.474*r],[.892*h,.711*r],
    [.944*h,.74*r],[h,.621*r],[h,0]],n*2,vertical)
  g.band(shade(stock,.693),c,.104*h,.159*h,1.013*r,.97*r,.003*r,n*2,vertical)
  if(fine){
    g.band(lead,add(c,[.196*r,h,0]),-.069*r,.031*r,.131*r,0,.007*r,8,vertical)
    g.band(shade(stock,1.134),c,.557*h,.585*h,1.017*r,.978*r,.003*r,n*2,vertical)
  }
}

export function witness(b:Bench,p:V,dye=green){
  const {g,fine}=b
  g.box(black,add(p,[0,.019,0]),[.376,.038,.223],.009)
  g.box(dye,add(p,[0,.041,0]),[.351,.024,.205],.004)
  for(let i=0;i<4;i++){
    const r=.042-.004*i
    const c=add(p,[-.129+i*.09,.052,0])
    g.band(shade(dye,.66),c,-.002,.018,r+.006,r-.003,.001,b.n,vertical)
    if(i!==2)mass(b,c,r,.115-i*.019)
    if(fine)tag(b,add(c,[0,-.032,.1115]),.071,.026,String(20*(4-i)))
  }
}

// A guard chain with alternating interlocked links. Pitch uses the actual
// inside diameter. In the far mesh it reads as the continuous dark return.
export function chain(b:Bench,a:V,q:V,count:number,tint=lead){
  const {g,fine}=b,ax=along(a,q),len=Math.hypot(...sub(q,a)),p=len/(count-1)
  const r=.671*p,rim=.189*p
  if(!fine){g.pipe(tint,a,q,.274*p,6);return}
  for(let j=0;j<count;j++){
    const c=add(a,mul(ax[0],p*j))
    const plane:Axes=j%2?[ax[1],ax[2],ax[0]]:[ax[2],ax[0],ax[1]]
    g.turn(j%3?tint:iron,c,Array.from({length:7},(_,i):[number,number]=>{
      const t=i*tau/6
      return [rim*Math.sin(t),r+rim*Math.cos(t)]
    }),12,plane)
  }
}

// Spur gears with radial teeth, a bored hub and three solid spokes. The
// toothed outer sector remains on the coarse model, including its support.
export function gear(b:Bench,c:V,ax:Axes,r:number,d:number,num:number,body:Coating=brass){
  const {g,n,fine}=b
  g.band(body,c,-.411*d,.445*d,r*.901,r*.722,.062*d,n*2,ax)
  g.band(lead,c,-.677*d,.589*d,r*.347,0,.033*d,n,ax)
  for(let k=0;k<3;k++){
    const t=tau*k/3
    g.pipe(body,c,coordinate(c,ax,0,r*.794*Math.cos(t),r*.794*Math.sin(t)),.128*r,7,.083*r)
  }
  for(let j=0;j<num;j++){
    const p=tau/num
    sector(g,body,c,[[-.383*d,.854*r],[-.314*d,r],[.381*d,r],[.42*d,.854*r]],
      fine?2:1,ax,p*j,p*(j+.462))
  }
  if(fine)socketHead(g,add(c,mul(ax[0],.589*d)),ax[0],r*.201)
}

export function weightMeter(b:Bench,p:V,w:number,grams:number){
  const {g,n,fine}=b
  g.box(carbon,p,[w,.136,.092],.009)
  g.box(nickel,add(p,[0,0,.042]),[w*.948,.108,.037],.007)
  g.box(leadglass,add(p,[0,0,.066]),[w*.877,.075,.023],.005)
  tag(b,add(p,[-.126*w,0,.0775]),w*.504,.059,String(grams)+' G',pitch,arc)
  for(const s of sides){
    const a=add(p,[w*(.297+s*.048),0,.076])
    g.band(s===1?wick:green,a,-.011,.008,.012,0,.002,n,front)
  }
  if(fine)for(const s of sides)socketHead(g,add(p,[w*.472*s,0,.0525]),Z,.006)
}

// Recoverable contact plates on a steel spindle with an intact ceramic toe.
export function rotor(b:Bench,p:V,w:number,nut=bronze){
  const {g,n,fine}=b
  g.band(iron,p,-w*.494,w*.494,w*.093,0,.006,n,lateral)
  g.band(gum,p,-w*.311,w*.312,w*.199,0,.006,n*2,lateral)
  for(const s of sides){
    g.band(nut,p,w*(.39*s-.037),w*(.39*s+.037),.159*w,0,.006,6,lateral)
    g.band(steel,p,w*(.287*s-.02),w*(.287*s+.02),.228*w,0,.004,n*2,lateral)
  }
  for(let j=0;j<12;j++){
    const t=tau*j/12,v=add(p,[0,.201*w*Math.cos(t),.201*w*Math.sin(t)])
    g.band(j%3?worn:brass,v,-w*.253,w*.254,w*.032,0,.002,n>>1,lateral)
  }
  if(fine){
    for(const s of sides)socketHead(g,add(p,[s*.494*w,0,0]),[s,0,0],w*.046)
    g.box(ink,add(p,[0,-.214*w,0]),[w*.588,w*.074,w*.226],.002)
  }
}
