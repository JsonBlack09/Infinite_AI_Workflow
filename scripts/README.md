# Скрипты Infinite AI Workflow

Команды выполняются из корня репозитория. [Список npm-команд](../package.json)
и [матрица проверок](../docs/development/README.md).

| Скрипт | Назначение |
|---|---|
| [check-chat-statistics.mjs](check-chat-statistics.mjs) | После сборки проверяет меню, диаграмму, узкое окно и счётчики в Chrome. Использует Playwright из `landing` и `CHROME_PATH` |
| [check_docs.py](check_docs.py) | Проверка ключевых документов, ссылок, индексов, П15, П16 и исключения локального файла доступов. Входит в CI на Linux |
| [docs-reference.mjs](docs-reference.mjs) | Создание справочника или сверка через `--check` |
| [manifest-locales.mjs](manifest-locales.mjs) | Копирование переводов манифеста при компиляции |
| [prepare-marketplace-capture.mjs](prepare-marketplace-capture.mjs) | Изолированное окружение с демонстрационными данными для скриншотов |
| [build-daemon.mjs](build-daemon.mjs), [copy-daemon.mjs](copy-daemon.mjs), [check-daemon.mjs](check-daemon.mjs) | Сборка, копирование и проверка локальной службы |
| [smoke-daemon.mjs](smoke-daemon.mjs) | Проверка службы и клиента во временном каталоге. С `--api-rotation` использует два временных профиля на сценарий. Проверяет перезапуск, переход после HTTP 429, продолжение правок и доставку запроса из очереди. Сервер работает локально, профили удаляются после каждой проверки |
| [package-target.mjs](package-target.mjs), [check-release.py](check-release.py) | Создание VSIX одной платформы и проверка полного набора |
| [clean.mjs](clean.mjs) | Удаление каталогов `dist/` и `out/`. Перед очисткой учитывай хранящиеся в них локальные материалы |

Отдельные инструкции есть для [JetBrains](../jetbrains/README.md) и [сайта](../landing/README.md).
