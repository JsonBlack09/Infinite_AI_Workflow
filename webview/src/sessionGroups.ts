import type { AgentThread, SessionGroup } from "./types";

export type SessionBranch = { id: string; head: AgentThread; earlier: AgentThread[] };

/** Every part points at the same branch. The workspace id survives deletion of
 * intermediate parts. Older snapshots may only have the predecessor links. */
export function sessionBranches(history: AgentThread[]) {
  const parents = new Map(history.map(thread => [thread.id, thread.workspace_thread_id || thread.continued_from]));
  const roots = new Map<string, string>();
  for (const { id } of history) {
    let root = id;
    if (!parents.get(id) || roots.has(id)) continue;
    const path = new Set<string>();
    while (!roots.has(root) && !path.has(root)) {
      const parent = parents.get(root);
      if (!parent) break;
      path.add(root);
      root = parent;
    }
    root = roots.get(root) ?? root;
    for (const part of path) roots.set(part, root);
  }
  const buckets = new Map<string, AgentThread[]>();
  const predecessors = new Set(history.map(thread => thread.continued_from));
  for (const thread of history) {
    const root = roots.get(thread.id) ?? thread.id;
    const bucket = buckets.get(root);
    if (bucket) bucket.push(thread);
    else buckets.set(root, [thread]);
  }
  const branches = new Map<string, SessionBranch>();
  for (const [id, parts] of buckets) {
    if (parts.length === 1) {
      branches.set(parts[0].id, { id, head: parts[0], earlier: [] });
      continue;
    }
    // Manual sidebar ordering does not determine the order of handoffs.
    // Walk each surviving segment backwards, starting at the live chat.
    const remaining = new Map(parts.map(part => [part.id, part]));
    const ends = parts.filter(part => !predecessors.has(part.id)).sort((a, b) =>
      Number(a.handoff_state === "continued") - Number(b.handoff_state === "continued") ||
      Date.parse(b.created_at) - Date.parse(a.created_at));
    const ordered: AgentThread[] = [];
    for (const end of ends) {
      let part: AgentThread | undefined = end;
      while (part && remaining.delete(part.id)) {
        ordered.push(part);
        part = part.continued_from ? remaining.get(part.continued_from) : undefined;
      }
    }
    // Also keep malformed cycles visible and bounded.
    const [head, ...earlier] = [...ordered, ...remaining.values()];
    const branch = { id, head, earlier };
    for (const part of parts) branches.set(part.id, branch);
  }
  return branches;
}

/** Automatic account switches create new threads. Keep the whole chain in one group. */
export function sessionMembership(history: AgentThread[], groups: SessionGroup[], branches = sessionBranches(history)) {
  if (!groups.length) return { groupOf: () => undefined, assign: () => [] };
  const rootOf = (id: string) => branches.get(id)?.id ?? id;
  const owners = new Map<string, string>();
  for (const group of groups) {
    for (const id of group.threadIds) owners.set(rootOf(id), group.name);
  }
  const groupOf = (id: string) => owners.get(rootOf(id));
  const assign = (threadId: string, name?: string): SessionGroup[] => {
    const root = rootOf(threadId);
    const parts = history.filter(thread => rootOf(thread.id) === root).map(thread => thread.id);
    return groups.map(group => {
      const threadIds = group.threadIds.filter(id => rootOf(id) !== root);
      if (group.name === name) threadIds.push(...parts);
      return { name: group.name, threadIds };
    });
  };
  return { groupOf, assign };
}

/** Keep the local history order within each section, including during search. */
export function sessionSections(
  threads: AgentThread[], groups: SessionGroup[], groupOf: (id: string) => string | undefined,
  collapsed: ReadonlySet<string>, filtering: boolean,
) {
  const buckets = new Map<string | undefined, AgentThread[]>();
  for (const group of groups) buckets.set(group.name, []);
  buckets.set(undefined, []);
  for (const thread of threads) buckets.get(groupOf(thread.id))!.push(thread);
  return Array.from(buckets, ([name, items]) => ({
    name, items, open: !name || filtering || !collapsed.has(name),
  })).filter(section => !filtering || section.items.length);
}
