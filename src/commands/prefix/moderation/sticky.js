/**
 * Komenda: sticky
 * Zarządza sticky message (przyklejoną wiadomością) w kanale.
 * 
 * Podkomendy:
 *   !sticky set <treść>          - ustawia sticky message
 *   !sticky remove               - usuwa sticky message
 *   !sticky list                 - lista sticky messages na serwerze
 */

const { EmbedBuilder } = require('discord.js');
const { checkPermissions, checkBotPermissions } = require('../../../features/moderation/utils/permissions');
const StickyMessageSystem = require('../../../features/moderation/systems/stickyMessageSystem');
const { logError } = require('../../../utils/logger');

module.exports = {
    name: 'sticky',
    aliases: ['przyklej', 'stickymsg'],
    description: 'Zarządza przyklejoną wiadomością w kanale.',
    usage: '<set|remove|list> [treść]',
    permissions: ['ManageMessages'],

    async execute(message, args) {
        const subcommand = args[0]?.toLowerCase();

        switch (subcommand) {
            case 'set':
            case 'ustaw':
                return this._setSticky(message, args.slice(1));
            case 'remove':
            case 'usun':
                return this._removeSticky(message);
            case 'list':
            case 'lista':
                return this._listSticky(message);
            default:
                return message.reply(
                    '❌ Nieznana podkomenda. Dostępne:\n' +
                    '`!sticky set <treść>` - ustawia sticky message\n' +
                    '`!sticky remove` - usuwa sticky message\n' +
                    '`!sticky list` - lista sticky messages'
                );
        }
    },

    async _setSticky(message, args) {
        const content = args.join(' ');
        if (!content) {
            return message.reply('❌ Podaj treść sticky message.\n`!sticky set <treść>`');
        }

        const permCheck = checkPermissions(message.member, null, 'sticky', ['ManageMessages']);
        if (!permCheck.allowed) return message.reply(permCheck.reason);

        const botCheck = checkBotPermissions(message.guild, ['ManageMessages', 'SendMessages']);
        if (!botCheck.allowed) return message.reply(botCheck.reason);

        try {
            const stickyEmbed = new EmbedBuilder()
                .setColor(0x3498DB)
                .setDescription(content)
                .setFooter({ text: `Sticky message • Ustawione przez ${message.author.tag}` })
                .setTimestamp();

            await StickyMessageSystem.set(message.channel, '', stickyEmbed, message.author.tag);

            await message.reply('✅ Sticky message zostało ustawione.');
        } catch (err) {
            console.error('[sticky set] Błąd:', err);
            logError(err, { type: 'prefix', command: 'sticky set', userId: message.author?.id, guildId: message.guild?.id });
            return message.reply(`❌ Nie udało się ustawić sticky message: ${err.message}`);
        }
    },

    async _removeSticky(message) {
        const permCheck = checkPermissions(message.member, null, 'sticky', ['ManageMessages']);
        if (!permCheck.allowed) return message.reply(permCheck.reason);

        if (!StickyMessageSystem.has(message.channel.id)) {
            return message.reply('❌ Ten kanał nie ma ustawionego sticky message.');
        }

        try {
            await StickyMessageSystem.remove(message.channel);
            await message.reply('✅ Sticky message zostało usunięte.');
        } catch (err) {
            console.error('[sticky remove] Błąd:', err);
            logError(err, { type: 'prefix', command: 'sticky remove', userId: message.author?.id, guildId: message.guild?.id });
            return message.reply(`❌ Nie udało się usunąć sticky message: ${err.message}`);
        }
    },

    async _listSticky(message) {
        const permCheck = checkPermissions(message.member, null, 'sticky', ['ManageMessages']);
        if (!permCheck.allowed) return message.reply(permCheck.reason);

        const allEntries = StickyMessageSystem.listAll();
        const guildEntries = allEntries.filter(([channelId]) => {
            const data = StickyMessageSystem.get(channelId);
            return data && data.guildId === message.guild.id;
        });

        if (guildEntries.length === 0) {
            return message.reply('❌ Brak sticky messages na tym serwerze.');
        }

        const embed = new EmbedBuilder()
            .setColor(0x3498DB)
            .setTitle('📌 Sticky Messages')
            .setDescription(
                guildEntries.map(([channelId]) => {
                    const data = StickyMessageSystem.get(channelId);
                    const channelMention = `<#${channelId}>`;
                    const preview = (data.content || '(embed)').slice(0, 50);
                    return `• ${channelMention} – ${preview}... (ustawione przez ${data.setBy})`;
                }).join('\n')
            )
            .setTimestamp();

        await message.reply({ embeds: [embed] });
    },
};
