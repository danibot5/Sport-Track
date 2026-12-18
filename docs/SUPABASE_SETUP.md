# Настройка на Supabase и стартиране на приложението

Ръководството е стъпка по стъпка. Изпълнява се веднъж от единия член на екипа. После той споделя с другия адреса и публичния ключ на проекта (или го кани в проекта от Supabase → Organization → Team).

## 1. Създаване на проект

1. Отворете https://supabase.com и натиснете **Start your project**. Влезте с GitHub акаунта си.
2. Ако бъдете попитани, създайте организация (Free план).
3. Натиснете **New project**:
   - **Name:** `SportTrack`
   - **Database Password:** натиснете **Generate a password** и я запазете на сигурно място. **Не я слагайте в Git.**
   - **Region:** `Central EU (Frankfurt)` (най-близо до България).
4. Натиснете **Create new project** и изчакайте около 1–2 минути.

## 2. Създаване на таблиците (schema.sql)

1. От лявото меню изберете **SQL Editor** → **New query**.
2. Копирайте цялото съдържание на [`database/schema.sql`](../database/schema.sql), поставете го и натиснете **Run**.
3. Ако Supabase предупреди за „destructive operation“, потвърдете. Предупреждението идва от редовете `drop table if exists`, които позволяват файлът да се пуска повторно.
4. Очакван резултат: `Success. No rows returned`.
5. Проверете в **Table Editor**, че има 9 таблици: `profiles`, `categories`, `exercises`, `plans`, `plan_items`, `workouts`, `workout_items`, `goals`, `body_weights`. До всяка трябва да пише, че RLS е включен.

> ⚠️ Повторно пускане на `schema.sql` **изтрива всички данни** в тези таблици. Акаунтите в Authentication остават, а профилите им се създават отново автоматично. След това пуснете `seed.sql`, за да върнете демо данните.
>
> Ако базата вече е от Етап 3 и има данни, не пускайте `schema.sql`, а [`database/stage4_migration.sql`](../database/stage4_migration.sql). Той добавя новото за Етап 4, без да трие данни.
>
> Бутонът **Save** в SQL Editor само запазва текста на заявката в списъка вляво. Той не променя базата.

## 3. Настройки на влизането (Authentication)

1. **Authentication → Sign In / Providers → Email**: изключете **Confirm email** и запазете.
   Докато разработваме, така не се изпращат имейли до тестови адреси. Supabase ограничава проекти, при които много имейли се връщат като недоставени. Преди публичната версия в Седмица 5 можем да го включим отново.
2. **Authentication → URL Configuration → Site URL**: `http://localhost:5173`.
   След публикуване в GitHub Pages добавете и `https://danibot5.github.io/Sport-Track/` в **Redirect URLs**.

## 4. Тестови акаунти

**Authentication → Users → Add user → Create new user**:

| Имейл | За какво е |
| --- | --- |
| `demo@sporttrack.test` | основен демо акаунт с готови данни |
| `showcase@sporttrack.test` | акаунт за представяне с 12 седмици история от `showcase.sql` |
| `test2@sporttrack.test` | втори акаунт за проверка, че не вижда чуждите данни |
| `admin@sporttrack.test` | администратор; ролята се дава от `seed.sql` |

Задайте парола (поне 8 символа, с буква и цифра) и отметнете **Auto Confirm User**. Паролите се дават на учителя при предаването. В кода не се пазят.

## 5. Тестови данни (seed.sql)

1. **SQL Editor → New query**, поставете съдържанието на [`database/seed.sql`](../database/seed.sql) и натиснете **Run**.
2. Файлът добавя 13 общи упражнения и 3 шаблона и дава роля администратор на `admin@sporttrack.test`, ако акаунтът съществува. Ако съществува `demo@sporttrack.test`, добавя и:
   - 1 собствено упражнение;
   - 2 плана;
   - 6 тренировки за последните 2 седмици;
   - 4 цели и 3 записа на телесно тегло.
3. Датите се смятат спрямо днешния ден, затова файлът може да се пуска отново преди демонстрация. Той изтрива и пресъздава демо данните.
4. За акаунта `showcase@sporttrack.test` пуснете след това [`database/showcase.sql`](../database/showcase.sql). Той създава 3 плана, около 40 тренировки, 8 цели и 12 записа на телесно тегло и също пресъздава данните си при всяко пускане.

## 6. Свързване на приложението

1. В Supabase натиснете **Connect** (горе в средата) или отворете **Project Settings → API Keys**.
2. Копирайте:
   - **Project URL**, например `https://abcd1234.supabase.co`. Копирайте само тази част. Ако някъде видите адрес с `/rest/v1/` накрая, махнете края;
   - **Publishable key** (`sb_publishable_...`). Ако виждате само legacy ключове, вземете **anon public**.
3. В корена на проекта копирайте `.env.example` като `.env` и попълнете двата реда:

   ```text
   VITE_SUPABASE_URL=https://abcd1234.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

4. **Никога не използвайте `secret` / `service_role` ключа в приложението.** Той заобикаля RLS. Файлът `.env` е в `.gitignore` и не се качва в GitHub.

## 7. Стартиране

Нужен е Node.js 20 или по-нов (https://nodejs.org).

```bash
npm install
npm run dev
```

Отворете http://localhost:5173 и влезте с `demo@sporttrack.test`.

Други команди:

```bash
npm test
npm run build
```

## 8. Роля администратор

Администраторът управлява общите упражнения, категориите, шаблоните и ролите от **Админ панел** (`#/admin`). Първият администратор се създава със `seed.sql` или от SQL Editor, а следващите – от раздел **Потребители** в панела:

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'admin@sporttrack.test');
```

## 9. Публикуване във Vercel (Етап 3)

1. Влезте във https://vercel.com с GitHub акаунта, който има достъп до хранилището (безплатен план Hobby).
2. **Add New → Project → Import** и изберете `danibot5/Sport-Track`.
3. Vercel разпознава Vite сам. Проверете настройките: **Framework Preset:** Vite, **Build Command:** `npm run build`, **Output Directory:** `dist`, **Root Directory:** празно (коренът на хранилището).
4. В **Environment Variables** добавете същите две стойности като в `.env`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`

   Тези променливи влизат в кода за браузъра и се виждат от всеки. Затова тук се слага само publishable ключът, никога `secret` / `service_role`.
5. Натиснете **Deploy**. При грешка отворете логовете на build-а, поправете причината и публикувайте отново.
6. В Supabase отворете **Authentication → URL Configuration**. Сложете адреса от Vercel в **Site URL** и го добавете в **Redirect URLs** (заедно с `https://danibot5.github.io/Sport-Track/`).
7. Отворете адреса в частен прозорец и проверете: вход с демо акаунта, нова тренировка, презареждане, BG / EN. Приложението ползва адреси с `#`, затова вътрешна страница като `/#/workouts` се презарежда без допълнителни настройки.
8. Запишете адреса в `README.md`, `docs/WEEK_3_REPORT_DANI.md` и `docs/WEEK_3_REPORT_NIKI.md`. При всеки push в `main` Vercel публикува новата версия сам.

## 10. Публикуване в GitHub Pages

1. GitHub → **Settings → Secrets and variables → Actions → New repository secret**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
2. GitHub → **Settings → Pages → Source: GitHub Actions**.
3. При всеки push в `main` файлът `.github/workflows/deploy.yml` пуска тестовете, прави build и публикува сайта на `https://danibot5.github.io/Sport-Track/`.

## Чести проблеми

| Симптом | Решение |
| --- | --- |
| „Липсва връзка със Supabase“ | Няма `.env` или е попълнен грешно. Рестартирайте `npm run dev` след промяна. |
| „Няма връзка със сървъра“ при вход, въпреки че има интернет | Безплатните Supabase проекти спират след около седмица без заявки. Отворете проекта в https://supabase.com/dashboard и натиснете **Restore project**. След няколко минути работи отново, а данните са запазени. |
| „Възникна неочаквана грешка“ или „Грешен адрес на Supabase“ при вход | `VITE_SUPABASE_URL` трябва да е само `https://xxxx.supabase.co`, без `/rest/v1/` накрая. Натиснете F12 → Console за пълния текст на грешката. |
| „Грешен имейл или парола“ | Проверете акаунта в Authentication → Users и дали е потвърден. |
| „Имейлът не е потвърден“ | Изключете Confirm email (стъпка 3) или потвърдете потребителя ръчно. |
| Таблото е празно | Пуснете `seed.sql` след създаването на `demo@sporttrack.test`. |
