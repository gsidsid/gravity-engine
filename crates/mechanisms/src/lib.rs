//! Local, transactional mechanics for moving welded trees. One Rapier island
//! advances every pose. Only the host can admit an order or publish a result.
//! The default build excludes orbit and uses insulated calorimeters.
#[cfg(feature = "air")]
pub mod air;
mod contact;
mod fields;
mod loads;
mod model;
mod run;
mod service;
mod state;
mod topology;
pub use fields::*;
pub use gravity_assembly::{Form, Port, Socket};
pub use gravity_runtime::Id;
pub use model::*;
pub use state::*;
pub const VERSION: u32 = 1;
