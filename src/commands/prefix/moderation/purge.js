/**
 * Komenda: purge / clear
 * Masowo usuwa wiadomości z kanału.
 * Składnia:
 *   !purge <liczba> [@użytkownik|typ]  - usuwa określoną liczbę wiadomości
 *   !purge <liczba> bots                - usuwa tylko wiadomości botów
 *   !purge <liczba> embeds              - usuwa tylko wiadomości z embedami
 *   !purge <liczba> links               - usuwa tylko wiadomości z linkami
 *   !purge <liczba> images              - usuwa tylko wiadomości z obrazkami
 * 
 * Maksymalnie 100 wiadomości na raz (ograniczenie Discorda).
 * Wiadomości starsze niż 14 dni nie mogą być usunięte zbiorczo.
 */

const { EmbedBuilder } = require('discord.js');
const { checkPermissions, checkBotPermissions } = require('../../../features/moderation/utils/permissions');
const { logError } = require('../../../utils/logger');

module.exports = {
    name: 'purge',
    aliases: ['clear', 'wyczyść', 'wyczysc', 'usun'],
    description: 'Masowo usuwa wiadomości z kanału.',
    usage: '<liczba> [@użytkownik|bots|embeds|links|images]',
    permissions: ['ManageMessages'],

    async execute(message, args) {
        if (!args[0] || isNaN(args[0])) {
            return message.reply('❌ Podaj liczbę wiadomości do usunięcia (1-100).\n`!purge <liczba> [filtr]`');
        }

        const amount = parseInt(args[0], 10);
        if (amount < 1 || amount > 100) {
            return message.reply('❌ Liczba musi być między 1 a 100.');
        }

        // Walidacja
        const permCheck = checkPermissions(message.member, null, 'purge', ['ManageMessages']);
        if (!permCheck.allowed) return message.reply(permCheck.reason);

        const botCheck = checkBotPermissions(message.guild, ['ManageMessages']);
        if (!botCheck.allowed) return message.reply(botCheck.reason);

        // Pobierz wiadomości
        const messages = await message.channel.messages.fetch({ limit: amount });

        // Zastosuj filtr
        let filtered = messages;
        const filterArg = args[1]?.toLowerCase();
        const targetUser = message.mentions.users.first();

        if (targetUser) {
            filtered = messages.filter(msg => msg.author.id === targetUser.id);
        } else if (filterArg === 'bots' || filterArg === 'boty') {
            filtered = messages.filter(msg => msg.author.bot);
        } else if (filterArg === 'embeds' || filterArg === 'embed') {
            filtered = messages.filter(msg => msg.embeds.length > 0);
        } else if (filterArg === 'links' || filterArg === 'linki') {
            filtered = messages.filter(msg => /https?:\/\/\S+/i.test(msg.content));
        } else if (filterArg === 'images' || filterArg === 'obrazki' || filterArg === 'zdjęcia') {
            filtered = messages.filter(msg =>
                msg.attachments.some(a => a.contentType?.startsWith('image/')) ||
                /\.(png|jpg|jpeg|gif|webp)(\?|$)/i.test(msg.content)
            );
        }

        if (filtered.size === 0) {
            return message.reply('❌ Nie znaleziono pasujących wiadomości do usunięcia.');
        }

        try {
            const deleted = await message.channel.bulkDelete(filtered, true);

            const embed = new EmbedBuilder()
                .setColor(0x00FF00)
                .setDescription(`✅ Usunięto **${deleted.size}** wiadomości.`)
                .setFooter({ text: `Moderator: ${message.author.tag}` })
                .setTimestamp();

            const reply = await message.channel.send({ embeds: [embed] });

            // Automatycznie usuń potwierdzenie po 3 sekundach
            setTimeout(() => reply.delete().catch(() => {}), 3000);
        } catch (err) {
            console.error('[purge] Błąd:', err);
            logError(err, { type: 'prefix', command: 'purge', userId: message.author?.id, guildId: message.guild?.id });
            return message.reply('❌ Nie udało się usunąć wiadomości. Upewnij się, że nie są starsze niż 14 dni.');
        }
    },
};
