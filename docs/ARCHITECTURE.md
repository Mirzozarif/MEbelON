# Архитектура MEbelON

## 1. Цели и принципы

- **Один код — три платформы**: iOS, Android, Web (Expo + React Native Web).
- **Без фейковых кнопок**: каждое действие либо выполняет операцию через `Repository`, либо объясняет, почему оно недоступно (нет входа, нет прав, нет итоговой цены и т. п.).
- **Демо отдельно от production**: демо-данные и демо-хранилище (`AsyncStorage`) находятся в `src/demo/` и `src/data/demoRepository.ts`; включаются только при явном `EXPO_PUBLIC_DEMO_MODE=true` и отсутствии валидных ключей Supabase. Без ключей и без флага показывается экран настройки.
- **Права — на сервере**: в production доступ ограничивает PostgreSQL RLS, триггеры и RPC; клиентские проверки ролей нужны только для UX.
- **Прозрачность**: калькулятор показывает каждую составляющую цены; сметы и заказы выгружаются в PDF.

## 2. Стек

| Слой | Технологии |
| --- | --- |
| UI | Expo SDK 58.1.4, React Native 0.88.2, React 19.3, TypeScript 6, Expo Router 58 (`src/app/`) |
| Стиль | `expo-glass-effect` (нативный Liquid Glass на iOS 26), `expo-blur` + полупрозрачные слои (web/старые iOS), fallback-заливка (Android), `expo-linear-gradient`, `expo-image` |
| Шрифты | `@expo-google-fonts/noto-sans` (400–800), полное покрытие кириллицы и таджикской кириллицы |
| Бэкенд | Supabase: Auth, Postgres + RLS, Storage, RPC |
| Локально | `@react-native-async-storage/async-storage` (демо-БД, черновик конструктора, настройки, офлайн-кэш снимка) |
| Документы | `expo-print`, `expo-sharing`, Web Share API / `window.print()` |
| Сборка | EAS Build (`eas.json`: development / preview / production) |

## 3. Режимы запуска

`src/data/config.ts` → `getRuntimeConfig()`:

| Условие | Режим (`RuntimeMode`) | Что происходит |
| --- | --- | --- |
| Валидные `EXPO_PUBLIC_SUPABASE_URL` (https) и `EXPO_PUBLIC_SUPABASE_ANON_KEY` | `supabase` | `SupabaseRepository`; флаг демо игнорируется |
| Нет валидных ключей и `EXPO_PUBLIC_DEMO_MODE=true` | `demo` | `DemoRepository` (AsyncStorage), явные пометки «Демо-режим» в UI |
| Нет валидных ключей и демо-флаг не включён | `unconfigured` | Экран «Подключите Supabase» с шагами настройки; демо не включается |

Конфигурация читается из `process.env.EXPO_PUBLIC_*` на этапе сборки (Expo inlines их в бандл).

## 4. Слои

```
src/app/*                Экраны Expo Router (только композиция и навигация)
src/components/ui/*      Дизайн-система: GlassSurface/GlassButton/Chip/Badge, формы, layout, модалки
src/components/domain/*  Карточки каталога/заказов/портфолио, AdminGuard
src/context/AppContext   Сессия, снимок данных, refresh, язык, тема, тосты, offline-кэш
src/features/*           Чистая логика: engine калькулятора, PDF-шаблон, хук конструктора
src/data/*               Repository (интерфейс), DemoRepository, SupabaseRepository, мапперы, config
src/demo/*               Демо-данные (не импортируются production-путём)
src/i18n/*               ru / tj / en словари, типизированные ключи, errorKey/statusKey
src/theme/*              Светлая/тёмная палитры, шрифты, отступы, радиусы, тона статусов
src/utils/*              Форматирование, ссылки, ID, выбор изображений, share/PDF
```

### Поток данных

1. `AppProvider` при старте читает сохранённые язык/тему/онбординг, определяет режим, создаёт репозиторий (`createRepository` с динамическим импортом, чтобы демо- и Supabase-код не попадали в один чанк без необходимости), получает сессию.
2. `readSnapshot(repo, user)` загружает снимок: категории, товары, материалы, нормативы, настройки, баннеры, мастеров, портфолио, отзывы; для сотрудника — дополнительно заказы, клиентов, избранное, уведомления и расчёты; для клиента — избранное, уведомления, расчёты, свои заказы. Всё это отдаётся через RLS.
3. Экраны читают данные из `useApp().data` и вызывают методы `repo` (мутации), после чего `await refresh()` перезагружает снимок. Локальные состояния экранов используются для форм и модальных окон.
4. При ошибке загрузки в режиме Supabase `AppProvider` пытается прочитать последний снимок из `AsyncStorage` (ключ по `userId`) и показывает `offlineCache = true` («Показаны сохранённые данные»). Снимок сохраняется только в режиме Supabase; в демо-режиме он и так локальный.
5. Тосты (`notify`) — единый канал обратной связи; `ErrorBoundary` в корневом layout не оставляет пользователя на пустом экране.

### Контракт Repository

`src/data/repository.ts` — единый интерфейс для двух реализаций:

- **Auth & профиль**: `getSession`, `signIn`, `signUp`, `signOut`, `updateProfile`.
- **Каталог и контент**: `getCategories/saveCategory/deleteCategory`, `getProducts/saveProduct/deleteProduct`, `getMaterials/saveMaterial/deleteMaterial`, `getCalculatorConfig/saveCalculatorConfig`, `getBusinessSettings/saveBusinessSettings`, `getBanners/saveBanner/deleteBanner`. Параметр `includeInactive` доступен только сотрудникам/администратору (RLS в Supabase, проверка роли в демо).
- **Избранное и расчёты**: `getFavorites`, `toggleFavorite`, `getCalculations`, `saveCalculation`, `deleteCalculation`.
- **CRM**: `getOrders`, `getOrder`, `createOrder`, `updateOrder`, `deleteOrder`, `addPayment`, `sendPaymentReminder`, `getCustomers`, `saveCustomer`, `deleteCustomer`.
- **Команда, портфолио, отзывы**: `getMasters/saveMaster/deleteMaster`, `getPortfolio/saveProject/deleteProject`, `getReviews/getReviewsForOrder/submitReview/moderateReview/deleteReview`.
- **Уведомления**: `getNotifications`, `markNotificationRead`, `markAllNotificationsRead`, `broadcastOffer`.
- **Файлы**: `uploadImage(bucket, file)` — `product-images`, `portfolio`, `avatars` (публичные URL), `order-attachments` (приватный bucket, возвращается signed URL и путь).

Ошибки: `RepoError(code)`; UI переводит известные коды в сообщения, остальные — в «Не удалось выполнить действие». `errorKey` в i18n покрывает ошибки валидации калькулятора.

### SupabaseRepository

- Клиент `@supabase/supabase-js` с `AsyncStorage` для сессии, автообновлением токена, `detectSessionInUrl` только на web.
- Заказы загружаются одним запросом `*, order_payments(*), order_status_history(*)`; вложения `order-attachments` подписываются через `createSignedUrls` (7 дней) в `hydrateOrder`.
- Создание заказа: клиент находит/создаёт запись `customers` (по `profile_id` для клиента или по телефону для сотрудника), затем вставляет `orders`; номер заказа, история статуса и уведомления сотрудникам создаются триггерами БД.
- Оплата: вставка в `order_payments`; проверка «не больше остатка» и пересчёт `advance_payment` — триггерами БД. Итоговая цена обязательна (`final_price_required`).
- Отзыв: вставка в `reviews` со статусом `pending`; триггер проверяет владельца, статус заказа `completed`, уникальность и длину текста.
- Рассылка: RPC `broadcast_offer(p_title, p_body)` возвращает число получателей.
- Загрузка файлов: base64 → `ArrayBuffer` (`base64-arraybuffer`) → Storage; лимит 10 МБ, JPEG/PNG/WebP; путь `<user_id>/<uuid>.<ext>`.

### DemoRepository

- Хранит копию демо-БД в `AsyncStorage` под одним ключом, сид — `src/demo/seed.ts`.
- Повторяет контракт и бизнес-правила Supabase-режима (роли, номера заказов, история, уведомления, проверки оплаты/отзывов) в памяти.
- Загруженные изображения превращаются в data-URI (ограничение размера ~10 МБ base64).
- `not_authorized`, `category_in_use`, `material_in_use`, `payment_exceeds`, `final_price_required`, `review_exists`, `no_customer_account` — те же коды, что и в production-триггерах.

## 5. Роли и доступ

| Возможность | Гость | Клиент | Мастер | Админ |
| --- | --- | --- | --- | --- |
| Витрина, мастера, портфолио, публичные отзывы | да | да | да | да |
| Калькулятор (расчёт) | да | да | да | да |
| Сохранение расчётов, избранное | нет | да | да | да |
| Конструктор → заявка | нет (вход) | да | да | да |
| Заказы | нет | свои | все (CRM) | все (CRM) |
| Статусы, редактирование заказа, платежи, напоминание | нет | нет | да | да |
| Удаление заказа | нет | нет | нет | да |
| Отзыв по завершённому заказу | нет | да (свой заказ) | нет | нет |
| Админ-панель (товары, категории, цены, команда, контент, рассылка) | нет | нет | нет | да |
| Модерация отзывов | нет | нет | да | да |

В UI административные маршруты обёрнуты в `AdminGuard` (проверка пользователя и роли); мастер-функции в карточке заказа и калькуляторе скрыты/заблокированы для клиента. В production это дублируется RLS.

## 6. UI и Liquid Glass

- `GlassSurface` — базовый контейнер: на iOS 26 при доступности `isLiquidGlassAvailable() && isGlassEffectAPIAvailable()` рендерит нативный `GlassView` из `expo-glass-effect`; иначе — `View` + `BlurView` + полупрозрачный tint + тонкая рамка (web/старые iOS), на Android — полупрозрачная заливка без blur. Поддерживаются `regular`/`clear`, `elevated`, `tintColor`, `isInteractive`, `radius`.
- `GlassButton`, `GlassIconButton`, `Chip`, `Badge`, `SectionHeader`, `AppText`, `Divider` — единые примитивы.
- Тема: тёплая ivory/терракота/шалфей; светлая и тёмная палитры в `src/theme/index.ts`; переключение «Система / Светлая / Тёмная» сохраняется в `AsyncStorage`. Фон — градиент и цветные «блобы» (`AmbientBackground`).
- Навигация: нижние вкладки `Главная / Каталог / Расчёт / Заказы / Профиль` с кастомным стеклянным таб-баром (Expo Router `js-tabs`); остальные экраны — stack-маршруты, `sign-in` и `admin/product-edit` — модальные.
- Формы: `TextField`, `SelectField` (модальный список с поиском по значению и цветами/иконками), `SegmentedControl`, `Stepper`, `ToggleRow`, `LocalizedField` (ru/tj/en), `FormSection`.
- Модалки: `DialogShell` (центрированный стеклянный диалог), `ConfirmModal` для подтверждений — работают одинаково на iOS/Android/Web (нативный `Alert` на web не используется).
- Изображения: `Photo` (`expo-image`, кэш, fallback-плейсхолдер), `Avatar`, `PhotoPager` (свайп-галерея с точками).
- Доступность: `accessibilityLabel`/`accessibilityState` у интерактивных элементов, минимальные зоны нажатия ~34–44 pt, контраст текста на стекле, масштабируемые заголовки.

Подробнее о дизайне и карте экранов — `docs/UX.md`.

## 7. Локализация

- Русский — исходный словарь (`src/i18n/ru.ts`); `TranslationKey = keyof typeof ru`. Тесты проверяют точное совпадение ключей в `ru/tj/en`, отсутствие пустых строк, интерполяцию `{param}` и наличие таджикских кириллических символов.
- Контент БД (названия товаров, категорий, материалов, мастеров, портфолио, баннеры, уведомления) хранится как `LocalizedText = {ru, tj, en}`; `localize()` делает fallback на `ru → en → tj`.
- Названия статусов, типов мебели, ролей, способов оплаты и ошибок маппятся через `statusKey`, `furnitureTypeKey`, `roleKey`, `errorKey`.
- Язык интерфейса сохраняется в `AsyncStorage` и в `profiles.preferred_language` для авторизованных.

## 8. PDF, изображения, офлайн

- **PDF**: `buildDocumentHtml` формирует автономный A4-HTML (экранирование всех строк, встроенные стили). На iOS/Android `expo-print` создаёт PDF и `expo-sharing` открывает share sheet; на web HTML открывается в новом окне и вызывается печать (можно сохранить в PDF). Если всплывающее окно заблокировано — показывается ошибка.
- **Поделиться**: нативный `Share.share`; на web — Web Share API, при недоступности текст копируется в буфер обмена.
- **Изображения**: `expo-image-picker` (сжатие, base64) → `repo.uploadImage`.
- **Офлайн**: production-режим кэширует последний снимок в `AsyncStorage`; после восстановления сети `refresh` (pull-to-refresh на главной, заказах, карточке заказа, админ-обзоре) обновляет данные. Мутации без сети завершаются ошибкой с тостом; офлайн-очередь не реализована.

## 9. Сборка и релиз

- `app.json`: имя `MEbelON`, slug/scheme `mebelon`, iOS bundle `tj.mebelon.app` (buildNumber 1), Android package `tj.mebelon.app`, `ITSAppUsesNonExemptEncryption=false`, плагины `expo-router`, `expo-font`, `expo-image`, `expo-sharing`, `expo-status-bar`, `expo-image-picker` (только галерея).
- `eas.json`: `development` (development client, internal, без демо), `preview` (internal, демо-режим), `production` (autoIncrement, без демо). Секреты Supabase передаются через EAS Environment Variables.
- `expo-glass-effect`, `expo-print`, `expo-sharing`, `expo-image-picker` содержат нативный код: для проверки нужна development/production сборка, Expo Go может не подойти.

## 10. Этапы и статус

| Этап | Содержание | Статус |
| --- | --- | --- |
| 1. Планирование | Архитектура, модель данных, UX-карта, roadmap | выполнено (эти документы) |
| 2. Ядро | Типы, i18n, тема, движок калькулятора + тесты, runtime config + тесты | выполнено, тесты проходят |
| 3. Данные | Repository, DemoRepository + демо-сид, SupabaseRepository + мапперы | выполнено; Supabase-путь не проверен на живом проекте |
| 4. UI | Компоненты Liquid Glass, экраны клиента, CRM, админ-панель | выполнено; проверка в web-превью |
| 5. Бэкенд | SQL-миграция: таблицы, RLS, триггеры, RPC, Storage, базовые справочники | файл готов; не применён к реальному Supabase |
| 6. Cloud | EAS-профили, иконки, сборка, TestFlight/App Store, Google Play | конфигурация готова; сборка и стор-публикация не выполнялись |

## 11. Известные ограничения и риски

- Нет интеграционного прогона `SupabaseRepository` против реального Supabase (в среде нет ключей); возможные расхождения SQL и клиента нужно поймать на первом тестовом проекте.
- Нет автоматических UI/e2e-тестов; unit-тесты покрывают формулы калькулятора, выбор runtime-режима и i18n.
- Нативный Liquid Glass, печать PDF и share sheet не проверялись на устройстве.
- Калькулятор — предварительная оценка (без оптимизации раскроя и точной спецификации фурнитуры).
- Офлайн-очередь мутаций отсутствует; кэшируется только последний снимок для чтения.
- В `src/demo/seed*.ts` используются внешние изображения Unsplash; production-сид их не содержит.
- Роль пользователя меняется только SQL-запросом администратора (UI управления пользователями не входит в объём).
