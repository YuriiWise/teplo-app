# Тепло — Cloudflare Worker (двигун нагадувань)

Безкоштовний Worker, який:

- **зберігає** твої кастомні нагадування в KV (застосунок «Тепло» надсилає їх сюди);
- **щохвилини** перевіряє час (за Києвом) і шле у Telegram те, що настало —
  і фіксовані слоти (ранок / вода / вечір), і твої кастомні нагадування.

Керуєш усім прямо з телефона: додав нагадування в застосунку → воно опинилось у
хмарі → Worker надішле його в потрібний час. Жодного власного сервера, $0.

> Цей Worker **замінює** GitHub Actions `reminders.yml`. Використовуй щось одне —
> або Worker, або Actions — щоб не було подвійних повідомлень. Рекомендовано Worker.

## Що знадобиться

- Акаунт **Cloudflare** (безкоштовний).
- **Токен бота** від @BotFather і свій **chat_id**
  (`TELEGRAM_BOT_TOKEN=… node ../bot/get-chat-id.js`).
- `wrangler` — CLI Cloudflare (`npm i -g wrangler`, або далі через `npx wrangler`).

## Розгортання (один раз, ~10 хв)

```bash
cd worker

# 1) Увійти в Cloudflare
npx wrangler login

# 2) Створити KV і вписати його id у wrangler.toml (поле id = "...")
npx wrangler kv namespace create REMINDERS
#   → скопіюй виданий id у kv_namespaces у wrangler.toml

# 3) Задати секрети (значення вводиш у консолі, вони не потрапляють у код)
npx wrangler secret put TELEGRAM_BOT_TOKEN     # токен від @BotFather
npx wrangler secret put TELEGRAM_CHAT_ID        # твій chat_id (кілька — через кому)
npx wrangler secret put APP_KEY                 # будь-який випадковий рядок-пароль

# 4) Задеплоїти
npx wrangler deploy
#   → отримаєш адресу типу https://teplo-reminders.<твій-субдомен>.workers.dev
```

## Підключення застосунку

У «Теплі» → екран **«Ти»** → секція **«Сповіщення в Telegram»**:

1. **Адреса Worker** — та, що видав `wrangler deploy`.
2. **Код доступу** — той самий `APP_KEY`, що ти задав секретом.
3. **Підключити**.

Після цього всі кастомні нагадування автоматично синхронізуються в хмару, а Worker
шле їх у Telegram у заданий час.

## Перевірка

```bash
# здоровʼя воркера
curl https://teplo-reminders.<субдомен>.workers.dev/health      # {"ok":true}
```

- Додай у застосунку нагадування на час за 1–2 хвилини попереду → має прийти в Telegram.
- Фіксовані слоти (за Києвом): **08:00** афірмація · **10/12/14/16/18** вода · **21:00** вдячність.
  Розклад міняється у `src/index.js` (`SLOTS`).

## Ендпойнти

| Метод | Шлях | Опис |
|------|------|------|
| GET  | `/reminders?key=APP_KEY` | список кастомних нагадувань |
| PUT  | `/reminders?key=APP_KEY` | зберегти список (тіло — JSON-масив) |
| GET  | `/health` | перевірка |

Cron `* * * * *` (щохвилини) визначено в `wrangler.toml` → `[triggers]`.
Токен бота лишається секретом Worker і **ніколи** не потрапляє у застосунок.
