//! Optional finite atmospheric flight and surface interaction composition.
//! Supply data through [Scenario], or advance [Simulation] at exact command
//! boundaries. Only the caller can commit a branch or publish its records.
mod contact;
mod control;
mod model;
mod run;
mod solver;
mod state;
pub mod terrain;
pub use control::{
    Control, JET_SLOTS, Jet, Steering, Wheel, gimbal_at, horizon, pointing_error, thrust_axis,
};
pub use model::*;
pub use solver::Providers;
pub use state::{
    Balance, CellState, Effect, Event, Extremes, Flux, Impact, Report, Simulation, Telemetry,
};
pub const VERSION: u32 = 1;
