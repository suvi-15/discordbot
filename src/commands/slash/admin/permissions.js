const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const { getPermissions, savePermissions } = require('../../../utils/customPermissions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('permissions')
    .setDescription('Zarządzanie uprawnieniami Moderator / DJ w bocie')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(subcommand =>
      subcommand
        .setName('add')
        .setDescription('Dodaj uprawnienie do roli lub użytkownika')
        .addStringOption(option =>
          option.setName('level')
            .setDescription('Wybierz akcję lub uprawnienie')
            .setRequired(true)
            .addChoices(
              { name: 'Admin (Całkowity dostęp)', value: 'admin' },
              { name: 'DJ (Komendy muzyczne)', value: 'dj' },
              { name: 'Ban', value: 'ban' },
              { name: 'Kick', value: 'kick' },
              { name: 'Mute / Timeout', value: 'mute' },
              { name: 'Warn (Ostrzeżenia)', value: 'warn' },
              { name: 'Purge (Czyszczenie czatu)', value: 'purge' },
              { name: 'Lock / Unlock (Blokowanie)', value: 'lock' },
              { name: 'Sticky Messages', value: 'sticky' },
              { name: 'Tickets (Tickety)', value: 'tickets' }
            )
        )
        .addRoleOption(option => option.setName('role').setDescription('Wybierz rolę'))
        .addUserOption(option => option.setName('user').setDescription('Wybierz użytkownika'))
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('remove')
        .setDescription('Usuń uprawnienie od roli lub użytkownika')
        .addStringOption(option =>
          option.setName('level')
            .setDescription('Wybierz akcję lub uprawnienie')
            .setRequired(true)
            .addChoices(
              { name: 'Admin (Całkowity dostęp)', value: 'admin' },
              { name: 'DJ (Komendy muzyczne)', value: 'dj' },
              { name: 'Ban', value: 'ban' },
              { name: 'Kick', value: 'kick' },
              { name: 'Mute / Timeout', value: 'mute' },
              { name: 'Warn (Ostrzeżenia)', value: 'warn' },
              { name: 'Purge (Czyszczenie czatu)', value: 'purge' },
              { name: 'Lock / Unlock (Blokowanie)', value: 'lock' },
              { name: 'Sticky Messages', value: 'sticky' },
              { name: 'Tickets (Tickety)', value: 'tickets' }
            )
        )
        .addRoleOption(option => option.setName('role').setDescription('Wybierz rolę'))
        .addUserOption(option => option.setName('user').setDescription('Wybierz użytkownika'))
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('list')
        .setDescription('Pokaż listę przyznanych uprawnień')
    ),

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();
    const data = getPermissions();

    if (subcommand === 'list') {
      const embed = new EmbedBuilder()
        .setTitle('🛡️ Konfiguracja Uprawnień')
        .setColor(0x00FF00);
        
      for (const [level, config] of Object.entries(data)) {
        if (!config.roles && !config.users) continue;
        
        const roles = config.roles.map(id => `<@&${id}>`).join(', ') || 'Brak';
        const users = config.users.map(id => `<@${id}>`).join(', ') || 'Brak';
        
        if (roles !== 'Brak' || users !== 'Brak') {
            embed.addFields({ name: `📌 ${level.toUpperCase()}`, value: `**Role:** ${roles}\n**Osoby:** ${users}`, inline: true });
        }
      }

      if (!embed.data.fields || embed.data.fields.length === 0) {
        embed.setDescription('Nie skonfigurowano jeszcze żadnych specjalnych uprawnień dla poszczególnych komend.');
      }

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    const level = interaction.options.getString('level');
    const role = interaction.options.getRole('role');
    const user = interaction.options.getUser('user');

    if (!role && !user) {
      return interaction.reply({ content: 'Musisz wybrać rolę albo użytkownika.', ephemeral: true });
    }

    if (subcommand === 'add') {
      if (role) {
        if (!data[level].roles.includes(role.id)) data[level].roles.push(role.id);
      }
      if (user) {
        if (!data[level].users.includes(user.id)) data[level].users.push(user.id);
      }
      
      savePermissions(data);
      return interaction.reply({ content: `✅ Pomyślnie **dodano** uprawnienie **${level}** dla wybranego celu.`, ephemeral: true });
    }

    if (subcommand === 'remove') {
      if (role) {
        data[level].roles = data[level].roles.filter(id => id !== role.id);
      }
      if (user) {
        data[level].users = data[level].users.filter(id => id !== user.id);
      }
      
      savePermissions(data);
      return interaction.reply({ content: `✅ Pomyślnie **usunięto** uprawnienie **${level}** z wybranego celu.`, ephemeral: true });
    }
  },
};
