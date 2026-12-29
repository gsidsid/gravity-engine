// SEN touring seats. Coordinates refer to the same trimmed pad as the
// intersection in roadGlass. Keep highlights and sewing on that surface
// so they disappear around the corner when seen through the other leaf.
export const gtTrim = String.raw`
              if(sumi){
                // Pressed magnesium back, a woven centre on a dark hide
                // surround, and a turned welt in the dye of that interior.
                vec3 shell=vec3(.073,.083,.092);
                vec3 grain=lotCode>=42.?vec3(.204,.166,.139):
                  lotCode>=21.?vec3(.167,.186,.196):vec3(.141,.17,.181);
                vec3 yarn=lotCode>=42.?vec3(.537,.348,.207):
                  lotCode>=21.?vec3(.311,.448,.48):vec3(.478,.467,.396);
                float aft=1.-smoothstep(-.735,-.116,paddingNormal.z);
                float under=size.y-r.y;
                float rim=abs(r.x)-(rest?.74:.68)*size.x;
                if(!rest){
                  // The shoulder wraps in by 29 mm at the top. The
                  // lower lumbar bolster thickens beside the rib insert.
                  rim+=.029*(1.-smoothstep(.008,.104,under));
                  rim+=.017*(1.-smoothstep(.012,.117,r.y+size.y));
                }
                float cushion=max(rim,(rest?.021:.043)-under);
                float core=1.-smoothstep(-.004-aa,.005+aa,cushion);
                float ridge=1.-smoothstep(.001,.010+aa,abs(cushion-.013));
                float piping=1.-smoothstep(.001,.0039+aa,abs(cushion-.009));
                float fold=1.-smoothstep(.001,.0063+aa,abs(cushion+.002));
                float thread=min(1.,.0044/aa);
                float tuck=1.-smoothstep(.002,.007+aa,abs(under-.023));
                vec3 cover=mix(grain*.748,leather,core);
                if(!rest){
                  // Breathable centre: shade the channel, then light
                  // only the edge of the stitch facing the clerestory.
                  float cell=fract(32.*(under+abs(r.x)*.18))-.5;
                  float insert=core*(1.-smoothstep(.004,.016,aa));
                  float flute=1.-smoothstep(.027,.216+aa*14.,abs(cell));
                  cover*=1.-.22*flute*insert;
                  cover+=.028*insert*(1.-smoothstep(.029,.171+aa*14.,abs(cell+.197)));
                }else{
                  cover*=1.-.27*tuck;
                }
                // Keep the rear shell below the sewn head pad clear
                // of the insert, with a folded lip and a matt liner.
                float band=1.-smoothstep(.005,.019+aa,abs(under-.053));
                if(!rest)cover=mix(cover,shell+.043*band,aft);
                cover*=1.-.39*fold;
                cover+=.028*ridge+yarn*(.338*piping*thread);
                // A recessed webbing guide has one grazing catchlight
                // on its lower lip. There is no bright outline in shade.
                if(!rest&&!second){
                  vec2 p=vec2(abs(r.x)-.082,under-.073);
                  vec2 box=abs(p)-vec2(.026,.004);
                  float slot=length(max(vec2(0.),box))+min(0.,max(box.x,box.y))-.009;
                  float lip=smoothstep(-.004,.011,p.y);
                  float inset=1.-smoothstep(-aa,aa,slot-.004);
                  float steel=1.-smoothstep(.001,.004+aa,abs(slot-.005));
                  cover=mix(cover,vec3(.027,.034,.038),inset);
                  cover+=vec3(.188,.194,.187)*steel*(.28+.72*lip)*thread;
                }
                upholstery=cover*(.68+.32*smoothstep(.0,size.y*1.65,r.y+size.y));
              }
`
