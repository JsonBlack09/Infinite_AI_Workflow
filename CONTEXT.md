# Состояние Infinite AI Workflow

Последняя сверка 25 декабря 2026 года. [Навигация](AGENTS.md) · [Продолжение](prompt-next-session.md)

## 1. Продукт

Расширение VS Code и предварительная версия для JetBrains используют один интерфейс
и локальную службу Rust. [Назначение и ограничения](PRODUCT.md).

## 2. Незавершённое

- **[Tribute](https://web.tribute.tg/d/Xmp).** [Текст и превью](docs/listing/tribute.md)
  обновлены и проверены без входа. Для российской карты сервис поддерживает
  рублёвые выплаты от 3 000 ₽. Зачисление на карту владельца не подтверждено.

- **JetBrains Marketplace**. FREE и non-trader оставлены без изменений.
  См. [вопрос о лицензии](docs/backlog/owner-questions.md).
  Видео доступно в описании и Account Rotation. Для Preview Video нужен YouTube.
- **Open VSX**. Для 0.9.23 подготовлены шесть проверенных VSIX и SHA256SUMS. На момент проверки
  реестр не нашёл пространство имён `Darklight`. Токена для регистрации и публикации в проекте нет.

## 3. Действующие решения

Основная ценность продукта — автоматическое продолжение одной задачи при каждом
исчерпании квоты на доступных аккаунтах одного или разных провайдеров.
Лицензия для частных пользователей и условия для организаций
описаны в [LICENSE](LICENSE). См. [журнал решений](docs/product/decisions.md).

## 4. Что проверено

**VS Code 0.9.23, Windows x64.** Локальный VSIX установлен поверх 0.9.22.
Сверены версия и 95 файлов. Окно перезагружает владелец.
Проверены [сбор и отображение статистики](docs/development/verification.md)
через установленный CLI, продолжение чата и чтение старых отчётов.
[Выпуск по тегу](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51816733076) прошёл. В 0.9.22 пропущено событие расхода
[№24](docs/issues/interface.md).

В чате с агентом и в текстовом чате [☰ → Поддержать автора](docs/product/vscode-support-menu.png)
открывает [Tribute](docs/listing/tribute.md). Осьминог обнимает сердце,
как на [баннере](media/support/banner.png). Исправление [№21](docs/issues/interface.md)
входит в установленную копию. В отдельном профиле VS Code проверены оба меню
и [строки с демонстрационными лимитами](docs/product/connections/vscode-limited.png).

[Выбор подключения и модели](docs/product/connections.md#выбор-подключения-в-чате)
зависит от сохранённых профилей. Для нового чата доступны избранные модели,
выбор стратегии и прогноз переключения. Служба проверяет совместимость
инструментов. Исправлен [№20](docs/issues/interface.md). Обновление, пауза,
возврат профиля и сохранение прав проверены в отдельном профиле.
[Результаты и SHA-256](docs/project-history.md). На Windows x64 хост JetBrains
проверен с ZIP для ручной установки и для каталога. Перед выпуском 0.9.23
прошли 445 тестов Rust, 263 теста TypeScript, Clippy и проверки интерфейса.

[Сайт](https://jsonblack09.github.io/Infinite_AI_Workflow/) публикуется из
ветки `gh-pages`. Добавлены [пример статистики чатов](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics),
[настройки подключений](https://jsonblack09.github.io/Infinite_AI_Workflow/#extension)
и [осьминог с сердцем](webview/src/support-octopus.webp) у кнопки Tribute.
Пояснение о восстановлении расхода в старых чатах опубликовано и проверено.
Для шапки и вкладки браузера используется [значок расширения](media/icon.png).
См. [проверки прямых ссылок и значка](docs/issues/landing.md).
Процедура обновления сайта описана в [руководстве](landing/README.md#publishing).

[Выпуск 0.9.23](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/tag/v0.9.23)
содержит шесть VSIX и шесть ZIP JetBrains для ручной установки.
[Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite)
выдаёт 0.9.23 для шести платформ. Установка по идентификатору без номера
версии подтверждена на Windows x64, сверены 95 файлов. В [JetBrains Marketplace](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow/versions)
одобрены все шесть обновлений. Проверена загрузка 0.9.23 для IDEA 2026.1
на каждой платформе. Сверены идентификаторы обновлений,
содержимое архивов, лицензии, переводы, описание и ссылки.
В [карточке JetBrains](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow)
сверены цветной логотип, семь снимков, пять вкладок, Tribute
и [политика конфиденциальности](jetbrains/PRIVACY.md).

[Профили API](docs/ru/usage.md#как-подключить-аккаунт-через-api) по умолчанию
работают в текстовом режиме. Доступ к инструментам проекта включается для
каждого аккаунта отдельно. На Windows, Linux и macOS для x64 и ARM64
служба из VSIX и хост из ZIP 0.9.23 прошли проверку продолжения правки
после HTTP 429. См. [пять платформ](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51819770252/attempts/1)
и [повтор на macOS ARM64](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51823612870).
У службы также проверена очередь, у хоста — подтверждение команды.
Окна редакторов открывали на Windows x64. Условия и результаты проверок
есть в [истории](docs/project-history.md).

## 5. Статистика и решения

В [интерфейсе 0.9.23](docs/product/chat-statistics.md) меню **⋯ → Статистика**
открывает выбранный чат. В списке и на диаграмме используются названия из
боковой панели. При совпадении добавлены номер части и аккаунт.
Счётчик в строке включается по желанию. [Решение Р13](docs/product/decisions.md)
выполнено. [Вопросы владельцу](docs/backlog/owner-questions.md) собраны отдельно.

## 6. Что дальше

Соблюдай [П17](docs/rules/testing.md#проверка-фактического-исполнения).
[Протокол 0.9.23](docs/development/verification.md) дополнен проверками IDEA
и службы на всех шести платформах. В обоих каталогах подтверждена выдача 0.9.23.

Перед подключением Open VSX проверь [пространство имён](https://open-vsx.org/api/Darklight) и
доступ к публикации. См. [точку продолжения](prompt-next-session.md#точка-продолжения).
Остальные задачи собраны в [списке отложенного](docs/backlog/later.md).
