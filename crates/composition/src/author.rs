//! Authoring and local scenarios. Never expose document creation, patching or
//! trusted image decoding through a multiplayer grant.
use super::*;
pub use gravity_content::{Patch, parse};

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Fixture {
    pub format: u32,
    pub modules: Manifest,
    pub seed: Id,
    #[serde(with = "gravity_runtime::instant")]
    pub epoch_us: i64,
    pub entities: BTreeMap<Id, Row>,
    #[serde(default)]
    pub commands: Vec<Input>,
}
impl Fixture {
    pub fn instantiate(&self, profile: &Composition) -> Result<Machine, String> {
        if self.format != 1 || self.modules != profile.manifest {
            return Err("unsupported fixture or missing module".into());
        }
        let mut machine = profile.start(self.seed, self.epoch_us, self.entities.clone())?;
        if !self.commands.is_empty() {
            machine.submit_all(self.commands.clone())?;
        }
        Ok(machine)
    }
    /// RFC 6902 replacements on authored components and commands only.
    /// Version, identifiers and saved runtime state are outside this interface.
    pub fn revise(&self, profile: &Composition, changes: &Patch) -> Result<Self, String> {
        gravity_content::revise(
            self,
            changes,
            |steps| {
                matches!(
                    steps,
                    ["", "entities", _, _, _, ..]
                        | ["", "commands", _, "data", _, ..]
                        | ["", "commands", _, "at_us"]
                )
            },
            |candidate| candidate.instantiate(profile).map(|_| ()),
        )
    }
}
