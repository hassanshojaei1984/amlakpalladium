# Changes — Phase 1 v1.9

- Added monthly partner capital contribution schedule (owner / builder).
- Implemented capital-return-first waterfall, then profit split by agreed shares.
- Prevented distributions before accumulated cash deficits are recovered.
- Added project operating NPV alongside financed cash-flow NPV.
- Added outstanding capital and net partner cash-flow KPIs to the calculator report.
- Persisted partner capital schedule locally and included it in print reporting.
- Added automated tests for waterfall, outstanding capital, funding need, and validation.


## 2026-12-25 — نسخه ۲.۶ ممیزی جامع
- رفع ایراد تخصیص پرداخت در محاسبه مطالبات ماژول پیمانکاری و تفکیک پرداخت‌های معتبر/نامعتبر.
- اصلاح دقت مقدارهای کسری، ساختار ستون‌های صورت‌وضعیت، همگام‌سازی ردیف‌ها و محافظت از سوابق صورت‌وضعیت.
- مدیریت خطاهای localStorage در ماشین‌حساب اصلی و اصلاح نسخه درج‌شده در گزارش.
- حذف ارجاع‌های رسانه‌ای پنهان و مفقود، اصلاح fragment جست‌وجو و پاک‌سازی آزمون یتیم ماژول غایب.
- آزمون نهایی: ۱۲۱ آزمون خودکار موفق؛ ۴۹ صفحه با صفر خطا/هشدار و صفر پیوند داخلی خراب.


## 2026-12-25 — سراسری‌سازی و تثبیت تم (v2.9)
- تقویت تم تاریک در سطح اجزای مشترک و قدیمی سایت، شامل سطح‌های محتوا، فرم‌ها، جدول‌ها، فیلترها، نتایج جست‌وجو، کارت‌ها و نوار پایین.
- حفظ کنتراست سفید در هیروها و بخش‌های عمداً تیره در حالت تاریک.
- به‌روزرسانی نسخه cache فایل‌های `theme.css` و `theme.js` در تمام ۴۹ صفحه عمومی.
- همگام‌سازی وضعیت دکمه‌های «سریع» و «حرفه‌ای» از طریق `aria-pressed` و `data-selected` و تعریف استایل قطعی برای حالت فعال/غیرفعال در هر دو تم.
- افزودن آزمون رگرسیون برای وضعیت انتخاب سطح محاسبه.
- نتیجه آزمون‌ها: ۴۱ آزمون موفق؛ ابزار بررسی ساختار: ۴۹ صفحه، صفر خطا و صفر هشدار.


## v2.10 — یکپارچه‌سازی پوسته ماشین‌حساب با سایت (2026-12-25)
- هدر اصلی سایت به صفحه ماشین‌حساب اضافه شد: لوگو، منوی کامل، جستجوی سراسری و منوی موبایل.
- فوتر اصلی سایت با لینک‌های صفحات، اطلاعات تماس، نشانی و شبکه‌های اجتماعی اضافه شد.
- نوار تماس سریع موبایل مطابق صفحات اصلی اضافه شد.
- کلاس ناوبری داخلی ماشین‌حساب از `.nav` به `.calc-tabs` تغییر کرد تا با منوی اصلی سایت تداخل CSS/JavaScript نداشته باشد.
- پوسته مشترک `styles.css`, `theme.css`, `theme.js`, `app.js` و `analytics.js` در صفحه ماشین‌حساب بارگذاری می‌شود؛ منطق محاسبات دست‌نخورده باقی مانده است.
- تم محلی مستقل ماشین‌حساب حذف شد و کنترل تم مشترک سایت در هدر قرار می‌گیرد.
