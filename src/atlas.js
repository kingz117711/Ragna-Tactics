import { MAPS } from './data.js';

// Atlas metadata controls discovery across all 81 Ragnarok Online destinations (27 themes × 3 maps).
const destination = (id, min, max, type, note, name = MAPS[id]?.name) => ({ id, name, min, max, type, note });
const ORIGINAL_REGIONS = [
  {
    id: 'prontera', name: 'Prontera, Izlude & Mt. Mjolnir', color: '#acd496', terrain: 'Royal highways, culverts, hedge mazes, reefs and coal shafts',
    destinations: [
      destination('meadow', 1, 4, 'Field', 'Royal highway south of Prontera Gate with Poring pastures and Mastering.'),
      destination('meadow-west', 2, 5, 'Field', 'Windmill crossroads and clover meadows west of Prontera.'),
      destination('meadow-east', 3, 6, 'Field', 'Stone canal bridges linking South Prontera to Izlude.'),
      destination('prontera-culvert', 5, 10, 'Dungeon', 'Brick drainage walkways and iron sluice courts beneath Prontera.', 'Prontera Culvert'),
      destination('prontera-culvert-2f', 8, 13, 'Dungeon', 'Damp aqueduct cisterns patrolled by spores and sewer packs.'),
      destination('prontera-culvert-4f', 10, 15, 'Dungeon', 'Lower spillway vaults swarming with Cramps and Vagabond Wolf.'),
      destination('labyrinth-outer', 12, 18, 'Dungeon', 'Ancient stone portals and mossy hedge corridors north of Prontera.'),
      destination('labyrinth-2f', 16, 22, 'Dungeon', 'Interlocking forest bridges haunted by Ghostring.'),
      destination('arena', 18, 25, 'Boss', 'Baphomet and horned acolytes roam the inner shrine. Watch for Dark Cross.'),
      destination('byalan-grotto', 20, 26, 'Dungeon', 'Shallow coral sandbars and tide pools below Byalan Island.'),
      destination('byalan-dungeon', 23, 31, 'Dungeon', 'Luminous undersea terraces guarded by Marse and Obeaune sirens.', 'Byalan Dungeon'),
      destination('byalan-abyss', 27, 35, 'Dungeon', 'Flooded colonnades where Mermen and Strouf patrol the trench.'),
      destination('mjolnir-shaft', 29, 35, 'Dungeon', 'Timbered upper coal shafts linking ore chutes and lantern landings.'),
      destination('mjolnir-dead-pit', 32, 39, 'Dungeon', 'Mine cart trestles circling the central hoist and ore pockets.', 'Mjolnir Dead Pit'),
      destination('mjolnir-foundry', 36, 43, 'Dungeon', 'Abandoned deep smelter rails stalked by RSX-0806.'),
    ],
  },
  {
    id: 'payon-alberta', name: 'Payon & Alberta', color: '#9ccab7', terrain: 'Bamboo groves, lantern caves, shipwrecks and island fortresses',
    destinations: [
      destination('forest', 4, 8, 'Field', 'Shaded pine and willow trails south of Payon Archer Village.'),
      destination('forest-bamboo', 6, 11, 'Field', 'Red lacquer bridges and bamboo thickets prowled by Wild Rose.'),
      destination('forest-ridge', 9, 14, 'Field', 'Mountain shrine terraces where Eddga rules the ridge.'),
      destination('payon', 12, 17, 'Dungeon', 'Stone-lantern undead halls beneath Archer Village. Bring Holy spells.'),
      destination('payon-shrine', 15, 21, 'Dungeon', 'Subterranean ruined shrines inhabited by Sohee and Dokebi.'),
      destination('payon-sanctum', 19, 25, 'Dungeon', 'Sacred bell pavilion guarded by Nine Tails and White Lady.'),
      destination('sunken-quay', 17, 22, 'Field', 'Timber jetties and beached hull ribs outside Alberta harbor.'),
      destination('sunken-ship', 20, 26, 'Dungeon', 'Flooded plank gangways and cargo bays haunted by Whispers.', 'Sunken Ship Cargo Hold'),
      destination('sunken-captain', 23, 29, 'Dungeon', 'Stern galleon chambers where Captain Drake guards the hold.'),
      destination('turtle-shore', 34, 40, 'Field', 'Sunlit coastal palms, shell monoliths and roaming Mobsters.'),
      destination('turtle-island', 37, 44, 'Dungeon', 'Moss-draped stone causeways through the island interior.', 'Turtle Shell Cavern'),
      destination('turtle-palace', 41, 47, 'Dungeon', 'Eastern stone fortress bridges defended by ancient retainers.'),
    ],
  },
  {
    id: 'morroc', name: 'Morroc & Sograt Desert', color: '#e9b476', terrain: 'Cactus mesas, oases, ant burrows, pyramids and sandstone temples',
    destinations: [
      destination('morroc', 8, 14, 'Field', 'Sun-baked trade tracks with Saguaro cacti, Scorpions and Peco herds.'),
      destination('morroc-mesa', 10, 16, 'Field', 'Flowering cactus canyons and sandstone arches patrolled by Dragon Fly.'),
      destination('morroc-oasis', 13, 18, 'Field', 'Date-palm waterholes and broken columns south of Morroc.'),
      destination('lair-badlands', 17, 23, 'Field', 'Shifting ochre dunes and buried obelisks stalked by Sandmen.'),
      destination('lair-dunes', 20, 27, 'Field', 'Cracked desert basin rimmed with pillars and roaming Devilings.'),
      destination('lair', 22, 30, 'Boss', 'Phreeoni and desert packs roam the sandpit. Gather for Sand Pact.'),
      destination('ant-hell', 28, 35, 'Dungeon', 'Earthen tunnel rings linking sandy brood mounds and egg chambers.', 'Ant Hell Upper Burrow'),
      destination('ant-hell-2f', 32, 39, 'Dungeon', 'Deep clay pillars and crossroads defended by Mantis and Arclouse.'),
      destination('ant-hell-hive', 35, 42, 'Dungeon', 'Crystalline royal brood chamber ruled by Scaraba Queen.'),
      destination('pyramid-1f', 39, 45, 'Dungeon', 'Torchlit limestone corridors inside the northwest Morroc Pyramid.'),
      destination('pyramid-dungeon', 42, 49, 'Dungeon', 'Sandstone burial courts patrolled by Mummies and Isis serpents.', 'Pyramid Sarcophagus 3F'),
      destination('pyramid-crypt', 45, 52, 'Dungeon', 'Sunken royal antechamber guarded by Minorous bulls and Anubis.'),
      destination('sphinx-hall', 49, 55, 'Dungeon', 'Monumental sandstone colonnades west of Morroc.'),
      destination('sphinx', 53, 60, 'Dungeon', 'Brazier-lit sanctuary halls held by Pasana zealots and Minorous.', 'Sphinx Temple 4F'),
      destination('sphinx-sanctum', 56, 63, 'Dungeon', 'Deepest ceremonial chamber ruled by Anubis judges and Medusa.'),
    ],
  },
  {
    id: 'geffen-aldebaran', name: 'Geffen & Al De Baran', color: '#95cedd', terrain: 'Arcane cellars, orc strongholds, clockwork halls and gothic ruins',
    destinations: [
      destination('geffen-cellar', 42, 48, 'Dungeon', 'Arcane spiral foundations beneath the Geffen Magic Tower.'),
      destination('geffen-dungeon', 46, 53, 'Dungeon', 'Cursed catacombs where Ghouls and Whispers circle rune monoliths.', 'Geffen Necropolis 2F'),
      destination('geffen-nightmare', 50, 56, 'Dungeon', 'Violet abyssal ruins haunted by Marionettes and Dark Illusion.'),
      destination('orc-outpost', 54, 60, 'Field', 'Timber watchtowers and wolf trails approaching the Orc valley.'),
      destination('orc-village', 57, 64, 'Field', 'Longhouse compounds with melee warriors and elevated bowmen.', 'Orc Village Kraal'),
      destination('orc-stronghold', 60, 67, 'Field', 'Fortified war-camp where Doppelganger tests seasoned parties.'),
      destination('orc-crypt', 64, 70, 'Dungeon', 'Subterranean bone warrens beneath the Orc Village longhouses.'),
      destination('orc-dungeon', 67, 74, 'Dungeon', 'Dense Zenorc packs and Orc Archer crossfire around braziers.', 'Orc Brazier Cavern 2F'),
      destination('orc-altar', 70, 76, 'Dungeon', 'Subterranean war-forge echoing with iron anvils and cursed blades.'),
      destination('clock-belfry', 73, 79, 'Dungeon', 'Grand pendulum atrium at the heart of Al De Baran.'),
      destination('clock-tower', 76, 83, 'Dungeon', 'Interlocking brass gear bridges patrolled by Clocks and Tirfing.', 'Clock Tower 3F Gearworks'),
      destination('clock-basement', 80, 86, 'Dungeon', 'Sealed chronometer vault ruled by Time Holder.'),
      destination('glast-prison', 84, 91, 'Dungeon', 'Iron-barred cellblocks beneath fallen Glast Heim.'),
      destination('glast-churchyard', 88, 95, 'Dungeon', 'Moonlit gothic abbey graveyards where Dark Lord reigns.'),
      destination('glast-heim', 91, 98, 'Dungeon', 'Ruined knightly halls patrolled by Abysmal Knights and Mysteltainn.', 'Glast Heim Chivalry 2F'),
    ],
  },
  {
    id: 'juno-hugel', name: 'Juno & Hugel', color: '#bacaf0', terrain: 'Sky gorges, volcanic calderas, dragon craters and celestial towers',
    destinations: [
      destination('juno-gorge', 88, 94, 'Field', 'Suspension bridges linking the floating Sage capital’s cliffs.'),
      destination('juno-field', 91, 98, 'Field', 'Windswept highland pastures hunted by Harpy flocks and Stem Worms.', 'Kiel Highland Plateau'),
      destination('hugel-woods', 95, 102, 'Field', 'Coastal shrine causeway between Hugel and Odin’s island temple.'),
      destination('magma-dungeon', 99, 106, 'Dungeon', 'Basalt causeways spanning molten fissures beneath Nogg Road.', 'Nogg Road 1F'),
      destination('magma-2f', 104, 111, 'Dungeon', 'Blazing obsidian rings patrolled by Sky Deleters and Banaspaty.'),
      destination('thor-volcano', 108, 115, 'Dungeon', 'Veins military magma core where Salamanders, Kasa and Ifrit reign.'),
      destination('abyss-shore', 112, 119, 'Field', 'Crater-lake island ringed by dragon bones and sealed columns.'),
      destination('abyss-lake', 116, 124, 'Dungeon', 'Subterranean dragon roosts with wide flank ledges for parties.', 'Abyss Cavern 2F'),
      destination('abyss-sanctum', 120, 128, 'Dungeon', 'Ancient dragon hoard guarded by Acidus, Ferus and Stormy Knight.'),
      destination('thanatos-gallery', 122, 130, 'Dungeon', 'Wind-torn marble skybridges partway up Thanatos Tower.'),
      destination('thanatos-choir', 126, 135, 'Dungeon', 'Celestial upper rotunda guarded by sorrowful fragments and angels.'),
      destination('thanatos-tower', 129, 139, 'Boss', 'Memory of Thanatos and his fragments manifest across the summit.', 'Thanatos Summit'),
    ],
  },
  {
    id: 'rachel-lighthalzen', name: 'Rachel & Lighthalzen', color: '#dda0ae', terrain: 'Glacial steppes, ice caverns, marble sanctuaries and bio-labs',
    destinations: [
      destination('audhumbla-tundra', 99, 106, 'Field', 'Glacial steppe outside Ice Cave prowled by frost wolves and Atroce.'),
      destination('ice-dungeon', 103, 111, 'Dungeon', 'Translucent glacier bridges and crystal grottoes held by Snowiers.', 'Rachel Ice Cave 2F'),
      destination('ice-sanctum', 107, 114, 'Dungeon', 'Frozen subterranean pillar ring guarded by Ice Titans and Hatii.'),
      destination('rachel-nave', 108, 116, 'Dungeon', 'Crimson-carpeted marble halls beneath Freya’s Grand Temple.'),
      destination('rachel-sanctuary', 113, 122, 'Dungeon', 'Mirrored water courts and sanctuary wings patrolled by zealots.', 'Rachel Sanctuary Cloister'),
      destination('rachel-inner', 118, 126, 'Dungeon', 'Sealed lower altar where Gloom Under Night lurks in darkness.'),
      destination('biolabs-1f', 122, 131, 'Dungeon', 'Rekenber subterranean pipework and specimen intake chambers.'),
      destination('biolabs-2f', 127, 137, 'Dungeon', 'Stasis-pod corridors patrolled by fallen research clones.', 'Biolabs Specimen Wing 2F'),
      destination('biolabs-arcane', 132, 142, 'Dungeon', 'Ranged sniper and caster research chambers requiring tight LoS.'),
      destination('biolabs-vanguard', 136, 144, 'Dungeon', 'Transcendent melee and support test chambers preceding the core.'),
      destination('biolabs-crucible', 140, 148, 'Dungeon', 'High-lethality transcendent ring guarded by Naght Sieger.'),
      destination('biolabs-3f', 142, 150, 'Boss', 'Commander Eremes Guile and transcendent clones roam the core.', 'Biolabs 3F'),
    ],
  },
];
// Navigation regions partition the authored destination catalog without changing IDs.
// Each split follows the existing three-map theme boundaries and geography.
const REGIONAL_SECTIONS = [
  [0, 0, 9, 'prontera', 'Prontera & Izlude', 'meadow'],
  [0, 9, 15, 'byalan-mjolnir', 'Byalan & Mt. Mjolnir', 'byalan-grotto'],
  [1, 0, 6, 'payon-alberta', 'Payon', 'forest'],
  [1, 6, 12, 'alberta-islands', 'Alberta & Islands', 'sunken-quay'],
  [2, 0, 6, 'morroc', 'Morroc & Sograt', 'morroc'],
  [2, 6, 15, 'ant-hell-pyramid', 'Ant Hell & Pyramids', 'pyramid-1f'],
  [3, 0, 9, 'geffen-aldebaran', 'Geffen & Orc Valley', 'geffen-cellar'],
  [3, 9, 15, 'aldebaran-glast', 'Al De Baran & Glast Heim', 'clock-belfry'],
  [4, 0, 12, 'juno-hugel', 'Juno & Hugel', 'juno-gorge'],
  [5, 0, 12, 'rachel-lighthalzen', 'Rachel & Lighthalzen', 'audhumbla-tundra'],
];
export const ATLAS_REGIONS = REGIONAL_SECTIONS.map(([index, start, end, id, name, artwork]) => ({
  ...ORIGINAL_REGIONS[index], id, name, artwork,
  destinations: ORIGINAL_REGIONS[index].destinations.slice(start, end),
}));

export const ATLAS_LEVELS = [[1, 20], [21, 40], [41, 60], [61, 80], [81, 100], [101, 125], [126, 150]];
export const ATLAS_SIZE = ATLAS_REGIONS.reduce((count, region) => count + region.destinations.length, 0);

export function filterAtlas(level, playableOnly) {
  return ATLAS_REGIONS.map(region => ({
    ...region,
    destinations: region.destinations.filter(map =>
      (!level || map.min <= level[1] && map.max >= level[0]) && (!playableOnly || Object.hasOwn(MAPS, map.id))),
  })).filter(region => region.destinations.length);
}
