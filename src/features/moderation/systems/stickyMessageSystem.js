/**
 * SYSTEM STICKY MESSAGE
 * 
 * Utrzymuje wybraną wiadomość (np. ogłoszenie, zasady) zawsze na dole kanału.
 * Gdy ktoś wyśle nową wiadomość, sticky message jest usuwana i wysyłana ponownie,
 * dzięki czemu zawsze pozostaje jako ostatnia.
 * 
 * Ten system nie wymaga osobnych komend – działa automatycznie na podstawie
 * eventu messageCreate. Konfiguracja jest zarządzana przez komendy
 * /sticky lub !sticky.
 */

const Database = require('../utils/database');
const stickyDb = new Database('stickyMessages.json');

/**
 * Struktura danych:
 * {
 *   [channelId]: {
 *     content: string,
 *     embed: object | null,
 *     currentMessageId: string | null,
 *     guildId: string,
 *     setBy: string,       // tag moderatora
 *     setAt: number        // timestamp
 *   }
 * }
 */

class StickyMessageSystem {
    /**
     * Ustawia sticky message dla kanału.
     * @param {import('discord.js').TextChannel} channel
     * @param {string} content - Treść wiadomości
     * @param {import('discord.js').EmbedBuilder|object|null} embed - Opcjonalny embed
     * @param {string} setBy - Tag osoby ustawiającej
     */
    static async set(channel, content, embed, setBy) {
        // Usuń poprzednią sticky message jeśli istnieje
        await this._deleteCurrent(channel);

        // Wyślij nową sticky message
        const messageOptions = {};
        if (content) messageOptions.content = content;
        if (embed) {
            messageOptions.embeds = [embed];
        }

        const message = await channel.send(messageOptions);

        stickyDb.set(channel.id, {
            content: content || '',
            embed: embed ? (typeof embed === 'object' && embed.data ? embed.data : embed) : null,
            currentMessageId: message.id,
            guildId: channel.guild.id,
            setBy,
            setAt: Date.now(),
        });

        return message;
    }

    /**
     * Usuwa sticky message z kanału.
     * @param {import('discord.js').TextChannel} channel
     * @returns {boolean} - czy udało się usunąć
     */
    static async remove(channel) {
        const deleted = await this._deleteCurrent(channel);
        stickyDb.delete(channel.id);
        return deleted;
    }

    /**
     * Sprawdza, czy kanał ma ustawiony sticky message.
     */
    static has(channelId) {
        return stickyDb.has(channelId);
    }

    /**
     * Pobiera dane sticky message dla kanału.
     */
    static get(channelId) {
        return stickyDb.get(channelId);
    }

    /**
     * Obsługuje event nowej wiadomości – ponownie wysyła sticky message.
     * @param {import('discord.js').Message} message
     */
    static async handleMessage(message) {
        // Ignoruj wiadomości od botów
        if (message.author.bot) return;

        const channelId = message.channel.id;
        if (!this.has(channelId)) return;

        const stickyData = this.get(channelId);

        // Nie usuwaj własnej sticky message
        if (stickyData.currentMessageId === message.id) return;

        // Usuń poprzednią i wyślij nową
        await this._deleteCurrent(message.channel);

        const messageOptions = {};
        if (stickyData.content) messageOptions.content = stickyData.content;
        if (stickyData.embed) {
            messageOptions.embeds = [stickyData.embed];
        }

        try {
            const newMessage = await message.channel.send(messageOptions);
            stickyData.currentMessageId = newMessage.id;
            stickyDb.set(channelId, stickyData);
        } catch (err) {
            console.error(`[StickyMessage] Błąd wysyłania w kanale ${channelId}:`, err.message);
        }
    }

    /**
     * Zwraca listę wszystkich kanałów ze sticky messages.
     */
    static listAll() {
        return stickyDb.entries();
    }

    // === PRYWATNE ===

    /**
     * Usuwa aktualną sticky message z kanału.
     * @returns {boolean}
     */
    static async _deleteCurrent(channel) {
        const stickyData = stickyDb.get(channel.id);
        if (!stickyData || !stickyData.currentMessageId) return false;

        try {
            const msg = await channel.messages.fetch(stickyData.currentMessageId);
            if (msg) {
                await msg.delete();
                return true;
            }
        } catch {
            // Wiadomość już nie istnieje – ignoruj
        }
        return false;
    }
}

module.exports = StickyMessageSystem;
