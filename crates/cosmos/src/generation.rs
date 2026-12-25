//! Counter-independent streams and immutable accepted definitions. The prescribed
//! circular hierarchy has conservative all-phase clearance and tidal constraints.
use rand::{Rng, SeedableRng};
use rand_chacha::ChaCha8Rng;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::f64::consts::TAU;

pub const MAX_BODIES: usize = 64;
const MAX_COORD: u32 = 1_000_000;
const MAX_LIFETIME_US: i64 = 3_155_760_000_000_000; // 100 Julian years

/// Stable chart lattice. Relative distances never subtract large absolute metres.
#[derive(
    Clone, Copy, Debug, Default, Eq, PartialEq, PartialOrd, Ord, Hash, Serialize, Deserialize,
)]
pub struct Address(pub [i32; 3]);
impl Address {
    pub fn valid(self) -> bool {
        self.0.iter().all(|n| n.unsigned_abs() <= MAX_COORD)
    }
    pub fn offset(self, delta: Address) -> Result<Self, String> {
        let mut out = self;
        for (x, dx) in out.0.iter_mut().zip(delta.0) {
            *x = x.checked_add(dx).ok_or("coordinate overflow")?;
        }
        if !self.valid() || !delta.valid() || !out.valid() {
            return Err("outside chart".into());
        }
        Ok(out)
    }
}

/// The model versions participate only in their own streams. An art change can
/// never resample a body position or a deposit.
#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Manifest {
    pub generator: u16,
    pub terrain: u16,
    pub deposits: u16,
    pub decoration: u16,
}
impl Default for Manifest {
    fn default() -> Self {
        Self {
            generator: 1,
            terrain: 1,
            deposits: 1,
            decoration: 1,
        }
    }
}
impl Manifest {
    fn validate(&self) -> Result<(), String> {
        if !(1..=2).contains(&self.generator)
            || self.terrain != 1
            || !(1..=2).contains(&self.deposits)
            || !(1..=2).contains(&self.decoration)
        {
            return Err("unsupported generation manifest".into());
        }
        Ok(())
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Orbit {
    pub parent: u16,
    pub radius_m: f64,
    pub phase_rad: f64,
    pub inclination_rad: f64,
    pub node_rad: f64,
}

/// Local IDs and frame numbers are scoped by the containing Address.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct World {
    pub id: u16,
    pub orbit: Option<Orbit>,
    pub mu_m3_s2: f64,
    pub radius_m: f64,
    pub atmosphere_m: f64,
    pub surface_density_kg_m3: f64,
    pub surface_k: f64,
    /// Entry radius of a translated nonrotating frame. Zero at the root.
    pub reference_m: f64,
    pub reserve_units: u64,
    pub decoration: u32,
    // Persisted because an upgrade must leave an already visited surface intact.
    pub(crate) surface_key: u64,
}
impl World {
    pub fn exclusion_m(&self) -> f64 {
        self.radius_m + self.atmosphere_m
    }
    pub fn gravity_m_s2(&self) -> f64 {
        self.mu_m3_s2 / self.radius_m.powi(2)
    }
    pub fn surface(&self, x: i32, y: i32) -> Result<gravity_regions::Region, String> {
        gravity_regions::generate(self.surface_key, x, y)
    }
    pub(crate) fn exit_m(&self) -> f64 {
        self.reference_m * 1.05
    }
}

/// This authority-only record contains independent private surface keys.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Definition {
    pub schema: u16,
    pub manifest: Manifest,
    pub origin: Address,
    pub address: Address,
    #[serde(with = "gravity_runtime::instant")]
    pub epoch_us: i64,
    #[serde(with = "gravity_runtime::instant")]
    pub valid_until_us: i64,
    pub attempt: u8,
    pub worlds: Vec<World>,
}
impl Definition {
    pub fn body(&self, id: u16) -> Option<&World> {
        self.worlds
            .binary_search_by_key(&id, |b| b.id)
            .ok()
            .map(|i| &self.worlds[i])
    }
    /// The nested radial envelopes bound *every* phase of the prescribed rails.
    /// The tidal bound is a profile precondition, not an N-body stability proof.
    pub fn validate(&self) -> Result<(), String> {
        self.manifest.validate()?;
        if self.schema != 1
            || !self.address.valid()
            || !self.origin.valid()
            || self.attempt >= 16
            || !(1..=MAX_BODIES).contains(&self.worlds.len())
            || self
                .valid_until_us
                .checked_sub(self.epoch_us)
                .is_none_or(|dt| !(1..=MAX_LIFETIME_US).contains(&dt))
            || self.worlds.windows(2).any(|w| w[0].id >= w[1].id)
        {
            return Err("invalid world schema, identity or horizon".into());
        }
        for (index, world) in self.worlds.iter().enumerate() {
            if world.id == 0
                || !(1e2..=1e23).contains(&world.mu_m3_s2)
                || !(1.0..=1e9).contains(&world.radius_m)
                || !(0.0..=2e6).contains(&world.atmosphere_m)
                || !(0.0..=100.0).contains(&world.surface_density_kg_m3)
                || (world.atmosphere_m == 0.) != (world.surface_density_kg_m3 == 0.)
                || !(1.0..=1e6).contains(&world.surface_k)
                || !(1e-6..=1e5).contains(&world.gravity_m_s2())
                || world.reserve_units > 1_000_000_000_000
            {
                return Err("invalid physical properties or deposit".into());
            }
            if index == 0 {
                if world.orbit.is_some() || world.reference_m != 0. {
                    return Err("invalid primary".into());
                }
                continue;
            }
            let orbit = world.orbit.ok_or("missing orbital parent")?;
            let parent = self
                .body(orbit.parent)
                .filter(|p| p.id < world.id)
                .ok_or("missing or cyclic parent")?;
            let tidal_radius = orbit.radius_m * (world.mu_m3_s2 / (3. * parent.mu_m3_s2)).cbrt();
            if !(1.0..=1e12).contains(&orbit.radius_m)
                || ![orbit.node_rad, orbit.phase_rad, orbit.inclination_rad]
                    .into_iter()
                    .all(|a| a.abs() <= TAU)
                || !(1.0..=1e12).contains(&world.reference_m)
                || world.reference_m <= world.exclusion_m()
                || world.exit_m() > tidal_radius
                || orbit.radius_m <= world.exit_m() + parent.exclusion_m()
                || (parent.orbit.is_some() && orbit.radius_m + world.exit_m() >= parent.reference_m)
                || world.mu_m3_s2 >= parent.mu_m3_s2 / 8.
            {
                return Err("overlapping or unstable orbit".into());
            }
            for sibling in &self.worlds[1..index] {
                if let Some(other) = sibling.orbit
                    && orbit.parent == other.parent
                    && (orbit.radius_m - other.radius_m).abs() <= world.exit_m() + sibling.exit_m()
                {
                    return Err("sibling envelopes overlap".into());
                }
            }
        }
        Ok(())
    }
}

/// Private immutable inputs for lazy generation. Only accepted definitions are
/// needed during replay, so the seeded generator can be removed from the reader.
#[derive(Clone)]
pub struct Generator {
    pub seed: [u8; 32],
    pub origin: Address,
    pub manifest: Manifest,
    pub epoch_us: i64,
    pub horizon_us: i64,
    pub attempts: u8,
    pub body_limit: u16,
}
impl Generator {
    pub fn new(seed: [u8; 32], epoch_us: i64) -> Self {
        Self {
            seed,
            origin: Address::default(),
            manifest: Manifest::default(),
            epoch_us,
            horizon_us: MAX_LIFETIME_US,
            attempts: 4,
            body_limit: MAX_BODIES as u16,
        }
    }
    pub fn validate(&self) -> Result<(), String> {
        self.manifest.validate()?;
        if !self.origin.valid()
            || !(1..=16).contains(&self.attempts)
            || !(3..=MAX_BODIES as u16).contains(&self.body_limit)
            || !(1..=MAX_LIFETIME_US).contains(&self.horizon_us)
            || self.epoch_us.checked_add(self.horizon_us).is_none()
        {
            return Err("generation budget, origin or horizon invalid".into());
        }
        Ok(())
    }
    pub fn propose(&self, address: Address) -> Result<Definition, String> {
        self.propose_with(address, |_| Ok(()))
    }
    /// Hosts can reject a candidate for reachability, a forbidden volume, or an
    /// insufficient stock. Rejecting one system never advances another's stream.
    pub fn propose_with(
        &self,
        address: Address,
        mut check: impl FnMut(&Definition) -> Result<(), String>,
    ) -> Result<Definition, String> {
        self.validate()?;
        if !address.valid() {
            return Err("generation key outside chart".into());
        }
        let mut failure = String::new();
        for attempt in 0..self.attempts {
            let mut d = Definition {
                schema: 1,
                manifest: self.manifest,
                origin: self.origin,
                address,
                epoch_us: self.epoch_us,
                valid_until_us: self.epoch_us + self.horizon_us,
                attempt,
                worlds: Vec::new(),
            };
            let mut hash = Sha256::new();
            hash.update(b"gravity.cosmos.system.1");
            hash.update(self.seed);
            for axis in self.origin.0.into_iter().chain(address.0) {
                hash.update(axis.to_le_bytes());
            }
            hash.update([attempt]);
            let stream = |id: u16, component: u8, revision: u16| {
                let digest = hash
                    .clone()
                    .chain_update(id.to_le_bytes())
                    .chain_update([component])
                    .chain_update(revision.to_le_bytes())
                    .finalize();
                ChaCha8Rng::from_seed(digest.into())
            };
            let physics = |id| stream(id, 0, self.manifest.generator);
            let mut populate = |mut w: World| {
                w.surface_key = stream(w.id, 1, self.manifest.terrain).r#gen();
                w.reserve_units = if w.orbit.is_none() {
                    0
                } else {
                    stream(w.id, 2, self.manifest.deposits).gen_range(50_000..=100_000_000)
                };
                w.decoration = stream(w.id, 3, self.manifest.decoration).r#gen();
                d.worlds.push(w);
            };
            let mut root = physics(1);
            let star_mu = root.gen_range(1.6e16..2.2e16);
            let star_k = root.gen_range(3900.0..6200.);
            let star_radius = root.gen_range(2.8e6..3.6e6);
            populate(World {
                id: 1,
                orbit: None,
                mu_m3_s2: star_mu,
                radius_m: star_radius,
                atmosphere_m: 0.,
                surface_density_kg_m3: 0.,
                surface_k: star_k,
                reference_m: 0.,
                reserve_units: 0,
                decoration: 0,
                surface_key: 0,
            });
            let planets = root.gen_range(2..=if self.manifest.generator == 1 { 4 } else { 6 });
            if 1 + planets * 2 > self.body_limit {
                failure = "body budget".into();
                continue;
            }
            for slot in 1..=planets {
                let id = 10 * slot;
                let mut p = physics(id);
                let orbit_r = 1.8_f64.powi(i32::from(slot) - 1) * p.gen_range(2.0e8..2.4e8);
                let planet_mu = p.gen_range(7.8e10..1.8e11);
                let planet_frame = 0.70 * orbit_r * (planet_mu / (3. * star_mu)).cbrt();
                let temperature = star_k * (star_radius / (2. * orbit_r)).sqrt();
                let air = if slot == 1 || p.gen_bool(0.6) {
                    p.gen_range(0.1..4.)
                } else {
                    0.
                };
                populate(World {
                    id,
                    orbit: Some(random_orbit(1, orbit_r, &mut p)),
                    mu_m3_s2: planet_mu,
                    radius_m: p.gen_range(70_000.0..130_000.0),
                    atmosphere_m: if air == 0. {
                        0.
                    } else {
                        p.gen_range(12000.0..35000.)
                    },
                    surface_density_kg_m3: air,
                    surface_k: temperature,
                    reference_m: planet_frame,
                    reserve_units: 0,
                    decoration: 0,
                    surface_key: 0,
                });
                let mut m = physics(id + 1);
                let moon_r = m.gen_range(0.35..0.48) * planet_frame;
                let moon_mu = m.gen_range(2.5e8..6.0e8);
                let moon_frame = 0.70 * moon_r * (moon_mu / (3. * planet_mu)).cbrt();
                populate(World {
                    id: id + 1,
                    orbit: Some(random_orbit(id, moon_r, &mut m)),
                    mu_m3_s2: moon_mu,
                    radius_m: m.gen_range(6_000.0..11_000.0),
                    atmosphere_m: 0.,
                    surface_density_kg_m3: 0.,
                    surface_k: temperature,
                    reference_m: moon_frame,
                    reserve_units: 0,
                    decoration: 0,
                    surface_key: 0,
                });
            }
            match d.validate().and_then(|()| check(&d)) {
                Ok(()) => return Ok(d),
                Err(reason) => failure = reason,
            }
        }
        Err(format!(
            "generation exhausted at {:?} after {} attempts ({failure})",
            address.0, self.attempts
        ))
    }
}
fn random_orbit(parent: u16, radius_m: f64, rng: &mut ChaCha8Rng) -> Orbit {
    Orbit {
        parent,
        radius_m,
        phase_rad: rng.gen_range(0.0..TAU),
        inclination_rad: rng.gen_range(-0.12..0.12),
        node_rad: rng.gen_range(0.0..TAU),
    }
}
