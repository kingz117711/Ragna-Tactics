import test from 'node:test';
import assert from 'node:assert/strict';
import { worldChatHarness } from './helpers/world-chat-worker.js';
import {cloudGuild, cloudGuildAction, cloudGuildChat, cloudGuildPost,
  cloudFriends, cloudFriendAction, cloudWhispers, cloudWhisperPost} from '../src/auth.js';

const schema = ['guild.sql', 'guild-chat.sql', 'account-social.sql'];
const bridge = call => (url, opts) => call(url.replace(/^\/api/,''), {
  method:opts.method,headers:opts.headers,body:opts.body,
});

test('idle flags keep the new features off and leave existing World and cloud saves available', async () => {
  const {register,call} = worldChatHarness();
  const {token} = await register('LocalOld11');
  const me = await (await call('/auth/me',{token})).json();
  assert.equal(me.worldChat,true);
  assert.equal(me.accountGuilds,undefined);
  assert.equal(me.accountSocial,undefined);
  assert.equal(me.saveCodec,undefined);
  assert.equal((await call('/guild',{token})).status,404);
  assert.equal((await call('/social/friends',{token})).status,404);
  assert.equal((await call('/world-chat',{token})).status,200);
  const envelope={format:'ragna-tactics',version:1,savedAt:110,state:{inventory:{zeny:100}}};
  assert.equal((await call('/saves/1',{method:'PUT',token,body:{envelope}})).status,200);
  assert.deepEqual((await (await call('/saves/1',{token})).json()).envelope,envelope);
});

test('player guild, private whispers and World are isolated across three actual accounts', async () => {
  const {register,call,sqlite} = worldChatHarness({extraMigrations:schema,
    envOverrides:{ACCOUNT_GUILD_ROLLOUT:'public',ACCOUNT_SOCIAL_ROLLOUT:'public'}});
  const a=(await register('SocialLead')).token, b=(await register('SocialAlly')).token, c=(await register('SocialOther')).token;
  const fetchImpl=bridge(call);
  const me=await (await call('/auth/me',{token:a})).json();
  assert.deepEqual([me.worldChat,me.accountGuilds,me.accountSocial],[true,true,true]);
  assert.equal((await call('/guild/chat')).status,401);
  assert.equal((await call('/social/whispers?username=SocialAlly')).status,401);

  await cloudGuildAction('/api',a,'create',{name:'Forest Watch'},fetchImpl);
  await assert.rejects(cloudGuildChat('/api',b,fetchImpl),{status:403});
  await cloudGuildAction('/api',a,'invite',{username:'SocialAlly'},fetchImpl);
  const invited=await cloudGuild('/api',b,fetchImpl);
  assert.equal(invited.invites.length,1);
  await cloudGuildAction('/api',b,'accept',{inviteId:invited.invites[0].id},fetchImpl);
  await cloudGuildPost('/api',a,'Private guild message',fetchImpl);
  assert.equal((await cloudGuildChat('/api',b,fetchImpl)).messages[0].text,'Private guild message');
  await assert.rejects(cloudGuildChat('/api',c,fetchImpl),{status:403});

  await cloudFriendAction('/api',a,'request','SocialAlly',fetchImpl);
  const friends=await cloudFriends('/api',b,fetchImpl);
  assert.equal(friends.incoming[0].username,'SocialLead');
  await cloudFriendAction('/api',b,'accept','SocialLead',fetchImpl);
  await cloudWhisperPost('/api',a,'SocialAlly','Private friends-only message',fetchImpl);
  assert.equal((await cloudWhispers('/api',b,'SocialLead',null,fetchImpl)).messages[0].text,'Private friends-only message');
  await assert.rejects(cloudWhispers('/api',c,'SocialLead',null,fetchImpl));
  await cloudFriendAction('/api',b,'block','SocialLead',fetchImpl);
  await assert.rejects(cloudWhisperPost('/api',a,'SocialAlly','Blocked',fetchImpl));

  await call('/world-chat',{method:'POST',token:c,body:{text:'Social public message'}});
  const world=(await (await call('/world-chat',{token:b})).json()).messages.map(m=>m.text);
  assert.deepEqual(world,['Social public message']);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM saves').get().n,0);
});
