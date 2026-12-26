//! Answers about places that never change, kept so that each is worked out once.
use std::{collections::HashMap, hash::Hash, sync::Mutex};

/// This saves time and never changes an answer, so any thread may use it.
pub(super) struct Known<K, V>(Mutex<HashMap<K, V>>);

/// Answers to keep before starting afresh.
const MOST: usize = 16384;

impl<K: Eq + Hash, V: Clone> Known<K, V> {
    pub fn at(&self, key: K, look: impl FnOnce() -> V) -> V {
        let known = self.0.lock().ok().and_then(|all| all.get(&key).cloned());
        // Nobody works under the lock, so threads don't wait for each other.
        known.unwrap_or_else(|| {
            let found = look();
            if let Ok(mut all) = self.0.lock() {
                if all.len() >= MOST {
                    all.clear();
                }
                all.insert(key, found.clone());
            }
            found
        })
    }
}
impl<K, V> Default for Known<K, V> {
    fn default() -> Self {
        Self(Mutex::default())
    }
}
/// A copy starts without any.
impl<K, V> Clone for Known<K, V> {
    fn clone(&self) -> Self {
        Self::default()
    }
}
