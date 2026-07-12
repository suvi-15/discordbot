/**
 * SYSTEM KAR (PUNISHMENT SYSTEM)
 * 
 * Automatycznie eskalowany system kar na podstawie liczby ostrzeżeń (warns).
 * Konfiguracja progów jest w pełni konfigurowalna.
 * 
 * Domyślne progi:
 *   3 warns  → mute na 1h
 *   5 warns  → mute na 24h
 *   7 warns  → kick
 *   10 warns → ban
 */

const Database = require('../utils/database');
const { formatDuration } = require('../utils/permissions');

// Baza danych ostrzeżeń
const warnDb = new Database('warns.json');
const configDb = new Database('punishmentConfig.json');

// Domyślna konfiguracja progów
const DEFAULT_THRESHOLDS = [
    { warns: 3, action: 'mute', duration: 10 * 60 * 1000 },       // 10 minut
    { warns: 4, action: 'mute', duration: 60 * 60 * 1000 },       // 1 godzina
    { warns: 5, action: 'mute', duration: 3 * 60 * 60 * 1000 },   // 3 godziny
    { warns: 6, action: 'mute', duration: 24 * 60 * 60 * 1000 },   // 1 dzień
    { warns: 7, action: 'kick', duration: null },
    { warns: 8, action: 'ban', duration: 24 * 60 * 60 * 1000 },   // 1 dzień
    { warns: 9, action: 'ban', duration: 7 * 24 * 60 * 60 * 1000 },   // 1 tydzień
    { warns: 10, action: 'ban', duration: null },
];


class PunishmentSystem {
    /**
     * Pobiera konfigurację progów dla danego serwera.
     * @param {string} guildId
     * @returns {Array<{warns: number, action: string, duration: number|null}>}
     */
    static getThresholds(guildId) {
        return configDb.get(guildId) || DEFAULT_THRESHOLDS;
    }

    /**
     * Ustawia konfigurację progów dla serwera.
     * @param {string} guildId
     * @param {Array} thresholds
     */
    static setThresholds(guildId, thresholds) {
        configDb.set(guildId, thresholds);
    }

    /**
     * Resetuje konfigurację do domyślnej.
     */
    static resetThresholds(guildId) {
        configDb.delete(guildId);
    }

    /**
     * Dodaje ostrzeżenie dla użytkownika i sprawdza, czy należy eskalować karę.
     * @param {import('discord.js').Guild} guild
     * @param {import('discord.js').GuildMember|import('discord.js').User} target
     * @param {import('discord.js').GuildMember} moderator
     * @param {string} reason
     * @returns {Promise<{warnCount: number, warnEntry: object, escalatedAction?: string, escalatedDuration?: number}>}
     */
    static async addWarn(guild, target, moderator, reason) {
        const guildId = guild.id;
        const targetId = typeof target === 'string' ? target : target.id;

        // Pobierz aktualne warns lub zainicjuj
        const userWarns = warnDb.nestedGet(guildId, targetId) || [];
        const warnEntry = {
            id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            reason: reason || 'Brak powodu',
            moderatorId: moderator.id,
            moderatorTag: moderator.user?.tag || moderator.tag || 'Nieznany',
            timestamp: Date.now(),
        };

        userWarns.push(warnEntry);
        warnDb.nestedSet(guildId, targetId, userWarns);

        const warnCount = userWarns.length;
        const thresholds = this.getThresholds(guildId);

        // Znajdź pasujący próg (ostatni, który jest osiągnięty lub przekroczony)
        let matchedThreshold = null;
        for (const threshold of thresholds) {
            if (warnCount >= threshold.warns) {
                matchedThreshold = threshold;
            }
        }

        const result = {
            warnCount,
            warnEntry,
            escalatedAction: null,
            escalatedDuration: null,
        };

        if (matchedThreshold) {
            result.escalatedAction = matchedThreshold.action;
            result.escalatedDuration = matchedThreshold.duration || null;
        }

        return result;
    }

    /**
     * Usuwa konkretne ostrzeżenie po ID.
     * @param {string} guildId
     * @param {string} userId
     * @param {string} warnId
     * @returns {boolean} - czy udało się usunąć
     */
    static removeWarn(guildId, userId, warnId) {
        const userWarns = warnDb.nestedGet(guildId, userId);
        if (!userWarns) return false;

        const initialLength = userWarns.length;
        const filtered = userWarns.filter(w => w.id !== warnId);

        if (filtered.length === initialLength) return false;

        if (filtered.length === 0) {
            warnDb.nestedDelete(guildId, userId);
        } else {
            warnDb.nestedSet(guildId, userId, filtered);
        }

        return true;
    }

    /**
     * Czyści wszystkie ostrzeżenia użytkownika.
     * @param {string} guildId
     * @param {string} userId
     */
    static clearWarns(guildId, userId) {
        warnDb.nestedDelete(guildId, userId);
    }

    /**
     * Pobiera wszystkie ostrzeżenia użytkownika.
     * @param {string} guildId
     * @param {string} userId
     * @returns {Array}
     */
    static getWarns(guildId, userId) {
        return warnDb.nestedGet(guildId, userId) || [];
    }

    /**
     * Pobiera liczbę ostrzeżeń użytkownika.
     */
    static getWarnCount(guildId, userId) {
        const warns = this.getWarns(guildId, userId);
        return warns.length;
    }

    /**
     * Formatuje listę ostrzeżeń na czytelny tekst.
     */
    static formatWarns(warns) {
        if (!warns || warns.length === 0) return 'Brak ostrzeżeń ✅';

        return warns.map((w, i) => {
            const date = new Date(w.timestamp).toLocaleString('pl-PL');
            return `**#${i + 1}** (ID: \`${w.id}\`)\n` +
                `  📅 Data: ${date}\n` +
                `  👮 Moderator: ${w.moderatorTag}\n` +
                `  📝 Powód: ${w.reason}`;
        }).join('\n\n');
    }

    /**
     * Sprawdza, co się stanie po kolejnym warnie.
     * @param {string} guildId
     * @param {string} userId
     * @returns {string|null} opis następnej kary lub null
     */
    static getNextPunishment(guildId, userId) {
        const currentCount = this.getWarnCount(guildId, userId);
        const thresholds = this.getThresholds(guildId);

        const next = thresholds.find(t => t.warns > currentCount);
        if (!next) return null;

        let desc = `Przy **${next.warns}** warns: **${next.action}**`;
        if (next.duration) {
            desc += ` na ${formatDuration(next.duration)}`;
        }
        return desc;
    }
}

module.exports = PunishmentSystem;
