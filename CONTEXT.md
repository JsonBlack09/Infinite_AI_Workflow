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

[Выпуск 0.9.18](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/tag/v0.9.18)
содержит шесть VSIX и шесть ZIP JetBrains для ручной установки.
[Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite)
и [JetBrains Marketplace](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow/versions)
выдают 0.9.18 на всех шести платформах. У JetBrains одобрены все обновления
[1241954–1241959](docs/project-history.md). Проверены загрузка для IDEA 2026.1,
содержимое архивов, установка из каталога VS Code на Windows x64, лицензии,
переводы, описание и ссылки. В [карточке JetBrains](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow)
сверены цветной логотип, семь снимков, пять вкладок, What's New, Tribute
и [политика конфиденциальности](jetbrains/PRIVACY.md).

[Профили API](docs/ru/usage.md#как-подключить-аккаунт-через-api) по умолчанию
работают в текстовом режиме. Доступ к инструментам проекта включается для
каждого аккаунта отдельно. [На Windows, Linux и macOS, x64 и ARM64](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/51758760147)
служба из VSIX и хост из ZIP прошли проверку продолжения правки после HTTP 429.
У службы также проверена очередь, у хоста — подтверждение команды.
Окна редакторов открывали на Windows x64. Условия и результаты проверок
есть в [истории](docs/project-history.md).

## 5. Открытые вопросы

См. [вопросы владельцу](docs/backlog/owner-questions.md). Для работы с кодом ответов сейчас не требуется.

## 6. Что дальше

При следующей задаче по публикации начни со [сверки состояния](prompt-next-session.md#точка-продолжения).
Остальные задачи собраны в [списке отложенного](docs/backlog/later.md).
