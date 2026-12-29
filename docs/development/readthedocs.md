# Справка Infinite AI Workflow на Read the Docs

[Руководство](https://infinite-ai-workflow-docs.readthedocs-hosted.com/latest/) ·
[Английское издание](https://infinite-ai-workflow-docs.readthedocs-hosted.com/latest/en/) ·
[Сборки](https://app.readthedocs.com/projects/infinite-ai-workflow-docs/builds/)

[Сборка 5018648](https://app.readthedocs.com/projects/infinite-ai-workflow-docs/builds/5018648/)
из коммита 1d6bddb опубликована 29 декабря 2026 года. В ней исправлены
[переводы и названия команд](../issues/owner.md) из первой сборки 5018427.
Проверены страницы без входа, поиск, переключение языка и 306 подключений.
После обновления ветки сборку запустили через API для версии latest.
Перед повторным запуском сверьте журнал и коммит.

В версии 0.9.35 используется [официальная тема](https://docs.readthedocs.com/platform/stable/tutorial/index.html)
sphinx-rtd-theme 3.1.1. Главы остаются доступны по старым адресам. На каждой
странице справа вверху одна кнопка с текущим языком. В списке работают поиск
по названию и коду, стрелки, Enter и Esc. Поиск в боковой панели ограничен
текущим языком и работает с диска.

## Сборка из корня репозитория

Нужны Git и Python 3.12. [Конфигурация v2](../../.readthedocs.yaml) задаёт Ubuntu 24.04, Python 3.12, установку [зависимостей](../requirements.txt) и строгую сборку HTML через [Sphinx](../manual/conf.py). Для сборки HTML достаточно Python и файлов репозитория. Служба расширения, аккаунты и ключи провайдеров не нужны.

В PowerShell на Windows выполните команды в новой папке окружения.

```powershell
python -m venv dist/docs-env
dist/docs-env/Scripts/python -m pip install -r docs/requirements.txt
dist/docs-env/Scripts/python -m pip check
dist/docs-env/Scripts/python -m sphinx -E -W -b html -d dist/rtd-cache docs/manual dist/readthedocs
```

В Linux и macOS используйте Python 3.12 из окружения.

```sh
python3.12 -m venv dist/docs-env
dist/docs-env/bin/python -m pip install -r docs/requirements.txt
dist/docs-env/bin/python -m pip check
dist/docs-env/bin/python -m sphinx -E -W -b html -d dist/rtd-cache docs/manual dist/readthedocs
```

Откройте `dist/readthedocs/index.html` или `dist/readthedocs/en/index.html` в браузере. Для проверки через HTTP запустите `python -m http.server 8765 --bind 127.0.0.1 --directory dist/readthedocs` и откройте [локальную страницу](http://127.0.0.1:8765/). Остановка сервера — Ctrl+C. При переименовании или удалении глав используйте пустой каталог вывода, чтобы не оставить прежние HTML.

## Как менять руководство

В [конфигурации](../manual/conf.py) список языков берётся из package.json.
Корневая версия и [английский текст](../manual/en/index.md) составлены вручную.
Для остальных 34 изданий исходный текст переведён локально с помощью
MADLAD-400 3B MT. Для двух вариантов китайского применён OpenCC.
После машинного перевода уточнены термины и заново составлены главы
на маратхи. Пометка над статьёй сохраняется для всех 34 изданий.
Проверяйте названия кнопок по исходникам соответствующего редактора.
При первом запуске название пункта меню может быть на английском.
В 0.9.35 редактор групп использует два набора подписей из
[accountGroups.ts](../../src/accountGroups.ts). Сохраняйте названия продуктов, команды,
идентификаторы, числа и адреса. Сверяйте подписи с locales. Технические таблицы
подключений и команд включаются из [справочника](../REFERENCE.md).
Не публикуйте служебные журналы или данные пользователей в статьях.

При добавлении главы обновите все издания, оглавления и список groups
в конфигурации. Переводы меню хранятся в [navigation.json](../manual/navigation.json).
В каждой из 36 версий 17 глав. Для арабского, иврита, персидского и урду
установлено направление справа налево. Поиск получает отдельный индекс
для каждого языка при сборке.

## Проверки

Выполните из корня проекта после установки зависимостей landing.
Укажите путь к установленному Chrome в CHROME_PATH, если это нужно.

```sh
python scripts/check_docs.py
node scripts/check-manual.mjs
```

[Проверка в Chrome](../../scripts/check-manual.mjs) без аргументов проходит
всю сборку dist/readthedocs. Для другой папки укажите URL с завершающей
косой чертой. На публичном домене выполняется выборочная проверка без
массового обхода. При HTTP 429 дождитесь снятия ограничения.

## Обновление опубликованной справки

В Read the Docs Business проект infinite-ai-workflow-docs собирает latest
из ветки readthedocs. До отправки проверьте отдельную копию дерева Git
со всеми необходимыми файлами. Обновляйте ветку без принудительной перезаписи.
Сверьте идентификатор коммита, успешный статус сборки и страницы без входа.
Выполните проверку опубликованного адреса.

```sh
node scripts/check-manual.mjs https://infinite-ai-workflow-docs.readthedocs-hosted.com/latest/
```

[Конфигурация v2](https://docs.readthedocs.com/platform/stable/config-file/v2.html) · [Разработка](README.md)
