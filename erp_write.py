"""Review and PATCH existing OData plan entities. No live request without explicit CLI options."""
import argparse
from decimal import Decimal
import getpass
import http.client
from http.cookies import SimpleCookie
import json
import re
from pathlib import Path
import sys
from urllib.parse import quote, urlsplit

PROP = 'MasterDemand/proposal-1'
REVIEW = 'MasterDemand/review-1'


def quantity(v):
    if type(v) not in (int, float, str) or not re.fullmatch(r'\d+(\.\d+)?([Ee][-+]?\d{1,3})?', str(v)):
        raise ValueError('Invalid quantity')
    n = Decimal(str(v))
    if not n.is_finite() or not 0 <= n <= 10**12 or (n and n < Decimal('1e-100')):
        raise ValueError('Quantity outside supported range')
    return n


def validate(proposal):
    rows = proposal['rows']
    if proposal['format'] != PROP or not isinstance(rows, list) or not 1 <= len(rows) <= 100:
        raise ValueError('Expected 1 to 100 scheduled items')
    seen = set()
    for row in rows:
        if set(row) != {'articolo', 'mese', 'quantita'}:
            raise ValueError('Unexpected proposal fields')
        item = row['articolo']
        if not isinstance(item, str) or not item.isprintable() or not item.strip() or len(item) > 125:
            raise ValueError('Invalid item')
        if not re.fullmatch(r'\d{4}-(0[1-9]|1[0-2])', row['mese']) or row['mese'] != rows[0]['mese']:
            raise ValueError('Use one month per proposal')
        if item in seen or quantity(row['quantita']) <= 0:
            raise ValueError('Duplicate item or non-positive quantity')
        seen.add(item)
    return rows


def target(config, row):
    u = urlsplit(config['collection'])
    if (u.scheme != 'https' or not u.hostname or u.username is not None or u.fragment or u.query
            or not u.path.strip('/') or '\\' in u.netloc):
        raise ValueError('Use an HTTPS entity set URL without credentials, query or fragment')
    keys = [(config['item'], row['articolo']), (config['month'], row['mese'])]
    keys.extend(config.get('fixed', {}).items())
    names = [name for name, _ in keys] + [config['quantity']]
    if len(set(names)) != len(names) or not all(re.fullmatch(r'[A-Za-z_]\w*', n) for n in names):
        raise ValueError('Invalid or duplicate OData fields')
    if not all(isinstance(v, str) and v.isprintable() for _, v in keys):
        raise ValueError('String keys required')
    fields = ','.join(k+"='"+quote(v.replace("'", "''"), safe="'")+"'" for k, v in keys)
    return u, u.path.rstrip('/')+'('+fields+')', keys


def exchange(config, row, token, approved=None):
    """Re-read before each conditional write. Never follow redirects or retry a PATCH."""
    u, path, keys = target(config, row)
    conn = http.client.HTTPSConnection(u.hostname, u.port or 443, timeout=30)
    try:
        headers = {'Accept':'application/json', 'Authorization':'Bearer '+token, 'X-CSRF-Token':'Fetch'}
        conn.request('GET', path, headers=headers)
        response = conn.getresponse()
        if response.status != 200:
            raise ValueError(f'GET failed ({response.status})')
        raw = response.read(2_000_001)
        if len(raw) > 2_000_000:
            raise ValueError('Entity too large')
        entity = json.loads(raw)
        entity = entity.get('d', entity)
        if any(entity.get(k) != v for k, v in keys):
            raise ValueError('Remote identity mismatch')
        tag = response.getheader('ETag') or entity.get('@odata.etag') or entity.get('__metadata', {}).get('etag')
        if not isinstance(tag, str) or not re.fullmatch(r'(?:W/)?"[^"\r\n]+"', tag):
            raise ValueError('A resource-specific ETag is required')
        current = entity[config['quantity']]
        prior = quantity(current)
        desired = quantity(row['quantita'])
        info = {'row':row, 'previous':str(prior), 'etag':tag}
        if approved is None:
            return info
        if info != approved:
            raise ValueError('Remote value or ETag changed. Preview again')
        if prior == desired:
            return 'unchanged'
        csrf = response.getheader('X-CSRF-Token')
        if not csrf or csrf.lower() in ('fetch', 'required'):
            raise ValueError('Missing SAP CSRF token')
        jar = SimpleCookie()
        for key, value in response.getheaders():
            if key.lower() == 'set-cookie':
                jar.load(value)
        headers.update({'If-Match':tag, 'X-CSRF-Token':csrf, 'Content-Type':'application/json'})
        if jar:
            headers['Cookie'] = '; '.join(k+'='+v.coded_value for k, v in jar.items())
        number = format(desired, 'f')
        value = json.dumps(number) if isinstance(current, str) else number
        body = '{'+json.dumps(config['quantity'])+':'+value+'}'
        conn.request('PATCH', path, body=body, headers=headers)
        reply = conn.getresponse()
        if reply.status not in (200, 204):
            raise ValueError(f'PATCH status {reply.status}. Check the ERP before retrying')
        return 'updated'
    finally:
        conn.close()


def load(file):
    if file.stat().st_size > 1_000_000:
        raise ValueError('File exceeds 1 MB')
    return json.loads(file.read_bytes())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('proposal', type=Path)
    parser.add_argument('--config', type=Path, help='Trusted local endpoint and key mapping')
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--preview', type=Path, help='GET current values and save a new review file')
    group.add_argument('--apply', type=Path, help='Check a prior review, then request confirmation')
    args = parser.parse_args()
    rows = validate(load(args.proposal))
    config = load(args.config) if args.config else None
    if config:
        for row in rows:
            target(config, row)
    if not (args.preview or args.apply):
        print(len(rows), 'valid items. Offline only.')
        return
    if not config:
        parser.error('Supply --config for live use')
    print('Destination', config['collection'], '· field', config['quantity'])
    if args.apply:
        approved = load(args.apply)
        if (approved['format'] != REVIEW or approved['config'] != config or
                [x['row'] for x in approved['reviews']] != rows):
            raise ValueError('Proposal or destination differs from review')
    token = getpass.getpass('Bearer token: ')
    if not token:
        raise ValueError('Missing token')
    reviews = [exchange(config, row, token) for row in rows]
    for entry in reviews:
        row = entry['row']
        print(row['mese'], row['articolo'], entry['previous'], '->', row['quantita'])
    if args.preview:
        with args.preview.open('x', encoding='utf-8') as f:
            json.dump(dict(format=REVIEW,config=config,reviews=reviews), f, ensure_ascii=False, indent=2)
        print('Preview saved. No writes.')
        return
    if reviews != approved['reviews']:
        raise ValueError('Stale review. No writes.')
    if input('Non-atomic updates. Type APPLY to submit reviewed changes: ') != 'APPLY':
        return
    for entry in reviews:
        row = entry['row']
        print('Checking', row['articolo'], flush=True)
        print(exchange(config, row, token, entry), flush=True)


if __name__ == '__main__':
    try:
        main()
    except (ValueError, KeyError, TypeError, AttributeError, OSError, http.client.HTTPException, EOFError) as exc:
        sys.exit(f'Stopped. Verify any submitted changes before retrying. {exc}')
