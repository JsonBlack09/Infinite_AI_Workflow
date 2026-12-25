# Продолжение работы с Infinite AI Workflow

## Точка продолжения

25 декабря 2026 года. Прочитай [AGENTS.md](AGENTS.md), затем проверь
[текущий контекст](CONTEXT.md) и последние указания пользователя.

**0.9.23 локально.** В VS Code 1.151.0 на Windows x64 установлен проверенный
VSIX, сверены 95 файлов. Владелец перезагружает окно сам. Повторно
не устанавливай. [Ошибка №24](docs/issues/interface.md) воспроизведена
в 0.9.22 и проверена после обновления. Команда
`node scripts/smoke-daemon.mjs --codex-usage` проверяет запись расхода
установленного Codex CLI. В старой цепочке доступны 16 из 18 отчётов.

Действует [П17](docs/rules/testing.md#проверка-фактического-исполнения).
[Протокол 0.9.23](docs/development/verification.md) заполнен.
[Release](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51816733076)
перед публикацией проверил с Codex CLI службу из каждого VSIX. На всех шести
платформах подтверждены 49 и затем 98 в журнале и обоих ответах статистики.
На Windows x64 в отдельных профилях VS Code и IDEA после обновления 0.9.22
история показала 98 с отчётом и прочерк без него. Новых запросов не было.

**Выпуск 0.9.23.** Тег `v0.9.23` указывает на `d8dae86`.
[Все 12 пакетов GitHub](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/tag/v0.9.23)
и [шесть VSIX Microsoft](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite)
доступны. [Шесть обновлений JetBrains](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow/versions)
одобрены и доступны для IDEA 2026.1. Запуск на Windows x64 проверен
в IDEA 2026.1.5.3. [Номера обновлений](docs/project-history.md).
Не повторяй загрузку. После публикации проверены служба и хост на всех
шести платформах. [Пять заданий](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51819770252/attempts/1)
прошли сразу. Из-за нехватки машин в очереди GitHub [macOS ARM64](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51823612870)
проверена отдельно на macOS 26. Сайт опубликован из `f46487d`.

При работе с Open VSX сначала сверь регистрацию [Darklight](https://open-vsx.org/api/Darklight)
и доступ к публикации. На 25 декабря реестр вернул 404, токен для проекта
не предоставлен. В `dist/open-vsx/0.9.23` уже подготовлены шесть проверенных VSIX.

Пакет VS Code 0.9.22 для Windows x64 заменён локальной 0.9.23.
[Результаты и SHA-256](docs/project-history.md).

Владелец утвердил [макет](docs/product/support-menu.png). Проверены отдельный
нижний пункт [☰ → Поддержать автора](docs/product/vscode-support-menu.png),
[адрес Tribute](docs/listing/tribute.md), а также [№20 и №21](docs/issues/interface.md).
Проверка собранного интерфейса — `node scripts/check-connections.mjs`.
По [решению Р13](docs/product/decisions.md) выпущена 0.9.22.
Тег `v0.9.21` указывает на `e87f9f6`, [сборка по тегу](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51786319399)
отменена. GitHub Release 0.9.21 нет. Не перезапускай эту сборку.

Для проверки интерфейса на остальных платформах запусти редактор
в чистом профиле, открой чат и проверь форму Model API. На Windows x64
это уже проверено.

У [доната Tribute](docs/listing/tribute.md) уже проверены название, описание,
превью и публичная форма по прежнему адресу. Для сверки зачисления нужна
завершённая выплата в кабинете и подтверждение владельца по банку.

На [сайте](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics)
опубликован пример статистики с тремя чатами и двумя переключениями.
Проверка ссылок, осьминога и расчётов — `npm --prefix landing run smoke:visual`.
См. [№11 и №23](docs/issues/landing.md).
Ссылки на лицензию в JetBrains и выпусках GitHub уже обновлены.
Перед правкой сверь [поле License](docs/listing/README.md#jetbrains-custom-pages)
и текст по ссылке. Теги и опубликованные файлы сохранены.
При следующем выпуске проверь LICENSE.txt, licenses/NOTICE.md и
licenses/legacy-mit.txt внутри новых VSIX и ZIP. Сверяй с соответствующими
исходниками.

Соблюдай [П16](docs/rules/language.md#ротация-аккаунтов). Для задачи по
подключениям проверь [сценарий №10](docs/issues/accounts.md) с локальными
ответами на разных протоколах. Для задачи по текстам проверь в том числе
About и заметки выпуска GitHub, оба поля и вкладки JetBrains, а также
[интерактивный пример](https://jsonblack09.github.io/Infinite_AI_Workflow/#extension).

В JetBrains сохранены оба текстовых поля, семь PNG, пять вкладок, Privacy Policy,
ссылки на формы и форум. [Демонстрация](https://jsonblack09.github.io/Infinite_AI_Workflow/#jetbrains)
доступна в Description и Account Rotation. Повторно отправлять эти материалы не требуется.

Если задача касается оставшихся каталогов, первым делом проверь
[карточку JetBrains](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow/edit)
и [пространство имён Open VSX](https://open-vsx.org/api/Darklight).
Штатный запуск на Windows x64
и проверка в тестовом приложении описаны в [отчёте №9](docs/issues/jetbrains.md).
Перед сменой монетизации см. [вопрос о лицензии](docs/backlog/owner-questions.md).
Для Preview Video при наличии ссылки на YouTube проверь, что она открывается
без учётной записи, и только затем заполни поле. Сайт публикуется из отдельной ветки.

## При передаче работы

Укажи дату, затронутую часть проекта, что проверено и каким способом, что осталось,
а также первый шаг, который ещё не выполнен. Закрытые этапы переноси в
[историю проекта](docs/project-history.md). Не вставляй данные авторизации.
