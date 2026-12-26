//! Optional headless adapter. The loop owns its private branch only.
//! A raw pulse and a controller decision share exactly one actuator path.
use crate::{Config, Controller, Decision, Observation, Request, Routes, Target, Tuning, VERSION};
use bincode::Options;
use gravity_aero::{Balance, Control, Event, Initial, Model, Simulation, Telemetry};
use gravity_runtime::Clock;
use gravity_spatial::Vec3;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(rename_all = "snake_case", deny_unknown_fields)]
pub enum Input {
    Raw(Control),
    Track(Request),
    BodyTurn {
        axis_angle_rad: Vec3,
        #[serde(default)]
        routes: Routes,
        #[serde(default)]
        force_body_n: Vec3,
    },
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Interval {
    #[serde(with = "gravity_runtime::instant")]
    pub duration_us: i64,
    pub input: Input,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Experiment {
    pub version: u32,
    pub model: Model,
    pub initial: Initial,
    pub tuning: Tuning,
    pub intervals: Vec<Interval>,
    pub trace_every: u32,
}

/// Layout of the binary cut of a [`Loop`]. Raise it with that of the flight.
const CUT_VERSION: u32 = gravity_aero::CUT_VERSION;

/// Exact controller history and the same flight cut as the open-loop runner.
#[derive(Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Loop {
    version: u32,
    flight: Simulation,
    controller: Controller,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Pulse {
    pub measured: Observation,
    #[serde(with = "gravity_runtime::instant")]
    pub until_us: i64,
    pub decision: Option<Decision>,
    pub applied: Control,
    pub events: Vec<Event>,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct Statistics {
    pub pulses: u32,
    pub solves: u32,
    pub reduced_accuracy: u32,
    pub no_authority: u32,
    pub max_iterations: u32,
    pub max_solver_violation: f64,
    pub max_rate_rad_s: f64,
    pub max_rotor_nms: f64,
    pub max_gimbal_rad: f64,
    pub max_flow_ppm: u32,
    pub max_weighted_error: f64,
    pub final_attitude_error_rad: Option<f64>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Record {
    pub version: u32,
    pub initial: Telemetry,
    pub final_state: Telemetry,
    pub balance: Balance,
    pub statistics: Statistics,
    pub events: Vec<Event>,
    pub trace: Vec<Pulse>,
}

impl Loop {
    pub fn new(flight: Simulation, tuning: Tuning) -> Result<Self, String> {
        let o = Observation::from_telemetry(&flight.sample()?)?;
        let cfg = Config::from_craft(&flight.model().craft, o.center_in_datum_m, tuning);
        Ok(Self {
            version: CUT_VERSION,
            flight,
            controller: Controller::new(cfg)?,
        })
    }
    pub fn flight(&self) -> &Simulation {
        &self.flight
    }
    pub fn controller(&self) -> &Controller {
        &self.controller
    }
    pub fn measure(&self) -> Result<Observation, String> {
        Observation::from_telemetry(&self.flight.sample()?)
    }
    pub fn cut(&self) -> Result<Vec<u8>, String> {
        self.flight.validate()?;
        self.controller.config().validate()?;
        bincode::DefaultOptions::new()
            .with_fixint_encoding()
            .with_limit(32 * 1024 * 1024)
            .serialize(self)
            .map_err(|e| e.to_string())
    }
    pub fn restore(bytes: &[u8]) -> Result<Self, String> {
        if bytes.len() > 32 * 1024 * 1024 {
            return Err("oversized avionics cut".into());
        }
        // The number stands first, so an older layout gets a clear answer.
        let version = bytes.first_chunk::<4>().ok_or("truncated avionics cut")?;
        let version = u32::from_le_bytes(*version);
        if version != CUT_VERSION {
            return Err(format!(
                "avionics cut has version {version}, this build reads {CUT_VERSION}"
            ));
        }
        let result: Self = bincode::DefaultOptions::new()
            .with_fixint_encoding()
            .with_limit(32 * 1024 * 1024)
            .reject_trailing_bytes()
            .deserialize(bytes)
            .map_err(|e| e.to_string())?;
        if result
            .controller
            .valid_after
            .is_some_and(|t| t.0 > result.flight.now())
        {
            return Err("incompatible control frontier".into());
        }
        let cfg = result.controller.config();
        cfg.validate()?;
        let expected = Config::from_craft(
            &result.flight.model().craft,
            result.measure()?.center_in_datum_m,
            cfg.tuning,
        );
        let encode = |c: &Config| bincode::serialize(c).map_err(|e| e.to_string());
        if encode(&expected)? != encode(cfg)? {
            return Err("controller and flight hardware differ".into());
        }
        Ok(result)
    }
    /// Resolve a relative input once. Reuse the returned target across
    /// the admission interval, otherwise the reference itself keeps moving.
    pub fn resolve(&self, input: Input) -> Result<Input, String> {
        match input {
            Input::BodyTurn {
                axis_angle_rad,
                routes,
                force_body_n,
            } => {
                let target = Target::body_turn(&self.measure()?, axis_angle_rad)?;
                Ok(Input::Track(Request {
                    routes,
                    force_body_n,
                    ..Request::new(target)
                }))
            }
            other => Ok(other),
        }
    }
    pub fn step(&mut self, until_us: i64, input: &Input) -> Result<Pulse, String> {
        let measured = self.measure()?;
        let elapsed = until_us
            .checked_sub(measured.at_us)
            .filter(|us| (1..=16667).contains(us))
            .ok_or("one sealed control interval required")?;
        let mut candidate = self.controller.clone();
        let (applied, decision) = match *input {
            Input::Raw(c) => (c, None),
            Input::Track(request) => {
                let d = candidate.decide(&measured, &request, elapsed)?;
                (d.control, Some(d))
            }
            Input::BodyTurn { .. } => {
                return Err("resolve the relative request at the initial measurement".into());
            }
        };
        let events = self.flight.advance(until_us, &applied)?;
        self.controller = candidate;
        Ok(Pulse {
            measured,
            until_us,
            decision,
            applied,
            events,
        })
    }
}

impl Statistics {
    fn observe(&mut self, o: &Observation) {
        self.max_rate_rad_s = self.max_rate_rad_s.max(o.rate_body_rad_s.norm());
        self.max_rotor_nms = self.max_rotor_nms.max(o.rotor_body_nms.amax());
        self.max_gimbal_rad = self
            .max_gimbal_rad
            .max(o.gimbal_rad[0].hypot(o.gimbal_rad[1]));
    }
    fn count(&mut self, p: &Pulse) {
        self.pulses += 1;
        self.observe(&p.measured);
        let flow = p.applied.throttle_ppm + p.applied.jets_ppm.iter().sum::<u32>();
        self.max_flow_ppm = self.max_flow_ppm.max(flow);
        if let Some(d) = &p.decision {
            self.solves += u32::from(d.solver.iterations > 0);
            self.no_authority += u32::from(d.solver.status == "NoAuthority");
            self.reduced_accuracy += u32::from(d.solver.status == "AlmostSolved");
            self.max_iterations = self.max_iterations.max(d.solver.iterations);
            self.max_solver_violation = self.max_solver_violation.max(d.solver.max_violation);
            self.max_weighted_error = self.max_weighted_error.max(d.weighted_error);
        }
    }
}

impl Experiment {
    pub fn start(&self) -> Result<Loop, String> {
        if self.version != VERSION || self.intervals.len() > 512 {
            return Err("unsupported control recording or interval budget".into());
        }
        let mut duration = 0_i64;
        for interval in &self.intervals {
            if interval.duration_us <= 0 {
                return Err("nonpositive control interval".into());
            }
            duration = duration
                .checked_add(interval.duration_us)
                .ok_or("control horizon overflow")?;
        }
        self.model
            .epoch_us
            .checked_add(duration)
            .ok_or("control frontier overflow")?;
        let bound = duration as i128 * self.model.cadence_hz as i128 / 1_000_000
            + self.intervals.len() as i128;
        if bound > 100_000 || self.trace_every > 0 && bound / self.trace_every as i128 > 10_000 {
            return Err("controller work or recording budget".into());
        }
        Loop::new(
            Simulation::new(self.model.clone(), self.initial.clone())?,
            self.tuning,
        )
    }
    pub fn run(&self) -> Result<Record, String> {
        let mut state = self.start()?;
        let initial = state.flight.sample()?;
        let clock = Clock::new(self.model.epoch_us, self.model.cadence_hz)?;
        let mut statistics = Statistics::default();
        let mut events = vec![];
        let mut trace = vec![];
        for interval in &self.intervals {
            let input = state.resolve(interval.input)?;
            let stop = state
                .flight
                .now()
                .checked_add(interval.duration_us)
                .ok_or("time overflow")?;
            while state.flight.now() < stop {
                let elapsed = state
                    .flight
                    .now()
                    .checked_sub(self.model.epoch_us)
                    .ok_or("controller epoch overflow")? as u64;
                let tick = ((elapsed + 1) * self.model.cadence_hz as u64).div_ceil(1_000_000);
                let end = clock.boundary(tick)?.min(stop);
                let pulse = state.step(end, &input).map_err(|e| {
                    format!(
                        "control {} at {}: {e}",
                        statistics.pulses,
                        state.flight.now()
                    )
                })?;
                statistics.count(&pulse);
                events.extend(pulse.events.iter().cloned());
                if events.len() > 4096 {
                    return Err("controller event budget".into());
                }
                if self.trace_every > 0 && (statistics.pulses - 1).is_multiple_of(self.trace_every)
                {
                    trace.push(pulse);
                }
            }
            let last = state.measure()?;
            statistics.observe(&last);
            statistics.final_attitude_error_rad = match input {
                Input::Track(request) => request.target.error(&last)?.map(|v| v.norm()),
                _ => None,
            };
        }
        Ok(Record {
            version: VERSION,
            initial,
            final_state: state.flight.sample()?,
            balance: state.flight.balance()?,
            statistics,
            events,
            trace,
        })
    }
}
