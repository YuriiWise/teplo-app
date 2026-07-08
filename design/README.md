# Тепло — well-being app

A calm daily self-care app, implemented from the Claude Design concept
**“Well-being App.dc.html”**. Ukrainian-language, mobile-first, zero build step —
just open it in a browser.

> Щоденний ритуал турботи про себе: свіжа афірмація щоранку, мʼякі нагадування про
> воду, рух і прогулянку, тепле завдання дня та щоденник вдячності.

## Run

Open `index.html` directly, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

On a desktop the app renders inside an iPhone frame; on a phone-width screen it
goes full-bleed.

## Screens (tab bar)

| Tab | Screen | What it does |
|-----|--------|--------------|
| **Сьогодні** | Today | Greeting, affirmation of the day, daily rituals (water counter, stretch, walk), task of the day |
| **Афірмації** | Affirmation | Full affirmation, save to collection, share |
| **Щоденник** | Gratitude journal | Streak, daily prompt, write an entry, past entries |
| **Ти** | Profile | Editable name, stats, reminder toggles, **custom reminders**, a closing note |

## Interactivity

- **Water** — tap `+` to add a glass; the progress bar and “N з 3” ritual counter update live.
- **Rituals** — mark *stretch* / *walk* done (records the time).
- **Affirmation** — Save adds it to your collection; Share uses the Web Share API (falls back to clipboard).
- **Journal** — write and save an entry; it prepends to *Раніше* and bumps the day-streak.
- **Name** — tap the pencil on **Ти** to rename (default **Каріна**); updates the greeting + avatar.
- **Custom reminders** — add your own (title + time), toggle or delete them, on **Ти**.
  When a Cloudflare Worker is connected (**Сповіщення в Telegram** section), they sync
  to the cloud and actually fire via Telegram (see `../worker/README.md`).
- **Reminders** — the four fixed toggles are cosmetic; real pushes come from the Worker (or the GitHub Actions bot).

Everything starts from zero for a new user. State persists in `localStorage` under
`teplo.state.v2`. The affirmation, daily task and journal prompt rotate
deterministically per calendar day. The iPhone shows its own status bar — the app
draws none.

## Files

- `index.html` — markup: device frame, screen container, tab bar, PWA/iOS meta
- `styles.css` — design tokens + all screen styles (Newsreader + Onest, purple palette)
- `app.js` — state, persistence, screen rendering, interactions, tab navigation, SW registration
- `manifest.json`, `sw.js`, `icons/` — PWA (installable + offline)

No dependencies, no framework. Fonts load from Google Fonts.

## Source

Imported from the Claude Design project *“Well being додаток”* via the
`claude_design` MCP. The original `.dc.html` was a static design canvas of four
mockup screens; this is the working implementation.
