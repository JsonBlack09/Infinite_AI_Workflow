# Разработка и проверка

[Настройка среды](../../.github/CONTRIBUTING.md) · [Скрипты](../../scripts/README.md) · [Выпуск](publishing.md)

Из корня репозитория запусти подходящие проверки. Под Windows можно вызывать
`npm.cmd` вместо `npm`. Если локальное окружение проекта находится в соседней
папке `tools`, команда `. ..\tools\env.ps1` подключает его к текущему PowerShell.

| Изменение | Проверка |
|---|---|
| Навигация, правила, журналы | `python scripts/check_docs.py` |
| Расширение и веб-интерфейс | `npm test`, затем `npm run build` |
| Справка по манифесту | `npm run compile`, затем `node scripts/docs-reference.mjs --check` |
| Выбор модели и индикатор | После сборки интерфейса и установки зависимостей сайта запусти `npm run test:model-controls` и `npm run test:loader` |
| Локальная служба Rust | `cargo test --workspace`. После копирования бинарного файла и сборки клиента запусти `node scripts/smoke-daemon.mjs` |
| Хост JetBrains | Сборка и `npm run jetbrains:smoke` по [инструкции](../../jetbrains/README.md#build-and-test) |
| Сайт | `npm --prefix landing run smoke:visual` по [инструкции](../../landing/README.md) |

Для проверки содержимого VSIX см. [публикацию](publishing.md#verifying-a-vsix).
Проверки в GitHub Actions перечислены в [ci.yml](../../.github/workflows/ci.yml).
На Linux перед установкой зависимостей запускается проверка документации.
Она сверяет локальные ссылки, П15 и П16, ищет повторное сужение описания ротации
до пары провайдеров. Содержание и состояние внешних
сервисов сверь вручную по [П15](../rules/files.md#актуальность-документации).
