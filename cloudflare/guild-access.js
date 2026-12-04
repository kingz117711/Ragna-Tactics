// Defaults closed. Pilot identities are stable numeric IDs, not user-controlled labels.
export function guildPilotAccess(env, user) {
  const pilotUserIds = env?.ACCOUNT_GUILD_ROLLOUT === 'public' ? null : new Set(
    String(env?.ACCOUNT_GUILD_PILOT_USER_IDS ?? '').split(',').map(id=>id.trim())
      .filter(id=>/^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id))).map(Number)
  );
  return {allowed:Boolean(user && (!pilotUserIds || pilotUserIds.has(Number(user.id)))),pilotUserIds};
}
