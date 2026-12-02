#!/usr/bin/env python3
"""SEO validator for Alif Meem city pages (Task 0).

Crawls the rendered output of all 854 city pages served by the local
server (or --base) and checks every page against the audit rubric:

  title length 50-60 and unique across pages
  meta description 140-160 chars, unique, contains a CTA
  exactly one H1
  H2s containing the city name: at most 4 of 15
  og:title / og:description / og:image / og:url present
  twitter:card (+ twitter:title / twitter:description) present
  JSON-LD parses; Organization, Place, BreadcrumbList, FAQPage present
  canonical present and its host recorded (compare with --expected-host)
  internal links resolve (each unique internal path checked once)
  slug present in sitemap.xml

Usage:
  npm run build
  PORT=3000 HOST=127.0.0.1 node dist/server.mjs
  python3 scripts/seo-validate.py --base http://127.0.0.1:3000 --out seo-baseline.json

Exit code 0 when every check passes on every page, 1 otherwise.
CTA word list (whole-word, case-insensitive): see, check, view, find,
explore, discover, plan, compare, bookmark, save, get. A meta description
passes the CTA check when it contains at least one of these words.
"""
import argparse
import concurrent.futures
import html
import json
import re
import sys
import urllib.request
import urllib.error
from collections import Counter
from datetime import datetime, timezone
from urllib.parse import urlparse

CTA_WORDS = {'see', 'check', 'view', 'find', 'explore', 'discover',
             'plan', 'compare', 'bookmark', 'save', 'get'}
PROVINCES = {'punjab', 'sindh', 'khyber-pakhtunkhwa', 'balochistan',
             'azad-kashmir', 'gilgit-baltistan', 'islamabad'}
CITY_RE = re.compile(r'^/([a-z-]+)/([a-z0-9-]+)$')
WORD_RE = re.compile(r"[a-z0-9]+")


def fetch(url, method='GET', timeout=30):
    req = urllib.request.Request(url, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()


def get_text(url, timeout=30):
    _, body = fetch(url, timeout=timeout)
    return body.decode('utf-8', errors='replace')


def head_or_get(url, timeout=15):
    """Return True when the URL resolves (HEAD first, GET fallback)."""
    try:
        status, _ = fetch(url, method='HEAD', timeout=timeout)
        return 200 <= status < 400
    except urllib.error.HTTPError as e:
        return 200 <= e.code < 400
    except Exception:
        try:
            status, _ = fetch(url, method='GET', timeout=timeout)
            return 200 <= status < 400
        except Exception:
            return False


def strip_tags(s):
    return html.unescape(re.sub(r'<[^>]+>', '', s)).strip()


def check_page(args, slug, page_html, sitemap_slugs):
    prov, city_slug = slug.split('/', 1)
    head = page_html.split('</head>', 1)[0]
    body = page_html.split('</head>', 1)[1] if '</head>' in page_html else ''
    main = re.search(r'<main>(.*?)</main>', page_html, re.S)
    main_html = main.group(1) if main else body

    c = {'slug': slug, 'url': f"{args.base}/{slug}"}

    # --- title ---
    m = re.search(r'<title>(.*?)</title>', head, re.S)
    title = strip_tags(m.group(1)) if m else ''
    c['title'] = title
    c['title_len'] = len(title)
    c['title_ok'] = 50 <= len(title) <= 60

    # --- meta description ---
    m = re.search(r'<meta name="description" content="([^"]*)"', head)
    meta = html.unescape(m.group(1)) if m else ''
    c['meta'] = meta
    c['meta_len'] = len(meta)
    meta_words = set(WORD_RE.findall(meta.lower()))
    c['meta_has_cta'] = bool(meta_words & CTA_WORDS)
    c['meta_ok'] = 140 <= len(meta) <= 160 and c['meta_has_cta']

    # --- headings ---
    h1s = re.findall(r'<h1[^>]*>(.*?)</h1>', main_html, re.S)
    c['h1_count'] = len(h1s)
    c['h1_ok'] = len(h1s) == 1
    h2s = [strip_tags(x) for x in re.findall(r'<h2[^>]*>(.*?)</h2>', main_html, re.S)]
    c['h2_count'] = len(h2s)
    # city display name: prefer Place JSON-LD name, fall back to slug words
    place_name = None
    for jm in re.findall(r'<script type="application/ld\+json">(.*?)</script>', head, re.S):
        try:
            d = json.loads(jm)
        except Exception:
            continue
        if isinstance(d, dict) and d.get('@type') == 'Place':
            place_name = d.get('name')
    city_name = (place_name or city_slug.replace('-', ' ')).lower()
    c['city_name'] = place_name or city_slug.replace('-', ' ')
    c['h2_city_count'] = sum(1 for h in h2s if city_name in h.lower())
    c['h2_ok'] = c['h2_city_count'] <= 4

    # --- Open Graph / Twitter ---
    def og(prop):
        mm = re.search(rf'<meta property="{prop}" content="([^"]*)"', head)
        return html.unescape(mm.group(1)) if mm else None
    c['og_title'] = og('og:title')
    c['og_description'] = og('og:description')
    c['og_image'] = og('og:image')
    c['og_url'] = og('og:url')
    c['og_ok'] = bool(c['og_title'] and c['og_description'] and c['og_image'] and c['og_url'])
    tw = re.search(r'<meta name="twitter:card" content="([^"]*)"', head)
    c['twitter_card'] = tw.group(1) if tw else None
    c['twitter_title'] = bool(re.search(r'<meta name="twitter:title"', head))
    c['twitter_description'] = bool(re.search(r'<meta name="twitter:description"', head))
    c['twitter_ok'] = bool(c['twitter_card'] and c['twitter_title'] and c['twitter_description'])

    # --- JSON-LD ---
    types = set()
    ld_ok = True
    place_ok = False
    for jm in re.findall(r'<script type="application/ld\+json">(.*?)</script>', head, re.S):
        try:
            d = json.loads(jm)
        except Exception:
            ld_ok = False
            continue
        if isinstance(d, dict):
            types.add(d.get('@type'))
            if d.get('@type') == 'Place':
                place_ok = (d.get('name', '').lower() == city_name
                            and 'geo' in d)
    c['jsonld_parse_ok'] = ld_ok
    c['jsonld_types'] = sorted(t for t in types if t)
    c['has_organization'] = 'Organization' in types
    c['has_place'] = 'Place' in types
    c['has_breadcrumb'] = 'BreadcrumbList' in types
    c['has_faq'] = 'FAQPage' in types
    c['schema_ok'] = (ld_ok and place_ok and 'Place' in types
                      and 'BreadcrumbList' in types and 'FAQPage' in types)
    c['organization_ok'] = ld_ok and 'Organization' in types

    # --- canonical ---
    cm = re.search(r'<link rel="canonical" href="([^"]*)"', head)
    c['canonical'] = cm.group(1) if cm else None
    c['canonical_host'] = urlparse(c['canonical']).netloc if c['canonical'] else None
    c['canonical_ok'] = bool(c['canonical']) and c['canonical'].rstrip('/').endswith('/' + slug)
    c['canonical_host_ok'] = (c['canonical_host'] == args.expected_host) if args.expected_host else None

    # --- internal links (recorded; resolved centrally) ---
    hrefs = re.findall(r'href="(/[^"]*)"', page_html)
    internal = set()
    for h in hrefs:
        p = h.split('#')[0].split('?')[0]
        if p.startswith('/') and not p.startswith('//'):
            internal.add(p)
    c['internal_links'] = sorted(internal)
    c['in_sitemap'] = slug in sitemap_slugs
    return c


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--base', default='http://127.0.0.1:3000')
    ap.add_argument('--expected-host', default=None,
                    help='host canonical/OG/schema URLs must use, e.g. alifmeem.net')
    ap.add_argument('--out', default='seo-baseline.json')
    ap.add_argument('--workers', type=int, default=8)
    args = ap.parse_args()
    args.base = args.base.rstrip('/')

    print(f'fetching sitemap from {args.base}/sitemap.xml ...', file=sys.stderr)
    sitemap = get_text(f'{args.base}/sitemap.xml')
    locs = re.findall(r'<loc>([^<]+)</loc>', sitemap)
    slugs = []
    sitemap_slugs = set()
    for loc in locs:
        path = urlparse(loc).path.strip('/')
        m = CITY_RE.match('/' + path)
        if m and m.group(1) in PROVINCES:
            slugs.append(path)
            sitemap_slugs.add(path)
    print(f'{len(slugs)} city pages in sitemap', file=sys.stderr)

    def fetch_one(slug):
        try:
            return slug, get_text(f'{args.base}/{slug}')
        except Exception as e:
            return slug, None

    pages = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        for slug, page_html in ex.map(fetch_one, slugs):
            if page_html is None:
                pages.append({'slug': slug, 'url': f'{args.base}/{slug}', 'fetch_ok': False})
            else:
                p = check_page(args, slug, page_html, sitemap_slugs)
                p['fetch_ok'] = True
                pages.append(p)
    pages.sort(key=lambda p: p['slug'])
    print(f'fetched {sum(1 for p in pages if p.get("fetch_ok"))}/{len(pages)} pages', file=sys.stderr)

    # uniqueness of titles / metas
    titles = Counter(p.get('title', '') for p in pages if p.get('fetch_ok'))
    metas = Counter(p.get('meta', '') for p in pages if p.get('fetch_ok'))
    for p in pages:
        p['title_unique'] = titles.get(p.get('title', ''), 0) == 1
        p['meta_unique'] = metas.get(p.get('meta', ''), 0) == 1

    # resolve internal links once per unique path
    all_paths = set()
    for p in pages:
        all_paths.update(p.get('internal_links', []))
    # skip non-page routes: /api/*, /search (query-driven), asset paths
    check_paths = sorted(p for p in all_paths
                         if not p.startswith('/api/') and p != '/search'
                         and not p.startswith('/fonts/') and not p.startswith('/style.css'))
    print(f'resolving {len(check_paths)} unique internal paths ...', file=sys.stderr)
    resolved = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        for path, ok in zip(check_paths, ex.map(lambda u: head_or_get(args.base + u), check_paths)):
            resolved[path] = ok
    broken = sorted(p for p, ok in resolved.items() if not ok)
    for p in pages:
        bl = [l for l in p.get('internal_links', []) if l in resolved and not resolved[l]]
        p['broken_links'] = bl
        p['links_ok'] = not bl
    # drop the raw link lists from the saved output (keep counts + broken only)
    for p in pages:
        p['internal_link_count'] = len(p.pop('internal_links', []))

    def passing(key):
        return sum(1 for p in pages if p.get('fetch_ok') and p.get(key))

    n = len(pages)
    summary = {
        'generated_at': datetime.now(timezone.utc).isoformat(),
        'base': args.base,
        'expected_host': args.expected_host,
        'pages': n,
        'fetched_ok': sum(1 for p in pages if p.get('fetch_ok')),
        'checks': {
            'title_50_60': passing('title_ok'),
            'title_unique': passing('title_unique'),
            'meta_140_160_cta': passing('meta_ok'),
            'meta_unique': passing('meta_unique'),
            'exactly_one_h1': passing('h1_ok'),
            'h2_city_max_4': passing('h2_ok'),
            'og_complete': passing('og_ok'),
            'twitter_complete': passing('twitter_ok'),
            'jsonld_parse_ok': passing('jsonld_parse_ok'),
            'has_organization': passing('has_organization'),
            'schema_ok_place_breadcrumb_faq': passing('schema_ok'),
            'organization_ok': passing('organization_ok'),
            'canonical_ok': passing('canonical_ok'),
            'canonical_host_ok': passing('canonical_host_ok') if args.expected_host else None,
            'internal_links_resolve': passing('links_ok'),
            'in_sitemap': passing('in_sitemap'),
        },
        'canonical_hosts': dict(Counter(p.get('canonical_host') for p in pages if p.get('fetch_ok'))),
        'broken_internal_paths': broken,
        'duplicate_titles': {t: c for t, c in titles.items() if c > 1},
        'duplicate_metas': {m: c for m, c in metas.items() if c > 1},
    }
    out = {'summary': summary, 'pages': pages}
    with open(args.out, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(json.dumps(summary, indent=1))
    print(f'saved {args.out}', file=sys.stderr)
    all_ok = all(v == n for k, v in summary['checks'].items() if v is not None)
    return 0 if all_ok else 1


if __name__ == '__main__':
    sys.exit(main())
