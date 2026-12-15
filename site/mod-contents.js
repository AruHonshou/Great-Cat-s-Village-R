// Keep the archive titles in their original language so visitors can match the files.
export function modScenes({scene,go,skins,fullMod}) {
  const pack = (title,face,back,es,en,...related) => ({
    ...scene(face,back,es,en,...related,fullMod),
    file: 'Neco Arc - '+title+'.zip',
  });
  const compare = go('faq-compatibility','¿Qué puedo combinar?','What can I combine?');
  const npc = go('npc','Voces de los personajes del mapa','NPC voices');
  const hud = go('hud','Animaciones del HUD','HUD animations');
  const voices = go('voices','Voces y música de habilidades','Hero voices and ability music');
  const city = go('city','Ciudad, estatuas y carteles','City, statues and posters');
  const village = go('village','Fondo 3D de la aldea','3D village background');
  const crates = go('crates','Cajas, jarrones y sacrificios','Crates, vases and sacrifices');
  const tuna = go('rejuvenator','Rejuvenecedor','Rejuvenator');
  return {
    contents: scene(110,'home',
      'GREAT CAT’S VILLAGE R lleva a los personajes de Melty Blood a Deadlock. Los héroes bailan, la tienda se convierte en un café y la urna es un cartón de PILK. ¿Qué quieres ver?',
      'GREAT CAT’S VILLAGE R brings Melty Blood characters to Deadlock. The heroes dance, the shop becomes a café and the urn is a PILK carton. What would you like to see?',
      go('heroes','Héroes, HUD y sonido','Heroes, HUD and sound'),
      go('world','Ciudad, refugio y tienda','City, hideout and shop'),
      go('teams','Equipos, defensas y jungla','Teams, defenses and jungle'),
      go('items','Objetos y recompensas','Items and rewards')),

    heroes: scene(100,'contents',
      'Cada héroe tiene su propia versión de Neco-Arc. Las skins, los dibujos que aparecen al usar habilidades y el sonido vienen en ZIP separados.',
      'Each hero has their own version of Neco-Arc. Skins, the artwork that appears when you cast abilities, and sound come in separate ZIPs.',
      go('big-models','Skins, bailes y efectos','Skins, dances and effects'),hud,voices,
      go('audio','Voces del mapa y otros sonidos','Map voices and other sounds')),

    'big-models': pack('Skins, Dances and Effects for All Heroes (Big Models)',101,'heroes',
      'Los 44 héroes tienen nuevos modelos, efectos, retratos y tarjetas. Verás sus animaciones en la selección, el MVP y el final de partida. Big Models aumenta el tamaño un 45 %.',
      'All 44 heroes get new models, effects, portraits and cards. Look for their animations in hero select, the MVP scene and match results. Big Models makes the Necos 45% larger.',
      go('original-size','¿Y el tamaño original?','What about the original size?'),skins),

    'original-size': pack('Skins, Dances and Effects for All Heroes (Original Size)',109,'big-models',
      'Esta variante conserva el tamaño original de los Necos, con skins, bailes y efectos para los 44 héroes. Usa los mismos nombres de archivo que Big Models. Elige un solo tamaño.',
      'This variant keeps the original Neco scale with skins, dances and effects for all 44 heroes. It uses the same file names as Big Models. Pick just one size.',
      skins,go('faq-variants','¿Qué incluye la versión 5.0?','What does version 5.0 include?'),compare),

    hud: pack('All-Hero HUD Animations',106,'heroes',
      'Hay 55 animaciones para los 44 héroes. Aparecen al lanzar la habilidad, no al apuntar ni durante la recarga. Al usar Hyper Beam de Bebop, verás su dibujo a la derecha durante 1,6 s.',
      'There are 55 animations for 44 heroes. They play on a successful cast, not while aiming or on cooldown. Bebop’s Hyper Beam shows his artwork on the right for 1.6 seconds.',
      go('faq-hud','¿Global o individual?','Global or individual?'),voices),

    voices: pack('Hero Voices and Ability Music',100,'heroes',
      'Los 44 héroes tienen voces nuevas. Al lanzar ciertas habilidades oirás una de las 49 pistas, sobre todo de Melty Blood. Solo tú oyes esa música y dura hasta 33 segundos.',
      'All 44 heroes get new voices. Some abilities play one of 49 tracks, mostly from Melty Blood. Only you hear that music, for up to 33 seconds.',
      go('audio','¿Qué otros sonidos cambian?','What other sounds change?')),

    audio: scene(109,'heroes',
      'El audio de los héroes va por separado. También puedes cambiar quién habla en la tienda, los avisos de bajas y la música de la Grieta.',
      'Hero audio has its own pack. You can also change the shopkeeper’s voice, kill announcements and the music at the Rift.',
      npc,go('announcer','Bajas, partida y alfombra mágica','Kills, match sounds and carpet'),
      go('rift','Música y avisos de la Grieta','Rift music and alerts')),

    npc: pack('NPC Voices for Patrons, Urn and Shop',110,'audio',
      'Neco-Arc Chaos da voz a Hidden King y Neco-Arc a Archmother. Ciel anuncia la urna y Kohaku te atiende en la tienda. El locutor de noticias queda en silencio.',
      'Neco-Arc Chaos voices the Hidden King and Neco-Arc voices the Archmother. Ciel announces the urn and Kohaku greets you in the shop. The newscaster goes silent.',
      go('shop','¿Cómo cambia la tienda?','What changes in the shop?'),
      go('urn','¿Cómo cambia la urna?','What changes with the urn?')),

    announcer: pack('Kill Announcer, Match Sounds and Magic Carpet',114,'audio',
      'Neco-Arc anuncia rachas de hasta seis bajas. Cambian la cuenta atrás, la reaparición, las torres, el bloqueo y la música final. Veil Walker muestra una alfombra mágica con sonido propio.',
      'Neco-Arc calls out streaks of up to six kills. The countdown, respawns, towers, parries and end music change. Veil Walker adds a magic carpet with its own sound.',
      go('rift','¿Qué se oye en la Grieta?','What plays at the Rift?')),

    rift: pack('Rift Music and Alerts',110,'audio',
      'La Grieta tiene un aviso de inicio, música durante la captura y una alerta cuando queda poco tiempo. El sonido final depende de si ganas, pierdes o empatas.',
      'The Rift gets a start announcement, music during capture and a warning when time runs low. The final cue depends on whether you win, lose or draw.',
      npc),

    world: scene(106,'contents',
      'La ciudad de la partida, el refugio y el fondo 3D de los menús son escenarios distintos. También hay un ZIP para la tienda y el quiosco.',
      'The city you play in, the hideout and the 3D menu backdrop are separate scenes. There’s also a pack for the shop and newsstand.',
      city,go('hideout','Refugio y habitación de Rem','Hideout and Rem’s room'),village,
      go('shop','Café Ahnenerbe y quiosco','Ahnenerbe Café and newsstand')),

    city: pack('City Map, Statues and Posters',101,'world',
      'La ciudad tiene un cielo nuevo y colores distintos de día y de noche. Hay 318 Necos sentados, 12 estatuas que bailan y 132 carteles enmarcados. También cambian las farolas, los globos y las lápidas.',
      'The city gets a new sky and different colors by day and night. Look for 318 seated Necos, 12 dancing statues and 132 framed posters. The streetlights, balloons and tombstones change too.',
      go('shop','Visitar el café y el quiosco','Explore the café and newsstand')),

    hideout: pack('Hideout, Rem Room and Menus - Navidad',114,'world',
      'El refugio de Navidad incluye la habitación de Rem y los menús. Añade nieve en las ventanas, un abeto, muérdago y luces animadas rojas y verdes. Sustituye al refugio normal.',
      'The Christmas hideout includes Rem’s room and the menus. It adds snowy windows, a fir tree, mistletoe and animated red and green lights. It replaces the regular hideout.',
      go('regular-hideout','¿Qué incluye la versión normal?','What’s in the regular version?'),
      go('faq-crates','¿Funciona con el ZIP de cajas?','Can I use the crates pack too?')),

    'regular-hideout': pack('Hideout, Rem Room and Menus',110,'hideout',
      'El refugio tiene una sala secreta de Rem y 21 Necos animados en los sofás. Sion, Riesbyfe y Satsuki aplauden junto al piano. El botón Jugar muestra un ritual de cinco Necos.',
      'The hideout has a secret room for Rem and 21 animated Necos on the sofas. Sion, Riesbyfe and Satsuki clap by the piano. The Play button shows five Necos performing a ritual.',
      go('faq-variants','¿Está disponible esta variante?','Is this variant available?'),village),

    village: pack("Great Cat's Village Menu Background",106,'world',
      'La aldea 3D de Type Lumina que ves aquí aparece al cargar, al consultar héroes y en clasificatorias. Regresa en el MVP, el marcador y los gráficos de la partida.',
      'The 3D Type Lumina village you see here appears on loading screens, in hero previews and in ranked menus. It returns for the MVP, scoreboard and match graphs.',
      city),

    shop: pack('Ahnenerbe Cafe Shop and Newspaper Stand',100,'world',
      'Ahnenerbe trae música y arte en píxeles a la tienda y la tienda secreta. En el quiosco encontrarás a Sion, Satsuki y Riesbyfe con su propia animación y música.',
      'Ahnenerbe adds music and pixel art to the main and secret shops. The newsstand features Sion, Satsuki and Riesbyfe with their own animation and music.',
      go('npc','¿Qué ZIP añade la voz de Kohaku?','Which pack adds Kohaku’s voice?')),

    teams: scene(110,'contents',
      'Los equipos tienen nuevos emblemas, defensas y tropas. En la jungla encontrarás más Necos y, en el centro del mapa, a G Akiha.',
      'Teams get new emblems, defenses and troops. You’ll find more Necos in the jungle and G Akiha in the middle of the map.',
      go('patrons','Patrones, torres y equipos','Patrons, towers and teams'),
      go('guardians','Guardianes, caminantes y altares','Guardians, Walkers and Shrines'),
      go('jungle','Jungla y G Akiha','Jungle and G Akiha'),
      go('troopers','Tropas de los carriles','Lane troopers')),

    patrons: pack('Dancing Patrons, Base Towers and Team Identity',101,'teams',
      'Chaos y Neco-Arc reemplazan a Hidden King y Archmother con hologramas que bailan. Cada efigie reúne 37 Necos en siete niveles. También cambian los emblemas, la música y el minimapa.',
      'Chaos and Neco-Arc replace the Hidden King and Archmother with dancing holograms. Each effigy stacks 37 Necos across seven levels. Team emblems, music and the minimap change too.',
      go('guardians','¿Qué defensas bailan?','Which defenses dance?'),npc),

    guardians: pack('Dancing Guardians, Walkers and Shrines',114,'teams',
      'Bubbles, Destiny y Evolution reemplazan a los guardianes, caminantes y defensas de la base. Bailan Gangnam Style en reposo. Evolution sigue al disparar su rayo y los altares nunca paran.',
      'Bubbles, Destiny and Evolution replace Guardians, Walkers and Base Guardians. They dance Gangnam Style when idle. Evolution keeps dancing during its beam and the Shrines never stop.',
      go('troopers','¿Y las tropas?','What about troopers?')),

    jungle: pack('Jungle Creatures and G Akiha Mid Boss',101,'teams',
      'La jungla tiene 22 variantes de Necos que bailan. G Akiha ocupa el centro con su propio icono y música al acercarte. La oirás aparecer, perder vida y caer.',
      'The jungle has 22 dancing Neco variants. G Akiha takes the center with her own map icon and music as you approach. She has sound cues for spawning, low health and defeat.',
      tuna),

    troopers: pack('Troopers as Neco Ciel',110,'teams',
      'Las tropas de ambos equipos se convierten en Neco Ciel, incluidos los médicos y las unidades cuerpo a cuerpo. Conservan el tamaño y la altura de la cabeza de cada unidad.',
      'Both teams’ lane troopers become Neco Ciel, including medics and melee units. Each unit keeps its original size and head height.',
      go('patrons','¿Quién dirige cada equipo?','Who leads each team?')),

    items: scene(100,'contents',
      'Verás latas de Neco Tuna tanto en las mejoras como al derrotar a G Akiha. La urna, las almas y los objetos que puedes romper también tienen diseños nuevos.',
      'You’ll see Neco Tuna cans on power-ups and after defeating G Akiha. The urn, souls and breakable objects also get new designs.',
      go('buffs','Cristales, tomos y almas','Crystals, tomes and souls'),
      crates,tuna,go('urn','Urna de espíritus','Spirit Urn')),

    buffs: pack('Buff Crystals, Tomes and Soul Orbs',106,'items',
      'Los cristales se convierten en latas de Neco Tuna con un icono flotante para cada mejora. Hay diez tomos nuevos, las almas parecen monedas de Chaos y cambia el recipiente de almas.',
      'Buff crystals become Neco Tuna cans with floating icons showing each buff. Ten tomes get new models, soul orbs turn into Chaos coins and the soul container gets a new look.',
      go('rejuvenator','¿Cómo distingo al rejuvenecedor?','How do I spot the Rejuvenator?')),

    crates: pack("Crates, Vases and Sinner's Sacrifice",110,'items',
      'Las cajas de madera son de PILK y los cofres llevan candados de gato. Los jarrones pasan a ser dispensadores de NECO DAILY y Sinner’s Sacrifice es una rocola de Chaos con luces y música.',
      'Wooden crates carry PILK and the chests have cat padlocks. Vases become NECO DAILY dispensers. Sinner’s Sacrifice turns into a Chaos jukebox with lights and music.',
      go('faq-crates','¿Funciona con el refugio navideño?','Can I use the Christmas hideout too?')),

    rejuvenator: pack('Rejuvenator as Neco Tuna Can',106,'items',
      'El rejuvenecedor es una lata de Neco Tuna con un ángel encima. Tiene modelos para la lata intacta y dañada, partículas y sonidos propios. Las latas de mejora llevan un icono en su lugar.',
      'The Rejuvenator is a Neco Tuna can with an angel above it. It has intact and damaged models, particles and its own sounds. Buff cans have a floating icon instead.',
      go('jungle','¿Quién reemplaza al jefe central?','Who replaces the Mid Boss?')),

    urn: pack('Spirit Urn as PILK Carton',100,'items',
      'La urna es un cartón de PILK. Cambian los iconos del HUD y del mapa, los puntos de entrega y los efectos al llevarla o soltarla. Incluye música y sonidos. La voz de Ciel va aparte.',
      'The urn becomes a PILK carton. HUD and map icons, delivery markers and effects for carrying and dropping it change. Music and sounds are included. Ciel’s voice comes separately.',
      go('npc','¿Dónde está la voz de Ciel?','Where can I find Ciel’s voice?')),
  };
}
