/**
 * ============================================================
 * MODUŁ MODERACJI DISCORD BOTA
 * ============================================================
 * 
 * Uniwersalny kod moderacyjny do integracji z istniejącym botem Discord.
 * 
 * Zawiera:
 *   ✅ Komendy slash (/)   – rejestrowane przez Discord API
 *   ✅ Komendy prefix (!)  – obsługiwane przez event messageCreate
 *   ✅ System kar           – eskalacja na podstawie liczby warnów
 *   ✅ Sticky message       – automatycznie przyklejona wiadomość
 * 
 * JAK ZAINTERGOWAĆ Z ISTNIEJĄCYM BOTEM:
 * 
 * 1. Skopiuj folder `discord-moderation/` do swojego projektu.
 * 2. W głównym pliku bota (np. `bot.js` lub `main.js`):
 * 
 *    const moderationModule = require('./discord-moderation');
 *    
 *    // Rejestracja eventów
 *    moderationModule.registerEvents(client);
 *    
 *    // Rejestracja komend slash (po zalogowaniu bota)
 *    client.once('ready', async () => {
 *        await moderationModule.registerSlashCommands(client);
 *        console.log('Moduł moderacji załadowany!');
 *    });
 *    
 *    // Obsługa interakcji slash
 *    client.on('interactionCreate', async (interaction) => {
 *        if (interaction.isChatInputCommand()) {
 *            await moderationModule.handleSlashCommand(interaction);
 *        }
 *    });
 * 
 * ============================================================
 */

const { Events, REST, Routes } = require('discord.js');
const { handleMessageCreate } = require('./events/messageCreate');
const { SLASH_COMMANDS } = require('./commands/slash/_registry');

/**
 * Rejestruje eventy związane z moderacją.
 * @param {import('discord.js').Client} client
 */
function registerEvents(client) {
    // Prefix commands + sticky message
    client.on(Events.MessageCreate, (message) => handleMessageCreate(message, client));

    console.log('[Moderation] Zarejestrowano event: messageCreate');
}

/**
 * Obsługuje komendy slash.
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 */
async function handleSlashCommand(interaction) {
    const command = SLASH_COMMANDS.find(cmd => cmd.data.name === interaction.commandName);

    if (!command) return;

    try {
        await command.execute(interaction);
    } catch (err) {
        console.error(`[SlashCommand:${interaction.commandName}] Błąd:`, err);

        const errorReply = {
            content: '❌ Wystąpił błąd podczas wykonywania komendy.',
            ephemeral: true,
        };

        try {
            if (interaction.replied || interaction.deferred) {
                await interaction.followUp(errorReply);
            } else {
                await interaction.reply(errorReply);
            }
        } catch {}
    }
}

/**
 * Rejestruje komendy slash w Discord API.
 * @param {import('discord.js').Client} client
 * @param {string} [guildId] - ID serwera (jeśli puste, rejestruje globalnie)
 */
async function registerSlashCommands(client, guildId) {
    const commandsData = SLASH_COMMANDS.map(cmd => cmd.data);

    const rest = new REST({ version: '10' }).setToken(client.token);

    try {
        if (guildId) {
            // Rejestracja na konkretnym serwerze (natychmiastowa)
            await rest.put(
                Routes.applicationGuildCommands(client.user.id, guildId),
                { body: commandsData }
            );
            console.log(`[Moderation] Zarejestrowano ${commandsData.length} komend slash na serwerze ${guildId}`);
        } else {
            // Rejestracja globalna (może zająć do 1h)
            await rest.put(
                Routes.applicationCommands(client.user.id),
                { body: commandsData }
            );
            console.log(`[Moderation] Zarejestrowano ${commandsData.length} komend slash globalnie`);
        }
    } catch (err) {
        console.error('[Moderation] Błąd rejestracji komend slash:', err);
    }
}

/**
 * Zwraca listę wszystkich dostępnych komend (przydatne do pomocy/help).
 */
function getAllCommands() {
    return SLASH_COMMANDS.map(cmd => ({
        name: cmd.data.name,
        description: cmd.data.description,
        type: 'slash',
    }));
}

module.exports = {
    registerEvents,
    handleSlashCommand,
    registerSlashCommands,
    getAllCommands,

    // Eksportuj systemy, aby można je było użyć w innych częściach bota
    PunishmentSystem: require('./systems/punishmentSystem'),
    StickyMessageSystem: require('./systems/stickyMessageSystem'),

    // Eksportuj narzędzia
    Database: require('./utils/database'),
    permissions: require('./utils/permissions'),
};
