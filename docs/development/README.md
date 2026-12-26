# Разработка и проверка

[Настройка среды](../../.github/CONTRIBUTING.md) · [Скрипты](../../scripts/README.md) · [Выпуск](publishing.md)

Перед каждой установкой в рабочий профиль, включая `install:local`,
`dev:sync` и `dev:reload`, выполни [П18](../rules/safety.md#резервная-копия-перед-обновлением).
Сценарии установки сами резервную копию не создают.

Из корня репозитория запусти подходящие проверки. Под Windows можно вызывать
`npm.cmd` вместо `npm`. Если локальное окружение проекта находится в соседней
папке `tools`, команда `. ..\tools\env.ps1` подключает его к текущему PowerShell.

| Изменение | Проверка |
|---|---|
| Навигация, правила, журналы | `python scripts/check_docs.py` |
| Расширение и веб-интерфейс | `npm test`, затем `npm run build` |
| Справка по манифесту | `npm run compile`, затем `node scripts/docs-reference.mjs --check` |
| Выбор модели и индикатор | После сборки интерфейса и установки зависимостей сайта запусти `npm run test:model-controls`, `node scripts/check-connections.mjs` и `npm run test:loader` |
| Меню ☰ и лимиты | `node scripts/check-connections.mjs` проверяет состав меню, ссылку поддержки, отсутствие выбора службы в общих настройках, команды переноса, предупреждение для обоих форматов и читаемость недоступных аккаунтов |
| Дерево и завершённый чат с исчерпанной квотой | `node scripts/check-connections.mjs`, `node scripts/smoke-daemon.mjs --api-rotation` и [сценарий в установленном расширении](verification.md) |
| Локальная служба Rust | `cargo test --workspace`. После копирования бинарного файла и сборки клиента запусти `node scripts/smoke-daemon.mjs` |
| Учёт токенов Codex | С установленным `codex` в PATH, Node 22.13+ и собранным клиентом укажи `AM_DAEMON_BINARY` из пакета. Запусти `node scripts/smoke-daemon.mjs --codex-usage`, затем проверь обе суммы в IDE по [П17](../rules/testing.md#проверка-фактического-исполнения) |
| До публикации | Заполни [протокол версии](verification.md) по [П13](../rules/publishing.md) и запусти `python scripts/check_docs.py --release` |
| Ротация профилей API | После `npm run compile` и `cargo build -p am-daemon` задай `AM_DAEMON_BINARY` равным пути к собранной службе и запусти `node scripts/smoke-daemon.mjs --api-rotation`. Нужен доступ к системному хранилищу учётных данных |
| Хост JetBrains | Сборка и `npm run jetbrains:smoke` по [инструкции](../../jetbrains/README.md#build-and-test). Для новой сборки каталога с профилями API запусти `npm run jetbrains:smoke -- --marketplace --api-rotation` |
| Сайт | `npm --prefix landing run smoke:visual` по [инструкции](../../landing/README.md) |

Для проверки содержимого VSIX см. [публикацию](publishing.md#verifying-a-vsix).
Проверки в GitHub Actions перечислены в [ci.yml](../../.github/workflows/ci.yml).
На Linux перед установкой зависимостей запускается проверка документации.
Она сверяет локальные ссылки, наличие правил П15–П18, ищет повторное сужение описания ротации
до пары провайдеров. Содержание и состояние внешних
сервисов сверь вручную по [П15](../rules/files.md#актуальность-документации).
