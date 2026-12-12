// Stage-specific training and rotation guidance for established preset IDs.
// Keep current-job skills available in the current stage; successor skills
// remain future goals and never enter a lower job's suggested bar.
const path=(name,rotationSkills,goals,approach,opts={})=>({
 name,rotationSkills,goals:Object.entries(goals),approach,exactRotation:true,
 fullBudget:true,ancestralFallback:true,...opts,
});
const routes={
 acolyte:{
  'acolyte-healer':{
   name:'Field Healer', fullBudget:true,
   goals:[['heal',10],['angelus',10],['blessing',10],['divine_protection',10],['cure',1],['aqua_benedicta',1],['holy_light',8]],
   approach:'Heal the lowest ally, keep Angelus and Blessing up, and use Holy Light only when the party is safe.'
  },
  'acolyte-striker':{
   name:'Holy Striker', fullBudget:true,
   goals:[['holy_light',10],['divine_protection',10],['blessing',10],['heal',8],['angelus',10],['aqua_benedicta',1],['cure',1]],
   approach:'Lead with Holy Light for damage. Keep Blessing active and use Heal only when someone is in trouble.'
  }
 },
 merchant:{
  'merchant-brawler':{
   name:'Cart Brawler', fullBudget:true,
   goals:[['cart_revolution',10],['pushcart',10],['mammonite',10],['enlarge_weight_limit',9],['mc_loud',3],['discount',8]],
   approach:'Train Mammonite to unlock Cart Revolution, use Cart Revolution against packs, and use Mammonite on single targets. Pushcart ranks make the pack attack stronger.'
  },
  'merchant-support':{
   name:'Supply Keeper', fullBudget:true,
   goals:[['pushcart',9],['mc_loud',5],['enlarge_weight_limit',10],['discount',10],['mammonite',9],['cart_revolution',7]],
   approach:'Keep the cart and Crazy Uproar ready. Invest in personal durability, then use Cart Revolution when enemies crowd the party.'
  }
 },
 clown:{
  'bard-minstrel':{
   name:'Clown Songkeeper',fullBudget:true,ancestralFallback:true,rotationSkills:['tarot_card','clown_arrow','dissonance','magic_strings','marionette_control','song_of_bravery'],
   goals:[['performer_encore',10],['magic_strings',10],['marionette_control',10],['performer_breath_control',10],['tarot_card',5],['clown_arrow',5]],
   approach:'Use an instrument to shorten allies’ variable cast times with Magic Strings. Use Marionette Control for DEX and Song of Bravery for attack. Use Tarot Card of Fate on packs, then Arrow Vulcan on the most dangerous survivor. Keep Apple of Idun for recovery.'
  },
  'bard-arrows':{
   name:'Clown Arrow Virtuoso',fullBudget:true,ancestralFallback:true,
   goals:[['performer_encore',10],['clown_arrow',10],['tarot_card',10],['magic_strings',10],['marionette_control',10]],
   approach:'Use the Clown version of Arrow Vulcan against priority targets. Tarot Card of Fate and Dissonance handle packs. Basic-attack while your SP recovers.'
  }
 },
 gypsy:{
  'dancer-wanderer':{
   name:'Gypsy Dance Support',fullBudget:true,ancestralFallback:true,rotationSkills:['gypsy_tarot','gypsy_card','ugly_dance','marionette_control','dance_of_vigour'],
   goals:[['performer_encore',10],['marionette_control',10],['performer_breath_control',10],['gypsy_tarot',10],['gypsy_card',10],['gypsy_arrow_vulcan',10]],
   prioritySkills:['performer_encore','marionette_control','performer_breath_control','gypsy_tarot','gypsy_card'],
   approach:'Use Marionette Control near your group. Curse packs with Tarot Card of Fate, and use Gypsy’s Kiss to stop one priority foe.'
  },
  'dancer-whip':{
   name:'Gypsy Whip Soloist',fullBudget:true,ancestralFallback:true,rotationSkills:['gypsy_arrow_vulcan','gypsy_card','slinging_arrow','ugly_dance'],
   goals:[['performer_encore',10],['gypsy_arrow_vulcan',10],['gypsy_card',10],['gypsy_tarot',10],['marionette_control',10]],
   approach:'Equip a whip for Arrow Vulcan. Use Gypsy’s Kiss to interrupt a priority target and follow with Arrow Vulcan. Use Ugly Dance on close packs and basic attacks if SP is low.'
  }
 },
 taekwon:{
  'taekwon-kick':{
   name:'Taekwon Party Kicks', fullBudget:true,
   goals:[['tk_kihop',5],['tk_kick',10],['tk_counter',7],['tk_roundhouse',10],['tk_flying',9],['tk_tornado',9]],
   approach:'Train Kihop early for party physical damage. Use Counter Kick on a dangerous target and Roundhouse when you need a stun.'
  },
  'tk-kicks':{
   name:'Taekwon Kick Rush', fullBudget:true,exactRotation:true,
   rotationSkills:['tk_counter','tk_kick','tk_roundhouse'],
   goals:[['tk_counter',7],['tk_kick',10],['tk_roundhouse',10],['tk_flying',9],['tk_tornado',10],['tk_kihop',4]],
   approach:'Counter Kick and Taekwon Kick give you a short single-target rotation. Roundhouse adds a second stun for tougher enemies.'
  },
  'tk-spin':{
   name:'Taekwon Pack Kicks', fullBudget:true,exactRotation:true,
   rotationSkills:['tk_tornado','tk_flying','tk_roundhouse'],
   goals:[['tk_tornado',10],['tk_flying',9],['tk_roundhouse',10],['tk_kick',10],['tk_counter',7],['tk_kihop',4]],
   approach:'Use Tornado and Flying Kick on groups. Roundhouse interrupts a remaining threat while area attacks recover.'
  }
 },
 champion:{
  get 'monk-combo'(){return {...this.combo,
   trainingFallback:{untilLearned:'chain_crush_combo',skills:['raging_trifecta','chain_combo']},
   approach:'Keep Asura as your finisher and use your Monk combos between bursts until you learn Chain Crush Combo. Then lead with Glacier Fist and follow with Chain Crush on the same target.'};},
  get 'sura-combo'(){return this.combo;},
  get 'monk-asura'(){return {...this.burst,
   trainingFallback:{untilLearned:'raging_palm_strike',skill:'investigate'},
   approach:'Use learned Investigate between bursts until Raging Palm Strike is ready. Use Zen before Raging Palm and save Asura for a durable target.'};},
  get 'sura-gates'(){return this.burst;},
  get 'sura-tank'(){return this.sustain;},
  combo:{
   name:'Champion Chain Fighter',fullBudget:true,rotationSkills:['asura_strike','glacier_fist','chain_crush_combo','raging_palm_strike','champion_zen'],
   goals:[['asura_strike',5],['chain_crush_combo',8],['fury',5],['champion_zen',8],['raging_palm_strike',8],['champion_steel_body',6],['champion_asura_mastery',6],['glacier_fist',4]],
   approach:'Land Glacier Fist, follow up on the same target with Chain Crush Combo, then use Raging Palm while the chain recovers.'
  },
  burst:{
   name:'Champion Spirit Striker',fullBudget:true,rotationSkills:['asura_strike','raging_palm_strike','champion_zen','fury'],
   goals:[['asura_strike',5],['fury',5],['raging_palm_strike',10],['champion_zen',8],['champion_asura_mastery',10],['chain_crush_combo',8],['glacier_fist',2]],
   approach:'Use Zen before Raging Palm. Save Asura for a durable target instead of spending it on routine farming kills.'
  },
  sustain:{
   name:'Champion Spirit Guard',fullBudget:true,exactRotation:true,rotationSkills:['asura_strike','raging_palm_strike','glacier_fist','heal','champion_zen','fury'],
   goals:[['asura_strike',5],['heal',5],['raging_palm_strike',8],['champion_zen',8],['champion_steel_body',10],['glacier_fist',4],['fury',5],['chain_crush_combo',2]],
   approach:'Use Steel Body to survive close combat and Heal to recover. Keep Asura Strike as your finisher, with lower burst than Spirit Striker.'
  }
 },
 guillotineCross:{
  get 'assassin-katar'(){return this.ripper;},
  get 'gc-ripper'(){return this.ripper;},
  get 'assassin-poison'(){return this.venom;},
  get 'gc-sustain'(){return this.venom;},
  get 'gc-wound'(){return this.counter;},
  ripper:{
   name:'Guillotine Cross Katar Ripper',fullBudget:true,ancestralFallback:true,gear:'Katar',gearWeaponKind:'Katar',
   rotationSkills:['cross_ripper_slasher','rolling_cutter','sonic_blow','gx_poisoning_weapon'],
   goals:[['rolling_cutter',5],['cross_ripper_slasher',5],['gx_poisoning_weapon',10],['gx_poison_smoke',10],['gx_weapon_blocking',10],['gx_counter_slash',7],['gc_dark_claw',5],['cross_impact',5],['gc_hallucination_walk',5],['dark_illusion',5]],
   approach:'Put Cross Ripper Slasher first in Auto Skills so it waits for a charge, then Rolling Cutter opens the combo. It deals more damage as counters build; counters last 10 seconds and are lost on movement or other skills. Neither skill works with daggers. Prepare Poisonous Smoke on the manual bar for packs.'
  },
  venom:{
   name:'Guillotine Cross Dual-Dagger Venom',fullBudget:true,ancestralFallback:true,gear:'Main-hand dagger and off-hand dagger (no shield)',gearWeaponKind:'Dagger',dualDaggers:true,
   rotationSkills:['gc_dark_claw','cross_impact','gx_poisoning_weapon','edp'],
   goals:[['gx_poisoning_weapon',10],['gx_poison_smoke',10],['gc_dark_claw',5],['cross_impact',5],['gx_weapon_blocking',10],['gx_counter_slash',10],['gc_hallucination_walk',5],['dark_illusion',5],['edp',5],['rolling_cutter',4]],
   approach:'The off-hand dagger adds half its weapon ATK, including refine and flat ATK rolls, to one combined hit. It does not add a second hit. Prepare Poisoning Weapon and use quick basic hits on unpoisoned enemies. Aim Poisonous Smoke at dense packs. Use the Katar Ripper build for Rolling Cutter instead.'
  },
  counter:{
   name:'Guillotine Cross Counter Blades',fullBudget:true,ancestralFallback:true,gear:'Dagger or Katar',
   rotationSkills:['gx_counter_slash','cross_impact','gx_weapon_blocking','gc_hallucination_walk'],
   goals:[['gx_weapon_blocking',10],['gx_counter_slash',10],['gc_hallucination_walk',5],['cross_impact',5],['gc_dark_claw',5],['gx_poisoning_weapon',10],['gx_poison_smoke',10],['dark_illusion',5],['rolling_cutter',5],['cross_ripper_slasher',3]],
   approach:'Block a close basic hit to open Counter Slash on that attacker. Use ordinary strikes while you wait for the block.'
  }
 },
 minstrel:{
  get 'bard-minstrel'(){return this.song;},
  get 'bard-arrows'(){return this.song;},
  get 'minstrel-echo'(){return this.resonance;},
  song:{
   name:'Minstrel Windmill Captain',fullBudget:true,ancestralFallback:true,gear:'Musical Instrument',gearWeaponKind:'Musical Instrument',
   rotationSkills:['severe_rainstorm','clown_arrow','windmill_rush','echo_song','song_of_mana'],
   goals:[['windmill_rush',10],['echo_song',10],['song_of_mana',10],['deep_sleep_lullaby',10],['severe_rainstorm',5],['metallic_sound',6],['reverberation',5],['great_echo',5]],
   approach:'Equip an instrument. Windmill Rush helps allies using basic attacks; Echo Song protects the front line. Switch to Song of Mana for a party that runs low on SP.'
  },
  resonance:{
   name:'Minstrel Resonance',fullBudget:true,ancestralFallback:true,gear:'Musical Instrument',gearWeaponKind:'Musical Instrument',
   rotationSkills:['reverberation','metallic_sound','great_echo','windmill_rush'],
   goals:[['reverberation',5],['metallic_sound',10],['deep_sleep_lullaby',10],['great_echo',5],['windmill_rush',10],['gloomy_day',5],['song_of_mana',10],['echo_song',10]],
   approach:'Use Reverberation against packs and Metallic Sound on a durable target. Windmill Rush supports a party that leans on basic attacks.'
  }
 },
 wanderer:{
  get 'dancer-wanderer'(){return this.symphony;},
  get 'wanderer-swing'(){return this.symphony;},
  get 'dancer-whip'(){return this.artillery;},
  symphony:{
   name:'Wanderer Spell Chorus',fullBudget:true,ancestralFallback:true,gear:'Whip',gearWeaponKind:'Whip',
   rotationSkills:['reverberation','gypsy_tarot','lover_symphony','moonlight_serenade'],
   goals:[['moonlight_serenade',10],['lover_symphony',10],['song_of_mana',10],['deep_sleep_lullaby',10],['great_echo',5],['gloomy_day',5],['reverberation',5],['metallic_sound',5],['swing_dance',5]],
   approach:'Equip a whip. Use Moonlight Serenade for a magic-heavy party and Lover Symphony against magical field-MVP warnings. Place Deep Sleep Lullaby from the manual hotbar.'
  },
  artillery:{
   name:'Wanderer Whip Soloist',fullBudget:true,ancestralFallback:true,gear:'Whip',gearWeaponKind:'Whip',
   rotationSkills:['gypsy_arrow_vulcan','reverberation','sorrow_dance','moonlight_serenade'],
   goals:[['reverberation',5],['metallic_sound',10],['sorrow_dance',5],['moonlight_serenade',10],['lover_symphony',10],['song_of_mana',10],['deep_sleep_lullaby',10],['swing_dance',5]],
   approach:'Use the inherited whip volley on one target. Reverberation and Sorrow Dance control groups.'
  }
 },
 warlock:{
  get 'wizard-control'(){return this['wl-frost-pair'];},
  'wl-tetra':path('Warlock Tetra Vortex',['wl_tetra_vortex','wl_crimson_rock','wl_soul_expansion'],
   {wl_soul_expansion:10,wl_crimson_rock:5,wl_tetra_vortex:10,wl_jack_frost:5,wl_frost_misty:5,chain_lightning:10,wl_hell_inferno:5,wl_earth_strain:5,comet:10,wl_summon_fire_ball:1,wl_summon_water_ball:1,wl_summon_lightning_ball:1,wl_summon_stone:1},
   'Keep Summon Fire Ball, Summon Water Ball, Summon Lightning Ball and Summon Stone on Auto-Buffs. Tetra Vortex waits for all four spheres, then consumes them. It hits a single high-level MVP hardest; the splash does not get that bonus. Use Crimson Rock or Soul Expansion between bursts.',{gearRole:'Magic',statStyle:'caster',prioritySkills:['wl_tetra_vortex','wl_crimson_rock','wl_soul_expansion']}),
  'wl-frost-pair':path('Warlock Frost Chain',['wl_frost_misty','wl_jack_frost','wl_soul_expansion','wl_summon_water_ball'],
   {wl_summon_water_ball:2,wl_frost_misty:5,wl_jack_frost:5,wl_soul_expansion:10,chain_lightning:10,wl_crimson_rock:5,wl_hell_inferno:5,wl_earth_strain:5,comet:10,wl_tetra_vortex:10,wl_summon_fire_ball:2,wl_summon_lightning_ball:2,wl_summon_stone:2},
   'Chill close groups with Frost Misty, then follow with Jack Frost. Soul Expansion gives you another option when the frost spells are cooling.',{gearRole:'Magic',statStyle:'caster'}),
  'wizard-storm':path('Warlock Storm Artillery',['comet','chain_lightning','wl_crimson_rock','wl_soul_expansion'],
   {comet:10,chain_lightning:10,wl_crimson_rock:5,wl_soul_expansion:10,wl_hell_inferno:5,wl_earth_strain:5,wl_frost_misty:5,wl_jack_frost:5,wl_tetra_vortex:10,wl_summon_fire_ball:2,wl_summon_water_ball:2,wl_summon_lightning_ball:2,wl_summon_stone:2},
   'Use Jupitel Thunder between Comets until Chain Lightning is ready. Then use Chain Lightning on durable targets and fill gaps with Crimson Rock or Soul Expansion.',{gearRole:'Magic',statStyle:'caster',trainingFallback:{untilLearned:'chain_lightning',skill:'jupitel_thunder'}})
 },
 kagerou:{
  get 'ninja-magic'(){return this['kagerou-ice'];}, get 'ninja-physical'(){return this['kagerou-blade'];},
  'kagerou-ice':path('Kagerou Frost Caster',['ninja_ice','ko_shadow_snare','nj_ice_spear','nj_wind_blade','ninja_sixteenth_night'],
   {ko_shadow_snare:10,ko_spell_form:10,ninja_ice:10,ninja_sixteenth_night:10,kagerou_shuriken:5,ko_kunai_explosion:10,ko_swirling_petal:10,ko_kunai_splash:10,nj_mastery:10,nj_ice_spear:10,nj_wind_blade:10,ninja_fire:10,ninja_lightning:10},
   'Freeze ordinary packs with Frost Weave and use the inherited elemental spells at range. Sixteenth Night shortens variable casting only.',{gearRole:'Magic',statStyle:'caster'}),
  'kagerou-blade':path('Kagerou Huuma and Kunai',['ko_swirling_petal','ko_kunai_explosion','ko_kunai_splash'],
   {ko_throwing_form:10,ko_shadow_snare:10,ko_swirling_petal:10,ko_kunai_explosion:10,ko_kunai_splash:10,kagerou_shuriken:5,ninja_sixteenth_night:10,nj_shuriken_training:10,ninja_shuriken:5,ninja_kunai:10,nj_huuma:5},
   'Equip Huuma Shuriken for Swirling Petal. Lead with Kunai Explosion at range and use Kunai Splash up close.',{gearWeaponKind:'Huuma Shuriken'})
 },
 oboro:{
  get 'ninja-magic'(){return this['oboro-illusion'];}, get 'ninja-physical'(){return this['oboro-blade'];},
  'oboro-illusion':path('Oboro Veil Caster',['oboro_dance','ko_shadow_snare','nj_ice_spear','nj_wind_blade','ninja_sixteenth_night'],
   {ko_shadow_snare:10,ko_spell_form:10,oboro_dance:10,ninja_sixteenth_night:10,ko_kunai_explosion:10,ko_swirling_petal:10,ko_kunai_splash:10,nj_mastery:10,nj_ice_spear:10,nj_wind_blade:10,ninja_fire:10,ninja_lightning:10},
   'Use Veil Dance to slow enemies near you and elemental spells at range. Sixteenth Night helps variable cast time.',{gearRole:'Magic',statStyle:'caster'}),
  'oboro-blade':path('Oboro Huuma and Kunai',['ko_swirling_petal','ko_kunai_explosion','ko_kunai_splash'],
   {ko_throwing_form:10,ko_shadow_snare:10,ko_swirling_petal:10,ko_kunai_explosion:10,ko_kunai_splash:10,oboro_dance:10,ninja_sixteenth_night:5,nj_shuriken_training:10,ninja_shuriken:5,ninja_kunai:10,nj_huuma:5},
   'Wear Huuma Shuriken for Swirling Petal and follow with a close Kunai Splash or ranged Kunai Explosion.',{gearWeaponKind:'Huuma Shuriken',prioritySkills:['ko_swirling_petal','ko_kunai_explosion','ko_kunai_splash','oboro_dance']})
 },
 mechanic:{
  get 'smith-forge'(){return this['mech-axe'];}, get 'mechanic-mado'(){return this['mech-mado'];},
  'mech-mado':path('Mechanic Madogear Artillery',['arm_cannon','cold_slower','mado_gear','mado_repair'],
   {mado_license:11,mado_gear:5,boost_knuckle:5,vulcan_arm:3,flame_launcher:3,cold_slower:3,arm_cannon:5,mado_repair:5,axe_mastery:10,axe_boomerang:5,axe_tornado:5,power_swing:10},
   'Activate Madogear before using its artillery. Keep learned Cart Termination until Cold Slower is ready; use Arm Cannon on groups and Repair for yourself.',{gearRole:'Physical',trainingFallback:{untilLearned:'cold_slower',skill:'cart_termination'}}),
  'mech-axe':path('Mechanic Axe Brawler',['axe_tornado','axe_boomerang','power_swing','maximum_power_thrust'],
   {axe_mastery:10,axe_boomerang:5,axe_tornado:5,power_swing:10,mado_license:11,mado_gear:5,boost_knuckle:5,vulcan_arm:3,flame_launcher:3,cold_slower:3,arm_cannon:5,mado_repair:5,maximum_power_thrust:10},
   'Wear an axe. Use Axe Tornado against close packs, Axe Boomerang at range, and Power Swing between them.',{gearWeaponKind:'One-Handed Axe'})
 },
 runeKnight:{
  'knight-spear':path('Rune Knight Hundred Spear',['hundred_spear','spiral_pierce','ignition_break','rk_enchant_blade'],
   {hundred_spear:10,ignition_break:5,rune_mastery:10,rk_enchant_blade:10,dragon_training:10,dragon_breath:10,rk_sonic_wave:10,rk_wind_cutter:5,spiral_pierce:5,brandish_spear:10},
   'Use Hundred Spear and inherited Spiral Pierce on priority targets and Ignition Break on nearby packs.',{gearWeaponKind:'One-Handed Spear'}),
  'knight-dragon':path('Rune Knight Dragon Breath',['dragon_breath','ignition_break','rk_sonic_wave'],
   {dragon_training:10,dragon_breath:10,ignition_break:5,rune_mastery:10,rk_enchant_blade:10,rk_sonic_wave:10,rk_wind_cutter:5,hundred_spear:10,bowling_bash:10},
   'Train the dragon line before relying on Dragon Breath in packs. Use Sonic Wave when a target is out of melee range.'),
  'rk-blade':path('Rune Knight Enchanted Blade',['rk_wind_cutter','rk_sonic_wave','ignition_break','rk_enchant_blade'],
   {rune_mastery:10,rk_enchant_blade:10,rk_sonic_wave:10,rk_wind_cutter:5,ignition_break:5,dragon_training:10,dragon_breath:10,hundred_spear:10,bowling_bash:10},
   'Keep Enchant Blade active to reward basic attacks. Wind Cutter and Sonic Wave give close and ranged options.',{gearWeaponKind:'Two-Handed Sword',gearRole:'Hybrid'})
 },
 sniper:{
  get 'ranger-warg'(){return this['sniper-falcon'];}, get 'ranger-arrowstorm'(){return this['sniper-auto'];}, get 'ranger-trapper'(){return this['sniper-traps'];},
  'sniper-auto':path('Sniper Focused Bow',['focused_arrow_strike','double_strafe','true_sight','sniper_mark'],
   {focused_arrow_strike:10,true_sight:10,wind_walk:10,falcon_assault:10,sniper_mark:10},
   'Mark a durable enemy and use Focused Arrow Strike before resuming Double Strafe. Keep True Sight active.',{gearWeaponKind:'Bow',prioritySkills:['focused_arrow_strike','sniper_mark','true_sight','wind_walk']}),
  'sniper-falcon':path('Sniper Falcon Strike',['falcon_assault','blitz_beat','focused_arrow_strike','true_sight'],
   {falcon_assault:10,focused_arrow_strike:10,true_sight:10,wind_walk:9,sniper_mark:10},
   'Use Falcon Assault on priority targets and Blitz Beat on nearby groups. Warg skills come at Ranger.',{gearWeaponKind:'Bow',prioritySkills:['falcon_assault','true_sight','wind_walk']}),
  'sniper-traps':path('Sniper Trap and Focus',['ankle_snare','claymore_trap','focused_arrow_strike','wind_walk'],
   {sniper_trap_calibration:10,wind_walk:10,focused_arrow_strike:10,true_sight:10,sniper_mark:10},
   'Calibrate your damage traps for packs. Use Focused Arrow Strike on priority targets.',{gearWeaponKind:'Bow',prioritySkills:['sniper_trap_calibration','wind_walk','focused_arrow_strike','true_sight','sniper_mark']})
 },
 ninja:{
  get 'ninja-physical'(){return this['ninja-shuriken'];}, get 'ninja-magic'(){return this['ninja-element'];},
  'ninja-shuriken':path('Ninja Throwing Weapons',['nj_huuma','ninja_kunai','ninja_shuriken'],
   {nj_shuriken_training:10,ninja_shuriken:10,ninja_kunai:10,nj_huuma:5,nj_mastery:10,ninja_kagebunshin:5},
   'Use thrown kunai and shuriken at range. Equip Huuma Shuriken for its group attack.',{gearWeaponKind:'Huuma Shuriken',prioritySkills:['ninja_kunai','nj_huuma','nj_mastery']}),
  'ninja-element':path('Ninja Elemental Arts',['nj_ice_spear','nj_wind_blade','ninja_fire','ninja_lightning'],
   {nj_mastery:9,nj_ice_spear:10,nj_wind_blade:10,ninja_fire:10,ninja_lightning:10},
   'Set the element that suits your hunt first. Ninja Mastery improves SP recovery.',{gearRole:'Magic',statStyle:'caster',prioritySkills:['nj_mastery']})
 },
 gunslinger:{
  get 'gunslinger-rifle'(){return this['gun-rifle'];},
  'gunslinger-gatling':path('Gunslinger Gatling Basics',['gunslinger_pistol'],
   {gun_coin:10,gunslinger_pistol:10,gun_tracking:5,gun_piercing_shot:5,gun_chain_action:10,gunslinger_rapid:5,gunslinger_desperado:1,gun_dust:4},
   'Use basic fire and Single Action. Round Trip comes at Rebellion.',{gearWeaponKind:'Gatling Gun'}),
  'gunslinger-grenade':path('Gunslinger Grenade Basics',['gunslinger_pistol'],
   {gunslinger_pistol:10,gun_coin:10,gun_tracking:5,gun_piercing_shot:1,gun_dust:10,gun_fullbuster:5,gun_chain_action:3,gunslinger_rapid:5,gunslinger_desperado:1},
   'Use the launcher’s basic fire and Single Action. Crimson Marker and Dragon Tail come at Rebellion.',{gearWeaponKind:'Grenade Launcher'}),
  'gun-pistol':path('Gunslinger Revolver',['gunslinger_desperado','gunslinger_rapid','gunslinger_pistol'],
   {gun_chain_action:10,gunslinger_rapid:10,gunslinger_desperado:10,gunslinger_pistol:10,gun_coin:4,gun_tracking:5,gun_piercing_shot:1},
   'Use a revolver for Desperado on close groups and Rapid Shower on one target.',{gearWeaponKind:'Revolver'}),
  'gun-rifle':path('Gunslinger Rifle',['gun_piercing_shot','gun_tracking','gunslinger_pistol'],
   {gunslinger_pistol:10,gun_tracking:5,gun_piercing_shot:5,gun_coin:10,gun_chain_action:10,gunslinger_rapid:5,gunslinger_desperado:1,gun_dust:4},
   'Use Tracking to blind one enemy and Piercing Shot against armored enemies.',{gearWeaponKind:'Rifle'}),
  'gun-shotgun':path('Gunslinger Shotgun',['gun_fullbuster','gun_dust','gunslinger_pistol'],
   {gunslinger_pistol:10,gun_dust:10,gun_fullbuster:5,gun_coin:10,gun_tracking:5,gun_piercing_shot:1,gun_chain_action:3,gunslinger_rapid:5,gunslinger_desperado:1},
   'Use Full Buster against a priority enemy and Dust to knock back an ordinary foe.',{gearWeaponKind:'Shotgun'})
 },
 rogue:{
  'rogue-bow':path('Rogue Bow Harrier',['rogue_double_strafe','raid'],
   {rogue_double_strafe:10,rogue_bowcraft:10,raid:10,strip_armor:5,tunnel_drive:5,steal_coin:7,back_stab:3},
   'Use a bow to land two quick arrows from range. Raid handles nearby groups. Three Back Stab ranks unlock later dagger and parry options; Triangle Shot comes at Stalker.',{gearWeaponKind:'Bow',stats:'DEX and AGI'}),
  'rogue-copy':path('Rogue Ambusher',['back_stab','raid','envenom'],
   {back_stab:10,rogue_ambushcraft:10,raid:10,tunnel_drive:5,strip_armor:5,steal_coin:10},
   'Strike a priority target with Back Stab and use Raid on close groups. Train Ambush Tactics to strengthen your dagger attacks.',{gearWeaponKind:'Dagger'}),
  'rogue-control':path('Rogue Disruptor',['raid','strip_armor','sand_attack'],
   {raid:10,strip_armor:5,rogue_ambushcraft:10,back_stab:10,tunnel_drive:5,steal_coin:10},
   'Use Raid on close groups and reserve Sand Attack for single-target blindness.',{gearWeaponKind:'Dagger'})
 },
 assassinCross:{
  'assassin-katar':path('Assassin Cross Katar Sweep',['meteor_assault_cross','sonic_blow','edp'],
   {meteor_assault_cross:10,ac_katar_technique:10,edp:5,soul_destroyer:10,ac_venom_edge:7,ac_venom_splasher:8},
   'Use Katar Technique with Sonic Blow on priority targets and Meteor Assault on packs. Enchant Deadly Poison supports physical attacks.',{gearWeaponKind:'Katar',stats:'STR and AGI'}),
  'assassin-poison':path('Assassin Cross Soul Blade',['ac_venom_splasher','ac_venom_edge','soul_destroyer','meteor_assault_cross','edp'],
   {soul_destroyer:10,ac_dagger_technique:10,edp:5,meteor_assault_cross:10,ac_venom_splasher:8,ac_venom_edge:7},
   'Use Venom Edge to set up Venom Splasher and Soul Destroyer to finish priority targets. Dual-dagger specialization comes at Guillotine Cross.',{gearWeaponKind:'Dagger',stats:'STR and AGI'})
 },
 bard:{
  'bard-minstrel':path('Bard Party Music',['apple_of_idun','dissonance','song_of_bravery'],
   {song_of_bravery:10,apple_of_idun:10,musical_lesson:10,dissonance:10,arrow_vulcan:10},
   'Play Song of Bravery for physical attackers and use Apple of Idun when nearby allies are hurt.',{gearWeaponKind:'Musical Instrument',gearRole:'Support'}),
  'bard-arrows':path('Bard Arrow Virtuoso',['arrow_vulcan','dissonance','song_of_bravery'],
   {arrow_vulcan:10,musical_lesson:10,dissonance:10,song_of_bravery:10,apple_of_idun:10},
   'Use Arrow Vulcan on a priority target, Dissonance on close groups, and Song of Bravery between pulls.',{gearWeaponKind:'Musical Instrument'})
 },
 dancer:{
  'dancer-wanderer':path('Dancer Party Rhythm',['ugly_dance','dance_of_vigour','focus_deadly'],
   {dance_of_vigour:10,focus_deadly:10,dance_lesson:10,ugly_dance:10,slinging_arrow:10},
   'Stay near the frontline: Dance of Vigour boosts attack, Focus Deadly boosts basic criticals, and Ugly Dance controls close packs.',{gearWeaponKind:'Whip',gearRole:'Support'}),
  'dancer-whip':path('Dancer Whip Harrier',['slinging_arrow','ugly_dance','dance_of_vigour'],
   {slinging_arrow:10,ugly_dance:10,dance_lesson:10,dance_of_vigour:10,focus_deadly:10},
   'Use Slinging Arrow to blind a priority target and Ugly Dance to damage close groups.',{gearWeaponKind:'Whip',stats:'DEX and AGI'})
 },
 soulLinker:{
  get 'soul-linker-support'(){return this['sl-link'];},
  get 'soul-linker-spirit'(){return this['sl-strike'];},
  'sl-link':path('Soul Linker Guardian',['sl_eske','sl_kaahi','soul_link'],
   {soul_link:5,sl_kaahi:7,sl_guardian_spirit:10,sl_eske:10,sl_kaina:10,sl_estun:7,sl_esma:10},
   'Keep Kaahi active for recovery against ordinary attacks, and Soul Link for party support.',{gearRole:'Support',statStyle:'caster',prioritySkills:['soul_link','sl_kaahi','sl_guardian_spirit','sl_eske','sl_kaina']}),
  'sl-strike':path('Soul Linker Spirit Caster',['sl_esma','sl_estun','sl_eske','sl_kaina'],
   {sl_kaina:10,sl_estun:7,sl_esma:10,sl_projection:10,sl_eske:10,soul_link:5,sl_kaahi:7},
   'Land Estun then spend its opening on Esma. Use Eske while the combo is unavailable.',{gearRole:'Magic',statStyle:'caster',prioritySkills:['sl_kaina','sl_estun','sl_esma','sl_projection','sl_eske']})
 },
 crusader:{
  'crusader-shield':path('Crusader Shield Guardian',['shield_charge','provoke','heal_crusader','divine_protection_crusader'],
   {shield_charge:5,faith:10,smite:6,heal_crusader:10,divine_protection_crusader:10,grand_cross:10},
   'Use Provoke to draw an enemy off allies, then Shield Charge and Heal. Grand Cross is an alternate skill for close packs.',{gear:'One-handed weapon and shield',stats:'VIT and STR',gearRole:'Tank',prioritySkills:['shield_charge','faith','smite']}),
  'crusader-spear':path('Crusader Holy Vanguard',['grand_cross','smite','heal_crusader'],
   {faith:10,smite:10,grand_cross:10,heal_crusader:10,divine_protection_crusader:10,shield_charge:5},
   'Train Faith and Smite before Grand Cross. Use Grand Cross on tight packs and Smite against one enemy.',{gear:'One-handed sword with MATK',gearRole:'Magic',stats:'INT, then VIT',prioritySkills:['shield_charge','faith','smite']})
 },
 monk:{
  get 'sura-gates'(){return this['monk-asura'];},
  get 'sura-tank'(){return this['monk-asura'];},
  get 'sura-combo'(){return this['monk-combo'];},
  'monk-combo':path('Monk Combo Brawler',['raging_trifecta','chain_combo','investigate'],
   {iron_fists:10,raging_trifecta:10,chain_combo:5,investigate:10,monk_finger_offensive:5,dodge:10,heal:10,blessing:10},
   'Land Trifecta, then use Chain Combo on that same enemy within five seconds. Put Chain Combo before Trifecta in Auto Skills so it can follow up; other skills cancel the opening. Investigate is a separate strike.',{gear:'Knuckle or mace',stats:'STR and AGI'}),
  'monk-asura':path('Monk Iron Fist',['investigate','monk_finger_offensive','heal','blessing'],
   {investigate:10,monk_finger_offensive:5,dodge:10,iron_fists:10,chain_combo:5,raging_trifecta:10,heal:10,blessing:10},
   'Train Dodge and Iron Fists, use Investigate up close or Finger Offensive when out of melee range, and keep Heal for emergencies. Asura Strike comes at Champion.',{gear:'Knuckle or mace',stats:'STR and VIT'})
 },
 sage:{
  'sage-elemental':path('Sage Elemental Control',['magnetic_earth','spell_breaker','cold_bolt','lightning_bolt'],
   {advanced_book:10,spell_breaker:10,magnetic_earth:10,dispell:10,sage_ley_focus:10},
   'Slow close groups with Magnetic Earth and follow with Spell Breaker. Use your Mage bolts against enemies at range.',{gearRole:'Magic',statStyle:'caster',prioritySkills:['advanced_book','spell_breaker','magnetic_earth','dispell','sage_ley_focus']}),
  'sage-enchanter':path('Sage Field Enchanter',['magnetic_earth','dispell','endow_blade','fire_bolt'],
   {endow_blade:10,magnetic_earth:10,dispell:10,advanced_book:10,cast_cancel:5,spell_breaker:5},
   'Use Endow Blade to support nearby physical attackers and Magnetic Earth to slow close groups. Keep Fire Bolt for targets outside the cluster.',{gearRole:'Support',statStyle:'caster',prioritySkills:['endow_blade','magnetic_earth','dispell','advanced_book','cast_cancel','spell_breaker']})
 },
 professor:{
  'sage-elemental':path('Professor Spirit Caster',['soul_change','spell_breaker','magnetic_earth','lightning_bolt','professor_spirit_ward'],
   {soul_change:10,professor_bolt_study:10,professor_spirit_ward:10,professor_spirit_transfer:10,double_casting:5,professor_reach:5},
   'Use Elemental Study to strengthen your bolts and Soul Change. Keep Spirit Ward up while fighting near a pack.',{gearRole:'Magic',statStyle:'caster'}),
  'sage-enchanter':path('Professor Enchanter',['professor_spirit_transfer','magnetic_earth','endow_blade','fire_bolt','professor_spirit_ward'],
   {professor_spirit_transfer:10,professor_reach:10,professor_spirit_ward:10,soul_change:10,double_casting:5,professor_bolt_study:5},
   'Stay near the frontline so Endow Blade reaches the party. Save your SP to refill an ally with Spirit Transfer, and use Magnetic Earth for control.',{gearRole:'Support',statStyle:'caster',prioritySkills:['professor_spirit_transfer','professor_reach','professor_spirit_ward']})
 },
 blacksmith:{
  'smith-forge':{
   name:'Blacksmith Hammer Fighter',fullBudget:true,exactRotation:true,gearRole:'Physical',stats:'STR and VIT',
   rotationSkills:['hammer_fall','smith_hammer','power_thrust','weapon_perfection'],
   goals:[['weaponry_research',10],['smith_hammer',10],['hammer_fall',10],['power_thrust',10],['weapon_perfection',5],['adrenaline_rush',5]],
   approach:'Clear close packs with Hammer Fall and spend fewer points on support buffs if you want to prioritize the weapon skills first.'
  },
  'mechanic-mado':{
   name:'Blacksmith Cart Fighter',fullBudget:true,exactRotation:true,gearRole:'Physical',stats:'STR and AGI',
   rotationSkills:['cart_revolution','hammer_fall','adrenaline_rush','power_thrust'],
   goals:[['hammer_fall',10],['power_thrust',10],['adrenaline_rush',5],['weapon_perfection',5],['weaponry_research',10],['smith_hammer',10]],
   approach:'Use the inherited Cart Revolution on close packs and supplement it with Hammer Fall. Mado Gear is a Mechanic skill.'
  }
 },
 highPriest:{
  'priest-support':{
   name:'High Priest Field Healer',fullBudget:true,ancestralFallback:true,exactRotation:true,gearRole:'Support',statStyle:'caster',
   rotationSkills:['hp_benediction','high_sanctuary','heal','resurrection','assumptio'],
   goals:[['hp_benediction',10],['high_sanctuary',10],['assumptio',10],['meditatio',10],['hp_mercy',10],['resurrection',1]],
   prioritySkills:['hp_benediction','high_sanctuary','assumptio','meditatio','hp_mercy'],
   approach:'Keep Assumptio up for protection. Use Benediction to rescue one ally, High Sanctuary for the party, and Resurrection for a fallen teammate.'
  },
  'priest-exorcist':{
   name:'High Priest Exorcist',fullBudget:true,ancestralFallback:true,exactRotation:true,gearRole:'Magic',statStyle:'caster',
   rotationSkills:['hp_holy_judgement','magnus_exorcismus','lex_divina','high_sanctuary','blessing_priest'],
   goals:[['hp_holy_judgement',10],['meditatio',10],['high_sanctuary',10],['assumptio',10],['hp_benediction',10]],
   prioritySkills:['hp_holy_judgement','meditatio','high_sanctuary','assumptio','hp_benediction'],
   approach:'Cast Holy Judgement on a priority enemy and Magnus on groups. Keep High Sanctuary for a wounded party.'
  }
 },
 lordKnight:{
  'knight-spear':{
   name:'Lord Knight Spiral Spear',fullBudget:true,ancestralFallback:true,exactRotation:true,gearWeaponKind:'One-Handed Spear',stats:'STR and VIT',
   rotationSkills:['spiral_pierce','brandish_spear','joint_beat','concentration_knight'],
   goals:[['spiral_pierce',10],['lk_spear_form',10],['joint_beat',10],['concentration_knight',10],['head_crush',10],['parry',10],['berserk',1]],
   prioritySkills:['spiral_pierce','lk_spear_form','joint_beat','concentration_knight','head_crush'],
   approach:'Spiral Form strengthens Spiral Pierce against priority targets and Brandish Spear against packs. Use Joint Beat to slow a close enemy.'
  },
  'knight-dragon':{
   name:'Lord Knight Parry Blade',fullBudget:true,ancestralFallback:true,exactRotation:true,gearWeaponKind:'Two-Handed Sword',stats:'STR and AGI',
   rotationSkills:['bowling_bash','head_crush','joint_beat','parry','berserk'],
   goals:[['parry',10],['lk_iron_guard',10],['head_crush',10],['joint_beat',10],['concentration_knight',10],['berserk',1]],
   prioritySkills:['parry','lk_iron_guard','head_crush','joint_beat','concentration_knight','berserk'],
   approach:'Wield a two-handed sword to gain Iron Guard. Use Bowling Bash on packs and alternate Head Crush and Joint Beat on tougher targets. Dragon Breath still belongs to Rune Knight.'
  }
 },
 mage:{
  'mage-bolts':{
   name:'Mage Elemental Bolts',fullBudget:true,exactRotation:true,gearRole:'Magic',statStyle:'caster',
   rotationSkills:['fire_bolt','cold_bolt','lightning_bolt'],
   goals:[['lightning_bolt',5],['fire_ball',5],['stone_spike',5],['soul_strike',5],['frost_diver',1],['fire_bolt',10],['cold_bolt',10],['increase_sp_recovery',5]],
   prioritySkills:['frost_diver','fire_ball','lightning_bolt','cold_bolt','fire_bolt','stone_spike','soul_strike'],
   approach:'Train the three elemental bolts. Set the best element for your hunt first in Auto Skills; invest in SP Recovery for longer fights.'
  },
  'mage-control':{
   name:'Mage Frost Control',fullBudget:true,exactRotation:true,gearRole:'Magic',statStyle:'caster',
   rotationSkills:['frost_diver','fire_wall','lightning_bolt','cold_bolt'],
   goals:[['frost_diver',10],['fire_wall',10],['lightning_bolt',5],['fire_ball',5],['stone_spike',5],['soul_strike',1],['cold_bolt',5],['fire_bolt',4],['increase_sp_recovery',1]],
   prioritySkills:['frost_diver','fire_ball','fire_wall','lightning_bolt','cold_bolt','fire_bolt','stone_spike','soul_strike'],
   approach:'Use Frost Diver on a priority target, then keep close enemies in check with Fire Wall. Save a ranged bolt for open targets.'
  }
 },
 wizard:{
  'wizard-storm':{
   name:'Wizard Elemental Storm',fullBudget:true,exactRotation:true,gearRole:'Magic',statStyle:'caster',
   rotationSkills:['storm_gust','lord_of_vermilion','meteor_storm','jupitel_thunder'],
   goals:[['spell_mastery',10],['storm_gust',10],['lord_of_vermilion',10],['meteor_storm',10],['jupitel_thunder',10],['frost_nova',10]],
   approach:'Lead with wide storms on packs. Use Jupitel Thunder as a single-target stun while the storms recharge.'
  },
  'wizard-control':{
   name:'Wizard Frost and Lightning',fullBudget:true,exactRotation:true,gearRole:'Magic',statStyle:'caster',
   rotationSkills:['jupitel_thunder','frost_nova','storm_gust'],
   goals:[['jupitel_thunder',10],['frost_nova',10],['storm_gust',10],['spell_mastery',10],['lord_of_vermilion',10],['meteor_storm',10]],
   approach:'Use Jupitel Thunder on one target. Frost Nova controls nearby threats and Storm Gust covers a larger group.'
  }
 },
 highWizard:{
  'wizard-storm':{
   name:'High Wizard Amplified Storm',fullBudget:true,ancestralFallback:true,exactRotation:true,gearRole:'Magic',statStyle:'caster',
   rotationSkills:['hw_gravity_field','storm_gust','lord_of_vermilion','meteor_storm','mystical_amplification'],
   trainingFallback:{untilLearned:'hw_gravity_field',skill:'jupitel_thunder'},
   goals:[['hw_gravity_field',10],['mystical_amplification',10],['amplify_magic_power',10],['hw_stormcraft',10],['napalm_vulcan',10],['hw_stave_crasher',10]],
   prioritySkills:['hw_gravity_field','mystical_amplification','amplify_magic_power','hw_stormcraft','napalm_vulcan'],
   approach:'Until you learn Gravity Field, use Jupitel Thunder between storms. Then open on packs with Gravity Field and amplify your magic when needed.'
  },
  'wizard-control':{
   name:'High Wizard Ghost Control',fullBudget:true,ancestralFallback:true,exactRotation:true,gearRole:'Magic',statStyle:'caster',
   rotationSkills:['napalm_vulcan','hw_stave_crasher','jupitel_thunder','frost_nova','mystical_amplification'],
   goals:[['napalm_vulcan',10],['hw_stave_crasher',10],['amplify_magic_power',10],['mystical_amplification',10],['hw_gravity_field',10],['hw_stormcraft',10]],
   prioritySkills:['napalm_vulcan','hw_stave_crasher','amplify_magic_power','mystical_amplification','hw_gravity_field'],
   approach:'Use Napalm Vulcan on close packs and Stave Crasher on priority targets at range. Keep a Wizard control spell for enemies that resist Ghost.'
  }
 },
 knight:{
  'knight-spear':{
   name:'Knight Spear Vanguard',fullBudget:true,exactRotation:true,gear:'Spear',gearWeaponKind:'One-Handed Spear',stats:'STR and VIT',
   rotationSkills:['brandish_spear','pierce','spear_stab'],
   goals:[['spear_mastery',10],['pierce',10],['spear_stab',10],['riding',1],['brandish_spear',10],['counter_attack',3],['two_hand_quicken',5],['bowling_bash',1]],
   approach:'Use Pierce on a priority target and Brandish Spear against packs. Bowling Bash is a separate sword path.'
  },
  'knight-dragon':{
   name:'Knight Bowling Bash',fullBudget:true,exactRotation:true,gear:'Two-handed sword',gearWeaponKind:'Two-Handed Sword',stats:'STR and AGI',
   rotationSkills:['bowling_bash','counter_attack','bash'],
   goals:[['two_hand_quicken',10],['counter_attack',5],['bowling_bash',10],['spear_mastery',10],['pierce',8],['riding',1],['spear_stab',5],['brandish_spear',1]],
   approach:'Start with Two-Hand Quicken and Counter Attack training, then use Bowling Bash against close packs. Dragon skills come later as a Rune Knight.'
  }
 },
 assassin:{
  'assassin-katar':{
   name:'Assassin Katar Burst',fullBudget:true,exactRotation:true,gearWeaponKind:'Katar',stats:'STR and AGI, then LUK',
   rotationSkills:['sonic_blow','grimtooth','enchant_poison'],
   goals:[['katar_mastery',10],['sonic_blow',10],['grimtooth',10],['enchant_poison',10],['meteor_assault',9],['cloaking',1]],
   approach:'Use a katar for Sonic Blow and follow with Grimtooth when several enemies are nearby. Katar Mastery supports basic attacks.'
  },
  'assassin-poison':{
   name:'Assassin Dagger Poison',fullBudget:true,exactRotation:true,gearWeaponKind:'Dagger',stats:'AGI and STR',
   rotationSkills:['envenom','meteor_assault','enchant_poison'],
   goals:[['enchant_poison',10],['meteor_assault',10],['cloaking',10],['sonic_blow',10],['grimtooth',9],['katar_mastery',1]],
   approach:'Use dagger basics between Envenom and Meteor Assault. Katar skills are an alternate training path, not part of this rotation.'
  }
 },
 hunter:{
  get 'ranger-warg'(){return this['sniper-falcon'];},
  get 'ranger-arrowstorm'(){return this['sniper-auto'];},
  get 'ranger-trapper'(){return this['sniper-traps'];},
  'sniper-falcon':{
   name:'Hunter Falconer',fullBudget:true,exactRotation:true,gearWeaponKind:'Bow',stats:'DEX and LUK',
   rotationSkills:['blitz_beat','double_strafe','arrow_repel'],
   goals:[['falconry_mastery',1],['blitz_beat',10],['steel_crow',10],['beast_bane',10],['arrow_repel',5],['ankle_snare',5],['land_mine',5],['claymore_trap',3],['skid_trap',1]],
   approach:'Train Falconry and use Blitz Beat against packs. Steel Crow improves the falcon’s damage; Warg comes at Ranger.'
  },
  'sniper-auto':{
   name:'Hunter Bow Volley',fullBudget:true,exactRotation:true,gearWeaponKind:'Bow',stats:'DEX and AGI',
   rotationSkills:['arrow_shower','double_strafe','arrow_repel'],
   goals:[['beast_bane',10],['arrow_repel',5],['falconry_mastery',1],['blitz_beat',10],['steel_crow',10],['ankle_snare',5],['land_mine',5],['claymore_trap',3],['skid_trap',1]],
   approach:'Use inherited Archer arrows for damage and Arrow Repel for spacing. Train Beast Bane before expanding into falcon or trap skills.'
  },
  'sniper-traps':{
   name:'Hunter Trap Control',fullBudget:true,exactRotation:true,gearWeaponKind:'Bow',stats:'DEX and INT',
   rotationSkills:['ankle_snare','claymore_trap','land_mine','double_strafe'],
   goals:[['ankle_snare',5],['land_mine',5],['claymore_trap',5],['skid_trap',5],['arrow_repel',5],['beast_bane',10],['falconry_mastery',1],['blitz_beat',10],['steel_crow',4]],
   approach:'Use Ankle Snare to pin targets and trap attacks on packs. Double Strafe is your fallback when the hunt spreads out.'
  }
 },
 alchemist:{
  'alchemist-homunculus':{
   name:'Alchemist Flora Support',fullBudget:true,ancestralFallback:true,exactRotation:true,gearRole:'Support',
   rotationSkills:['potion_pitcher','summon_flora','acid_terror'],
   goals:[['learning_potion',10],['potion_pitcher',10],['al_potion_craft',10],['summon_flora',5],['acid_terror',10],['demonstration',10]],
   prioritySkills:['learning_potion','potion_pitcher','al_potion_craft','summon_flora','acid_terror'],
   approach:'Summon Flora for damage and train Restorative Formula to get more healing from Potion Pitcher.'
  },
  'genetic-cart':{
   name:'Alchemist Field Chemist',fullBudget:true,ancestralFallback:true,exactRotation:true,gearRole:'Hybrid',
   rotationSkills:['demonstration','acid_terror','potion_pitcher'],
   goals:[['acid_terror',10],['demonstration',10],['al_acid_craft',10],['learning_potion',10],['potion_pitcher',8],['summon_flora',2]],
   prioritySkills:['acid_terror','demonstration','al_acid_craft','learning_potion','potion_pitcher','summon_flora'],
   approach:'Use Demonstration and Acid Terror to damage monsters, with Potion Pitcher for recovery. Cart Cannon unlocks at Genetic, not Alchemist.'
  }
 },
 swordsman:{
  'swordsman-vanguard':{
   name:'Swordsman Vanguard',fullBudget:true,exactRotation:true,gear:'One-handed sword',stats:'STR and AGI',
   rotationSkills:['bash','magnum_break','endure'],
   goals:[['bash',10],['sword_mastery',10],['magnum_break',10],['provoke',10],['endure',9],['sm_bash_guard',1]],
   prioritySkills:['bash'],
   approach:'Use Bash on one enemy and Magnum Break when several are close. Invest in Sword Mastery for steady basic attacks.'
  },
  'swordsman-guard':{
   name:'Swordsman Guard',fullBudget:true,exactRotation:true,gear:'One-handed sword and shield',stats:'VIT and STR',
   rotationSkills:['provoke','sm_bash_guard','bash','endure'],
   goals:[['provoke',10],['sm_bash_guard',5],['endure',10],['bash',10],['sword_mastery',10],['magnum_break',5]],
   prioritySkills:['bash','provoke'],
   approach:'Provoke a priority enemy when protecting allies. Use the shield strike up close, then Bash between openings.'
  }
 },
 thief:{
  'thief-assassin':{
   name:'Thief Dagger Venom',fullBudget:true,exactRotation:true,gearWeaponKind:'Dagger',stats:'STR and AGI',
   rotationSkills:['envenom','sand_attack'],
   goals:[['double_attack',10],['envenom',10],['hiding',10],['sand_attack',10],['detoxify',1],['steal',8],['th_throw_stone',1]],
   approach:'Use a dagger and basic attacks for Double Attack. Envenom leaves damage over time; Sand Attack can blind a target.'
  },
  'thief-trickster':{
   name:'Thief Disruptor',fullBudget:true,exactRotation:true,gearWeaponKind:'Dagger',stats:'AGI and DEX',
   rotationSkills:['sand_attack','th_throw_stone','envenom'],
   goals:[['sand_attack',10],['th_throw_stone',7],['steal',10],['hiding',10],['double_attack',7],['detoxify',1],['envenom',5]],
   approach:'Use Sand Attack and Throw Stone to disrupt enemies. Save Hiding and Steal for manual use when needed.'
  }
 },
 archer:{
  'archer-volley':{
   name:'Archer Volley',fullBudget:true,exactRotation:true,gearWeaponKind:'Bow',stats:'DEX and AGI',
   rotationSkills:['arrow_shower','double_strafe','improve_concentration'],
   goals:[['double_strafe',10],['arrow_shower',10],['improve_concentration',10],['owls_eye',10],['vultures_eye',8],['charge_arrow',1],['ac_owl',1]],
   approach:'Use Arrow Shower on nearby groups and Double Strafe on one target. Improve Concentration supports your shots.'
  },
  'archer-trapper':{
   name:'Archer Spacing',fullBudget:true,exactRotation:true,gearWeaponKind:'Bow',stats:'DEX and AGI',
   rotationSkills:['charge_arrow','double_strafe','improve_concentration'],
   goals:[['charge_arrow',1],['vultures_eye',10],['owls_eye',10],['double_strafe',10],['improve_concentration',10],['ac_owl',5],['arrow_shower',4]],
   approach:'Keep a clear lane and use Charge Arrow when enemies close in. Train real trap skills after becoming a Hunter; they are not in the Archer tree.'
  }
 },
 priest:{
  'priest-support':{
   name:'Priest Field Support',fullBudget:true,exactRotation:true,statStyle:'caster',gearRole:'Support',
   rotationSkills:['heal','sanctuary','resurrection','kyrie_eleison','blessing_priest','increase_agi'],
   goals:[['sanctuary',10],['kyrie_eleison',10],['blessing_priest',10],['increase_agi',10],['resurrection',1],['lex_divina',5],['magnus_exorcismus',1]],
   prioritySkills:['sanctuary','kyrie_eleison','blessing_priest','increase_agi','resurrection'],
   approach:'Prioritize Sanctuary, Kyrie, Blessing, Agility and Resurrection for the party. One rank of Magnus is retained as an Archbishop Adoramus prerequisite; choose the Exorcist build for Holy damage.'
  },
  'priest-exorcist':{
   name:'Priest Holy Exorcist',fullBudget:true,exactRotation:true,statStyle:'caster',gearRole:'Magic',
   rotationSkills:['magnus_exorcismus','lex_divina','sanctuary','blessing_priest'],
   goals:[['lex_divina',10],['magnus_exorcismus',10],['aspen',1],['sanctuary',10],['blessing_priest',10],['resurrection',1],['kyrie_eleison',8]],
   prioritySkills:['lex_divina','magnus_exorcismus','aspen'],
   approach:'Use Lex Divina against a priority enemy and Magnus Exorcismus on packs. Invest in Sanctuary as a recovery option.'
  },
  'priest-mace-battle':{
   name:'Priest Mace Fighter',fullBudget:true,exactRotation:true,gearWeaponKind:'Mace',gearRole:'Hybrid',
   rotationSkills:['heal','aspen','blessing_priest','increase_agi'],
   goals:[['aspen',5],['mace_mastery',10],['blessing_priest',10],['increase_agi',10],['resurrection',1],['kyrie_eleison',5],['sanctuary',3],['lex_divina',5],['magnus_exorcismus',1]],
   prioritySkills:['aspen','mace_mastery','blessing_priest','increase_agi'],
   approach:'Fight up close with a mace and use Aspersio. Keep Heal for emergencies rather than filling the rotation with Holy spells.'
  }
 },
 royalGuard:{
  get 'crusader-shield'(){return this['rg-bastion'];},
  get 'crusader-spear'(){return this['rg-lancer'];},
  'rg-bastion':{
   name:'Royal Guard Prestige Shield',fullBudget:true,ancestralFallback:true,exactRotation:true,gear:'One-handed weapon and shield',stats:'VIT and STR',gearRole:'Tank',
   rotationSkills:['rg_shield_press','earth_drive','devotion','rg_prestige','rg_piety'],
   goals:[['rg_shield_discipline',10],['shield_spell',5],['rg_shield_press',10],['earth_drive',5],['rg_prestige',5],['rg_piety',7],['rg_pinpoint_attack',8],['rg_banishing_point',10],['rg_overbrand',5],['rg_cannon_spear',5],['devotion',10]],
   approach:'Use Prestige against regular pressure, Shield Press up close, and Devotion on an ally. Piety is a manual ward against magical field-MVP warnings.'
  },
  'rg-lancer':{
   name:'Royal Guard Lancer',fullBudget:true,ancestralFallback:true,exactRotation:true,gear:'Spear',stats:'STR and DEX',gearWeaponKind:'One-Handed Spear',
   rotationSkills:['rg_cannon_spear','rg_overbrand','rg_banishing_point','rg_pinpoint_attack'],
   goals:[['rg_lance_discipline',10],['rg_banishing_point',10],['rg_cannon_spear',5],['rg_overbrand',5],['shield_spell',5],['rg_shield_press',10],['earth_drive',5],['rg_prestige',5],['rg_piety',7],['rg_pinpoint_attack',8]],
   approach:'Line up Cannon Spear on multiple enemies. Use Overbrand on close packs and Banishing Point on distant targets. Shield training is for an alternate loadout.'
  }
 },
 archBishop:{
  get 'priest-support'(){return this['ab-covenant'];},
  get 'priest-exorcist'(){return this['ab-exorcist'];},
  'ab-covenant':{
   name:'Arch Bishop Covenant',fullBudget:true,ancestralFallback:true,exactRotation:true,gearRole:'Support',statStyle:'caster',
   rotationSkills:['highness_heal','coluceo_heal','ab_renovatio','epiclesis','praefatio','ab_oratio'],
   goals:[['coluceo_heal',10],['highness_heal',10],['praefatio',10],['ab_renovatio',5],['epiclesis',5],['judex',10],['adoramus',10],['duple_light',5],['basilica',1],['ab_oratio',3]],
   approach:'Protect allies with Praefatio, heal groups with Coluceo and use Highness for an emergency. Renovatio follows one wounded ally. Epiclesis is strongest when allies can hold position.'
  },
  'ab-duple':{
   name:'Arch Bishop Duple Battle Priest',fullBudget:true,ancestralFallback:true,exactRotation:true,gearWeaponKind:'Mace',gearRole:'Hybrid',stats:'STR and AGI; INT for healing',
   rotationSkills:['highness_heal','ab_renovatio','duple_light','aspen'],
   goals:[['duple_light',10],['coluceo_heal',10],['highness_heal',10],['ab_renovatio',5],['praefatio',10],['epiclesis',5],['judex',10],['aspen',5],['ab_oratio',4]],
   approach:'Use Duple Light and land melee basic hits. Keep Highness Heal for emergencies and Renovatio for sustained pressure.'
  },
  'ab-exorcist':{
   name:'Arch Bishop Adoramus Exorcist',fullBudget:true,ancestralFallback:true,exactRotation:true,gearRole:'Magic',statStyle:'caster',
   rotationSkills:['adoramus','judex','magnus_exorcismus','highness_heal','ab_oratio'],
   goals:[['judex',10],['adoramus',10],['coluceo_heal',10],['highness_heal',10],['praefatio',10],['ab_renovatio',5],['epiclesis',5],['duple_light',5],['basilica',1],['ab_oratio',3],['magnus_exorcismus',1]],
   approach:'Use Adoramus and Judex for Holy spell damage. Train Magnus on the Priest line as a lower-stage fallback and keep one emergency heal ready.'
  }
 },
 ranger:{
  get 'sniper-auto'(){return this['ranger-arrowstorm'];},
  get 'sniper-falcon'(){return this['ranger-warg'];},
  get 'sniper-traps'(){return this['ranger-trapper'];},
  'ranger-arrowstorm':{
   name:'Ranger Arrow Storm',fullBudget:true,ancestralFallback:true,exactRotation:true,gearWeaponKind:'Bow',
   rotationSkills:['arrow_storm','aimed_bolt','unlimit'],
   goals:[['arrow_storm',5],['unlimit',5],['aimed_bolt',10],['trap_research',10],['cluster_bomb',5],['ranger_detonator',7],['warg_mastery',1],['warg_teeth',10],['warg_strike',5],['warg_bite',5],['ranger_warg_dash',7]],
   approach:'Use Arrow Storm on packs and Aimed Bolt on priority targets. No Limits strengthens bow hits temporarily but lowers physical defense.'
  },
  'ranger-warg':{
   name:'Ranger Warg Partner',fullBudget:true,ancestralFallback:true,exactRotation:true,gearWeaponKind:'Bow',
   rotationSkills:['warg_bite','warg_strike','warg_mastery','ranger_warg_dash','aimed_bolt'],
   goals:[['warg_mastery',1],['warg_teeth',10],['warg_strike',5],['warg_bite',5],['ranger_warg_dash',7],['aimed_bolt',10],['arrow_storm',5],['unlimit',5],['trap_research',10],['cluster_bomb',5],['ranger_detonator',7]],
   approach:'Summon your Warg, use Bite to hold an ordinary enemy, then strike while the Warg is active. Warg Dash is manual repositioning.'
  },
  'ranger-trapper':{
   name:'Ranger Cluster Trapper',fullBudget:true,ancestralFallback:true,exactRotation:true,gearWeaponKind:'Bow',
   rotationSkills:['cluster_bomb','ankle_snare','aimed_bolt','ranger_detonator'],
   goals:[['trap_research',10],['cluster_bomb',5],['ranger_detonator',7],['aimed_bolt',10],['arrow_storm',5],['unlimit',5],['warg_mastery',1],['warg_teeth',10],['warg_strike',5],['warg_bite',5],['ranger_warg_dash',7],['ankle_snare',5]],
   approach:'Cluster Bomb triggers when an enemy steps close. Use manual Detonator near your own armed bomb if a pack stays within blast range but out of trigger range.'
  }
 },
 rebellion:{
  get 'gunslinger-rifle'(){return this['reb-rifle'];},
  'reb-rifle':{
   name:'Rebellion Rifleman',fullBudget:true,ancestralFallback:true,exactRotation:true,gearWeaponKind:'Rifle',
   rotationSkills:['rl_anti_material_blast','rl_mass_spiral','gun_piercing_shot'],
   goals:[['rl_weapon_drill',10],['rl_field_guard',10],['rl_mass_spiral',10],['rl_anti_material_blast',10],['rl_fire_dance',10],['rl_round_trip',10],['rl_crimson_marker',5],['rl_dragon_tail',5],['gun_piercing_shot',5]],
   approach:'Use a rifle for armored priority targets. Mass Spiral applies bleeding and Anti-Material Blast pierces part of their defense.'
  },
  'gunslinger-gatling':{
   name:'Rebellion Gatling Sweep',fullBudget:true,ancestralFallback:true,exactRotation:true,gearWeaponKind:'Gatling Gun',
   rotationSkills:['rl_round_trip'],
   goals:[['rl_weapon_drill',10],['rl_field_guard',10],['rl_round_trip',10],['rl_fire_dance',10],['rl_mass_spiral',10],['rl_anti_material_blast',10],['rl_crimson_marker',5],['rl_dragon_tail',5]],
   approach:'Use Gatling basic attacks between Round Trips. Round Trip clears space around you by pushing ordinary enemies along walkable ground.'
  },
  'gunslinger-grenade':{
   name:'Rebellion Grenade Control',fullBudget:true,ancestralFallback:true,exactRotation:true,gearWeaponKind:'Grenade Launcher',
   rotationSkills:['rl_dragon_tail','rl_crimson_marker'],
   goals:[['rl_weapon_drill',10],['rl_field_guard',10],['rl_crimson_marker',5],['rl_dragon_tail',10],['rl_round_trip',10],['rl_fire_dance',10],['rl_mass_spiral',10],['rl_anti_material_blast',5]],
   approach:'Mark a living target with Crimson Marker, then spend that mark on Dragon Tail to hit nearby enemies.'
  },
  'reb-desperado':{
   name:'Rebellion Revolver Dance',fullBudget:true,ancestralFallback:true,exactRotation:true,gearWeaponKind:'Revolver',
   rotationSkills:['rl_fire_dance','gunslinger_desperado','gunslinger_rapid'],
   goals:[['rl_weapon_drill',10],['rl_field_guard',10],['rl_fire_dance',10],['rl_round_trip',10],['rl_crimson_marker',5],['rl_dragon_tail',10],['rl_mass_spiral',10],['rl_anti_material_blast',5],['gunslinger_rapid',10],['gunslinger_desperado',10]],
   approach:'Equip a revolver, use Fire Dance and Desperado in close packs, and keep Rapid Shower for individual enemies.'
  }
 },
 genetic:{
  get 'alchemist-homunculus'(){return this['genetic-plant'];},
  get 'genetic-cart'(){return this['genetic-cannon'];},
  'genetic-plant':{
   name:'Genetic Plant Alchemy',fullBudget:true,ancestralFallback:true,exactRotation:true,statStyle:'caster',gearRole:'Hybrid',
   rotationSkills:['spore_explosion','thorn_trap','gen_blood_sucker','gen_demonic_fire','gen_illusion_doping'],
   goals:[['special_pharmacy',10],['spore_explosion',10],['thorn_trap',5],['gen_blood_sucker',10],['gen_illusion_doping',5],['gen_demonic_fire',5],['cart_remodeling',5],['cart_cannon',5],['cart_tornado',10],['cart_boost',5],['creator_acid',5]],
   approach:'Plant Thorn Trap for ordinary enemies, then time Spore Explosion for packs. Blood Sucker helps when you are injured. Aim Illusion Doping manually for extra control.'
  },
  'genetic-cannon':{
   name:'Genetic Cart Cannon',fullBudget:true,ancestralFallback:true,exactRotation:true,gearRole:'Physical',
   rotationSkills:['cart_cannon','cart_tornado','cart_boost','creator_acid'],
   goals:[['cart_remodeling',5],['cart_cannon',5],['cart_tornado',10],['cart_boost',5],['special_pharmacy',10],['spore_explosion',10],['thorn_trap',5],['gen_blood_sucker',10],['gen_illusion_doping',5],['gen_demonic_fire',5],['creator_acid',5]],
   approach:'Use Cart Cannon against clustered targets and Cart Tornado when surrounded. Cart Boost helps with movement, not attack speed.'
  },
  'genetic-support':{
   name:'Genetic Field Support',fullBudget:true,ancestralFallback:true,exactRotation:true,stats:'VIT and INT',gearRole:'Support',
   rotationSkills:['potion_pitcher','cultivate_plant','cart_cannon','full_chemical_protection','gen_illusion_doping'],
   goals:[['special_pharmacy',10],['gen_illusion_doping',5],['gen_demonic_fire',5],['cart_remodeling',5],['cart_cannon',5],['thorn_trap',5],['gen_blood_sucker',10],['spore_explosion',10],['cart_boost',5],['cart_tornado',10],['potion_pitcher',5],['cultivate_plant',5],['full_chemical_protection',5]],
   approach:'Keep herbs and healing ready while the party closes. Potion Pitcher heals allies; Cultivate Plant heals around a fixed spot. Save Illusion Doping for ordinary packs.'
  }
 },
 sorcerer:{
  'sage-elemental':{
   name:'Sorcerer Elemental Control',fullBudget:true,ancestralFallback:true,exactRotation:true,gearRole:'Magic',statStyle:'caster',
   rotationSkills:['diamond_dust','psychic_wave','so_varetyr_spear','so_earth_grave','so_vacuum'],
   trainingFallback:{untilLearned:'psychic_wave',skill:'lightning_bolt'},
   goals:[['diamond_dust',5],['psychic_wave',10],['so_varetyr_spear',10],['so_earth_grave',10],['so_vacuum',5],['so_cloud_kill',5],['so_poison_buster',5],['so_spell_fist',10],['so_warmer',5],['so_striking',10]],
   approach:'Freeze with Diamond Dust, and use Lightning Bolt before Psychic Wave is ready. Put Vacuum Extreme on the manual hotbar to pin ordinary packs.'
  },
  'sage-enchanter':{
   name:'Sorcerer Party Enchanter',fullBudget:true,ancestralFallback:true,exactRotation:true,gearRole:'Support',statStyle:'caster',
   rotationSkills:['diamond_dust','so_earth_grave','so_striking','so_warmer','so_vacuum'],
   goals:[['so_warmer',5],['so_striking',10],['so_earth_grave',10],['so_vacuum',5],['diamond_dust',5],['psychic_wave',10],['so_varetyr_spear',10],['so_cloud_kill',5],['so_poison_buster',5],['so_spell_fist',10]],
   approach:'Use Striking on one physical attacker. Place Warmer by hand where injured allies can stand. Vacuum Extreme pins ordinary enemies, not bosses.'
  },
  'sorc-poison':{
   name:'Sorcerer Poison Burst',fullBudget:true,ancestralFallback:true,exactRotation:true,gearRole:'Magic',statStyle:'caster',
   rotationSkills:['so_poison_buster','so_cloud_kill','so_earth_grave','psychic_wave'],
   goals:[['so_cloud_kill',5],['so_poison_buster',5],['so_earth_grave',10],['psychic_wave',10],['diamond_dust',5],['so_varetyr_spear',10],['so_vacuum',5],['so_spell_fist',10],['so_warmer',5],['so_striking',10]],
   approach:'Catch enemies in Cloud Kill. Use Poison Buster on a poisoned priority target; its landed blast consumes that target’s poison.'
  },
  'sorc-fist':{
   name:'Sorcerer Spell Fist',fullBudget:true,ancestralFallback:true,exactRotation:true,gearRole:'Hybrid',
   rotationSkills:['so_spell_fist','so_warmer'],
   goals:[['so_spell_fist',10],['so_warmer',5],['so_striking',10],['diamond_dust',5],['so_earth_grave',10],['so_vacuum',5],['psychic_wave',10],['so_varetyr_spear',10],['so_cloud_kill',5],['so_poison_buster',5]],
   approach:'Train elemental bolts through the Mage line. Spell Fist puts the strongest learned bolt into your basic attacks for a limited number of hits. Warmer is an optional manual heal.'
  }
 },
 sura:{
  get 'monk-combo'(){return this['sura-combo'];},
  get 'monk-asura'(){return this['sura-asura'];},
  get 'sura-gates'(){return this['sura-tank'];},
  'sura-combo':{
   name:'Sura Dragon Chain',fullBudget:true,ancestralFallback:true,exactRotation:true,stats:'STR and VIT',
   rotationSkills:['sr_fallen_empire','sr_dragon_combo','sr_earth_shaker','sr_knuckle_arrow'],
   goals:[['sr_dragon_combo',10],['sr_fallen_empire',10],['sr_earth_shaker',8],['sr_knuckle_arrow',10],['tiger_knuckle',5],['gate_of_hell',7],['sr_rising_dragon',5],['sr_tiger_cannon',10],['sr_rampage_blaster',5]],
   approach:'Land Dragon Combo, then use Fallen Empire on that enemy. Earth Shaker slows nearby ordinary monsters; Knuckle Arrow closes a gap.'
  },
  'sura-dragon':{
   name:'Sura Sphere Blaster',fullBudget:true,ancestralFallback:true,exactRotation:true,stats:'STR and VIT',
   rotationSkills:['sr_tiger_cannon','sr_rampage_blaster','sr_rising_dragon','sr_knuckle_arrow'],
   goals:[['tiger_knuckle',5],['sr_rising_dragon',5],['sr_tiger_cannon',10],['sr_rampage_blaster',5],['sr_knuckle_arrow',10],['sr_dragon_combo',10],['sr_fallen_empire',10],['sr_earth_shaker',8],['gate_of_hell',7]],
   approach:'Gather spheres with Rising Dragon. Tiger Cannon hits around its target and costs some HP; Rampage Blaster hits around you.'
  },
  'sura-asura':{
   name:'Sura MVP Finisher',fullBudget:true,ancestralFallback:true,exactRotation:true,stats:'STR and INT, then VIT',
   rotationSkills:['asura_strike','sr_knuckle_arrow','fury'],
   goals:[['sr_knuckle_arrow',10],['tiger_knuckle',5],['sr_rising_dragon',5],['sr_dragon_combo',10],['sr_fallen_empire',10],['gate_of_hell',7],['sr_earth_shaker',8],['sr_tiger_cannon',10],['sr_rampage_blaster',5],['asura_strike',5],['fury',5]],
   approach:'Train Asura Strike as a Champion. A fuller SP bar makes the burst stronger, but Asura does not consume the whole bar or require Fury or spirit spheres. Auto Skills skips other attacks that would spend Asura’s SP reserve. Manual casts can still spend that SP. Use Knuckle Arrow to close gaps.'
  },
  'sura-tank':{
   name:'Sura Frontline Control',fullBudget:true,ancestralFallback:true,exactRotation:true,stats:'VIT and STR',
   rotationSkills:['sr_earth_shaker','gate_of_hell','tiger_knuckle','sr_rising_dragon'],
   goals:[['sr_dragon_combo',10],['sr_earth_shaker',8],['gate_of_hell',7],['tiger_knuckle',5],['sr_rising_dragon',5],['sr_knuckle_arrow',10],['sr_fallen_empire',10],['sr_tiger_cannon',10],['sr_rampage_blaster',5]],
   approach:'Stay near the frontline. Earth Shaker slows normal enemies within reach and Gate of Hell strikes clustered targets.'
  },
  'sura-rush':{
   name:'Sura Knuckle Pursuit',fullBudget:true,ancestralFallback:true,exactRotation:true,stats:'STR and AGI',
   rotationSkills:['sr_knuckle_arrow','tiger_knuckle','fury'],
   goals:[['sr_knuckle_arrow',10],['tiger_knuckle',5],['sr_dragon_combo',10],['sr_fallen_empire',10],['sr_earth_shaker',8],['gate_of_hell',7],['sr_rising_dragon',5],['sr_tiger_cannon',10],['sr_rampage_blaster',5],['fury',5]],
   approach:'Close with Knuckle Arrow and use basic swings between Tiger Knuckle casts. This path does not spend spheres.'
  }
 },
 superNovice:{
  'supernovice-mix':{
   name:'Super Novice Elementalist',fullBudget:true,statStyle:'caster',gearRole:'Magic',gear:'Spellblade or another compatible MATK weapon',stats:'INT, then DEX',
   rotationSkills:['sn_bolt','sn_cold_bolt','sn_heal'],exactRotation:true,
   goals:[['sn_bolt',10],['sn_cold_bolt',10],['sn_heal',10],['sn_blessing',10],['sn_magnum',5],['sn_bash',10]],
   approach:'When casting manually, use Bolt of Choice against fire-weak enemies and Cold Bolt against water-weak enemies. Auto Skills use the order you set. Novice Aid is a backup when a teammate is hurt.'
  },
  'sn-generalist':{
   name:'Super Novice Sword and Dagger',fullBudget:true,gear:'One-handed sword or dagger',stats:'STR, then AGI',gearWeaponKind:'One-Handed Sword',gearRole:'Physical',
   rotationSkills:['sn_bash','sn_magnum','sn_heal','sn_blessing'],exactRotation:true,
   goals:[['sn_bash',10],['sn_magnum',5],['sn_heal',10],['sn_blessing',10],['sn_cold_bolt',10],['sn_bolt',10]],
   approach:'Bash a priority target or use Novice Magnum on nearby groups. Blessing supports your physical attacks; use Novice Aid if you take damage.'
  },
  'sn-survivor':{
   name:'Super Novice Field Medic',fullBudget:true,statStyle:'caster',gearRole:'Magic',gear:'Rod or another compatible MATK weapon',stats:'VIT and INT',
   rotationSkills:['sn_heal','sn_cold_bolt','sn_blessing'],exactRotation:true,
   goals:[['sn_heal',10],['sn_blessing',10],['sn_cold_bolt',10],['sn_bolt',10],['sn_magnum',5],['sn_bash',10]],
   approach:'Heal nearby allies, bless physical attackers and use Cold Bolt to slow ordinary enemies while the frontline holds them.'
  }
 },
 soulReaper:{
  get 'soul-linker-support'(){return this['sr-curse'];},
  get 'soul-linker-spirit'(){return this['sr-drain'];},
  'sr-curse':{
   name:'Soul Reaper Curse Support',fullBudget:true,ancestralFallback:true,statStyle:'caster',gearRole:'Magic',
   rotationSkills:['sre_kaute','sre_curse_explosion','sre_soul_curse','sre_soul_collection'],exactRotation:true,
   goals:[['sre_soul_collection',5],['sre_esha',10],['sre_soul_curse',10],['sre_curse_explosion',10],['sre_soul_energy_research',5],['sre_kaute',5],['sre_espa',10],['sre_eswhoo',10]],
   approach:'Save souls for Kaute when an ally needs SP. Otherwise mark a living priority target with Soul Curse and use Curse Explosion on that same target.'
  },
  'sr-drain':{
   name:'Soul Reaper Spirit Burst',fullBudget:true,ancestralFallback:true,statStyle:'caster',gearRole:'Magic',
   rotationSkills:['sre_eswhoo','sre_espa','sre_soul_collection','sre_esha'],exactRotation:true,
   goals:[['sre_soul_collection',5],['sre_espa',10],['sre_eswhoo',10],['sre_soul_energy_research',5],['sre_esha',10],['sre_soul_curse',10],['sre_curse_explosion',10],['sre_kaute',5]],
   approach:'Open with Espa, then spend two more souls on Eswhoo. Esha slows ordinary packs. Use Kaute or the curse combo as alternate loadouts, not before each Eswhoo.'
  }
 },
 shadowChaser:{
  get 'rogue-copy'(){return this.control;},
  get 'rogue-control'(){return this.control;},
  get 'sc-dagger-menace'(){return this.dagger;},
  get 'rogue-bow'(){return this.bow;},
  get 'sc-bow'(){return this.bow;},
  control:{
   name:'Shadow Chaser Venom Control',fullBudget:true,ancestralFallback:true,gear:'Dagger or one-handed sword',
   rotationSkills:['envenom','sc_deadly_infection','sc_chaos_panic','full_strip'],
   goals:[['sc_deadly_infection',10],['sc_chaos_panic',10],['manhole',8],['sc_dimensional_door',14],['feint_bomb',8],['sc_fatal_menace',10],['sc_shadow_spell',7],['envenom',5],['full_strip',5]],
   approach:'Poison the target with Envenom, then spread that poison to nearby enemies. Place Chaos Panic to cut the pack’s accuracy.'
  },
  dagger:{
   name:'Shadow Chaser Fatal Dagger',fullBudget:true,ancestralFallback:true,gear:'Dagger',gearWeaponKind:'Dagger',
   rotationSkills:['sc_fatal_menace','feint_bomb','sc_shadow_spell','stalker_chase_walk'],
   goals:[['sc_shadow_spell',10],['sc_fatal_menace',10],['feint_bomb',8],['sc_chaos_panic',8],['sc_dimensional_door',14],['manhole',8],['sc_deadly_infection',8],['dagger_ambush',5],['stalker_chase_walk',5]],
   approach:'Use Shadow Spell to echo dagger attacks with Ghost damage. Land Fatal Menace at close range and use Feint Bomb on packs. Chase Walk opens the inherited Dagger Ambush as a swap-in.'
  },
  bow:{
   name:'Shadow Chaser Bow Control',fullBudget:true,ancestralFallback:true,gear:'Bow',gearWeaponKind:'Bow',
   rotationSkills:['triangle_shot','full_strip','sc_chaos_panic','counter_instinct'],
   goals:[['sc_chaos_panic',10],['sc_dimensional_door',14],['manhole',8],['feint_bomb',8],['sc_deadly_infection',10],['sc_fatal_menace',8],['sc_shadow_spell',6],['triangle_shot',10],['full_strip',7],['counter_instinct',5]],
   approach:'Use Chaos Panic on packs before moving to range. Full Strip weakens a priority foe for Triangle Shot. Put Dimensional Door on the manual hotbar when you need an escape.'
  }
 },
 whitesmith:{
  'smith-forge':{
   name:'Whitesmith Forge Brawler',fullBudget:true,rotationSkills:['melt_down','hammer_fall','maximum_power_thrust','maximize_power'],
   goals:[['maximum_power_thrust',10],['melt_down',10],['maximize_power',10],['cart_termination',10],['whitesmith_cart_boost',10],['hammer_fall',10],['weapon_perfection',5]],
   approach:'Use Maximum Power Thrust for strong basic swings. Melt Down pressure builds on one target; Hammer Fall holds close packs.'
  },
  'mechanic-mado':{
   name:'Whitesmith Cart Driver',fullBudget:true,rotationSkills:['cart_termination','hammer_fall','whitesmith_cart_boost','maximize_power'],
   goals:[['whitesmith_cart_boost',10],['cart_termination',10],['melt_down',10],['maximize_power',10],['maximum_power_thrust',10],['hammer_fall',10],['weapon_perfection',5]],
   approach:'Build Cart Momentum, then hit a dense pack with Cart Termination. Mado-suit skills come with Mechanic.'
  }
 },
 stalker:{
  'rogue-bow':{
   name:'Stalker Bow Harrier',fullBudget:true,gear:'Bow; Dagger Ambush is an alternate loadout',gearWeaponKind:'Bow',rotationSkills:['full_strip','triangle_shot','stalker_chase_walk','counter_instinct'],
   goals:[['triangle_shot',10],['full_strip',10],['stalker_chase_walk',10],['counter_instinct',10],['dagger_ambush',10]],
   approach:'Expose a priority foe with Full Strip and use Triangle Shot with a bow. Chase Walk helps you reposition; Dagger Ambush is a swap-in only with a dagger.'
  },
  'rogue-copy':{
   name:'Stalker Dagger Ambush',fullBudget:true,gear:'Dagger; Triangle Shot is an alternate loadout',gearWeaponKind:'Dagger',rotationSkills:['dagger_ambush','back_stab','stalker_chase_walk','counter_instinct'],
   goals:[['stalker_chase_walk',10],['dagger_ambush',10],['counter_instinct',10],['full_strip',10],['triangle_shot',10]],
   approach:'Use a dagger. Prepare Chase Walk to open with Dagger Ambush, then continue with Back Stab or Full Strip. Triangle Shot is only for the alternate bow build.'
  },
  'rogue-control':{
   name:'Stalker Disruptor',fullBudget:true,rotationSkills:['full_strip','raid','back_stab','counter_instinct'],
   goals:[['full_strip',10],['counter_instinct',10],['stalker_chase_walk',10],['dagger_ambush',10],['triangle_shot',10]],
   approach:'Use Full Strip and Raid to weaken a pack before your party closes. Counter Instinct helps against close attackers.'
  }
 },
 creator:{
  'alchemist-homunculus':{
   name:'Creator Field Chemist',fullBudget:true,rotationSkills:['slim_potion_pitcher','cultivate_plant','creator_acid','full_chemical_protection'],
   goals:[['slim_potion_pitcher',10],['cultivate_plant',10],['full_chemical_protection',10],['creator_acid',10],['corrosive_flask',10]],
   approach:'Cover the party with Chemical Protection, place the healing plant where allies are fighting, then use Slim Potion Pitcher when several are hurt.'
  },
  'genetic-cart':{
   name:'Creator Acid Specialist',fullBudget:true,rotationSkills:['creator_acid','corrosive_flask','acid_terror','full_chemical_protection'],
   goals:[['creator_acid',10],['corrosive_flask',10],['full_chemical_protection',10],['slim_potion_pitcher',10],['cultivate_plant',10]],
   approach:'Poison a priority enemy with Acid Demonstration, then throw Corrosive Flask at that enemy and the pack around it. Cart Cannon comes with Genetic.'
  }
 },
 paladin:{
  'crusader-shield':{
   name:'Paladin Shield Guardian',fullBudget:true,gear:'One-handed weapon and shield',stats:'VIT, then STR',rotationSkills:['rapid_smiting','shield_charge','devotion','gospel'],
   goals:[['rapid_smiting',8],['devotion',10],['pal_guardian_vow',10],['gospel',10],['sacrifice_paladin',5],['martyrs_reckoning',10],['gloria_domini',8]],
   prioritySkills:['rapid_smiting','devotion','pal_guardian_vow','gospel','martyrs_reckoning'],
   approach:'Equip a shield for Rapid Smiting, interrupt with Shield Charge and use Devotion to protect one nearby teammate.'
  },
  'crusader-spear':{
   name:'Paladin Holy Vanguard',fullBudget:true,statStyle:'caster',gearRole:'Magic',gearWeaponKind:'One-Handed Sword',gear:'One-handed sword with MATK; shield optional',stats:'INT, then DEX and VIT',rotationSkills:['gloria_domini','sacrifice_paladin','smite'],
   goals:[['gloria_domini',8],['sacrifice_paladin',5],['pal_holy_focus',10],['gospel',10],['martyrs_reckoning',10],['devotion',10]],
   prioritySkills:['gloria_domini','sacrifice_paladin','pal_holy_focus','gospel','martyrs_reckoning'],
   approach:'Use Gloria Domini for one priority target and Sacrifice for packs. Invest in INT for the holy spell. Holy Conviction improves both signature Holy attacks without a shield.'
  }
 },
 starEmperor:{
  get 'star-emperor-kicks'(){return this['se-burst'];},
  'se-burst':{
   name:'Star Emperor Solar Detonation',fullBudget:true,ancestralFallback:true,exactRotation:true,stats:'STR and VIT',
   rotationSkills:['se_solar_explosion','se_blaze_kick','se_solar_stance'],
   trainingFallback:{untilLearned:'se_solar_stance',skills:['solar_wrath','sg_nova','tk_tornado']},
   goals:[['se_solar_stance',3],['se_blaze_kick',7],['se_solar_explosion',7],['se_lunar_stance',5],['se_new_moon_kick',7],['se_full_moon_kick',7],['se_light_of_moon',12],['se_stellar_stance',3],['se_flash_kick',7],['se_falling_stars',7]],
   approach:'Use your learned pack kicks until Solar Stance is ready. Then land Blaze Kick to open Solar Explosion and detonate the pack near you.'
  },
  'se-stellar':{
   name:'Star Emperor Falling Stars',fullBudget:true,ancestralFallback:true,exactRotation:true,stats:'AGI and STR, then LUK',
   rotationSkills:['se_flash_kick','se_stellar_stance','se_falling_stars'],
   goals:[['se_stellar_stance',3],['se_flash_kick',7],['se_falling_stars',7],['se_lunar_stance',5],['se_new_moon_kick',7],['se_full_moon_kick',7],['se_light_of_moon',12],['se_solar_stance',3],['se_blaze_kick',7],['se_solar_explosion',7]],
   approach:'Enter Stellar Stance and mark your target with Flash Kick. Use Falling Stars, then land basic attacks while the mark lasts.'
  },
  'star-emperor-map':{
   name:'Star Emperor Lunar Control',fullBudget:true,ancestralFallback:true,exactRotation:true,stats:'STR and VIT',
   rotationSkills:['se_full_moon_kick','se_new_moon_kick','se_lunar_stance'],
   goals:[['se_lunar_stance',5],['se_new_moon_kick',7],['se_full_moon_kick',7],['se_light_of_moon',12],['se_solar_stance',3],['se_blaze_kick',7],['se_solar_explosion',7],['se_stellar_stance',3],['se_flash_kick',7],['se_falling_stars',7]],
   approach:'Enter Lunar Stance for extra soft defense. Land New Moon Kick nearby and use Full Moon Kick to blind an ordinary pack.'
  }
 },
 starGladiator:{
  'star-emperor-kicks':{
   name:'Star Gladiator Pack Kicks',
   fullBudget:true,rotationSkills:['solar_wrath','sg_nova','tk_tornado'],
   goals:[['solar_wrath',10],['sg_solar_warmth',8],['sg_nova',10],['sg_lunar_comfort',8],['star_mark',8],['sg_stellar_anger',5]],
   approach:'Train Solar Warmth to make Solar Wrath and Nova Kick stronger against packs. Keep inherited Tornado Kick as a fallback and take Lunar Comfort for longer hunts.'
  },
  'star-emperor-map':{
   name:'Star Gladiator Star Mark',
   fullBudget:true,rotationSkills:['star_mark','tk_counter','solar_wrath'],
   goals:[['star_mark',10],['sg_stellar_anger',8],['sg_lunar_comfort',8],['solar_wrath',8],['sg_nova',8],['sg_solar_warmth',7]],
   approach:'Max Stellar Anger for stronger Star Mark hits on priority targets. Keep Counter Kick between openings and Solar Wrath for packs. Lunar Comfort helps you stay in range.'
  }
 }
};
export const stageBuildRoute=(job,id)=>{
 if(job==='starGladiator')id=id==='sg-solar'?'star-emperor-kicks':id==='sg-mark'?'star-emperor-map':id;
 return Object.hasOwn(routes,job)&&Object.hasOwn(routes[job],id)?routes[job][id]:null;
};

// Explicit successors only: never infer equivalence from similar names.
export function successorBuildId(fromJob,toJob,id){
 if(fromJob==='gunslinger'&&toJob==='rebellion'&&id==='gun-rifle')return 'reb-rifle';
 if(fromJob==='gunslinger'&&toJob==='rebellion'&&id==='gun-pistol')return 'reb-desperado';
 if(fromJob==='ninja'&&['kagerou','oboro'].includes(toJob)){
  if(id==='ninja-shuriken')return 'ninja-physical';
  if(id==='ninja-element')return 'ninja-magic';
 }
 return id;
}

// Full-route audit: identify compatible foundations for later cards.
export function foundationBuildId(finalJob,stage,id){
 if(finalJob==='rebellion'&&stage==='gunslinger'&&id==='reb-rifle')return 'gun-rifle';
 if(finalJob==='rebellion'&&stage==='gunslinger'&&id==='reb-desperado')return 'gun-pistol';
 if(finalJob==='runeKnight'&&['knight','lordKnight'].includes(stage)&&id==='rk-blade')return 'knight-dragon';
 if(stage==='ninja'&&['kagerou','oboro'].includes(finalJob)){
  if(['kagerou-blade','oboro-blade'].includes(id))return 'ninja-physical';
  if(['kagerou-ice','oboro-illusion'].includes(id))return 'ninja-magic';
 }
 return id;
}
