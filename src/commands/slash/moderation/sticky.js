/**
 * Slash komenda: /sticky
 * Zarządza sticky message (przyklejoną wiadomością).
 */

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { checkPermissions, checkBotPermissions } = require('../../../features/moderation/utils/permissions');
const StickyMessageSystem = require('../../../features/moderation/systems/stickyMessageSystem');
const { logError } = require('../../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sticky')
        .setDescription('Zarządza przyklejoną wiadomością w kanale.')
        .addSubcommand(sub =>
            sub.setName('set')
                .setDescription('Ustawia sticky message')
                .addStringOption(o =>
                    o.setName('treść')
                        .setDescription('Treść sticky message')
                        .setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('remove')
                .setDescription('Usuwa sticky message'))
        .addSubcommand(sub =>
            sub.setName('list')
                .setDescription('Wyświetla listę sticky messages na serwerze')),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        switch (subcommand) {
            case 'set':
                return this._setSticky(interaction);
            case 'remove':
                return this._removeSticky(interaction);
            case 'list':
                return this._listSticky(interaction);
        }
    },

    async _setSticky(interaction) {
        const content = interaction.options.getString('treść');

        const permCheck = checkPermissions(interaction.member, null, ['ManageMessages']);
        if (!permCheck.allowed) return interaction.reply({ content: permCheck.reason, ephemeral: true });

        const botCheck = checkBotPermissions(interaction.guild, ['ManageMessages', 'SendMessages']);
        if (!botCheck.allowed) return interaction.reply({ content: botCheck.reason, ephemeral: true });

        try {
            const stickyEmbed = new EmbedBuilder()
                .setColor(0x3498DB)
                .setDescription(content)
                .setFooter({ text: `Sticky message • Ustawione przez ${interaction.user.tag}` })
                .setTimestamp();

            await StickyMessageSystem.set(interaction.channel, '', stickyEmbed, interaction.user.tag);

            await interaction.reply({ content: '✅ Sticky message zostało ustawione.', ephemeral: true });

            // Wyślij potwierdzenie publiczne
            await interaction.followUp({ content: '📌 Sticky message zostało ustawione w tym kanale.', ephemeral: false });
        } catch (err) {
            console.error('[/sticky set] Błąd:', err);
            logError(err, { type: 'slash', command: 'sticky-set', userId: interaction.user?.id, guildId: interaction.guildId });
            return interaction.reply({ content: `❌ Nie udało się ustawić sticky message: ${err.message}`, ephemeral: true });
        }
    },

    async _removeSticky(interaction) {
        const permCheck = checkPermissions(interaction.member, null, ['ManageMessages']);
        if (!permCheck.allowed) return interaction.reply({ content: permCheck.reason, ephemeral: true });

        if (!StickyMessageSystem.has(interaction.channel.id)) {
            return interaction.reply({ content: '❌ Ten kanał nie ma ustawionego sticky message.', ephemeral: true });
        }

        try {
            await StickyMessageSystem.remove(interaction.channel);
            await interaction.reply({ content: '✅ Sticky message zostało usunięte.', ephemeral: true });
            await interaction.followUp({ content: '📌 Sticky message zostało usunięte z tego kanału.', ephemeral: false });
        } catch (err) {
            console.error('[/sticky remove] Błąd:', err);
            logError(err, { type: 'slash', command: 'sticky-remove', userId: interaction.user?.id, guildId: interaction.guildId });
            return interaction.reply({ content: `❌ Nie udało się usunąć: ${err.message}`, ephemeral: true });
        }
    },

    async _listSticky(interaction) {
        const permCheck = checkPermissions(interaction.member, null, ['ManageMessages']);
        if (!permCheck.allowed) return interaction.reply({ content: permCheck.reason, ephemeral: true });

        const allEntries = StickyMessageSystem.listAll();
        const guildEntries = allEntries.filter(([channelId]) => {
            const data = StickyMessageSystem.get(channelId);
            return data && data.guildId === interaction.guild.id;
        });

        if (guildEntries.length === 0) {
            return interaction.reply({ content: '❌ Brak sticky messages na tym serwerze.', ephemeral: true });
        }

        const embed = new EmbedBuilder()
            .setColor(0x3498DB)
            .setTitle('📌 Sticky Messages')
            .setDescription(
                guildEntries.map(([channelId]) => {
                    const data = StickyMessageSystem.get(channelId);
                    const preview = (data.content || '(embed)').slice(0, 50);
                    return `• <#${channelId}> – ${preview}... (przez ${data.setBy})`;
                }).join('\n')
            )
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });
    },
};
