/// Errors surfaced by the orchestrator core.
#[derive(Debug, thiserror::Error)]
pub enum CoreError {
    #[error(transparent)]
    Db(#[from] am_db::DbError),
    #[error("not found")]
    NotFound,
    /// Only the user can clear this, so trying again leads nowhere.
    #[error("{0}")]
    NeedsUser(String),
    #[error("{0}")]
    Other(String),
}
