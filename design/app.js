/* Тепло — well-being app. Vanilla JS, localStorage-backed, no build step. */
(function () {
  "use strict";

  // ── Ukrainian date helpers ──────────────────────────────────
  var WEEKDAYS = ["Неділя", "Понеділок", "Вівторок", "Середа", "Четвер", "Пʼятниця", "Субота"];
  var MONTHS_GEN = ["січня", "лютого", "березня", "квітня", "травня", "червня",
                    "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
  function fmtLong(d) { return WEEKDAYS[d.getDay()] + ", " + d.getDate() + " " + MONTHS_GEN[d.getMonth()]; }
  function fmtShort(d) { return d.getDate() + " " + MONTHS_GEN[d.getMonth()]; }
  function dayKey(d) { return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }

  var AFFIRMATIONS = [
    "Я роблю достатньо. І я — достатньо.",
    "Я дозволяю собі йти у своєму темпі.",
    "Спокій — це теж прогрес.",
    "Сьогодні я обираю ніжність до себе.",
    "Мої почуття важливі й заслуговують на увагу.",
    "Я вдихаю спокій, видихаю напругу.",
    "Кожен маленький крок — це турбота про себе."
  ];
  var DAILY_TASKS = [
    "Згадай момент цього тижня, коли ти щиро сміялась.",
    "Напиши комусь тепле повідомлення без приводу.",
    "Знайди пʼять хвилин тиші лише для себе.",
    "Подивись у вікно й помічай три звуки навколо.",
    "Зроби щось повільно й уважно — напий чаю без поспіху."
  ];
  var JOURNAL_PROMPTS = [
    "За що ти вдячна цього ранку?",
    "Що сьогодні змусило тебе всміхнутись?",
    "Хто чи що подарувало тобі тепло цього тижня?",
    "Яка маленька перемога сьогодні твоя?"
  ];

  // ── State (persisted) — усе з нуля для нового користувача ────
  var DEFAULT_STATE = {
    name: "Каріна",
    water: 0, waterGoal: 8,
    stretchDone: false, stretchTime: null,
    walkDone: false,
    savedAffirmation: false,
    collection: [],
    entries: [],
    streak: 0,
    lastEntryDay: null,
    settings: { morning: true, water: true, movement: true, evening: false },
    customReminders: []
  };

  var STORE_KEY = "teplo.state.v2";
  var state = load();
  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return clone(DEFAULT_STATE);
      var saved = JSON.parse(raw);
      var merged = clone(DEFAULT_STATE);
      for (var k in saved) if (saved.hasOwnProperty(k)) merged[k] = saved[k];
      return merged;
    } catch (e) { return clone(DEFAULT_STATE); }
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  // seed of-the-day content, stable per calendar day
  var today = new Date();
  var seed = (today.getFullYear() * 372 + today.getMonth() * 31 + today.getDate());
  var affirmation = AFFIRMATIONS[seed % AFFIRMATIONS.length];
  var dailyTask = DAILY_TASKS[seed % DAILY_TASKS.length];
  var journalPrompt = JOURNAL_PROMPTS[seed % JOURNAL_PROMPTS.length];

  // ── Tiny DOM helpers ────────────────────────────────────────
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  var toastTimer;
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2200);
  }

  // ── Icons ───────────────────────────────────────────────────
  var IC = {
    water: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11Z" fill="#6E97AB"/></svg>',
    stretch: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#8E6DB5" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M19 5l-1.4 1.4M6.4 17.6L5 19"/></svg>',
    walk: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#B5678C" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21c4-5 7-8 7-11a7 7 0 0 0-14 0c0 3 3 6 7 11Z"/><circle cx="12" cy="10" r="2.4"/></svg>',
    check: '<svg width="26" height="26" viewBox="0 0 26 26"><circle cx="13" cy="13" r="12" fill="#8E6DB5"/><path d="M7.5 13.5l3.5 3.5 7.5-8" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    heart: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10Z"/></svg>',
    share: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 15V3M8 7l4-4 4 4"/></svg>',
    bell: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 5 3 9H3c0-4 3-2 3-9Z"/><path d="M10 21a2 2 0 0 0 4 0"/></svg>',
    pencil: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    plus: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    trash: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/></svg>'
  };

  // ── Screen renderers ────────────────────────────────────────
  function ritualsDoneCount() {
    return (state.water >= state.waterGoal ? 1 : 0) + (state.stretchDone ? 1 : 0) + (state.walkDone ? 1 : 0);
  }

  function renderToday() {
    var waterPct = Math.min(100, Math.round(state.water / state.waterGoal * 100));
    return '' +
    '<div class="screen bg-today" data-screen="today"><div class="screen-scroll">' +
      '<div>' +
        '<div class="greeting-date">' + esc(fmtLong(today)) + '</div>' +
        '<div class="greeting-hello">Доброго ранку, <span class="italic-accent">' + esc(state.name) + '</span></div>' +
      '</div>' +

      '<div class="affirm-hero">' +
        '<div class="eyebrow">Афірмація дня</div>' +
        '<div class="quote">' + affirmation + '</div>' +
        '<div class="foot"><div class="rule"></div><span>Оновиться завтра о 8:00</span></div>' +
      '</div>' +

      '<div class="section-head"><span class="title">Ритуали дня</span>' +
        '<span class="meta" id="ritual-count">' + ritualsDoneCount() + ' з 3</span></div>' +

      '<div class="rituals">' +
        // water
        '<div class="ritual" data-ritual="water">' +
          '<div class="ic ic-water">' + IC.water + '</div>' +
          '<div class="body"><div class="name">Вода</div>' +
            '<div class="sub"><span id="water-count">' + state.water + '</span> з ' + state.waterGoal + ' склянок</div>' +
            '<div class="bar"><i id="water-bar" style="width:' + waterPct + '%"></i></div></div>' +
          '<button class="plus-btn" id="water-plus" aria-label="Додати склянку води">+</button>' +
        '</div>' +
        // stretch
        renderStretch() +
        // walk
        renderWalk() +
      '</div>' +

      '<div class="daily-task">' +
        '<div class="lbl"><span class="dot"></span><span>Завдання дня</span></div>' +
        '<div class="txt">' + dailyTask + '</div>' +
      '</div>' +

    '</div></div>';
  }

  function renderStretch() {
    var done = state.stretchDone;
    return '<div class="ritual' + (done ? ' completed' : '') + '" data-ritual="stretch">' +
      '<div class="ic ic-stretch">' + IC.stretch + '</div>' +
      '<div class="body"><div class="name">Встань і розтягнись</div>' +
        '<div class="sub">' + (done ? "Зроблено о " + esc(state.stretchTime) + " · так тримати" : "Кілька хвилин мʼякого руху") + '</div></div>' +
      (done ? '<span class="check-done">' + IC.check + '</span>'
            : '<button class="pill-btn" style="color:#8E6DB5;background:#EDE4F3">Готово</button>') +
    '</div>';
  }

  function renderWalk() {
    var done = state.walkDone;
    return '<div class="ritual' + (done ? ' completed' : '') + '" data-ritual="walk">' +
      '<div class="ic ic-walk">' + IC.walk + '</div>' +
      '<div class="body"><div class="name">Коротка прогулянка</div>' +
        '<div class="sub">' + (done ? "Зроблено · дякую собі" : "10 хвилин свіжого повітря") + '</div></div>' +
      (done ? '<span class="check-done">' + IC.check + '</span>'
            : '<button class="pill-btn">Почати</button>') +
    '</div>';
  }

  function collectionItemsHTML() {
    if (state.collection.length === 0) {
      return '<div class="item" style="color:#9E8AB0;font-style:italic;">Збережені афірмації зʼявляться тут.</div>';
    }
    return state.collection.slice(0, 3).map(function (c) {
      return '<div class="item">' + esc(c) + '</div>';
    }).join("");
  }

  function renderAffirm() {
    var saved = state.savedAffirmation;
    var count = state.collection.length;
    var items = collectionItemsHTML();
    return '' +
    '<div class="screen bg-affirm affirm-screen" data-screen="affirm"><div class="screen-scroll" style="display:flex;flex-direction:column">' +
      '<div class="top"><span class="l">Афірмація дня</span><span class="r">' + esc(fmtShort(today)) + '</span></div>' +
      '<div class="center">' +
        '<div class="kicker">Сьогодні</div>' +
        '<div class="big">' + affirmation + '</div>' +
        '<div class="desc">Повтори це тричі — вголос або подумки. Дозволь словам осісти, перш ніж почати день.</div>' +
      '</div>' +
      '<div class="affirm-actions">' +
        '<button class="glass-btn' + (saved ? ' saved' : '') + '" id="save-affirm">' + IC.heart +
          '<span id="save-label">' + (saved ? "Збережено" : "Зберегти") + '</span></button>' +
        '<button class="glass-btn" id="share-affirm">' + IC.share + 'Поділитись</button>' +
      '</div>' +
      '<div class="collection">' +
        '<div class="head" id="coll-head">Твоя колекція · ' + count + '</div>' +
        '<div id="coll-items">' + items + '</div>' +
      '</div>' +
    '</div></div>';
  }

  function entriesHTML() {
    if (state.entries.length === 0) {
      return '<div class="entry" style="color:#9E8AB0;font-style:italic;">Тут зберігатимуться твої записи вдячності.</div>';
    }
    return state.entries.map(function (e, i) {
      return '<div class="entry' + (i === 0 && e._new ? ' new' : '') + '">' +
        '<div class="when">' + esc(e.when) + '</div><div class="text">' + esc(e.text) + '</div></div>';
    }).join("");
  }

  function renderJournal() {
    var streakLbl = state.streak === 0
      ? "Почни сьогодні — перший запис попереду"
      : "Маленька звичка, велика ніжність";
    return '' +
    '<div class="screen bg-today" data-screen="journal"><div class="screen-scroll">' +
      '<div class="journal-title">Щоденник <span class="italic-accent">вдячності</span></div>' +
      '<div class="streak"><div class="num" id="streak-num">' + state.streak + '</div>' +
        '<div><div class="lbl-1">днів поспіль</div><div class="lbl-2" id="streak-sub">' + streakLbl + '</div></div></div>' +
      '<div class="journal-prompt">' +
        '<div class="eyebrow">Сьогодні</div>' +
        '<div class="q">' + esc(journalPrompt) + '</div>' +
        '<textarea class="journal-input" id="journal-input" placeholder="Напиши одну-три речі…"></textarea>' +
        '<button class="journal-save" id="journal-save" disabled>Записати</button>' +
      '</div>' +
      '<div class="past-head">Раніше</div>' +
      '<div class="past" id="past">' + entriesHTML() + '</div>' +
    '</div></div>';
  }

  function renderYou() {
    var s = state.settings;
    function row(key, name, desc) {
      return '<div class="setting"><div class="ic">' + IC.bell + '</div>' +
        '<div class="body"><div class="name">' + esc(name) + '</div><div class="desc">' + esc(desc) + '</div></div>' +
        '<button class="switch' + (s[key] ? ' on' : '') + '" data-setting="' + key + '" role="switch" aria-checked="' + !!s[key] + '" aria-label="' + esc(name) + '"></button></div>';
    }
    var count = state.collection.length;
    var initial = (state.name || "?").charAt(0).toUpperCase();
    return '' +
    '<div class="screen bg-you" data-screen="you"><div class="screen-scroll">' +
      '<div class="you-header"><div class="avatar" id="you-avatar">' + esc(initial) + '</div>' +
        '<div style="flex:1;min-width:0"><div class="you-name" id="you-name">' + esc(state.name) + '</div>' +
        '<div class="you-sub">Твій простір турботи</div></div>' +
        '<button class="edit-name-btn" id="edit-name" aria-label="Змінити імʼя">' + IC.pencil + '</button></div>' +

      '<div class="stats-row">' +
        '<div class="stat"><div class="n" id="stat-streak">' + state.streak + '</div><div class="l">днів поспіль</div></div>' +
        '<div class="stat"><div class="n" id="stat-coll">' + count + '</div><div class="l">афірмацій</div></div>' +
        '<div class="stat"><div class="n" id="stat-entries">' + state.entries.length + '</div><div class="l">записів</div></div>' +
      '</div>' +

      '<div class="settings">' +
        row("morning", "Ранкова афірмація", "Щодня о 8:00") +
        row("water", "Нагадування про воду", "Кожні 2 години") +
        row("movement", "Рух і прогулянка", "Опівдні та ввечері") +
        row("evening", "Вечірня вдячність", "О 21:00") +
      '</div>' +

      '<div class="section-head" style="margin-top:26px"><span class="title">Мої нагадування</span></div>' +
      '<div class="settings" id="custom-list">' + customRemindersHTML() + '</div>' +
      '<button class="add-reminder" id="add-reminder">' + IC.plus + ' Додати нагадування</button>' +
      '<div class="add-reminder-form" id="reminder-form" hidden>' +
        '<input class="reminder-input" id="reminder-title" type="text" maxlength="40" placeholder="Назва (напр. Вітаміни)">' +
        '<div class="reminder-form-row">' +
          '<input class="reminder-time" id="reminder-time" type="time" value="09:00">' +
          '<button class="reminder-cancel" id="reminder-cancel">Скасувати</button>' +
          '<button class="reminder-add" id="reminder-save">Додати</button>' +
        '</div>' +
      '</div>' +
      '<div class="section-head" style="margin-top:26px"><span class="title">Сповіщення в Telegram</span></div>' +
      '<div class="sync-box" id="sync-box">' + syncBoxHTML() + '</div>' +
      '<div class="you-note">«Турбота про себе — не розкіш, а тихий щоденний вибір.»</div>' +
    '</div></div>';
  }

  // ── Mount ───────────────────────────────────────────────────
  // ── Telegram sync (Cloudflare Worker) ───────────────────────
  var SYNC_KEY = "teplo.sync";
  function getSync() {
    try { return JSON.parse(localStorage.getItem(SYNC_KEY) || "null"); } catch (e) { return null; }
  }
  function setSync(cfg) { try { localStorage.setItem(SYNC_KEY, JSON.stringify(cfg)); } catch (e) {} }
  function clearSync() { try { localStorage.removeItem(SYNC_KEY); } catch (e) {} }
  function apiUrl(cfg, path) {
    var base = String(cfg.url).replace(/\/+$/, "");
    return base + path + "?key=" + encodeURIComponent(cfg.key);
  }
  // Надіслати поточний список нагадувань у Worker (fire-and-forget).
  function syncPush() {
    var cfg = getSync();
    if (!cfg || !cfg.url) return;
    fetch(apiUrl(cfg, "/reminders"), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state.customReminders)
    }).catch(function () {});
  }

  function syncBoxHTML() {
    var cfg = getSync();
    if (cfg && cfg.url) {
      var host = "";
      try { host = new URL(cfg.url).host; } catch (e) { host = cfg.url; }
      return '<div class="sync-connected">' +
        '<div class="sync-status"><span class="sync-dot"></span>Підключено · нагадування шлються в Telegram</div>' +
        '<div class="sync-host">' + esc(host) + '</div>' +
        '<button class="sync-disconnect" id="sync-disconnect">Відключити</button>' +
      '</div>';
    }
    return '<div class="sync-form">' +
      '<div class="sync-hint">Вкажи адресу свого Cloudflare Worker і код доступу (APP_KEY) — і кастомні нагадування надсилатимуться в Telegram у заданий час. Як налаштувати — у worker/README.md.</div>' +
      '<input class="reminder-input" id="sync-url" type="url" inputmode="url" placeholder="https://teplo-reminders.…workers.dev">' +
      '<input class="reminder-input" id="sync-key" type="text" placeholder="Код доступу (APP_KEY)">' +
      '<button class="reminder-add" id="sync-connect" style="width:100%">Підключити</button>' +
    '</div>';
  }

  function customRemindersHTML() {
    if (!state.customReminders || state.customReminders.length === 0) {
      return '<div class="setting" style="color:#9E8AB0"><div class="body">' +
        '<div class="desc" style="font-style:italic">Ще немає своїх нагадувань. Додай перше нижче.</div></div></div>';
    }
    return state.customReminders.map(function (r) {
      return '<div class="setting" data-cr="' + r.id + '"><div class="ic">' + IC.bell + '</div>' +
        '<div class="body"><div class="name">' + esc(r.title) + '</div>' +
        '<div class="desc">Щодня о ' + esc(r.time) + '</div></div>' +
        '<button class="switch' + (r.on ? ' on' : '') + '" data-cr-toggle="' + r.id + '" role="switch" aria-checked="' + !!r.on + '" aria-label="' + esc(r.title) + '"></button>' +
        '<button class="reminder-del" data-cr-del="' + r.id + '" aria-label="Видалити">' + IC.trash + '</button></div>';
    }).join("");
  }

  var screensEl = $("#screens");
  function mount() {
    screensEl.innerHTML = renderToday() + renderAffirm() + renderJournal() + renderYou();
    wireToday();
    wireAffirm();
    wireJournal();
    wireYou();
  }

  // ── Wiring ──────────────────────────────────────────────────
  function refreshRitualCount() {
    var el = $("#ritual-count");
    if (el) el.textContent = ritualsDoneCount() + " з 3";
  }

  function wireToday() {
    var plus = $("#water-plus");
    if (plus) plus.addEventListener("click", function () {
      if (state.water < state.waterGoal) state.water++;
      else state.water = state.waterGoal;
      $("#water-count").textContent = state.water;
      $("#water-bar").style.width = Math.min(100, Math.round(state.water / state.waterGoal * 100)) + "%";
      if (state.water >= state.waterGoal) toast("Вода на сьогодні — виконано 💧");
      refreshRitualCount();
      save();
    });

    var stretch = $('[data-ritual="stretch"]');
    if (stretch) {
      var sBtn = stretch.querySelector(".pill-btn");
      if (sBtn) sBtn.addEventListener("click", function () {
        state.stretchDone = true;
        state.stretchTime = new Date().toLocaleTimeString("uk-UA", { hour: "2-digit", minute: "2-digit" });
        stretch.outerHTML = renderStretch();
        refreshRitualCount(); save();
        toast("Тіло дякує тобі ✨");
      });
    }

    var walk = $('[data-ritual="walk"]');
    if (walk) {
      var wBtn = walk.querySelector(".pill-btn");
      if (wBtn) wBtn.addEventListener("click", function () {
        state.walkDone = true;
        walk.outerHTML = renderWalk();
        refreshRitualCount(); save();
        toast("Гарної прогулянки 🍃");
      });
    }
  }

  function wireAffirm() {
    var saveBtn = $("#save-affirm");
    if (saveBtn) saveBtn.addEventListener("click", function () {
      state.savedAffirmation = !state.savedAffirmation;
      var quoted = "«" + affirmation.replace(/ /g, " ") + "»";
      if (state.savedAffirmation) {
        if (state.collection.indexOf(quoted) === -1) state.collection.unshift(quoted);
        saveBtn.classList.add("saved");
        $("#save-label").textContent = "Збережено";
        toast("Додано до колекції 🤍");
      } else {
        var idx = state.collection.indexOf(quoted);
        if (idx !== -1) state.collection.splice(idx, 1);
        saveBtn.classList.remove("saved");
        $("#save-label").textContent = "Зберегти";
      }
      updateCollectionUI();
      save();
    });

    var shareBtn = $("#share-affirm");
    if (shareBtn) shareBtn.addEventListener("click", function () {
      var text = affirmation.replace(/ /g, " ") + "\n\n— Тепло";
      if (navigator.share) {
        navigator.share({ text: text }).catch(function () {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(function () { toast("Скопійовано 📋"); })
          .catch(function () { toast("Поділись цим теплом 💜"); });
      } else {
        toast("Поділись цим теплом 💜");
      }
    });
  }

  function updateCollectionUI() {
    var count = state.collection.length;
    var head = $("#coll-head"); if (head) head.textContent = "Твоя колекція · " + count;
    var items = $("#coll-items");
    if (items) items.innerHTML = collectionItemsHTML();
    var sc = $("#stat-coll"); if (sc) sc.textContent = count;
  }

  function wireJournal() {
    var input = $("#journal-input");
    var btn = $("#journal-save");
    if (!input || !btn) return;
    input.addEventListener("input", function () {
      btn.disabled = input.value.trim().length === 0;
    });
    btn.addEventListener("click", function () {
      var text = input.value.trim();
      if (!text) return;
      var key = dayKey(today);
      var alreadyToday = state.lastEntryDay === key;
      state.entries.unshift({ when: "Сьогодні", text: text, _new: true });
      // relabel a previous "Сьогодні" that is now older
      for (var i = 1; i < state.entries.length; i++) {
        if (state.entries[i].when === "Сьогодні") { state.entries[i].when = "Раніше сьогодні"; }
      }
      if (!alreadyToday) { state.streak++; state.lastEntryDay = key; }
      input.value = "";
      btn.disabled = true;
      $("#past").innerHTML = state.entries.map(function (e, i) {
        return '<div class="entry' + (i === 0 ? ' new' : '') + '">' +
          '<div class="when">' + esc(e.when) + '</div><div class="text">' + esc(e.text) + '</div></div>';
      }).join("");
      $("#streak-num").textContent = state.streak;
      var sub = $("#streak-sub"); if (sub) sub.textContent = "Маленька звичка, велика ніжність";
      var se = $("#stat-streak"); if (se) se.textContent = state.streak;
      var en = $("#stat-entries"); if (en) en.textContent = state.entries.length;
      save();
      toast("Записано з вдячністю 🤍");
    });
  }

  function wireYou() {
    // Fixed reminder toggles
    $all(".switch[data-setting]").forEach(function (sw) {
      sw.addEventListener("click", function () {
        var key = sw.getAttribute("data-setting");
        state.settings[key] = !state.settings[key];
        sw.classList.toggle("on", state.settings[key]);
        sw.setAttribute("aria-checked", String(state.settings[key]));
        save();
      });
    });

    wireNameEdit();
    wireCustomReminders();
  }

  function wireNameEdit() {
    var btn = $("#edit-name");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var nameEl = $("#you-name");
      if (!nameEl || $("#name-input")) return;
      var current = state.name;
      nameEl.innerHTML = '<input id="name-input" class="name-input" maxlength="24" value="' +
        esc(current).replace(/"/g, "&quot;") + '">';
      var input = $("#name-input");
      input.focus();
      input.select();
      function commit() {
        var v = input.value.trim() || "Каріна";
        state.name = v;
        save();
        applyName();
      }
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); input.blur(); }
        if (e.key === "Escape") { input.value = current; input.blur(); }
      });
      input.addEventListener("blur", commit);
    });
  }

  // Reflect the current name across the whole app (greeting, avatar, profile).
  function applyName() {
    var nameEl = $("#you-name"); if (nameEl) nameEl.textContent = state.name;
    var av = $("#you-avatar"); if (av) av.textContent = (state.name || "?").charAt(0).toUpperCase();
    var greet = $('[data-screen="today"] .greeting-hello .italic-accent');
    if (greet) greet.textContent = state.name;
  }

  function wireCustomReminders() {
    var addBtn = $("#add-reminder");
    var form = $("#reminder-form");
    var titleInput = $("#reminder-title");
    var timeInput = $("#reminder-time");
    var saveBtn = $("#reminder-save");
    var cancelBtn = $("#reminder-cancel");

    if (addBtn && form) {
      addBtn.addEventListener("click", function () {
        form.hidden = false;
        addBtn.hidden = true;
        titleInput.focus();
      });
    }
    function closeForm() {
      if (!form) return;
      form.hidden = true;
      if (addBtn) addBtn.hidden = false;
      titleInput.value = "";
      timeInput.value = "09:00";
    }
    if (cancelBtn) cancelBtn.addEventListener("click", closeForm);
    if (saveBtn) saveBtn.addEventListener("click", function () {
      var title = (titleInput.value || "").trim();
      var time = timeInput.value || "09:00";
      if (!title) { titleInput.focus(); return; }
      state.customReminders.push({
        id: "cr" + Date.now(),
        title: title,
        time: time,
        on: true
      });
      save();
      syncPush();
      refreshCustomList();
      closeForm();
      toast("Нагадування додано 🔔");
    });

    bindCustomListEvents();
    wireSync();
  }

  function wireSync() {
    var connectBtn = $("#sync-connect");
    if (connectBtn) connectBtn.addEventListener("click", function () {
      var url = ($("#sync-url").value || "").trim();
      var key = ($("#sync-key").value || "").trim();
      if (!url || !key) { toast("Заповни адресу й код доступу"); return; }
      connectBtn.textContent = "Перевіряю…";
      connectBtn.disabled = true;
      var cfg = { url: url.replace(/\/+$/, ""), key: key };
      // Перевіряємо доступ, тоді зберігаємо конфіг і виштовхуємо поточний список.
      fetch(apiUrl(cfg, "/reminders"), { method: "GET" })
        .then(function (r) {
          if (r.status === 401) throw new Error("Невірний код доступу");
          if (!r.ok) throw new Error("Не вдалося зʼєднатися");
          return r.json();
        })
        .then(function (remote) {
          setSync(cfg);
          // Якщо на пристрої порожньо, а в хмарі є — переймаємо хмарні.
          if ((!state.customReminders || state.customReminders.length === 0) &&
              Array.isArray(remote) && remote.length > 0) {
            state.customReminders = remote;
            save();
            refreshCustomList();
          } else {
            syncPush();
          }
          refreshSyncBox();
          toast("Підключено ☁️");
        })
        .catch(function (e) {
          connectBtn.textContent = "Підключити";
          connectBtn.disabled = false;
          toast(e.message || "Помилка підключення");
        });
    });

    var disconnectBtn = $("#sync-disconnect");
    if (disconnectBtn) disconnectBtn.addEventListener("click", function () {
      clearSync();
      refreshSyncBox();
      toast("Відключено");
    });
  }

  function refreshSyncBox() {
    var box = $("#sync-box");
    if (box) box.innerHTML = syncBoxHTML();
    wireSync();
  }

  function refreshCustomList() {
    var list = $("#custom-list");
    if (list) list.innerHTML = customRemindersHTML();
    bindCustomListEvents();
  }

  function bindCustomListEvents() {
    $all("[data-cr-toggle]").forEach(function (sw) {
      sw.addEventListener("click", function () {
        var id = sw.getAttribute("data-cr-toggle");
        var r = findReminder(id);
        if (!r) return;
        r.on = !r.on;
        sw.classList.toggle("on", r.on);
        sw.setAttribute("aria-checked", String(r.on));
        save();
        syncPush();
      });
    });
    $all("[data-cr-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-cr-del");
        state.customReminders = state.customReminders.filter(function (r) { return r.id !== id; });
        save();
        syncPush();
        refreshCustomList();
        toast("Нагадування видалено");
      });
    });
  }

  function findReminder(id) {
    for (var i = 0; i < state.customReminders.length; i++) {
      if (state.customReminders[i].id === id) return state.customReminders[i];
    }
    return null;
  }

  // ── Tab navigation ──────────────────────────────────────────
  var tabs = $all(".tab");
  function activate(name) {
    $all(".screen").forEach(function (s) {
      s.classList.toggle("active", s.getAttribute("data-screen") === name);
    });
    tabs.forEach(function (t) { t.classList.toggle("active", t.getAttribute("data-tab") === name); });
    var scr = $('[data-screen="' + name + '"] .screen-scroll');
    if (scr) scr.scrollTop = 0;
    try { history.replaceState(null, "", "#" + name); } catch (e) {}
  }
  tabs.forEach(function (t) {
    t.addEventListener("click", function () { activate(t.getAttribute("data-tab")); });
  });

  // ── Boot ────────────────────────────────────────────────────
  mount();
  var start = (location.hash || "").replace("#", "");
  activate(["today", "affirm", "journal", "you"].indexOf(start) !== -1 ? start : "today");

  // ── PWA: register service worker (offline + installable) ─────
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    });
  }
})();
