# Тепло 🕯

Well-being застосунок: щоденні афірмації, ритуали турботи про себе (вода, рух,
прогулянка), завдання дня та щоденник вдячності. Українською, мобільний-first.

Весь прогрес починається з нуля й зберігається на пристрої (`localStorage`). Імʼя
можна змінити на екрані «Ти» (за замовчуванням — **Каріна**), там само можна
створювати власні нагадування (назва + час).

Два способи потрапити на iPhone **без Apple Developer $99/рік**:

1. **PWA** — встановлюваний вебзастосунок (іконка на екрані Home, повний екран,
   офлайн), розміщений безкоштовно на GitHub Pages.
2. **Telegram-бот** — реальні пуш-нагадування через нативний пуш Telegram,
   заплановані безкоштовним GitHub Actions cron.

## Структура

```
design/            вебзастосунок (PWA)
  index.html         каркас, iOS-мета, tab bar
  styles.css         дизайн-токени + екрани
  app.js             стан, localStorage, навігація, реєстрація SW
  manifest.json      Web App Manifest
  sw.js              service worker (офлайн-оболонка + кеш шрифтів)
  icons/             іконки застосунку (192/512/maskable/apple-touch)
bot/               Telegram-нагадування (Node 18+, без залежностей)
  content.js         тексти + детермінована ротація за днем (синхронно з app.js)
  send.js            надсилач; cron-режим і --force для тесту
  get-chat-id.js     хелпер для отримання chat_id
.github/workflows/
  deploy.yml         публікація design/ на GitHub Pages
  reminders.yml      щогодинний cron → надсилає слот за часом Києва
```

## Запуск застосунку локально

```bash
python3 -m http.server 8000 --directory design
# http://localhost:8000
```

## Деплой PWA (GitHub Pages)

Пуш у `main` запускає `deploy.yml`, який публікує папку `design/`.
Живий застосунок: **https://yuriiwise.github.io/teplo-app/**
На iPhone: Safari → «Поділитися» → «На екран Home».

## Налаштування Telegram-нагадувань

> ⏳ **Статус: ще не увімкнено.** Застосунок-PWA працює вже зараз; нагадування в
> Telegram запрацюють після цих кроків (робиться один раз, ~5 хв). Поки секрети не
> задані, воркфлоу `reminders.yml` просто нічого не надсилає.

1. Створи бота через **@BotFather** → `/newbot`, візьми **токен**.
2. Напиши боту будь-що, потім дізнайся свій `chat_id`:
   ```bash
   TELEGRAM_BOT_TOKEN=твій_токен node bot/get-chat-id.js
   ```
3. Додай секрети в репозиторій:
   ```bash
   gh secret set TELEGRAM_BOT_TOKEN
   gh secret set TELEGRAM_CHAT_ID     # число; кілька — через кому
   ```
4. Тест (прийде повідомлення в чат):
   ```bash
   TELEGRAM_BOT_TOKEN=… TELEGRAM_CHAT_ID=… node bot/send.js --force morning
   ```

**Розклад** (час Києва, DST-безпечний): 08:00 — ранкова афірмація · 10/12/14/16/18 —
нагадування про воду · 21:00 — вечірня вдячність. Змінюється в `bot/send.js`
(`SCHEDULE`). Cron у Actions може спізнюватись на 5–15 хв — для мʼяких нагадувань це ок.

> Пуш на iOS: Web Push для PWA працює лише на iOS 16.4+ і потребує пуш-сервера, тому
> реальні нагадування робить Telegram-бот. Перемикачі на екрані «Ти» — косметичні.

## Джерело

Імпортовано з проєкту Claude Design «Well being додаток» (`Well-being App.dc.html`)
через `claude_design` MCP.
