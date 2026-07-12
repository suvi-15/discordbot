/**
 * Slash komenda: /ban
 * Banuje użytkownika z serwera.
 */

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { checkPermissions, checkBotPermissions, checkBotHierarchy } = require('../../../features/moderation/utils/permissions');
const { logError } = require('../../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Banuje użytkownika z serwera.')
        .addUserOption(option =>
            option.setName('użytkownik')
                .setDescription('Użytkownik do zbanowania')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('powód')
                .setDescription('Powód bana')
                .setRequired(false))
        .addIntegerOption(option =>
            option.setName('usun_wiadomosci')
                .setDescription('Usuń wiadomości z ostatnich X dni (0-7)')
                .setRequired(false)
                .setMinValue(0)
                .setMaxValue(7)),

    async execute(interaction) {
        const target = interaction.options.getUser('użytkownik');
        const reason = interaction.options.getString('powód') || 'Nie podano powodu';
        const deleteDays = interaction.options.getInteger('usun_wiadomosci') || 0;

        // Pobierz członka jeśli jest na serwerze
        const member = await interaction.guild.members.fetch(target.id).catch(() => null);

        // Walidacja uprawnień
        if (member) {
            const permCheck = checkPermissions(interaction.member, member, ['BanMembers']);
            if (!permCheck.allowed) return interaction.reply({ content: permCheck.reason, ephemeral: true });

            const hierarchyCheck = checkBotHierarchy(interaction.guild, member);
            if (!hierarchyCheck.allowed) return interaction.reply({ content: hierarchyCheck.reason, ephemeral: true });
        }

        const botCheck = checkBotPermissions(interaction.guild, ['BanMembers']);
        if (!botCheck.allowed) return interaction.reply({ content: botCheck.reason, ephemeral: true });

        try {
            await interaction.guild.bans.create(target.id, {
                reason: `${reason} | Moderator: ${interaction.user.tag}`,
                deleteMessageSeconds: deleteDays > 0 ? deleteDays * 86400 : undefined,
            });

            const embed = new EmbedBuilder()
                .setColor(0xFF0000)
                .setTitle('🔨 Ban')
                .setDescription(`**${target.tag}** został zbanowany.`)
                .addFields(
                    { name: 'Moderator', value: interaction.user.tag, inline: true },
                    { name: 'Powód', value: reason, inline: true }
                )
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });

            // DM do ukaranego
            try {
                const dmEmbed = new EmbedBuilder()
                    .setColor(0xFF0000)
                    .setTitle('🔨 Zostałeś zbanowany')
                    .setDescription(`Zostałeś zbanowany na serwerze **${interaction.guild.name}**`)
                    .addFields(
                        { name: 'Moderator', value: interaction.user.tag, inline: true },
                        { name: 'Powód', value: reason, inline: true }
                    )
                    .setTimestamp();
                await target.send({ embeds: [dmEmbed] });
            } catch {}
        } catch (err) {
            console.error('[/ban] Błąd:', err);
            logError(err, { type: 'slash', command: 'ban', userId: interaction.user?.id, guildId: interaction.guildId });
            return interaction.reply({ content: `❌ Nie udało się zbanować: ${err.message}`, ephemeral: true });
        }
    },
};
