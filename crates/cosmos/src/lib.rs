//! Optional world definitions, ephemerides, charts and physical transition laws.
//! Keep seeds and accepted definitions on the authority. Expose scoped observations.
/// Belts and rings: pieces that drift, collide and break.
pub mod debris;
pub mod jump;

/// Star, planets, moons, rings and belts from a few settings.
pub mod factory;
mod generation;
pub mod interest;
pub use generation::{Address, Definition, Generator, Manifest, Orbit, World};
mod motion;
pub use motion::{Passage, Probe, Switch, System};
mod residency;
pub use residency::{Change, Effects, Ledger, Stream, Tile};
#[cfg(feature = "postgres")]
pub mod catalog;
pub mod chart;
