# Edits the ground shader for one measurement.
import sys
kind, p = sys.argv[1], 'src/sandbox/land/ground.ts'
s = open(p).read()
def r(a, b):
    global s
    assert s.count(a) == 1, a
    s = s.replace(a, b)
if kind in ('solid', 'bare'):
    r("  if(p.x>aperture.x&&p.x<aperture.z&&p.z>aperture.y&&p.z<aperture.w)discard;\n", "")
if kind == 'bare':
    r("  if(!hidden){\n", "  hidden=true;if(!hidden){\n")
open(p, 'w').write(s)
