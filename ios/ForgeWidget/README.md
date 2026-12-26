# ForgeWidget — iOS Home Screen Widget (WidgetKit)

ווידג'ט למסך הבית של האייפון: מציג את התקדמות המשימות היומיות, את הרצף
הנוכחי, והאם היום הוא יום אימון — בעברית, עם פריסה מימין לשמאל.

## איך זה עובד

1. אפליקציית Forge (ה־web app בתוך Capacitor) מחשבת בכל טעינת מסך הבית
   snapshot קטן — ראו `src/lib/widgetData.ts` (`buildWidgetSnapshot` /
   `updateWidgetData`) — וכותבת אותו כ־JSON למפתח `forge.widget` ב־UserDefaults
   של ה־App Group המשותף, דרך `@capacitor/preferences` עם
   `configure({ group: "group.com.forge.app" })`. בדפדפן (`web`) לא נכתב כלום.
2. התוסף הזה (`ForgeWidget`) קורא את אותו מפתח מאותו App Group בכל בניית
   Timeline, ומציג אותו. ה־Timeline מתרענן אחרי חצות כדי שה"היום" יתחלף בזמן.

## App Group ID

```
group.com.forge.app
```

## הוספה לפרויקט ב־Xcode (נדרש Mac עם Xcode)

> **לא נבנה כאן** — אין בסביבה הזו Mac / Xcode, ולכן הקוד לא עבר build
> ב־Xcode ולא נבדק על מכשיר אמיתי. יש לבנות ולאמת ב־Xcode לפני שחרור.

1. פתחו את פרויקט ה־iOS של Capacitor ב־Xcode (`ios/App/App.xcodeproj`).
2. הוסיפו target חדש: **File → New → Target → Widget Extension**,
   שם: `ForgeWidget`, והעתיקו לתוכו את `ForgeWidget.swift` ו־`ForgeWidgetView.swift`.
3. ב־**Signing & Capabilities** של שני ה־targets (האפליקציה `App` והתוסף
   `ForgeWidget`) הוסיפו את ה־capability **App Groups** וסמנו את הקבוצה
   `group.com.forge.app` (צרו אותה אם היא לא קיימת).
4. ודאו ש־`@capacitor/preferences` מותקן באפליקציה (הוא כותב ל־App Group רק
   אחרי `Preferences.configure({ group })` — ראו `src/lib/widgetData.ts`).
5. בנו (Build) את שני ה־targets, הריצו על מכשיר/סימולטור, והוסיפו את הווידג'ט
   ממסך הבית (לחיצה ארוכה → `+` → Forge).

## קבצים

- `ForgeWidget.swift` — ה־Widget, ה־Provider וה־Timeline; קריאת ה־snapshot
  מ־UserDefaults של ה־App Group.
- `ForgeWidgetView.swift` — תצוגת SwiftUI בעברית (RTL): משימות, רצף, יום אימון.
- `README.md` — הקובץ הזה.

## מגבלות ידועות

- אם האפליקציה לא נפתחה לאחרונה, הווידג'ט מציג את ה־snapshot האחרון שנכתב
  (ייתכן מאתמול) — WidgetKit לא יכול להריץ את אפליקציית ה־web ברקע.
- ה־widget לא תומך ב־Live Activities; רענון מתבצע לפי ה־Timeline (אחרי חצות
  ובכל פתיחת אפליקציה).
