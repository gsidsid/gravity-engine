//! Local shared apparatus. Physics and admission are pure. Only the writer commits.
pub mod wire {
    include!(concat!(env!("OUT_DIR"), "/gravity.v1.rs"));
}
pub mod relay;
pub mod server;
pub mod services;
pub mod store;
