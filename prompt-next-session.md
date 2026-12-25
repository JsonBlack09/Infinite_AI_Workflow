# Продолжение работы с Infinite AI Workflow

## Точка продолжения

25 декабря 2026 года. Прочитай [AGENTS.md](AGENTS.md), затем проверь
[текущий контекст](CONTEXT.md) и последние указания пользователя.

Статистика 0.9.22 реализована и проверена на Windows x64.
Прошли 443 теста Rust, 263 теста TypeScript, Clippy, сборка интерфейса,
проверки Chrome и хоста JetBrains. В Chrome подтверждены 53 280 токенов
в выбранном чате, 128 460 по цепочке, два переключения, совпадение имён,
отсутствие отчёта, ширина 282 пикселя и клавиатура. В ZIP JetBrains
проверены ответ API с 26 входными и 7 выходными токенами, настройка списка,
продолжение правки и подтверждение команды после HTTP 429.

Следующий шаг — сверить тег и публикацию 0.9.22 на GitHub и в каталогах.

Локальная 0.9.21 для VS Code на Windows x64 установлена поверх 0.9.20
в основной профиль. В корне готов `Infinite-AI-Workflow-win32-x64-0.9.21.vsix`.
[Результаты и SHA-256](docs/project-history.md) сверены с пакетом и установленной
копией. Повторять установку не нужно. Владелец сам перезагружает окно.

Владелец утвердил [макет](docs/product/support-menu.png). Проверены отдельный
нижний пункт [☰ → Поддержать автора](docs/product/vscode-support-menu.png),
[адрес Tribute](docs/listing/tribute.md), а также [№20 и №21](docs/issues/interface.md).
Проверка собранного интерфейса — `node scripts/check-connections.mjs`.
По [решению Р13](docs/product/decisions.md) готовится 0.9.22.
Тег `v0.9.21` указывает на `e87f9f6`, [сборка по тегу](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51786319399)
отменена. GitHub Release 0.9.21 нет, оба каталога выдают 0.9.18.
На Windows x64 локальный хост JetBrains проверен с ZIP Marketplace.
Не перезапускай 0.9.21. Для 0.9.22 сверь тег,
состав будущей версии, артефакты GitHub и статусы в обоих каталогах.

Выпуск 0.9.18 завершён. [Все 12 пакетов GitHub](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/tag/v0.9.18),
[шесть VSIX Microsoft](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite)
и [шесть обновлений JetBrains](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow/versions)
доступны. У [1241954–1241959](docs/project-history.md) подтверждены одобрение
и выдача для IDEA IU-261.27258.209. Тег сохранён. SHA-256 выпуска, лицензии
и переводы сверены. Не повторяй публикацию. Для следующего выпуска см.
[проверку выдачи](docs/development/publishing.md#checking-the-live-catalogs).
[Проверка службы и хоста на шести платформах](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51758760147)
прошла. Для проверки интерфейса на остальных платформах запусти редактор
в чистом профиле, открой чат и проверь форму Model API. На Windows x64
это уже проверено.

У [доната Tribute](docs/listing/tribute.md) уже проверены название, описание,
превью и публичная форма по прежнему адресу. Для сверки зачисления нужна
завершённая выплата в кабинете и подтверждение владельца по банку.

Осьминог уже опубликован на сайте, см. [№11](docs/issues/landing.md).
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
