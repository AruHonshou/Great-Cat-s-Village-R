import {welcome} from './download-count.js';
import {modScenes} from './mod-contents.js';

// Keep both languages on the same paths so a language change preserves the scene.
export function conversations(lang,stats,duelUrl) {
  const t = (es, en) => lang === 'es' ? es : en;
  const go = (to, es, en) => ({ label: t(es, en), to });
  const link = (href, es, en = es) => ({ label: t(es, en), href });
  const scene = (face, back, es, en, ...choices) => ({ face, text: t(es, en), choices, back });

  const skins = go('skins', 'Elegir un héroe', 'Choose a hero');
  const contact = go('contact', 'Contactar con AruHonshou', 'Contact AruHonshou');
  const fullMod = link('https://gamebanana.com/mods/721867', 'Mod completo en GameBanana', 'Full mod on GameBanana');
  const gamebanana = link(fullMod.href, 'Proyecto en GameBanana', 'Project on GameBanana');
  const x = link('https://x.com/Honshou__Aru', 'X · @Honshou__Aru');
  const discord = link('https://discord.com/users/413389568029753354', 'Discord');

  const contents = go('contents', '¿Qué incluye el mod?', 'What’s in the mod?');
  const duel = duelUrl && new URL(duelUrl);
  const gameLabel = duel?.pathname?.includes('/arcade/') ? 'NECO ARCade' : t('Jugar y desbloquear modelos 3D', 'Play to unlock 3D models');
  if(duel)duel.searchParams.set('lang',lang);
  return {
    ...modScenes({scene,go,skins,fullMod}),
    home: {
      face:100, back:'home', text:welcome(lang,stats),
      choices:[
        ...(duel ? [{...link(duel.href, gameLabel), sameTab:true}] : []),
        go('skins', 'Ver los 44 personajes', 'View all 44 characters'),
        contents, fullMod,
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
      go('commissions', 'Encargar un mod', 'Commission a mod'),
      go('support', 'Apoyar el proyecto', 'Support the project')),

    project: scene(109, 'more',
      'AruHonshou creó 44 skins de Neco-Arc para Deadlock, cada una con su escena de selección. También puedes cambiar la ciudad y la música.',
      'AruHonshou made this Deadlock mod with 44 Neco-Arc skins. Each has its own selection scene. You can also change the city and the music.',
      contents, fullMod,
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
      'Cada héroe tiene cuatro ZIP. Para la skin y sus efectos, elige Big Model u Original Size. Las animaciones del HUD y el audio se descargan por separado.',
      'Each hero has four ZIPs. Choose Big Model or Original Size for the skin and effects. HUD animations and audio are separate downloads.',
      skins, contents,
      go('big-models', '¿Qué tamaño tienen las skins?', 'How big are the skins?'),
      fullMod),

    'faq-compatibility': scene(109, 'faq',
      'Puedes elegir un tamaño distinto para cada héroe. Desactiva el paquete global de skins antes de usar las individuales. Para el refugio, elige la versión normal o la de Navidad.',
      'You can pick a different size for each hero. Disable the all-heroes skin pack before using individual skins. For the hideout, choose either the regular or Christmas version.',
      go('faq-hud', '¿Puedo mezclar los HUD?', 'Can I mix HUD packs?'),
      go('faq-crates', '¿Navidad y cajas a la vez?', 'Christmas and crates together?'),
      go('original-size', 'Comparar tamaños', 'Compare sizes'),
      go('hideout', 'Comparar refugios', 'Compare hideouts')),

    'faq-hud': scene(109, 'faq-compatibility',
      'El HUD global y el de cada héroe modifican la misma interfaz. Elige el global para ver las animaciones de los 44, o el individual para un solo personaje.',
      'The global and single-hero HUD packs change the same interface files. Pick the global pack for all 44 heroes or the individual one for just your character.',
      go('hud', '¿Cuándo sale la animación?', 'When does the animation play?'), skins),

    'faq-crates': scene(111, 'faq-compatibility',
      'El refugio de Navidad y las cajas usan archivos distintos con el mismo nombre, pak17_dir.vpk. Si reemplazas uno por el otro, pierdes parte del contenido.',
      'The Christmas hideout and crates use different files with the same name, pak17_dir.vpk. Overwriting one with the other removes part of the content.',
      go('hideout', 'Refugio de Navidad', 'Christmas hideout'),
      go('crates', 'Cajas y jarrones', 'Crates and vases'), fullMod),

    'faq-gameplay': scene(106, 'faq',
      'Los cambios aparecen en momentos distintos. Por ejemplo, el HUD reacciona al lanzar habilidades y el fondo de la aldea vuelve al terminar la partida.',
      'Different changes appear at different times. The HUD reacts to ability casts, for example, and the village backdrop returns after a match.',
      go('voices', '¿Quién oye la música?', 'Who hears the music?'),
      go('hud', '¿Por qué no aparece el HUD?', 'Why can’t I see the HUD effect?'),
      go('faq-map', '¿Qué ZIP cambia el mapa?', 'Which ZIP changes the map?'),
      go('npc', '¿Quién le da voz a cada NPC?', 'Who voices each NPC?')),

    'faq-gamebanana': scene(109, 'faq',
      'AruHonshou publica las actualizaciones del mod completo en GameBanana. Allí puedes comprobar qué variantes están disponibles en cada versión.',
      'AruHonshou publishes updates to the full mod on GameBanana. Check the file list there to see which variants are available for each release.',
      fullMod, go('faq-variants', '¿Qué variantes hay en la versión 5.0?', 'Which variants are in version 5.0?'),
      contents, go('report', '¿Cómo reporto un problema?', 'How do I report a problem?')),

    'faq-variants': scene(110, 'faq-gamebanana',
      'La versión 5.0 publicada en GameBanana incluye Big Models y el refugio de Navidad. Original Size y el refugio normal quedaron fuera de esa versión.',
      'Version 5.0 on GameBanana includes Big Models and the Christmas hideout. Original Size and the regular hideout were unavailable in that release.',
      go('big-models', 'Skins de Big Models', 'Big Models skins'),
      go('hideout', 'Refugio de Navidad', 'Christmas hideout'), fullMod),

    'faq-map': scene(106, 'faq-gameplay',
      'City Map cambia la ciudad donde juegas. Hideout cambia el refugio y la habitación de Rem. Menu Background muestra la aldea 3D en menús y resultados.',
      'City Map changes the city you play in. Hideout changes the hideout and Rem’s room. Menu Background shows the 3D village in menus and match results.',
      go('city', 'La ciudad', 'The city'),
      go('hideout', 'El refugio', 'The hideout'),
      go('village', 'El fondo 3D', 'The 3D background')),

    report: scene(113, 'faq-gamebanana',
      'Deja un comentario en GameBanana con lo que pasó, el personaje y las versiones del mod y de Deadlock que usas.',
      'Leave a comment on GameBanana describing what happened. Include the character and the versions of the mod and Deadlock you’re using.',
      gamebanana),

    commissions: scene(118, 'more',
      '¿Tienes una idea para un mod? Los precios están en USD. AruHonshou confirma el encargo y su disponibilidad contigo.',
      'Have a mod in mind? These prices are in USD. AruHonshou will confirm the details and availability before starting.',
      go('commission-models', 'Modelos y objetos', 'Models and objects'),
      go('commission-poses', 'Poses y animaciones', 'Poses and animations'),
      go('commission-effects', 'Imágenes, sonidos y partículas', 'Images, sounds and particles'),
      contact),

    'commission-models': scene(106, 'commissions',
      'Reemplazar el modelo de un personaje cuesta 35 USD. Modelar un objeto para el juego también cuesta 35 USD.',
      'Replacing a character model costs $35 USD. Modeling an in-game object also costs $35 USD.',
      contact),

    'commission-poses': scene(106, 'commissions',
      'Las poses animadas cuestan 35 USD. Una pose de presentación para la selección, el MVP o el jugador clave cuesta 25 USD.',
      'Animated poses cost $35 USD. A presentation pose for hero select, MVP or key player costs $25 USD.',
      contact),

    'commission-effects': scene(106, 'commissions',
      'Cada imagen o sonido cuesta 5 USD. Modificar los efectos de partículas cuesta 25 USD.',
      'Each image or sound costs $5 USD. Changing particle effects costs $25 USD.',
      contact),

    contact: scene(118, 'commissions',
      'Escríbele a AruHonshou por X o Discord. Describe tu idea, el servicio y la cantidad. Adjunta referencias si las tienes.',
      'Message AruHonshou on X or Discord. Include your idea, the service, the quantity and any references you have.',
      x, discord),

    support: scene(108, 'more',
      'Las donaciones son opcionales y ayudan a mantener el mod. Los encargos se pagan aparte. ¡Gracias por apoyar el proyecto!',
      'Donations are optional and help keep the mod up to date. Commissions are paid separately. Thanks for supporting the project!',
      link('https://ko-fi.com/aruhonshou', 'Ko-fi'),
      link('https://buymeacoffee.com/aruhonshou', 'Buy Me a Coffee'),
      go('donors', 'Ver donadores', 'View supporters')),
  };
}
