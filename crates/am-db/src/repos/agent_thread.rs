use am_proto::{
    new_id, now, AgentKind, AgentThread, AgentThreadUpdate, ComputeProviderKind, ExecutionBackend,
    LocalModelProviderKind, ModelTargetKind, NewAgentThread, NewWorkbenchSessionGroup,
    RotationStrategy, TaskBudget, TaskStatus, WorkbenchSessionGroup, WorkbenchSessionGroupUpdate,
};
use chrono::{DateTime, Utc};
use sqlx::SqlitePool;

use crate::DbError;

#[derive(sqlx::FromRow)]
struct AgentThreadRow {
    id: String,
    project_id: Option<String>,
    group_id: Option<String>,
    title: String,
    status: String,
    active_agent: Option<String>,
    preferred_agent: Option<String>,
    permission: String,
    execution_backend: String,
    force_managed_workspace: bool,
    model: Option<String>,
    reasoning: Option<String>,
    local_provider: Option<String>,
    local_base_url: Option<String>,
    model_target: String,
    compute_lease_id: Option<String>,
    compute_provider: Option<String>,
    estimated_compute_cost_usd: Option<f64>,
    fallback_model_target: Option<String>,
    original_agent: Option<String>,
    fallback_agent: Option<String>,
    original_model: Option<String>,
    fallback_model: Option<String>,
    original_reasoning: Option<String>,
    fallback_reasoning: Option<String>,
    original_local_provider: Option<String>,
    fallback_local_provider: Option<String>,
    original_local_base_url: Option<String>,
    fallback_local_base_url: Option<String>,
    switch_back_pending: bool,
    limit_reset_at: Option<DateTime<Utc>>,
    switch_back: bool,
    handoff_state: String,
    provider_account_id: Option<String>,
    pinned_account_id: Option<String>,
    account_route: Option<String>,
    rotate_accounts: Option<bool>,
    rotation_strategy: String,
    continued_from: Option<String>,
    workspace_thread_id: Option<String>,
    active_request_id: Option<String>,
    objective: String,
    decisions: String,
    progress: String,
    open_questions: String,
    next_actions: String,
    task_budget: String,
    sort_order: i64,
    created_at: DateTime<Utc>,
    updated_at: DateTime<Utc>,
}

#[derive(sqlx::FromRow)]
struct WorkbenchSessionGroupRow {
    id: String,
    project_id: Option<String>,
    name: String,
    color: String,
    collapsed: bool,
    sort_order: i64,
    created_at: DateTime<Utc>,
    updated_at: DateTime<Utc>,
}

impl From<WorkbenchSessionGroupRow> for WorkbenchSessionGroup {
    fn from(row: WorkbenchSessionGroupRow) -> Self {
        Self {
            id: row.id,
            project_id: row.project_id,
            name: row.name,
            color: row.color,
            collapsed: row.collapsed,
            sort_order: row.sort_order,
            created_at: row.created_at,
            updated_at: row.updated_at,
        }
    }
}

impl TryFrom<AgentThreadRow> for AgentThread {
    type Error = DbError;

    fn try_from(r: AgentThreadRow) -> Result<Self, DbError> {
        let parse_agent = |value: Option<String>| -> Result<Option<AgentKind>, DbError> {
            value
                .map(|s| AgentKind::parse(&s).ok_or_else(|| DbError::InvalidEnum(s.clone())))
                .transpose()
        };
        let parse_provider =
            |value: Option<String>| -> Result<Option<LocalModelProviderKind>, DbError> {
                value
                    .map(|s| {
                        LocalModelProviderKind::parse(&s)
                            .ok_or_else(|| DbError::InvalidEnum(s.clone()))
                    })
                    .transpose()
            };
        Ok(AgentThread {
            id: r.id,
            project_id: r.project_id,
            group_id: r.group_id,
            title: r.title,
            status: TaskStatus::parse(&r.status)
                .ok_or_else(|| DbError::InvalidEnum(r.status.clone()))?,
            active_agent: parse_agent(r.active_agent)?,
            preferred_agent: parse_agent(r.preferred_agent)?,
            permission: r.permission,
            execution_backend: ExecutionBackend::parse(&r.execution_backend)
                .ok_or_else(|| DbError::InvalidEnum(r.execution_backend.clone()))?,
            force_managed_workspace: r.force_managed_workspace,
            model: r.model,
            reasoning: r.reasoning,
            local_provider: parse_provider(r.local_provider)?,
            local_base_url: r.local_base_url,
            model_target: ModelTargetKind::parse(&r.model_target)
                .ok_or_else(|| DbError::InvalidEnum(r.model_target.clone()))?,
            compute_lease_id: r.compute_lease_id,
            compute_provider: parse_compute_provider(r.compute_provider)?,
            estimated_compute_cost_usd: r.estimated_compute_cost_usd,
            fallback_model_target: parse_model_target(r.fallback_model_target)?,
            original_agent: parse_agent(r.original_agent)?,
            fallback_agent: parse_agent(r.fallback_agent)?,
            original_model: r.original_model,
            fallback_model: r.fallback_model,
            original_reasoning: r.original_reasoning,
            fallback_reasoning: r.fallback_reasoning,
            original_local_provider: parse_provider(r.original_local_provider)?,
            fallback_local_provider: parse_provider(r.fallback_local_provider)?,
            original_local_base_url: r.original_local_base_url,
            fallback_local_base_url: r.fallback_local_base_url,
            switch_back_pending: r.switch_back_pending,
            limit_reset_at: r.limit_reset_at,
            switch_back: r.switch_back,
            handoff_state: r.handoff_state,
            provider_account_id: r.provider_account_id,
            account_route: r.account_route,
            pinned_account_id: r.pinned_account_id,
            rotate_accounts: r.rotate_accounts,
            rotation_strategy: match r.rotation_strategy.as_str() {
                "in_order" => RotationStrategy::InOrder,
                "weekly_balance" => RotationStrategy::WeeklyBalance,
                _ => return Err(DbError::InvalidEnum(r.rotation_strategy)),
            },
            continued_from: r.continued_from,
            workspace_thread_id: r.workspace_thread_id,
            active_request_id: r.active_request_id,
            objective: r.objective,
            decisions: r.decisions,
            progress: r.progress,
            open_questions: r.open_questions,
            next_actions: r.next_actions,
            task_budget: parse_task_budget(r.task_budget)?,
            sort_order: r.sort_order,
            created_at: r.created_at,
            updated_at: r.updated_at,
        })
    }
}

fn parse_compute_provider(value: Option<String>) -> Result<Option<ComputeProviderKind>, DbError> {
    value
        .map(|s| ComputeProviderKind::parse(&s).ok_or_else(|| DbError::InvalidEnum(s.clone())))
        .transpose()
}

fn parse_model_target(value: Option<String>) -> Result<Option<ModelTargetKind>, DbError> {
    value
        .map(|s| ModelTargetKind::parse(&s).ok_or_else(|| DbError::InvalidEnum(s.clone())))
        .transpose()
}

fn parse_task_budget(value: String) -> Result<TaskBudget, DbError> {
    let raw: serde_json::Value =
        serde_json::from_str(&value).map_err(|err| DbError::Serde(err.to_string()))?;
    // Older local databases may still contain the experimental Claude
    // percentage shape. Claude subscription windows are not a reliable host
    // contract, so safely migrate that legacy setting to no limit.
    if raw.get("mode").and_then(serde_json::Value::as_str) == Some("claude_percent") {
        return Ok(TaskBudget::Unlimited);
    }
    serde_json::from_value(raw).map_err(|err| DbError::Serde(err.to_string()))
}

const SELECT: &str = "SELECT id, project_id, group_id, title, status, active_agent, preferred_agent, \
    permission, execution_backend, force_managed_workspace, model, reasoning, local_provider, local_base_url, \
    model_target, compute_lease_id, compute_provider, estimated_compute_cost_usd, fallback_model_target, \
    original_agent, fallback_agent, original_model, fallback_model, original_reasoning, fallback_reasoning, original_local_provider, \
    fallback_local_provider, original_local_base_url, fallback_local_base_url, \
    switch_back_pending, limit_reset_at, switch_back, handoff_state, provider_account_id, pinned_account_id, account_route, rotate_accounts, rotation_strategy, continued_from, workspace_thread_id, objective, decisions, \
    progress, open_questions, next_actions, active_request_id, task_budget, sort_order, created_at, updated_at FROM agent_threads";

pub async fn create(pool: &SqlitePool, input: NewAgentThread) -> Result<AgentThread, DbError> {
    let ts = now();
    if let Some(task_budget) = input.task_budget.as_ref() {
        task_budget.validate().map_err(DbError::Serde)?;
    }
    let thread = AgentThread {
        id: new_id(),
        project_id: input.project_id,
        group_id: input.group_id,
        title: input.title,
        status: TaskStatus::Draft,
        active_agent: input.preferred_agent,
        preferred_agent: input.preferred_agent,
        permission: input
            .permission
            .unwrap_or_else(|| "workspace_write".to_string()),
        execution_backend: input.execution_backend.unwrap_or_default(),
        force_managed_workspace: input.force_managed_workspace,
        model: input.model,
        reasoning: input.reasoning,
        local_provider: input.local_provider,
        local_base_url: input.local_base_url,
        model_target: input.model_target.unwrap_or_else(|| {
            if input.local_provider.is_some() {
                ModelTargetKind::LocalProvider
            } else {
                ModelTargetKind::FrontierDefault
            }
        }),
        compute_lease_id: input.compute_lease_id,
        compute_provider: input.compute_provider,
        estimated_compute_cost_usd: input.estimated_compute_cost_usd,
        fallback_model_target: input.fallback_model_target,
        original_agent: None,
        fallback_agent: None,
        original_model: None,
        fallback_model: None,
        original_reasoning: None,
        fallback_reasoning: None,
        original_local_provider: None,
        fallback_local_provider: None,
        original_local_base_url: None,
        fallback_local_base_url: None,
        switch_back_pending: false,
        limit_reset_at: None,
        switch_back: true,
        handoff_state: "none".to_string(),
        provider_account_id: None,
        account_route: input.account_route.filter(|s| !s.is_empty()),
        pinned_account_id: input.pinned_account_id.filter(|id| !id.is_empty()),
        rotate_accounts: input.rotate_accounts,
        rotation_strategy: input.rotation_strategy,
        continued_from: None,
        workspace_thread_id: None,
        active_request_id: None,
        objective: input.objective.unwrap_or_default(),
        decisions: String::new(),
        progress: String::new(),
        open_questions: String::new(),
        next_actions: String::new(),
        task_budget: input.task_budget.unwrap_or_default(),
        sort_order: input.sort_order.unwrap_or(0),
        created_at: ts,
        updated_at: ts,
    };

    insert(&mut *pool.acquire().await?, &thread, input.auto_title).await?;
    Ok(thread)
}

async fn insert(
    conn: &mut sqlx::SqliteConnection,
    thread: &AgentThread,
    title_pending: bool,
) -> Result<(), DbError> {
    sqlx::query(
        "INSERT INTO agent_threads (id, project_id, group_id, title, title_pending, status, active_agent, preferred_agent, \
         permission, execution_backend, force_managed_workspace, model, reasoning, local_provider, local_base_url, \
         model_target, compute_lease_id, compute_provider, estimated_compute_cost_usd, fallback_model_target, \
         original_agent, fallback_agent, original_model, fallback_model, original_reasoning, fallback_reasoning, original_local_provider, \
         fallback_local_provider, original_local_base_url, fallback_local_base_url, \
         switch_back_pending, limit_reset_at, switch_back, handoff_state, pinned_account_id, account_route, rotate_accounts, rotation_strategy, continued_from, workspace_thread_id, objective, decisions, \
         progress, open_questions, next_actions, active_request_id, task_budget, sort_order, created_at, updated_at) \
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&thread.id)
    .bind(&thread.project_id)
    .bind(&thread.group_id)
    .bind(&thread.title)
    .bind(title_pending)
    .bind(thread.status.as_str())
    .bind(thread.active_agent.map(|a| a.as_str()))
    .bind(thread.preferred_agent.map(|a| a.as_str()))
    .bind(&thread.permission)
    .bind(thread.execution_backend.as_str())
    .bind(thread.force_managed_workspace)
    .bind(&thread.model)
    .bind(&thread.reasoning)
    .bind(thread.local_provider.map(|provider| provider.as_str()))
    .bind(&thread.local_base_url)
    .bind(thread.model_target.as_str())
    .bind(&thread.compute_lease_id)
    .bind(thread.compute_provider.map(|provider| provider.as_str()))
    .bind(thread.estimated_compute_cost_usd)
    .bind(thread.fallback_model_target.map(|target| target.as_str()))
    .bind(thread.original_agent.map(|a| a.as_str()))
    .bind(thread.fallback_agent.map(|a| a.as_str()))
    .bind(&thread.original_model)
    .bind(&thread.fallback_model)
    .bind(&thread.original_reasoning)
    .bind(&thread.fallback_reasoning)
    .bind(thread.original_local_provider.map(|provider| provider.as_str()))
    .bind(thread.fallback_local_provider.map(|provider| provider.as_str()))
    .bind(&thread.original_local_base_url)
    .bind(&thread.fallback_local_base_url)
    .bind(thread.switch_back_pending)
    .bind(thread.limit_reset_at)
    .bind(thread.switch_back)
    .bind(&thread.handoff_state)
    .bind(&thread.pinned_account_id)
    .bind(&thread.account_route)
    .bind(thread.rotate_accounts)
    .bind(thread.rotation_strategy.as_str())
    .bind(&thread.continued_from)
    .bind(&thread.workspace_thread_id)
    .bind(&thread.objective)
    .bind(&thread.decisions)
    .bind(&thread.progress)
    .bind(&thread.open_questions)
    .bind(&thread.next_actions)
    .bind(&thread.active_request_id)
    .bind(serde_json::to_string(&thread.task_budget).map_err(|err| DbError::Serde(err.to_string()))?)
    .bind(thread.sort_order)
    .bind(thread.created_at)
    .bind(thread.updated_at)
    .execute(conn)
    .await?;
    Ok(())
}

pub async fn account_cooldowns(
    pool: &SqlitePool,
    workspace_id: &str,
    failed: Option<&str>,
) -> Result<Vec<(String, DateTime<Utc>)>, DbError> {
    let now = now();
    if let Some(id) = failed {
        sqlx::query("DELETE FROM chat_account_retries WHERE retry_at <= ?")
            .bind(now)
            .execute(pool)
            .await?;
        sqlx::query("INSERT OR REPLACE INTO chat_account_retries (workspace_id, account_id, retry_at) VALUES (?, ?, ?)")
            .bind(workspace_id).bind(id).bind(now + chrono::Duration::minutes(1)).execute(pool).await?;
    }
    Ok(sqlx::query_as("SELECT account_id, retry_at FROM chat_account_retries WHERE workspace_id = ? AND retry_at > ?")
        .bind(workspace_id).bind(now).fetch_all(pool).await?)
}

/// Transfer ownership in one transaction. Never copy old events or CLI session ids.
pub async fn continue_chat(
    pool: &SqlitePool,
    previous: &AgentThread,
    next: &mut AgentThread,
) -> Result<bool, DbError> {
    let mut tx = pool.begin().await?;
    // The title may have changed while selecting an account. Take the live
    // value under the same write lock that transfers the pending work.
    let previous_row: Option<(String, bool)> = sqlx::query_as(
        "UPDATE agent_threads SET status = 'paused', handoff_state = 'continued', \
            limit_reset_at = NULL, updated_at = ? WHERE id = ? AND rotate_accounts = 1 \
            AND handoff_state != 'continued' AND status = ? AND rotation_strategy = ? AND account_route IS ? \
            RETURNING title, coalesce(title_pending, 0)",
    )
    .bind(now())
    .bind(&previous.id)
    .bind(previous.status.as_str())
    .bind(previous.rotation_strategy.as_str()).bind(&previous.account_route)
    .fetch_optional(&mut *tx)
    .await?;
    let Some((title, pending)) = previous_row else {
        tx.rollback().await?;
        return Ok(false);
    };
    next.title = super::chat_title::continuation(&title, previous.continued_from.is_some());
    insert(&mut tx, next, pending).await?;
    // The timer and its budget belong exclusively to the current part.
    sqlx::query("UPDATE settings SET key = ? WHERE key = ?")
        .bind(format!("autopilot:{}", next.id))
        .bind(format!("autopilot:{}", previous.id))
        .execute(&mut *tx)
        .await?;
    sqlx::query("UPDATE agent_thread_repos SET thread_id = ? WHERE thread_id = ?")
        .bind(&next.id)
        .bind(&previous.id)
        .execute(&mut *tx)
        .await?;
    sqlx::query("UPDATE chat_queues SET thread_id = ? WHERE thread_id = ?")
        .bind(&next.id)
        .bind(&previous.id)
        .execute(&mut *tx)
        .await?;
    sqlx::query("UPDATE queued_turns SET thread_id = ?, echo_user_message = 1 WHERE thread_id = ?")
        .bind(&next.id)
        .bind(&previous.id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(true)
}

pub async fn list(
    pool: &SqlitePool,
    project_id: Option<&str>,
) -> Result<Vec<AgentThread>, DbError> {
    let rows = match project_id {
        Some(project_id) => {
            sqlx::query_as::<_, AgentThreadRow>(&format!(
                "{SELECT} WHERE project_id = ? ORDER BY group_id IS NULL, group_id, sort_order ASC, updated_at DESC"
            ))
            .bind(project_id)
            .fetch_all(pool)
            .await?
        }
        None => {
            sqlx::query_as::<_, AgentThreadRow>(&format!(
                "{SELECT} ORDER BY group_id IS NULL, group_id, sort_order ASC, updated_at DESC"
            ))
                .fetch_all(pool)
                .await?
        }
    };
    rows.into_iter().map(AgentThread::try_from).collect()
}

pub async fn list_for_status(
    pool: &SqlitePool,
    status: TaskStatus,
    limit: i64,
) -> Result<Vec<AgentThread>, DbError> {
    let rows = sqlx::query_as::<_, AgentThreadRow>(&format!(
        "{SELECT} WHERE status = ? ORDER BY updated_at ASC LIMIT ?"
    ))
    .bind(status.as_str())
    .bind(limit)
    .fetch_all(pool)
    .await?;
    rows.into_iter().map(AgentThread::try_from).collect()
}

pub async fn get(pool: &SqlitePool, id: &str) -> Result<Option<AgentThread>, DbError> {
    let row = sqlx::query_as::<_, AgentThreadRow>(&format!("{SELECT} WHERE id = ?"))
        .bind(id)
        .fetch_optional(pool)
        .await?;
    row.map(AgentThread::try_from).transpose()
}

pub async fn update(
    pool: &SqlitePool,
    id: &str,
    patch: AgentThreadUpdate,
) -> Result<AgentThread, DbError> {
    // A rename during a run must not write back a stale status or reorder history.
    if let Some(title) = &patch.title {
        let rename = AgentThreadUpdate {
            title: Some(title.clone()),
            ..Default::default()
        };
        if patch == rename {
            let mut tx = pool.begin().await?;
            super::chat_title::rename(&mut tx, id, title).await?;
            tx.commit().await?;
            return get(pool, id).await?.ok_or(DbError::NotFound);
        }
    }
    let mut thread = get(pool, id).await?.ok_or(DbError::NotFound)?;
    if let Some(status) = patch.status {
        thread.status = status;
    }
    if patch.active_agent.is_some() {
        thread.active_agent = patch.active_agent;
    }
    if let Some(group_id) = patch.group_id {
        thread.group_id = if group_id.is_empty() {
            None
        } else {
            Some(group_id)
        };
    }
    if let Some(rotate) = patch.rotate_accounts {
        thread.rotate_accounts = Some(rotate);
    }
    if let Some(id) = patch.pinned_account_id {
        thread.pinned_account_id = (!id.is_empty()).then_some(id);
    }
    if patch.preferred_agent.is_some() {
        thread.preferred_agent = patch.preferred_agent;
    }
    if let Some(permission) = patch.permission {
        thread.permission = permission;
    }
    if let Some(execution_backend) = patch.execution_backend {
        thread.execution_backend = execution_backend;
    }
    if let Some(model) = patch.model {
        thread.model = if model.is_empty() { None } else { Some(model) };
    }
    if let Some(reasoning) = patch.reasoning {
        thread.reasoning = if reasoning.is_empty() {
            None
        } else {
            Some(reasoning)
        };
    }
    if patch.local_provider.is_some() {
        thread.local_provider = patch.local_provider;
    }
    if let Some(local_base_url) = patch.local_base_url {
        thread.local_base_url = if local_base_url.is_empty() {
            None
        } else {
            Some(local_base_url)
        };
    }
    if let Some(model_target) = patch.model_target {
        thread.model_target = model_target;
    }
    if let Some(compute_lease_id) = patch.compute_lease_id {
        thread.compute_lease_id = if compute_lease_id.is_empty() {
            None
        } else {
            Some(compute_lease_id)
        };
    }
    if patch.compute_provider.is_some() {
        thread.compute_provider = patch.compute_provider;
    }
    if patch.estimated_compute_cost_usd.is_some() {
        thread.estimated_compute_cost_usd = patch.estimated_compute_cost_usd;
    }
    if patch.fallback_model_target.is_some() {
        thread.fallback_model_target = patch.fallback_model_target;
    }
    if let Some(objective) = patch.objective {
        thread.objective = objective;
    }
    if let Some(decisions) = patch.decisions {
        thread.decisions = decisions;
    }
    if let Some(progress) = patch.progress {
        thread.progress = progress;
    }
    if let Some(open_questions) = patch.open_questions {
        thread.open_questions = open_questions;
    }
    if let Some(next_actions) = patch.next_actions {
        thread.next_actions = next_actions;
    }
    if let Some(task_budget) = patch.task_budget {
        task_budget.validate().map_err(DbError::Serde)?;
        thread.task_budget = task_budget;
    }
    save_inner(
        pool,
        &thread,
        patch.title.as_deref(),
        patch.rotate_accounts.is_some(),
        patch.rotation_strategy,
        patch.account_route.as_deref(),
    )
    .await
}

pub async fn save(pool: &SqlitePool, thread: &AgentThread) -> Result<AgentThread, DbError> {
    save_inner(pool, thread, None, false, None, None).await
}

async fn save_inner(
    pool: &SqlitePool,
    thread: &AgentThread,
    rename: Option<&str>,
    change_rotation: bool,
    strategy: Option<RotationStrategy>,
    route: Option<&str>,
) -> Result<AgentThread, DbError> {
    let updated_at = now();
    let update = sqlx::query(
        "UPDATE agent_threads SET status = ?, active_agent = ?, preferred_agent = ?, \
         group_id = ?, \
         permission = ?, execution_backend = ?, model = ?, reasoning = ?, local_provider = ?, \
         local_base_url = ?, model_target = ?, compute_lease_id = ?, compute_provider = ?, \
         estimated_compute_cost_usd = ?, fallback_model_target = ?, \
         original_agent = ?, fallback_agent = ?, original_model = ?, \
         fallback_model = ?, original_reasoning = ?, fallback_reasoning = ?, original_local_provider = ?, fallback_local_provider = ?, \
         original_local_base_url = ?, fallback_local_base_url = ?, switch_back_pending = ?, \
         limit_reset_at = ?, switch_back = ?, handoff_state = ?, provider_account_id = ?, pinned_account_id = ?, account_route = CASE WHEN ? IS NULL THEN account_route ELSE nullif(?, '') END, rotate_accounts = CASE WHEN ? THEN ? ELSE coalesce(rotate_accounts, ?) END, \
         rotation_strategy = coalesce(?, rotation_strategy), objective = ?, decisions = ?, \
         progress = ?, open_questions = ?, next_actions = ?, active_request_id = ?, task_budget = ?, sort_order = ?, updated_at = ? WHERE id = ? AND (handoff_state != 'continued' OR ? = 'continued')",
    )
    .bind(thread.status.as_str())
    .bind(thread.active_agent.map(|a| a.as_str()))
    .bind(thread.preferred_agent.map(|a| a.as_str()))
    .bind(&thread.group_id)
    .bind(&thread.permission)
    .bind(thread.execution_backend.as_str())
    .bind(&thread.model)
    .bind(&thread.reasoning)
    .bind(thread.local_provider.map(|provider| provider.as_str()))
    .bind(&thread.local_base_url)
    .bind(thread.model_target.as_str())
    .bind(&thread.compute_lease_id)
    .bind(thread.compute_provider.map(|provider| provider.as_str()))
    .bind(thread.estimated_compute_cost_usd)
    .bind(thread.fallback_model_target.map(|target| target.as_str()))
    .bind(thread.original_agent.map(|a| a.as_str()))
    .bind(thread.fallback_agent.map(|a| a.as_str()))
    .bind(&thread.original_model)
    .bind(&thread.fallback_model)
    .bind(&thread.original_reasoning)
    .bind(&thread.fallback_reasoning)
    .bind(
        thread
            .original_local_provider
            .map(|provider| provider.as_str()),
    )
    .bind(
        thread
            .fallback_local_provider
            .map(|provider| provider.as_str()),
    )
    .bind(&thread.original_local_base_url)
    .bind(&thread.fallback_local_base_url)
    .bind(thread.switch_back_pending)
    .bind(thread.limit_reset_at)
    .bind(thread.switch_back)
    .bind(&thread.handoff_state)
    .bind(&thread.provider_account_id)
    .bind(&thread.pinned_account_id)
    .bind(route).bind(route).bind(change_rotation)
    .bind(thread.rotate_accounts)
    .bind(thread.rotate_accounts)
    .bind(strategy.map(RotationStrategy::as_str))
    .bind(&thread.objective)
    .bind(&thread.decisions)
    .bind(&thread.progress)
    .bind(&thread.open_questions)
    .bind(&thread.next_actions)
    .bind(&thread.active_request_id)
    .bind(serde_json::to_string(&thread.task_budget).map_err(|err| DbError::Serde(err.to_string()))?)
    .bind(thread.sort_order)
    .bind(updated_at)
    .bind(&thread.id)
    .bind(&thread.handoff_state);
    if let Some(title) = rename {
        let mut tx = pool.begin().await?;
        update.execute(&mut *tx).await?;
        super::chat_title::rename(&mut tx, &thread.id, title).await?;
        tx.commit().await?;
    } else {
        update.execute(pool).await?;
    }
    get(pool, &thread.id).await?.ok_or(DbError::NotFound)
}

pub async fn assign_group(
    pool: &SqlitePool,
    thread_id: &str,
    group_id: Option<&str>,
) -> Result<AgentThread, DbError> {
    sqlx::query("UPDATE agent_threads SET group_id = ?, updated_at = ? WHERE id = ?")
        .bind(group_id)
        .bind(now())
        .bind(thread_id)
        .execute(pool)
        .await?;
    get(pool, thread_id).await?.ok_or(DbError::NotFound)
}

pub async fn create_group(
    pool: &SqlitePool,
    input: NewWorkbenchSessionGroup,
) -> Result<WorkbenchSessionGroup, DbError> {
    let ts = now();
    let group = WorkbenchSessionGroup {
        id: new_id(),
        project_id: input.project_id,
        name: input.name,
        color: input.color.unwrap_or_else(|| "teal".into()),
        collapsed: false,
        sort_order: input.sort_order.unwrap_or(0),
        created_at: ts,
        updated_at: ts,
    };
    sqlx::query(
        "INSERT INTO workbench_session_groups \
         (id, project_id, name, color, collapsed, sort_order, created_at, updated_at) \
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&group.id)
    .bind(&group.project_id)
    .bind(&group.name)
    .bind(&group.color)
    .bind(group.collapsed)
    .bind(group.sort_order)
    .bind(group.created_at)
    .bind(group.updated_at)
    .execute(pool)
    .await?;
    Ok(group)
}

pub async fn list_groups(
    pool: &SqlitePool,
    project_id: Option<&str>,
) -> Result<Vec<WorkbenchSessionGroup>, DbError> {
    let rows = match project_id {
        Some(project_id) => {
            sqlx::query_as::<_, WorkbenchSessionGroupRow>(
                "SELECT id, project_id, name, color, collapsed, sort_order, created_at, updated_at \
                 FROM workbench_session_groups WHERE project_id = ? ORDER BY sort_order ASC, name ASC",
            )
            .bind(project_id)
            .fetch_all(pool)
            .await?
        }
        None => {
            sqlx::query_as::<_, WorkbenchSessionGroupRow>(
                "SELECT id, project_id, name, color, collapsed, sort_order, created_at, updated_at \
                 FROM workbench_session_groups ORDER BY sort_order ASC, name ASC",
            )
            .fetch_all(pool)
            .await?
        }
    };
    Ok(rows.into_iter().map(WorkbenchSessionGroup::from).collect())
}

pub async fn update_group(
    pool: &SqlitePool,
    id: &str,
    patch: WorkbenchSessionGroupUpdate,
) -> Result<WorkbenchSessionGroup, DbError> {
    let mut group = sqlx::query_as::<_, WorkbenchSessionGroupRow>(
        "SELECT id, project_id, name, color, collapsed, sort_order, created_at, updated_at \
         FROM workbench_session_groups WHERE id = ?",
    )
    .bind(id)
    .fetch_optional(pool)
    .await?
    .map(WorkbenchSessionGroup::from)
    .ok_or(DbError::NotFound)?;

    if let Some(name) = patch.name {
        group.name = name;
    }
    if let Some(color) = patch.color {
        group.color = color;
    }
    if let Some(collapsed) = patch.collapsed {
        group.collapsed = collapsed;
    }
    if let Some(sort_order) = patch.sort_order {
        group.sort_order = sort_order;
    }
    group.updated_at = now();

    sqlx::query(
        "UPDATE workbench_session_groups SET name = ?, color = ?, collapsed = ?, sort_order = ?, \
         updated_at = ? WHERE id = ?",
    )
    .bind(&group.name)
    .bind(&group.color)
    .bind(group.collapsed)
    .bind(group.sort_order)
    .bind(group.updated_at)
    .bind(&group.id)
    .execute(pool)
    .await?;

    Ok(group)
}

pub async fn delete_group(pool: &SqlitePool, id: &str) -> Result<(), DbError> {
    sqlx::query("UPDATE agent_threads SET group_id = NULL, updated_at = ? WHERE group_id = ?")
        .bind(now())
        .bind(id)
        .execute(pool)
        .await?;
    sqlx::query("DELETE FROM workbench_session_groups WHERE id = ?")
        .bind(id)
        .execute(pool)
        .await?;
    Ok(())
}

/// Stores a user-chosen order: each listed thread gets its position (1-based).
/// Threads not listed keep order 0, so new threads stay at the top.
pub async fn set_order(pool: &SqlitePool, ordered_ids: &[String]) -> Result<(), DbError> {
    let mut tx = pool.begin().await?;
    for (index, id) in ordered_ids.iter().enumerate() {
        sqlx::query("UPDATE agent_threads SET sort_order = ? WHERE id = ?")
            .bind(index as i64 + 1)
            .bind(id)
            .execute(&mut *tx)
            .await?;
    }
    tx.commit().await?;
    Ok(())
}

/// Compare the complete branch with the confirmation, including a missing
/// workspace root and old rows that only have a predecessor. UNION bounds cycles.
pub async fn matches_branch(
    pool: &SqlitePool,
    head: &str,
    confirmed: &[String],
) -> Result<bool, DbError> {
    branch_matches(&mut *pool.acquire().await?, head, confirmed).await
}

async fn branch_matches(
    conn: &mut sqlx::SqliteConnection,
    head: &str,
    confirmed: &[String],
) -> Result<bool, DbError> {
    let mut ids: Vec<String> = sqlx::query_scalar(
        "WITH RECURSIVE parts AS (
           SELECT id, coalesce(workspace_thread_id, continued_from, id) AS parent
           FROM agent_threads WHERE project_id IS (SELECT project_id FROM agent_threads WHERE id=?1)
         ), branch(id) AS (
           SELECT id FROM parts WHERE id=?1
           UNION SELECT p.parent FROM parts p JOIN branch b ON p.id=b.id
           UNION SELECT p.id FROM parts p JOIN branch b ON p.parent=b.id
         )
         SELECT p.id FROM parts p JOIN branch b ON p.id=b.id
         WHERE NOT EXISTS (SELECT 1 FROM agent_threads s JOIN branch x ON x.id=s.id
           WHERE s.id!=?1 AND (s.handoff_state!='continued' OR s.continued_from=?1))",
    )
    .bind(head)
    .fetch_all(conn)
    .await?;
    ids.sort_unstable();
    Ok(ids.len() > 1 && ids == confirmed)
}

pub async fn delete_branch(
    pool: &SqlitePool,
    head: &str,
    confirmed: &[String],
) -> Result<bool, DbError> {
    let mut tx = pool.begin().await?;
    if !branch_matches(&mut tx, head, confirmed).await? {
        return Ok(false);
    }
    for id in confirmed {
        sqlx::query("DELETE FROM settings WHERE key = ?")
            .bind(format!("autopilot:{id}"))
            .execute(&mut *tx)
            .await?;
        sqlx::query("DELETE FROM agent_threads WHERE id = ?")
            .bind(id)
            .execute(&mut *tx)
            .await?;
    }
    tx.commit().await?;
    Ok(true)
}

pub async fn delete(pool: &SqlitePool, id: &str) -> Result<(), DbError> {
    sqlx::query("DELETE FROM agent_threads WHERE id = ?")
        .bind(id)
        .execute(pool)
        .await?;
    Ok(())
}

pub async fn pause_orphaned_running(pool: &SqlitePool) -> Result<u64, DbError> {
    let res =
        sqlx::query(
            "UPDATE agent_threads SET status = CASE WHEN status = 'awaiting_approval' THEN 'paused' ELSE ? END, handoff_state = ?, updated_at = ? WHERE status IN ('running', 'awaiting_approval')",
        )
            .bind(TaskStatus::Queued.as_str())
            .bind("process_restarted")
            .bind(now())
            .execute(pool)
            .await?;
    Ok(res.rows_affected())
}
