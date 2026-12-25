//! Metered control loads have first priority. A cartridge accepts a metered
//! fraction only when both inputs, pump work and physical clearance are available.
use crate::{Assembly, Effect, FieldLoad, HeatStep, Id, Journal, Phase, Reason, Simulation};
use gravity_assembly::Part;
use gravity_networks::{Demand, Network};
use gravity_spatial::Vec3;
use petgraph::{graphmap::DiGraphMap, visit::Dfs};
use rapier3d_f64::parry::query::{ShapeCastOptions, cast_shapes};
use std::collections::{BTreeMap, BTreeSet};

pub(crate) struct Service {
    pub us: i64,
    pub on: BTreeSet<u64>,
    ready: BTreeSet<u64>,
    network: Network,
    external_nj: u128,
    thermal: BTreeMap<u64, HeatStep>,
}

struct Shift {
    assembly: Assembly,
    omega: Vec3,
    displacement: Vec3,
}
struct Blocked {
    roots: Vec<u64>,
    reason: Reason,
}

struct Press {
    shifts: BTreeMap<u64, Shift>,
    /// Pump work and waste heat per supplying rigid group.
    energy: BTreeMap<u64, (f64, f64)>,
}
fn drive_id(id: u64) -> Id {
    Id(id)
}
fn piston_id(id: u64) -> Id {
    Id(id | (1 << 63))
}

impl Simulation {
    pub(crate) fn refresh_routes(&mut self) {
        let h = &self.spec.harness;
        for (&id, l) in &mut self.bus.links {
            let connected = h.gates.get(&id).is_none_or(|g| self.joints[g].latched);
            let live = [l.from, l.to]
                .iter()
                .all(|p| self.members[&h.mounts[p]].failure.is_none());
            l.enabled = h.network.links[&id].enabled && connected && live;
        }
    }

    /// Upper bound before throughput and competition. Within a fixed
    /// topology these networks only discharge. If the next indivisible
    /// unit cannot be supplied, a smaller time subdivision cannot help.
    fn reachable_stock(&self, input: Id) -> u64 {
        let mut upstream = DiGraphMap::<Id, ()>::new();
        upstream.add_node(input);
        for l in self.bus.links.values().filter(|l| l.enabled) {
            upstream.add_edge(l.to, l.from, ());
        }
        let mut total = 0;
        let mut path = Dfs::new(&upstream, input);
        while let Some(id) = path.next(&upstream) {
            total += self.bus.ports[&id].units;
        }
        total
    }

    /// Gas in the store, charged cylinder and depressurized return all
    /// contributes to the member mass. No reaction mass leaves the chamber.
    pub(crate) fn gas(
        &self,
        network: &Network,
        priming: &BTreeSet<u64>,
        us: i64,
    ) -> Result<BTreeMap<u64, u64>, String> {
        let mut masses = self
            .spec
            .members
            .keys()
            .copied()
            .map(|id| (id, 0u64))
            .collect::<BTreeMap<_, _>>();
        for (id, p) in &network.ports {
            if p.dimension == "mg" {
                let m = masses
                    .get_mut(&self.spec.harness.mounts[id])
                    .ok_or("missing gas store")?;
                *m = m.checked_add(p.units).ok_or("gas store overflow")?;
            }
        }
        for (&id, j) in &self.spec.joints {
            if let Some(p) = j.piston {
                let state = self.joints[&id];
                let m = masses
                    .get_mut(&j.owner())
                    .ok_or("missing cylinder member")?;
                let dt = if priming.contains(&id) { us } else { 0 };
                let amount = p.meter(state.filled_us.checked_add(dt).ok_or("meter overflow")?)?[0];
                *m = m
                    .checked_add(state.spent_mg)
                    .and_then(|n| n.checked_add(amount))
                    .ok_or("cylinder mass overflow")?;
            }
        }
        Ok(masses)
    }

    fn allocation(&self, us: i64, pulses: bool) -> Result<Service, String> {
        let mut network = self.bus.clone();
        let mut requests = Vec::new();
        let mut on = BTreeSet::new();
        for (&id, d) in &self.spec.drives {
            let live = self.drives[&id];
            if live.level_ppm == 0
                || live.expires_us <= self.now()
                || self.members[&d.member].failure.is_some()
            {
                continue;
            }
            if let Some(e) = d.meter {
                let amount = e
                    .power_mw
                    .checked_mul(us as u64)
                    .ok_or("electrical demand overflow")?;
                requests.push(Demand {
                    id: drive_id(id),
                    priority: e.priority,
                    inputs: BTreeMap::from([(e.input, amount)]),
                });
            } else {
                on.insert(id);
            }
        }
        let mut ready = BTreeSet::new();
        if pulses {
            for (&id, j) in &self.spec.joints {
                let state = self.joints[&id];
                if !state.pending
                    || state.ready
                    || state.broken
                    || self.members[&j.owner()].failure.is_some()
                {
                    continue;
                }
                let p = j.piston.ok_or("requested a missing cartridge")?;
                // Only unreachable stock may suppress a completion edge.
                // The caller reconsiders all routes after a structural edit.
                if us > p.fill_us - state.filled_us {
                    continue;
                }
                let [gas, stored, pump] = p.due(state.filled_us, us)?;
                let inputs = [(p.gas, gas), (p.energy, stored + pump)]
                    .into_iter()
                    .filter(|(_, v)| *v > 0)
                    .collect::<BTreeMap<_, _>>();
                if inputs.is_empty() {
                    ready.insert(id);
                } else {
                    requests.push(Demand {
                        id: piston_id(id),
                        priority: 32768 + p.priority,
                        inputs,
                    });
                }
            }
        }
        let result = network.step(us as u64, &requests)?;
        for id in result.served {
            if id.0 >= 1 << 63 {
                ready.insert(id.0 ^ (1 << 63));
            } else {
                on.insert(id.0);
            }
        }
        Ok(Service {
            us,
            on,
            ready,
            network,
            external_nj: 0,
            thermal: BTreeMap::new(),
        })
    }

    pub(crate) fn enabled(&self) -> Result<BTreeSet<u64>, String> {
        Ok(self.allocation(1, false)?.on)
    }

    /// Rate demands in nJ/us are integers. Fractional nJ/us links use one
    /// microsecond metering while they could change a drive decision.
    pub(crate) fn plan_service(
        &self,
        max_us: i64,
        fields: &[FieldLoad],
    ) -> Result<Service, String> {
        let active = self
            .spec
            .drives
            .iter()
            .any(|(id, d)| d.meter.is_some() && self.drives[id].level_ppm > 0);
        let quantized = active
            && self.bus.links.values().any(|l| {
                l.enabled
                    && self.bus.ports[&l.from].dimension == "nJ"
                    && !l.per_sec.is_multiple_of(1_000_000)
            })
            && self.spec.drives.iter().any(|(id, d)| {
                self.drives[id].level_ppm > 0
                    && d.meter
                        .is_some_and(|m| self.reachable_stock(m.input) >= m.power_mw)
            });
        let mut us = if quantized { 1 } else { max_us };
        for (id, state) in &self.joints {
            if state.pending {
                let piston = self.spec.joints[id]
                    .piston
                    .ok_or("unknown metering device")?;
                let remaining = piston.fill_us - state.filled_us;
                if remaining < us && state.waiting == Some(Reason::MissingSupply) {
                    let [gas, stored, pump] = piston.due(state.filled_us, 1)?;
                    if self.reachable_stock(piston.gas) < gas
                        || self.reachable_stock(piston.energy) < stored + pump
                    {
                        continue;
                    }
                }
                us = us.min(remaining);
            }
        }
        if us > 1 && (active || self.joints.values().any(|j| j.pending)) {
            let first = self.allocation(1, true)?;
            let loses_service = |step: i64| -> Result<bool, String> {
                let next = self.allocation(step, true)?;
                Ok(next.on != first.on || !first.ready.is_subset(&next.ready))
            };
            if loses_service(us)? {
                let (mut ok, mut fail) = (1, us);
                while fail - ok > 1 {
                    let mid = ok + (fail - ok) / 2;
                    if loses_service(mid)? {
                        fail = mid;
                    } else {
                        ok = mid;
                    }
                }
                us = ok;
            }
        }
        for _ in 0..8 {
            let mut s = self.allocation(us, true)?;
            let mut heat = BTreeMap::<u64, u64>::new();
            for field in fields {
                heat.insert(field.member, field.heat_mw);
                s.external_nj += u128::from(field.heat_mw) * us as u128;
            }
            for &id in &s.on {
                let drive = self.spec.drives[&id];
                if let Some(m) = drive.meter {
                    *heat.entry(drive.member).or_default() += m.power_mw;
                }
            }
            let mut limit = us;
            for (&id, m) in &self.members {
                let core_limit = if m.failure.is_none() {
                    self.spec.members[&id].core_limit_k
                } else {
                    f64::MAX
                };
                let next = m.heat.trial(
                    us,
                    heat.get(&id).copied().unwrap_or(0),
                    core_limit,
                    m.roundoff_k,
                )?;
                if let Some(edge) = next.hit_us {
                    limit = limit.min(edge);
                }
                s.thermal.insert(id, next);
            }
            if us == limit {
                return Ok(s);
            }
            if limit < 1 {
                return Err("unresolved thermal frontier".into());
            }
            us = limit;
        }
        Err("unresolved service edge".into())
    }

    /// Compute a simultaneous internal redistribution in a common body
    /// datum. The collider geometry is unchanged. Rapier moves the datum by
    /// exactly the first-moment change when the mass source is refreshed.
    fn press(
        &self,
        service: &Service,
        touched: &BTreeSet<u64>,
    ) -> Result<Result<Press, Blocked>, String> {
        let mut result = Press {
            shifts: BTreeMap::new(),
            energy: BTreeMap::new(),
        };
        if service.ready.is_empty() {
            return Ok(Ok(result));
        }
        let masses = self.gas(&service.network, &service.ready, service.us)?;
        for &id in &service.ready {
            let joint = &self.spec.joints[&id];
            let piston = joint.piston.ok_or("missing charge")?;
            let root = self.roots[&joint.owner()];
            result.energy.entry(root).or_default().1 +=
                piston.due(self.joints[&id].filled_us, service.us)?[2] as f64 * 1e-9;
        }
        for (&root, old) in &self.bodies {
            let kg = |id: u64| self.spec.members[&id].dry_kg + masses[&id] as f64 * 1e-6;
            if old.local.parts().iter().all(|(&i, p)| kg(i) == p.mass_kg) {
                continue;
            }
            let parts = old
                .local
                .parts()
                .values()
                .map(|p| Part {
                    mass_kg: kg(p.id),
                    ..p.clone()
                })
                .collect();
            let local = self.spec.compile_cluster(
                parts,
                old.local.links().copied().collect(),
                Vec3::zeros(),
                Vec3::zeros(),
            )?;
            let new = Assembly::new(local)?;
            if (new.mass - old.mass).abs() > 1e-10 * old.mass {
                return Err("gas crossed an open coupler".into());
            }
            let q = self.island.datum(root)?.rotation;
            let w = q.inverse_transform_vector(&self.island.observe(root)?.omega_rad_s);
            let h = old.inertia * w;
            let w1 = new
                .inertia
                .cholesky()
                .ok_or("wet inertia is singular")?
                .solve(&h);
            let work = 0.5 * (w1 - w).dot(&h);
            let energy = result.energy.get_mut(&root).ok_or("unfunded transfer")?;
            if !work.is_finite() {
                return Err("nonfinite pump work".into());
            }
            if work > energy.1 + 1e-12 {
                return Ok(Err(Blocked {
                    roots: vec![root],
                    reason: Reason::PumpWork,
                }));
            }
            energy.0 = work;
            energy.1 = (energy.1 - work).max(0.);
            let displacement = q * (old.center - new.center);
            if touched.contains(&root) && displacement.norm() > 1e-12 {
                return Ok(Err(Blocked {
                    roots: vec![root],
                    reason: Reason::MovingMassClearance,
                }));
            }
            result.shifts.insert(
                root,
                Shift {
                    assembly: new,
                    omega: q * w1,
                    displacement,
                },
            );
        }
        if !result.shifts.is_empty()
            && let Some(roots) = self.blocked_shift(&result.shifts)?
        {
            return Ok(Err(Blocked {
                roots,
                reason: Reason::MovingMassClearance,
            }));
        }
        Ok(Ok(result))
    }

    fn blocked_shift(&self, proposals: &BTreeMap<u64, Shift>) -> Result<Option<Vec<u64>>, String> {
        let mut shapes = Vec::new();
        for &id in self.members.keys().chain(self.spec.boundaries.keys()) {
            let root = self.body_of(id).unwrap_or(id);
            let x = proposals
                .get(&root)
                .map_or(Vec3::zeros(), |p| p.displacement);
            shapes.push((root, x, self.collider(id)?));
        }
        for (i, (a, va, ca)) in shapes.iter().enumerate() {
            for (b, vb, cb) in &shapes[i + 1..] {
                if a == b || (va - vb).norm() <= 1e-12 {
                    continue;
                }
                let hit = cast_shapes(
                    &ca.pose,
                    va,
                    ca.shape.as_ref(),
                    &cb.pose,
                    vb,
                    cb.shape.as_ref(),
                    ShapeCastOptions::with_max_time_of_impact(1.),
                )
                .map_err(|_| "unsupported moving-mass clearance")?;
                if hit.is_some() {
                    return Ok(Some(
                        [*a, *b]
                            .into_iter()
                            .filter(|k| proposals.contains_key(k))
                            .collect(),
                    ));
                }
            }
        }
        Ok(None)
    }

    pub(crate) fn apply_service(
        &mut self,
        mut s: Service,
        touched: &BTreeSet<u64>,
        log: &mut Journal,
    ) -> Result<(), String> {
        let mut denied = BTreeMap::new();
        let mut transaction = loop {
            match self.press(&s, touched)? {
                Ok(plan) => break plan,
                Err(blocked) => {
                    // Preserve independent physical groups. A refused pump
                    // cannot interrupt electronics or empty another body.
                    let old = s.ready.len();
                    for root in blocked.roots {
                        denied.insert(root, blocked.reason);
                    }
                    s.ready.retain(|k| {
                        !denied.contains_key(&self.roots[&self.spec.joints[k].owner()])
                    });
                    if s.ready.len() >= old {
                        return Err("nonprogressing gas rejection".into());
                    }
                    s.network = self.allocation_before_arrival(&s)?;
                }
            }
        };
        let before = self.totals()?;
        self.bus = s.network;
        self.exchange.external_heat_nj = self
            .exchange
            .external_heat_nj
            .checked_add(s.external_nj)
            .ok_or("incident heat overflow")?;
        for (id, next) in s.thermal {
            let m = self.members.get_mut(&id).unwrap();
            m.heat = next.value;
            m.roundoff_k = next.roundoff_k;
            self.exchange.emitted_j += next.emitted_j;
        }
        for id in self.drives.keys().copied().collect::<Vec<_>>() {
            let d = self.spec.drives[&id];
            let state = self.drives.get_mut(&id).unwrap();
            let on = s.on.contains(&id);
            if on && let Some(meter) = d.meter {
                let amount = meter
                    .power_mw
                    .checked_mul(s.us as u64)
                    .ok_or("meter overflow")?;
                state.consumed_nj = state
                    .consumed_nj
                    .checked_add(amount)
                    .ok_or("meter history overflow")?;
                self.exchange.electronics_nj = self
                    .exchange
                    .electronics_nj
                    .checked_add(amount)
                    .ok_or("drive supply overflow")?;
            }
            if on != state.supplied {
                state.supplied = on;
                self.event(log, Phase::Arrive, None, Effect::Supplied { drive: id, on })?;
            }
        }
        for id in self
            .joints
            .iter()
            .filter_map(|(&id, j)| j.pending.then_some(id))
            .collect::<Vec<_>>()
        {
            let state = self.joints.get_mut(&id).unwrap();
            let root = self.roots[&self.spec.joints[&id].owner()];
            let refusal = denied.get(&root).copied().unwrap_or(Reason::MissingSupply);
            if s.ready.contains(&id) {
                let p = self.spec.joints[&id].piston.ok_or("orphan cartridge")?;
                let pump = p.due(state.filled_us, s.us)?[2];
                state.waiting = None;
                state.filled_us += s.us;
                self.exchange.pump_nj = self
                    .exchange
                    .pump_nj
                    .checked_add(pump)
                    .ok_or("pump meter overflow")?;
                if state.filled_us < p.fill_us {
                    continue;
                }
                state.ready = true;
                state.pending = false;
                self.event(
                    log,
                    Phase::Arrive,
                    None,
                    Effect::Charged {
                        joint: id,
                        gas_mg: p.dose_mg,
                        stored_nj: p.charge_nj,
                    },
                )?;
            } else if state.waiting != Some(refusal) {
                state.waiting = Some(refusal);
                self.event(
                    log,
                    Phase::Arrive,
                    None,
                    Effect::Waiting {
                        joint: id,
                        reason: refusal,
                    },
                )?;
            }
        }
        if !s.ready.is_empty() {
            let mut work = 0.;
            let shifted = !transaction.shifts.is_empty();
            for (root, (spin_work, heat)) in transaction.energy {
                let mut shift = Vec3::zeros();
                if let Some(proposal) = transaction.shifts.remove(&root) {
                    shift = proposal.displacement;
                    self.island.refresh_mass(
                        root,
                        proposal.assembly.local.mass_properties()?,
                        proposal.omega,
                    )?;
                    proposal.assembly.verify(&self.spec, &self.island, root)?;
                    self.bodies.insert(root, proposal.assembly);
                }
                let cylinders = s
                    .ready
                    .iter()
                    .filter_map(|id| {
                        let member = self.spec.joints[id].owner();
                        (self.roots[&member] == root).then_some(member)
                    })
                    .collect::<Vec<_>>();
                if cylinders.is_empty() {
                    return Err("unassigned pump heat".into());
                }
                for member in &cylinders {
                    self.members
                        .get_mut(member)
                        .unwrap()
                        .deposit(heat / cylinders.len() as f64)?;
                }
                work += spin_work;
                self.exchange.pump_heat_j += heat;
                self.exchange.pump_work_j += spin_work;
                self.event(
                    log,
                    Phase::Arrive,
                    None,
                    Effect::Transfer {
                        body: root,
                        datum_shift_m: shift,
                        spin_work_j: spin_work,
                        heat_j: heat,
                    },
                )?;
            }
            if !transaction.shifts.is_empty() {
                return Err("unresolved mass shift".into());
            }
            if shifted {
                self.finish_edit(before, work)?;
            }
        }
        Ok(())
    }

    fn allocation_before_arrival(&self, s: &Service) -> Result<Network, String> {
        // Lease validity is a property of the preceding interval. At a
        // simultaneous expiry the right edge still owes the final payment.
        let mut next = self.bus.clone();
        let mut requests = Vec::new();
        for &id in &s.on {
            if let Some(e) = self.spec.drives[&id].meter {
                requests.push(Demand {
                    id: drive_id(id),
                    priority: e.priority,
                    inputs: BTreeMap::from([(e.input, e.power_mw * s.us as u64)]),
                });
            }
        }
        for &id in &s.ready {
            let p = self.spec.joints[&id]
                .piston
                .ok_or("missing replay piston")?;
            let [gas, stored, pump] = p.due(self.joints[&id].filled_us, s.us)?;
            let inputs = [(p.gas, gas), (p.energy, stored + pump)]
                .into_iter()
                .filter(|(_, v)| *v > 0)
                .collect::<BTreeMap<_, _>>();
            if !inputs.is_empty() {
                requests.push(Demand {
                    id: piston_id(id),
                    priority: 32768 + p.priority,
                    inputs,
                });
            }
        }
        let replay = next.step(s.us as u64, &requests)?;
        if !replay.denied.is_empty() {
            return Err("service replay changed an accepted drive".into());
        }
        Ok(next)
    }
}
