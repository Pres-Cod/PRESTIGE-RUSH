"""Build index.html (the live page, pictures loaded from public/) and dist/index.html (one self-contained file). three.js loads from a CDN."""
import base64, hashlib, json, pathlib, re

root = pathlib.Path(__file__).parent
pub = root / 'public'
code = ["import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';"]
for name in ['audio', 'i18n', 'design', 'progress', 'rivals', 'device', 'photos', 'textures', 'art', 'people', 'scans', 'nepal', 'animals', 'obstacles', 'buildings', 'roadside', 'lens', 'scene', 'game']:
    src = (pub / 'js' / f'{name}.js').read_text()
    src = re.sub(r"^import\s[^;]*?from\s+'[^']+';\n", '', src, flags=re.M)
    code.append(re.sub(r'^export (?=(async |const|function|class))', '', src, flags=re.M))
logo = 'data:image/png;base64,' + base64.b64encode((pub / 'assets/prestige-logo.png').read_bytes()).decode()
js = '\n'.join(code).replace("loadImg('./assets/prestige-logo.png')", "loadImg(document.querySelector('.brand-logo').src)")

# Stamp the multi-file version, so browsers never combine files saved from different versions
page = (pub / 'index.html').read_text()
stamp = hashlib.sha1(b''.join(p.read_bytes() for p in sorted([*pub.glob('js/*.js'), pub / 'styles.css']))).hexdigest()[:10]
imports = {'three': './vendor/three.module.min.js', **{f'./js/{p.name}': f'./js/{p.name}?v={stamp}' for p in sorted(pub.glob('js/*.js'))}}
page = re.sub(r'(<script type="importmap">).*?(</script>)', lambda m: m[1] + json.dumps({'imports': imports}, indent=2) + m[2], page, flags=re.S)
page = re.sub(r'(js/game\.js|styles\.css)(\?v=\w+)?"', rf'\1?v={stamp}"', page.split('</script>', 1)[0]) + '</script>' + re.sub(r'js/game\.js(\?v=\w+)?"', f'js/game.js?v={stamp}"', page.split('</script>', 1)[1])
(pub / 'index.html').write_text(page)

html = re.sub(r'(js/game\.js|styles\.css)\?v=\w+', r'\1', page)
html = re.sub(r'\s*<script type="importmap">.*?</script>', '', html, flags=re.S)
html = re.sub(r'\s*<link rel="icon"[^>]*>', '', html)
html = html.replace('<link rel="stylesheet" href="./styles.css" />', '<style>\n' + (pub / 'styles.css').read_text() + '</style>')
html = html.replace('<script type="module" src="./js/game.js"></script>', '<script type="module">\n' + js + '</script>')

# The live page fetches its pictures from public/, so phones show the loading screen at once and skip what they do not need
live = html.replace('./assets/', './public/assets/')

# dist/ keeps everything inside one file, which works from anywhere
packed = html.replace('./assets/prestige-logo.png', logo)
for name in ['visit-nepal', 'gaurav-nepali']:
    packed = packed.replace(f'./assets/{name}.png', 'data:image/png;base64,' + base64.b64encode((pub / f'assets/{name}.png').read_bytes()).decode())
for image in sorted((pub / 'assets/photos').glob('*.jpg')):
    packed = packed.replace(f'./assets/photos/{image.name}', 'data:image/jpeg;base64,' + base64.b64encode(image.read_bytes()).decode())
assert './' not in re.sub(r'base64,[^"]+', '', packed), 'a local file reference was left behind'
for used in set(re.findall(r'\./(public/assets/[\w./-]+)', live)):
    assert (root / used).exists(), f'{used} is missing'
for image in (pub / 'assets/photos').glob('*.jpg'):
    assert image.stem.endswith('-n') or (image.parent / 'small' / image.name).exists(), f'no phone-size copy of {image.name}'
(root / 'dist').mkdir(exist_ok=True)
(root / 'dist/index.html').write_text(packed)
# Any address on the site opens the game
(root / 'dist/_redirects').write_text('/* /index.html 200\n')
(root / 'index.html').write_text(live)
(root / '_redirects').write_text('/* /index.html 200\n')
print(len(live), 'bytes live,', len(packed), 'bytes packed')
