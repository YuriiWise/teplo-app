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

  // ── State (persisted) ───────────────────────────────────────
  var DEFAULT_STATE = {
    name: "Соня",
    water: 5, waterGoal: 8,
    stretchDone: true, stretchTime: "11:20",
    walkDone: false,
    savedAffirmation: false,
    collection: [
      "«Я дозволяю собі йти у своєму темпі.»",
      "«Спокій — це теж прогрес.»"
    ],
    collectionBase: 24,
    entries: [
      { when: "Учора", text: "Ранкова кава біля відкритого вікна · дзвінок від мами · встигла на автобус в останню секунду." },
      { when: "Понеділок", text: "Тепла ковдра після дощу · знайшла улюблену пісню · колега похвалив роботу." },
      { when: "Неділя", text: "Довгий сон · прогулянка в парку · вечеря з подругою." }
    ],
    streak: 12,
    lastEntryDay: null,
    settings: { morning: true, water: true, movement: true, evening: false }
  };

  var STORE_KEY = "teplo.state.v1";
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
    bell: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 5 3 9H3c0-4 3-2 3-9Z"/><path d="M10 21a2 2 0 0 0 4 0"/></svg>'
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

  function renderAffirm() {
    var saved = state.savedAffirmation;
    var count = state.collectionBase + state.collection.length - 2;
    var items = state.collection.slice(0, 2).map(function (c) {
      return '<div class="item">' + esc(c) + '</div>';
    }).join("");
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

  function renderJournal() {
    var entries = state.entries.map(function (e, i) {
      return '<div class="entry' + (i === 0 && e._new ? ' new' : '') + '">' +
        '<div class="when">' + esc(e.when) + '</div><div class="text">' + esc(e.text) + '</div></div>';
    }).join("");
    return '' +
    '<div class="screen bg-today" data-screen="journal"><div class="screen-scroll">' +
      '<div class="journal-title">Щоденник <span class="italic-accent">вдячності</span></div>' +
      '<div class="streak"><div class="num" id="streak-num">' + state.streak + '</div>' +
        '<div><div class="lbl-1">днів поспіль</div><div class="lbl-2">Маленька звичка, велика ніжність</div></div></div>' +
      '<div class="journal-prompt">' +
        '<div class="eyebrow">Сьогодні</div>' +
        '<div class="q">' + esc(journalPrompt) + '</div>' +
        '<textarea class="journal-input" id="journal-input" placeholder="Напиши одну-три речі…"></textarea>' +
        '<button class="journal-save" id="journal-save" disabled>Записати</button>' +
      '</div>' +
      '<div class="past-head">Раніше</div>' +
      '<div class="past" id="past">' + entries + '</div>' +
    '</div></div>';
  }

  function renderYou() {
    var s = state.settings;
    function row(key, name, desc) {
      return '<div class="setting"><div class="ic">' + IC.bell + '</div>' +
        '<div class="body"><div class="name">' + esc(name) + '</div><div class="desc">' + esc(desc) + '</div></div>' +
        '<button class="switch' + (s[key] ? ' on' : '') + '" data-setting="' + key + '" role="switch" aria-checked="' + !!s[key] + '" aria-label="' + esc(name) + '"></button></div>';
    }
    var count = state.collectionBase + state.collection.length - 2;
    var initial = (state.name || "?").charAt(0);
    return '' +
    '<div class="screen bg-you" data-screen="you"><div class="screen-scroll">' +
      '<div class="you-header"><div class="avatar">' + esc(initial) + '</div>' +
        '<div><div class="you-name">' + esc(state.name) + '</div>' +
        '<div class="you-sub">З Теплом уже 34 дні</div></div></div>' +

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

      '<div class="you-note">«Турбота про себе — не розкіш, а тихий щоденний вибір.»</div>' +
    '</div></div>';
  }

  // ── Mount ───────────────────────────────────────────────────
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
    var count = state.collectionBase + state.collection.length - 2;
    var head = $("#coll-head"); if (head) head.textContent = "Твоя колекція · " + count;
    var items = $("#coll-items");
    if (items) items.innerHTML = state.collection.slice(0, 2).map(function (c) {
      return '<div class="item">' + esc(c) + '</div>';
    }).join("");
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
      var se = $("#stat-streak"); if (se) se.textContent = state.streak;
      var en = $("#stat-entries"); if (en) en.textContent = state.entries.length;
      save();
      toast("Записано з вдячністю 🤍");
    });
  }

  function wireYou() {
    $all(".switch").forEach(function (sw) {
      sw.addEventListener("click", function () {
        var key = sw.getAttribute("data-setting");
        state.settings[key] = !state.settings[key];
        sw.classList.toggle("on", state.settings[key]);
        sw.setAttribute("aria-checked", String(state.settings[key]));
        save();
      });
    });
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
