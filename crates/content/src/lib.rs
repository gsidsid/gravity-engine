//! A bounded, local content build. A compiler owns the schema, migration,
//! validation and explicit public projection. Publishing never serializes
//! a private object into a public directory by default.
pub use json_patch::{Patch, PatchOperation};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize, de::DeserializeOwned};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use std::{fs, io::Read, path::Path};

pub const MAX_BYTES: usize = 8 * 1024 * 1024;

pub fn parse<T: DeserializeOwned>(source: &[u8]) -> Result<T, String> {
    if source.len() > MAX_BYTES {
        return Err("document exceeds 8 MiB".into());
    }
    let mut reader = serde_json::Deserializer::from_slice(source);
    let data = serde_path_to_error::deserialize(&mut reader)
        .map_err(|e| format!("at {}: {}", e.path(), e.inner()))?;
    reader.end().map_err(|e| e.to_string())?;
    Ok(data)
}
pub fn read(path: &Path) -> Result<Vec<u8>, String> {
    let file = fs::File::open(path).map_err(|e| format!("{}: {e}", path.display()))?;
    if !file.metadata().map_err(|e| e.to_string())?.is_file() {
        return Err("expected regular file".into());
    }
    let mut data = Vec::new();
    file.take((MAX_BYTES + 1) as u64)
        .read_to_end(&mut data)
        .map_err(|e| e.to_string())?;
    if data.len() > MAX_BYTES {
        return Err("document exceeds 8 MiB".into());
    }
    Ok(data)
}
pub fn digest(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}
/// Key-sorted UTF-8 JSON. Physical integers that exceed safe JS precision
/// belong in decimal strings. This is a project format, scoped to a schema.
pub fn bytes<T: Serialize>(source: &T) -> Result<Vec<u8>, String> {
    let mut v = serde_json::to_value(source).map_err(|e| e.to_string())?;
    v.sort_all_objects();
    let out = serde_json::to_vec(&v).map_err(|e| e.to_string())?;
    if out.len() > MAX_BYTES {
        return Err("encoded artifact exceeds 8 MiB".into());
    }
    Ok(out)
}
pub fn fingerprint<T: Serialize>(source: &T) -> Result<String, String> {
    Ok(digest(&bytes(source)?))
}

pub fn identifier(raw: &str) -> bool {
    (1..=80).contains(&raw.len())
        && raw.as_bytes()[0].is_ascii_alphanumeric()
        && raw
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"_.-".contains(&c))
}
#[derive(Clone, Debug, Serialize, Deserialize, JsonSchema, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct Credit {
    pub author: String,
    pub license: String,
    pub origin: String,
}
impl Credit {
    pub fn validate(&self) -> Result<(), String> {
        if [&self.author, &self.license, &self.origin]
            .into_iter()
            .any(|s| s.trim().is_empty() || s.len() > 256 || s.chars().any(char::is_control))
        {
            return Err("missing or invalid attribution".into());
        }
        Ok(())
    }
}
#[cfg(feature = "publish")]
mod publish {
    use super::*;
    use std::{
        collections::{BTreeMap, BTreeSet},
        io::Write,
        path::PathBuf,
    };
    /// The ID names a stable definition. The digest names one exact version.
    /// Collections are immutable, closure-checked DAGs. References never point at
    /// a URL, script, filesystem path, variable name or implicit latest revision.
    #[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
    #[serde(deny_unknown_fields)]
    pub struct Entry {
        pub id: String,
        pub schema: String,
        pub requires: BTreeSet<String>,
        pub sha256: String,
        pub bytes: u64,
        pub credit: Credit,
        pub location: String,
    }
    #[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
    #[serde(deny_unknown_fields)]
    pub struct Manifest {
        pub format: u32,
        pub scope: Scope,
        pub entries: BTreeMap<String, Entry>,
    }
    /// What moving from one manifest to another affects, as disjoint ID sets.
    /// `changed` entries differ in any field. `dependents` are identical in both
    /// but reach a changed entry through `requires`. New consumers are `added`.
    #[derive(Clone, Debug, Default, Serialize, PartialEq, Eq)]
    pub struct Changes {
        pub added: BTreeSet<String>,
        pub removed: BTreeSet<String>,
        pub changed: BTreeSet<String>,
        pub dependents: BTreeSet<String>,
    }
    impl Manifest {
        /// Compares two manifests of one scope. Pass the results of
        /// [`Build::verify`]. This does not check references or objects.
        pub fn changes_from(&self, previous: &Manifest) -> Result<Changes, String> {
            if self.scope != previous.scope || self.format != 1 || previous.format != 1 {
                return Err("manifests differ in scope or use an unsupported format".into());
            }
            let mut out = Changes::default();
            let mut consumers = BTreeMap::<&str, Vec<&str>>::new();
            for (id, entry) in &self.entries {
                match previous.entries.get(id) {
                    None => {
                        out.added.insert(id.clone());
                        continue;
                    }
                    Some(old) if old != entry => {
                        out.changed.insert(id.clone());
                    }
                    Some(_) => {}
                }
                for dep in &entry.requires {
                    consumers.entry(dep).or_default().push(id);
                }
            }
            let gone = |id: &&String| !self.entries.contains_key(*id);
            out.removed = previous.entries.keys().filter(gone).cloned().collect();
            let mut pending: Vec<&str> = out.changed.iter().map(String::as_str).collect();
            while let Some(id) = pending.pop() {
                for &consumer in consumers.get(id).into_iter().flatten() {
                    if !out.changed.contains(consumer) && out.dependents.insert(consumer.into()) {
                        pending.push(consumer);
                    }
                }
            }
            Ok(out)
        }
    }
    #[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
    #[serde(rename_all = "lowercase")]
    pub enum Scope {
        Public,
        Restricted,
    }
    impl Scope {
        fn dir(self) -> &'static str {
            match self {
                Self::Public => "public",
                Self::Restricted => "restricted",
            }
        }
    }
    #[derive(Clone)]
    pub struct Build {
        manifest: Manifest,
        data: BTreeMap<String, Vec<u8>>,
        size: usize,
    }
    impl Build {
        pub fn new(scope: Scope) -> Self {
            Self {
                manifest: Manifest {
                    format: 1,
                    scope,
                    entries: Default::default(),
                },
                data: Default::default(),
                size: 0,
            }
        }
        /// Add dependencies before consumers. This also rules out cycles.
        pub fn add<T: Serialize>(
            &mut self,
            id: &str,
            schema: &str,
            credit: &Credit,
            requires: impl IntoIterator<Item = String>,
            value: &T,
        ) -> Result<(), String> {
            credit.validate()?;
            if !identifier(id)
                || !identifier(schema)
                || self.manifest.entries.len() >= 4096
                || self.manifest.entries.contains_key(id)
            {
                return Err(format!("invalid, excessive or repeated definition {id}"));
            }
            let requires: BTreeSet<_> = requires.into_iter().collect();
            if requires.len() > 512
                || requires
                    .iter()
                    .any(|k| !self.manifest.entries.contains_key(k))
            {
                return Err(format!("unresolved dependency of {id}"));
            }
            let raw = bytes(value)?;
            let sha256 = digest(&raw);
            let entry = Entry {
                id: id.into(),
                schema: schema.into(),
                credit: credit.clone(),
                requires,
                bytes: raw.len() as u64,
                location: format!("objects/{sha256}.json"),
                sha256: sha256.clone(),
            };
            if !self.data.contains_key(&sha256) {
                if self.size + raw.len() > 64 * 1024 * 1024 {
                    return Err("build exceeds 64 MiB".into());
                }
                self.size += raw.len();
                self.data.insert(sha256, raw);
            }
            self.manifest.entries.insert(id.into(), entry);
            Ok(())
        }
        pub fn manifest(&self) -> &Manifest {
            &self.manifest
        }
        pub fn publish(&self, base: &Path) -> Result<PathBuf, String> {
            let manifest = bytes(&self.manifest)?;
            let root = base.join(self.manifest.scope.dir());
            let blobs = root.join("objects");
            fs::create_dir_all(&blobs).map_err(|e| e.to_string())?;
            #[cfg(unix)]
            if self.manifest.scope == Scope::Restricted {
                use std::os::unix::fs::PermissionsExt;
                fs::set_permissions(&root, fs::Permissions::from_mode(0o700))
                    .map_err(|e| e.to_string())?;
            }
            for (hash, raw) in &self.data {
                place(&blobs.join(format!("{hash}.json")), raw)?;
            }
            let path = root.join(format!("{}.manifest.json", digest(&manifest)));
            place(&path, &manifest)?;
            Ok(path)
        }
        pub fn verify(path: &Path, scope: Scope) -> Result<Manifest, String> {
            let raw = read(path)?;
            let manifest: Manifest = parse(&raw)?;
            let expected = format!("{}.manifest.json", digest(&raw));
            if path.file_name().and_then(|s| s.to_str()) != Some(&expected)
                || manifest.format != 1
                || manifest.scope != scope
                || manifest.entries.len() > 4096
            {
                return Err("manifest fingerprint, scope, size or format mismatch".into());
            }
            let mut deps = petgraph::graphmap::DiGraphMap::<&str, ()>::new();
            let mut seen = BTreeMap::new();
            let mut size = 0;
            for (id, e) in &manifest.entries {
                e.credit.validate()?;
                if id != &e.id
                    || !identifier(id)
                    || !identifier(&e.schema)
                    || e.sha256.len() != 64
                    || !e.sha256.bytes().all(|c| c.is_ascii_hexdigit())
                    || e.location != format!("objects/{}.json", e.sha256)
                    || e.requires.len() > 512
                    || e.bytes > MAX_BYTES as u64
                {
                    return Err(format!("{id}: invalid definition"));
                }
                if let Some(old) = seen.insert(&e.sha256, e.bytes) {
                    if old != e.bytes {
                        return Err(format!("{id}: conflicting sizes"));
                    }
                } else {
                    size += e.bytes;
                    if size > 64 * 1024 * 1024 {
                        return Err("declared archive sizes exceed budget".into());
                    }
                    let data = read(&path.parent().ok_or("no parent")?.join(&e.location))?;
                    if digest(&data) != e.sha256 || data.len() as u64 != e.bytes {
                        return Err(format!("{id}: changed object"));
                    }
                    parse::<Value>(&data)?;
                }
                for dep in &e.requires {
                    if !manifest.entries.contains_key(dep) {
                        return Err(format!("unresolved dependency of {id}"));
                    }
                    deps.add_edge(id, dep, ());
                }
            }
            petgraph::algo::toposort(&deps, None)
                .map_err(|cycle| format!("cyclic reference at {}", cycle.node_id()))?;
            Ok(manifest)
        }
    }
    fn place(path: &Path, raw: &[u8]) -> Result<(), String> {
        let mut file = tempfile::NamedTempFile::new_in(path.parent().ok_or("no parent")?)
            .map_err(|e| e.to_string())?;
        file.write_all(raw)
            .and_then(|_| file.as_file().sync_all())
            .map_err(|e| e.to_string())?;
        match file.persist_noclobber(path) {
            Ok(_) => Ok(()),
            Err(e) if e.error.kind() == std::io::ErrorKind::AlreadyExists && read(path)? == raw => {
                Ok(())
            }
            Err(e) => Err(format!("immutable object {}: {e}", path.display())),
        }
    }
}
#[cfg(feature = "publish")]
pub use publish::*;
pub fn schema<T: JsonSchema>() -> Value {
    json!(schemars::schema_for!(T))
}
/// Patches create drafts. An editor declares which paths are writable and
/// re-validates the result before returning a new immutable revision.
pub fn revise<T: Serialize + DeserializeOwned>(
    old: &T,
    patch: &Patch,
    allow: impl Fn(&[&str]) -> bool,
    check: impl FnOnce(&T) -> Result<(), String>,
) -> Result<T, String> {
    if patch.0.len() > 256 {
        return Err("edit count exceeds 256".into());
    }
    for op in &patch.0 {
        let PatchOperation::Replace(edit) = op else {
            return Err("only replace is supported".into());
        };
        let path = edit.path.as_str();
        let pieces = path.split('/').collect::<Vec<_>>();
        if path.len() > 1024 || path.contains('~') || !allow(&pieces) {
            return Err(format!("read-only path {path}"));
        }
    }
    let mut next = serde_json::to_value(old).map_err(|e| e.to_string())?;
    json_patch::patch(&mut next, patch).map_err(|e| e.to_string())?;
    let next: T = parse(&bytes(&next)?)?;
    check(&next)?;
    Ok(next)
}
