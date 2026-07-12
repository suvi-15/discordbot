/**
 * Narzędzia do sprawdzania uprawnień i walidacji.
 * Obsługuje zarówno permisje Discorda jak i hierarchię ról.
 */

/**
 * Sprawdza, czy wykonawca ma wymagane uprawnienia.
 * @param {import('discord.js').GuildMember} member - Członek wykonujący akcję
 * @param {import('discord.js').GuildMember} target - Cel akcji (opcjonalnie)
 * @param {import('discord.js').PermissionResolvable|import('discord.js').PermissionResolvable[]} permissions - Wymagane permisje
 * @returns {{ allowed: boolean, reason?: string }}
 */
const { hasCustomPermission } = require('../../../utils/customPermissions');

function checkPermissions(member, target, actionName, discordPermissions, ignoreHierarchy = false) {
    // Sprawdź czy użytkownik ma dostęp przez permissions.json (np. akcja "purge" lub ogólny "admin")
    const hasCustomAccess = hasCustomPermission(member, actionName) || hasCustomPermission(member, 'admin');
    
    // Sprawdź natywne permisje Discorda (jeśli nie ma w permissions.json)
    if (!hasCustomAccess && !member.permissions.has(discordPermissions)) {
        const permNames = Array.isArray(discordPermissions) ? discordPermissions.join(', ') : discordPermissions;
        return {
            allowed: false,
            reason: `❌ Nie masz wymaganych uprawnień: \`${permNames}\``
        };
    }

    // Sprawdź hierarchię ról (jeśli podano cel)
    if (target) {
        if (member.id === target.id) {
            return {
                allowed: false,
                reason: '❌ Nie możesz wykonać tej akcji na sobie.'
            };
        }

        if (!ignoreHierarchy) {
            if (target.id === member.guild.ownerId) {
                return {
                    allowed: false,
                    reason: '❌ Nie możesz wykonać tej akcji na właścicielu serwera.'
                };
            }

            if (member.roles.highest.comparePositionTo(target.roles.highest) <= 0) {
                return {
                    allowed: false,
                    reason: '❌ Nie możesz wykonać tej akcji na osobie z równą lub wyższą rolą.'
                };
            }
        }
    }

    return { allowed: true };
}

/**
 * Sprawdza, czy bot ma wymagane uprawnienia.
 * @param {import('discord.js').Guild} guild - Serwer
 * @param {import('discord.js').PermissionResolvable|import('discord.js').PermissionResolvable[]} permissions
 * @returns {{ allowed: boolean, reason?: string }}
 */
function checkBotPermissions(guild, permissions) {
    const botMember = guild.members.me;
    if (!botMember) {
        return { allowed: false, reason: '❌ Nie można znaleźć bota na serwerze.' };
    }

    if (!botMember.permissions.has(permissions)) {
        const permNames = Array.isArray(permissions) ? permissions.join(', ') : permissions;
        return {
            allowed: false,
            reason: `❌ Bot nie ma wymaganych uprawnień: \`${permNames}\``
        };
    }

    return { allowed: true };
}

/**
 * Sprawdza, czy bot może moderować danego użytkownika (hierarchia ról).
 */
function checkBotHierarchy(guild, target) {
    const botMember = guild.members.me;
    if (!botMember) return { allowed: false, reason: '❌ Nie można znaleźć bota na serwerze.' };

    if (target.id === guild.ownerId) {
        return { allowed: false, reason: '❌ Nie można moderować właściciela serwera.' };
    }

    if (botMember.roles.highest.comparePositionTo(target.roles.highest) <= 0) {
        return {
            allowed: false,
            reason: '❌ Bot nie może moderować tego użytkownika – ma równą lub wyższą rolę.'
        };
    }

    return { allowed: true };
}

/**
 * Parsuje czas trwania z tekstu (np. "1h", "30m", "2d", "1w").
 * @param {string} durationStr
 * @returns {number|null} - czas w milisekundach lub null, jeśli nieprawidłowy format
 */
function parseDuration(durationStr) {
    const regex = /^(\d+)\s*(s|m|h|d|w|sec|min|hour|day|week|sek|sekund|minut|godzin|dni|tygodni?)?$/i;
    const match = durationStr.match(regex);
    if (!match) return null;

    const value = parseInt(match[1], 10);
    const unit = (match[2] || 'm').toLowerCase();

    const multipliers = {
        s: 1000,
        sec: 1000,
        sek: 1000,
        sekund: 1000,
        m: 60 * 1000,
        min: 60 * 1000,
        minut: 60 * 1000,
        h: 60 * 60 * 1000,
        hour: 60 * 60 * 1000,
        godzin: 60 * 60 * 1000,
        d: 24 * 60 * 60 * 1000,
        day: 24 * 60 * 60 * 1000,
        dni: 24 * 60 * 60 * 1000,
        w: 7 * 24 * 60 * 60 * 1000,
        week: 7 * 24 * 60 * 60 * 1000,
        tygodni: 7 * 24 * 60 * 60 * 1000,
        tydzien: 7 * 24 * 60 * 60 * 1000,
    };

    return value * (multipliers[unit] || multipliers.m);
}

/**
 * Formatuje milisekundy na czytelny string.
 * @param {number} ms
 * @returns {string}
 */
function formatDuration(ms) {
    if (ms <= 0) return '0s';

    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ${hours % 24}h`;
    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
    return `${seconds}s`;
}

/**
 * Tworzy embed z powiadomieniem dla ukaranej osoby (wysyłany na DM).
 */
function createDmEmbed(guildName, action, reason, duration) {
    const { EmbedBuilder } = require('discord.js');
    const embed = new EmbedBuilder()
        .setColor(getActionColor(action))
        .setTitle(`🔨 ${getActionTitle(action)}`)
        .setDescription(`Zostałeś/aś ukarany/a na serwerze **${guildName}**`)
        .addFields(
            { name: 'Akcja', value: getActionTitle(action), inline: true },
            { name: 'Powód', value: reason || 'Nie podano', inline: true }
        )
        .setTimestamp();

    if (duration) {
        embed.addFields({ name: 'Czas trwania', value: formatDuration(duration), inline: true });
    }

    return embed;
}

function getActionColor(action) {
    const colors = {
        ban: 0xFF0000,
        mute: 0xFFA500,
        kick: 0xFF6600,
        warn: 0xFFFF00,
        unban: 0x00FF00,
        unmute: 0x00FF00,
    };
    return colors[action] || 0x000000;
}

function getActionTitle(action) {
    const titles = {
        ban: 'Ban',
        mute: 'Wyciszenie (Mute)',
        kick: 'Wyrzucenie (Kick)',
        warn: 'Ostrzeżenie (Warn)',
        unban: 'Odbanowanie',
        unmute: 'Odciszenie (Unmute)',
    };
    return titles[action] || action;
}

module.exports = {
    checkPermissions,
    checkBotPermissions,
    checkBotHierarchy,
    parseDuration,
    formatDuration,
    createDmEmbed,
    getActionColor,
    getActionTitle,
};
