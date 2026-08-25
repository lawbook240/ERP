# Backend — مكتبتي ERP

باك اند حقيقي (Node.js + Express + SQLite) لبرنامج إدارة المكتبة/دار النشر، بيغطي كل الموديولات: المخزن والمخازن المتعددة، الفواتير والمبيعات، العملاء، الموردين، حساب البنك، النظام المحاسبي، الإحصائيات، والمستخدمين والصلاحيات — مع تسجيل دخول حقيقي بـ JWT وكلمات مرور مشفّرة.

## التشغيل

```bash
cd backend
npm install
cp .env.example .env     # عدّل JWT_SECRET لقيمة عشوائية طويلة
npm run dev
```

الخادم هيشتغل على `http://localhost:4000` (أو المنفذ اللي تحدده فى `.env`). قاعدة البيانات SQLite بتتخزن فى ملف `data.db` بيتعمل تلقائياً أول مرة، وبيتزرع فيها بيانات أولية (أدوار، مستخدم مدير، مخازن، حسابات محاسبية، كتاب تجريبي).

## تسجيل الدخول الافتراضي

```
اسم الدخول: admin
كلمة المرور: admin123
```

⚠️ **غيّر كلمة المرور دي فوراً بعد أول تشغيل** عن طريق `PUT /api/users/:id` بكلمة مرور جديدة.

## بنية المشروع

```
backend/
  src/
    server.js          نقطة الدخول
    db.js              الاتصال بقاعدة البيانات + إنشاء الجداول + البيانات الأولية
    utils/jwt.js        توليد والتحقق من التوكن
    middleware/auth.js   التحقق من تسجيل الدخول والصلاحيات
    routes/              كل موديول فى ملف مستقل
```

## المصادقة والصلاحيات

كل الـ endpoints (ماعدا `/api/auth/login`) محتاجة Header:
```
Authorization: Bearer <token>
```

التوكن بترجعه `/api/auth/login`. كل مسار محمي بصلاحية معينة (نفس أقسام الواجهة): `inventory`, `invoices`, `customers`, `suppliers`, `bank`, `accounting`, `stats`, `users`. لو المستخدم مالوش صلاحية القسم بيرجع 403.

## أهم الـ Endpoints

| الطريقة | المسار | الوصف |
|---|---|---|
| POST | /api/auth/login | تسجيل الدخول |
| GET | /api/auth/me | بيانات المستخدم الحالي |
| GET/POST/PUT/DELETE | /api/books | إدارة الكتب |
| POST | /api/books/import | استيراد كتب جماعى (من الاكسيل بعد تحويله JSON) |
| POST | /api/books/stock/transfer | نقل مخزون بين مخازن |
| PUT | /api/books/:id/stock/:warehouseId | تعديل كمية مباشر |
| GET/POST/DELETE | /api/warehouses | إدارة المخازن |
| GET/POST/DELETE | /api/invoices | الفواتير (الإنشاء بيخصم المخزون تلقائياً، الحذف بيرجعه) |
| GET/POST/DELETE | /api/customers | العملاء |
| GET/POST | /api/customers/:id/ledger, /payments | كشف الحساب والتحصيل |
| GET/POST/DELETE | /api/suppliers | الموردين |
| GET/POST/DELETE | /api/suppliers/transactions | حركات الموردين (مشتريات/تسديد) |
| GET/POST/PUT/DELETE | /api/bank | حساب البنك |
| GET/POST/DELETE | /api/accounting/accounts | دليل الحسابات |
| GET/POST/DELETE | /api/accounting/journal | القيود اليومية |
| GET | /api/accounting/ledger/:accountId | دفتر الأستاذ لحساب معين |
| GET | /api/accounting/trial-balance | ميزان المراجعة |
| GET | /api/stats?from=&to= | الإحصائيات والتقارير |
| GET/POST/PUT/DELETE | /api/users | المستخدمين |
| GET/POST/PUT/DELETE | /api/roles | الأدوار والصلاحيات |

## الواجهة (Frontend)

الواجهة الحقيقية بقت فى `/frontend` على مستوى المشروع (مش جوه `backend/` خالص) — مشروع Vite + React كامل بنفس تصميم الـ Artifact الأصلي، متصل بالـ API ده فعلاً (تسجيل دخول حقيقي بـ JWT، وكل موديول بينادي الـ endpoints فوق مباشرة). راجع `README.md` فى جذر المشروع لتفاصيل التشغيل والنشر.

## النشر (Deployment)

- **الباك اند ده تحديداً** (Express + SQLite) **متوافق مع Railway أو Render** (تشغيل عادي طويل الأمد + قرص دائم للـ SQLite)، **مش متوافق مباشرة مع Vercel** لأن Vercel serverless functions مالهاش نظام ملفات دائم يصلح لقاعدة بيانات SQLite. التفاصيل فى README الرئيسي.
- استخدم `CORS_ORIGIN` فى `.env` عشان تحدد دومين الفرونت اند المسموح له بعد النشر (بدل `*` المفتوح فى وضع التطوير).

## ملاحظات مهمة قبل الإنتاج الفعلي

- ده أساس قوي بس مش production-hardened بالكامل: مفيش rate limiting، ولا سجل تدقيق (audit log)، ولا نسخ احتياطي تلقائي لقاعدة البيانات.
- شغّل الخادم دايماً خلف HTTPS فى الإنتاج.
- غيّر `JWT_SECRET` لقيمة عشوائية طويلة ومختلفة عن أي مثال.
- SQLite ممتاز لحجم مكتبة واحدة أو فرعين؛ لو الحجم كبر (فروع كتير، مستخدمين كتير فى نفس اللحظة) يفضل الانتقال لـ PostgreSQL — نفس بنية الكود تقريباً تسمح بده بسهولة.
