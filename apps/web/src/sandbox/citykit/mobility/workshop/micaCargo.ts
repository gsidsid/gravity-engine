// The crew sits in front of a low, ribbed load bed sized between the
// wheel towers. Two removable insulated parcel cassettes key into it.
// Only the short electric courier spends fragment work on these rays.
export const micaLoad=String.raw`
          if(mica){
            float rack=(.878-P.y)*inv.y;
            float hatch=P.z+D.z*rack;
            if(rack>.0&&rack<closest&&hatch<-.414){
              float x=P.x+D.x*rack;
              float shoe=1.-smoothstep(.019,.027+aa,abs(abs(x)-.314));
              float rib=smoothstep(.16,.22+aa*7.,abs(fract(x*12.)-.5));
              cabin=mix(vec3(.074,.094,.091)*(.88+.12*rib),vec3(.225,.238,.199),shoe)*fill;
              closest=rack;
            }
            for(int box=0;box<2;box++){
              if(box==1&&unit<8.)break;
              float rise=box==0?.183:.119;
              vec3 w=vec3(.226,rise,.313);
              vec3 p=vec3(box==0?.276:-.276,.874+rise,box==0?-1.199:-.873);
              vec3 a=(p-P-w*dir)*inv,b=(p-P+w*dir)*inv;
              float t=max(a.x,max(a.y,a.z));
              if(t<.0||t>closest||t>=min(b.x,min(b.y,b.z)))continue;
              vec3 edge=abs(P+D*t-p);
              vec3 shell=box==0?vec3(.192,.225,.222):vec3(.312,.21,.108);
              float hem=1.-smoothstep(.01,.015+aa,abs(edge.y-rise+.043));
              float lock=1.-smoothstep(.041,.047+aa,max(edge.x,abs(edge.y-.025)));
              float lug=smoothstep(.19,.208+aa,edge.x)*smoothstep(.269,.283+aa,edge.z);
              cabin=mix(shell*(a.y==t?1.:.79),vec3(.045,.051,.052),max(hem,max(lock,lug)))*fill;
              closest=t;
            }
          }
`
