import { getLanguage, t } from "./i18n";

export const groupModes = ["weekly_balance", "in_order", "off"] as const;
export type GroupMode = typeof groupModes[number];
export const validMode = (mode: unknown): mode is GroupMode => groupModes.some(m => mode === m);
export interface AccountGroup {
  id: string;
  name: string;
  accounts: string[];
  reserve: "none" | "free" | "other" | "shared";
  strategy?: GroupMode;
  reserve_account_id?: string;
  reserve_group_id?: string;
  lend: boolean;
  advanced?: boolean;
  allow_multiple?: boolean;
  allow_parallel?: boolean;
  own_first?: boolean;
}

// Older groups have no mode flag. Keep their original permissions and defaults.
export function groupRules(g: AccountGroup) {
  const advanced = g.advanced !== false;
  const lend = !advanced || g.lend;
  const multiple = !advanced || (g.allow_multiple ?? !!g.allow_parallel);
  return { advanced, lend, multiple, parallel: !advanced || (multiple && !!g.allow_parallel),
    priority: advanced && lend && g.own_first !== false };
}

export function changesQueueTarget(thread: { account_route?: string | null; pinned_account_id?: string | null },
  route?: string, pin?: string | null) {
  return (route !== undefined && route !== (thread.account_route ?? "")) ||
    (!!pin && pin !== thread.pinned_account_id);
}

// Always move in saved rotation order, independently of any table sorting.
export function moveGroupAccount(groups: AccountGroup[], account: string, destination?: string) {
  if (destination && !groups.some(g => g.id === destination)) return groups;
  return groups.map(g => {
    const member = g.accounts.includes(account);
    if (g.id === destination) return member ? g : { ...g, accounts: [...g.accounts, account] };
    return member ? { ...g, accounts: g.accounts.filter(id => id !== account) } : g;
  });
}

// Deletion is confirmed separately from saving the rest of the form.
export function removeGroup(before: AccountGroup[], after: AccountGroup[], id: string) {
  const saved = before.filter(g => g.id !== id);
  const drafts = after.filter(g => g.id !== id);
  return {
    persist: saved.length !== before.length,
    saved,
    edit: JSON.stringify(saved) === JSON.stringify(drafts) ? undefined : { before: saved, after: drafts },
  };
}

export function accountGroups(value: unknown, accounts: { id: string }[]): AccountGroup[] {
  const invalid = () => new Error(t("Invalid session groups."));
  if (!Array.isArray(value)) throw invalid();
  const ids = new Set<string>(), names = new Set<string>();
  const free = new Set(accounts.map(a => a.id));
  return value.map(g => {
    if (!g || typeof g.id !== "string" || !/^[\w-]{8,128}$/.test(g.id) || ids.has(g.id)
      || typeof g.name !== "string" || !g.name.trim() || /[\x00-\x1f\x7f]/.test(g.name) || g.name.length > 60 || names.has(g.name.trim().toLowerCase())
      || !Array.isArray(g.accounts) || !g.accounts.every((a: string) => free.delete(a))
      || (g.strategy !== undefined && !validMode(g.strategy))
      || [g.reserve_account_id, g.reserve_group_id].some(id => id !== undefined && (typeof id !== "string" || !/^[\w-]{8,128}$/.test(id)))
      || [g.advanced, g.allow_multiple, g.allow_parallel, g.own_first].some(flag => flag !== undefined && typeof flag !== "boolean")
      || g.reserve_group_id === g.id
      || !["none", "free", "other", "shared"].includes(g.reserve) || typeof g.lend !== "boolean") throw invalid();
    ids.add(g.id);
    names.add(g.name.trim().toLowerCase());
    return { id: g.id, name: g.name.trim(), accounts: [...g.accounts], reserve: g.reserve, lend: g.lend,
      ...(g.advanced !== undefined && { advanced: g.advanced }),
      ...(g.allow_multiple !== undefined && { allow_multiple: g.allow_multiple }),
      ...(g.allow_parallel !== undefined && { allow_parallel: g.allow_parallel }),
      ...(g.own_first !== undefined && { own_first: g.own_first }),
      ...(g.strategy && { strategy: g.strategy }),
      ...(g.reserve_account_id && { reserve_account_id: g.reserve_account_id }),
      ...(g.reserve_group_id && { reserve_group_id: g.reserve_group_id }) };
  });
}

const labels = {
  groups: ["Groups", "Группы"],
  group: ["Account group", "Группа аккаунтов"],
  add: ["New group", "Новая группа"],
  members: ["Add account", "Добавить аккаунт"],
  reserve: ["When the group reaches its limits", "При исчерпании лимитов группы"],
  none: ["Wait for reset", "Дождаться сброса"],
  free: ["Use an ungrouped account", "Использовать аккаунт без группы"],
  other: ["Use another group", "Использовать другую группу"],
  shared: ["Use any available account", "Использовать любой доступный аккаунт"],
  lend: ["Allow other groups to use this group’s accounts", "Разрешить другим группам использовать аккаунты этой группы"],
  sharing: ["Account sharing", "Общий доступ к аккаунтам"],
  ungrouped: ["Ungrouped", "Без группы"],
  allFree: ["All ungrouped accounts", "Все аккаунты без группы"],
  allOther: ["All shared groups", "Все группы с общим доступом"],
  unavailable: ["Selection unavailable", "Выбранный источник недоступен"],
  noFree: ["No ungrouped accounts.", "Нет аккаунтов без группы."],
  noOther: ["Enable sharing in another group.", "Включите общий доступ в другой группе."],
  lost: ["Select another source. Automatic switching is paused.", "Выберите другой источник. Переход на выбранный источник недоступен."],
  waitHelp: ["The chat will wait for a reset in this group.", "Чат дождётся сброса лимита в этой группе."],
  freeHelp: ["Accounts in groups are excluded.", "Аккаунты из других групп не участвуют."],
  pinHelp: ["Only the selected account will be used.", "Будет использоваться только выбранный аккаунт."],
  otherHelp: ["The chat waits if the selected group has no available accounts.", "Чат подождёт, если в выбранной группе нет доступных аккаунтов."],
  allHelp: ["Only groups with sharing enabled are included.", "Участвуют только группы с общим доступом."],
  sharedHelp: ["Includes ungrouped accounts and shared groups.", "Участвуют аккаунты без группы и из групп с общим доступом."],
  strategy: ["How the account is selected", "Как выбирается аккаунт"],
  rotation: ["Rotation", "Ротация"],
  findMember: ["Find an account", "Найти аккаунт"],
  rename: ["Rename group", "Переименовать группу"],
  priority: ["Prioritize this group’s tasks", "Сначала задачи этой группы"],
  advanced: ["Advanced settings", "Расширенные настройки"],
  on: ["On", "Вкл."],
  offShort: ["Off", "Выкл."],
  multiple: ["Allow multiple tasks on one account", "Разрешить несколько задач на одном аккаунте"],
  parallel: ["Allow tasks to run in parallel", "Разрешить параллельное выполнение задач"],
  closed: ["Sharing disabled", "Общий доступ запрещён"],
  noQuota: ["Limits reached", "Лимиты исчерпаны"],
  busyParallel: ["All busy, can take more tasks", "Все заняты, можно принять ещё задачу"],
  busyQueue: ["All busy, new tasks will queue", "Все заняты, новые задачи в очередь"],
  queuedAccount: ["Queued on account", "В очереди на аккаунте"],
  inQueue: ["Queue", "В очередь"],
  queueTarget: ["The queue still uses the previous selection. Your draft is saved. Switch back or send it after the task finishes.", "Очередь использует прежний выбор. Текст остался в черновике. Верните прежний выбор или отправьте текст после завершения задачи."],
  full: ["All available accounts are busy", "Все доступные аккаунты заняты"],
  waitingGroup: ["Waiting for a free account in “{0}” or a quota reset in this group.", "Ждём свободный аккаунт в группе «{0}» или сброса квоты в своей группе."],
  tasks: ["Active tasks", "Задачи в работе"],
  quotaHint: ["Prefer the account with the most weekly quota left.", "При равной загрузке выбирается аккаунт с наибольшим остатком недельной квоты."],
  orderHint: ["Use list order for equally busy accounts.", "При равной загрузке аккаунты выбираются по порядку в списке."],
  rotate: ["Auto-switching", "Автопереключение"],
  off: ["Off", "Выключено"],
  disabled: ["Auto-switching is off", "Автопереключение выключено"],
  weekly_balance: ["Most weekly quota left", "По квоте"],
  in_order: ["In order", "По порядку"],
  search: ["Find a group or account", "Найти группу или аккаунт"],
  configure: ["Configure", "Настроить"],
  move: ["Move to group", "Переместить в группу"],
  create: ["Create group", "Создать группу"],
  resetColumn: ["Reset", "Сброс"],
  removeMember: ["Remove from group", "Убрать из группы"],
  undo: ["Undo", "Отменить"],
  nextReset: ["Next reset", "Следующий сброс"],
  resetAt: ["Next reset at ", "Следующий сброс в "],
  working: ["Working", "В работе"],
  workers: ["Working accounts", "Аккаунты в работе"],
  chat: ["Chat", "Чат"],
  account: ["Account", "Аккаунт"],
  accounts: ["Accounts", "Аккаунты"],
  plan: ["Plan", "Тариф"],
  hours: ["5h", "5 ч"],
  week: ["Week", "Неделя"],
  limited: ["At limit", "Лимит исчерпан"],
  empty: ["No accounts", "Нет аккаунтов"],
  status: ["Group status", "Статус группы"],
  next: ["Next account", "Следующий аккаунт"],
  available: ["Ready", "Готов"],
  availableCount: ["Available", "Доступно"],
  idle: ["Free", "Свободно"],
  of: ["of", "из"],
  position: ["Queue position", "Место в очереди"],
  busy: ["in use", "в работе"],
  ready: ["free", "свободно"],
  slot: ["Waiting for an idle account", "Ждём свободный аккаунт"],
  bound: ["Unlink chats and folders first", "Сначала отвяжи чаты и папки"],
  apply: ["Account group for the next request", "Группа аккаунтов со следующего запроса"],
  remove: ["Remove this account from its group first", "Сначала убери аккаунт из группы"],
  confirm: ["Confirm deletion", "Подтвердить удаление"],
  reset: ["reset", "сброс"],
  unbound: ["No group restriction", "Без привязки"],
};
export const groupLabel = (key: keyof typeof labels) => labels[key][getLanguage() === "ru" ? 1 : 0];
