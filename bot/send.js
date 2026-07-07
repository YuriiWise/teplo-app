/* Тепло — надсилач нагадувань у Telegram.
 *
 * Запуск GitHub Actions cron: `node bot/send.js`
 *   Обчислює поточну годину в Europe/Kyiv і шле слот, призначений на цю годину.
 * Ручний тест:            `node bot/send.js --force <morning|water|evening>`
 *
 * Env:
 *   TELEGRAM_BOT_TOKEN  — токен від @BotFather
 *   TELEGRAM_CHAT_ID    — chat_id отримувача (або кілька через кому)
 *
 * Node 18+ (використовує глобальний fetch). Без зовнішніх залежностей.
 */
const { buildMessage, kyivParts } = require("./content");

// Розклад за годиною (час Києва) → тип нагадування.
const SCHEDULE = {
  8:  "morning",
  10: "water",
  12: "water",
  14: "water",
  16: "water",
  18: "water",
  21: "evening"
};

async function sendMessage(token, chatId, text) {
  const res = await fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: text,
      parse_mode: "HTML",
      disable_web_page_preview: true
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error("Telegram error for chat " + chatId + ": " +
      (data.description || res.status));
  }
  return data;
}

async function main() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatIds = (process.env.TELEGRAM_CHAT_ID || "")
    .split(",").map((s) => s.trim()).filter(Boolean);

  if (!token || chatIds.length === 0) {
    console.error("Відсутні TELEGRAM_BOT_TOKEN або TELEGRAM_CHAT_ID.");
    process.exit(1);
  }

  const args = process.argv.slice(2);
  const forceIdx = args.indexOf("--force");
  let type;

  if (forceIdx !== -1) {
    type = args[forceIdx + 1];
    if (!type) { console.error("--force потребує тип: morning|water|evening"); process.exit(1); }
  } else {
    const hour = kyivParts().hour;
    type = SCHEDULE[hour];
    if (!type) {
      console.log("Година за Києвом " + hour + ":00 — поза розкладом. Нічого не шлю.");
      return;
    }
    console.log("Година за Києвом " + hour + ":00 → нагадування «" + type + "».");
  }

  const text = buildMessage(type);
  if (!text) { console.error("Невідомий тип нагадування: " + type); process.exit(1); }

  let failed = 0;
  for (const chatId of chatIds) {
    try {
      await sendMessage(token, chatId, text);
      console.log("Надіслано → " + chatId);
    } catch (e) {
      failed++;
      console.error(String(e.message || e));
    }
  }
  if (failed > 0) process.exit(1);
}

main().catch((e) => { console.error(e); process.exit(1); });
