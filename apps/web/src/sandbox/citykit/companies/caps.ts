import type { House } from './houses.ts'
import { wordmark } from './wordmarks.ts'
export type Letter={d:string; w:number}
const type=(w:number,d:string):Letter=>({w,d})
const slab=(...p:number[])=>{
  const path:string[]=[]
  for(let i=0;i<p.length;i+=2)path.push((i?'L':'M')+p[i]+' '+p[i+1])
  return path.join(' ')+' Z'
}

// Kern: stencil cuts are wide enough to survive the casting process.
// The diagonal is keyed into each vertical at the same height as the
// fascia's girder joint. These are drawn at final width, including ink.
const kern:Record<string,Letter>={
  K:type(97,'M0 0 L26 0 L26 100 L0 100 Z M32 39 L71 0 L97 0 L32 65 Z M35 70 L54 51 L97 100 L60 100 Z'),
  E:type(82,'M0 0 L82 0 L82 22 L27 22 L27 39 L70 39 L70 59 L27 59 L27 78 L82 78 L82 100 L0 100 Z'),
  R:type(94,'M0 0 L73 0 L92 19 L92 48 L77 63 L63 63 L94 100 L60 100 L32 66 L32 46 L63 46 L66 43 L66 25 L63 22 L26 22 L26 100 L0 100 Z'),
  N:type(94,'M0 0 L27 0 L69 57 L69 0 L94 0 L94 100 L67 100 L25 43 L25 100 L0 100 Z'),
}
// Orsini: a long lens barrel, open interruptions on the optical axis
// and an italic cut to echo the reticle. No right-angled shoulders.
const iris:Record<string,Letter>={
  O:type(122,'M50 0 L80 0 C111 0 125 13 121 42 L118 63 C115 87 99 100 71 100 L41 100 C10 100 -3 87 1 58 L4 37 C7 13 22 0 50 0 Z M51 17 C33 17 25 22 23 40 L20 60 C18 77 24 83 41 83 L70 83 C88 83 96 78 98 60 L101 40 C103 23 97 17 80 17 Z'),
  R:type(118,'M14 0 L91 0 C109 0 119 10 116 28 L115 36 C112 54 104 61 84 62 L111 100 L85 100 L48 48 L86 48 C93 48 96 44 97 36 L98 30 C99 21 96 17 88 17 L31 17 L19 100 L0 100 Z'),
  S:type(114,'M114 0 L111 18 L38 18 C24 18 21 39 35 39 L83 39 C107 39 113 50 110 69 C107 91 98 100 73 100 L0 100 L3 82 L74 82 C94 82 96 57 80 57 L33 57 C13 57 3 51 6 31 C9 9 19 0 41 0 Z'),
  I:type(33,'M14 0 L33 0 L19 100 L0 100 Z'),
  N:type(122,'M14 0 L37 0 L92 75 L103 0 L122 0 L108 100 L84 100 L29 25 L19 100 L0 100 Z'),
}
// House lettering follows the same 100-unit cap line as the engineering
// alphabet. Captions and model numbers retain their own drawing.
export function capital(letter:string,h:House):Letter {
  if(h.type==='industrial'&&kern[letter])return kern[letter]
  if(h.type==='optic'&&iris[letter])return iris[letter]
  const mark=wordmark(h.type,letter)
  if(mark)return mark
  const s=h.stem
  const w=83
  const r=w-s,b=100-s
  const y=h.type==='survey'?57:h.type==='precision'?43:50
  const t=Math.round(y-s*.5),u=t+s
  const corner=h.type==='cargo'?16:h.type==='care'?29:h.type==='solar'?7:h.type==='survey'?21:13
  const k=Math.min(corner,s+6)
  const p=Math.max(3,Math.round(k*.5))
  const a=slab
  switch(letter){
    case 'A':return type(92,a(0,100,35,0,57,0,92,100,92-s,100,86-s,81,6+s,81,s,100)+a(46,s,28,81-s,64,81-s))
    case 'B':return type(w,a(0,0,w-k,0,w,k,w,t-2,w-9,y,w,u+2,w,100-k,w-k,100,0,100)+a(s,s,r-p,s,r,s+p,r,t-p,r-p,t,s,t)+a(s,u,r-p,u,r,u+p,r,b-p,r-p,b,s,b))
    case 'C':return type(w,a(k,0,w,0,w,s,s+p,s,s,s+p,s,b-p,s+p,b,w,b,w,100,k,100,0,100-k,0,k))
    case 'D':return type(w,a(0,0,w-k,0,w,k,w,100-k,w-k,100,0,100)+a(s,s,r-p,s,r,s+p,r,b-p,r-p,b,s,b))
    case 'E':return type(76,a(0,0,76,0,76,s,s,s,s,t,66,t,66,u,s,u,s,b,76,b,76,100,0,100))
    case 'F':return type(76,a(0,0,76,0,76,s,s,s,s,t,63,t,63,u,s,u,s,100,0,100))
    case 'G':return type(w,a(k,0,w,0,w,s,s+p,s,s,s+p,s,b-p,s+p,b,r,b,r,u,44,u,44,t,w,t,w,100,k,100,0,100-k,0,k))
    case 'H':return type(w,a(0,0,s,0,s,t,r,t,r,0,w,0,w,100,r,100,r,u,s,u,s,100,0,100))
    case 'I':return type(s,a(0,0,s,0,s,100,0,100))
    case 'K':return type(w,a(0,0,s,0,s,45,w-s,0,w,0,36,47,w,100,w-s,100,s,57,s,100,0,100))
    case 'L':return type(70,a(0,0,s,0,s,b,70,b,70,100,0,100))
    case 'M':return type(110,a(0,0,s+2,0,55,53,108-s,0,110,0,110,100,110-s,100,110-s,s+8,55,53+2*s,s,s+8,s,100,0,100))
    case 'N':return type(w,a(0,0,s,0,r,100-2*s,r,0,w,0,w,100,r,100,s,2*s,s,100,0,100))
    case 'O':case '0':return type(w,a(k,0,w-k,0,w,k,w,100-k,w-k,100,k,100,0,100-k,0,k)+a(s+p,s,r-p,s,r,s+p,r,b-p,r-p,b,s+p,b,s,b-p,s,s+p))
    case 'P':case 'R':{
      const mid=Math.min(69,u+5)
      const tail=letter==='P'?[s,mid]:[w-26,mid,w,100,w-s-3,100,w-30-s,mid,s,mid]
      return type(w,a(0,0,w-k,0,w,k,w,mid-k,w-k,mid,...tail,s,100,0,100)+a(s,s,r-p,s,r,s+p,r,mid-s-p,r-p,mid-s,s,mid-s))
    }
    case 'S':return type(w,a(k,0,w,0,w,s,s+p,s,s,s+p,s,t-p,s+p,t,w-k,t,w,t+k,w,100-k,w-k,100,0,100,0,b,r-p,b,r,b-p,r,u+p,r-p,u,k,u,0,u-k,0,k))
    case 'T':return type(80,a(0,0,80,0,80,s,40+s*.5,s,40+s*.5,100,40-s*.5,100,40-s*.5,s,0,s))
    case 'U':return type(w,a(0,0,s,0,s,b-p,s+p,b,r-p,b,r,b-p,r,0,w,0,w,100-k,w-k,100,k,100,0,100-k))
    case 'V':return type(92,a(0,0,s,0,46,b,92-s,0,92,0,58,100,34,100))
    case 'X':return type(91,a(0,0,s+2,0,45,50-s,89-s,0,91,0,46+s,50,91,100,89-s,100,45,50+s,2+s,100,0,100,44-s,50))
    case 'Y':return type(90,a(0,0,s,0,45,57-s,90-s,0,90,0,45+s*.5,57,45+s*.5,100,45-s*.5,100,45-s*.5,57))
    case '1':return type(35,a(0,23,35-s,0,35,0,35,100,35-s,100,35-s,23,0,37))
    case '7':return type(78,a(0,0,78,0,78,s,31,100,30-s,100,78-s-4,s,0,s))
    case '9':return type(w,a(k,0,w-k,0,w,k,w,100-k,w-k,100,5,100,5,b,r-p,b,r,b-p,r,u,k,u,0,u-k,0,k)+a(s+p,s,r-p,s,r,s+p,r,t,s+p,t,s,t-p,s,s+p))
    case ' ':return type(35,'')
    default:throw Error('Missing display letter '+letter)
  }
}
