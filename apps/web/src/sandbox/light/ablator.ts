import { wear } from './wear'

// Entry shields: blocks of ablator laid in rings around the point that meets
// the air first, with a strip of filler in every joint. Heat chars the binder,
// frees grey fibres and drags both downstream.

export const ablator =
  wear +
  String.raw`
// lag: how much hotter or cooler than its neighbours a spot runs.
struct Ablator{vec3 albedo;float rough;float ao;vec3 bump;float lag;};
// p and n in body axes, x forward. centre is where the nose's curve is struck
// from, radius its size, block the width of one ring, all in metres. left is
// the share of the coating that remains, px a pixel's width in metres.
Ablator ablatorAt(vec3 p,vec3 n,float centre,float radius,float block,float left,float px){
  Ablator s;
  float r=max(length(p.yz),1e-4),bend=atan(r,p.x-centre);
  float m=bend*radius/block,ring=floor(m+.5);
  float girth=6.2831853*sin(min(ring*block/radius,1.5708))*radius;
  float count=max(1.,floor(girth/(block*1.22)+.5));
  float turn=atan(p.z,p.y)*.15915494+.5+wearHash(vec2(ring,3.7));
  float a=fract(turn)*count,cell=floor(a);
  vec2 id=vec2(ring,cell);
  // Distance to the joint along each side of the block.
  vec2 at=vec2((m+.5-ring)-.5,a-cell-.5);
  vec2 size=vec2(block,6.2831853*r/count);
  vec2 side=(.5-abs(at))*size;
  if(count<1.5)side.y=1.;
  // Blocks are sawn by hand and never quite the same width.
  float gap=.0022+.0016*wearHash(id+9.1);
  float joint=min(side.x,side.y);
  float seen=1.-smoothstep(.004,.03,px);
  float filler=(1.-smoothstep(gap,gap+.0012+px,joint))*mix(min(1.,3.*gap/(px+gap)),1.,seen);
  float batch=wearHash(id+21.3),other=wearHash(id+47.9);

  // Along the flow and around it, for whatever the air has dragged.
  vec3 outward=vec3(0.,p.yz/r);
  vec3 down=normalize(vec3(-sin(bend),cos(bend)*outward.yz)),round_=vec3(0.,-outward.z,outward.y);
  float broad=wearCloud(p*vec3(2.3,2.9,2.9)+3.1,px*2.6);
  // Streaks keep their place around the nose and widen as it does.
  float pole=smoothstep(.02,.3,r/radius);
  float drag=mix(.5,wearNoise(vec3(outward.yz*13.,bend*radius*1.7)),pole);
  float dragged=mix(.5,wearNoise(vec3(outward.yz*47.,bend*radius*2.3)),pole);
  float hair=mix(.5,wearNoise(vec3(outward.yz*139.,bend*radius*3.1)),pole*(1.-smoothstep(.003,.014,px)));
  dragged=.4*drag+.35*dragged+.25*hair;
  float fibre=wearNoise(p*vec3(410.,330.,370.))*(1.-smoothstep(.0008,.004,px))+.5*smoothstep(.0008,.004,px);
  float pores=wearNoise(p*137.+5.)*(1.-smoothstep(.002,.01,px))+.5*smoothstep(.002,.01,px);

  float spent=1.-clamp(left,0.,1.);
  float front=1.-smoothstep(.25,2.1,bend);
  float burn=clamp(spent*(1.35+.75*front)+(broad-.5)*.55*smoothstep(0.,.15,spent)+(drag-.5)*.3*smoothstep(0.,.2,spent)+.12*(other-.5)*spent,0.,1.);
  // Fresh: sealed tan fibre, each block from its own batch.
  vec3 fresh=mix(vec3(.27,.205,.14),vec3(.34,.28,.21),batch)*(.76+.2*other+.28*broad);
  fresh*=.93+.14*fibre;
  fresh=mix(fresh,vec3(.15,.11,.08),.45*smoothstep(.62,.8,broad)*(1.-front));
  vec3 baked=vec3(.13,.066,.032)*(.8+.4*batch);
  vec3 coal=mix(vec3(.026,.023,.022),vec3(.052,.047,.044),.6*batch+.4*pores);
  vec3 ash=vec3(.23,.215,.2);
  vec3 c=mix(fresh,baked,smoothstep(.03,.28,burn));
  c=mix(c,coal,smoothstep(.2,.52,burn));
  float grey=smoothstep(.4,.78,dragged+.1*(pores-.5)+.22*(broad-.5))*smoothstep(.3,.8,burn);
  c=mix(c,ash*(.7+.5*fibre),grey*.42);
  // The filler outlasts the blocks: pale before the heat, a dark ridge after.
  vec3 putty=mix(vec3(.17,.145,.12),vec3(.045,.04,.038),smoothstep(.05,.4,burn));
  c=mix(c,putty,filler);
  // Char shrinks and cracks inside each block.
  float craze=abs(wearNoise(p*vec3(31.,37.,34.)+batch*9.)-.5);
  craze=(1.-smoothstep(.0,.028+px*9.,craze))*smoothstep(.45,.8,burn)*(1.-smoothstep(.004,.016,px));
  c*=1.-.6*craze;
  // Where nothing remains the laminate under the bond line shows.
  float bare=smoothstep(.1,.02,left+.3*(broad-.5)+.12*(dragged-.5)+.05*(batch-.5));
  c=mix(c,vec3(.07,.058,.047)*(.75+.5*fibre)*(.6+.8*dragged),bare);

  s.albedo=c;
  s.rough=mix(mix(.72,.93,smoothstep(.1,.5,burn)),.62,bare)+.05*(pores-.5);
  s.ao=1.-.42*filler*(1.-smoothstep(.3,.8,burn))-.35*craze;
  // Rounded block edges, and each block seated at its own small angle.
  float lip=.011+.012*burn;
  vec2 slope=-sign(at)*smoothstep(vec2(lip),vec2(gap),side)*(1.-filler)*mix(.55,.3,smoothstep(.2,.6,burn));
  if(count<1.5)slope.y=0.;
  slope*=seen;
  slope+=(vec2(batch,other)-.5)*.02;
  // The middle of the nose has no direction of its own.
  slope+=vec2(pores-.5,fibre-.5)*mix(.1,.34,burn);
  s.bump=-(down*slope.x+round_*slope.y)*smoothstep(0.,.35*block,r);
  s.bump-=n*dot(s.bump,n);
  // Blocks differ in density, streaks of soot shield what is under them, and
  // proud filler and open cracks take more heat than the flat between.
  s.lag=(batch-.5)*.04+(broad-.5)*.2+(dragged-.5)*.16+.06*filler*seen+.05*craze-.04*grey;
  return s;
}
`
