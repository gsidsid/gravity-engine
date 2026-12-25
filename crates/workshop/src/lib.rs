//! Local assembly compiler for the optional orbital profile. Authored input
//! contains no executable code, solver handles or persistent authority state.
//! Source order does not choose IDs, connector poses or initial custody.
use gravity_assembly::{Cluster, Form, Part, Port, Pose, Socket};
use gravity_authority::{Actor, Domain};
use gravity_content::{Build, Credit, Scope, fingerprint, identifier};
use gravity_coupling::{Physical, Reference, rig::Hardware};
use gravity_dynamics::Body;
use gravity_environment::Thermal;
use gravity_fleet::{Access, Fleet, Ship};
use gravity_flight::{Engine, Vehicle};
use gravity_networks::Network;
use gravity_runtime::Id;
use gravity_spatial::{Point, Rotation, Vec3, canonical, rotation};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::{BTreeMap, BTreeSet};
mod compile;
mod pack;

#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Blueprint {
    pub schema: u32,
    pub id: String,
    pub units: Units,
    pub credit: Credit,
    pub environment: Environment,
    pub parts: Vec<Definition>,
    pub assemblies: Vec<Assembly>,
    pub instances: Vec<Instance>,
    #[serde(default)]
    pub artwork: Vec<Artwork>,
}
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
pub enum Units {
    #[serde(rename = "SI")]
    Si,
}
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Environment {
    pub frame: String,
    #[serde(with = "gravity_runtime::instant")]
    #[schemars(with = "String")]
    pub epoch_us: i64,
    pub primary_radius_m: f64,
    pub mu_m3_s2: f64,
    pub origin_m: [f64; 3],
    pub origin_velocity_m_s: [f64; 3],
}
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Definition {
    pub kind: String,
    pub revision: u32,
    pub mass_kg: f64,
    pub shape: Geometry,
    #[serde(default)]
    pub connectors: Vec<Connector>,
    #[serde(default)]
    pub motor: Option<Motor>,
    #[serde(default)]
    pub tank_mg: u64,
    #[serde(default)]
    pub battery_mj: u64,
    #[serde(default)]
    pub standby_mw: u64,
}
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(tag = "type", rename_all = "snake_case", deny_unknown_fields)]
pub enum Geometry {
    Box { half_extents_m: [f64; 3] },
    Cylinder { half_height_m: f64, radius_m: f64 },
    Capsule { half_segment_m: f64, radius_m: f64 },
    Sphere { radius_m: f64 },
    Convex { vertices_m: Vec<[f64; 3]> },
}
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Motor {
    pub id: String,
    pub exhaust_m_s: f64,
    pub flow_mg_s: u64,
}
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Connector {
    pub id: u32,
    pub interface: String,
    pub at_m: [f64; 3],
    pub outward: [f64; 3],
    pub up: [f64; 3],
}
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Assembly {
    pub id: u32,
    pub revision: u32,
    pub members: Vec<Member>,
    /// Optional closure links on a redundant structure. Both endpoints
    /// must already agree in the assembled rest pose.
    #[serde(default)]
    pub braces: Vec<[Endpoint; 2]>,
    pub systems: Systems,
}
#[derive(Clone, Copy, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Endpoint {
    pub member: u32,
    pub socket: u32,
}
impl Endpoint {
    fn port(self) -> Port {
        Port(self.member.into(), self.socket)
    }
}
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Member {
    pub id: u32,
    pub kind: String,
    pub revision: u32,
    /// Exactly one root has no mount. All other poses are derived.
    #[serde(default)]
    pub mount: Option<Mount>,
}
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Mount {
    pub parent: Endpoint,
    pub socket: u32,
    #[serde(default)]
    pub roll_rad: f64,
}
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Systems {
    pub temperature_k: f64,
    pub skin_j_k: f64,
    pub core_j_k: f64,
    pub conductance_w_k: f64,
    pub radiating_m2: f64,
    pub failure_k: f64,
    pub impulse_limit_ns: f64,
    pub engine_heat_w_per_n: f64,
    pub effective_tank_radius_m: f64,
}
fn identity() -> [f64; 4] {
    [0., 0., 0., 1.]
}
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Instance {
    #[schemars(with = "String")]
    pub entity: Id,
    pub actor: Actor,
    pub assembly: u32,
    pub revision: u32,
    pub offset_m: [f64; 3],
    pub delta_m_s: [f64; 3],
    #[serde(default = "identity")]
    pub orientation_xyzw: [f64; 4],
    #[serde(default)]
    pub spin_rad_s: [f64; 3],
    pub fuel_mg: u64,
    #[serde(default)]
    pub beacon_w: f64,
    #[serde(default)]
    pub service_peers: Vec<Actor>,
    #[serde(default)]
    pub contacts: Vec<Alias>,
    #[serde(default)]
    pub keep_active: bool,
}
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Alias {
    #[schemars(with = "String")]
    pub for_entity: Id,
    #[schemars(with = "String")]
    pub handle: Id,
}
/// Only these explicit bindings are public. All coordinates in this section
/// are glTF local metres, converted from Y up before validation.
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Artwork {
    pub part: String,
    pub asset: String,
    pub sha256: String,
    pub credit: Credit,
    pub anchors: Vec<Anchor>,
}
#[derive(Clone, Debug, Deserialize, Serialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct Anchor {
    pub connector: u32,
    pub node: String,
    pub position: [f64; 3],
}
pub struct Design {
    pub hardware: Hardware,
    pub engine: Engine,
    pub revision: u32,
}
#[derive(Serialize)]
pub struct Compiled {
    #[serde(skip)]
    pub world: Domain<Physical>,
    pub id: String,
    pub physics: String,
    pub display: String,
    pub actors: u32,
    pub assets: usize,
    pub inspection: BTreeMap<u32, Inspection>,
}
#[derive(Serialize)]
pub struct Inspection {
    pub dry_kg: f64,
    pub capacity_mg: u64,
    pub max_thrust_n: f64,
    pub unloaded_delta_v_m_s: f64,
    pub center_m: [f64; 3],
    pub inertia_kg_m2: [[f64; 3]; 3],
    pub members: BTreeMap<u64, Value>,
}
impl Blueprint {
    pub fn parse(raw: &[u8]) -> Result<Self, String> {
        gravity_content::parse(raw)
    }
    pub fn schema() -> Value {
        gravity_content::schema::<Self>()
    }
    pub fn revise(&self, changes: &gravity_content::Patch) -> Result<Self, String> {
        gravity_content::revise(
            self,
            changes,
            |s| {
                matches!(
                    s,
                    ["", "assemblies", _, "systems", _]
                        | ["", "assemblies", _, "members", _, "mount", "roll_rad"]
                        | [
                            "",
                            "parts",
                            _,
                            "mass_kg" | "tank_mg" | "battery_mj" | "standby_mw"
                        ]
                        | ["", "parts", _, "motor", "flow_mg_s" | "exhaust_m_s"]
                        | ["", "parts", _, "shape", _, ..]
                        | [
                            "",
                            "parts",
                            _,
                            "connectors",
                            _,
                            "at_m" | "outward" | "up",
                            ..
                        ]
                        | [
                            "",
                            "environment",
                            "primary_radius_m" | "mu_m3_s2" | "origin_m" | "origin_velocity_m_s",
                            ..
                        ]
                        | [
                            "",
                            "instances",
                            _,
                            "offset_m"
                                | "delta_m_s"
                                | "spin_rad_s"
                                | "orientation_xyzw"
                                | "fuel_mg"
                                | "beacon_w",
                            ..
                        ]
                        | ["", "artwork", _, "asset" | "sha256" | "anchors", ..]
                )
            },
            |d| d.compile(Access::SharedService).map(|_| ()),
        )
    }
    /// The only legacy conversion. Renaming the radius did not alter units.
    pub fn migrate(raw: &[u8]) -> Result<Self, String> {
        let mut doc: Value = gravity_content::parse(raw)?;
        if doc["schema"] == 0 {
            let env = doc["environment"]
                .as_object_mut()
                .ok_or("environment object expected")?;
            if env.contains_key("primary_radius_m") {
                return Err("ambiguous radius".into());
            }
            let radius = env.remove("radius_m").ok_or("missing legacy radius")?;
            env.insert("primary_radius_m".into(), radius);
            doc["schema"] = 1.into();
        }
        let d = Self::parse(&gravity_content::bytes(&doc)?)?;
        d.compile(Access::SharedService)?;
        Ok(d)
    }
}
