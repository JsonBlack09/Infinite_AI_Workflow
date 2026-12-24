import type { AgentThread, SessionGroup } from "./types";

import { sessionBranches } from "../../src/sessionBranches";
export { sessionBranches, type SessionBranch } from "../../src/sessionBranches";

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
