# SportTrack

Уеб приложение за ученици и любители на спорта. Помага им да планират, записват и проследяват тренировките си. Приложението не е медицинска система и не дава здравни съвети.

## Текущ етап

**Етап 4:** завършени функции, роли „Потребител“ и „Администратор“, админ панел (общи упражнения, категории, шаблони, потребители, статистика), собствен алгоритъм от осем части, графики, превод BG / EN, тестове и документация. Отчети за Седмица 4: [Дани](docs/WEEK_4_REPORT_DANI.md), [Ники](docs/WEEK_4_REPORT_NIKI.md). Промените по версии са в [CHANGELOG.md](CHANGELOG.md).

Задачите по седмици са в [GitHub Issues](https://github.com/danibot5/Sport-Track/issues). 

**Публикувана версия:** https://sport-track-six.vercel.app (Vercel) · резервно копие: https://danibot5.github.io/Sport-Track/ (GitHub Pages)

**Като приложение:** SportTrack може да се инсталира на телефон (iPhone и Android) и на компютър (Chrome или Edge) направо от сайта, а за Windows има и програма `.exe` ([desktop/](desktop/README.md)) – стъпките са в [ръководството](docs/USER_GUIDE.md#стартиране).

**Демо видео (2:39 мин):** [гледайте в браузъра](https://sport-track-six.vercel.app/SportTrack-demo.mp4) – план и запис на тренировка с нов рекорд, „Огради в сайта“ и сметката, цели и „Прогрес“, админ панел, BG / EN и тъмна тема.

**Админ панел:** https://sport-track-six.vercel.app/#/admin (само с администраторски акаунт)

**За оценяващите:** след вход с **администраторския** тестов акаунт отворете **Алгоритми** в менюто (за обикновените потребители страницата е скрита) – там са всичките 8 алгоритъма, номерирани, с описание, формула, къде се виждат и истинския им код. Превключвателят **Огради в сайта** огражда в розово всяко място, изчислено от алгоритъм, с номера и името му; натискането показва описанието и кода. Пълното описание с примери е в [docs/ALGORITHM.md](docs/ALGORITHM.md).

| Седмица | Резултат | Статус |
| --- | --- | --- |
| 1 | Проучване, план, спецификация, макети, ER диаграма, Issues | ✅ |
| 2 | Начални екрани, навигация, SQL схема, RLS, тестови данни, BG / EN | ✅ |
| 3 | CRUD операции, алгоритъм версия 1, работещ MVP | ✅ |
| 4 | Админ панел и роли, надграден алгоритъм, графики, тестване, документация, презентация | ✅ |
| 5 | Представяне, демонстрация и защита | ⏳ |

## Технологии

HTML5, CSS3, JavaScript (ES6+ модули), [Vite](https://vite.dev), [Supabase](https://supabase.com) (PostgreSQL, Auth, RLS), [Vitest](https://vitest.dev), GitHub Actions, GitHub Pages и Vercel, [Chart.js](https://www.chartjs.org) за графиките.

## Бързо стартиране

1. Настройте Supabase проект по [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md).
2. Копирайте `.env.example` като `.env` и попълнете адреса и публичния ключ.
3. Стартирайте:

```bash
npm install
npm run dev
```

Приложението се отваря на http://localhost:5173.

| Команда | Действие |
| --- | --- |
| `npm run dev` | стартира приложението локално |
| `npm test` | пуска автоматизираните тестове |
| `npm run build` | създава версия за публикуване в `dist/` |

## Документация

- [Техническа документация (PDF)](docs/PROJECT_DOCUMENTATION.pdf)
- [Ръководство за потребителя (PDF)](docs/USER_GUIDE.pdf)
- [Презентация](presentation/README.md)
- [Демо видео (2:39 мин)](https://sport-track-six.vercel.app/SportTrack-demo.mp4)
- [Проучване](docs/RESEARCH.md)
- [План на проекта](docs/PROJECT_PLAN.md)
- [Алгоритъм](docs/ALGORITHM.md)
- [Продуктова спецификация](docs/PRODUCT_SPEC.md)
- [ER диаграма и RLS политики](docs/ER_DIAGRAM.md)
- [Макети](docs/mockups/index.html)
- [Настройка на Supabase](docs/SUPABASE_SETUP.md)
- [Ръководство за потребителя](docs/USER_GUIDE.md)
- [Тестове](docs/TESTS.md)
- [Използване на ИИ](docs/AI_USAGE.md)
- [Източници и лицензи](docs/SOURCES.md)
- [Списък с GitHub Issues](docs/GITHUB_ISSUES.md)
- [Отчет за седмица 1](docs/WEEK_1_REPORT.md)
- [Отчет за седмица 2](docs/WEEK_2_REPORT.md)
- Отчет за седмица 3: [Дани](docs/WEEK_3_REPORT_DANI.md), [Ники](docs/WEEK_3_REPORT_NIKI.md)
- Отчет за седмица 4: [Дани](docs/WEEK_4_REPORT_DANI.md), [Ники](docs/WEEK_4_REPORT_NIKI.md)

PDF файловете се правят от `docs/PROJECT_DOCUMENTATION.md` и `docs/USER_GUIDE.md`. След промяна пуснете `npx vite docs`, отворете `/print.html?doc=PROJECT_DOCUMENTATION.md` (или `?doc=USER_GUIDE.md`) в Chrome, изчакайте страниците да се подредят и изберете печат → „Запазване като PDF“.

## Структура

```text
database/      SQL схема (schema.sql), миграция за Етап 4 и тестови данни (seed.sql, showcase.sql)
docs/          Документация, макети и планиране
models/        Скрипт за Blender, който прави 3D фигурата
src/           Код на приложението
  css/         Стилове
  js/          Логика: връзка със Supabase, вход, маршрути, валидация
  js/views/    Отделните екрани
  models/      Готовият 3D модел за сайта
tests/         Автоматизирани тестове (Vitest)
presentation/  Материали за защитата
.github/       GitHub Actions (тестове и публикуване)
```

## Тестови акаунти

`showcase@sporttrack.test` (12 седмици история, за представяне), `demo@sporttrack.test` (с демо данни), `test2@sporttrack.test` (празен, за проверка на правата) и `admin@sporttrack.test` (администратор). Паролите се предоставят отделно при предаването.

## Лиценз

[GNU GPL v3](LICENSE)
