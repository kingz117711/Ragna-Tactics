// Persistent account guilds are intentionally separate from a local adventurer party.
const GUILD_NAME = /^[A-Za-z0-9][A-Za-z0-9 '\-]{2,27}$/;
const USERNAME = /^[A-Za-z0-9_-]{3,20}$/;
const MAX_MEMBERS = 30;
const MAX_INVITES = 25;
const INVITE_LIFETIME = 7 * 24 * 60 * 60 * 1000;
const changed = result => Number(result?.meta?.changes ?? 0) > 0;
const rawText = value => typeof value === 'string' ? value.trim() : '';

async function hasGuildCrests(db){
  return !!(await db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").bind('account_guild_profiles').first());
}
async function view(db, userId, now, crests=false) {
  const [own, team, invites] = await db.batch([
    db.prepare(`SELECT g.id,g.name,g.owner_id=? AS isOwner${crests?', p.crest':''}
      FROM account_guilds g JOIN account_guild_members m ON m.guild_id=g.id
      ${crests?'LEFT JOIN account_guild_profiles p ON p.guild_id=g.id':''}
      WHERE m.user_id=?`).bind(userId,userId),
    db.prepare(`SELECT u.username,g.owner_id=u.id AS isOwner,u.id=? AS isSelf
      FROM account_guild_members self JOIN account_guild_members m ON m.guild_id=self.guild_id
      JOIN account_guilds g ON g.id=m.guild_id JOIN users u ON u.id=m.user_id
      WHERE self.user_id=? ORDER BY isOwner DESC, u.username COLLATE NOCASE LIMIT 30`).bind(userId,userId),
    db.prepare(`SELECT i.id,g.name FROM account_guild_invites i JOIN account_guilds g ON g.id=i.guild_id
      WHERE i.recipient_id=? AND i.created_at>=?
      ORDER BY i.created_at DESC,i.id DESC LIMIT 25`).bind(userId,now-INVITE_LIFETIME),
  ]);
  const guild = own.results?.[0];
  return {
    guild:guild ? {name:guild.name, role:guild.isOwner ? 'Owner' : 'Member',
      ...(crests?{crest:guild.crest||null}:{}), members:(team.results || []).map(m=>({username:m.username,role:m.isOwner ? 'Owner' : 'Member',isSelf:Boolean(m.isSelf)}))} : null,
    invites:(invites.results || []).map(i=>({id:i.id,guildName:i.name})),
  };
}

export async function accountGuildRoute(request, db, user, json, headers, {pilotUserIds=null}={}) {
  const reply = (value,status=200)=>json(value,status,{...headers,'Cache-Control':'no-store'});
  const reject = (error,status=409)=>reply({error},status);
  if (!user) return reject('Not signed in.',401);
  const id=user.id, now=Date.now(), cutoff=now-INVITE_LIFETIME;
  const recipientIds=pilotUserIds ? ','+[...pilotUserIds].join(',')+',' : '';
  try {
    const crests=await hasGuildCrests(db);
    if (request.method === 'GET') return reply(await view(db,id,now,crests));
    if (request.method !== 'POST') return reject('Method not allowed.',405);
    let data;
    try {
      if (Number(request.headers.get('Content-Length'))>4096) return reject('Request too large.',413);
      const raw=await request.text();
      if (raw.length>4096) return reject('Request too large.',413);
      data=JSON.parse(raw);
    } catch { return reject('Invalid guild request.',400); }
    if (!data || typeof data!=='object' || Array.isArray(data)) return reject('Invalid guild request.',400);
    switch (data.action) {
      case 'create': {
        const name=rawText(data.name).replace(/ +/g,' ');
        if (!GUILD_NAME.test(name)) return reject('Guild names must use 3–28 characters: letters, numbers, spaces, apostrophes or hyphens.',400);
        const [created]=await db.batch([
          db.prepare(`INSERT OR IGNORE INTO account_guilds(name,owner_id,created_at)
            SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM account_guild_members WHERE user_id=?)`).bind(name,id,now,id),
          db.prepare(`INSERT OR IGNORE INTO account_guild_members(user_id,guild_id,joined_at)
            SELECT ?,g.id,? FROM account_guilds g WHERE g.owner_id=? AND g.name=?`).bind(id,now,id,name),
        ]);
        if (!changed(created)) return reject('That guild name is taken or you already belong to a guild.');
        break;
      }
      case 'crest': {
        if(!crests)return reject('Guild crest editing is not available yet.',503);
        const crest=rawText(data.crest);
        if(!/^slot-(?:[1-9]|1[0-2])$/.test(crest))return reject('Choose a guild crest from the list.',400);
        const result=await db.prepare(`INSERT INTO account_guild_profiles(guild_id,crest)
          SELECT id,? FROM account_guilds WHERE owner_id=?
          ON CONFLICT(guild_id) DO UPDATE SET crest=excluded.crest`).bind(crest,id).run();
        if(!changed(result))return reject('Only the guild owner can change its crest.',403);
        break;
      }
      case 'invite': {
        const username=rawText(data.username);
        if (!USERNAME.test(username)) return reject('Enter a valid account username.',400);
        const result=await db.prepare(`INSERT INTO account_guild_invites(guild_id,recipient_id,created_at)
          SELECT g.id,u.id,? FROM account_guilds g JOIN users u ON u.username=? COLLATE NOCASE
          WHERE g.owner_id=? AND u.id<>? AND (?='' OR instr(?, ','||u.id||',')>0)
            AND NOT EXISTS(SELECT 1 FROM account_guild_members WHERE user_id=u.id)
            AND (SELECT COUNT(*) FROM account_guild_members WHERE guild_id=g.id)<?
            AND (SELECT COUNT(*) FROM account_guild_invites WHERE guild_id=g.id AND created_at>=?)<?
            AND (SELECT COUNT(*) FROM account_guild_invites WHERE recipient_id=u.id AND created_at>=?)<?
          ON CONFLICT (guild_id,recipient_id) DO UPDATE SET created_at=excluded.created_at
          WHERE account_guild_invites.created_at<?`).bind(now,username,id,id,recipientIds,recipientIds,MAX_MEMBERS,cutoff,MAX_INVITES,cutoff,MAX_INVITES,cutoff).run();
        if (!changed(result)) return reject('Invite unavailable. Check the username or ask the guild owner.');
        break;
      }
      case 'accept': {
        if (!Number.isSafeInteger(data.inviteId) || data.inviteId<1) return reject('Invalid invitation.',400);
        // The single membership primary key and the atomic batch prevent a
        // double accept, and only the signed-in recipient can use the invite.
        const [joined]=await db.batch([
          db.prepare(`INSERT OR IGNORE INTO account_guild_members(user_id,guild_id,joined_at)
            SELECT i.recipient_id,i.guild_id,? FROM account_guild_invites i
            WHERE i.id=? AND i.recipient_id=? AND i.created_at>=?
              AND (SELECT COUNT(*) FROM account_guild_members WHERE guild_id=i.guild_id)<?`).bind(now,data.inviteId,id,cutoff,MAX_MEMBERS),
          db.prepare(`DELETE FROM account_guild_invites WHERE recipient_id=?
            AND EXISTS(SELECT 1 FROM account_guild_members WHERE user_id=?)`).bind(id,id),
        ]);
        if (!changed(joined)) return reject('That invitation is no longer available, or you already belong to a guild.');
        break;
      }
      case 'decline': {
        if (!Number.isSafeInteger(data.inviteId) || data.inviteId<1) return reject('Invalid invitation.',400);
        const result=await db.prepare('DELETE FROM account_guild_invites WHERE id=? AND recipient_id=?').bind(data.inviteId,id).run();
        if (!changed(result)) return reject('That invitation is no longer available.');
        break;
      }
      case 'transfer': {
        const username=rawText(data.username);
        if (!USERNAME.test(username)) return reject('Choose a valid guild member.',400);
        const result=await db.prepare(`UPDATE account_guilds SET owner_id=(
            SELECT m.user_id FROM account_guild_members m JOIN users u ON m.user_id=u.id
            WHERE m.guild_id=account_guilds.id AND u.username=? COLLATE NOCASE
          ) WHERE owner_id=? AND EXISTS(
            SELECT 1 FROM account_guild_members m JOIN users u ON m.user_id=u.id
            WHERE m.guild_id=account_guilds.id AND m.user_id<>? AND u.username=? COLLATE NOCASE
          )`).bind(username,id,id,username).run();
        if (!changed(result)) return reject('Only the owner can transfer leadership to another guild member.');
        break;
      }
      case 'leave': {
        const [dissolved,left]=await db.batch([
          db.prepare(`DELETE FROM account_guilds WHERE owner_id=? AND NOT EXISTS(
            SELECT 1 FROM account_guild_members WHERE guild_id=account_guilds.id AND user_id<>?
          )`).bind(id,id),
          db.prepare(`DELETE FROM account_guild_members WHERE user_id=? AND NOT EXISTS(
            SELECT 1 FROM account_guilds WHERE owner_id=?
          )`).bind(id,id),
        ]);
        if (!changed(left)&&!changed(dissolved)) return reject('Transfer leadership to another member before leaving.');
        break;
      }
      default:return reject('Unknown guild action.',400);
    }
    return reply(await view(db,id,now,crests));
  } catch (error) {
    // App compatibility during rollout: a missing migration stops only guilds.
    // Never return raw database errors, account IDs or credentials to clients.
    console.error('Account guild request failed.');
    return reject('Account guilds are temporarily unavailable.',503);
  }
}
