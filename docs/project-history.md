# История проекта

[Изменения версий](../CHANGELOG.md) · [Решения](product/decisions.md) · [Текущее состояние](../CONTEXT.md)

## 25 декабря 2026 года

- **Выпуск 0.9.18 завершён.** В 09:12 UTC у [JetBrains](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow/versions)
  проверены все шесть обновлений. У каждого `approve=true` и `listed=true`.
  Для IDEA IU-261.27258.209 все шесть запросов `pluginManager?action=download`
  вернули HTTP 200 после перенаправления на архив нужной ОС и архитектуры.
  Идентификаторы и размеры совпали с проверенными ZIP из таблицы ниже.
  Повторная сверка подтвердила выдачу шести VSIX в каталоге Microsoft
  и доступность всех 13 файлов на GitHub без входа.
- В руководствах на [русском](ru/usage.md) и [английском](README.md) уточнены
  выбор [инструментов API](provider-capabilities.md#model-api-profiles)
  и хранение ключей в [JetBrains](../jetbrains/README.md). В инструкцию
  по выпуску добавлена [проверка выдачи обоих каталогов](development/publishing.md#checking-the-live-catalogs).
- На Windows x64 в тестовом приложении IDEA IU-261.27258.209 загружен
  [архив 1241954](https://plugins.jetbrains.com/api/updates/1241954).
  В JCEF через Playwright в Settings → Accounts выбран Model API с протоколом
  Responses и локальным адресом. Проверены текстовый режим по умолчанию,
  предупреждение при включении Agent · Project files, добавление и удаление
  профиля без ключа. Открыта вкладка New chat. При закрытии число вкладок
  вернулось с двух к одной, тестовое приложение завершилось с кодом 0.
- В чистом профиле VS Code 1.151.0 на Windows x64 команда
  `--install-extension Darklight.octoai-infinite` без указания версии
  установила 0.9.18 из Marketplace. Версия и платформа проверены по
  `--list-extensions --show-versions` и каталогу установки.
  Служба из установленного расширения прошла `scripts/smoke-daemon.mjs --api-rotation`,
  включая перезапуск, правку, смену протокола и однократное выполнение очереди.
- JetBrains Marketplace принял на модерацию шесть сборок 0.9.18 для IDE
  2026.1 и новее. Для каждой получен HTTP 201. Идентификаторы обновлений
  для проверки через [API JetBrains](https://plugins.jetbrains.com/api/plugins/37714/updates) приведены в таблице.

  | Система | x64 | ARM64 |
  |---|---|---|
  | Windows | [1241954](https://plugins.jetbrains.com/api/updates/1241954) | [1241959](https://plugins.jetbrains.com/api/updates/1241959) |
  | Linux | [1241956](https://plugins.jetbrains.com/api/updates/1241956) | [1241955](https://plugins.jetbrains.com/api/updates/1241955) |
  | macOS | [1241958](https://plugins.jetbrains.com/api/updates/1241958) | [1241957](https://plugins.jetbrains.com/api/updates/1241957) |

  После загрузки по `updateId` содержимое всех 50 записей каждого ZIP
  совпало с отправленным пакетом. Из скачанных ZIP на Windows x64 и в
  Ubuntu x64 под WSL запущен хост через `jetbrains/smoke.mjs --marketplace --api-rotation`.
  Оба раза проверены чтение и изменение файла после HTTP 429, подтверждение
  команды и ответ в прежней вкладке. На 09:04 UTC у всех шести обновлений
  `approve=false` и `listed=false`. Для IU-261.27258.209 каталог ещё
  предлагал 0.9.17. См. [различие статусов](issues/marketplaces.md).
- В [карточке JetBrains](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow)
  оба поля описания, Markdown пяти вкладок, цветной SVG, тексты по ссылкам
  License и Privacy Policy совпали с исходниками. На месте семь снимков,
  ссылка Tribute и текст What's New в шести обновлениях 0.9.18.
- Поиск [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite)
  выдаёт 0.9.18 для всех шести платформ. В каждом VSIX с серверов Microsoft
  все 97 записей совпали с файлом из выпуска GitHub. Лицензия и уведомления
  сверены с исходниками, а Details и Changelog из каталога с содержимым VSIX.
  Проверены ссылка на Tribute в карточках обоих редакторов и в README на GitHub,
  а также заголовок и превью [публичной формы](https://web.tribute.tg/d/Xmp).
- В [заметках GitHub](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/tag/v0.9.18)
  восстановлены символы меню и разделители. Проверены публичный текст и
  неизменность всех 13 файлов. См. [№18](issues/marketplaces.md).
- [Проверка опубликованных пакетов 0.9.18](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51758760147)
  из `71a00a7` прошла на Windows, Linux и macOS, на x64 и ARM64.
  На каждой машине служба из VSIX сохранила профили после перезапуска,
  продолжила правку после HTTP 429 и один раз обработала отложенное сообщение.
  Хост из ZIP для ручной установки подтвердил правку в той же вкладке
  и запрос разрешения на команду. Использовались локальные ответы без
  запуска окон IDE. [CI](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51758731985)
  прошёл на трёх ОС. Все шесть архивов JetBrains для каталога сопоставлены
  с ZIP на GitHub. Отличается только дескриптор в JAR.
- [Visual Studio Marketplace принял 0.9.18](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51758419383).
  Шесть VSIX скачаны с серверов Microsoft. Имена и содержимое каждого файла
  в архивах совпали с выпуском GitHub. Сразу после публикации поиск ещё
  возвращал 0.9.17. На всех шести платформах служба из VSIX прошла проверку
  профилей после перезапуска, правки и очереди. Исправления проверок
  ZIP для Windows и macOS описаны в [№16 и №17](issues/jetbrains.md).
- [На GitHub опубликован выпуск 0.9.18](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/tag/v0.9.18).
  После проверки всех 13 SHA-256 черновик с шестью VSIX, шестью ZIP
  для ручной установки и JetBrains-SHA256SUMS стал последним выпуском.
  Проверены публичный текст и загрузка каждого файла без входа по HTTP HEAD.
  Для [проверки пакетов](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51757953723)
  выбран коммит `934fffa` с проверкой очереди. В JetBrains обновлены
  Supported Models и Changelog. У всех пяти вкладок статус PUBLISH и Markdown
  совпадает с исходниками. Семь изображений, оба поля описания и Tribute на месте.
- В каждом из 12 ZIP JetBrains проверены версия IDE, целевая платформа,
  иконка, лицензии, переводы, файлы хоста и интерфейса. Бинарные файлы
  службы совпадают с VSIX той же платформы. На Windows x64 и в Linux x64
  под WSL оба варианта ZIP прошли `--api-rotation`, включая подтверждение
  и запуск команды.
- Повторная сборка macOS x64 и `python scripts/check-release.py target/release-0918/vsix`
  прошли. Сверены идентификаторы, платформы, лицензии и 36 текстов
  манифеста во всех шести VSIX. У расширения, JavaScript и CSS интерфейса,
  описания и журнала изменений после нормализации перевода строк
  совпало содержимое на всех шести платформах.
- Первый запуск выпуска 0.9.18 остановился до публикации из-за проверки
  файла для macOS x64. См. [№15](issues/marketplaces.md). Пять готовых
  артефактов сверены с SHA-256 GitHub Actions. Для macOS x64 запущена
  [сборка одной платформы](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51754277901)
  из `934fffa`. Между тегом и этим коммитом менялись только проверки,
  сценарий выпуска и документация вне установочных пакетов.
  [CI после исправления](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51754252946)
  прошёл на трёх ОС. На Windows x64 прошли 439 тестов Rust, на Linux x64
  в CI прошли 435. В обоих случаях 5 тестов пропущено. На каждой из трёх
  ОС прошли 256 тестов TypeScript.
- В артефакте Windows x64 0.9.18 проверены восемь изображений по публичным
  ссылкам из описания VS Code. Содержимое совпало с файлами в `media`.
  Ссылка на Tribute проверена в описании из VSIX, в README и FUNDING.yml
  по тегу выпуска и в Donation Links карточки JetBrains.
- До публикации проверены артефакты сборки 0.9.18 с GitHub Actions.
  В Ubuntu x64 под WSL служба из VSIX сохранила профили после перезапуска
  и переключила протокол после HTTP 429. В VS Code 1.151.0 на Windows x64
  с распакованным VSIX прошли пять проверок Extension Development Host.
  Через клиент службы в изолированном профиле после первой правки добавлен
  запрос с доставкой `after_task`. После HTTP 429 следующий профиль перечитал
  файл, заменил фрагмент и завершил исходную задачу. Запрос из очереди
  выполнился один раз и прочитал новую версию. Локальный сервер принял
  два запроса Chat Completions и шесть Responses.
- Тег [v0.9.18](https://github.com/JsonBlack09/Infinite_AI_Workflow/tree/v0.9.18)
  и ветка main на момент запуска выпуска указывали на `8fc218c`.
  [CI](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51752080782)
  прошёл на Windows, Linux и macOS. Запущена
  [сборка шести VSIX](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51752101968).
  В карточке JetBrains адрес Privacy Policy ведёт на обновлённый документ
  в main. Тексты по ссылкам на лицензию в карточке и на вкладке Licensing
  совпали с LICENSE в исходниках 0.9.18.
- На Windows x64 в хосте тестового ZIP 0.9.18 первый профиль создал файл,
  второй после HTTP 429 прочитал и изменил его, запросил разрешение на
  `git --version` и перечитал результат. Ответ пришёл в ту же вкладку.
  Проверка учитывает сообщения `threadEvents` и полный снимок интерфейса.
  Временные профили удалены.
- В исходниках 0.9.18 добавлены [инструменты API](issues/accounts.md) для
  обоих редакторов. Режим выбирается для каждого профиля и хранится вместе
  с настройками подключения. Ранее сохранённые профили остаются текстовыми.
  Проведены 8 целевых проверок Rust и 256 тестов TypeScript на Windows x64.
  Обновлены руководства, подсказки на 36 языках и [правила передачи данных](../jetbrains/PRIVACY.md).


- В [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite)
  и [JetBrains Marketplace](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow/versions)
  повторно проверена выдача 0.9.17 для Windows, Linux и macOS на x64 и ARM64.
  В опубликованных README и `.github/FUNDING.yml` на GitHub ссылка на Tribute
  совпала с адресом проверенной формы. Локально проверены 41 документ,
  ссылки, справочник и `git diff --check`.
- Новые [профили Model API](ru/usage.md#как-подключить-аккаунт-через-api)
  реализованы в общем интерфейсе, клиенте и службе обоих редакторов.
  Формат запроса, адрес и модель задаются отдельно для каждого профиля.
  Поддержаны Chat Completions, Responses и Messages. Служба обрабатывает
  HTTP 429 и Retry-After, отказ в доступе и показания счётчиков токенов.
  Проверены передача запроса и очереди между аккаунтами, хранение профилей
  после перезапуска, исключение ключей из экспорта и удаление. Описание
  проверки есть в [№10](issues/accounts.md). Восстановлены
  [русские подписи лицензии](issues/interface.md).
- На Windows x64 прошли 435 тестов Rust, 5 проверок с реальными CLI пропущены.
  Пройдены `cargo fmt --all -- --check`, Clippy с `-D warnings`, 256 тестов
  TypeScript, сборка, сверка справочника, проверка меню модели и 721 замер
  индикатора. В Chrome при ширине 320 и 680 пикселей проверены добавление,
  выбор и повторная настройка профиля. `node scripts/smoke-daemon.mjs --api-rotation`
  прошёл с debug и release. Использованы локальные ответы без платных запросов.
- В `target/iaw-rotation-win32-qa` отдельно собраны тестовые VSIX и ZIP.
  Проверены CRC, бинарный файл службы, обработчик API и форма, версия
  манифеста, лицензии, русские подписи и значок JetBrains. В VS Code
  прошли 5 тестов Extension Development Host. Из распакованного VSIX
  в отдельном профиле через Manage Accounts добавлен и удалён тестовый
  аккаунт. В хосте тестового ZIP `--marketplace --api-rotation` проверены
  HTTP 429 и ответ через другой протокол в той же вкладке. Эти сборки
  не публиковались. Версия в манифесте осталась 0.9.17.
- В чистом профиле Windows x64 IDEA 2026.1.5.3 запущен уже опубликованный
  [ZIP 1241920](https://plugins.jetbrains.com/api/updates/1241920).
  Открыты проект, панель и New chat. Проверено завершение хоста и службы
  при выходе. Подробности в [№9](issues/jetbrains.md).

- Все шесть обновлений JetBrains 0.9.17 получили `approve=true` и `listed=true`.
  Для IDEA IU-261.27258.209 проверены `plugins/list` и `pluginManager?action=download`
  для Windows, Linux и MacOS с X86_64 и ARM64. Все шесть загрузок вернули
  HTTP 200 и ZIP для нужной платформы. SHA-256 у скачанных архивов отличаются
  от отправленных. Сравнение имён и распакованных байтов каждого файла
  с соответствующим ZIP из `dist/jetbrains-marketplace/0.9.17` расхождений
  не выявило. Во всех JAR и в карточке совпал цветной SVG, у всех обновлений
  совпал текст What's New с [дескриптором](../jetbrains/plugin.xml).
  В карточке появились URL сайта и новый значок, ссылка на Tribute сохранена.

- По прежней [ссылке Tribute](https://web.tribute.tg/d/Xmp) уже опубликован
  новый текст. В Chrome без входа проверены Infinite AI Workflow, условие
  для организаций, суммы в рублях и оба поля Open Graph. Сверены
  [условия выплат](listing/tribute.md). Платежи и вывод не выполнялись.

- В JetBrains Marketplace через API загружены все шесть ZIP 0.9.17 в Stable.
  Сразу после загрузки у всех были `approve=false` и `listed=false`.
  [Список версий](https://plugins.jetbrains.com/api/plugins/37714/updates)
  без авторизации тогда содержал только 0.9.16 Windows x64. В кабинете проверены
  ОС, архитектура и номера обновлений.

  | Система | x64 | ARM64 |
  |---|---|---|
  | Windows | 1241920 | 1241921 |
  | Linux | 1241923 | 1241924 |
  | macOS | 1241927 | 1241928 |

  Перед загрузкой проверены SHA-256, дескрипторы и SVG из
  `dist/jetbrains-marketplace/0.9.17`. После загрузки в карточке сохранились
  семь снимков, пять вкладок, ссылка на Tribute и `preserveUIEdits=true`.
  Для Windows x64 проведена [проверка в IDEA 2026.1](issues/jetbrains.md).
  Эти ZIP собраны до добавления профилей API и исправления русской локализации лицензии.

- При сверке [ветки main](https://github.com/JsonBlack09/Infinite_AI_Workflow/commit/a210ce35e972121cf7c080e2521e62fefe3a05ff)
  подтверждены [успешный CI](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51685094664)
  и 13 вложений выпуска 0.9.17. В списке версий Microsoft есть все шесть
  платформ 0.9.17. API Open VSX для `Darklight` и `Darklight/octoai-infinite`
  вернул 404. Публикаций при сверке не было.
- До одобрения новых архивов в JetBrains была доступна 0.9.16 для Windows x64. Проверены публичный поиск,
  Versions в Chrome и выдача для шести сочетаний ОС и архитектуры. См.
  [№12](issues/marketplaces.md). Во всех шести ZIP в
  `dist/jetbrains-marketplace/0.9.17` сверены версии в дескрипторах
  и байты цветного логотипа. В каталоге остался прежний SVG.
- GitHub README и FUNDING.yml, Visual Studio Marketplace и JetBrains ведут
  на одну [форму Tribute](https://web.tribute.tg/d/Xmp). В Chrome без входа
  и в метаданных ссылки при первой проверке был виден прежний текст.
  Позднее исправлены название и описание. Зачисление на карту пока
  не подтверждено. См. [оставшиеся задачи](backlog/later.md).

- [CI для e623703](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51683912259)
  прошёл на GitHub. Проверены служба на Linux и расширение на Linux, Windows и macOS.
  Локально проверены справочник, 40 документов и шесть VSIX в `dist/open-vsx`.
- В поле License карточки JetBrains и в заметках выпусков GitHub
  [0.9.15](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/tag/v0.9.15),
  [0.9.16](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/tag/v0.9.16)
  и [0.9.17](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/tag/v0.9.17)
  закреплена [редакция LICENSE из e623703](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/e623703b31817a49b7bbdee3a908cc41e0e4a0ae/LICENSE).
  По сравнению с каждым тегом изменена одна строка пояснения в разделе 5.
  Через API проверены тексты заметок. У всех 32 вложений выпусков совпали
  идентификаторы, имена, размеры и контрольные суммы.
  В карточке JetBrains другие ссылки, семь снимков и статус модерации сохранены.
- [Сайт опубликован](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51683335397)
  с цветным осьминогом в шапке и на вкладке браузера. См. [№11](issues/landing.md).
  На локальном сервере и после сборки проверено совпадение PNG с файлом расширения.
  В шести вариантах раскладки нет горизонтальной прокрутки. На опубликованном
  сайте проверены обе стратегии выбора аккаунта и перемотка ролика.
- В LICENSE и licenses/NOTICE.md убраны лишние упоминания в пояснениях.
  Сравнение идентификаторов файлов с деревом `48461e6` из локального архива
  Git до 0.9.0 выявило 45 совпадающих файлов Rust и TypeScript
  в `crates`, `src` и `webview/src`. Всего в них 8 668 строк с учётом тестов.
  Уведомления об авторских правах
  сохранены в [тексте MIT](../licenses/legacy-mit.txt). Слова о бессрочности
  в лицензии Apache 2.0 относятся к условиям лицензии SDK.
- Локально пересобраны шесть VSIX и двенадцать ZIP 0.9.17.
  На Windows x64 прошли 254 теста расширения и проверка типов webview.
  Проверены тексты лицензий в каждом пакете, дескрипторы и контрольные суммы ZIP,
  пройдены оба теста хоста JetBrains с локальной моделью на Windows x64.
  Тексты карточек GitHub, VS Code и JetBrains, три выпуска GitHub и пять
  вкладок JetBrains проверены. У опубликованных в GitHub и VS Marketplace
  файлов для Windows x64 проверены прежние LICENSE.txt и NOTICE.md.
  Пакеты и теги в каталогах не менялись.

## 24 декабря 2026 года

- Введено [П16](rules/language.md#ротация-аккаунтов). В общих текстах ротации
  убрана привязка к двум брендам. Обновлены About и текст выпуска 0.9.17 на
  GitHub без изменения 13 файлов, Description, Getting Started и три вкладки
  JetBrains. Пять опубликованных вкладок сверены с исходниками.
  На [сайте](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51681267757)
  список логотипов заменён примером со стратегиями для трёх аккаунтов.
  Обновлены подписи ролика. В Chrome при ширине 1440 и 390 пикселей проверены
  обе стратегии, прямая ссылка, воспроизведение и перемотка. Проверены шесть
  локальных макетов и пересобраны 12 локальных ZIP. Обновлены русское
  руководство и пример с экспортом CSV. Проверка П16 охватывает описания
  манифеста на 36 языках, абзацы с переносами строк и списки под заголовками.
  Проверены прежние тексты сайта, README, русского руководства и вкладки
  Account Rotation из коммита 16f274d. Все четыре вызвали ошибку проверки.
  Варианты подключения в приложении остались без изменений. См. [№10](issues/accounts.md).

- Подготовлена демонстрация ротации в интерфейсе JetBrains с тестовыми данными.
  Проверены 1320 кадров, H.264, 1920 × 1080, 24 кадра/с, 55 секунд, без звука.
  На GitHub Pages размещено только содержимое сборки сайта и `.nojekyll`.
  При проверке видео обнаружена и исправлена [ошибка №8](issues/landing.md).
  После [исправления прямой ссылки](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51680461287)
  в Chrome на 1440 и 390 пикселях проверены прямая ссылка, воспроизведение
  и перемотка. На GitHub в About установлен [сайт](https://jsonblack09.github.io/Infinite_AI_Workflow/).
  В Description и во вкладке Account Rotation размещена ссылка на демонстрацию.
- В [сборщик JetBrains](../jetbrains/build.py) добавлен режим `--marketplace`,
  в дескриптор добавлены change-notes, сайт и ссылка на политику. Обновлены оба набора
  локальных ZIP 0.9.17. У всех 12 проверены дескрипторы без предупреждений,
  на Windows x64 в обоих вариантах пройдены тесты хоста с локальной моделью.
  Для IDEA 2026.1.5.3 зафиксирована [проверка №9](issues/jetbrains.md).
  Панель JCEF открылась в тестовом приложении. Сквозная автоматическая проверка
  диалога в IDE заблокирована средой. Хост и локальная модель проверены отдельно.

- [Политика JetBrains и пять текстов](https://github.com/JsonBlack09/Infinite_AI_Workflow/commit/16f274d)
  опубликованы на GitHub. В Marketplace у вкладок 63872–63876 статус PUBLISH.
  Проверены HTML без авторизации, Markdown в редакторе и оба PNG по байтам.
  Сохранены ссылки на политику, Discussions, запрос лицензии, ошибку и предложение.
  Повторная проверка API подтвердила сохранность описания, инструкции, галереи и Tribute.

- Введено обязательное для Codex и Claude Code [правило П15](rules/files.md#актуальность-документации).
  После значимых шагов обновляются записи, перед завершением сверяются фактические
  результаты и ссылки. В CI на Linux добавлена проверка ссылок, индексов и П15.
  При первой сверке GitHub Discussions уже были включены, API Open VSX для Darklight
  вернул 404. Статус JetBrains см. в [контексте](../CONTEXT.md).

- Для JetBrains подготовлен отдельный [цветной логотип](../jetbrains/pluginIcon.svg).
  В шести локальных ZIP Marketplace 0.9.17 изменился только SVG внутри JAR,
  контрольные суммы пересчитаны. Проверены отрисовка в IntelliJ IDEA 2024.3
  и Chrome на обоих фонах и тест хоста из ZIP для Windows x64. Пакеты
  на GitHub и в JetBrains Marketplace остались прежними.
- [0.9.17](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/tag/v0.9.17).
  Опубликованы шесть VSIX, шесть архивов JetBrains для ручной установки
  и файл контрольных сумм. В Visual Studio Marketplace проверены все шесть
  платформ. [Проверки GitHub](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51670283035)
  и [публикация](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51670283330) завершены.
- 254 теста прошли. Проверены выбор модели, индикатор работы и шесть вариантов
  отображения сайта. Локальная служба и тестовый диалог через хост JetBrains
  проверены на Windows x64 и Linux x64 через WSL.
- Для JetBrains проверены по шесть дескрипторов для ручной установки и для каталога.
  Plugin Verifier 1.411 подтвердил совместимость ручной сборки Windows x64
  с IDEA 2024.3 и отметил шесть обращений к экспериментальному API TrustedProjects.
- В [карточке JetBrains](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow)
  обновлены Description и Getting Started. Семь изображений проверены по содержимому.
  Теги, лицензия и ссылка на Tribute сохранены.
- 0.9.16 добавила предварительную версию для JetBrains и обновила выбор модели.
  В 0.9.15 изменились условия лицензии и появились ссылки поддержки.

Подготовка пакетов Open VSX проверена локально. Статус внешних каталогов
фиксируется в [контексте](../CONTEXT.md).
