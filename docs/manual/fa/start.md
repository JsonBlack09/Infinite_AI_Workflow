# نصب و اولین گپ

## VS Code

1. در VS Code 1.99 یا بعدتر، باز کنید **پسوندها** و پیدا کردن [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) توسط **Darklight**. جستجو برای `Darklight.octoai-infinite` و انتخاب **نصب**.
2. برای نصب دستی، **VSIX** را از [انتشار](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) برای Windows، Linux یا macOS و معماری x64 یا ARM64 مطابقت دانلود کنید. **پسوندها → … → نصب از VSIX...** را انتخاب کنید و آن پرونده را انتخاب کنید.
3. باز کردن یک پوشۀ قابل اعتماد که می‌شناسید. برگزیدن شمایل octopus در نوار فعالیت یا اجرا کردن **Infinite AI Workflow: باز کردن گفت‌وگو** در پالت فرمان.
4. این زبان در آغاز به زبان انگلیسی بود. از کره در کنار کادر پیام یا **☰ → Open Settings → General → Interface language** استفاده کنید. برای تطابق با ویرایشگر، **Follow VS Code** را انتخاب کنید. زبان برنامه‌نویسی کامپایلر معمولاً به زبان برنامه‌نویسی‌اش اشاره دارد.

## JetBrains

در یک نسخه IDE 2026.1 یا بعدتر، باز کنید **Settings → Plugins → Marketplace**، پیدا کنید [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) و انتخاب کنید **Install**. برای نصب دستی از 2024.3 ، پلاگین ZIP JetBrains را برای پلت فرم خود دانلود کنید. آرشیو سالم را در **Settings → Plugins → ⚙ → Install Plugin from Disk…** انتخاب کنید.

اگر خواسته شد، دوباره شروع کنید. یک پروژه محلی معتبر را باز کنید و **View → Tool Windows → Infinite AI Workflow → New chat** را انتخاب کنید. برای تنظیمات و مدیریت مجوز از اعمال پنجرۀ ابزار استفاده کنید.

## قبل از اينکه بفرستي

استفاده‌ات رو تأييد کن در VS Code اجرا کنید **Infinite AI Workflow: License** (`octoaiInfinite.license`). انتخاب محلی ذخیره شده‌است. افراد می‌توانند از پروژه به صورت رایگان استفاده کنند، از جمله کارهای تجاری مشتری. سازمان‌ها برای کار از طرف خود نیاز به مجوز پرداختی دارند. به [پروژه](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) یا [درخواست مجوز](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml) مراجعه کنید.

1. باز کردن **☰ → باز کردن تنظیمات → اتصال‌ها → افزودن اتصال** و [انتخاب مدل یا عامل](connections.md)
2. انتخاب **گفت‌وگوی جدید** یا **ذخیره و آغاز گپ**. برای اولین اجرا، **فقط خواندنی** را انتخاب کنید و پوشه را چک کنید.
3. پرسش " پیشنهاد دو حوزه برای یک گزارش سفارشات " پس از پاسخ پرسش " استفاده از این حوزه‌ها در یک سرآیندهای CSV " بررسی کنید که نام‌های مشابه برگردند. این آزمون نیازی به داده‌های خصوصی یا دسترسی به فایل ندارد.
4. بازگشایی مکالمه از فهرست. دوتا پيغام رو چک کنيد، اسم و مدل اتصال اگر پاسخ گم شده باشد، به [حل مشکل](troubleshooting.md) مراجعه کنید.

![نمونه کار، تاریخچه گپ و تغییرات برای بررسی در VS Code](../../../media/marketplace-workbench.png)

## ارتقا

اول کار فعال را تمام کن. هنگام ارتقا از 0.7.x، افزونه قدیمی را غیرفعال کنید، داده‌های آن را نگه دارید و همه پنجره‌های VS Code را دوباره شروع کنید. بررسی تاریخچه و حساب‌ها قبل از حذف نصب قدیمی. [صادرات تنظیمات](transfer.md) داده‌های ورود را حذف می‌کند.
