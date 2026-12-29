# التركيب والدردشة الأولى

## VS Code

1. في VS Code 1.99 أو بعد ذلك، تفتح **التمديدات** وتجد [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) بواسطة **Darklight**. البحث عن `Darklight.octoai-infinite` واختار **تثبيت**.
2. وللتركيب اليدوي، تنزيل **VSIX** من [الإفراج عن الموظفين](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) لـ Windows أو Linux أو macOS والبنية المناظرة x64 أو ARM64. اختار **التمديدات → … → تثبيت من VSIX...** وانتخب ذلك الملف.
3. افتح مجلد موثوق به تعرفه انقر على رمز الأخطبوط في شريط الأنشطة أو أطلق **Infinite AI Workflow: فتح المحادثة** في Palette Command.
4. وتبدأ الواجهة باللغة الإنكليزية. استخدم الكرة الأرضية بجانب حقل الرسالة أو **☰ → Open Settings → General → Interface language**. اختار **Follow VS Code** لمطابقة المحرر. تتبع Palette Command دائماً لغة المحرر.

## JetBrains

في نسخة IDE 2026.1 أو لاحقة، افتح **Settings → Plugins → Marketplace**، واختر [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) ثم اختر **Install**. لإجراء التركيب اليدوي من 2024.3، قم بتنزيل ملحق JetBrains ZIP لنظامك. انتقِ الأرشيف السليم في **Settings → Plugins → ⚙ → Install Plugin from Disk…**.

إعادة التشغيل إذا طُلب منها ذلك. افتح مشروع محلي موثوق به واختار **View → Tool Windows → Infinite AI Workflow → New chat**. استخدم إجراءات نافذة الأداة لإدارة الإعدادات والتراخيص.

## قبل أن ترسل

أكد استخدامك في VS Code تشغيل **Infinite AI Workflow: License** (`octoaiInfinite.license`). يتم تخزين الاختيار محليا. ويمكن للأفراد استخدام المشروع مجاناً، بما في ذلك العمل التجاري للزبائن. وتحتاج المنظمات إلى ترخيص مدفوع الأجر للعمل نيابة عنها. انظر [شروط المشروع](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) أو [طلب ترخيص](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml).

1. تفتح **☰ → فتح الإعدادات → الاتصالات → إضافة اتصال** و [اختار نموذج أو وكيل](connections.md).
2. اختار **محادثة جديدة** أو **حفظ وبدء المحادثة**. لتشغيل أول وكيل لك، اختر **للقراءة فقط** وتحقق من المجلد.
3. فسألوا &quot; اقترح حقلين لتقرير الطلبات &quot; . وبعد الإجابة سألوا &quot; استخدم هذين الحقلين في عنوان CSV &quot; ؛ وتحققوا من أن نفس الأسماء تظهر مرة أخرى. هذا الاختبار لا يحتاج إلى بيانات خاصة أو الوصول إلى الملفات.
4. أعيد فتح المحادثة من القائمة. تحقق من الرسائل، اسم الاتصال والنموذج. وإذا لم يرد الرد، انظر [حل المشاكل](troubleshooting.md).

![مثال لمهمة وتاريخ الدردشة والتغييرات لاستعراضها في VS Code](../../../media/marketplace-workbench.png)

## التحسينات

أنتهي من العمل النشط أولاً. عند الارتقاء من 0.7.x، تعطيل التوسيع القديم، والاحتفاظ ببياناته وإعادة تشغيل جميع نوافذ VS Code. التحقق من التاريخ والحسابات قبل إزالة التركيب القديم. [تصدير الإعدادات](transfer.md) لا تشمل بيانات الدخول.
