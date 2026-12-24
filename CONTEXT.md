# Состояние Infinite AI Workflow

Последняя сверка 25 декабря 2026 года. [Навигация](AGENTS.md) · [Продолжение](prompt-next-session.md)

## 1. Продукт

Расширение VS Code и предварительная версия для JetBrains используют один интерфейс
и локальную службу Rust. [Назначение и ограничения](PRODUCT.md).

## 2. Незавершённое

- **Следующий выпуск.** В исходниках и 18 локальных пакетах обновлены
  пояснения в LICENSE и NOTICE.md. Уведомления MIT сохранены. Уже опубликованные
  пакеты 0.9.17 содержат прежние тексты, что подтверждено на Windows x64.
  В карточке JetBrains и заметках выпусков GitHub 0.9.15–0.9.17 ссылки ведут
  на [исправленный текст](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/e623703b31817a49b7bbdee3a908cc41e0e4a0ae/LICENSE).
  Проверяй содержимое пакетов при следующем выпуске. См. [историю](docs/project-history.md).

- **Ротация.** По [П16](docs/rules/language.md#ротация-аккаунтов) общие описания
  не ограничивают ротацию парой брендов. В 0.9.17 остаётся техническое
  ограничение на добавление профилей. См. [№10](docs/issues/accounts.md).
  Описания VS Code и Open VSX изменены в исходниках. У опубликованных VSIX
  описание внутри пакета осталось прежним.

- **JetBrains Marketplace**. Карточка [37714](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow)
  содержит описание, инструкцию, семь изображений и ссылку на Tribute.
  В API есть только `0.9.16-windows-x86_64` (1241639), одобрения ещё нет.
  Перед следующей отправкой сверь список версий.
  Пять [вкладок](docs/listing/README.md#jetbrains-custom-pages) опубликованы.
  В карточке сохранены [Privacy Policy](jetbrains/PRIVACY.md), три формы GitHub и
  [Discussions](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions).
  FREE и non-trader оставлены без изменений. См. [вопрос о лицензии](docs/backlog/owner-questions.md).
  В шести локальных архивах каталога 0.9.17 есть [цветной логотип](jetbrains/pluginIcon.svg),
  сайт и What's New. На сервере прежний ZIP. Отдельное поле сайта осталось пустым.
  Ссылка на видео есть в описании и Account Rotation. Для Preview Video нужен YouTube.
  Перед новой отправкой проверь [результаты по IDEA 2026.1](docs/issues/jetbrains.md).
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
