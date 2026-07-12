function buildBaseContext({ user, member, guild, channel, prefix }) {
  return {
    "user.tag": user?.tag,
    "user.id": user?.id,
    "user.name": user?.username,
    "user.mention": user ? `<@${user.id}>` : undefined,
    "user.createdAt": user?.createdAt?.toISOString?.(),
    "user.joinedAt": member?.joinedAt?.toISOString?.(),
    "guild.name": guild?.name,
    "guild.id": guild?.id,
    "guild.memberCount": guild?.memberCount,
    "guild.createdAt": guild?.createdAt?.toISOString?.(),
    "guild.owner": guild?.ownerId ? `<@${guild.ownerId}>` : undefined,
    "channel.name": channel?.name,
    "channel.id": channel?.id,
    prefix,
  };
}

function formatActivities(activities) {
  if (!activities?.length) return "";
  return activities
    .slice(0, 3)
    .map((activity) => {
      const parts = [activity.name];
      if (activity.details) parts.push(activity.details);
      if (activity.state) parts.push(activity.state);
      return `- ${parts.join(" | ")}`;
    })
    .join("\n");
}

module.exports = {
  buildBaseContext,
  formatActivities,
};
