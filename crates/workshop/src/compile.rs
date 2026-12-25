use super::*;
use petgraph::{algo::toposort, graphmap::DiGraphMap};
use rapier3d_f64::parry::{bounding_volume::BoundingVolume, query::contact};
use rapier3d_f64::prelude::SharedShape;

type Catalog<'a> = BTreeMap<&'a str, &'a Definition>;

impl Connector {
    fn frame(&self) -> Result<Pose, String> {
        let z = Vec3::from(self.outward);
        let y = Vec3::from(self.up);
        if self.id == 0
            || !identifier(&self.interface)
            || !(0.0..1e-9).contains(&(z.norm() - 1.).abs())
            || !(0.0..1e-9).contains(&(y.norm() - 1.).abs())
            || !(0.0..1e-9).contains(&z.dot(&y).abs())
            || !self.at_m.iter().all(|x| x.abs() < 1e5)
        {
            return Err(format!(
                "connector {} requires a stable ID, orthonormal basis and finite offset",
                self.id
            ));
        }
        Ok(Pose::from_parts(
            Vec3::from(self.at_m).into(),
            Rotation::face_towards(&z, &y),
        ))
    }
}
impl Definition {
    fn connector(&self, id: u32) -> Result<&Connector, String> {
        self.connectors
            .iter()
            .find(|s| s.id == id)
            .ok_or_else(|| format!("{}.connectors: missing {id}", self.kind))
    }
    fn geometry(&self) -> Result<(Vec3, Option<Form>), String> {
        let form = match &self.shape {
            Geometry::Box { half_extents_m: h } => {
                if h.iter().any(|v| !(1e-5..=1e4).contains(v)) {
                    return Err("invalid box".into());
                }
                return Ok((Vec3::from(*h), None));
            }
            Geometry::Cylinder {
                half_height_m,
                radius_m,
            } => Form::CylinderY {
                half_height_m: *half_height_m,
                radius_m: *radius_m,
            },
            Geometry::Capsule {
                half_segment_m,
                radius_m,
            } => Form::CapsuleY {
                half_segment_m: *half_segment_m,
                radius_m: *radius_m,
            },
            Geometry::Sphere { radius_m } => Form::Sphere {
                radius_m: *radius_m,
            },
            Geometry::Convex { vertices_m } => Form::Convex {
                vertices_m: vertices_m.iter().copied().map(Point::from).collect(),
            },
        };
        let h = form.shape()?.compute_local_aabb().half_extents();
        Ok((h, Some(form)))
    }
    fn validate(&self) -> Result<(), String> {
        if !gravity_flight::identifier(&self.kind)
            || self.revision == 0
            || !(1e-6..=1e12).contains(&self.mass_kg)
            || self.connectors.len() > 128
            || self.tank_mg > 1_000_000_000_000_000
            || self.battery_mj > 1_000_000_000_000_000
            || self.standby_mw > 1_000_000_000
            || self.motor.as_ref().is_some_and(|m| {
                !gravity_flight::identifier(&m.id)
                    || !(1.0..=1e7).contains(&m.exhaust_m_s)
                    || !(1..=1_000_000_000_000).contains(&m.flow_mg_s)
            })
        {
            return Err("invalid revision, part identity, motor, reservoir or mass".into());
        }
        let mut ids = BTreeSet::new();
        for s in &self.connectors {
            s.frame()?;
            if !ids.insert(s.id) {
                return Err(format!("duplicate connector {}", s.id));
            }
        }
        self.geometry()?;
        Ok(())
    }
}
/// The exact query uses Parry; the linear sweep is only the broad phase.
fn no_penetration(objects: Vec<(u64, Pose, SharedShape)>) -> Result<(), String> {
    let mut items = objects
        .iter()
        .map(|(id, pose, shape)| (id, pose, shape, shape.compute_aabb(pose)))
        .collect::<Vec<_>>();
    items.sort_by(|a, b| a.3.mins.x.total_cmp(&b.3.mins.x));
    for (i, &(a, x, f, aa)) in items.iter().enumerate() {
        for &(b, y, g, bb) in &items[i + 1..] {
            if bb.mins.x > aa.maxs.x {
                break;
            }
            if !aa.intersects(&bb) {
                continue;
            }
            let hit = contact(x, f.as_ref(), y, g.as_ref(), 0.)
                .map_err(|_| format!("unsupported overlap query {a}/{b}"))?;
            if let Some(h) = hit
                && (!h.dist.is_finite() || h.dist < -0.001)
            {
                return Err(format!(
                    "interpenetration between {a} and {b} at depth {} m",
                    -h.dist
                ));
            }
        }
    }
    Ok(())
}
impl Assembly {
    fn compile(&self, catalog: &Catalog) -> Result<Design, String> {
        if self.id == 0
            || self.revision == 0
            || !(1..=512).contains(&self.members.len())
            || self.braces.len() > 1024
        {
            return Err("invalid revision, identity or assembly size".into());
        }
        let mut graph = DiGraphMap::<u32, ()>::new();
        let mut defs = BTreeMap::new();
        let mut mounts = BTreeMap::new();
        let mut root = None;
        for m in &self.members {
            let def = *catalog
                .get(m.kind.as_str())
                .ok_or_else(|| format!("member {} requires {}", m.id, m.kind))?;
            if m.id == 0 || m.revision != def.revision || defs.insert(m.id, def).is_some() {
                return Err(format!("member {} identity or revision mismatch", m.id));
            }
            graph.add_node(m.id);
            if let Some(mount) = &m.mount {
                if !(0.0..=std::f64::consts::TAU).contains(&mount.roll_rad.abs()) {
                    return Err("mount roll is in radians, limited to one turn".into());
                }
                graph.add_edge(mount.parent.member, m.id, ());
                mounts.insert(m.id, mount);
            } else if root.replace(m.id).is_some() {
                return Err("multiple roots".into());
            }
        }
        let order =
            toposort(&graph, None).map_err(|e| format!("mount cycle at {}", e.node_id()))?;
        let mut parts = BTreeMap::<u32, Part>::new();
        let mut links = Vec::new();
        let mut forms = BTreeMap::new();
        for id in order {
            let def = defs
                .get(&id)
                .ok_or_else(|| format!("missing parent {id}"))?;
            let pose = if let Some(mount) = mounts.get(&id) {
                let parent = mount.parent;
                let attached = defs[&parent.member].connector(parent.socket)?;
                let own = def.connector(mount.socket)?;
                let twist = Rotation::from_axis_angle(&Vec3::z_axis(), mount.roll_rad);
                let face = Rotation::from_axis_angle(&Vec3::y_axis(), std::f64::consts::PI);
                let mate = Pose::from_parts(Vec3::zeros().into(), twist * face);
                links.push([parent.port(), Port(id.into(), mount.socket)]);
                parts[&parent.member].pose * attached.frame()? * mate * own.frame()?.inverse()
            } else {
                Pose::identity()
            };
            let (half_extents_m, form) = def.geometry()?;
            if let Some(form) = form {
                forms.insert(id.into(), form);
            }
            parts.insert(
                id,
                Part {
                    id: id.into(),
                    pose,
                    mass_kg: def.mass_kg,
                    half_extents_m,
                    sockets: def
                        .connectors
                        .iter()
                        .map(|c| {
                            (
                                c.id,
                                Socket {
                                    kind: c.interface.clone(),
                                    offset_m: c.at_m.into(),
                                    outward: c.outward.into(),
                                },
                            )
                        })
                        .collect(),
                    damage_j: 0.,
                    last_contact: None,
                },
            );
        }
        links.extend(self.braces.iter().map(|e| e.map(Endpoint::port)));
        let dry = Cluster::compile_shaped(
            parts.into_values().collect(),
            links,
            forms,
            Vec3::zeros(),
            Vec3::zeros(),
        )?;
        no_penetration(
            dry.parts()
                .values()
                .map(|p| Ok((p.id, p.pose, dry.shape(p)?)))
                .collect::<Result<Vec<_>, String>>()?,
        )?;
        let mut battery = 0u64;
        let mut standby = 0u64;
        let mut capacity = 0u64;
        let mut rate = 0u64;
        let mut motor: Option<&Motor> = None;
        for def in defs.values() {
            battery = battery
                .checked_add(def.battery_mj)
                .ok_or("battery overflow")?;
            standby = standby
                .checked_add(def.standby_mw)
                .ok_or("standby overflow")?;
            capacity = capacity.checked_add(def.tank_mg).ok_or("tank overflow")?;
            if let Some(m) = &def.motor {
                if motor.is_some_and(|a| a.id != m.id || a.exhaust_m_s != m.exhaust_m_s) {
                    return Err("independent motor profiles require separate control banks".into());
                }
                rate = rate.checked_add(m.flow_mg_s).ok_or("motor overflow")?;
                motor = Some(m)
            }
        }
        let m = motor.ok_or("orbital propulsion bank required")?;
        let props = dry.properties()?;
        if !(1..=1_000_000_000_000_000).contains(&capacity)
            || !(1e-3..=1e12).contains(&props.mass_kg)
            || rate > 1_000_000_000_000
            || battery > 9_007_199_254_740_991
            || (standby != 0 && battery == 0)
        {
            return Err("invalid mass, fuel, motor flow or electrical capacity".into());
        }
        let engine = Engine {
            id: m.id.clone(),
            exhaust_m_s: m.exhaust_m_s,
            flow_mg_s: rate,
            capacity_mg: capacity,
        };
        let mut bus = Network::default();
        let source = Id(1);
        let controllers = Id(2);
        for (id, units) in [(source, battery), (controllers, 0)] {
            bus.ports.insert(
                id,
                gravity_networks::Port {
                    dimension: "mJ".into(),
                    capacity: battery,
                    units,
                },
            );
        }
        bus.links.insert(
            Id(3),
            gravity_networks::Link {
                from: source,
                to: controllers,
                per_sec: standby + 1_000_000,
                enabled: true,
                residual: 0,
            },
        );
        let s = &self.systems;
        let hardware = Hardware {
            dry,
            heat: Thermal {
                skin_k: s.temperature_k,
                core_k: s.temperature_k,
                skin_j_k: s.skin_j_k,
                core_j_k: s.core_j_k,
                conductance_w_k: s.conductance_w_k,
                radiating_m2: s.radiating_m2,
            },
            failure_k: s.failure_k,
            impulse_limit_ns: s.impulse_limit_ns,
            tank_radius_m: s.effective_tank_radius_m,
            bus,
            source,
            controllers,
            standby_mw: standby,
            engine_heat_w_per_n: s.engine_heat_w_per_n,
            engine_heat_fraction: defs
                .values()
                .map(|d| {
                    d.motor
                        .as_ref()
                        .map_or(0., |motor| motor.flow_mg_s as f64 / rate as f64)
                })
                .collect(),
        };
        hardware.validate()?;
        Ok(Design {
            hardware,
            engine,
            revision: self.revision,
        })
    }
}
impl Design {
    pub fn inspect(&self) -> Result<Inspection, String> {
        let props = self.hardware.dry.properties()?;
        let e = &self.engine;
        let cargo = e.capacity_mg as f64 / 1e6;
        let members=self.hardware.dry.parts().iter().map(|(&id,p)|(id,json!({
            "offset_m":p.pose.translation.vector,"orientation_xyzw":canonical(&p.pose.rotation),
            "mass_kg":p.mass_kg,"sockets":p.sockets.iter().map(|(&socket,s)|json!({
                "id":socket,"at_m":p.pose*s.offset_m,"outward":p.pose.rotation*s.outward,"interface":s.kind
            })).collect::<Vec<_>>() }))).collect();
        Ok(Inspection {
            dry_kg: props.mass_kg,
            capacity_mg: e.capacity_mg,
            max_thrust_n: e.flow_mg_s as f64 / 1e6 * e.exhaust_m_s,
            unloaded_delta_v_m_s: e.exhaust_m_s * (cargo / props.mass_kg).ln_1p(),
            center_m: props.center_m.coords.into(),
            inertia_kg_m2: props.inertia_kg_m2.into(),
            members,
        })
    }
}
impl Blueprint {
    fn catalog(&self) -> Result<Catalog<'_>, String> {
        self.credit.validate()?;
        if self.schema != 1
            || !gravity_flight::identifier(&self.id)
            || !(1..=512).contains(&self.parts.len())
            || !(1..=128).contains(&self.assemblies.len())
            || self.artwork.len() > 512
        {
            return Err("expected schema 1, stable ID and bounded definitions".into());
        }
        let mut defs = BTreeMap::new();
        for (i, part) in self.parts.iter().enumerate() {
            part.validate()
                .map_err(|e| format!("parts[{i}] {}: {e}", part.kind))?;
            if defs.insert(part.kind.as_str(), part).is_some() {
                return Err(format!("repeated part {}", part.kind));
            }
        }
        let mut bindings = BTreeSet::new();
        for art in &self.artwork {
            art.credit.validate()?;
            let def = defs
                .get(art.part.as_str())
                .ok_or_else(|| format!("unresolved art binding {}", art.part))?;
            if !bindings.insert(&art.part)
                || !identifier(&art.asset)
                || art.sha256.len() != 64
                || !art
                    .sha256
                    .bytes()
                    .all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase())
                || art.anchors.len() > 128
            {
                return Err(format!("invalid or repeated asset binding {}", art.part));
            }
            let mut sockets = BTreeSet::new();
            let mut nodes = BTreeSet::new();
            for a in &art.anchors {
                let delta = gravity_spatial::from_asset(a.position.into())
                    - Vec3::from(def.connector(a.connector)?.at_m);
                if !sockets.insert(a.connector)
                    || !nodes.insert(&a.node)
                    || !identifier(&a.node)
                    || !(0.0..=0.001).contains(&delta.norm())
                {
                    return Err(format!(
                        "{}.{}: duplicate, invalid or misaligned asset anchor",
                        art.part, a.node
                    ));
                }
            }
        }
        Ok(defs)
    }
    pub fn designs(&self) -> Result<BTreeMap<u32, Design>, String> {
        let catalog = self.catalog()?;
        let mut designs = BTreeMap::new();
        let mut members = 0;
        for a in &self.assemblies {
            members += a.members.len();
            if members > 4096 || designs.contains_key(&a.id) {
                return Err("excessive members or duplicated assembly".into());
            }
            let design = a
                .compile(&catalog)
                .map_err(|e| format!("assembly {}: {e}", a.id))?;
            designs.insert(a.id, design);
        }
        Ok(designs)
    }

    pub fn compile(&self, access: Access) -> Result<Compiled, String> {
        let designs = self.designs()?;
        let e = &self.environment;
        if !(1..=128).contains(&self.instances.len())
            || !gravity_flight::identifier(&e.frame)
            || !(1.0..=1e14).contains(&e.primary_radius_m)
            || !(1.0..=1e27).contains(&e.mu_m3_s2)
        {
            return Err("invalid population, frame, primary or field".into());
        }
        let epoch = e.epoch_us;
        let origin = Body {
            r_m: e.origin_m.into(),
            v_m_s: e.origin_velocity_m_s.into(),
            mass_kg: 1.,
        };
        if !origin.r_m.norm().is_finite()
            || origin.r_m.norm() <= e.primary_radius_m
            || origin.r_m.norm() > 1e16
            || origin.v_m_s.norm() > 1e8
        {
            return Err("orbital origin out of domain".into());
        }
        let reference = Reference {
            epoch,
            orbit: origin,
            mu: e.mu_m3_s2,
        };
        let n = self.instances.len() as u32;
        let mut ships = BTreeMap::new();
        let mut scopes = BTreeMap::new();
        let mut rigs = BTreeMap::new();
        let mut shapes = Vec::new();
        let mut elements = 0;
        let mut actors = BTreeSet::new();
        for i in &self.instances {
            let id = i.entity.0;
            let actor = i.actor;
            if id == 0
                || !(1..=n).contains(&actor)
                || !actors.insert(actor)
                || ships.contains_key(&id)
            {
                return Err(format!(
                    "expected unique, nonzero entity IDs and one actor each in 1..={n}"
                ));
            }
            let design = designs
                .get(&i.assembly)
                .filter(|d| d.revision == i.revision)
                .ok_or_else(|| {
                    format!(
                        "entity {id} requires assembly {} revision {}",
                        i.assembly, i.revision
                    )
                })?;
            let def = &design.hardware;
            let props = def.dry.properties()?;
            let offset = Vec3::from(i.offset_m);
            let delta = Vec3::from(i.delta_m_s);
            let spin = Vec3::from(i.spin_rad_s);
            let norm = nalgebra::Vector4::from(i.orientation_xyzw).norm();
            if !(0.0..1e-9).contains(&(norm - 1.).abs())
                || !(0.0..=1e8).contains(&offset.norm())
                || !(0.0..=1e7).contains(&delta.norm())
                || !(0.0..=1e4).contains(&spin.norm())
            {
                return Err(format!(
                    "entity {id}: invalid attitude, position, velocity or spin"
                ));
            }
            let body = Body {
                r_m: origin.r_m + offset,
                v_m_s: origin.v_m_s + delta,
                mass_kg: props.mass_kg + i.fuel_mg as f64 / 1e6,
            };
            let vehicle = Vehicle::new(
                &e.frame,
                e.mu_m3_s2,
                epoch,
                body,
                design.engine.clone(),
                i.fuel_mg,
            )
            .map_err(|e| format!("entity {id}: {e}"))?;
            let mut rig = def.install(i.assembly.into(), i.keep_active)?;
            rig.orientation = rotation(i.orientation_xyzw)?;
            rig.spin = spin;
            let datum = Pose::from_parts(
                (offset - rig.orientation * props.center_m.coords).into(),
                rig.orientation,
            );
            elements += def.dry.parts().len();
            if elements > 8192 {
                return Err("initial scene exceeds 8192 components".into());
            }
            for p in def.dry.parts().values() {
                let pose = datum * p.pose;
                let shape = def.dry.shape(p)?;
                let bound = shape.compute_local_bounding_sphere();
                if (origin.r_m + (pose * bound.center).coords).norm() - bound.radius
                    <= e.primary_radius_m
                {
                    return Err(format!(
                        "entity {id} intersects primary, select a surface profile"
                    ));
                }
                shapes.push((id, pose, shape))
            }
            let service = i.service_peers.iter().copied().collect::<BTreeSet<_>>();
            if service.len() != i.service_peers.len()
                || service.contains(&actor)
                || service.iter().any(|x| !(1..=n).contains(x))
            {
                return Err(format!("entity {id}: invalid or repeated service peer"));
            }
            let mut scope = BTreeMap::new();
            for alias in &i.contacts {
                if alias.handle.0 == 0
                    || alias.for_entity.0 == id
                    || !self.instances.iter().any(|s| s.entity == alias.for_entity)
                    || scope.insert(alias.for_entity, alias.handle).is_some()
                {
                    return Err(format!("entity {id}: invalid sensor alias"));
                }
            }
            scopes.insert(actor, scope);
            ships.insert(
                id,
                Ship {
                    vehicle,
                    owner: actor,
                    epoch: 1,
                    service,
                    beacon_w: i.beacon_w,
                },
            );
            rigs.insert(id, rig);
        }
        no_penetration(shapes)?;
        let fleet = Fleet::assemble(access, e.primary_radius_m, ships, scopes)?;
        let inspection = designs
            .iter()
            .map(|(&id, d)| Ok((id, d.inspect()?)))
            .collect::<Result<BTreeMap<_, _>, String>>()?;
        let defs = designs
            .into_iter()
            .map(|(id, d)| (u64::from(id), d.hardware))
            .collect();
        let world = Domain::new(epoch, 60, Physical::new(fleet, reference, defs, rigs)?)?;
        // Fingerprint exactly the behavior-bearing genesis. Runtime rules are
        // versioned separately by the host. Artwork is deliberately excluded.
        let physics =
            gravity_content::digest(&bincode::serialize(&world).map_err(|e| e.to_string())?);
        let display = fingerprint(&self.artwork)?;
        Ok(Compiled {
            world,
            id: self.id.clone(),
            physics,
            display,
            actors: n,
            assets: self.artwork.len(),
            inspection,
        })
    }
}
