import {welcome} from './download-count.js';

// Keep both languages on the same paths so a language change preserves the scene.
export function conversations(lang,stats,duelUrl) {
  const t = (es, en) => lang === 'es' ? es : en;
  const go = (to, es, en = es) => ({ label: t(es, en), to });
  const link = (href, es, en = es) => ({ label: t(es, en), href });
  const scene = (face, back, es, en, ...choices) => ({ face, text: t(es, en), choices, back });

  const skins = go('skins', 'Elegir un héroe', 'Choose a hero');
  const commissions = {...go('commissions', 'Comisiones', 'Commissions'), icon:'commission'};
  const fullMod = link('https://gamebanana.com/mods/721867', 'Mod completo en GameBanana', 'Full mod on GameBanana');
  const gamebanana = link(fullMod.href, 'Proyecto en GameBanana', 'Project on GameBanana');
  const handle = '@Honshou__Aru';
  const x = link('https://x.com/Honshou__Aru', 'X · '+handle);
  const discord = link('https://discord.com/users/413389568029753354', 'Discord');

  const catalog = go('catalog', 'MOD COMPLETO INDIVIDUAL');
  const duel = duelUrl && new URL(duelUrl);
  const gameLabel = duel?.pathname?.includes('/arcade/') ? 'NECO ARCade' : t('Jugar y desbloquear modelos 3D', 'Play to unlock 3D models');
  if(duel)duel.searchParams.set('lang',lang);
  return {
    home: {
      face:100, back:'home', text:welcome(lang,stats),
      choices:[
        ...(duel ? [{...link(duel.href, gameLabel), sameTab:true}] : []),
        go('skins', 'Ver los 44 personajes', 'View all 44 characters'),
        catalog, commissions, fullMod,
        go('more', 'Más información', 'More information'),
      ],
    },

    donors: scene(114, 'support',
      'Gracias a quienes apoyan GREAT CAT’S VILLAGE R. Cada aporte ayuda a mantener el mod al día.',
      'Thank you for supporting GREAT CAT’S VILLAGE R. Every contribution helps keep the mod up to date.'),

    more: scene(100, 'home',
      '¿Qué te gustaría saber de Great Cat’s Village R?',
      'What would you like to know about Great Cat’s Village R?',
      go('project', 'El proyecto y sus créditos', 'Project and credits'),
      go('faq', 'Preguntas frecuentes', 'Frequently asked questions'),
      commissions,
      go('support', 'Apoyar el proyecto', 'Support the project')),

    project: scene(109, 'more',
      'AruHonshou creó 44 skins de Neco-Arc para Deadlock, cada una con su escena de selección. También puedes cambiar la ciudad y la música.',
      'AruHonshou made this Deadlock mod with 44 Neco-Arc skins. Each has its own selection scene. You can also change the city and the music.',
      catalog, fullMod,
      go('creator', 'Conocer al creador', 'Meet the creator'),
      go('credits', 'Créditos', 'Credits')),

    creator: scene(110, 'project',
      'AruHonshou mantiene esta colección independiente. Puedes seguir el proyecto en GameBanana o escribirle por X o Discord.',
      'AruHonshou maintains this independent fan project. Follow the mod on GameBanana or get in touch on X or Discord.',
      gamebanana, x, discord,
      go('support', 'Apoyar a AruHonshou', 'Support AruHonshou')),

    credits: scene(108, 'project',
      'AruHonshou creó todos los modelos de Neco-Arc de este mod. Su inspiración fue el modelo de Neco-Arc de JustNerro.',
      'AruHonshou created every Neco-Arc model in this mod, inspired by JustNerro’s Neco-Arc model.',
      go('skins', 'Ver los 44 personajes', 'View all 44 characters'),
      go('creator', 'Conocer al creador', 'Meet the creator')),

    faq: scene(101, 'more',
      'Puedes elegir solo a tu héroe o cambiar también el mapa, las voces y los objetivos. ¿Qué te gustaría saber?',
      'You can pick just your hero or change the map, voices and objectives too. What would you like to know?',
      go('faq-files', '¿Qué ZIP necesito?', 'Which ZIP do I need?'),
      go('faq-compatibility', '¿Qué puedo combinar?', 'What can I combine?'),
      go('faq-gameplay', '¿Qué cambia al jugar?', 'What changes in a match?'),
      go('faq-gamebanana', 'Versiones y problemas', 'Updates and issues')),

    'faq-files': scene(106, 'faq',
      'En el catálogo, busca a tu héroe y elige Big Model u Original Size. Si prefieres descargar el HUD o el audio por separado, usa el selector de héroes.',
      'Find your hero in the catalog and choose Big Model or Original Size. For separate HUD or audio downloads, use the hero selector.',
      skins, catalog, fullMod),

    'faq-compatibility': scene(109, 'faq',
      'Puedes elegir un tamaño distinto para cada héroe. Desactiva el paquete global de skins antes de usar las individuales. Para el refugio, elige la versión normal o la de Navidad.',
      'You can pick a different size for each hero. Disable the all-heroes skin pack before using individual skins. For the hideout, choose either the regular or Christmas version.',
      go('faq-hud', '¿Puedo mezclar los HUD?', 'Can I mix HUD packs?'),
      go('faq-crates', '¿Navidad y cajas a la vez?', 'Christmas and crates together?'),
      catalog),

    'faq-hud': scene(109, 'faq-compatibility',
      'El HUD global y el de cada héroe modifican la misma interfaz. Elige el global para ver las animaciones de los 44, o el individual para un solo personaje.',
      'The global and single-hero HUD packs change the same interface files. Pick the global pack for all 44 heroes or the individual one for just your character.',
      catalog, skins),

    'faq-crates': scene(111, 'faq-compatibility',
      'Si el refugio de Navidad y las cajas traen un archivo llamado pak17_dir.vpk, evita sobrescribirlo. Usa Pack Builder para combinar los ZIP individuales.',
      'If the Christmas hideout and crates both include a file named pak17_dir.vpk, avoid overwriting it. Use Pack Builder to combine the individual ZIPs.',
      catalog, fullMod),

    'faq-gameplay': scene(106, 'faq',
      'Los cambios aparecen en momentos distintos. Por ejemplo, el HUD reacciona al lanzar habilidades y el fondo de la aldea vuelve al terminar la partida.',
      'Different changes appear at different times. The HUD reacts to ability casts, for example, and the village backdrop returns after a match.',
      go('faq-map', '¿Qué ZIP cambia el mapa?', 'Which ZIP changes the map?'),
      catalog),

    'faq-gamebanana': scene(109, 'faq',
      'AruHonshou publica las actualizaciones del mod completo en GameBanana. Allí puedes comprobar qué variantes están disponibles en cada versión.',
      'AruHonshou publishes updates to the full mod on GameBanana. Check the file list there to see which variants are available for each release.',
      fullMod, go('faq-variants', '¿Qué variantes hay en la versión 5.0?', 'Which variants are in version 5.0?'),
      catalog, go('report', '¿Cómo reporto un problema?', 'How do I report a problem?')),

    'faq-variants': scene(110, 'faq-gamebanana',
      'La versión 5.0 publicada en GameBanana incluye Big Models y el refugio de Navidad. Original Size y el refugio normal quedaron fuera de esa versión.',
      'Version 5.0 on GameBanana includes Big Models and the Christmas hideout. Original Size and the regular hideout were unavailable in that release.',
      catalog, fullMod),

    'faq-map': scene(106, 'faq-gameplay',
      'Busca la ciudad en 11 - Midtown, el refugio y la habitación de Rem en 12 - Hideout y los fondos de la aldea en 14 - Backgrounds.',
      'Look for the city in 11 - Midtown, the hideout and Rem’s room in 12 - Hideout, and village backgrounds in 14 - Backgrounds.',
      catalog),

    report: scene(113, 'faq-gamebanana',
      'Deja un comentario en GameBanana con lo que pasó, el personaje y las versiones del mod y de Deadlock que usas.',
      'Leave a comment on GameBanana describing what happened. Include the character and the versions of the mod and Deadlock you’re using.',
      gamebanana),

    commissions: {
      ...scene(118, 'home',
        'Soy Aru, ingeniero en sistemas con 6 años de experiencia. Actualmente hago mods por hobby y programo con ayuda de la IA. Si estás de acuerdo, ¡adelante, haz tu encargo! Si no, no soy el indicado para ti.',
        'I’m Aru, a systems engineer with 6 years of experience. I make mods as a hobby and use AI to help me write code. If you’re comfortable with that, go ahead and send me your request! If not, I’m not the right fit for you.',
        {...x, icon:'x', label:handle, accessibleLabel:x.label}, {...discord, icon:'discord'}),
      speaker: 'AruHonshou',
      title: commissions.label,
      currency: t('Precios en USD', 'Prices in USD'),
      instruction: t('Combina servicios', 'Pick your services'),
      services: [
        ['model', 50, t('Modelado 3D', '3D modeling'), t('Creo un modelo desde cero con tus referencias', 'A new model built from your references')],
        ['hero', 35, t('Reemplazo de héroe', 'Hero replacement'), t('Adapto tu modelo a un héroe de Deadlock', 'Fit your model to a Deadlock hero')],
        ['object', 25, t('Reemplazo de objeto 3D', '3D object replacement'), t('Con un modelo a medida o uno que elijas', 'Use a custom model or one you choose')],
        ['motion', 35, t('Pose animada', 'Animated pose'), t('Movimiento personalizado para tu héroe', 'Custom movement for your hero')],
        ['mvp', 20, t('Pose de MVP', 'MVP pose'), t('Para la pantalla de fin de partida', 'For the end-of-match screen')],
        ['pose', 20, t('Pose de presentación', 'Showcase pose'), t('Para la selección de héroe', 'For the hero selection screen')],
        ['particles', 25, t('Efectos de partículas', 'Particle effects'), t('Modifico un efecto del juego', 'Customize an in-game effect')],
        ['media', 5, t('Imagen o sonido', 'Image or sound'), t('Por cada imagen o archivo de audio', 'Per image or audio file')],
      ]
    },

    support: scene(108, 'more',
      'Las donaciones son opcionales y ayudan a mantener el mod. Los encargos se pagan aparte. ¡Gracias por apoyar el proyecto!',
      'Donations are optional and help keep the mod up to date. Commissions are paid separately. Thanks for supporting the project!',
      link('https://ko-fi.com/aruhonshou', 'Ko-fi'),
      link('https://buymeacoffee.com/aruhonshou', 'Buy Me a Coffee'),
      go('donors', 'Ver donadores', 'View supporters')),
  };
}
