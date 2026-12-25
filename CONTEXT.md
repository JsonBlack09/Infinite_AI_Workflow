# Состояние Infinite AI Workflow

Последняя сверка 25 декабря 2026 года. [Навигация](AGENTS.md) · [Продолжение](prompt-next-session.md)

## 1. Продукт

Расширение VS Code и предварительная версия для JetBrains используют один интерфейс
и локальную службу Rust. [Назначение и ограничения](PRODUCT.md).

## 2. Незавершённое

- **[Tribute](https://web.tribute.tg/d/Xmp).** [Текст и превью](docs/listing/tribute.md)
  обновлены и проверены без входа. Для российской карты сервис поддерживает
  рублёвые выплаты от 3 000 ₽. Зачисление на карту владельца не подтверждено.

- **Выпуск 0.9.18.** В исходниках обновлены лицензии, переводы, политика
  конфиденциальности и [профили API](docs/ru/usage.md#как-подключить-аккаунт-через-api).
  Для каждого аккаунта можно включить инструменты проекта. На Windows x64
  проверены правки через два профиля, HTTP 429, продолжение в том же рабочем
  каталоге, очередь и подтверждение команды. См. [№14](docs/issues/accounts.md).
  После [исправления проверки macOS x64](docs/issues/marketplaces.md)
  на GitHub опубликованы [все 12 пакетов](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/tag/v0.9.18).
  Запущена [проверка на шести платформах](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51757953723).
  На Windows x64 и Linux x64 проверена отдельная доставка из очереди
  после завершения прерванной правки.

- **JetBrains Marketplace**. Карточка [37714](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow)
  содержит описание, инструкцию, семь изображений и ссылку на Tribute.
  В [каталоге](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow/versions)
  доступны все шесть вариантов 0.9.17. Для IDEA 2026.1 проверены загрузка и
  содержимое архивов. См. [результаты](docs/project-history.md).
  Пять [вкладок](docs/listing/README.md#jetbrains-custom-pages) опубликованы.
  В карточке сохранены политика конфиденциальности, три формы GitHub и
  [Discussions](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions).
  FREE и non-trader оставлены без изменений. См. [вопрос о лицензии](docs/backlog/owner-questions.md).
  Проверены [цветной логотип](jetbrains/pluginIcon.svg), поле сайта и What's New.
  Ссылка на видео есть в описании и Account Rotation. Для Preview Video нужен YouTube.
  В чистой [IDEA 2026.1 на Windows x64](docs/issues/jetbrains.md) открылись панель и чат.
  Не отправляй эти ZIP повторно. При следующем выпуске сверь
  [дополнение о профилях API](jetbrains/PRIVACY.md) с опубликованной политикой.
- **Open VSX**. Для 0.9.17 подготовлены шесть локальных VSIX. На момент проверки
  реестр не нашёл пространство имён `Darklight`. Регистрация и публикация остаются отдельными действиями.

## 3. Действующие решения

Основная ценность продукта — автоматическое продолжение одной задачи при каждом
исчерпании квоты на доступных аккаунтах одного или разных провайдеров.
Лицензия для частных пользователей и условия для организаций
описаны в [LICENSE](LICENSE). См. [журнал решений](docs/product/decisions.md).

## 4. Что проверено

[Сайт и демонстрация](https://jsonblack09.github.io/Infinite_AI_Workflow/#jetbrains)
опубликованы из ветки `gh-pages`. Прямая ссылка, картинки и перемотка работают в Chrome.
Для шапки и вкладки браузера используется [оригинал расширения](media/icon.png).
Байты на сервере сверены с файлом проекта. См. [№11](docs/issues/landing.md).
Процедура обновления сайта описана в [руководстве](landing/README.md#publishing).

[Выпуск 0.9.17](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/tag/v0.9.17)
и [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite)
проверены на шести платформах по содержимому пакетов. Сведения о запуске на конкретных системах
и результаты тестов есть в [истории](docs/project-history.md).

## 5. Открытые вопросы

См. [вопросы владельцу](docs/backlog/owner-questions.md). Для работы с кодом ответов сейчас не требуется.

## 6. Что дальше

При следующей задаче по публикации начни со [сверки состояния](prompt-next-session.md#точка-продолжения).
Остальные задачи собраны в [списке отложенного](docs/backlog/later.md).
