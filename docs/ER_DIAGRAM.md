# ER диаграма и модел на данните

Моделът е реализиран в [`database/schema.sql`](../database/schema.sql), а тестовите данни – в [`database/seed.sql`](../database/seed.sql).

В Етап 4 добавихме таблицата `categories` и тренировъчните шаблони (планове без собственик), които администраторът управлява от панела.

В Седмица 2 добавихме таблиците `plans` и `plan_items`. Без тях задължителната функционалност „Планове“ нямаше къде да се пази. Добавихме и поле `role` в `profiles` за потребителски роли.

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "има"
  PROFILES |o--o{ EXERCISES : "създава"
  PROFILES |o--o{ PLANS : "съставя"
  CATEGORIES ||--o{ EXERCISES : "групира"
  PROFILES ||--o{ WORKOUTS : "записва"
  PROFILES ||--o{ GOALS : "поставя"
  PROFILES ||--o{ BODY_WEIGHTS : "записва"
  EXERCISES |o--o{ GOALS : "е цел на"
  PLANS ||--o{ PLAN_ITEMS : "съдържа"
  EXERCISES ||--o{ PLAN_ITEMS : "е включено в"
  PLANS |o--o{ WORKOUTS : "е основа за"
  WORKOUTS ||--o{ WORKOUT_ITEMS : "съдържа"
  EXERCISES ||--o{ WORKOUT_ITEMS : "е изпълнено като"

  PROFILES {
    uuid id PK "= auth.users.id"
    text display_name "2-50 символа"
    text role "user | admin"
    timestamptz created_at
  }
  CATEGORIES {
    text id PK "например strength"
    text name_bg "2-30 символа, уникално"
    text name_en "2-30 символа, уникално"
    timestamptz created_at
  }
  EXERCISES {
    uuid id PK
    uuid user_id FK "NULL = общо упражнение"
    text name "2-60 символа"
    text category FK
    boolean uses_weight
    text_array muscles "натоварвани мускули"
    timestamptz created_at
  }
  PLANS {
    uuid id PK
    uuid user_id FK "NULL = шаблон"
    text name "2-60 символа"
    text description "до 500 символа"
    timestamptz created_at
  }
  PLAN_ITEMS {
    uuid id PK
    uuid plan_id FK
    uuid exercise_id FK
    integer position ">= 1"
    integer target_sets "1-20"
    integer target_reps "1-200"
    numeric target_weight_kg "0-1000"
    integer target_duration_minutes "1-600"
  }
  WORKOUTS {
    uuid id PK
    uuid user_id FK
    uuid plan_id FK "може NULL"
    text title "2-80 символа"
    date workout_date
    text notes "до 1000 символа"
    smallint rpe "трудност 1-10, може NULL"
    timestamptz created_at
  }
  WORKOUT_ITEMS {
    uuid id PK
    uuid workout_id FK
    uuid exercise_id FK
    integer set_number "1-50"
    integer repetitions "0-1000"
    numeric weight_kg "0-1000"
    integer duration_minutes "0-600"
  }
  GOALS {
    uuid id PK
    uuid user_id FK
    text title "2-80 символа"
    text goal_type "workouts_per_week | weekly_volume | exercise_weight | custom"
    uuid exercise_id FK "само при exercise_weight"
    numeric target_value "> 0"
    text unit "1-20 символа"
    date due_date
    boolean completed
    timestamptz created_at
  }
  BODY_WEIGHTS {
    uuid id PK
    uuid user_id FK
    date measured_on "по един запис на ден"
    numeric weight_kg "20-400"
    timestamptz created_at
  }
```

## Таблици и връзки

| Таблица | Първичен ключ | Външни ключове | Поведение при изтриване |
| --- | --- | --- | --- |
| `profiles` | `id` | `id → auth.users.id` | изтрива се заедно с потребителя |
| `categories` | `id` | – | използвана категория не може да се изтрие |
| `exercises` | `id` | `user_id → profiles.id`, `category → categories.id` | изтриват се с профила; `NULL` = общо упражнение |
| `plans` | `id` | `user_id → profiles.id` | изтриват се с профила; `NULL` = шаблон |
| `plan_items` | `id` | `plan_id → plans.id`, `exercise_id → exercises.id` | изтриват се с плана; упражнение в план не може да се изтрие |
| `workouts` | `id` | `user_id → profiles.id`, `plan_id → plans.id` | изтриват се с профила; при изтрит план `plan_id` става `NULL` |
| `workout_items` | `id` | `workout_id → workouts.id`, `exercise_id → exercises.id` | изтриват се с тренировката; използвано упражнение не може да се изтрие |
| `goals` | `id` | `user_id → profiles.id`, `exercise_id → exercises.id` | изтриват се с профила; упражнение, което е нечия цел, не може да се изтрие |
| `body_weights` | `id` | `user_id → profiles.id` | изтриват се с профила; уникални по потребител и дата |

## Ограничения (constraints)

- Текстовите полета имат проверка за дължина (`check (char_length(trim(...)) between ...)`).
- Тип цел и роля приемат само изброените стойности, а категорията трябва да съществува в `categories`.
- Всеки ред в `workout_items` и `plan_items` трябва да има повторения **или** продължителност.
- Повторения, тежест и минути не могат да са отрицателни и имат разумен горен лимит.
- Един потребител не може да има две упражнения с едно и също име (без значение от главни и малки букви). Същото важи и за общите упражнения.
- Профилът се създава автоматично чрез тригер `on_auth_user_created`, когато някой се регистрира.

## RLS политики (Row Level Security)

RLS е включен за всички таблици. Политиките важат само за влезли потребители (`authenticated`). Анонимен посетител не вижда нищо.

| Таблица | Четене | Създаване / промяна / изтриване |
| --- | --- | --- |
| `profiles` | само собствения профил (админ вижда всички) | може да се променя само `display_name` на собствения профил; `role` не може да се смени от приложението |
| `exercises` | общите (`user_id is null`) + собствените | само собствените; общите – само админ |
| `categories` | всички влезли потребители | само админ |
| `plans` | собствените + шаблоните (`user_id is null`) | само собствените; шаблоните – само админ |
| `plan_items` | ако планът е собствен или е шаблон | в собствен план с достъпно упражнение; в шаблон – само админ и само с общо упражнение |
| `workouts`, `goals`, `body_weights` | само собствените (`user_id = auth.uid()`), и за админ | само собствените |
| `workout_items` | само ако тренировката е собствена | само в собствена тренировка и само с достъпно упражнение |

Функцията `is_admin()` проверява дали текущият потребител има роля `admin`. Тя е `security definer`, за да няма безкрайна рекурсия в политиката на `profiles`.

## Функции за администратора

| Функция | Какво прави | Защита |
| --- | --- | --- |
| `admin_stats()` | обобщени числа: потребители, тренировки, общи упражнения, шаблони, 5-те най-използвани общи упражнения | отказ с код 42501, ако ролята не е `admin`; не връща лични данни |
| `set_user_role(target_id, new_role)` | сменя ролята на друг потребител | само за админ; собствената роля не може да се смени, за да остане поне един администратор |

Анонимен посетител няма права върху таблиците и не може да извиква тези функции.

## Проверка на политиките

Схемата е изпълнена локално върху PostgreSQL (PGlite) с двама тестови потребители. Проверено е, че:

- вторият потребител вижда 0 тренировки и 0 серии на демо потребителя;
- не може да създаде упражнение от името на друг потребител, нито общо упражнение;
- не може да създава, променя и трие категории, шаблони и общи упражнения и получава отказ от админ функциите;
- администраторът не вижда чужди тренировки, цели и лични планове;
- не може да добави серия в чужда тренировка;
- не може да смени собствената си роля на `admin`;
- нарушенията на ограниченията (отрицателна тежест, серия без повторения и минути, дублирано име) се отхвърлят.
