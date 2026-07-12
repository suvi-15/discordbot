const fs = require('fs');
const path = require('path');

const permissionsPath = path.join(__dirname, '../../data/permissions.json');

/**
 * Zwraca całą zawartość pliku z uprawnieniami
 */
function getPermissions() {
    if (!fs.existsSync(permissionsPath)) {
        return { moderator: { roles: [], users: [] }, dj: { roles: [], users: [] } };
    }
    try {
        const data = fs.readFileSync(permissionsPath, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        console.error('Błąd odczytu permissions.json', err);
        return { moderator: { roles: [], users: [] }, dj: { roles: [], users: [] } };
    }
}

/**
 * Zapisuje nową konfigurację uprawnień
 */
function savePermissions(data) {
    try {
        fs.writeFileSync(permissionsPath, JSON.stringify(data, null, 2));
    } catch (err) {
        console.error('Błąd zapisu permissions.json', err);
    }
}

/**
 * Sprawdza, czy dany członek (member) posiada niestandardowe uprawnienie
 * @param {import('discord.js').GuildMember} member 
 * @param {'moderator'|'dj'} level 
 * @returns {boolean}
 */
function hasCustomPermission(member, level) {
    // Administrator serwera lub właściciel serwera zawsze ma dostęp
    if (member.permissions.has('Administrator') || member.guild.ownerId === member.id) {
        return true;
    }

    const data = getPermissions();
    if (!data[level]) return false;

    // Sprawdź czy użytkownik ma wpisane ID
    if (data[level].users && data[level].users.includes(member.id)) {
        return true;
    }

    // Sprawdź czy użytkownik posiada wpisaną rolę
    if (data[level].roles && data[level].roles.some(roleId => member.roles.cache.has(roleId))) {
        return true;
    }

    return false;
}

module.exports = {
    getPermissions,
    savePermissions,
    hasCustomPermission
};
