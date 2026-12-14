# SportTrack

Уеб приложение за ученици и любители на спорта. Помага им да планират, записват и проследяват тренировките си. Приложението не е медицинска система и не дава здравни съвети.

## Текущ етап

**Етап 3:** работещ основен сценарий с реални данни в Supabase. Има пълен CRUD за тренировки, планове, упражнения и цели, първа версия на собствения алгоритъм (обем, промяна спрямо миналата седмица, напредък към цел) и превод BG / EN на целия интерфейс. Отчети за Седмица 3: [Дани](docs/WEEK_3_REPORT_DANI.md), [Ники](docs/WEEK_3_REPORT_NIKI.md).

Задачите по седмици са в [GitHub Issues](https://github.com/danibot5/Sport-Track/issues). 

**Публикувана версия:** https://sport-track-six.vercel.app (Vercel) · резервно копие: https://danibot5.github.io/Sport-Track/ (GitHub Pages)

**За оценяващите:** след вход отворете **Алгоритми** в менюто – там са всичките 7 алгоритъма, номерирани, с описание, формула, къде се виждат и истинския им код. Превключвателят **Огради в сайта** огражда в розово всяко място, изчислено от алгоритъм, с номера и името му; натискането показва описанието и кода. Пълното описание с примери е в [docs/ALGORITHM.md](docs/ALGORITHM.md).

| Седмица | Резултат | Статус |
| --- | --- | --- |
| 1 | Проучване, план, спецификация, макети, ER диаграма, Issues | ✅ |
| 2 | Начални екрани, навигация, SQL схема, RLS, тестови данни, BG / EN | ✅ |
| 3 | CRUD операции, алгоритъм версия 1, работещ MVP | ✅ |
| 4 | Надграждане на алгоритъма, графики, статистика | ⏳ |
| 5 | Тестване, публикуване, презентация | ⏳ |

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

## Структура

```text
database/      SQL схема (schema.sql) и тестови данни (seed.sql)
docs/          Документация, макети и планиране
src/           Код на приложението
  css/         Стилове
  js/          Логика: връзка със Supabase, вход, маршрути, валидация
  js/views/    Отделните екрани
tests/         Автоматизирани тестове (Vitest)
presentation/  Материали за защитата
.github/       GitHub Actions (тестове и публикуване)
```

## Тестови акаунти

`demo@sporttrack.test` (с демо данни) и `test2@sporttrack.test` (празен, за проверка на правата). Паролите се предоставят отделно при предаването.

## Лиценз

[MIT](LICENSE)
