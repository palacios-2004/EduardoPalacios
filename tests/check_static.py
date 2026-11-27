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
print('Static paths, fragments, unique IDs, heading and 25 gallery slides: OK')
