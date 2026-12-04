import { test, expect, chromium } from '@playwright/test';
import { worldChatHarness } from '../helpers/world-chat-worker.js';

test('existing game panels exchange guild and private chat while pilot saves stay compatible', async ({browser, baseURL}) => {
  const harness = worldChatHarness({
    extraMigrations:['guild.sql','guild-chat.sql','account-social.sql'],
    envOverrides:{ACCOUNT_GUILD_ROLLOUT:'public',ACCOUNT_SOCIAL_ROLLOUT:'public',
      SAVE_COMPRESSION:'gzip-v1',SAVE_COMPRESSION_PILOT_USER_ID:'1'},
  });
  await harness.register('PilotLead');
  await harness.register('NormalAlly');
  const phone = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined});
  const contextList = [], modes = new Map();
  const open = async (instance, username, viewport) => {
    const context = await instance.newContext({baseURL, viewport});
    contextList.push(context);
    await context.route('**/api/**', async route => {
      const req = route.request(), url = new URL(req.url());
      if (req.method()==='PUT' && url.pathname==='/api/saves/1') {
        modes.set(username, req.postDataJSON()?.codec || 'plain');
      }
      const res = await harness.call(url.pathname.slice(4) + url.search,{
        method:req.method(),headers:await req.allHeaders(),body:req.postData() ?? undefined,
      });
      await route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()});
    });
    const page = await context.newPage();
    await page.goto('/?login=1');
    await page.locator('input[name="username"]').fill(username);
    await page.locator('input[name="password"]').fill('disposable-only-28');
    await page.locator('.login-submit').click();
    await expect(page.locator('.character-card')).toHaveCount(2,{timeout:20_000});
    if (await page.locator('#chat-restore').isVisible()) await page.locator('#chat-restore').click();
    return page;
  };
  const tab = (page, name) => page.locator('[data-chat-tab="'+name+'"]').click();
  async function fill(page,name,text) {
    const form=page.locator('[data-social-form="'+name+'"]');
    await form.locator('input, textarea').first().fill(text);
    await form.locator('button[type="submit"]').click();
  }

  try {
    const a = await open(browser,'PilotLead',{width:1440,height:900});
    const b = await open(phone,'NormalAlly',{width:390,height:844});
    await expect.poll(()=>modes.get('PilotLead')).toBe('gzip-v1');
    await expect.poll(()=>modes.get('NormalAlly')).toBe('plain');
    const rows=harness.sqlite.prepare('SELECT user_id,envelope FROM saves ORDER BY user_id').all();
    expect(rows[0].envelope).toMatch(/^rt-gzip-v1:/);
    expect(JSON.parse(rows[1].envelope).state.chat).toEqual([]);

    await tab(a,'guild');
    await fill(a,'guild-create','Forest Watch');
    await expect(a.locator('#account-guild-mount')).toContainText('Forest Watch');
    const invite=a.locator('[data-social-form="guild-invite"]');
    if (!await invite.isVisible()) await a.locator('#account-guild-mount details').filter({has:invite}).locator('summary').click();
    await fill(a,'guild-invite','NormalAlly');
    await tab(b,'guild');
    await b.locator('[data-social-action="guild-accept"]').click();
    await expect(b.locator('#account-guild-mount')).toContainText('Forest Watch');
    await fill(a,'guild-chat','Inside the Forest Watch.');
    await expect(b.getByLabel('Guild messages',{exact:true})).toContainText('Inside the Forest Watch.',{timeout:14_000});

    await tab(a,'friends'); await fill(a,'request','NormalAlly');
    await tab(b,'friends'); await b.locator('[data-social-action="accept"]').click();
    await b.locator('[data-social-action="select-whisper"]').click();
    await fill(b,'whisper','Private message from the phone.');
    await tab(a,'whisper');
    await a.getByRole('combobox',{name:'Whisper friend'}).selectOption({label:'NormalAlly'});
    await expect(a.getByLabel('Private messages',{exact:true})).toContainText('Private message from the phone.');
    await tab(a,'world');
    await expect(a.locator('#chat-channel-status')).toContainText('Live');
    await expect(a.locator('#chat-log')).not.toContainText('Private message from the phone.');
    await expect(a.locator('#chat-log')).not.toContainText('Inside the Forest Watch.');
  } finally {
    for (const context of contextList) await context.close();
    await phone.close();
  }
});
