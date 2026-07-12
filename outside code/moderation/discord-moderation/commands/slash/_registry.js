/**
 * Rejestr komend slash (/).
 * 
 * Każdy plik komendy eksportuje obiekt:
 * {
 *   data: SlashCommandBuilder,   // builder z discord.js
 *   permissions?: [],             // wymagane permisje (opcjonalnie)
 *   botPermissions?: [],          // permisje wymagane przez bota
 *   execute: async (interaction) => void
 * }
 */

const ban = require('./ban');
const kick = require('./kick');
const mute = require('./mute');
const warn = require('./warn');
const purge = require('./purge');
const lock = require('./lock');
const unlock = require('./unlock');
const sticky = require('./sticky');

/**
 * Tablica wszystkich komend slash do rejestracji.
 * @type {Array<{data: import('discord.js').SlashCommandBuilder, execute: Function}>}
 */
const SLASH_COMMANDS = [
    ban,
    kick,
    mute,
    warn,
    purge,
    lock,
    unlock,
    sticky,
];

module.exports = { SLASH_COMMANDS };
