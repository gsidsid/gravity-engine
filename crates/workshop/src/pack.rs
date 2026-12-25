use super::*;
use std::path::{Path, PathBuf};

#[derive(Serialize)]
pub struct Published {
    pub public: PathBuf,
    pub restricted: PathBuf,
    pub physics: String,
    pub display: String,
}
impl Blueprint {
    pub fn publish(&self, base: &Path) -> Result<Published, String> {
        let built = self.compile(Access::SharedService)?;
        let mut restricted = Build::new(Scope::Restricted);
        let mut public = Build::new(Scope::Public);
        let mut requires = Vec::new();
        restricted.add(
            "field",
            "gravity.orbit.1",
            &self.credit,
            [],
            &self.environment,
        )?;
        requires.push("field".to_string());
        for part in &self.parts {
            let key = format!("part.{}", part.kind);
            restricted.add(&key, "gravity.part.1", &self.credit, [], part)?;
        }
        for definition in &self.assemblies {
            let deps = definition
                .members
                .iter()
                .map(|m| format!("part.{}", m.kind));
            let key = format!("assembly.{}", definition.id);
            restricted.add(&key, "gravity.assembly.1", &self.credit, deps, definition)?;
            requires.push(key);
        }
        restricted.add(
            "genesis",
            "gravity.workshop.1",
            &self.credit,
            requires,
            self,
        )?;
        for art in &self.artwork {
            public.add(
                &format!("display.{}", art.part),
                "gravity.display.1",
                &art.credit,
                [],
                art,
            )?;
        }
        let restricted = restricted.publish(base)?;
        let public = public.publish(base)?;
        Ok(Published {
            public,
            restricted,
            physics: built.physics,
            display: built.display,
        })
    }
    pub fn load(path: &Path) -> Result<Self, String> {
        if path
            .file_name()
            .and_then(|n| n.to_str())
            .is_some_and(|n| n.ends_with(".manifest.json"))
        {
            let manifest = Build::verify(path, Scope::Restricted)?;
            let entry = manifest
                .entries
                .get("genesis")
                .filter(|v| v.schema == "gravity.workshop.1")
                .ok_or("requires a workshop genesis")?;
            let raw = gravity_content::read(
                &path.parent().ok_or("missing folder")?.join(&entry.location),
            )?;
            if gravity_content::digest(&raw) != entry.sha256 {
                return Err("source changed during load".into());
            }
            let doc = Self::parse(&raw)?;
            // All definitions actually used at startup must be identical to
            // their published entries. Never resolve against a newer catalog.
            doc.designs()?;
            let compare = |id: &str, hash: String| -> Result<(), String> {
                if manifest.entries.get(id).is_none_or(|e| e.sha256 != hash) {
                    return Err(format!("inconsistent revision {id}"));
                }
                Ok(())
            };
            compare("field", fingerprint(&doc.environment)?)?;
            for part in &doc.parts {
                compare(&format!("part.{}", part.kind), fingerprint(part)?)?;
            }
            for def in &doc.assemblies {
                compare(&format!("assembly.{}", def.id), fingerprint(def)?)?;
            }
            Ok(doc)
        } else {
            Self::parse(&gravity_content::read(path)?)
        }
    }
}
