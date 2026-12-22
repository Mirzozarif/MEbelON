# База данных MEbelON (Supabase / PostgreSQL)

Схема и правила доступа находятся в [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql). Клиент не использует сгенерированные типы (PostgREST-строки маппятся вручную в `src/data/supabaseMappers.ts`); имена таблиц и колонок в SQL и мапперах должны совпадать.

## 1. Как применить

1. Создайте проект Supabase.
2. **SQL Editor** → вставьте содержимое `supabase/migrations/0001_init.sql` → Run. Либо `supabase db push` / `supabase migration up` в привязанном проекте.
3. Создайте администратора: Authentication → Users → Add user (email + пароль, подтвердите email), затем:
   ```sql
   update public.profiles set role = 'admin' where id = '<uuid пользователя>';
   ```
4. Проверьте Storage: должны существовать bucket-ы `product-images`, `portfolio`, `avatars` (public) и `order-attachments` (private).
5. В `.env` / EAS Environment Variables задайте `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_DEMO_MODE=false`.

Повторный запуск файла не задуман как идемпотентная миграция (таблицы создаются без `if not exists`); для уже применённой схемы изменения оформляйте отдельными миграциями.

## 2. Перечисления (CHECK-ограничения)

| Поле | Допустимые значения |
| --- | --- |
| `profiles.role` | `customer`, `master`, `admin` |
| `profiles.preferred_language` | `ru`, `tj`, `en` |
| `categories.calculator_type` | `wardrobe`, `kitchen`, `cabinet`, `shelving`, `desk` |
| `materials.kind` | `board`, `edge` |
| `orders.status` | `new`, `consultation`, `measurement`, `design_approval`, `production`, `ready`, `installation`, `completed` |
| `orders.source` | `catalog`, `builder`, `calculator`, `admin`, `manual` |
| `order_payments.method` | `cash`, `card`, `transfer` |
| `reviews.status` | `pending`, `approved`, `rejected` |
| `notifications.type` | `new_order`, `status`, `payment`, `offer`, `system` |
| `notifications.role_target` | `customer`, `master`, `admin` или `NULL` (поле сохранено для совместимости маппера; персональные уведомления адресуются через `user_id`) |

## 3. Таблицы

### Пользователи и клиенты

- **`profiles`** — профиль пользователя Supabase Auth (`id uuid PK → auth.users(id) on delete cascade`): `role`, `full_name`, `phone`, `address`, `avatar_url`, `preferred_language`, `created_at`, `updated_at`. Создаётся триггером `on_auth_user_created` (`handle_new_user`) из метаданных регистрации `full_name`, `phone`. Роль всегда `customer` по умолчанию; повышение — только SQL администратора.
- **`customers`** — CRM-клиент (`id text PK`, `profile_id uuid → profiles`, `full_name`, `phone`, `address`, `notes`, `created_at`). Индексы по `profile_id` и `phone`. У клиента с аккаунтом — одна запись; сотрудник может создать клиента без аккаунта (по телефону).

### Каталог и контент

- **`categories`** (`id text PK`, `slug unique`, `name/description jsonb`, `icon`, `cover_url`, `calculator_type`, `sort_order`, `is_active`).
- **`products`** (`id text PK`, `category_id → categories restrict`, `slug unique`, `name/description jsonb`, `images jsonb` (массив URL), `material_ids jsonb`, `colors jsonb` (`[{name:{ru,tj,en}, hex}]`), `width_cm/height_cm/depth_cm numeric`, `starting_price numeric`, `customization_options jsonb` (массив `LocalizedText`), `is_featured`, `is_popular`, `is_active`, `discount_percent 0..90`, `created_at`).
- **`materials`** (`id text PK`, `name jsonb`, `kind board|edge`, `price_per_unit`, `sheet_width_mm`, `sheet_height_mm`, `thickness_mm`, `color_hex`, `is_active`, `sort_order`). Для кромки размеры листа = 0, `thickness_mm` может быть 2.
- **`calculator_config`** — одна строка `id = 1`: нормативы (`sheet_waste_percent`, `edge_waste_percent`, `labor_rate_per_m2`, `edge_banding_rate_per_m`, `installation_rate_per_m2`, `installation_fixed`, `manufacturing_overhead_percent`, `target_margin_percent`), `hardware_tiers jsonb` (`[{id,name,perDoor,perDrawer,perShelf}]`), `accessories jsonb` (`[{id,name,price,unit}]`, `unit ∈ fixed|per_door|per_drawer|per_m2`), `currency = 'TJS'`, `updated_at`.
- **`business_settings`** — одна строка `id = 1`: `brand_name`, `city`, `country`, `landmark/address/working_hours/about jsonb`, контакты `phone`, `whatsapp`, `telegram`, `instagram`, `email`, `currency`, `updated_at`.
- **`banners`** (`id text PK`, `title/subtitle/cta_label jsonb`, `image_url`, `cta_target`, `is_active`, `sort_order`).

### Команда и портфолио

- **`masters`** (`id text PK`, `name`, `specialization jsonb`, `experience_years`, `bio jsonb`, `photo_url`, `phone`, `whatsapp`, `telegram`, `instagram`, `completed_projects`, `is_active`, `sort_order`).
- **`portfolio_projects`** (`id text PK`, `title/description jsonb`, `category_id → categories restrict`, `images jsonb`, `materials jsonb` (массив `LocalizedText`), `width_cm/height_cm/depth_cm`, `approximate_price`, `completed_at`, `master_id → masters set null`, `is_published`, `created_at`).

### Заказы, платежи, отзывы

- **`orders`** — `id uuid PK default gen_random_uuid()`, `order_number text unique` (генерируется триггером), `customer_id → customers restrict`, `profile_id → profiles set null` (аккаунт клиента, если есть), `customer_name/phone/address`, `description`, `category_id → categories set null`, `product_id → products set null`, `measurements jsonb` (`{widthCm,heightCm,depthCm}`), `specs jsonb` (`{materialId, materialName, color, hardwareTierId, accessories, requirements, comment, calculatorResult, productName}`), `estimated_price`, `final_price`, `advance_payment` (сумма платежей, поддерживается триггером), `production_deadline`, `installation_date`, `status`, `source`, `comments`, `attachments jsonb` (массив путей или URL), `assigned_master_id → masters set null`, `created_at`, `updated_at`.
- **`order_payments`** — `id uuid PK`, `order_id → orders cascade`, `amount > 0`, `method`, `note`, `paid_at`, `created_by → profiles set null`.
- **`order_status_history`** — `id uuid PK`, `order_id → orders cascade`, `from_status`, `to_status`, `changed_by → profiles set null`, `created_at`.
- **`reviews`** — `id uuid PK`, `order_id uuid unique → orders cascade`, `profile_id → profiles cascade`, `customer_name`, `rating 1..5`, `text` (10..1000 символов), `status` (по умолчанию `pending`), `created_at`. Один отзыв на заказ.

### Персональные данные

- **`favorites`** — `(user_id → profiles cascade, product_id → products cascade)` PK, `created_at`.
- **`calculations`** — `id uuid PK`, `user_id → profiles cascade`, `name`, `input jsonb`, `result jsonb`, `note`, `created_at`, `updated_at`.
- **`notifications`** — `id uuid PK`, `user_id → profiles cascade` (получатель), `role_target` (не используется для адресации), `type`, `title/body jsonb`, `order_id → orders cascade`, `is_read`, `created_at`.

## 4. Триггеры и функции

| Объект | Назначение |
| --- | --- |
| `handle_new_user` + `on_auth_user_created` | Создаёт `profiles` при регистрации в Auth (`raw_user_meta_data.full_name/phone`). |
| `set_updated_at` | Обновляет `updated_at` у `profiles`, `calculator_config`, `business_settings`, `calculations`. |
| `set_order_number` (`orders_set_number`, BEFORE INSERT) | Присваивает `order_number = 'NM-' || YY || '-' || lpad(seq, 4, '0')` из `order_number_seq`, если номер не задан. |
| `handle_order_created` (`orders_created_after`, AFTER INSERT) | Пишет первую запись в `order_status_history` (`NULL → new.status`) и создаёт уведомления `new_order` всем `admin`/`master`. |
| `handle_order_status_change` (`orders_status_after`, AFTER UPDATE OF status) | При смене статуса добавляет запись в историю и уведомление `status` владельцу заказа (`orders.profile_id`). Текст статуса локализован на ru/tj/en. |
| `set_order_updated_at` (`orders_updated_at`) | `updated_at = now()` при любом обновлении заказа. |
| `validate_order_payment` (`order_payments_validate`, BEFORE INSERT/UPDATE) | Блокирует строку заказа `FOR UPDATE`; требует `final_price` (`final_price_required`), `amount > 0` (`invalid_amount`), сумма платежей ≤ `final_price + 0.01` (`payment_exceeds`). |
| `sync_order_paid` (`order_payments_sync`, AFTER INSERT/UPDATE/DELETE) | Пересчитывает `orders.advance_payment = sum(order_payments.amount)` и обновляет `updated_at`. |
| `validate_review` (`reviews_validate`, BEFORE INSERT) | Проверяет владельца заказа (`not_found`), статус `completed` (`order_not_completed`), отсутствие отзыва (`review_exists`), рейтинг (`invalid_rating`), длину текста (`review_too_short`). |
| `broadcast_offer(p_title jsonb, p_body jsonb)` | RPC, только для администратора (`not_authorized`). Вставляет уведомление `offer` каждому `profiles.role = 'customer'`, возвращает количество получателей. |

Сообщения исключений (`review_exists`, `payment_exceeds`, `final_price_required`, `not_authorized` и т. д.) намеренно совпадают с кодами `RepoError` в `SupabaseRepository.mapError`, чтобы UI показывал локализованные сообщения.

## 5. Row Level Security

RLS включён на всех 17 таблицах. Функции `app_role()`, `is_staff()`, `is_admin()` — `security definer`, `stable`, читают `profiles` для `auth.uid()`; это исключает рекурсию политик.

| Таблица | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| `profiles` | свой профиль или staff | только триггер (`security definer`) | только свой профиль; разрешены колонки `full_name`, `phone`, `address`, `avatar_url`, `preferred_language` | нет политики (каскад из Auth) |
| `categories`, `materials`, `calculator_config`, `business_settings` | все (anon + authenticated) | admin | admin | admin |
| `products` | `is_active` или staff | admin | admin | admin |
| `banners`, `masters` | `is_active` или staff | admin | admin | admin |
| `portfolio_projects` | `is_published` или staff | admin | admin | admin |
| `customers` | staff или свой (`profile_id = auth.uid()`) | staff или свой | staff или свой | admin |
| `orders` | staff или свой (`profile_id = auth.uid()`) | staff; либо клиент: `profile_id = auth.uid()`, `status = 'new'`, `final_price is null`, `advance_payment = 0`, `customer_id` принадлежит его `customers.profile_id` | staff | admin |
| `order_payments` | staff или владелец заказа | staff | admin | admin |
| `order_status_history` | staff или владелец заказа | staff | нет политики | admin |
| `reviews` | `approved` (включая anon) или свой отзыв или staff | клиент (`app_role() = 'customer'`, `profile_id = auth.uid()`, `status = 'pending'`) + триггер-валидация | staff (модерация) | admin |
| `notifications` | `user_id = auth.uid()` | staff (`user_id is not null`) + триггеры/RPC (`security definer`) | свой (`is_read`) | нет политики |
| `favorites`, `calculations` | свой (`user_id = auth.uid()`) | свой | свой | свой |

Важно: `role` в `profiles` нельзя изменить через API — колонка не входит в column-level `UPDATE`-грант, а триггер регистрации всегда ставит `customer`.

## 6. Storage

| Bucket | public | SELECT | INSERT | UPDATE / DELETE |
| --- | --- | --- | --- | --- |
| `product-images` | да | все | admin | admin |
| `portfolio` | да | все | admin | admin |
| `avatars` | да | все | authenticated в свою папку `<uid>/…` | admin или владелец своей папки |
| `order-attachments` | нет | staff или владелец (папка `<uid>/…`) | authenticated в свою папку | admin или владелец своей папки |

Путь загрузки, который формирует `SupabaseRepository.uploadImage`: `<auth.uid()>/<uuid>.<jpg|png|webp>`, поэтому проверка `(storage.foldername(name))[1] = auth.uid()::text` защищает чужие файлы. Приватные референсы заказов открываются через signed URL (7 дней при загрузке списка заказов, 30 дней при загрузке файла).

## 7. Базовые данные миграции (без демо)

Миграция заполняет только справочную и бизнес-основу:

- `calculator_config`: нормативы по умолчанию (запас плиты 15%, кромка 10%, работа 220 TJS/м², кромка 25 TJS/м, монтаж 120 TJS/м² + 250 TJS, накладные 12%, маржа 25%), 3 уровня фурнитуры (эконом/стандарт/премиум), 4 опции (подсветка, доводчики, органайзер, зеркальная вставка).
- `business_settings`: NOVA MEBEL, Худжанд, Таджикистан, ориентир — район Старой автовокзала, контакты и часы из брифа.
- `materials`: 5 плит (ЛДСП белый, дуб Сонома, орех тёмный, МДФ под эмаль, МДФ шпон ясеня) и 2 кромки (ПВХ, ABS).
- `categories`: 8 категорий (кухни, шкафы, шкафы-купе, спальни, гостиные, прихожие, детская, офис) с пустыми обложками — загрузите свои фото в админ-панели.

Товары, заказы, клиенты, мастера, портфолио, отзывы, баннеры и пользователи отсутствуют: это реальные данные мастерской. Все справочники редактируются в админ-панели.

## 8. Резервное копирование и эксплуатация

- Включите автоматические бэкапы / PITR в Supabase (Settings → Database → Backups) для production-проекта.
- Секретный `service_role` ключ нельзя использовать в мобильном приложении; в `.env` приложения только `anon` ключ.
- Для аудита изменений статусов и оплат служат `order_status_history` и `order_payments` (`created_by`).
- При смене схемы обновляйте одновременно SQL-миграцию и `src/data/supabaseMappers.ts` + `SupabaseRepository`.
