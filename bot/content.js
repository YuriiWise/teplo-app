/* Спільний контент нагадувань «Тепло».
 * ВАЖЛИВО: тримати синхронно з масивами в design/app.js — бот і застосунок
 * мають показувати ту саму афірмацію/завдання/запит на конкретну дату.
 * Ротація детермінована за календарним днем (той самий seed, що в app.js). */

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

/* Той самий seed, що в design/app.js: рік*372 + місяць*31 + день (за Києвом). */
function seedFor(date) {
  const p = kyivParts(date);
  return p.year * 372 + (p.month - 1) * 31 + p.day;
}

/* Розбір поточного часу в зоні Europe/Kyiv (DST-безпечно). */
function kyivParts(date) {
  const d = date || new Date();
  const fmt = new Intl.DateTimeFormat("uk-UA", {
    timeZone: "Europe/Kyiv",
    year: "numeric", month: "numeric", day: "numeric", hour: "numeric", hour12: false
  });
  const parts = {};
  for (const p of fmt.formatToParts(d)) parts[p.type] = p.value;
  let hour = parseInt(parts.hour, 10);
  if (hour === 24) hour = 0; // деякі рушії дають "24" опівночі
  return {
    year: parseInt(parts.year, 10),
    month: parseInt(parts.month, 10),
    day: parseInt(parts.day, 10),
    hour
  };
}

function pick(arr, date) { return arr[seedFor(date) % arr.length]; }

const WEEKDAYS = ["Неділя", "Понеділок", "Вівторок", "Середа", "Четвер", "Пʼятниця", "Субота"];
const MONTHS_GEN = ["січня","лютого","березня","квітня","травня","червня",
                    "липня","серпня","вересня","жовтня","листопада","грудня"];

/* Побудова тексту нагадування за типом. Повертає рядок у HTML-розмітці Telegram. */
function buildMessage(type, date) {
  const d = date || new Date();
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  switch (type) {
    case "morning": {
      const a = pick(AFFIRMATIONS, d);
      const t = pick(DAILY_TASKS, d);
      return "☀️ <b>Афірмація дня</b>\n\n<i>" + esc(a) + "</i>\n\n" +
             "Повтори це тричі — вголос або подумки.\n\n" +
             "🕯 <b>Завдання дня:</b> " + esc(t);
    }
    case "water":
      return "💧 " + esc(pick(WATER_NUDGES, d));
    case "evening": {
      const q = pick(JOURNAL_PROMPTS, d);
      return "🌙 <b>Вечірня вдячність</b>\n\n" + esc(q) +
             "\n\nЗапиши одну–три речі у щоденнику «Тепло».";
    }
    default:
      return null;
  }
}

module.exports = {
  AFFIRMATIONS, DAILY_TASKS, JOURNAL_PROMPTS, WATER_NUDGES,
  WEEKDAYS, MONTHS_GEN,
  seedFor, kyivParts, pick, buildMessage
};
