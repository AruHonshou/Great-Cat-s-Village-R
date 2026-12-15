# GREAT CAT’S VILLAGE R

Colección de mods de Neco-Arc para Deadlock creada por AruHonshou. La web reúne **44 escenas de selección en 3D y 176 ZIP individuales**. Neco-Arc guía la navegación en español e inglés, con la aldea animada del refugio como fondo.

[Página oficial](https://aruhonshou.github.io/Great-Cat-s-Village-R/) · [Proyecto en GameBanana](https://gamebanana.com/mods/721867)

## Explorar la web

| Menú | Qué encontrarás |
| --- | --- |
| Ver los 44 personajes · `#skins` | Buscador por héroe o Neco, visor 3D con giro, zoom y pausa, y **176 ZIP individuales**. |
| ¿Qué incluye el mod? · `#contents` | Neco-Arc explica los paquetes de héroes y sonido, escenarios, equipos y objetos. Cada ficha muestra el nombre del ZIP original. |
| Mod completo en GameBanana | Abre [la publicación de AruHonshou](https://gamebanana.com/mods/721867) con la versión actual del mod completo. |
| Preguntas frecuentes · `#faq` | Diferencias entre los ZIP globales e individuales, variantes, archivos compartidos y cambios durante la partida. |
| Más información · `#more` | Créditos, preguntas frecuentes, contacto, encargos, precios, Ko-fi, Buy Me a Coffee y donadores por moneda. |

En los diálogos, usa ↑ y ↓ para recorrer las opciones, Intro para completar el texto o elegir y Esc para volver. El icono del ojo oculta la interfaz para ver la aldea. También puedes cambiar el idioma y abrir la pantalla completa.

Si el navegador bloquea el audio automático, pulsa **Empezar** tras la bienvenida. La música cambia al entrar en el selector y se reanuda al regresar. La navegación usa los sonidos de cursor, confirmación y cancelación. Los enlaces directos siguen abriendo el personaje o tema solicitado y, si hace falta, el audio se activa con la primera interacción.

Neco-Arc usa las mismas voces en ambos idiomas. Al pulsar **Ver los 44 personajes**, dice «Select your character» una vez. También tiene frases para iniciar, volver al menú y dar las gracias en **Donadores**. Las otras 11 reacciones se alternan al cambiar de diálogo. La música baja mientras habla y recupera su volumen al terminar. Pasar el cursor, completar el texto, cambiar de idioma o elegir otro personaje conserva la voz en curso.

Los dos temas y los efectos están en `site/assets/audio/`. Los puntos de bucle de `site/music.js` están medidos en muestras de los MP3 a 44,1 kHz. El archivo del selector conserva la introducción y una repetición completa sin recodificar. Al cambiar una canción, vuelve a medir sus puntos de bucle y ajusta o retira el límite de bytes de esa pista.

En el selector, usa las flechas para cambiar de personaje y arrastra el modelo para girarlo. El botón **Ampliar el baile** de la barra inferior permite ver los grupos en grande y seguir eligiendo personajes. Pulsa `Esc` o **Volver** para recuperar la cuadrícula. Puedes compartir un personaje con su enlace directo, por ejemplo `?skin=apollo#skins` para Neco Noel. Las escenas proceden del mod. Bebop aparece con sus cuatro acompañantes, Kelvin va en trineo y Rat King conserva la pose fija del trono.

## Descargas

Cada personaje tiene cuatro ZIP. Para la skin y sus efectos, elige **Big Model** u **Original Size**. Ambos usan el mismo nombre de VPK para ese héroe. Puedes elegir un tamaño distinto para cada personaje. Desactiva el paquete global de skins antes de usar las individuales. Los otros dos ZIP contienen las animaciones del HUD y el audio, respectivamente. El mod completo se actualiza en [GameBanana](https://gamebanana.com/mods/721867).

La bienvenida consulta el total de descargas del proyecto en `/api/downloads`. Actualiza el dato cada cinco minutos mientras la página está visible. Si falla la conexión, identifica la última cifra guardada. Los diálogos en español e inglés se mantienen en `site/conversations.js` y las fichas de los ZIP en `site/mod-contents.js`. Al cambiar los paquetes en GameBanana, revisa también los nombres, las variantes y las compatibilidades de las fichas.

## Vista previa local con descargas

Con los recursos ya generados, necesitas Python 3.10 o posterior y la carpeta `C:\TODO SOBRE MODELADO DEADLOCK\mod completado\PERSONAJE DEADLOCK INDIVIDUAL` con una subcarpeta por héroe y cuatro ZIP en cada una.

Desde la raíz del repositorio, inicia el servidor.

```powershell
py -3 tools/preview.py
```

Abre [el inicio](http://127.0.0.1:4175/), [la selección de Bebop](http://127.0.0.1:4175/?skin=bebop#skins) o [los donadores](http://127.0.0.1:4175/#donors). El servidor escucha únicamente en `127.0.0.1` y sirve los ZIP directamente desde sus carpetas. Para detenerlo, pulsa `Ctrl+C`.

Si sustituyes un ZIP, ejecuta `py -3 tools/build_downloads.py` para comprobar la integridad de los archivos y actualizar `site/skins-downloads.json`. Reinicia el servidor si cambian los nombres o tamaños. Ambos scripts admiten `--archives` para indicar otra carpeta de mods individuales.

## Regenerar los recursos en Windows

Para reconstruir los recursos desde los mods se necesitan Python, Node.js con npm y los ZIP originales. Instala las dependencias desde la raíz del proyecto.

```powershell
py -m pip install vpk==1.4.0 Pillow
npm ci
```

Descarga la CLI de **Source 2 Viewer 20.1 para Windows x64** desde las [versiones de ValveResourceFormat](https://github.com/ValveResourceFormat/ValveResourceFormat/releases). Extrae el paquete completo en `.work/s2v/` para que `Source2Viewer-CLI.exe`, `libSkiaSharp.dll` y `spirv-cross.dll` queden juntos en esa carpeta.

Para reconstruir todo con las rutas predeterminadas, ejecuta estos pasos en orden.

```powershell
py tools/build_downloads.py
py tools/build_portraits.py
py tools/extract_dances.py
py tools/pack_dances.py
py tools/build_bebop.py --output site/assets/dances/bebop.glb
py tools/build_village.py
npm run measure
npm run build
```

- El primer script verifica los ZIP y genera el índice. Los siguientes extraen los retratos, modelos y animaciones de los héroes. Ejecuta `build_bebop.py` después de `pack_dances.py` para conservar la escena de cinco personajes.
- `build_village.py` extrae la aldea y la luna de `Neco Arc - Hideout, Rem Room and Menus.zip`, la edición normal del refugio. Combina las 16 partes de la aldea y la luna en `site/assets/village/village.glb`, con la animación original de 80 segundos. Para usar otra ruta, pasa `--archive` con el nombre completo del ZIP.
- `npm run measure` calcula los encuadres de las 44 escenas en `site/skins-models.json`. `npm run build` compila `client/stage.js` y `client/village.js` en `site/character-stage.js`.

## Mantenimiento de la interfaz

La navegación está en `site/story.js`. El cuadro de donadores se actualiza desde `site/supporter-board.js`. Las expresiones de Neco-Arc se dibujan en `site/speaker.js`. Edita el inicio, los diálogos y las opciones en `site/conversations.js`. Mantén las mismas rutas para ambos idiomas.

En escritorio, los 44 retratos se distribuyen en tres filas en V. En vertical se reparten en seis filas. Si sustituyes las ilustraciones de las casillas, ejecuta `py -3 tools/build_portraits.py --frames-only` para recalcular los márgenes transparentes.

El selector usa `site/selector.js`, `site/selector.css` y los índices `site/skins-*.json`. El resto de la presentación está en `site/story.css`. Los cambios directos en estos archivos se ven al recargar. Si editas los módulos 3D de `client/`, ejecuta `npm run build`.

## GitHub Pages y descargas públicas

GitHub Actions publica `site/` cuando se suben cambios de esa carpeta o del flujo de publicación a `main`. Incluye los modelos, los retratos y la aldea. El servidor local y los ZIP quedan fuera del despliegue.

El mod completo se distribuye en GameBanana. Los [176 ZIP individuales](https://github.com/AruHonshou/Great-Cat-s-Village-R/releases/tag/individual-2026-12-14) están en GitHub Releases. En `site/skins-downloads.json`, cada entrada conserva el nombre original en `filename` y el nombre público en `asset`. La vista previa usa `/downloads/<héroe>/<archivo>`. La web pública usa `downloadBase` de `site/site-config.js` y el nombre público.

Para publicar una actualización, regenera el índice y sube los 176 ZIP a una nueva versión de GitHub Releases con los nombres del campo `asset`. Verifica los archivos y publica la versión antes de cambiar `downloadBase` y el enlace de este documento. Conserva las versiones anteriores para que sus enlaces sigan funcionando. El contador de GameBanana y el listado de donadores usan `apiBase` por separado.

## Créditos

- AruHonshou creó todos los modelos de Neco-Arc de este mod. El modelo de JustNerro fue su inspiración.
- La aldea procede de **MELTY BLOOD: TYPE LUMINA**, de TYPE-MOON y Project LUMINA. Eiton realizó la conversión 3D original y AruHonshou la adaptación al refugio.
- Consulta las licencias de [Three.js](site/three-license.txt), [meshoptimizer](site/meshoptimizer-license.txt) y [Zen Kaku Gothic New](site/assets/fonts/LICENSE).
