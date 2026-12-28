# Скрипты Infinite AI Workflow

Команды выполняются из корня репозитория. [Список npm-команд](../package.json)
и [матрица проверок](../docs/development/README.md).

| Скрипт | Назначение |
|---|---|
| [check-manual.mjs](check-manual.mjs) | В Chrome проверяет [сборку Read the Docs](../docs/development/readthedocs.md) с диска или по локальному адресу. Проверяет 612 страниц на 36 языках, ссылки, меню, поиск, иллюстрации и 306 подключений. При проверке сайта обращается к выборке страниц |
| [check-account-picker.mjs](check-account-picker.mjs) | Проверяет [макет групп](../docs/product/account-picker.html) в Chrome через Playwright из `landing`. Для установленного браузера укажи `CHROME_PATH`. Флаг `--screenshots` обновляет снимки меню, `--group-screenshots` обновляет снимки настроек и очереди |
| [check-connections.mjs](check-connections.mjs) | После сборки проверяет в Chrome вкладки настроек, подключения, положение таблицы группы при изменении ширины, переходы по списку и по диагонали к таблице, выравнивание счётчиков, число задач у аккаунтов, выбор группы, сортировку по пяти столбцам, перенос и отмену, формы MCP и страницы вопросов над полем чата. Для истории запросов проверяет оба поля ввода, переносы строк, восстановление черновика и ввод во время подгрузки. Использует Playwright из `landing` и `CHROME_PATH` |
| [check-chat-statistics.mjs](check-chat-statistics.mjs) | После сборки проверяет меню, диаграмму, узкое окно, отсутствие переключателя в статистике и счётчики при изменении настройки. Переключатель в «Общих» проверяет [check-connections.mjs](check-connections.mjs), перенос выбора между проектами — [desktopParity.test.ts](../src/test/desktopParity.test.ts). Для браузерных проверок нужны Playwright из `landing` и `CHROME_PATH` |
| [check_docs.py](check_docs.py) | Проверка выбранных документов, локальных ссылок, индексов, наличия П15–П18 и исключения файла доступов. С `--release` проверяет версию, поля и статус [протокола](../docs/development/verification.md) |
| [test_execution_record.py](test_execution_record.py) | Проверяет допуск полного примера и запрет выпуска при устаревшем, незаполненном или противоречивом протоколе |
| [smoke-daemon.mjs --codex-usage](smoke-daemon.mjs) | Запускает установленный Codex CLI с локальным сервером и изолированной историей. Сверяет два ответа с журналом и обоими режимами статистики. Нужен Node с `node:sqlite` |
| [docs-reference.mjs](docs-reference.mjs) | Обновление [справочника](../docs/REFERENCE.md) через `npm run docs`. Для сверки после компиляции выполни `node scripts/docs-reference.mjs --check` |
| [manifest-locales.mjs](manifest-locales.mjs) | Копирование переводов манифеста при компиляции |
| [prepare-marketplace-capture.mjs](prepare-marketplace-capture.mjs) | Изолированное окружение с демонстрационными данными для скриншотов |
| [build-daemon.mjs](build-daemon.mjs), [copy-daemon.mjs](copy-daemon.mjs), [check-daemon.mjs](check-daemon.mjs) | Сборка, копирование и проверка локальной службы |
| [smoke-daemon.mjs](smoke-daemon.mjs) | Проверка службы и клиента во временном каталоге. С `--api-rotation` использует два временных профиля на сценарий. Проверяет перезапуск, переход после HTTP 429, продолжение правок и доставку запроса из очереди. Сервер работает локально, профили удаляются после каждой проверки |
| [package-target.mjs](package-target.mjs), [check-release.py](check-release.py) | Создание VSIX одной платформы и проверка полного набора |
| [install-local.mjs](install-local.mjs) | `npm run install:local` собирает VSIX, устанавливает его с `--force` и открывает проект. По умолчанию использует `code` из PATH. Проверь редактор или укажи `--editor` |
| [dev-reload.mjs](dev-reload.mjs) | `dev:reload` заменяет файлы найденных установок и запрашивает перезагрузку. `dev:sync` тоже заменяет файлы. Укажи `--install-dir`, чтобы ограничить замену одним каталогом |
| [clean.mjs](clean.mjs) | Удаление каталогов `dist/` и `out/`. Перед очисткой учитывай хранящиеся в них локальные материалы |

Для проверки используй [изолированные каталоги](../docs/development/publishing.md#verifying-a-vsix).
Скрипты установки и синхронизации не создают проверенную резервную копию.
Перед заменой в рабочем профиле выполни [П18](../docs/rules/safety.md#резервная-копия-перед-обновлением).

Отдельные инструкции есть для [JetBrains](../jetbrains/README.md) и [сайта](../landing/README.md).
