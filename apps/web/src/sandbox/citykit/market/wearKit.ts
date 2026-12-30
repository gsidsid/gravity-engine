// Field repairs on the two Copperside machines. A scraped edge is part
// of the fold itself, with a peak on the high spot and exposed primer.
import { type Coating, type V, X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { station, type Station } from '../fitout/ballastKit.ts'
import { type Bench, coal, steel } from './craft.ts'
import { aged, iron, nickel, noise, scuffs } from './fabrication.ts'
import { mill, oxide, runoff } from './salvage.ts'

export const russet=metal.enamel(0x704533)
export const burnish=metal.turned(0x968f7d)
const head=metal.satin(0x797566), verdigris=metal.grit(0x41433b)
const shell=metal.enamel(0x665e4d), deep=metal.grate(0x242726)

export function rubbed(s:Station,out:V,u:number,w:number,y:number,h:number,
  d:number,stock:Coating,key:number,fine:boolean){
  const {point,t}=s
  const a=u-.5*w,b=u+.5*w
  if(!fine){
    t.face([point(a,y,d),point(a,y+h,d),point(b,y+h,d),point(b,y,d)],stock,out)
    return
  }
  // Split the paint at a ragged edge running along the bare steel.
  const shoulder=.24+.49*noise(key),reach=.12+.23*noise(key+1.017)
  const n=9
  let l=point(a,y,d),r=point(a,y+h,d)
  let p=r
  for(let j=1;j<=n;j++){
    const v=j===n?1:(j+.62*noise(key*j+.57)-.31)/n
    const grain=Math.max(0,1-Math.abs(v-shoulder)/reach)
    const rise=v===1?0:grain*(.29+.56*noise(key+j*.447))
    const x=a+v*w,f=point(x,y,d),g=point(x,y+h,d)
    const q=rise===0?g:point(x,y+h*(1-rise),d)
    t.face([l,f,q,p],stock,out)
    if(p!==r||q!==g){
      const best=grain>.491?burnish:aged(head,.854)
      t.face([p,...(q===g?[q,r]:p===r?[q,g]:[q,g,r])],best,out)
    }
    l=f;r=g;p=q
  }
}

// A pressed steel door drawn inward around the cut-out. A filter
// cassette sits behind the fins. The pull handle and drain rails on
// this face are part of the operator light mounting.
export function dryer(b:Bench){
  const {g,fine}=b
  const s=station(g,[1.4235,0,-.053],X)
  const {block,point,fold}=s
  type Loop=[number,number,number,number,number]
  const ring=([l,r,bot,top,d]:Loop):V[]=>[
    point(l,bot,d),point(r,bot,d),point(r,top,d),point(l,top,d)
  ]
  let prev=ring([-.423,.423,.171,.748,.008])
  function edge(row:Loop,m:Coating,side:number){
    const next=ring(row)
    for(let k=0;k<4;k++){
      const n=(k+1)%4
      const dir:V=[1,k===0?-side:k===2?side:0,k===1?-side:k===3?side:0]
      g.face([prev[k],prev[n],next[n],next[k]],k===2?aged(m,1.07):k===0?aged(m,.904):m,dir)
    }
    prev=next
  }
  block(mill,0,.876,.16,.765,-.011,.012)
  edge([-.422,.422,.173,.747,.021],verdigris,1)
  edge([-.416,.416,.179,.741,.028],head,1)
  edge([-.32,.198,.341,.677,.028],shell,0)
  edge([-.311,.189,.35,.668,.036],aged(shell,.784),1)
  edge([-.305,.183,.356,.662,.036],iron,0)
  edge([-.3,.178,.361,.657,.010],deep,-1)
  block(coal,-.061,.481,.357,.66,.0085,.014)
  if(fine){
    // Central bar and expanded-metal flutes are visible through the
    // actual open return slots. The second blade is a replacement.
    for(let j=-6;j<=6;j++){
      const u=-.061+.035*j
      block(j===0?mill:deep,u,j===0?.014:.005,.358,.659,.0127,.0222)
    }
  }
  for(let j=0;j<5;j++){
    const y=.37+j*.0565
    const m=j===1?aged(iron,1.18):aged(verdigris,.944+.175*noise(j+211))
    const left=-.304,right=.182
    const profile:[number,number][]=[[y+.001,.012],[y+.001,.046],[y+.004,.053],
      [y+.01,.053],[y+.014,.05],[y+.038,.012]]
    for(let i=1;i<profile.length;i++){
      if(i===3){
        rubbed(s,X,-.061,.486,y+.004,.006,.053,aged(head,j===1?1.138:.898),7.131*j+3.43,fine)
        continue
      }
      fold(i===4?head:i===5?m:coal,-.061,.486,[profile[i-1],profile[i]])
    }
    for(const u of [left,right])g.face(profile.map(([h,d])=>point(u,h,d)),mill,[0,0,u<0?1:-1])
  }
  fold(iron,-.061,.465,[[.652,.026],[.659,.055],[.666,.056],[.672,.022]],true)
  // Bottom hem, one flexible gasket and a dark slot for condensate.
  fold(coal,-.061,.473,[[.337,.023],[.344,.049],[.36,.048],[.364,.022]],true)
  fold(head,-.061,.451,[[.333,.024],[.337,.051],[.345,.051],[.346,.031]],true)
  if(!fine)return
  for(const u of [-.331,.209])for(const y of [.33,.684]){
    s.nut(aged(nickel,.77),u,y,.028,.0065,.0028)
    runoff(b,point(u,y-.004,.028),X,.017,y<.4?.052:.113,oxide,u*113+y,3)
  }
  scuffs(b,point(-.266,.339,.051),[0,0,-1],X,.37,.002,25,steel,4)
}

// The folded edge holds the register drawer above the dryer access.
// Keep the centre of the work surface free for the stencil and inks.
export function apron(b:Bench){
  const {g,fine}=b
  const end=station(g,[1.4665,0,.037],X)
  end.fold(iron,0,1.029,[[.849,-.023],[.857,.009],[.872,.009]])
  end.fold(aged(iron,1.207),0,1.029,[[.89,.009],[.895,-.012]])
  for(const u of [-.5145,.5145])g.face([end.point(u,.849,-.023),end.point(u,.857,.009),
    end.point(u,.89,.009),end.point(u,.895,-.012)],iron,[0,0,-u])
  rubbed(end,X,0,1.029,.872,.018,.009,aged(head,.744),9.12,fine)
  // The stock stop is a bent steel return catching the back of a loose
  // sheet. Its hem and the two lower studs face the loading side.
  const frame=station(g,[1.1635,0,-.307],X)
  frame.fold(aged(iron,.829),0,.092,[[.951,-.004],[.96,.044],[1.002,.037],
    [1.064,.014],[1.073,.002],[1.042,-.011]],true)
  frame.block(iron,0,.155,.911,.927,-.062,.083)
  g.box(aged(iron,.971),[1.029,.917,-.098],[.563,.013,.169],.003)
  g.box(aged(mill,.921),[1.026,.926,-.11],[.538,.009,.112])
  for(const z of [-.164,-.052])
    g.box(aged(nickel,.89),[1.027,.932,z],[.527,.008,.01])
  if(!fine)return
  for(const u of [-.058,.058])frame.nut(nickel,u,.919,.083,.006,.002)
  for(const u of [-.417,-.294,.286,.421]){
    end.nut(aged(steel,.738),u,.864,.009,.006,.002)
  }
  scuffs(b,[.798,.9305,-.112],X,Y,.381,.041,53,oxide,12)
  scuffs(b,[1.414,.914,-.419],Z,Y,.901,.019,33,head,17)
  // A roll pin at the grip and two collars reinforce the crank. The
  // bearing never projects past the rounded end of the handle.
  g.turn(iron,[1.069,1.061,.155],[[.226,.044],[.232,.049],[.259,.045],[.264,.032],
    [.264,.022],[.251,.018]],12)
  g.pipe(aged(nickel,.824),[1.317,1.061,.155],[1.34,1.061,.155],.014,6)
  g.pipe(iron,[1.379,1.245,.112],[1.389,1.245,.112],.031,10)
  g.pipe(steel,[1.397,1.245,.112],[1.405,1.245,.112],.017,8)
}

// The right-hand magazine clip locks onto the job rail. Its stamped
// opening shows what is actually waiting in the rack behind the lever.
export function clip(b:Bench){
  const {g,fine}=b
  const s=station(g,[1.196,0,-.219],X)
  const {block,fold}=s
  block(head,.085,.033,1.326,1.563,-.012,.008)
  block(aged(iron,.861),-.064,.031,1.326,1.568,-.011,.007)
  block(steel,.014,.171,1.32,1.356,-.01,.011)
  block(iron,.008,.181,1.498,1.567,-.0125,.009)
  fold(nickel,.006,.127,[[1.534,.007],[1.547,.022],[1.562,.023],[1.574,-.012]],true)
  const paper=metal.grit(0xafa17d)
  // An off-white order slip caught under the return. Leave a visible
  // slit on the left edge as well as space for reaching the clamp.
  block(aged(paper,.682),.005,.111,1.367,1.519,-.008,-.002)
  block(paper,.014,.106,1.392,1.527,-.004,.002)
  if(!fine)return
  fold(aged(paper,.905),.014,.1058,[[1.379,.007],[1.396,.001]])
  for(const [v,y,w] of [[.019,1.47,.076],[.006,1.457,.05],[.009,1.448,.056],
    [.001,1.428,.039],[.042,1.428,.026],[.048,1.411,.013]])
    block(aged(mill,1.269),v,w,y,y+.004,.001,.0027)
  s.nut(burnish,-.061,1.535,.009,.009,.004)
  s.nut(iron,.069,1.338,.011,.007,.003)
  scuffs(b,[1.207,1.336,-.252],Z,X,.079,.011,37,head,3)
}

// Rolled channel crank between the square shaft seat and the fixed
// handle boss. The span tapers into the handle. Keep the dark root of
// the draw and a burnished margin along the exposed upper flange.
export function crank(b:Bench){
  const {g,fine}=b
  const z=.431,y=-.195,len=Math.hypot(y,z)
  const p=(t:number,h:number,x:number):V=>[x,1.474+y*t+h*z/len,-.084+z*t-h*y/len]
  const tab=(k:number,h:number)=>[
    p(k,-h,.496),p(k,-h,.53),p(k,-h+.004,.534),
    p(k,-h+.009,.534),p(k,-h+.013,.524),p(k,h-.012,.524),
    p(k,h-.008,.535),p(k,h-.003,.535),p(k,h,.531),p(k,h,.496),
  ]
  const a=tab(.078,.04),c=tab(.972,.027)
  const dim=aged(iron,.761),wash=aged(head,.837)
  const stock=[iron,nickel,head,dim,wash,dim,burnish,nickel,head,iron]
  for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length,h=[-1,-1,0,1,0,-1,0,1,1,0][i]
    const dir:V=[i===9?-1:1,(h*z)/len,(-h*y)/len]
    g.face([a[i],a[j],c[j],c[i]],stock[i],dir)
  }
  const end=p(.979,0,0)
  g.turn(aged(iron,.953),end,[[.464,0],[.464,.027],[.47,.036],
    [.535,.036],[.54,.029],[.54,0]],fine?14:8)
  if(!fine)return
  g.turn(nickel,end,[[.539,.018],[.544,.018],[.548,.013],[.548,0]],6,undefined,0,Math.PI*2,true)
  // Centre nut is captive on the shouldered washer.
  g.turn(iron,[0,1.477,-.084],[[.59,.054],[.598,.051],[.598,.029],[.595,.022]],18)
  g.turn(aged(steel,.858),[0,1.477,-.084],[[.594,.041],[.601,.038],[.602,.022],[.595,.019]],6,undefined,0,Math.PI*2,true)
  scuffs(b,p(.267,.001,.524),[0,y/len,z/len],X,.273,.008,79,head,8)
}
