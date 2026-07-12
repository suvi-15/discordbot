# Discord XP Bot

Prosty bot Discord z systemem XP, gotowy do przekopiowania funkcji do większego projektu.

## Struktura (co skąd brać)

```
discord-bot/
├── config.js              ← MNOŻNIKI XP i wzór poziomowania (edytuj tu)
├── src/
│   ├── index.js           ← punkt wejścia + listenery (wiadomości, vc, interakcje)
│   ├── db.js              ← baza SQLite (better-sqlite3) — wszystkie funkcje DB
│   ├── xp.js              ← logika dodawania XP i obliczania poziomu
│   ├── roles.js           ← nadawanie rang za poziom
│   ├── voiceTracker.js    ← liczenie czasu na vc
│   ├── deploy-commands.js ← rejestracja slash commandów
│   └── commands/
│       ├── level.js        → /level [użytkownik]
│       ├── leaderboard.js  → /scoreboard
│       ├── roles.js        → /rangi
│       └── moderation.js   → /xp add|remove|set|reset|kanal-levelup|ogloszenia
└── data/xp.sqlite          ← baza danych (tworzona automatycznie)
```

## Konfiguracja (config.js)

- `xpPerMessage` — XP za każdą wiadomość
- `xpPerVoiceMinute` — XP za każdą minutę na vc
- `globalMultiplier` — globalny mnożnik (np. event x2)
- `messageCooldownSeconds` — antyspam (domyślnie 60s)
- `baseXp`, `levelExponent`, `levelMultiplier` — wzór:
  `xpDoNastępnego(lvl) = baseXp * lvl^levelExponent * levelMultiplier`
  Zwiększ `levelMultiplier` żeby poziomy były dłuższe, zmniejsz żeby krótsze.
- `levelRoles` — mapa `poziom → ID roli` (rangi za levele)
- `stackRoles` — czy zostawiać wszystkie zdobyte rangi (`true`) czy tylko najwyższą (`false`)
- `ignoredChannels`, `ignoredRoles` — czarne listy

## Uruchomienie

```bash
cd discord-bot
cp .env.example .env       # uzupełnij DISCORD_TOKEN, CLIENT_ID, (opcjonalnie GUILD_ID)
bun install                 # lub: npm install
bun run src/deploy-commands.js   # rejestracja /komend
bun run src/index.js
```

Włącz w Discord Developer Portal **Message Content Intent**, **Server Members Intent**
i **Voice State Intent**.

## Komendy

| Komenda            | Kto                  | Opis                                                  |
| ------------------ | -------------------- | ----------------------------------------------------- |
| `/level`           | wszyscy              | Twój poziom, XP, ile do następnego, miejsce w rankingu |
| `/scoreboard`      | wszyscy              | Top 10 ranking                                        |
| `/rangi`           | wszyscy              | Lista rang za poziomy                                 |
| `/xp add`          | Manage Server        | Dodaj XP użytkownikowi                                |
| `/xp remove`       | Manage Server        | Zabierz XP                                            |
| `/xp set`          | Manage Server        | Ustaw XP                                              |
| `/xp reset`        | Manage Server        | Wyzeruj XP                                            |
| `/xp kanal-levelup`| Manage Server        | Kanał ogłoszeń o awansach                             |
| `/xp ogloszenia`   | Manage Server        | Włącz/wyłącz ogłoszenia                               |

## Co przenieść do głównego projektu

Najważniejsze (logika niezależna od reszty):
- `config.js` + `src/xp.js` — wzór poziomowania
- `src/db.js` — schema i zapytania (lub zamień na własną bazę)
- `src/roles.js`, `src/voiceTracker.js` — listenery do podłączenia
- Pojedyncze komendy z `src/commands/` — każda samodzielna
