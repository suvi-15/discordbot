/**
 * Rejestr komend prefixowych (np. !ban, !kick).
 * 
 * Każdy plik komendy eksportuje obiekt:
 * {
 *   name: string,         // nazwa komendy
 *   aliases?: string[],   // opcjonalne aliasy
 *   description: string,  // opis
 *   usage: string,        // składnia
 *   permissions: string[],// wymagane uprawnienia Discorda
 *   guildOnly: boolean,   // tylko na serwerze (domyślnie true)
 *   execute: async (message, args, client) => void
 * }
 */

const DEFAULT_PREFIX = '!';

// -- Importuj wszystkie komendy prefixowe --
const ban = require('./ban');
const kick = require('./kick');
const mute = require('./mute');
const warn = require('./warn');
const purge = require('./purge');
const lock = require('./lock');
const unlock = require('./unlock');
const sticky = require('./sticky');

/**
 * Rejestracja wszystkich komend prefixowych.
 * @type {Map<string, object>}
 */
const PREFIX_COMMANDS = new Map();

const commands = [ban, kick, mute, warn, purge, lock, unlock, sticky];

for (const cmd of commands) {
    PREFIX_COMMANDS.set(cmd.name, cmd);
    if (cmd.aliases) {
        for (const alias of cmd.aliases) {
            PREFIX_COMMANDS.set(alias, cmd);
        }
    }
}

module.exports = { PREFIX_COMMANDS, DEFAULT_PREFIX };
