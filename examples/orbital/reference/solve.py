"""Independent ground truth and design-time targeting. Optional: NumPy and SciPy.
No flight computer in the game runs this optimizer for a pilot.
"""
import numpy as np
from scipy.integrate import solve_ivp
from scipy.optimize import root

MU = 1e11
RI, RO = 125000., 192000.
A = (RI+RO)/2
T = np.pi*np.sqrt(A**3/MU)
V0 = np.sqrt(MU*(2/RI-1/A))-180.
VDEPOT = np.sqrt(MU/RO)
# Match velocity at a stand-off point 50 m inward of the hub.
TARGET = np.array([-RO+50, 0, 0, -VDEPOT])
F, VE = 24000., 2400.
def fly(command, start_mass=1390.):
    t1, angle1, t2, angle2 = command
    state = np.array([RI,0.,0.,V0,start_mass])
    for dt,thrust,angle in [(t1,F,angle1),(T-t1-t2,0.,0.),(t2,F,angle2)]:
        direction = np.array([np.cos(angle),np.sin(angle)])
        def rhs(t,z):
            r=z[:2]
            acc=-MU*r/np.linalg.norm(r)**3+thrust*direction/z[4]
            return [z[2],z[3],*acc,-thrust/VE]
        state=solve_ivp(rhs,(0,dt),state,method='DOP853',rtol=2e-13,atol=1e-12).y[:,-1]
    return state

def independent_solution():
    def error(cmd):
        return (fly(cmd)[:4]-TARGET)/[500,500,1,1]
    res=root(error,[10,np.pi/2,4.3,-np.pi/2],tol=1e-11)
    assert np.linalg.norm(error(res.x))<1e-7
    return res.x
if __name__=='__main__':
    sol=independent_solution()
    print('coast + burns (s)',repr(float(T)))
    print('burn s, inertial rad, burn s, inertial rad',sol.tolist())
    print('mass consumed(kg)',(sol[0]+sol[2])*10)
    print('station lead degrees',180-np.degrees(VDEPOT/RO)*T)
    print('arrival',fly(sol))
    print('naive finite',fly([139*(1-np.exp(-180/2400)),np.pi/2,139*(np.exp(-180/2400)-np.exp(-261/2400)),-np.pi/2]))
    print('3 drums, same commands',fly(sol,1510))
