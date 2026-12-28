# Материалы каталогов

В 0.9.35 в начале описаний VS Code, JetBrains и в дескрипторе ZIP есть
[Read the Docs](https://infinite-ai-workflow-docs.readthedocs-hosted.com/latest/en/).
В VS Code на вкладке Details проверили адрес ссылки в установленном VSIX.

| Где виден текст | Что редактировать |
|---|---|
| Поддержка проекта | [Текст доната и проверка выплат](tribute.md) |
| GitHub | [README.md](../../README.md). Короткий текст About хранится в настройках репозитория |
| Локальный VSIX, Visual Studio Marketplace и Open VSX | [Общее описание](marketplace.md) |
| Короткие описания | [Английское](../../package.nls.json) и [переводы](../../locales/manifest/). Проверка в [language.test.ts](../../src/test/language.test.ts) |
| JetBrains | [Дескриптор](../../jetbrains/plugin.xml), [руководство](../../jetbrains/README.md), [Privacy Policy](../../jetbrains/PRIVACY.md) и поля Description, Getting Started, Plugin Screenshots в [кабинете](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow/edit) |
| Сайт | [Заголовок и метаданные](../../landing/index.html), [содержимое и примеры](../../landing/src/App.tsx), [публикация](../../landing/README.md#publishing) |
| Справка на русском | [Обзор](../ru/README.md), [работа с интерфейсом](../ru/usage.md) |
| Руководство для Read the Docs | [Русский](../manual/index.md), [English](../manual/en/index.md), [сборка](../development/readthedocs.md) |

28 декабря 2026 года в исходнике карточки VS Code добавлен пример двух
групп с пометкой о локальной сборке. [Проверка отдельного VSIX](../development/verification.md#справка-для-read-the-docs)
не меняет карточку в установленном ранее пакете и на площадках. Ссылку
на Read the Docs добавляй только после проверки адреса готового проекта.

В начале опиши, как при каждом достижении лимита расширение автоматически
переключается на следующий доступный аккаунт и продолжает ту же задачу.
При исчерпании всех квот возможна пауза. Прогноз времени обозначай как оценку.
По [П16](../rules/language.md#ротация-аккаунтов) описывай общий список
аккаунтов одного или разных провайдеров. Отдельно проверяй About и текст
выпуска на GitHub, поля и вкладки JetBrains, сайт и подписи к ролику.

| Снимок | VS Code | JetBrains |
|---|---|---|
| Четыре части одной задачи | [Дерево](../../media/marketplace-chat-tree.png) | [Дерево](../../media/jetbrains-chat-tree.png) |
| Активный аккаунт и прогноз | [Квоты](../../media/marketplace-account-quota.png) | [Квоты](../../media/jetbrains-account-quota.png) |

Сверка 27 декабря 2026 года. В [опубликованной 0.9.24](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite)
есть баннер и ссылка Tribute. Верхний ряд ссылок появился в локальной сборке
после выпуска. [Снимки групп и вопросов](../product/README.md) относятся
к локальному VS Code. Перед обновлением снимков в каталогах проверь интерфейс
каждой IDE в выпускаемом пакете.

[Скрипт упаковки](../../scripts/package-target.mjs) берёт [одно описание](marketplace.md)
для новых VSIX. На [локальной вкладке Details](vscode-details.png) сразу под слоганом идут **Project website**,
**GitHub** и **Project guide**. За условиями лицензии расположены
[баннер поддержки](../../media/support/banner.png), текстовая ссылка Tribute и три кнопки.
Изображения загружаются с GitHub. Проверь их после
публикации. JetBrains хранит галерею отдельно. Сверяй видимые поля и порядок
изображений после сохранения. См. [подготовку снимков](../development/publishing.md#updating-the-marketplace-screenshots).

## JetBrains Custom Pages

В поле **License** карточки закреплён
[текст из e623703](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/e623703b31817a49b7bbdee3a908cc41e0e4a0ae/LICENSE).
В [данных карточки](https://plugins.jetbrains.com/api/plugins/37714) это
`urls.licenseUrl`. Во вкладке Licensing ссылка ведёт на текущий LICENSE в main.
При следующем выпуске сравни содержимое обеих ссылок с лицензией в архиве.

Публичное [описание](jetbrains/description.html) и [инструкция](jetbrains/getting-started.html)
сохранены отдельно от дескриптора. Включено сохранение изменений из редактора
Marketplace. При обновлении ZIP сверь поля с этими файлами. В описании и во
[вкладке о ротации](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow/account-rotation)
есть ссылка на [видео](https://jsonblack09.github.io/Infinite_AI_Workflow/#jetbrains).
Поле Preview Video требует ссылку YouTube. После одобрения 0.9.17
адрес сайта из `idea-plugin url` появился в `urls.url`.

| Текст вкладки | Адрес в карточке |
|---|---|
| [Account Rotation](jetbrains/account-rotation.md) | `account-rotation` |
| [Supported Models](jetbrains/supported-models.md) | `supported-models` |
| [FAQ](jetbrains/faq.md) | `faq` |
| [Licensing](jetbrains/licensing.md) | `licensing` |
| [Changelog](jetbrains/changelog.md) | `changelog` |

Перед правкой сверь [список вкладок](https://plugins.jetbrains.com/api/plugins/37714/content-pages)
и текст в кабинете. Обновляй существующие страницы по адресу. Проверь предпросмотр,
затем сравни опубликованные страницы с исходным Markdown и убедись, что оба
изображения открываются без входа. При обновлении через API сохрани `id`,
`pluginId` и настройки вкладки. Сравни `originalContent` с Markdown, а
`content` с результатом отображения. У [вкладок](https://plugins.jetbrains.com/docs/marketplace/how-to-add-custom-pages.html)
отдельный статус публикации. Сверяй [список версий](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow/versions)
с [выдачей для конкретной IDE](https://plugins.jetbrains.com/docs/marketplace/plugin-update-download.html).
Используй `id=com.darklight.infiniteAIWorkflow`, номер сборки IDE, `os`
(`Windows`, `Linux`, `MacOS`) и `arch` (`X86_64`, `ARM64`).
Поле `approve` у карточки и у версии может различаться.
При выпуске обнови Changelog и `change-notes` в дескрипторе. Ссылка Tribute
хранится только в Donation Links. См. [требования к карточке](https://plugins.jetbrains.com/docs/marketplace/best-practices-for-listing.html).
