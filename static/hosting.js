/* BoarED hosting map — game id -> GitHub Pages site.
 *
 * Each game is published as its own GitHub Pages project site under
 * https://oqureqzz.github.io/. Keep the trailing slash on every URL.
 *
 * If an entry is commented out, that game falls back to games/<id>/index.html
 * on the menu site (which only works if the games/ folder is uploaded next to
 * the menu). Local preview: `python serve.py` serves this file as an empty map
 * so the local games/ folder is used, and `python serve.py --split` generates
 * a map pointing at the local split game server.
 */
window.BOARED_HOSTS = {
  'postal2':      'https://oqureqzz.github.io/boared-postal2/',
  'gta-v':        'https://oqureqzz.github.io/boared-gta-v/',
  'happywheels':  'https://oqureqzz.github.io/boared-happy-wheels/',
  'cs2':          'https://oqureqzz.github.io/boared-cs2/',
  'codz':         'https://oqureqzz.github.io/boared-cod-zombies/',
  'celeste':      'https://oqureqzz.github.io/boared-celeste/',
  'cruelty':      'https://oqureqzz.github.io/boared-cruelty-squad/',
  'minecraft':    'https://oqureqzz.github.io/boared-minecraft/',
  'sanandreas':   'https://oqureqzz.github.io/boared-gta/',
  'gangbeasts':   'https://oqureqzz.github.io/boared-gang-beasts/',
  'geometrydash': 'https://oqureqzz.github.io/boared-geometry-dash/'
};
