"""Check the release runner against independent mechanical references.

The transfer trajectory integrates body angular velocity with a time-varying
inertia tensor. Contact-free trajectories use only the authored inputs for
their initial conditions, rates, event times and actuator energy budgets.
"""
from __future__ import annotations

import copy
import hashlib
import json
import math
from pathlib import Path
import platform
import statistics
import subprocess
from time import perf_counter_ns

import numpy as np
import scipy
from scipy.integrate import solve_ivp
from scipy.spatial.transform import Rotation

HERE = Path(__file__).resolve().parent
BINARY = HERE.parents[1] / "target/release/gravity-mechanisms"


def source(name):
    return json.loads((HERE / f"{name}.json").read_text())


def run(data, hz=None, repeats=1):
    experiment = copy.deepcopy(data)
    args = [BINARY]
    if "scenario" in experiment:
        args.append("--fields")
    if hz:
        experiment.get("scenario", experiment)["model"]["cadence_hz"] = hz
    args.append("-")
    inp = json.dumps(experiment, sort_keys=True, allow_nan=False).encode()
    durations, first = [], None
    for _ in range(repeats):
        start = perf_counter_ns()
        out = subprocess.run(args, input=inp, capture_output=True, check=True, timeout=30)
        durations.append((perf_counter_ns() - start) * 1e-6)
        if first is None:
            first = out.stdout
        else:
            assert first == out.stdout, "different local replay bytes"
    report = json.loads(first)
    receipt = dict(input_sha256=hashlib.sha256(inp).hexdigest(),
                   output_sha256=hashlib.sha256(first).hexdigest(),
                   times_ms=durations, median_ms=statistics.median(durations))
    return report, receipt


def box_inertia(half):
    return np.diag((half @ half - half**2) / 3)


def arm_inertia(offset):
    return (offset @ offset) * np.eye(3) - np.outer(offset, offset)


def rotate(q, w, duration, tensor):
    """Quaternion plus body rate ODE with exact eigen-free tensor solve."""
    def rhs(t, y):
        q, w = y[:4], y[4:7]
        inertia, slope = tensor(t)
        rhs_moment = -np.cross(w, inertia @ w) - slope @ w
        dw = np.linalg.solve(inertia, rhs_moment)
        dq = np.r_[q[3]*w + np.cross(q[:3], w), -q[:3]@w] / 2
        return np.r_[dq, dw, -0.5*(w@slope@w)]

    result = solve_ivp(rhs, (0., duration), np.r_[q, w, 0.], method="DOP853",
                       rtol=5e-13, atol=5e-14, max_step=duration/12)
    assert result.success, result.message
    y = result.y[:, -1]
    return y[:4] / np.linalg.norm(y[:4]), y[4:7], y[7]


def piston_truth(sc):
    model = sc["model"]
    group, = model["groups"]
    a, b = group["members"]
    joint, = model["joints"]
    piston = joint["piston"]
    assert set(sc["initial_orders"][0]["command"]) == {"prime"}
    assert sc["segments"][1]["orders"][0]["command"]["detach"]["powered"]
    assert "acceleration_m_s2" not in model and "boundaries" not in model
    assert all("orientation_xyzw" not in part and "form" not in part for part in (a, b))
    supply = model["harness"]["network"]["ports"]
    gas = sum(d["units"] for d in supply.values() if d["dimension"] == "mg")
    mass = np.array([a["dry_kg"], b["dry_kg"] + gas * 1e-6])
    m0 = mass.sum()
    dims = np.array([p["half_extents_m"] for p in (a, b)])
    units = np.array([box_inertia(d) for d in dims])
    positions = np.array([p["position_m"] for p in (a, b)])
    initial_center = mass @ positions / m0
    velocity = np.array(group["velocity_m_s"])
    omega = np.array(group["spin_rad_s"])
    duration = int(piston["fill_us"]) * 1e-6
    transfer = np.array([1., -1.]) * piston["dose_mg"] * 1e-6
    slopes = transfer / duration
    times = np.cumsum([int(i["duration_us"]) for i in sc["segments"]]) * 1e-6
    release, end = times[1], times[-1]
    assert duration <= release

    def tensor(t):
        weights = mass + slopes*t
        offsets = positions - weights @ positions / m0
        per_kg = units + np.array([arm_inertia(r) for r in offsets])
        # The derivative of the center cancels because sum m_i r_i is zero.
        return (np.einsum("i,ijk->jk", weights, per_kg),
                np.einsum("i,ijk->jk", slopes, per_kg))

    q, w, work = rotate([0., 0., 0., 1.], omega, duration, tensor)
    wet, _ = tensor(duration)
    zero = np.zeros((3, 3))
    q, w, _ = rotate(q, w, release-duration, lambda _: (wet, zero))
    attitude = Rotation.from_quat(q)
    weights = mass + transfer
    offsets = positions - weights @ positions / m0
    socket = a["sockets"]["1"]
    direction = np.array(socket["outward"])
    mount = np.array([p["sockets"]["1"]["offset_m"] for p in (a, b)])
    assert math.dist(*(offsets + mount)) < 1e-12
    J = np.cross(mount, np.array([-direction, direction]))
    dw = np.array([np.linalg.solve(u*m, j) for u, m, j in zip(units, weights, J)])
    compliance = np.sum(1 / weights) + np.sum(J*dw)
    available = piston["charge_nj"] * 1e-9 * piston["efficiency"]
    impulse = min(piston["max_impulse_ns"], math.sqrt(2 * available / compliance))
    assert 0 <= work <= piston["pump_nj"]*1e-9
    predicted = {}
    for i, member in enumerate((a, b)):
        inertia = weights[i]*units[i]
        sign = 2*i - 1
        local_v = np.cross(w, offsets[i]) + sign*impulse*direction / weights[i]
        v = velocity + attitude.apply(local_v)
        center = initial_center + release*velocity + attitude.apply(offsets[i])
        spin = w + impulse*dw[i]
        q_end, w_end, _ = rotate(q, spin, end-release, lambda _: (inertia, zero))
        final = Rotation.from_quat(q_end)
        predicted[member["id"]] = dict(center=center+v*(end-release), velocity=v, attitude=final,
                                      spin=final.apply(w_end), mass=weights[i])
    return dict(pump_work=work, impulse=attitude.apply(direction*impulse),
                work=0.5*compliance*impulse**2, state=predicted,
                release_us=int(round(release*1e6)), fill_us=int(round(duration*1e6)))


def piston_comparison(truth, report):
    events = {}
    for row in report["events"]:
        key, = row["effect"]
        events[key] = row
    origin = int(report["initial"]["at_us"])
    assert int(events["split"]["at_us"]) - origin == truth["release_us"]
    assert int(events["charged"]["at_us"]) - origin == truth["fill_us"]
    split = events["split"]["effect"]["split"]
    audit = report["final_state"]["audit"]
    errors = dict(position_m=0., velocity_m_s=0., attitude_rad=0., spin_rad_s=0., mass_kg=0.,
                  work_j=abs(split["work_j"]-truth["work"]),
                  impulse_ns=math.dist(split["impulse_on_second_ns"], truth["impulse"]),
                  pump_work_j=abs(audit["exchange"]["pump_work_j"]-truth["pump_work"]),
                  angular_residual_nms=math.hypot(*audit["angular_residual_nms"]),
                  energy_residual_j=abs(audit["energy_residual_j"]))
    for b in report["final_state"]["bodies"]:
        expected = truth["state"][b["id"]]
        actual = report["final_state"]["members"][str(b["id"])]
        attitude = Rotation.from_quat(actual["attitude_xyzw"])
        values = dict(position_m=math.dist(expected["center"], b["center_m"]),
                      velocity_m_s=math.dist(expected["velocity"], b["velocity_m_s"]),
                      attitude_rad=(expected["attitude"].inv()*attitude).magnitude(),
                      spin_rad_s=math.dist(expected["spin"], b["spin_rad_s"]),
                      mass_kg=abs(expected["mass"]-b["mass_kg"]))
        for k, v in values.items():
            errors[k] = max(errors[k], v)
    limits = dict(position_m=0.001, velocity_m_s=0.001, attitude_rad=0.001, spin_rad_s=0.01,
                  mass_kg=1e-9, work_j=1e-9, impulse_ns=0.01, pump_work_j=1e-4,
                  angular_residual_nms=0.001, energy_residual_j=0.1)
    for k, limit in limits.items():
        assert errors[k] < limit, (k, limit, errors)
    return errors


def latch_comparison(sc, report):
    group, = sc["model"]["groups"]
    drive, = sc["model"]["drives"]
    setting = sc["initial_orders"][0]["command"]["drive"]
    frac = setting["level_ppm"] * 1e-6
    mass = sum(k["dry_kg"] for k in group["members"])
    velocity = np.array(group["velocity_m_s"])
    force = np.array(drive["force_n"])*frac
    spin = np.array(group["spin_rad_s"])
    center = np.average([k["position_m"] for k in group["members"]], axis=0)
    assert np.linalg.norm(np.cross(spin, force)) == 0.
    elapsed, on_time, joined = 0, 0, True
    for step in sc["segments"]:
        dt = int(step["duration_us"])
        enabled = max(0, min(dt, int(setting["duration_us"])-elapsed)) if joined else 0
        on_time += enabled
        elapsed += dt
        dv = force / mass * (enabled * 1e-6)
        center += (velocity*dt + dv*(dt-0.5*enabled))*1e-6
        velocity += dv
        for order in step["orders"]:
            joined = "dock" in order["command"]
    b, = report["final_state"]["bodies"]
    attitude = Rotation.from_quat(report["final_state"]["members"]["11"]["attitude_xyzw"])
    error = (attitude.inv()*Rotation.from_rotvec(spin*elapsed*1e-6)).magnitude()
    result = dict(position_m=math.dist(center, b["center_m"]),
                  velocity_m_s=math.dist(velocity, b["velocity_m_s"]), attitude_rad=error,
                  electronics_nj=on_time*drive["meter"]["power_mw"])
    assert result["position_m"] < 0.0001 and result["velocity_m_s"] < 1e-8
    assert error < 1e-9
    assert report["final_state"]["audit"]["exchange"]["electronics_nj"] == result["electronics_nj"]
    return result


def overload(sc, report):
    model = sc["model"]
    members = model["groups"][0]["members"]
    tensor = sum(p["dry_kg"]*(box_inertia(np.array(p["half_extents_m"])) +
                              arm_inertia(np.array(p["position_m"]))) for p in members)
    alpha = np.linalg.solve(tensor, model["drives"][0]["torque_nm"])[2]
    first_moment = members[1]["dry_kg"] * members[1]["position_m"][0]
    limit = model["joints"][0]["force_limit_n"]
    # Axial and tangential forces add in quadrature.
    expected = math.sqrt(math.sqrt((limit/first_moment)**2-alpha**2))/alpha
    origin = int(model["epoch_us"])
    event, = [e for e in report["events"] if "overload" in e["effect"]]
    actual = int(event["at_us"])-origin
    assert actual == math.ceil(expected*1e6), (actual, expected)
    return dict(expected_s=expected, observed_us=actual)


def exposure(tape, report):
    """Analytical three-section rotation, translation and calorimetry."""
    sc = tape["scenario"]
    model = sc["model"]
    g, = model["groups"]
    members = g["members"]
    held, coast = tape["inputs"]
    assert coast is None and len(members) == 3
    loads = {p["member"]: p for p in held["loads"]}
    drive, = model["drives"]
    control = sc["initial_orders"][0]["command"]["drive"]
    level = control["level_ppm"] / 1e6
    assert drive["id"] == control["drive"] and drive["member"] == members[0]["id"]
    powered = level * drive["force_n"][0]
    bus = model["harness"]
    tank = {p["id"]: 0 for p in members}
    for i, node in bus["network"]["ports"].items():
        if node["dimension"] == "mg":
            tank[bus["mounts"][i]] += node["units"]
    mass = np.array([p["dry_kg"] + 1e-6 * tank[p["id"]] for p in members])
    ix = mass * np.array([box_inertia(np.array(p["half_extents_m"]))[0, 0] for p in members])
    force = np.array([loads[p["id"]]["force_n"][0] for p in members])
    moment = np.array([loads[p["id"]].get("torque_nm", [0])[0] for p in members])
    for p in members:
        field = loads[p["id"]]
        assert p["position_m"][1:] == field["force_n"][1:] == [0, 0]
        assert field.get("torque_nm", [0, 0, 0])[1:] == [0, 0]
        assert field.get("point_m", [0, 0, 0])[1:] == [0, 0]
    heated = members[1]
    material = heated["heat"]["insulated"]
    power_mw = loads[heated["id"]]["heat_mw"]
    failure = (heated["core_limit_k"] - material["temperature_k"]) * material["capacity_j_k"]
    fail_us = math.ceil(failure * 1e9 / power_mw)
    field_us, coast_us = [int(row["duration_us"]) for row in sc["segments"]]
    assert 0 < fail_us < field_us < int(control["duration_us"])
    pre, post, idle = fail_us * 1e-6, (field_us-fail_us)*1e-6, coast_us*1e-6

    def advance(rate, coupled, free):
        at_break = rate + coupled*pre
        at_coast = at_break + free*post
        integral = 0.5*(rate+at_break)*pre + 0.5*(at_break+at_coast)*post + at_coast*idle
        return at_coast, integral

    v0, w0 = g["velocity_m_s"][0], g["spin_rad_s"][0]
    v, x = advance(v0, (sum(force)+powered)/sum(mass), force/mass)
    w, angle = advance(w0, sum(moment)/sum(ix), moment/ix)
    kinetic_delta = 0.5 * (mass @ (v*v - v0*v0) + ix @ (w*w - w0*w0))
    temperatures = [p["heat"]["insulated"]["temperature_k"] for p in members]
    temperatures[1] += power_mw * field_us * 1e-9 / material["capacity_j_k"]
    controller_nj = drive["meter"]["power_mw"] * fail_us
    temperatures[0] += controller_nj * 1e-9 / members[0]["heat"]["insulated"]["capacity_j_k"]
    epoch = int(model["epoch_us"])
    effects = [e for e in report["events"] if {"failure", "split"} & set(e["effect"])]
    assert len(effects) == 3 and all(int(e["at_us"]) - epoch == fail_us for e in effects)
    state = report["final_state"]
    assert len(state["bodies"]) == 3
    rows = []
    for i, p in enumerate(members):
        b, = [b for b in state["bodies"] if b["id"] == p["id"]]
        actual = state["members"][str(p["id"])]
        predicted = Rotation.from_rotvec([angle[i], 0, 0])
        error = predicted.inv()*Rotation.from_quat(actual["attitude_xyzw"])
        rows.append(dict(position_m=math.dist(b["center_m"], [p["position_m"][0]+x[i], 0, 0]),
                         velocity_m_s=math.dist(b["velocity_m_s"], [v[i], 0, 0]),
                         attitude_rad=error.magnitude(),
                         spin_rad_s=math.dist(b["spin_rad_s"], [w[i], 0, 0]),
                         mass_kg=abs(b["mass_kg"]-mass[i]),
                         temperature_k=abs(actual["core_k"]-temperatures[i])))
    peaks = {k: max(row[k] for row in rows) for k in rows[0]}
    exchange = state["audit"]["exchange"]
    assert exchange["external_heat_nj"] == str(power_mw*field_us)
    assert exchange["electronics_nj"] == controller_nj
    peaks["work_j"] = abs(exchange["external_work_j"]-kinetic_delta)
    for key, value in peaks.items():
        assert value < (1e-3 if key in ("position_m", "attitude_rad") else 1e-8), (key, value)
    return dict(failure_us=fail_us, thermal_input_nj=exchange["external_heat_nj"],
                electronics_nj=controller_nj, peak_error=peaks)


def rapid_switches(count=80):
    """Two rigid pieces coasting on their shared spin axis through 160 edits."""
    sc = source("latch")
    sc["initial_orders"] = []
    sc["segments"] = []
    g = sc["model"]["groups"][0]
    g["spin_rad_s"] = [95., 0., 0.]
    sc["model"]["cadence_hz"] = 10000
    for k in range(2*count):
        cmd = {"dock": {"joint": 101}} if k % 2 else {"detach": {"joint": 101, "powered": False}}
        sc["segments"].append({"duration_us": "100", "orders": [{"seq": str(k+1), "command": cmd}]})
    report, receipt = run(sc, repeats=3)
    assert len(report["events"]) == 2*count
    pos, speed, angular, spin = [], [], [], []
    v = np.array(g["velocity_m_s"])
    w = np.array(g["spin_rad_s"])
    for k, snapshot in enumerate(report["trace"], 1):
        time_s = k * 1e-4
        assert snapshot["revision"] == k
        assert len(snapshot["bodies"]) == 1 + k % 2
        assert snapshot["network"]["links"]["1"]["enabled"] == (k % 2 == 0)
        for member in g["members"]:
            live = snapshot["members"][str(member["id"])]
            pos.append(math.dist(live["position_m"], member["position_m"] + v*time_s))
            speed.append(math.dist(live["velocity_m_s"], v))
            q = Rotation.from_quat(live["attitude_xyzw"])
            angular.append((q.inv()*Rotation.from_rotvec(w*time_s)).magnitude())
        spin.extend(math.dist(w, state["spin_rad_s"]) for state in snapshot["bodies"])
    assert max(pos) < 1e-7 and max(speed) < 1e-7 and max(angular) < 1e-7 and max(spin) < 1e-6
    a = report["final_state"]["audit"]
    assert abs(a["energy_residual_j"]) < 1e-6
    return dict(**receipt, cycles=count, spin_rad_s=w[0], cadence_hz=10000,
                peak_position_error_m=max(pos), peak_speed_error_m_s=max(speed),
                peak_angle_error_rad=max(angular), peak_spin_error_rad_s=max(spin),
                energy_residual_j=a["energy_residual_j"], audit=a["exchange"])


def tree(n=64):
    sc = source("latch")
    sc["initial_orders"] = []
    model = sc["model"]
    group = model["groups"][0]
    model["drives"] = []
    del model["harness"]
    part = group["members"][0]
    template = model["joints"][0]
    group.update(members=[], welds=[], spin_rad_s=[0.1,0.3,-0.2])
    model["joints"] = []
    for i in range(1,n+1):
        member = copy.deepcopy(part)
        member["id"] = i
        member["position_m"] = [1.2*(i-0.5*(n+1)), 0., 0.]
        member["sockets"]["2"] = dict(kind="spline",offset_m=[-0.6,0,0],outward=[-1,0,0])
        group["members"].append(member)
        if i < n:
            joint = copy.deepcopy(template)
            joint.update(id=i,ports=[[i,1],[i+1,2]])
            group["welds"].append(i)
            model["joints"].append(joint)
    releases = [dict(seq=str(i), command=dict(detach=dict(joint=i, powered=False)))
                for i in range(4,n,4)]
    capture = [dict(seq=str(n+i), command=dict(dock=dict(joint=i))) for i in range(4,n,4)]
    sc["segments"] = [dict(duration_us="100", orders=releases), dict(duration_us="1", orders=capture)]
    report, receipt = run(sc, repeats=3)
    counts = [len(step["bodies"]) for step in report["trace"]]
    assert counts == [n//4, 1]
    last = report["final_state"]
    assert last["revision"] == 2*len(capture)
    assert last["bodies"][0]["members"] == list(range(1,n+1))
    return dict(**receipt, members=n, edits=last["revision"], body_counts=counts,
                peak_errors={k:v for k,v in last["audit"]["exchange"].items() if k.startswith("peak_edit_")})


def active_groups(count=32):
    """Independent two-part groups, each with a power circuit and external drive."""
    seed = source("latch")
    sc = copy.deepcopy(seed)
    model = sc["model"]
    model.update(cadence_hz=120, groups=[], joints=[], drives=[])
    bus = dict(network=dict(ports={}, links={}), mounts={}, gates={})
    model["harness"] = bus
    sc.update(initial_orders=[], trace_every=0)
    releases, captures = [], []
    for i in range(count):
        left, right = 2*i+1, 2*i+2
        joint_id, drive_id = 1000+i, 2000+i
        group = copy.deepcopy(seed["model"]["groups"][0])
        group.update(velocity_m_s=[0.,0.,0.],spin_rad_s=[1.,0.,0.],welds=[joint_id])
        for m, index in zip(group["members"], [left, right]):
            m["position_m"][1] += 3*i
            m["id"] = index
        model["groups"].append(group)
        model["joints"].append(dict(seed["model"]["joints"][0],id=joint_id,ports=[[left,1],[right,1]]))
        drive = copy.deepcopy(seed["model"]["drives"][0])
        drive.update(id=drive_id,member=left)
        drive["meter"]["input"] = str(right)
        model["drives"].append(drive)
        link = str(i+1)
        for dest,src,owner in [(left,1,right),(right,2,left)]:
            bus["network"]["ports"][str(dest)] = seed["model"]["harness"]["network"]["ports"][str(src)]
            bus["mounts"][str(dest)] = owner
        route = dict(seed["model"]["harness"]["network"]["links"]["1"])
        route.update({"from":str(left),"to":str(right)})
        bus["network"]["links"][link] = route
        bus["gates"][link] = joint_id
        sc["initial_orders"].append(dict(seq=str(i+1), command=dict(
            drive=dict(drive=drive_id, level_ppm=500000, duration_us="1000000"))))
        releases.append(dict(seq=str(count+i+1),command=dict(detach=dict(joint=joint_id,powered=False))))
        captures.append(dict(seq=str(2*count+i+1),command=dict(dock=dict(joint=joint_id))))
    sc["segments"] = [dict(duration_us="300000", orders=releases),dict(duration_us="400000",orders=captures),
                      dict(duration_us="300000",orders=[])]
    report, receipt = run(sc,repeats=3)
    final = report["final_state"]
    assert len(final["bodies"]) == count and final["revision"] == 2*count
    assert final["audit"]["exchange"]["electronics_nj"] == count*2500*600000
    pos = max(abs(b["center_m"][0]-0.75) for b in final["bodies"])
    vel = max(abs(b["velocity_m_s"][0]-1.5) for b in final["bodies"])
    assert pos < 0.005 and vel < 1e-6, (pos,vel)
    return dict(**receipt,groups=count, peak_independent_bodies=2*count, simulated_s=1,
                events=len(report["events"]), steps=final["steps"], peak_position_error_m=pos,
                peak_speed_error_m_s=vel, electronics_nj=final["audit"]["exchange"]["electronics_nj"])


def impact_iterations():
    # Flat symmetric collision. The frictionless independent target has no
    # transverse impulse and transfers the incoming normal momentum.
    sc = source("impact")
    body = sc["model"]["groups"][0]
    mass = sum(p["dry_kg"] for p in body["members"])
    speed = body["velocity_m_s"][0]
    front = max(p["position_m"][0]+p["half_extents_m"][0] for p in body["members"])
    wall = sc["model"]["boundaries"][0]
    gap = wall["position_m"][0] - wall["half_extents_m"][0] - front
    predicted = gap/speed
    output = {}
    for extra, internal in [(0,1),(4,1),(8,1),(12,1),(16,1),(32,1),(0,2),(0,4),(0,8),(0,16),(0,32),(0,64)]:
        sc["model"]["extra_solver_iterations"] = extra
        sc["model"]["pgs_iterations"] = internal
        out, _ = run(sc)
        a = out["final_state"]["audit"]
        v = a["exchange"]["boundary_impulse_ns"]
        first, = [e for e in out["events"] if "failure" in e["effect"]]
        instant = (int(first["at_us"]) - int(out["initial"]["at_us"]))*1e-6
        output[f"extra={extra},pgs={internal}"] = dict(time_error_us=abs(instant-predicted)*1e6,
                             normal_error_ns=abs(v[0]+mass*speed),
                             lateral_ns=math.hypot(v[1],v[2]),
                             energy_residual_j=abs(a["energy_residual_j"]),
                             heat_j=a["exchange"]["contact_heat_j"])
    for row in output.values():
        assert row["time_error_us"] <= 1.000001 and row["energy_residual_j"] < 1e-6
    for key in ("normal_error_ns", "lateral_ns"):
        errors = [output[f"extra=0,pgs={n}"][key] for n in (1, 4, 8, 16, 32)]
        assert all(b < a for a, b in zip(errors, errors[1:])), (key, errors)
        assert errors[-2] < 1e-5 and errors[-1] < 1e-8
    assert abs(output["extra=0,pgs=16"]["heat_j"] - mass*speed**2/2) < 1e-8
    return output


def main():
    piston = source("piston")
    truth = piston_truth(piston)
    data = dict(machine=platform.machine(), python=platform.python_version(),
                numpy=np.__version__, scipy=scipy.__version__,
                executor_sha256=hashlib.sha256(BINARY.read_bytes()).hexdigest(),
                piston={}, latch={}, overload={}, exposure={}, runs={}, rapid_switches=rapid_switches(),
                tree=tree(), active_groups=active_groups(), impact_iterations=impact_iterations())
    for hz in (1000, 2000, 4000, 8000, 16000):
        report, _ = run(piston, hz)
        data["piston"][hz] = piston_comparison(truth, report)
    for key in ("position_m", "attitude_rad", "spin_rad_s", "energy_residual_j"):
        assert data["piston"][16000][key] < data["piston"][1000][key], key
    latch, rotor = source("latch"), source("overload")
    for hz in (60, 120, 240, 1000, 5000):
        data["latch"][hz] = latch_comparison(latch, run(latch, hz)[0])
        data["overload"][hz] = overload(rotor, run(rotor, hz)[0])
    fields = source("exposure")
    for hz in (60, 240, 1000, 4000, 16000):
        data["exposure"][hz] = exposure(fields, run(fields, hz)[0])
    for key in ("position_m", "attitude_rad"):
        assert data["exposure"][16000]["peak_error"][key] < data["exposure"][60]["peak_error"][key]
    for name in ("latch", "piston", "overload", "impact", "exposure"):
        report, receipt = run(source(name), repeats=3)
        end = report["final_state"]
        assert end["audit"]["gas_residual_mg"] == 0
        assert end["audit"]["electrical_residual_nj"] == 0
        assert end["audit"]["exchange"]["peak_edit_work_error_j"] < 1e-8
        receipt.update(steps=end["steps"], events=report["events"], audit=end["audit"])
        data["runs"][name] = receipt
    print(json.dumps(data, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
