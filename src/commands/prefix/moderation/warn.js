/**
 * Komenda: warn
 * Zarządza ostrzeżeniami użytkowników.
 * 
 * Podkomendy:
 *   !warn add <@użytkownik> [powód]       - dodaje ostrzeżenie
 *   !warn list <@użytkownik>               - wyświetla listę ostrzeżeń
 *   !warn remove <@użytkownik> <id>        - usuwa konkretne ostrzeżenie
 *   !warn clear <@użytkownik>              - czyści wszystkie ostrzeżenia
 *   !warn config                            - wyświetla konfigurację progów
 */

const { EmbedBuilder } = require('discord.js');
const { checkPermissions, formatDuration } = require('../../../features/moderation/utils/permissions');
const PunishmentSystem = require('../../../features/moderation/systems/punishmentSystem');
const { logError } = require('../../../utils/logger');

module.exports = {
    name: 'warn',
    aliases: ['ostrzeż', 'ostrzezenie', 'ostrzeżenia'],
    description: 'Zarządza ostrzeżeniami użytkowników.',
    usage: '<@użytkownik> [powód] lub <list|remove|clear|config> [argumenty]',
    permissions: ['ModerateMembers'],

    async execute(message, args) {
        if (!args[0]) {
            return message.reply(
                '❌ Sposób użycia:\n' +
                '`!warn <@użytkownik> [powód]` - dodaje ostrzeżenie\n' +
                '`!warn list [użytkownik]` - lista ostrzeżeń\n' +
                '`!warn remove <@użytkownik> <id>` - usuwa ostrzeżenie\n' +
                '`!warn clear <@użytkownik>` - czyści ostrzeżenia\n' +
                '`!warn config` - konfiguracja progów'
            );
        }

        const subcommand = args[0].toLowerCase();

        switch (subcommand) {
            case 'add':
            case 'dodaj':
                return this._addWarn(message, args.slice(1));
            case 'list':
            case 'lista':
                return this._listWarns(message, args.slice(1));
            case 'remove':
            case 'usun':
                return this._removeWarn(message, args.slice(1));
            case 'clear':
            case 'wyczyść':
            case 'wyczysc':
                return this._clearWarns(message, args.slice(1));
            case 'config':
            case 'konfiguracja':
                return this._showConfig(message);
            default:
                // Jeśli to nie jest znana podkomenda, uznajemy to za bezpośrednie dodanie warna (args to użytkownik + powód)
                return this._addWarn(message, args);
        }
    },

    // === ADD WARN ===
    async _addWarn(message, args) {
        if (!args[0]) {
            return message.reply('❌ Podaj użytkownika.\n`!warn <@użytkownik> [powód]`');
        }

        const target = message.mentions.members.first() ||
                       await message.guild.members.fetch(args[0]).catch(() => null);

        if (!target) {
            return message.reply('❌ Nie znaleziono użytkownika.');
        }

        const permCheck = checkPermissions(message.member, target, 'warn', ['ModerateMembers'], true);
        if (!permCheck.allowed) return message.reply(permCheck.reason);

        const reason = args.slice(1).join(' ') || 'Nie podano powodu';

        try {
            // Dodaj warn i sprawdź eskalację
            const result = await PunishmentSystem.addWarn(message.guild, target, message.member, reason);

            const embed = new EmbedBuilder()
                .setColor(0xFFFF00)
                .setTitle('⚠️ Ostrzeżenie (Warn)')
                .setDescription(`**${target.user.tag}** otrzymał ostrzeżenie.`)
                .addFields(
                    { name: 'Liczba ostrzeżeń', value: `${result.warnCount}`, inline: true },
                    { name: 'Moderator', value: message.author.tag, inline: true },
                    { name: 'Powód', value: reason, inline: true },
                    { name: 'ID', value: `\`${result.warnEntry.id}\``, inline: false }
                );

            // Informacja o eskalacji
            if (result.escalatedAction) {
                let escalateText = `🚨 **Eskalacja kary:** \`${result.escalatedAction}\``;
                if (result.escalatedDuration) {
                    escalateText += ` na ${formatDuration(result.escalatedDuration)}`;
                }
                embed.addFields({ name: '⚠️ Eskalacja', value: escalateText, inline: false });

                // Wykonaj automatyczną eskalację
                await this._executeEscalation(message, target, result);
            }

            // Następna kara
            const nextPunish = PunishmentSystem.getNextPunishment(message.guild.id, target.id);
            if (nextPunish) {
                embed.setFooter({ text: `Następna kara: ${nextPunish}` });
            }

            await message.reply({ embeds: [embed] });

            // DM do użytkownika
            try {
                const dmEmbed = new EmbedBuilder()
                    .setColor(0xFFFF00)
                    .setTitle('⚠️ Ostrzeżenie')
                    .setDescription(`Otrzymałeś/aś ostrzeżenie na serwerze **${message.guild.name}**`)
                    .addFields(
                        { name: 'Liczba ostrzeżeń', value: `${result.warnCount}`, inline: true },
                        { name: 'Powód', value: reason, inline: true }
                    )
                    .setTimestamp();

                if (result.escalatedAction) {
                    dmEmbed.addFields({
                        name: '⚠️ Eskalacja',
                        value: `Nałożono dodatkową karę: **${result.escalatedAction}**`,
                        inline: false
                    });
                }

                await target.send({ embeds: [dmEmbed] });
            } catch {}
        } catch (err) {
            console.error('[warn add] Błąd:', err);
            logError(err, { type: 'prefix', command: 'warn add', userId: message.author?.id, guildId: message.guild?.id });
            return message.reply(`❌ Nie udało się dodać ostrzeżenia: ${err.message}`);
        }
    },

    // === LIST WARNS ===
    async _listWarns(message, args) {
        try {
            const target = message.mentions.members.first() ||
                           await message.guild.members.fetch(args[0] || message.author.id).catch(() => null);

            // Jeśli nie podano celu, pokaż własne warns
            const userId = target ? target.id : message.author.id;
            const userTag = target ? target.user.tag : message.author.tag;

            const warns = PunishmentSystem.getWarns(message.guild.id, userId);
            const formatted = PunishmentSystem.formatWarns(warns);

            const embed = new EmbedBuilder()
                .setColor(0xFFFF00)
                .setTitle(`📋 Ostrzeżenia: ${userTag}`)
                .setDescription(formatted)
                .addFields({ name: 'Łącznie', value: `${warns.length}`, inline: true });

            const nextPunish = PunishmentSystem.getNextPunishment(message.guild.id, userId);
            if (nextPunish) {
                embed.addFields({ name: 'Następna kara', value: nextPunish, inline: true });
            }

            embed.setTimestamp();
            await message.reply({ embeds: [embed] });
        } catch (err) {
            console.error('[warn list] Błąd:', err);
            logError(err, { type: 'prefix', command: 'warn list', userId: message.author?.id, guildId: message.guild?.id });
            return message.reply(`❌ Nie udało się wyświetlić listy ostrzeżeń: ${err.message}`);
        }
    },

    // === REMOVE WARN ===
    async _removeWarn(message, args) {
        if (!args[0] || !args[1]) {
            return message.reply('❌ Podaj użytkownika i ID ostrzeżenia.\n`!warn remove <@użytkownik> <id>`');
        }

        const target = message.mentions.members.first() ||
                       await message.guild.members.fetch(args[0]).catch(() => null);

        if (!target) return message.reply('❌ Nie znaleziono użytkownika.');

        const permCheck = checkPermissions(message.member, target, 'warn', ['ModerateMembers'], true);
        if (!permCheck.allowed) return message.reply(permCheck.reason);

        const warnId = args[1];
        try {
            const removed = PunishmentSystem.removeWarn(message.guild.id, target.id, warnId);

            if (removed) {
                const newCount = PunishmentSystem.getWarnCount(message.guild.id, target.id);
                await message.reply(`✅ Usunięto ostrzeżenie \`${warnId}\` dla **${target.user.tag}**. Aktualna liczba: **${newCount}**`);
            } else {
                await message.reply(`❌ Nie znaleziono ostrzeżenia o ID \`${warnId}\`.`);
            }
        } catch (err) {
            console.error('[warn remove] Błąd:', err);
            logError(err, { type: 'prefix', command: 'warn remove', userId: message.author?.id, guildId: message.guild?.id });
            return message.reply(`❌ Nie udało się usunąć ostrzeżenia: ${err.message}`);
        }
    },

    // === CLEAR WARNS ===
    async _clearWarns(message, args) {
        if (!args[0]) {
            return message.reply('❌ Podaj użytkownika.\n`!warn clear <@użytkownik>`');
        }

        const target = message.mentions.members.first() ||
                       await message.guild.members.fetch(args[0]).catch(() => null);

        if (!target) return message.reply('❌ Nie znaleziono użytkownika.');

        const permCheck = checkPermissions(message.member, target, 'warn', ['ModerateMembers'], true);
        if (!permCheck.allowed) return message.reply(permCheck.reason);

        try {
            PunishmentSystem.clearWarns(message.guild.id, target.id);
            await message.reply(`✅ Wyczyszczono wszystkie ostrzeżenia dla **${target.user.tag}**.`);
        } catch (err) {
            console.error('[warn clear] Błąd:', err);
            logError(err, { type: 'prefix', command: 'warn clear', userId: message.author?.id, guildId: message.guild?.id });
            return message.reply(`❌ Nie udało się wyczyścić ostrzeżeń: ${err.message}`);
        }
    },

    // === SHOW CONFIG ===
    async _showConfig(message) {
        try {
            const thresholds = PunishmentSystem.getThresholds(message.guild.id);

            const lines = thresholds.map((t, i) => {
                let line = `**${t.warns}** warns → **${t.action}**`;
                if (t.duration) line += ` (${formatDuration(t.duration)})`;
                return `${i + 1}. ${line}`;
            });

            const embed = new EmbedBuilder()
                .setColor(0x0099FF)
                .setTitle('⚙️ Konfiguracja systemu kar')
                .setDescription(lines.join('\n') || 'Brak skonfigurowanych progów.')
                .setFooter({ text: 'Użyj /warnconfig aby zmienić progi (slash command).' })
                .setTimestamp();

            await message.reply({ embeds: [embed] });
        } catch (err) {
            console.error('[warn config] Błąd:', err);
            logError(err, { type: 'prefix', command: 'warn config', userId: message.author?.id, guildId: message.guild?.id });
            return message.reply(`❌ Nie udało się pobrać konfiguracji: ${err.message}`);
        }
    },

    // === AUTOMATYCZNA ESKALACJA ===
    async _executeEscalation(message, target, result) {
        try {
            switch (result.escalatedAction) {
                case 'mute': {
                    await target.timeout(
                        result.escalatedDuration || 60 * 60 * 1000,
                        `Automatyczna eskalacja: ${result.warnCount} warns`
                    );
                    break;
                }
                case 'kick': {
                    await target.kick(`Automatyczna eskalacja: ${result.warnCount} warns`);
                    break;
                }
                case 'ban': {
                    await target.ban({
                        reason: `Automatyczna eskalacja: ${result.warnCount} warns`,
                        deleteMessageSeconds: 604800,
                    });
                    break;
                }
            }
        } catch (err) {
            console.error(`[warn/escalate] Błąd eskalacji (${result.escalatedAction}):`, err.message);
            logError(err, { type: 'prefix-escalation', command: 'warn escalate', userId: target.id, guildId: message.guild?.id });
            try {
                await message.channel.send(`⚠️ Nie udało się wykonać automatycznej eskalacji (\`${result.escalatedAction}\`). Sprawdź uprawnienia bota.`);
            } catch {}
        }
    },
};
