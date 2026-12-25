"""Check the JavaScript two-body kernel against a separate SciPy integrator."""
import json, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.integrate import solve_ivp
from solve import MU, fly, independent_solution, TARGET
folder = Path(__file__).resolve().parent

def node(cmd, stdin=''):
    return json.loads(subprocess.run(['node','--input-type=module','-e',cmd],input=stdin,
                     capture_output=True,text=True,cwd=folder,check=True).stdout)
cases=[]
rng = np.random.default_rng(358)
for i in range(24):
    r0=rng.uniform(180000.,340000.)
    f=[.95,1.18,np.sqrt(2)-1e-8,np.sqrt(2),np.sqrt(2)+1e-8,1.73][i%6]
    q,_=np.linalg.qr(rng.normal(size=(3,3)))
    cases.append(dict(r=(q[:,0]*r0).tolist(),v=(q[:,1]*f*np.sqrt(MU/r0)).tolist()))
actual=node("""
import fs from 'node:fs';
import {coast} from './flight.mjs';
console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(s=>coast(s,3600,1e11))));
""",json.dumps(cases))
def rhs(t,z):
    r=z[:3]
    return np.r_[z[3:],-MU*r/np.linalg.norm(r)**3]
pe=[];ve=[]
for case,calc in zip(cases,actual,strict=True):
    ref=solve_ivp(rhs,[0,3600],case['r']+case['v'],rtol=1e-13,atol=1e-12,method='DOP853')
    assert ref.success
    diff=ref.y[:,-1]-np.array(calc['r']+calc['v'])
    pe.append(np.linalg.norm(diff[:3]));ve.append(np.linalg.norm(diff[3:]))
print('24 one-hour 3D coasts vs SciPy. Max position discrepancy (m):',max(pe))
print('Max velocity discrepancy (m/s):',max(ve))
assert max(pe)<.001 and max(ve)<1e-6
data=node("""
import {solution, initial,advance,system} from './fixtures.mjs';
console.log(JSON.stringify({cmd:solution,final:advance(initial(),system.finish,solution).s}));
""")
p=data['cmd']; c=[p[0]['us']*1e-6,p[0]['angle'],p[1]['us']*1e-6,p[1]['angle']]
# solve.py uses the exact half-period. Align its integration time to the JS
# microsecond boundary for the cross-check, then restore it for optimization.
import solve
original=solve.T
solve.T=(p[1]['at']+p[1]['us'])*1e-6
ref=fly(c)
solve.T=original
s=data['final']
d=ref-np.array(s['r'][:2]+s['v'][:2]+[s['mass']])
print('Finite plan max discrepancy (m, m/s, kg):',np.linalg.norm(d[:2]),np.linalg.norm(d[2:4]),abs(d[4]))
assert np.linalg.norm(d[:2])<.001 and np.linalg.norm(d[2:4])<1e-6 and abs(d[4])<1e-7
assert np.allclose(independent_solution(),c,atol=1e-6,rtol=0)
print('PASS')
