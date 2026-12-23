use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

use crate::RepoKind;

/// A working folder or repository connected to a project.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Repo {
    pub id: String,
    pub project_id: String,
    pub name: String,
    pub kind: RepoKind,
    /// Canonical working path on disk (the user's repo for `local`).
    pub local_path: Option<String>,
    pub remote_url: Option<String>,
    /// Empty for a local folder without a usable Git checkout.
    pub default_branch: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl Repo {
    pub fn is_plain_folder(&self) -> bool {
        self.kind == RepoKind::Local && self.default_branch.is_empty()
    }
}

/// Input for connecting a local folder by path.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NewLocalRepo {
    pub project_id: String,
    pub path: String,
    /// Set up Git in the folder first if it isn't a repository with a commit.
    /// Only sent after the user agrees.
    #[serde(default)]
    pub initialize: bool,
}

/// Input for connecting a GitHub repository into an app-managed clone.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NewGithubRepo {
    pub project_id: String,
    pub name: String,
    pub full_name: String,
    pub clone_url: String,
    pub ssh_url: String,
    pub default_branch: String,
}
