import { goodsGLSL } from './merchStock.ts'

// This is part of the stock 71 room branch only. All hits are clipped to
// a single compartment. At long range the shelf is reduced to one filtered
// surface before the ordinary displayWindow distance fade takes over.
export const merchGLSL=String.raw`
${goodsGLSL}
float stockHeight(float y,vec2 id){
  return min(y-.241,2.537+.716*paneHash(id+98.7));
}

int stockKind(int trade,float bay,float shelf){
  // A run of shelves can specialise in one kind of merchandise, but
  // leave a few empty stations and smaller mixed cartons between runs.
  if(shelf<.081)return -1;
  if(shelf>.855)return 8;
  if(shelf>.716)return 7;
  float stock=fract(.881*bay+.359*shelf);
  if(trade==0)return stock<.248?0:stock<.512?1:stock<.728?4:6;
  if(trade==1)return stock<.293?6:stock<.671?5:4;
  return stock<.325?2:stock<.672?3:5;
}

vec3 merchBay(vec3 q,vec3 normal,vec3 d,vec3 room,vec2 id,int code,float px,out vec3 lamp){
  bool side=code>=18;
  int trade=side?code-18:code-12;
  vec2 p=side?q.zy-vec2(2.44,.126):q.xy-vec2(.106,.075);
  vec3 view=side?vec3(d.z,d.y,abs(d.x)):d;
  vec2 size=vec2(side?room.z-2.996:room.x-.233,stockHeight(room.y,id)-(side?.178:.075));
  float deep=side?.29:.459;
  lamp=vec3(0.);
  vec3 frame=trade==0?vec3(.208,.144,.083):trade==1?vec3(.26,.308,.303):vec3(.16,.153,.135);
  vec3 metal=vec3(.205,.224,.216),recess=vec3(.028,.032,.033);
  // An end panel closes the return. A side hit on a rear case should
  // never be mistaken for a second face full of stock.
  if((side?abs(normal.x):-normal.z)<.5)
    return frame*(.593+.37*baySpan(q.y/.841,.0,.934,px/.841));
  vec2 key=id+(side?vec2(137.,51.):vec2(0.));
  float count=max(1.,floor(size.x/(.939+.354*paneHash(key+31.2))+.5));
  float pitch=size.x/count;
  float col=clamp(floor(p.x/pitch),0.,count-1.);
  float bay=paneHash(vec2(col,149.)+key);
  float rows=clamp(floor(size.y/(.531+.255*bay)+.45),3.,5.);
  float rise=size.y/rows;
  float row=clamp(floor(p.y/rise),0.,rows-1.);
  vec2 seed=key+vec2(col*43.29,row*17.73);
  float sampleID=paneHash(seed+6.27);
  float style=paneHash(seed+118.5);
  int kind=stockKind(trade,bay,sampleID);
  vec2 local=p-vec2(col*pitch,row*rise);
  vec2 opening=vec2(pitch-.059,rise-.051);
  vec2 pos=local-vec2(.0295,.036);
  vec2 edge=min(pos,opening-pos);
  float border=min(edge.x,edge.y);
  float line=clamp(px/max(.39,view.z),.00047,.155);
  float rail=roomLine(local.y-.012,.009,line);
  vec3 rim=mix(frame,metal,rail);
  rim*=.66+.32*roomLine(border+.006,.004,line);
  float ticket=bayStrip(local.x,.106,.261,line)*bayStrip(local.y,.004,.031,line);
  rim+=ticket*vec3(.46,.43,.311);
  vec3 low=mix(recess,frame*(.314+.47*style),step(0.,float(kind)));
  low=mix(low,rim,1.-smoothstep(-line,line,border));
  if(line>.047)return low;
  if(border<=.0)return rim;

  // A warm task strip is recessed in the top rebate, not painted across
  // the goods. This remains multiplied by the room's real power circuit.
  vec3 origin=vec3(pos,0.);
  vec3 inv=(step(vec3(0.),view)*2.-1.)/max(abs(view),vec3(.00001));
  vec3 dim=vec3(opening,deep);
  vec3 reach=(mix(vec3(0.),dim,step(vec3(0.),view))-origin)*inv;
  Inside h;
  h.t=min(reach.x,min(reach.y,reach.z));
  h.n=-sign(inv)*vec3(h.t==reach.x,h.t==reach.y&&h.t!=reach.x,h.t!=reach.x&&h.t!=reach.y);
  h.paint=h.n.z<-.5?recess+frame*.121:frame*.501;
  h.shine=0.;
  if(kind>=0)stockUnit(origin,view,inv,dim,style,kind,line,h);
  vec3 at=origin+h.t*view;
  vec3 gap=min(at,dim-at)+abs(h.n)*.087;
  float shade=min(gap.x,min(gap.y,gap.z));
  float shadeEdge=.493+.507*smoothstep(.0,.076,shade);
  float direct=.618+.322*h.n.y+.354*max(0.,-h.n.z);
  float occlusion=1.-.52*at.z/deep;
  vec3 value=max(vec3(.002),h.paint)*(shadeEdge*direct*occlusion);
  if(h.shine==0.){
    float strip=step(.38,bay)*step(h.n.y,-.5)*bayStrip(at.z,.048,.081,line);
    lamp+=vec3(.913,.843,.661)*strip;
    float pin=step(.9,abs(h.n.x))*baySpan(at.z/.063,.172,.336,line/.063)*
      baySpan(at.y/.053,.362,.513,line/.053);
    value*=1.-.78*pin;
  }
  vec3 nearView=mix(rim,value,smoothstep(.0,line,border));
  float blend=smoothstep(.025,.047,line);
  lamp*=1.-blend;
  return mix(nearView,low,blend);
}
`
