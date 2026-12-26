# Скрипты Infinite AI Workflow

Команды выполняются из корня репозитория. [Список npm-команд](../package.json)
и [матрица проверок](../docs/development/README.md).

| Скрипт | Назначение |
|---|---|
| [check-chat-statistics.mjs](check-chat-statistics.mjs) | После сборки проверяет меню, диаграмму, узкое окно и счётчики в Chrome. Использует Playwright из `landing` и `CHROME_PATH` |
| [check_docs.py](check_docs.py) | Проверка документов, ссылок, индексов, наличия П15–П18 и исключения файла доступов. С `--release` проверяет версию, поля и статус [протокола](../docs/development/verification.md) |
| [test_execution_record.py](test_execution_record.py) | Проверяет допуск полного примера и запрет выпуска при устаревшем, незаполненном или противоречивом протоколе |
| [smoke-daemon.mjs --codex-usage](smoke-daemon.mjs) | Запускает установленный Codex CLI с локальным сервером и изолированной историей. Сверяет два ответа с журналом и обоими режимами статистики. Нужен Node с `node:sqlite` |
| [docs-reference.mjs](docs-reference.mjs) | Создание справочника или сверка через `--check` |
| [manifest-locales.mjs](manifest-locales.mjs) | Копирование переводов манифеста при компиляции |
| [prepare-marketplace-capture.mjs](prepare-marketplace-capture.mjs) | Изолированное окружение с демонстрационными данными для скриншотов |
| [build-daemon.mjs](build-daemon.mjs), [copy-daemon.mjs](copy-daemon.mjs), [check-daemon.mjs](check-daemon.mjs) | Сборка, копирование и проверка локальной службы |
| [smoke-daemon.mjs](smoke-daemon.mjs) | Проверка службы и клиента во временном каталоге. С `--api-rotation` использует два временных профиля на сценарий. Проверяет перезапуск, переход после HTTP 429, продолжение правок и доставку запроса из очереди. Сервер работает локально, профили удаляются после каждой проверки |
| [package-target.mjs](package-target.mjs), [check-release.py](check-release.py) | Создание VSIX одной платформы и проверка полного набора |
| [clean.mjs](clean.mjs) | Удаление каталогов `dist/` и `out/`. Перед очисткой учитывай хранящиеся в них локальные материалы |

Отдельные инструкции есть для [JetBrains](../jetbrains/README.md) и [сайта](../landing/README.md).
