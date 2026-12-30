import type { Entry } from '../../urban/commons/plans'
import { type District, signs, plane, level, zinc, bronze, seal, down, Z } from '../../urban/commons/district'
import type { V } from '../../vessel/geometry'
import { inscription } from '../letterpress/cast'

// The pressure return and rain gutter are roll-formed sheet. Blend just
// this edge, where water or recirculating air follows the quarter turn.
function returnLip(d: District, edge:number, y:number, half:number) {
  const {t,ice,fine,p} = d
  const radius = ice ? .347 : .178
  const n = fine ? 7 : 3
  for(let k=0;k<n;k++) {
    const norm = (i:number): V => [0,Math.cos(i*Math.PI*.5/n),Math.sin(i*Math.PI*.5/n)]
    const a=norm(k), b=norm(k+1)
    const at = (s:number,u:V):V => [s*half,y-radius+radius*u[1],edge+radius*u[2]]
    t.face([at(-1,a),at(1,a),at(1,b),at(-1,b)],ice?p.shell:zinc,a,[a,a,b,b])
    for(const side of signs)
      t.face([[side*half,y-radius,edge],at(side,a),at(side,b)],p.rib,[side,0,0])
  }
  t.face(level(-half,half,y-radius,edge,edge+radius),d.iron,down)
}

function words(d: District,y:number,z:number,width:number,h:number) {
  if(!d.fine)return
  inscription(d.g, d.plan.name.toUpperCase(), [0,y,z+.009], width, h,
    d.signal, true, true, .017, d.ice ? 'ice' : d.dry ? 'badlands' : 'alpine')
}

// An open mews has a directory pier in place of a second covered gate.
// A separate low chair carries the opposite end of the night guide.
function directory(d:District) {
  const {t,box,p,accent,ice,mid,fine,dry} = d
  const x=-3.141
  if(!mid) {
    t.face(plane(x-1.006,x+1.006,0,4.06,.35),p.frame,Z)
    t.face(plane(x-1.006,x+1.006,3.18,4.06,.362),accent,Z)
    return
  }
  box(d.concrete,x,.542,0,2.154,1.084,1.293,.106)
  box(p.frame,x,2.47,0,1.948,3.164,.797)
  box(accent,x,3.764,.065,2.052,.611,.918)
  box(d.iron,x,2.317,.398,1.867,2.204,.129)
  box(p.rib,3.245,.662,0,.715,1.324,.818,.106)
  box(ice?zinc:bronze,3.245,1.214,0,.769,.132,.873)
  if(!fine)return
  box(d.signal,3.245,.89,.394,.492,.143,.052)
  box(d.shadow,x,3.1015,.457,1.494,.445,.026)
  inscription(d.g,d.plan.name.toUpperCase(),[x,3.114,.482],1.401,.247,
    d.signal,true,true,.01,ice?'ice':dry?'badlands':'alpine')
  const k = d.plan.courts[d.plan.entry[0]][3]
  const purpose = k === 'pool' ? 'BATHS' : k === 'play' ? 'PLAY' : k === 'grove' ? 'GARDEN' : 'FORUM'
  inscription(d.g,purpose,[x,1.581,.471],1.216,.196,
    d.signal,true,true,.01,ice?'ice':dry?'badlands':'alpine')
  // Enamel route plate and two raised index strips in the same case.
  for(const s of signs){
    box(p.trim,x+s*.86,2.298,.49,.074,2.014,.099)
    box(p.shell,x+s*.256,2.274,.466,.077,.678,.062)
  }
  box(accent,x,2.454,.476,.128,.305,.068)
  box(p.rib,x,2.17,.484,.737,.058,.093)
  box(seal,x,3.423,.499,1.741,.14,.333)
  box(d.signal,x,3.358,.555,1.366,.028,.129)
  d.g.lamp([x,3.326,.554],d.signal[0],2.48,-1)
}

export function gate(d: District,form:Entry[1],depth:number) {
  if(form==='pier')return directory(d)
  const {p,box,t,mid,ice,dry,fine} = d
  const works=form==='works', civic=form==='screen'
  const height=works?5.65:civic?4.71:4.165
  const edge=depth*.5
  const width=works?3.91:civic?4.013:3.712
  const cover=dry?d.trellis:ice?p.shell:d.p.flank
  const mark=works?d.accent:civic?d.shadow:p.trim
  if(!mid) {
    t.face(level(-width,width,height+.595,-edge,edge),cover,[0,1,0])
    t.face(plane(-width,width,height,height+.595,edge),mark,Z)
    for (const s of signs)
      t.face(plane(s*3.191-.311,s*3.191+.311,0,height,edge-.351),p.frame,Z)
    return
  }
  const span=edge-.412
  for(const side of signs){
    const x=side*3.191
    const wear=dry?bronze:p.rib
    box(p.frame,x,height-.061,0,.548,.438,depth-.072)
    for(const a of signs){
      const z=a*span
      box(d.concrete,x,.454,z,.863,.908,.822,.088)
      box(works?p.rib:p.frame,x,(height+.71)*.5,z,.534,height-.829,.552)
      if(!fine)continue
      box(wear,x,.873,z,.747,.161,.675)
      // Square sockets take a bolted bearer and one fabrication knee.
      box(p.trim,x,height-.408,z,.677,.306,.731)
      t.beam(wear,[x,height-1.476,z],[x-side*1.417,height-.071,z],.214,.316)
      for(const s of signs)
        t.pipe(zinc,[x+s*.187,height-.399,z+a*.334],
          [x+s*.187,height-.399,z+a*.397],.054,8)
    }
    if(civic||ice) {
      // A return screen protects the whole air curtain from crossflow.
      box(p.rib,x,.601,0,.35,.437,2*span-.468)
      box(ice?p.glass:d.shadow,x,(height+.494)*.5,0,.183,height-.998,2*span-.519)
      if(fine)for(const y of [1.21,1.486,height-.546])
        box(p.shell,x,y,0,.235,.086,2*span-.435)
    } else if(works) {
      t.pipe(cover,[x-side*.301,.413,-span],[x-side*.301,height+.123,-span],.161,fine?14:7)
      if(fine)for(const y of [1.356,2.936,4.516])
        t.pipe(p.rib,[x-side*.301,y,-span],[x-side*.301,y+.165,-span],.196,12)
    }
  }
  box(mark,0,height+.279,edge-.256,width*2-.073,.602,.512)
  box(p.frame,0,height+.157,-edge+.273,width*2-.073,.416,.546)
  if(works) {
    for(let i=-2;i<=2;i++){
      const x=i*1.283
      box(i===0?p.flank:p.frame,x,height+.244,0,.461,.507,depth-.837)
      if(fine)t.pipe(i%2?bronze:zinc,[x,height+.564,-edge+.311],[x,height+.564,edge-.426],.121,12)
    }
  } else if(dry) {
    // A sand screen can be removed one transverse blade at a time.
    const n=Math.ceil((depth-.999)/.587)
    for(let k=0;k<n;k++)
      box(k%3?cover:p.frame,0,height+.286,-edge+.49+(depth-.976)*(k+.5)/n,
        width*1.982,.326,(depth-.976)*.724/n)
  } else {
    box(cover,0,height+.422,-.202,width*2,.409,depth-.396)
    returnLip(d,edge-.011,height+.627,width+.018)
    if(fine)for(const x of [-2.166,0,2.166])
      box(ice?p.trim:zinc,x,height+.61,-.247,.1,.092,depth-.57)
  }
  const fascia=edge+(ice?.365:dry?.033:.194)
  box(d.iron,0,height+.217,edge+(fascia-edge)*.5-.024,5.519,.782,fascia-edge+.048)
  words(d,height+.233,fascia,5.194,.504)
  box(p.dark,0,height-.141,edge-.203,4.882,.187,.451)
  for(const a of signs)
    box(d.signal,a*1.203,height-.231,edge-.204,1.916,.026,.256)
  if(!fine)return
  d.g.lamp([0,height-.267,edge-.213],d.signal[0],3.47,-1)
  for(const s of signs) {
    const z = s*span
    // Downlight service covers slide out from the sides of the bearer.
    for(const a of signs) {
      box(p.rib,a*2.984,height+.252,z,.232,.502,.769)
      box(d.signal,a*2.984,height+.281,z+s*.391,.119,.185,.041)
    }
  }
}
