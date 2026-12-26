//! Optional finite atmospheric flight and surface interaction composition.
//! Supply data through [Scenario], or advance [Simulation] at exact command
//! boundaries. Only the caller can commit a branch or publish its records.
mod contact;
mod control;
pub mod hull;
mod model;
mod run;
mod solver;
mod state;
pub mod terrain;
pub use control::{
    Control, JET_SLOTS, Jet, Steering, WING_SLOTS, Wheel, gimbal_at, horizon, pointing_error,
    thrust_axis,
};
pub use model::*;
pub use solver::Providers;
pub use state::{
    Balance, CellState, Effect, Event, Extremes, Flux, Impact, Report, Simulation, Telemetry,
    WingState,
};
pub const VERSION: u32 = 1;
/// Layout of the binary cut of a [`Simulation`]. Raise it when a stored type
/// changes. Cuts of 0.1.0 have no such number and read as 1.
pub const CUT_VERSION: u32 = 3;
