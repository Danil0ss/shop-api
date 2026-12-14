# VOLT — интернет-магазин с корзиной заказов

Учебное веб-приложение по дисциплине «Интернет-технологии и веб-программирование». Покупатель выбирает электронику, добавляет товары в корзину, оформляет доставку или самовывоз и отслеживает статус заказа. В учебном сценарии покупатель выбирает оплату при получении, платежи через сайт не проводятся.

## Возможности

| Модуль | Что можно сделать |
| --- | --- |
| Каталог | Смотреть карточки с рейтингом, искать товары, фильтровать по категории, сортировать по цене и названию |
| Аутентификация | Создать аккаунт и войти на отдельных страницах с подтверждением по email, изменить имя в профиле. JWT в HttpOnly cookie выдаётся после проверки кода |
| Корзина | Менять количество и удалять товары. Гостевая корзина хранится в браузере и объединяется с серверной после входа |
| Заказы | Оформить доставку или самовывоз, просмотреть историю и открыть чек с QR-кодом после выполнения заказа |
| Управление | Добавлять товары, редактировать их цены, остатки и описания, обрабатывать и отменять заказы |
| Отзывы | Открыть страницу товара, поставить оценку от 1 до 5, оставить отзыв, лайк или ответ. История комментариев и реакции хранятся в PostgreSQL |
| Поддержка | Покупатель видит свой личный диалог, администратор отвечает из списка обращений. История хранится в MongoDB |
| Курсы валют | Показать справочный пересчёт из BYN в USD, EUR и RUB по данным НБРБ через Frankfurter |

## Запуск в Docker

Нужны Docker Desktop и Docker Compose. Откройте PowerShell в корне репозитория.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Задайте собственное значение `SHOP_JWT_SECRET` в корневом `.env`. Docker Compose запустит PostgreSQL и MongoDB, применит миграции, добавит демонстрационные товары и отзывы и соберёт клиент.

```powershell
docker compose up --build -d --wait
```

Магазин доступен на [localhost](http://localhost). Для создания администратора выполните команды ниже.

```powershell
$env:ADMIN_EMAIL = 'admin@example.com'
$env:ADMIN_NAME = 'Имя Фамилия'
$env:ADMIN_PASSWORD = '<ваш пароль от 8 символов>'
docker compose exec -e ADMIN_EMAIL -e ADMIN_NAME -e ADMIN_PASSWORD backend npm run admin:create
Remove-Item Env:ADMIN_EMAIL, Env:ADMIN_NAME, Env:ADMIN_PASSWORD
```

Если пользователь с таким email уже существует, команда повышает его роль после проверки действующего пароля. Команда `docker compose down` останавливает контейнеры с сохранением данных.

## Локальный запуск

Нужны Node.js 22.12+, PostgreSQL и MongoDB. Создайте пустую базу `shop_db` или укажите имеющуюся базу магазина в `shop-api/.env`. Если этого файла ещё нет, скопируйте `shop-api/.env.example`. Задайте реквизиты подключения к PostgreSQL, строку `MONGO_URI` для MongoDB и собственный `JWT_SECRET`. При использовании старой базы сначала проверьте, кому в ней уже выдана роль администратора.

Запустите API в первом окне PowerShell.

```powershell
cd shop-api
npm ci
npm run db:migrate
npm run db:seed
npm start
```

Запустите клиент во втором окне PowerShell из корня проекта.

```powershell
cd shop-client
npm ci
npm run dev
```

Откройте [127.0.0.1:5173](http://127.0.0.1:5173). Клиент проксирует `/api` и Socket.IO на порт 3000. Другой адрес сервера можно задать через `API_PROXY_TARGET` в `shop-client/.env`. Локального администратора создаёт `npm run admin:create` из `shop-api` при заданных `ADMIN_EMAIL` и `ADMIN_PASSWORD`.

Команда `npm run db:seed` добавляет товары, профили с пометкой «демо» и отзывы с оценками. Её можно запускать повторно. Существующие товары, оценки и отзывы сохраняются, а товары, убранные из каталога, остаются в архиве.


## Почта для кодов

Укажите `SMTP_USER` и `SMTP_PASS` в `shop-api/.env` при локальном запуске или в корневом `.env` для Docker Compose. Для Gmail `SMTP_USER` — это адрес отправителя, а `SMTP_PASS` — пароль приложения Google. Скопируйте пароль приложения напрямую в локальный `.env` и перезапустите API. [Настройка пароля приложения Google](https://support.google.com/accounts/answer/185833?hl=ru).

При входе и регистрации магазин отправляет шестизначный код на указанный пользователем адрес. Код действует 10 минут, после пяти неверных попыток нужно запросить новый. Повторно отправить код можно через минуту.

## Архитектура и данные

- `shop-client/src/pages` содержит экраны магазина. В `components` лежат общие элементы интерфейса, в `hooks` — работа с сессией, корзиной и загрузкой данных.
- `shop-api/routes` задаёт HTTP-маршруты, `controllers` обрабатывает запросы каталога и аутентификации, `services` содержит бизнес-логику. Схема PostgreSQL развивается через миграции Sequelize.
- `Users` связана с `Orders` и `CartItems`. Позиции корзины ссылаются на `Products`, а `OrderItems` хранит количество, название и цену на момент оформления заказа. Когда администратор выполняет заказ, сервер сохраняет время завершения и отправляет владельцу уведомление через Socket.IO. В «Моих заказах» появляется чек для печати с итогом в BYN и QR-кодом с номером и суммой заказа.
- При оформлении PostgreSQL блокирует корзину пользователя и выбранные товары. Проверка цены и остатков, создание заказа, списание товара и очистка корзины выполняются в одной транзакции. Повтор с тем же `requestId` возвращает созданный заказ. Отмена пополняет остаток в транзакции со сменой статуса.
- Для внешней интеграции Express запрашивает курсы НБРБ через Frankfurter, хранит их в памяти час и возвращает дату каждого курса. Если провайдер недоступен, сервер использует сохранённый результат до семи дней с отметкой об устаревании. Оформление заказа всегда работает в BYN. [Документация Frankfurter](https://frankfurter.dev/).
- PostgreSQL хранит профили, каталог, корзины, заказы, отзывы и реакции. Рейтинг показывает среднюю оценку по отзывам со звёздами. Аккаунт может поставить одну оценку товару и один лайк каждой записи. Имя автора берётся из профиля. Пользователи, зарегистрированные до появления поля имени, могут заполнить его в аккаунте.
- MongoDB хранит сообщения поддержки в коллекции `support_messages` с индексом по клиенту и сообщению. Идентификаторы автора и клиента связывают запись с профилями PostgreSQL. Для покупателя действует пауза в три секунды между сообщениями. Сервер хранит ограничение в MongoDB на уровне аккаунта и передаёт время ожидания в заголовке `Retry-After` при ответе 429. Express проверяет права доступа и загружает историю, а Socket.IO сообщает участникам о новых записях и обновляет остатки в открытых вкладках. Старый маршрут каталога MongoDB можно отдельно включить через `ENABLE_LEGACY_MONGO=true`.

### Основные API-маршруты

В Vite и Nginx добавляется префикс `/api`. При обращении напрямую к Express используются маршруты из таблицы.

| Доступ | Методы и пути |
| --- | --- |
| Всем | `GET /health`, `GET /products`, `GET /products/:id`, `GET /products/:id/comments`, `GET /products/:id/comments/:commentId/replies`, `GET /rates` |
| Сессия | `POST /auth/register`, `POST /auth/login`, `POST /auth/confirm`, `POST /auth/resend-code`, `POST /auth/logout`, `GET /auth/profile`, `PATCH /auth/profile` |
| Участник с профилем | `POST /products/:id/reviews`, `POST /products/:id/comments/:commentId/replies` |
| Участник | `PUT /products/:id/comments/:commentId/like`, `DELETE /products/:id/comments/:commentId/like` |
| Покупатель | `GET /support/me/messages`, `POST /support/me/messages` |
| Администратор | `GET /support/inbox`, `GET /support/customers/:id/messages`, `POST /support/customers/:id/messages` |
| Покупатель | `GET /cart`, `PUT /cart/items/:id`, `DELETE /cart/items/:id`, `POST /cart/merge` |
| Покупатель | `GET /orders`, `POST /orders`, `POST /orders/:id/cancel`, `GET /orders/:id/receipt` |
| Администратор | `POST /products`, `PUT /products/:id`, `DELETE /products/:id`, `GET /orders/manage`, `PATCH /orders/manage/:id` |

## Проверка

Для проверки интерфейса добавьте товар в корзину, зарегистрируйтесь из корзины и оформите заказ. Затем войдите под администратором и переведите этот заказ в статус «В обработке», а затем в «Выполнен». Выбор USD, EUR или RUB в шапке показывает пересчёт по внешнему курсу.

В `shop-client` доступны `npm run lint` и `npm run build`. Для интеграционных тестов запустите отдельный проект Docker Compose из корня репозитория. Mailpit перехватывает тестовые письма, их можно открыть в [тестовом ящике](http://127.0.0.1:8025).

```powershell
$env:SHOP_JWT_SECRET = 'local-integration-tests-only-secret'
$env:ADMIN_EMAIL = 'admin@volt.test'
$env:ADMIN_PASSWORD = 'LocalTest-Safe26'
docker compose -p volt-test -f docker-compose.yml -f compose.test.yml up --build -d --wait
docker compose -p volt-test -f docker-compose.yml -f compose.test.yml exec -T -e ADMIN_EMAIL -e ADMIN_PASSWORD backend npm run admin:create
docker compose -p volt-test -f docker-compose.yml -f compose.test.yml exec -T -e ADMIN_EMAIL -e ADMIN_PASSWORD -e SHOP_TEST_API=http://127.0.0.1:5000 backend npm run test:integration
```

## Деплой на Render

Render запускает React и Express одним бесплатным веб-сервисом в регионе Frankfurt. PostgreSQL размещается на Neon, переписка поддержки хранится в MongoDB Atlas. При старте контейнер применяет миграции и добавляет демонстрационные товары и отзывы.

1. В [Neon](https://console.neon.tech/) создайте проект на плане Free в регионе AWS Europe (Frankfurt). В **Connect** выключите **Connection pooling** и скопируйте прямую строку подключения PostgreSQL с параметром SSL. В Render укажите её в `DATABASE_URL`.
2. В [MongoDB Atlas](https://cloud.mongodb.com/) создайте бесплатный кластер Free (M0). Создайте пользователя базы с правом `readWrite` на базу `volt`. В **Connect → Drivers** скопируйте строку подключения, укажите пароль пользователя и имя базы `volt`. В Render укажите её в `MONGO_URI`.
3. В [EmailJS](https://dashboard.emailjs.com/) добавьте сервис Gmail и подключите почту отправителя. Создайте шаблон с получателем `{{to_email}}`, темой «Код подтверждения VOLT» и текстом «Код: `{{code}}`. Он действует 10 минут». В **Account → Security** разрешите запросы из серверных приложений и включите обязательный Private Key. Отключите сохранение содержимого писем в истории шаблона.
4. В [Render Dashboard](https://dashboard.render.com/) выберите **New → Blueprint**, подключите репозиторий и выберите ветку `kursach`. При ручном создании через **New → Web Service** выберите Docker, Frankfurt и Free, укажите `./Dockerfile` в **Dockerfile Path** и `/api/health` в **Advanced → Health Check Path**. В режиме **Public Git Repository** вводится URL репозитория и выбирается ветка `kursach`.
5. Добавьте `DATABASE_URL` и `MONGO_URI` и укажите идентификаторы сервиса и шаблона в `EMAILJS_SERVICE_ID` и `EMAILJS_TEMPLATE_ID`, ключи EmailJS в `EMAILJS_PUBLIC_KEY` и `EMAILJS_PRIVATE_KEY`. В `SHOP_ADMIN_EMAIL` укажите адрес будущего администратора. Роль назначится при первой регистрации после подтверждения почты. При ручном создании также сгенерируйте `JWT_SECRET` в панели Render и задайте `COOKIE_SECURE=true` и `MAIL_TRANSPORT=emailjs`.
6. После создания веб-сервиса откройте **Connect → Outbound** и добавьте все указанные CIDR в **Network Access → IP Access List** в Atlas. Если запуск завершился ошибкой подключения к MongoDB, повторите деплой через **Manual Deploy → Deploy latest commit**.
7. Откройте выданный Render адрес магазина и путь `/api/health`. Затем зарегистрируйте администратора с указанной почтой и проверьте получение кода.

Локальный запуск может отправлять коды через Gmail SMTP. В облаке используется EmailJS по HTTPS, поскольку бесплатный веб-сервис Render ограничивает исходящий SMTP. [Ограничения Render Free](https://render.com/docs/free) · [Подключение Neon](https://neon.com/docs/connect/connect-from-any-app) · [Настройка Gmail в EmailJS](https://www.emailjs.com/docs/tutorial/adding-email-service/) · [Исходящие IP Render](https://render.com/docs/outbound-ip-addresses)

## Демонстрация на Back4app Containers

Back4app Containers собирает `Dockerfile` из корня ветки `kursach`. При создании приложения выберите **Containers → Free** и репозиторий проекта. Контейнер слушает порт `10000` и проверяет подключение к обеим базам по пути `/api/health`.

В переменных окружения контейнера задайте `DATABASE_URL` для Neon, `MONGO_URI` для Atlas, `JWT_SECRET`, `COOKIE_SECURE=true`. Новый HTTPS-адрес Back4app приложение определяет из заголовка запроса Host. Переменная `CLIENT_ORIGIN` нужна только для отдельно размещённого клиента. Для кодов входа используйте `MAIL_TRANSPORT=emailjs` и параметры EmailJS из раздела выше. В `SHOP_ADMIN_EMAIL` укажите адрес администратора перед его первой регистрацией.

Публичный адрес на бесплатном тарифе действует 60 минут с начала деплоя. Для показа заново запустите деплой перед защитой. Товары, заказы и переписка сохраняются в Neon и Atlas. [Подготовка деплоя](https://www.back4app.com/docs-containers/prepare-your-deployment) · [Срок работы бесплатного контейнера](https://www.back4app.com/blog/deploy-node-app-dockerfile-back4app)

## Изображения витрины

Для витрины использованы изображения, созданные встроенным ImageGen. Готовые JPEG находятся в `shop-client/public/products-media`. Файл `headphones-hero.jpg` используется в баннере, первые четыре фотографии товаров используются на исходных карточках.

<details>
<summary>Промпты ImageGen</summary>

**Баннер**

> Wide 3:2 landscape premium studio product photograph, editorial hero for a contemporary electronics shop. Extremely detailed large pair of black matte over-ear wireless headphones, dramatically angled to show the circular textured earcup and padded headband. Compose the ENTIRE headphones on the RIGHT half, at angle sweeping diagonally from upper right to bottom middle-right, occupying 51% of the width and 93% of the height. Left 46% empty pure darkness, reserve it for separately overlaid white heading. Near black warm charcoal (#151614) seamless backdrop, very soft graphite vignette. A single vivid acid lime #d9ff43 studio rim light illuminates the right edge of the headphones and casts an understated diffuse pool on the studio floor at bottom right. The black product surface is very clearly legible and large. Moody, tactile, high-end industrial design, professional full frame advertising photograph. No props, no words, no logo, no white background, no symbols, no UI elements.

**Фото товаров**

> Product photography for a premium Russian-language editorial computer-peripherals web shop, with no words anywhere. Generate one precisely aligned square contact sheet, 4 quadrants of exactly equal size, hard straight boundaries at 50% x/y, no borders or gutters. Four independent photographs of objects on warm off-white studio seamless backdrop (#f1f0eb). Top left: black graphite over-ear wireless headphones tilted diagonally, isolated. Top right: compact cream mechanical keyboard with a few charcoal keys, one acid lime escape key, 3/4 view. Bottom left: matte black ergonomic wireless mouse at 3/4 view. Bottom right: dark gray compact vertical portable Bluetooth speaker with woven fabric, cropped only by its own frame if needed, fully separated from other objects. Each product centered in its own quadrant, ample background margin 15% all around, tactile textures, invisible softbox and natural shadows, editorial luxury hardware still life. No panels drawn, words, logos, glow, arrows, models or anything outside the four products.

</details>

С помощью встроенного ImageGen также подготовлены восемь фотографий для товаров Pulse Air T2, Type N84, Frame Q27, Dock D7, Echo Desk S2, Charge P10, Glide M5 и Focus C2. Они находятся в том же каталоге.

<details>
<summary>Промпты для восьми новых товаров</summary>

> Use case: product-mockup. Make a square 2 by 2 contact sheet with exactly four equal square product photos for the same premium computer hardware catalog. Precise 50 percent crop boundaries, no gutters, no dividing lines, no borders. Top left: off-white wireless in-ear earbuds as a pair, one outside an open small matching charging case. Top right: compact dark graphite tenkeyless mechanical keyboard with charcoal keycaps and one burnt orange escape key. Bottom left: slim graphite desktop monitor with short central stand, displaying subtle layered dark teal and cyan abstract curved waves. Bottom right: dark brushed aluminum USB-C docking hub from three-quarter angle, integrated short cable and distinct ports along the face. Every item centered within its own quadrant, fully visible including stand and cables, generous breathing room 15 percent around each product. Warm light gray seamless backdrop in every quadrant, tactile surfaces, diffuse key light, restrained contemporary editorial studio product photography. No type, logos, watermarks, borders, extra objects, or graphics.

> Use case: product-mockup. Make a square 2 by 2 contact sheet with exactly four equal square product photos for the same premium computer hardware catalog. Precise 50 percent crop boundaries, no gutters, no dividing lines, no borders. Top left: a pair of small black rectangular desktop speakers with visible round drivers and cloth side panels, positioned together. Top right: thin slate graphite power bank with a flat rounded rectangular body with a few indicator LEDs and USB-C port, angled three-quarter view. Bottom left: lightweight symmetrical wireless computer mouse with a light lavender pearl shell, pale side buttons and muted mint scroll wheel, angled three-quarter view. Bottom right: compact matte-black webcam with a circular glass lens in a wide horizontal body and hinged monitor clip, angled three-quarter view. Every item centered within its own quadrant, fully visible, generous breathing room 15 percent around each product. Warm light gray seamless backdrop in every quadrant, tactile surfaces, diffuse key light, restrained contemporary editorial studio product photography. No type, logos, watermarks, borders, extra objects, or graphics.

</details>
