# مكتبتي ERP — المشروع الكامل

نظام ERP كامل لإدارة مكتبة/دار نشر: مخزن كتب بمخازن متعددة، فواتير مبيعات، عملاء وموردين بحسابات جارية، حساب بنكي، نظام محاسبي بقيود يومية ودفتر أستاذ وميزان مراجعة، إحصائيات، ونظام مستخدمين وأدوار وصلاحيات حقيقي.

```
.
├── backend/     Node.js + Express + SQLite — الـ API الحقيقي (تسجيل دخول JWT، صلاحيات على مستوى السيرفر)
└── frontend/    React + Vite — نفس تصميم وواجهة الـ Artifact الأصلي، متصلة بالباك اند فعلاً
```

## التشغيل محلياً

```bash
# الباك اند
cd backend
npm install
cp .env.example .env
npm run dev            # يشتغل على http://localhost:4000

# الفرونت اند (فى تيرمنال تاني)
cd frontend
npm install
cp .env.example .env   # VITE_API_URL=http://localhost:4000/api
npm run dev            # يشتغل على http://localhost:5173
```

دخول افتراضي: `admin` / `admin123` — **غيّرها فوراً** بعد أول دخول من قسم "المستخدمين والصلاحيات".

---

## النشر (Deployment)

### ⚠️ نقطة مهمة قبل ما تبدأ

**Vercel ممتاز للفرونت اند، لكنه مش مناسب للباك اند ده كما هو.** الباك اند بيستخدم SQLite (ملف قاعدة بيانات على القرص) وExpress سيرفر شغال باستمرار — وVercel بيشتغل بنظام serverless functions مالهاش نظام ملفات دائم، فأي بيانات تتكتب هتتمسح بين الطلبات. الحل الأنسب:

- **الفرونت اند** → **Vercel** (مثالي له، مجاني، سريع)
- **الباك اند** → **Railway** أو **Render** (بيدعموا تشغيل مستمر + قرص دائم لملف SQLite، وعندهم باقة مجانية كويسة، ونفس سهولة النشر من GitHub زي Vercel بالظبط)

لو مصمم إن كل حاجة تبقى على Vercel فقط، الحل هو تحويل قاعدة البيانات من SQLite لقاعدة بيانات سحابية زي Vercel Postgres أو Neon أو Supabase — ده تغيير إضافي فى كود الباك اند (استبدال `better-sqlite3` بعميل Postgres)، وممكن أعمله لو تحب كخطوة تانية.

### الخطوات

**1) ارفع المشروع كله على GitHub** (مجلد واحد فيه `backend/` و`frontend/` جنب بعض — بالظبط زي ما هو).

**2) انشر الباك اند على Railway (أو Render):**
- اربط حساب GitHub، اختار الريبو
- **Root Directory**: `backend`
- **Build Command**: `npm install`
- **Start Command**: `npm start`
- ضيف Environment Variables:
  - `JWT_SECRET` = قيمة عشوائية طويلة (غيّرها عن أي مثال)
  - `CORS_ORIGIN` = هتحطها بعد ما تاخد رابط الفرونت اند من Vercel (الخطوة الجاية)
  - `PORT` غالباً مش محتاج تحدده يدوي، المنصة بتحدده تلقائي
- بعد النشر هتاخد رابط زي `https://your-backend.up.railway.app`

**3) انشر الفرونت اند على Vercel:**
- Import Project من نفس الريبو على GitHub
- **Root Directory**: `frontend`
- Vercel هيكتشف Vite تلقائياً (Build Command: `npm run build`, Output: `dist`)
- ضيف Environment Variable:
  - `VITE_API_URL` = `https://your-backend.up.railway.app/api` (رابط الباك اند من الخطوة اللي فاتت + `/api`)
- Deploy — هتاخد رابط زي `https://your-project.vercel.app`

**4) ارجع لإعدادات الباك اند على Railway/Render وحدّث:**
- `CORS_ORIGIN` = `https://your-project.vercel.app` (رابط الفرونت اند بالظبط، من غير `/` فى الآخر)
- أعد تشغيل الخدمة (Redeploy) عشان يطبّق المتغيّر الجديد

**5) افتح رابط Vercel وسجّل دخول** بـ `admin` / `admin123`، وغيّرها فوراً.

---

## ملاحظات أمان قبل الاستخدام الفعلي

- غيّر كلمة مرور الأدمن الافتراضية فوراً.
- استخدم `JWT_SECRET` عشوائي وطويل، ومختلف بين كل بيئة (تطوير/إنتاج).
- خلّي `CORS_ORIGIN` محدد بدومين الفرونت اند بالظبط فى الإنتاج، مش `*`.
- الباك اند حالياً بدون rate limiting أو audit log — أساس قوي للبدء، مش production-hardened 100%.
- خد نسخة احتياطية دورية من ملف `data.db` (أو انقل لقاعدة بيانات مُدارة زي Postgres لو المشروع كبر).
