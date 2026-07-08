/* Тепло — Cloudflare Worker: двигун нагадувань + sync API.
 *
 *  fetch()     — крихітний API, який PWA викликає, щоб зберегти кастомні
 *                нагадування у KV (GET/PUT /reminders, захист ключем APP_KEY).
 *  scheduled() — cron (щохвилини) шле нагадування, що настали, у Telegram:
 *                • фіксовані слоти (ранок / вода / вечір) з денним контентом;
 *                • кастомні нагадування з KV (назва + час).
 *
 *  Секрети (wrangler secret put ...): TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, APP_KEY
 *  KV binding: REMINDERS
 */

// ── Денний контент (тримати синхронно з design/app.js та bot/content.js) ──
const AFFIRMATIONS = [
  "Я роблю достатньо. І я — достатньо.",
  "Я дозволяю собі йти у своєму темпі.",
  "Спокій — це теж прогрес.",
  "Сьогодні я обираю ніжність до себе.",
  "Мої почуття важливі й заслуговують на увагу.",
  "Я вдихаю спокій, видихаю напругу.",
  "Кожен маленький крок — це турбота про себе."
];
const DAILY_TASKS = [
  "Згадай момент цього тижня, коли ти щиро сміялась.",
  "Напиши комусь тепле повідомлення без приводу.",
  "Знайди пʼять хвилин тиші лише для себе.",
  "Подивись у вікно й помічай три звуки навколо.",
  "Зроби щось повільно й уважно — напий чаю без поспіху."
];
const JOURNAL_PROMPTS = [
  "За що ти вдячна цього ранку?",
  "Що сьогодні змусило тебе всміхнутись?",
  "Хто чи що подарувало тобі тепло цього тижня?",
  "Яка маленька перемога сьогодні твоя?"
];
const WATER_NUDGES = [
  "Час на склянку води 💧 Маленька турбота — велика ніжність.",
  "Ковток води? Тіло дякує за кожну склянку 💧",
  "Пауза на воду 💧 Вдихни, випий, продовжуй у своєму темпі.",
  "Нагадування про воду 💧 Ти дбаєш про себе — і це прекрасно."
];

// Фіксовані слоти: година (за Києвом) → тип
const SLOTS = { 8: "morning", 10: "water", 12: "water", 14: "water", 16: "water", 18: "water", 21: "evening" };

// ── Час у зоні Europe/Kyiv (DST-безпечно) ───────────────────────────────
function kyivParts(date) {
  const fmt = new Intl.DateTimeFormat("uk-UA", {
    timeZone: "Europe/Kyiv",
    year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric", hour12: false
  });
  const p = {};
  for (const part of fmt.formatToParts(date)) p[part.type] = part.value;
  let hour = parseInt(p.hour, 10); if (hour === 24) hour = 0;
  return {
    year: parseInt(p.year, 10), month: parseInt(p.month, 10), day: parseInt(p.day, 10),
    hour: hour, minute: parseInt(p.minute, 10)
  };
}
function seedFor(p) { return p.year * 372 + (p.month - 1) * 31 + p.day; }
function pick(arr, seed) { return arr[seed % arr.length]; }
function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function builtinMessage(type, seed) {
  if (type === "morning") {
    return "☀️ <b>Афірмація дня</b>\n\n<i>" + escapeHtml(pick(AFFIRMATIONS, seed)) + "</i>\n\n" +
      "Повтори це тричі — вголос або подумки.\n\n" +
      "🕯 <b>Завдання дня:</b> " + escapeHtml(pick(DAILY_TASKS, seed));
  }
  if (type === "water") return escapeHtml(pick(WATER_NUDGES, seed));
  if (type === "evening") {
    return "🌙 <b>Вечірня вдячність</b>\n\n" + escapeHtml(pick(JOURNAL_PROMPTS, seed)) +
      "\n\nЗапиши одну–три речі у щоденнику «Тепло».";
  }
  return null;
}

// ── Telegram ─────────────────────────────────────────────────────────────
async function sendTelegram(env, text) {
  const ids = String(env.TELEGRAM_CHAT_ID || "").split(",").map((s) => s.trim()).filter(Boolean);
  await Promise.all(ids.map((chatId) =>
    fetch("https://api.telegram.org/bot" + env.TELEGRAM_BOT_TOKEN + "/sendMessage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: text, parse_mode: "HTML", disable_web_page_preview: true })
    })
  ));
}

// Надіслати один раз (dedup через KV-маркер на добу).
async function maybeSend(env, dedupKey, text) {
  if (!text) return;
  const seen = await env.REMINDERS.get("sent:" + dedupKey);
  if (seen) return;
  await sendTelegram(env, text);
  await env.REMINDERS.put("sent:" + dedupKey, "1", { expirationTtl: 172800 }); // 2 доби
}

// ── CORS ─────────────────────────────────────────────────────────────────
function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-App-Key"
  };
}
function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: Object.assign({ "Content-Type": "application/json" }, corsHeaders())
  });
}

// Нормалізація списку кастомних нагадувань (захист від сміття).
function sanitize(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 50).map((r) => ({
    id: String(r.id || ("cr" + Date.now())).slice(0, 40),
    title: String(r.title || "").slice(0, 60),
    time: /^\d\d:\d\d$/.test(r.time) ? r.time : "09:00",
    on: !!r.on
  })).filter((r) => r.title);
}

export default {
  // API для PWA
  async fetch(req, env) {
    const url = new URL(req.url);

    if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders() });
    if (url.pathname === "/health") return json({ ok: true });

    if (url.pathname === "/reminders") {
      const key = url.searchParams.get("key") || req.headers.get("X-App-Key");
      if (!env.APP_KEY || key !== env.APP_KEY) return json({ error: "unauthorized" }, 401);

      if (req.method === "GET") {
        const data = await env.REMINDERS.get("custom");
        return json(JSON.parse(data || "[]"));
      }
      if (req.method === "PUT") {
        let body;
        try { body = await req.json(); } catch (e) { return json({ error: "bad json" }, 400); }
        const clean = sanitize(body);
        await env.REMINDERS.put("custom", JSON.stringify(clean));
        return json({ ok: true, count: clean.length });
      }
      return json({ error: "method not allowed" }, 405);
    }
    return json({ error: "not found" }, 404);
  },

  // Cron — щохвилини
  async scheduled(event, env, ctx) {
    const p = kyivParts(new Date());
    const hhmm = String(p.hour).padStart(2, "0") + ":" + String(p.minute).padStart(2, "0");
    const dateKey = p.year + "-" + p.month + "-" + p.day;
    const seed = seedFor(p);
    const jobs = [];

    // Фіксовані слоти — лише на рівній годині (:00)
    if (p.minute === 0 && SLOTS[p.hour]) {
      const type = SLOTS[p.hour];
      jobs.push(maybeSend(env, "builtin:" + type + ":" + dateKey, builtinMessage(type, seed)));
    }

    // Кастомні нагадування з KV
    const data = await env.REMINDERS.get("custom");
    const list = JSON.parse(data || "[]");
    for (const r of list) {
      if (r.on && r.time === hhmm) {
        jobs.push(maybeSend(env, "custom:" + r.id + ":" + dateKey + ":" + hhmm,
          "🔔 <b>" + escapeHtml(r.title) + "</b>"));
      }
    }

    ctx.waitUntil(Promise.all(jobs));
  }
};
