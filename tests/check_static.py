"""Checks for static deployment paths and the preserved evidence galleries."""
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]


class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.paths = []
        self.fragments = []
        self.slides = []
        self.headings = Counter()
        self.meta = {}
        self.in_ld = False
        self.ld = ''

    def handle_data(self, data):
        if self.in_ld:
            self.ld += data

    def handle_endtag(self, tag):
        if tag == 'script':
            self.in_ld = False

    def handle_starttag(self, tag, attrs):
        data = dict(attrs)
        if data.get('id'):
            self.ids.append(data['id'])
        if tag in ('h1', 'h2', 'h3', 'h4', 'h5', 'h6'):
            self.headings[tag] += 1
        for key in ('src', 'href', 'data-src'):
            value = data.get(key, '')
            if not value:
                continue
            if value.startswith('#'):
                self.fragments.append(value[1:])
            elif not urlsplit(value).scheme and not value.startswith('//'):
                self.paths.append(value.split('#')[0].split('?')[0])
        for cand in data.get('srcset', '').split(','):
            url = cand.strip().split(' ')[0]
            if url:
                self.paths.append(url)
        if tag == 'meta':
            self.meta[data.get('property') or data.get('name') or ''] = data.get('content', '')
        if tag == 'script' and data.get('type') == 'application/ld+json':
            self.in_ld = True
        if 'evidence-slide' in data.get('class', '').split():
            self.slides.append(data)


doc = Document()
doc.feed((ROOT / 'index.html').read_text(encoding='utf-8'))
duplicates = [key for key, count in Counter(doc.ids).items() if count > 1]
missing = [value for value in doc.paths if not (ROOT / value).is_file()]
missing_fragments = [value for value in doc.fragments if value and value not in doc.ids]
assert not duplicates, f'Duplicate IDs: {duplicates}'
assert not missing, f'Missing relative assets: {missing}'
assert not missing_fragments, f'Missing fragment targets: {missing_fragments}'
assert doc.headings['h1'] == 1, 'Expected one H1'
assert len(doc.slides) == 25, f'Expected 25 evidence slides, got {len(doc.slides)}'
assert Counter(slide.get('data-gallery') for slide in doc.slides) == {'posbarber': 12, 'aqer': 13}
assert all(slide.get('data-src') and slide.get('data-title') for slide in doc.slides)
import json
canonical = 'https://palacios-2004.github.io/EduardoPalacios/'
assert doc.meta.get('og:url') == canonical
for key in ('og:image', 'twitter:image'):
    assert doc.meta[key].startswith(canonical), key
    local = ROOT / doc.meta[key][len(canonical):]
    assert local.is_file(), f'{key} file missing: {local}'
assert doc.meta.get('twitter:card') == 'summary_large_image' and doc.meta.get('og:locale') == 'es_MX'
ld = json.loads(doc.ld)
nodes = {node['@type']: node for node in ld['@graph']}
assert {'ProfilePage', 'WebSite', 'Person', 'Organization'} <= set(nodes), set(nodes)
person = nodes['Person']
assert person['url'] == canonical and nodes['ProfilePage']['mainEntity']['@id'] == person['@id']
assert nodes['Organization']['founder']['@id'] == person['@id']
ids = {node['@id'] for node in ld['@graph']}
def ld_refs(value, top=True):
    # Every {"@id": ...} object below the top-level nodes, at any depth and inside lists.
    if isinstance(value, dict):
        if not top and '@id' in value:
            yield value['@id']
        for v in value.values():
            yield from ld_refs(v, False)
    elif isinstance(value, list):
        for v in value:
            yield from ld_refs(v, False)
refs = [r for node in ld['@graph'] for r in ld_refs(node)]
assert refs, 'JSON-LD graph should link its nodes'
assert all(r in ids for r in refs), f'Dangling JSON-LD references: {set(refs) - ids}'
# Omnia is the company Eduardo founded: modelled as Organization.founder, never as employment.
assert 'worksFor' not in person and 'employee' not in nodes['Organization'], 'founder relation must not be presented as employment'
# V4: evidence is served as WebP, fonts are self-hosted and preloaded
assert not [p for p in doc.paths if p.startswith('assets/projects/') and not p.endswith('.webp')], 'project evidence should be WebP'
# Legacy PNG captures stay published at their old URLs (compatibility only): one per full-size WebP,
# never referenced by the page, stylesheets or scripts, so they are never loaded by V4.
legacy = sorted(p.stem for p in (ROOT / 'assets/projects').glob('*.png'))
full_webp = sorted(p.stem for p in (ROOT / 'assets/projects').glob('*.webp') if not p.stem.endswith('-760'))
assert len(legacy) == 25 and legacy == full_webp, f'legacy PNGs must mirror the 25 WebP captures: {legacy}'
site_code = [ROOT / 'index.html', ROOT / 'style.css', *(ROOT / 'css').glob('*.css'), *(ROOT / 'js').glob('*.js')]
png_refs = [f.name for f in site_code if __import__('re').search(r'projects/[\w-]+\.png', f.read_text(encoding='utf-8'))]
assert not png_refs, f'legacy PNGs must not be referenced: {png_refs}'
# Terminology: OMS is spelled out once, at its first (and only) mention.
page_text = (ROOT / 'index.html').read_text(encoding='utf-8')
assert page_text.count('Order Management System (OMS)') == 1 and page_text.count('OMS') == 1, 'OMS must be explained once'
for font in ('geist-latin-var', 'geist-mono-latin-var', 'instrument-serif-latin-italic'):
    assert (ROOT / f'assets/fonts/{font}.woff2').is_file(), font
assert (ROOT / 'assets/fonts/OFL.txt').is_file(), 'font license must ship with the fonts'
import re
stylesheets = [p for p in doc.paths if p.endswith('.css')]
assert {'style.css', 'css/gallery.css', 'css/v4.css'} <= set(stylesheets), stylesheets
for sheet in stylesheets:
    css_path = ROOT / sheet
    # Quoted urls are consumed whole, so url(...) text inside an inline SVG data URI is never read as a path.
    found = re.finditer(r'url\(\s*(?:"([^"]*)"|\'([^\']*)\'|([^)\'"]*))\s*\)', css_path.read_text(encoding='utf-8'))
    for url in (next(g for g in m.groups() if g is not None).strip() for m in found):
        if url.startswith(('data:', '#', 'http:', 'https:')):
            continue
        # CSS urls resolve against the stylesheet's own folder.
        assert (css_path.parent / url.split('?')[0].split('#')[0]).resolve().is_file(), f'{sheet}: url missing: {url}'
assert not (ROOT / 'script.js').exists(), 'obsolete script.js should not be shipped'

# ---- V5.2 professional positioning and editorial decisions ----
page = (ROOT / 'index.html').read_text(encoding='utf-8')
CV_PATH = 'assets/docs/CV_Eduardo_Palacios_FullStack_Developer.pdf'
assert 'epalaciosmx' not in page, 'personal Instagram must not appear in the professional portfolio'
assert not re.search(r'\+?52[\s-]?81\d{2}[\s-]?\d{3}[\s-]?\d{3,4}|8131342191', page), 'phone number must not be published'
assert 'contratación' not in page and 'Tecnología que trabaja para tu negocio' not in page, 'no commercial hiring copy for Omnia'
title = re.search(r'<title>(.*?)</title>', page).group(1)
assert 'Eduardo Palacios' in title and 'Full-Stack' in title, title
h1 = re.sub(r'<[^>]+>', ' ', re.search(r'<h1[^>]*>(.*?)</h1>', page, re.S).group(1))
assert 'Eduardo Palacios' in h1 and 'Full-Stack' in h1, h1
hero = page[page.index('id="inicio"'):page.index('</section>', page.index('id="inicio"'))]
assert re.search(r'class="hero-actions".*?href="' + re.escape(CV_PATH) + '"', hero, re.S), 'CV must be a hero action'
header = page[page.index('<header'):page.index('</header>')]
assert header.count('href="' + CV_PATH + '"') >= 2, 'CV must be reachable from the header CTA and the navigation menu'
exp = page[page.index('journey-exp'):page.index('</ol>', page.index('journey-exp'))]
exp_items = re.findall(r'<span class="mono">(.*?)</span><b>(.*?)</b>', exp)
assert [b for _, b in exp_items] == ['Desarrollador de Software Full-Stack · Independiente', 'Project Management Intern · Order Management System (OMS)', 'Desarrollador de Aplicaciones Móviles'], exp_items
# ---- V5.2 stage 2: evidence ----
def article(cid):
    i = page.index(f'aria-labelledby="{cid}"'); return page[i:page.index('</article>', i)]
pos, aqer, omnia = article('c1'), article('c2'), article('c3')
assert 'App móvil Android' in pos and 'Arquitectura web' in pos, 'POS case must explain the Android → web evolution'
assert 'Playwright' in pos and 'Playwright' not in aqer and 'Playwright' not in omnia, 'Playwright only where the CV states E2E tests'
for a in (pos, aqer, omnia): assert 'class="case-type"' in a and 'class="case-deep"' in a and 'Código privado' in a
assert 'Producto propio' in omnia and 'Proyecto académico' in page
caps = page[page.index('id="capacidades"'):page.index('</section>', page.index('id="capacidades"'))]
areas = re.findall(r'<li class="reveal[^"]*"[^>]*><h3>(.*?)</h3>', caps)
assert areas == ['Frontend', 'Backend', 'Bases de datos', 'Integraciones', 'Infraestructura y despliegue', 'Automatización', 'IA aplicada', 'Pruebas automatizadas', 'Análisis de procesos'], areas
assert not re.search(r'\d+\s*%', re.sub(r'<[^>]+>', ' ', caps)), 'no percentage scores for skills'
assert 'Calidad verificable' in caps and 'tree/main/tests' in caps
n_suites = len([f for f in (ROOT / 'tests').iterdir() if f.suffix in ('.cjs', '.py') and f.stem not in ('serve', 'perf-compare', 'contrast_pixels')])
assert f'{n_suites} suites' in caps, f'quality block must state the real number of suites ({n_suites})'
assert 'id="laboratorio"' in page and page.index('id="laboratorio"') < page.index('id="biz"'), 'simulator lives in its own lab section'
assert 'class="bento"' not in page
# ---- V5.2 stage 3: information architecture (the order the recruiter reads) ----
order = [m.group(1) for m in re.finditer(r'<section[^>]*?\bid="([^"]+)"', page)]
order = [i for i in order if i in ('inicio', 'perfil', 'casos', 'trayectoria', 'capacidades', 'laboratorio', 'metodo', 'contacto')]
assert order == ['inicio', 'perfil', 'casos', 'trayectoria', 'capacidades', 'laboratorio', 'metodo', 'contacto'], order
assert page.index('class="section spot-sec enfoque"') > page.index('id="laboratorio"') and page.index('class="section spot-sec enfoque"') < page.index('id="metodo"'), 'enfoque opens "Cómo trabajo"'
for legacy in ('proyectos', 'experiencia', 'educacion', 'idiomas', 'habilidades', 'sobre-mi', 'biz', 'omnia', 'omnia-case'):
    assert f'id="{legacy}"' in page, f'legacy anchor #{legacy} must keep working'
assert 'href="#laboratorio"' in page
# dates and roles in the timeline must match the published CV (verified when pdftotext is available)
import shutil, subprocess
if shutil.which('pdftotext'):
    cv = subprocess.run(['pdftotext', str(ROOT / CV_PATH), '-'], capture_output=True, text=True).stdout
    flat = re.sub(r'\s+', ' ', cv)
    for needle in ['Desarrollador de Software Full-Stack | Independiente · Abr 2026 – Actualidad', 'Ago – Dic 2025', 'Desarrollador de Aplicaciones Móviles', 'May – Ago 2024',
                   'Septiembre 2024 – Abril 2026', 'Carrera finalizada', 'Septiembre 2022 – Agosto 2024', 'Inglés: Intermedio']:
        assert needle in flat, f'CV no longer contains: {needle}'
    # every stack shown in a case must be the stack the CV lists for that project
    for case_stack, cv_stack in [('Node.js · Express · PostgreSQL · Prisma · Firebase Auth · Playwright', 'Node.js · Express · PostgreSQL · Prisma ORM · Firebase Auth · Playwright'),
                                 ('Next.js · TypeScript · PostgreSQL · Prisma · Render', 'Next.js · TypeScript · PostgreSQL · Prisma ORM · Render'),
                                 ('Next.js · TypeScript · React · Tailwind CSS · PostgreSQL · Prisma · Railway', 'Next.js · TypeScript · React · Tailwind CSS · PostgreSQL · Prisma ORM · Railway'),
                                 ('Next.js · TypeScript · Node.js · PostgreSQL · Firebase Auth · Playwright', 'Next.js · TypeScript · Node.js · PostgreSQL · Firebase Auth · Playwright'),
                                 ('HTML · CSS · JavaScript · Firebase · MercadoPago Sandbox', 'HTML · CSS · JavaScript · Firebase · MercadoPago Sandbox')]:
        assert case_stack in page, f'case stack missing: {case_stack}'
        assert cv_stack in flat, f'CV no longer lists: {cv_stack}'
    assert 'inicialmente como aplicación móvil y posteriormente modernizado hacia una arquitectura web' in flat
    print('CV cross-check: timeline dates and roles found in the published CV')
else:
    print('CV cross-check skipped: pdftotext not available')
print('Static paths (incl. srcset), fragments, unique IDs, heading, 25 gallery slides, social metadata, JSON-LD graph, WebP evidence and fonts: OK')
