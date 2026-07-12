/**
 * Event: messageCreate
 * 
 * Obsługuje:
 * - System sticky message (automatyczne ponowne wysyłanie)
 * - Prefixowe komendy moderacyjne (jeśli system prefixów jest włączony)
 */

const StickyMessageSystem = require('../systems/stickyMessageSystem');
const { PREFIX_COMMANDS, DEFAULT_PREFIX } = require('../commands/prefix/_registry');

/**
 * Główna funkcja obsługi eventu messageCreate.
 * Wywoływana w index.js jako: client.on('messageCreate', msg => handleMessageCreate(msg, client));
 * 
 * @param {import('discord.js').Message} message
 * @param {import('discord.js').Client} client
 */
async function handleMessageCreate(message, client) {
    // Ignoruj wiadomości od botów (w tym własne)
    if (message.author.bot) return;

    // === STICKY MESSAGE SYSTEM ===
    try {
        await StickyMessageSystem.handleMessage(message);
    } catch (err) {
        console.error('[messageCreate] Błąd obsługi sticky message:', err.message);
    }

    // === PREFIX COMMANDS ===
    // Ignoruj DM
    if (!message.guild) return;

    // Pobierz prefix (domyślnie !, ale można zmienić per serwer)
    const prefix = DEFAULT_PREFIX; // TODO: można dodać custom prefix per guild

    if (!message.content.startsWith(prefix)) return;

    const args = message.content.slice(prefix.length).trim().split(/ +/);
    const commandName = args.shift()?.toLowerCase();

    if (!commandName) return;

    const command = PREFIX_COMMANDS.get(commandName);
    if (!command) return;

    // Sprawdź, czy komenda może być użyta w DM (domyślnie nie)
    if (command.guildOnly === false && !message.guild) {
        // allowed
    }

    try {
        await command.execute(message, args, client);
    } catch (err) {
        console.error(`[PrefixCommand:${commandName}] Błąd:`, err);
        try {
            await message.reply('❌ Wystąpił błąd podczas wykonywania komendy.');
        } catch {}
    }
}

module.exports = { handleMessageCreate };
