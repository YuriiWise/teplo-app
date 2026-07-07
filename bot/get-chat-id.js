/* Хелпер: дізнатися свій chat_id.
 *
 * 1) Створи бота через @BotFather, візьми токен.
 * 2) Напиши боту будь-яке повідомлення в Telegram (напр. «привіт»).
 * 3) Запусти:  TELEGRAM_BOT_TOKEN=xx: node bot/get-chat-id.js
 *
 * Виведе chat_id усіх, хто нещодавно писав боту. Це число постав у секрет
 * TELEGRAM_CHAT_ID. Node 18+ (глобальний fetch).
 */
async function main() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) { console.error("Постав TELEGRAM_BOT_TOKEN у env."); process.exit(1); }

  const res = await fetch("https://api.telegram.org/bot" + token + "/getUpdates");
  const data = await res.json();
  if (!data.ok) { console.error("Помилка Telegram: " + data.description); process.exit(1); }

  const seen = new Map();
  for (const u of data.result) {
    const msg = u.message || u.edited_message || u.channel_post;
    const chat = msg && msg.chat;
    if (chat) seen.set(chat.id, chat);
  }

  if (seen.size === 0) {
    console.log("Оновлень немає. Напиши боту повідомлення в Telegram і запусти ще раз.");
    return;
  }
  console.log("Знайдені чати (постав потрібний id у TELEGRAM_CHAT_ID):");
  for (const chat of seen.values()) {
    const who = chat.title || [chat.first_name, chat.last_name].filter(Boolean).join(" ") ||
                chat.username || "(без назви)";
    console.log("  chat_id=" + chat.id + "  тип=" + chat.type + "  " + who);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
