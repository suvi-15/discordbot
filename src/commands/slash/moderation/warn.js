/**
 * Slash komenda: /warn
 * Zarządza ostrzeżeniami użytkowników.
 * 
 * Podkomendy:
 *   /warn add <użytkownik> [powód]
 *   /warn list [użytkownik]
 *   /warn remove <użytkownik> <id>
 *   /warn clear <użytkownik>
 *   /warn config
 */

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { checkPermissions, formatDuration } = require('../../../features/moderation/utils/permissions');
const PunishmentSystem = require('../../../features/moderation/systems/punishmentSystem');
const { logError } = require('../../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('warn')
        .setDescription('Zarządza ostrzeżeniami użytkowników.')
        .addSubcommand(sub =>
            sub.setName('add')
                .setDescription('Dodaje ostrzeżenie')
                .addUserOption(o => o.setName('użytkownik').setDescription('Użytkownik').setRequired(true))
                .addStringOption(o => o.setName('powód').setDescription('Powód ostrzeżenia').setRequired(false)))
        .addSubcommand(sub =>
            sub.setName('list')
                .setDescription('Wyświetla listę ostrzeżeń')
                .addUserOption(o => o.setName('użytkownik').setDescription('Użytkownik (domyślnie Ty)').setRequired(false)))
        .addSubcommand(sub =>
            sub.setName('remove')
                .setDescription('Usuwa konkretne ostrzeżenie')
                .addUserOption(o => o.setName('użytkownik').setDescription('Użytkownik').setRequired(true))
                .addStringOption(o => o.setName('id').setDescription('ID ostrzeżenia').setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('clear')
                .setDescription('Czyści wszystkie ostrzeżenia użytkownika')
                .addUserOption(o => o.setName('użytkownik').setDescription('Użytkownik').setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('config')
                .setDescription('Wyświetla konfigurację progów systemu kar')),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        switch (subcommand) {
            case 'add':
                return this._addWarn(interaction);
            case 'list':
                return this._listWarns(interaction);
            case 'remove':
                return this._removeWarn(interaction);
            case 'clear':
                return this._clearWarns(interaction);
            case 'config':
                return this._showConfig(interaction);
        }
    },

    async _addWarn(interaction) {
        const target = interaction.options.getMember('użytkownik');
        if (!target) {
            return interaction.reply({ content: '❌ Użytkownik nie znajduje się na serwerze.', ephemeral: true });
        }

        const reason = interaction.options.getString('powód') || 'Nie podano powodu';

        const permCheck = checkPermissions(interaction.member, target, ['ModerateMembers'], true);
        if (!permCheck.allowed) return interaction.reply({ content: permCheck.reason, ephemeral: true });

        const result = await PunishmentSystem.addWarn(interaction.guild, target, interaction.member, reason);

        const embed = new EmbedBuilder()
            .setColor(0xFFFF00)
            .setTitle('⚠️ Ostrzeżenie (Warn)')
            .setDescription(`**${target.user.tag}** otrzymał ostrzeżenie.`)
            .addFields(
                { name: 'Liczba ostrzeżeń', value: `${result.warnCount}`, inline: true },
                { name: 'Moderator', value: interaction.user.tag, inline: true },
                { name: 'Powód', value: reason, inline: true },
                { name: 'ID', value: `\`${result.warnEntry.id}\``, inline: false }
            );

        if (result.escalatedAction) {
            let escalateText = `🚨 **Eskalacja:** \`${result.escalatedAction}\``;
            if (result.escalatedDuration) {
                escalateText += ` na ${formatDuration(result.escalatedDuration)}`;
            }
            embed.addFields({ name: '⚠️ Eskalacja', value: escalateText, inline: false });
            await this._executeEscalation(interaction, target, result);
        }

        const nextPunish = PunishmentSystem.getNextPunishment(interaction.guild.id, target.id);
        if (nextPunish) {
            embed.setFooter({ text: `Następna kara: ${nextPunish}` });
        }

        await interaction.reply({ embeds: [embed] });

        // DM
        try {
            const dmEmbed = new EmbedBuilder()
                .setColor(0xFFFF00)
                .setTitle('⚠️ Ostrzeżenie')
                .setDescription(`Otrzymałeś/aś ostrzeżenie na serwerze **${interaction.guild.name}**`)
                .addFields(
                    { name: 'Liczba ostrzeżeń', value: `${result.warnCount}`, inline: true },
                    { name: 'Powód', value: reason, inline: true }
                )
                .setTimestamp();
            if (result.escalatedAction) {
                dmEmbed.addFields({ name: '⚠️ Eskalacja', value: `Nałożono dodatkową karę: **${result.escalatedAction}**`, inline: false });
            }
            await target.send({ embeds: [dmEmbed] });
        } catch {}
    },

    async _listWarns(interaction) {
        const target = interaction.options.getMember('użytkownik');
        const userId = target ? target.id : interaction.user.id;
        const userTag = target ? target.user.tag : interaction.user.tag;

        const warns = PunishmentSystem.getWarns(interaction.guild.id, userId);
        const formatted = PunishmentSystem.formatWarns(warns);

        const embed = new EmbedBuilder()
            .setColor(0xFFFF00)
            .setTitle(`📋 Ostrzeżenia: ${userTag}`)
            .setDescription(formatted)
            .addFields({ name: 'Łącznie', value: `${warns.length}`, inline: true });

        const nextPunish = PunishmentSystem.getNextPunishment(interaction.guild.id, userId);
        if (nextPunish) {
            embed.addFields({ name: 'Następna kara', value: nextPunish, inline: true });
        }

        embed.setTimestamp();
        await interaction.reply({ embeds: [embed] });
    },

    async _removeWarn(interaction) {
        const target = interaction.options.getMember('użytkownik');
        if (!target) return interaction.reply({ content: '❌ Użytkownik nie znajduje się na serwerze.', ephemeral: true });

        const permCheck = checkPermissions(interaction.member, target, ['ModerateMembers'], true);
        if (!permCheck.allowed) return interaction.reply({ content: permCheck.reason, ephemeral: true });

        const warnId = interaction.options.getString('id');
        const removed = PunishmentSystem.removeWarn(interaction.guild.id, target.id, warnId);

        if (removed) {
            const newCount = PunishmentSystem.getWarnCount(interaction.guild.id, target.id);
            await interaction.reply(`✅ Usunięto ostrzeżenie \`${warnId}\` dla **${target.user.tag}**. Aktualna liczba: **${newCount}**`);
        } else {
            await interaction.reply({ content: `❌ Nie znaleziono ostrzeżenia o ID \`${warnId}\`.`, ephemeral: true });
        }
    },

    async _clearWarns(interaction) {
        const target = interaction.options.getMember('użytkownik');
        if (!target) return interaction.reply({ content: '❌ Użytkownik nie znajduje się na serwerze.', ephemeral: true });

        const permCheck = checkPermissions(interaction.member, target, ['ModerateMembers'], true);
        if (!permCheck.allowed) return interaction.reply({ content: permCheck.reason, ephemeral: true });

        PunishmentSystem.clearWarns(interaction.guild.id, target.id);
        await interaction.reply(`✅ Wyczyszczono wszystkie ostrzeżenia dla **${target.user.tag}**.`);
    },

    async _showConfig(interaction) {
        const thresholds = PunishmentSystem.getThresholds(interaction.guild.id);

        const lines = thresholds.map((t, i) => {
            let line = `**${t.warns}** warns → **${t.action}**`;
            if (t.duration) line += ` (${formatDuration(t.duration)})`;
            return `${i + 1}. ${line}`;
        });

        const embed = new EmbedBuilder()
            .setColor(0x0099FF)
            .setTitle('⚙️ Konfiguracja systemu kar')
            .setDescription(lines.join('\n') || 'Brak skonfigurowanych progów.')
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });
    },

    async _executeEscalation(interaction, target, result) {
        try {
            switch (result.escalatedAction) {
                case 'mute':
                    await target.timeout(result.escalatedDuration || 3600000,
                        `Automatyczna eskalacja: ${result.warnCount} warns`);
                    break;
                case 'kick':
                    await target.kick(`Automatyczna eskalacja: ${result.warnCount} warns`);
                    break;
                case 'ban':
                    await target.ban({
                        reason: `Automatyczna eskalacja: ${result.warnCount} warns`,
                        deleteMessageSeconds: 604800,
                    });
                    break;
            }
        } catch (err) {
            console.error(`[/warn/escalate] Błąd eskalacji (${result.escalatedAction}):`, err.message);
            logError(err, { type: 'slash', command: 'warn-escalation', action: result.escalatedAction, guildId: interaction.guildId });
        }
    },
};
