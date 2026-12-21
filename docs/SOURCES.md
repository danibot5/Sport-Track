# Източници и лицензи

## Библиотеки

| Библиотека | Употреба | Лиценз | Адрес |
| --- | --- | --- | --- |
| @supabase/supabase-js | връзка с базата данни и вход | MIT | https://github.com/supabase/supabase-js |
| Vite | dev сървър и build | MIT | https://vite.dev |
| Vitest | автоматизирани тестове | MIT | https://vitest.dev |
| jsdom | тестове на екраните без браузър | MIT | https://github.com/jsdom/jsdom |
| three.js 0.187.0 | 3D фигурата с мускулите и 3D графиката в „Прогрес“ | MIT | https://threejs.org |
| Chart.js 4.6.2 | графики на страницата на упражнение и в профила; в „Прогрес“ – само ако браузърът не поддържа 3D | MIT | https://www.chartjs.org |

Само за подготовка на документите, не са част от приложението: marked (MIT), mermaid (MIT) и Paged.js (MIT) за PDF файловете; PptxGenJS (MIT) и qrcode (MIT) за презентацията; Playwright (Apache-2.0) и PGlite (Apache-2.0) за тестовете в браузър и на базата.

Всички изброени лицензи са съвместими с GNU GPL v3, под който е кодът на SportTrack.

## Услуги

| Услуга | Употреба | Адрес |
| --- | --- | --- |
| Supabase | PostgreSQL, Auth, RLS | https://supabase.com/docs |
| Vercel | публикуване на приложението | https://vercel.com/docs |
| GitHub Pages | резервно публикуване | https://docs.github.com/pages |

## Изображения, иконки и шрифтове

- Логото (`src/favicon.svg`) е създадено от екипа като прост SVG.
- 3D тялото (`src/models/body.bin` и олекотеният `body-small.bin` за малките фигури) е направено от модела „realistic male body“ в [Human Base Meshes v1.4.1](https://www.blender.org/download/demo-files/) на Blender Studio, лиценз CC0. Скриптът `models/build_body.py` (за Blender 5.3) очертава 13-те мускула, изглажда лицето и намалява размера му.
- Женското тяло (`src/models/body-female.bin` и `body-female-small.bin`) е от модела „realistic female body“ в същия пакет, със същия лиценз CC0. Прави го същият скрипт: двата модела имат еднаква мрежа, затова мускулите се ползват общо, а файловете съдържат само формата. Гърдите са по-големи и по-заоблени от оригинала, за да се различава по-ясно от мъжката фигура. Косата на двете фигури, опашката и брадата не са от пакета: прави ги скриптът.
- Плоската фигура, която се показва, ако браузърът не поддържа 3D (`src/js/muscles.js`) е собствена SVG рисунка, генерирана с ИИ за проекта. Идеята за оцветени мускули е от Hevy (виж RESEARCH.md); не са използвани техни изображения или видеа.
- Шрифтове: [Onest](https://github.com/simpals/onest) за текста и [Unbounded](https://github.com/googlefonts/unbounded) за заглавните числа. И двата са под лиценза SIL Open Font License 1.1 и поддържат кирилица. Файловете са в `src/fonts/` заедно с лицензите им и се зареждат от самия сайт, без външни заявки.
- Иконите в менюто са прости SVG линии, нарисувани за проекта.
- Не се използват снимки и звуци от външни източници.

## Документация, използвана при разработката

1. Supabase, „Row Level Security“: https://supabase.com/docs/guides/database/postgres/row-level-security
2. Supabase, „Managing user data“ (тригер за профили): https://supabase.com/docs/guides/auth/managing-user-data
3. Supabase JavaScript Reference: https://supabase.com/docs/reference/javascript
4. MDN Web Docs, HTML/CSS/JavaScript: https://developer.mozilla.org

## Проучени сходни решения

Виж [RESEARCH.md](RESEARCH.md): Strava, Strong, Hevy.
