# התקנה ושיח הראשון

## VS Code

1. ב-VS Code 1.99 או מאוחר יותר, פתחו את **הרחבות** ותמצאו את [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) על ידי **Darklight**. חפש את `Darklight.octoai-infinite` ובחר **התקן**.
2. עבור התקנה ידנית, הורד את **VSIX** מ- [הודעות](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) עבור Windows, Linux או macOS ואת הארכיטקטורה המתאימה x64 או ARM64. בחר **הרחבות → … → התקן מ- VSIX...** ובחר את הקובץ הזה.
3. פתח תיקיה אמינה שאתה מכיר. בחר את הסמל של התמנון בסרגל הפעילויות או הפעל את **Infinite AI Workflow: פתיחת צ׳אט** בפלטה של הפקודות.
4. הממשק מתחיל באנגלית. השתמש בכדור הארץ ליד שדה ההודעה או **☰ → Open Settings → General → Interface language**. בחר **Follow VS Code** כדי להתאים את העורך. פלטת הפקודות תמיד עוקבת אחר שפת העורך.

## JetBrains

בגרסה של IDE 2026.1 או מאוחר יותר, פתחו את **Settings → Plugins → Marketplace**, חפשו את [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) ובחרו את **Install**. עבור התקנה ידנית מ- 2024.3, הורד את התוסף JetBrains ZIP עבור הפלטפורמה שלך. בחר את הארכיון הלא פגום ב **Settings → Plugins → ⚙ → Install Plugin from Disk…**.

התחל מחדש אם נדרשת. פתחו פרויקט מקומי אמיתי ובחרו **View → Tool Windows → Infinite AI Workflow → New chat**. השתמש בפעולות חלון הכלים עבור הגדרות וניהול רישיון.

## לפני שאתה שולח

אישר את השימוש שלך. ב VS Code רץ **Infinite AI Workflow: License** (`octoaiInfinite.license`). הבחירה מאוחסנת מקומית. אנשים פרטיים יכולים להשתמש בפרויקט בחינם, כולל עבודה של לקוחות מסחריים. ארגונים זקוקים לרישיון בתשלום כדי לעבוד בשםיהם. ראו [תנאי המיזם](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) או [בקשה לרישיון](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml).

1. פתחו את **☰ → פתיחת הגדרות → חיבורים → הוספת חיבור** ו [בחר דוגמן או סוכן](connections.md).
2. בחר **צ׳אט חדש** או **שמור והתחל שיחה**. עבור ההפעלה הראשונה של הסוכן שלך בחר **קריאה בלבד** ובדוק את התיקיה.
3. שאל "הציע שני שדות לדוח הזמנות". לאחר התשובה שאל "השתמש בשדות האלה בכותרת CSV". בדוק שהם חזרו על אותם שמות. המבחן הזה לא דורש מידע פרטי או גישה לקבצים.
4. פתח מחדש את השיחה מהרשימה. בדוק את שני המסרונים, שם החיבור ומודל. אם התשובה חסרה, ראו [פתרון בעיות](troubleshooting.md).

![דוגמה למשימה, היסטוריה של שיחה ושינויים לבחינה ב VS Code](../../../media/marketplace-workbench.png)

## שדרוג

סיים את העבודה הפעילה קודם. כאשר מעדכנים מ- 0.7.x, כבשו את ההרחבה הישנה, שמרו על המידע שלה והתחל מחדש את כל חלונות VS Code. בדוק את ההיסטוריה והחשבונות לפני הסרת התקנת הישן. [יצוא הגדרות](transfer.md) חוסמת את נתוני ההרשמה.
