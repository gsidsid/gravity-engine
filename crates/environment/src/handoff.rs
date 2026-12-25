//! Exclusive integrator handoff for disconnected, constant-mass spherical bodies.
//! The caller supplies all relevant tracks and reissues protection on any revision change.
use gravity_contact::{Contact, Island};
use gravity_dynamics::{
    Body,
    encounters::{Path, SweepIndex, Track},
};
use gravity_spatial::{Motion, Rotation, Vec3, rotation};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Copy)]
pub struct Quiet {
    pub track: Track,
    pub attitude: Rotation,
    pub omega_rad_s: Vec3,
}

/// A cohort enters on one sampled edge, with no free propagation inside active intervals.
pub struct Active {
    island: Island,
    shape: BTreeMap<u64, (f64, f64, u64)>,
    safe_us: i64,
}

impl Active {
    pub fn promote(frame: u64, at_us: i64, quiet: &[Quiet]) -> Result<Self, String> {
        if !(1..=128).contains(&quiet.len()) {
            return Err("invalid cohort size".into());
        }
        let mut island = Island::new(frame, at_us);
        let mut shape = BTreeMap::new();
        let mut sorted = quiet.to_vec();
        sorted.sort_by_key(|q| q.track.id);
        for q in sorted {
            let t = q.track;
            if !matches!(t.path, Path::Line) {
                return Err("force-free handoff only; drop drive and resolve gravity first".into());
            }
            let s = t.start;
            let motion = Motion {
                frame,
                at_us,
                position_m: s.r_m.into(),
                velocity_m_s: s.v_m_s,
            };
            island.promote(
                t.id,
                motion,
                t.extent_m,
                s.mass_kg,
                q.attitude,
                q.omega_rad_s,
            )?;
            shape.insert(
                t.id,
                (
                    t.extent_m,
                    s.mass_kg,
                    t.revision
                        .checked_add(1)
                        .ok_or("exhausted motion revisions")?,
                ),
            );
        }
        Ok(Self {
            island,
            shape,
            safe_us: 0,
        })
    }

    pub fn advance(&mut self, dt_us: i64) -> Result<Vec<Contact>, String> {
        let hits = self.island.step(dt_us, &BTreeMap::new())?;
        self.safe_us = if hits.is_empty() {
            self.safe_us.saturating_add(dt_us)
        } else {
            0
        };
        Ok(hits)
    }
    pub fn sample(&self) -> Result<Vec<Quiet>, String> {
        self.shape
            .iter()
            .map(|(&id, &(extent_m, mass_kg, revision))| {
                let b = self.island.observe(id)?;
                let start = Body {
                    r_m: b.motion.position_m.coords,
                    v_m_s: b.motion.velocity_m_s,
                    mass_kg,
                };
                Ok(Quiet {
                    track: Track {
                        id,
                        revision,
                        start,
                        path: Path::Line,
                        extent_m,
                        error_m: 1e-6,
                    },
                    attitude: rotation(b.orientation_xyzw)?,
                    omega_rad_s: b.omega_rad_s,
                })
            })
            .collect()
    }
    /// Require two seconds of separation and a larger 0.1 m exit margin per body.
    pub fn retirement(
        &self,
        neighbors: &[Track],
        lookahead_s: f64,
    ) -> Result<Option<Vec<Quiet>>, String> {
        if !(0.01..=3600.).contains(&lookahead_s) {
            return Err("unprotected exit".into());
        }
        if self.safe_us < 2_000_000 {
            return Ok(None);
        }
        let out = self.sample()?;
        let mut protected = Vec::new();
        for state in &out {
            let mut track = state.track;
            track.extent_m += 0.1;
            protected.push(track);
        }
        if neighbors.len() > 128 - protected.len() {
            return Err("exhaustive sweep group too large".into());
        }
        protected.extend_from_slice(neighbors);
        if SweepIndex::build(&protected, lookahead_s, 8)?
            .earliest(&protected, 32768)?
            .is_empty()
        {
            Ok(Some(out))
        } else {
            Ok(None)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use gravity_dynamics::encounters::earliest;
    fn sample(id: u64, x: f64, speed: f64) -> Quiet {
        Quiet {
            track: Track {
                id,
                revision: 1,
                start: Body {
                    r_m: Vec3::x() * x,
                    v_m_s: Vec3::x() * speed,
                    mass_kg: 1.,
                },
                path: Path::Line,
                extent_m: 0.1,
                error_m: 1e-6,
            },
            attitude: Rotation::identity(),
            omega_rad_s: Vec3::z(),
        }
    }
    #[test]
    fn repeated_representations_preserve_state() {
        let initial = sample(1, 10., 0.25);
        let mut state = initial;
        for i in 0..3 {
            let mut group = Active::promote(1, i * 2000000, &[state]).unwrap();
            assert!(group.retirement(&[], 1.).unwrap().is_none());
            for _ in 0..125 {
                assert!(group.advance(16000).unwrap().is_empty());
            }
            let crossing = sample(2, 15., -5.);
            assert!(group.retirement(&[crossing.track], 1.).unwrap().is_none());
            state = group.retirement(&[], 1.).unwrap().unwrap()[0];
        }
        let reference = initial.track.at(6.).unwrap();
        assert!((state.track.start.r_m - reference.r_m).norm() < 0.001);
        assert!((state.track.start.v_m_s - reference.v_m_s).norm() < 1e-5);
        assert!((state.omega_rad_s - initial.omega_rad_s).norm() < 1e-5);
        assert!(
            state
                .attitude
                .angle_to(&Rotation::from_scaled_axis(Vec3::z() * 6.))
                < 1e-5
        );
    }
    #[test]
    fn promote_before_contact() {
        let a = sample(1, -2., 200.);
        let b = sample(2, 2., -200.);
        let candidate = earliest(&[a.track, b.track], 0.016, 256).unwrap()[0];
        assert!(candidate.from_s <= 0.0095);
        let mut group = Active::promote(1, 0, &[b, a]).unwrap();
        let hits = group.advance(16000).unwrap();
        assert!(hits.iter().any(|h| h.ids == [1, 2]));
        let out = group.sample().unwrap();
        assert!(out[0].track.start.r_m.x < out[1].track.start.r_m.x);
        assert!(!candidate.current(&[out[0].track, out[1].track]));
        assert!(group.retirement(&[], 2.).unwrap().is_none());
    }
}
