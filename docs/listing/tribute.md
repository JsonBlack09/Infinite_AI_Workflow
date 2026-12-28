# Донат на Tribute

25 декабря 2026 года на [странице поддержки](https://web.tribute.tg/d/Xmp)
проверены опубликованный текст, рублёвые суммы, СБП и оплата картой.
Адрес в GitHub и каталогах остался прежним.

## В чате

Начиная с 0.9.23 в VS Code и JetBrains пункт **☰ → Поддержать автора**
расположен под последним разделителем в чате с агентом и в текстовом чате.
[Меню](../../webview/src/ExtensionMenu.tsx) берёт адрес из `sponsor.url`
[манифеста](../../package.json). Только при выборе пункта расширение передаёт
HTTPS-ссылку редактору для открытия в браузере. Значок встроен в интерфейс.
[Меню в VS Code](../product/vscode-support-menu.png) · [Утверждённый макет](../product/support-menu.png).

## Название

Support Infinite AI Workflow ❤️

## Описание

Infinite AI Workflow keeps your task going in VS Code and JetBrains IDEs. When one account hits a limit, the extension can switch to another in the same tab.

Your donation helps me test integrations and fix bugs. Thank you!

Free for individuals. Organizations need a separate license.

## Проверка

27 декабря 2026 года [публичная страница](https://web.tribute.tg/d/Xmp)
без авторизации ответила HTTP 200. Платёж и зачисление на карту при этой
проверке не выполнялись.

В Chrome без входа заголовок совпал с `og:title`. В `og:description`
сервис сокращает текст, поэтому условие для организаций проверяй на странице.
При следующих правках используй «Донаты и цели» → существующий донат →
«Изменить» → «Название и описание». [Пределы полей](https://wiki.tribute.tg/ru/for-content-creators/donations/donation-request)
составляют 50 и 300 символов соответственно.

По [условиям Tribute для российских банков](https://wiki.tribute.tg/ru/for-content-creators/information-on-russian-banks)
выплаты на российские карты проходят в рублях. [Порог вывода](https://wiki.tribute.tg/ru/for-content-creators/payouts)
составляет 3 000 ₽. Способ получения средств конкретного автора и фактическое
зачисление не видны на публичной странице. В кабинете автора проверь способ
получения рублей и статус последней выплаты. Для подтверждения зачисления
сверь завершённую выплату с поступлением в банке. В журнале проекта достаточно
даты и результата без реквизитов и личных данных.
