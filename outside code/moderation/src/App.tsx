export default function App() {
  const features = [
    { emoji: '🔨', name: 'Ban / Kick', desc: 'Banowanie i wyrzucanie użytkowników' },
    { emoji: '🔇', name: 'Mute (Timeout)', desc: 'Wyciszanie na określony czas' },
    { emoji: '⚠️', name: 'System Warn', desc: 'Ostrzeżenia z automatyczną eskalacją kar' },
    { emoji: '🧹', name: 'Purge / Clear', desc: 'Masowe usuwanie wiadomości z filtrami' },
    { emoji: '🔒', name: 'Lock / Unlock', desc: 'Blokowanie i odblokowywanie kanałów' },
    { emoji: '📌', name: 'Sticky Message', desc: 'Przyklejona wiadomość zawsze na dole kanału' },
  ];

  const commands = [
    { name: '/ban', desc: 'Banuje użytkownika' },
    { name: '/kick', desc: 'Wyrzuca użytkownika' },
    { name: '/mute', desc: 'Wycisza użytkownika' },
    { name: '/warn add', desc: 'Dodaje ostrzeżenie' },
    { name: '/warn list', desc: 'Lista ostrzeżeń' },
    { name: '/warn remove', desc: 'Usuwa ostrzeżenie' },
    { name: '/warn clear', desc: 'Czyści ostrzeżenia' },
    { name: '/warn config', desc: 'Konfiguracja progów kar' },
    { name: '/purge', desc: 'Masowe usuwanie wiadomości' },
    { name: '/lock', desc: 'Blokuje kanał' },
    { name: '/unlock', desc: 'Odblokowuje kanał' },
    { name: '/sticky set', desc: 'Ustawia sticky message' },
    { name: '/sticky remove', desc: 'Usuwa sticky message' },
    { name: '/sticky list', desc: 'Lista sticky messages' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center">
          <div className="inline-flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/30 mb-8">
            <svg className="h-10 w-10 text-white" viewBox="0 0 24 24" fill="currentColor">
              <path d="M19.27 5.33C17.94 4.71 16.5 4.26 15 4a.09.09 0 0 0-.07.03c-.18.33-.39.76-.53 1.09a16.09 16.09 0 0 0-4.8 0c-.14-.33-.35-.76-.54-1.09-.01-.02-.04-.03-.07-.03-1.5.26-2.93.71-4.27 1.33-.01 0-.02.01-.03.02-2.72 4.07-3.47 8.03-3.1 11.95 0 .02.01.04.03.05 1.8 1.32 3.53 2.12 5.24 2.65.03.01.06 0 .07-.02.4-.55.76-1.13 1.07-1.74.02-.04 0-.08-.04-.09-.57-.22-1.11-.48-1.64-.78-.04-.02-.04-.08-.01-.11.11-.08.22-.17.33-.25.02-.02.05-.02.07-.01 3.44 1.57 7.15 1.57 10.55 0 .02-.01.05-.01.07.01.11.09.22.17.33.26.04.03.04.09-.01.11-.52.31-1.07.56-1.64.78-.04.01-.05.06-.04.09.32.61.68 1.19 1.07 1.74.03.01.06.02.09.01 1.72-.53 3.45-1.33 5.25-2.65.02-.01.03-.03.03-.05.44-4.53-.73-8.46-3.1-11.95-.01-.01-.02-.02-.04-.02zM8.52 14.91c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12 0 1.17-.84 2.12-1.89 2.12zm6.97 0c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12 0 1.17-.83 2.12-1.89 2.12z"/>
            </svg>
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Discord Moderation Bot
          </h1>
          <p className="mt-4 text-lg text-slate-400 max-w-2xl mx-auto">
            Uniwersalny moduł moderacji Discord bota. Komendy slash i prefixowe, system kar (warn escalation), sticky messages, lock/unlock i wiele więcej.
          </p>
          <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-indigo-500/10 px-4 py-1.5 text-sm text-indigo-300 ring-1 ring-inset ring-indigo-500/20">
            <span className="h-2 w-2 rounded-full bg-green-400 animate-pulse" />
            discord.js v14+
          </div>
        </div>

        {/* Features Grid */}
        <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div
              key={f.name}
              className="rounded-2xl border border-slate-700/50 bg-slate-800/50 p-6 backdrop-blur-sm transition hover:border-slate-600 hover:bg-slate-800/80"
            >
              <div className="text-3xl mb-3">{f.emoji}</div>
              <h3 className="font-semibold text-white">{f.name}</h3>
              <p className="mt-1 text-sm text-slate-400">{f.desc}</p>
            </div>
          ))}
        </div>

        {/* Commands Table */}
        <div className="mt-16">
          <h2 className="text-2xl font-bold text-white text-center">Dostępne komendy</h2>
          <p className="text-slate-400 text-center mt-2 mb-8">
            Wszystkie komendy dostępne jako <code className="bg-slate-700 px-1.5 py-0.5 rounded text-indigo-300 text-sm">/slash</code> oraz <code className="bg-slate-700 px-1.5 py-0.5 rounded text-indigo-300 text-sm">!prefix</code>
          </p>

          <div className="overflow-hidden rounded-2xl border border-slate-700/50">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-800/80">
                  <th className="px-6 py-3 text-sm font-semibold text-slate-300">Komenda</th>
                  <th className="px-6 py-3 text-sm font-semibold text-slate-300">Opis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/50">
                {commands.map((cmd, i) => (
                  <tr key={i} className="bg-slate-800/30 hover:bg-slate-800/50 transition">
                    <td className="px-6 py-3 font-mono text-sm text-indigo-400">
                      {cmd.name}
                    </td>
                    <td className="px-6 py-3 text-sm text-slate-400">{cmd.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Integration Info */}
        <div className="mt-16 rounded-2xl border border-slate-700/50 bg-slate-800/50 p-8">
          <h2 className="text-2xl font-bold text-white">Integracja z istniejącym botem</h2>
          <pre className="mt-4 overflow-x-auto rounded-lg bg-slate-900 p-4 text-sm text-slate-300">
{`const moderation = require('./discord-moderation');

// Rejestracja eventów
moderation.registerEvents(client);

client.once('ready', async () => {
  await moderation.registerSlashCommands(client);
});

client.on('interactionCreate', async (interaction) => {
  if (interaction.isChatInputCommand()) {
    await moderation.handleSlashCommand(interaction);
  }
});`}
          </pre>
        </div>

        {/* Footer */}
        <p className="mt-16 text-center text-sm text-slate-500">
          Moduł moderacji Discord • Kod podzielony na oddzielne pliki • Gotowy do przekształcenia przez AI
        </p>
      </div>
    </div>
  );
}
