//! The world that ships with the engine. Add your plugins to the list.
use gravity_hosted::{Plugins, depot};

struct Installed;
impl Plugins for Installed {
    fn install(app: &mut gravity_composition::App) {
        app.add_plugins(depot::Install);
    }
}
fn main() -> anyhow::Result<()> {
    gravity_hosted::main::<Installed>()
}
