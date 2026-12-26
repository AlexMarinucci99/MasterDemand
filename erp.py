"""Read-only OData import. No stored credentials or redirects."""
import argparse
import getpass
import http.client
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit

FIELDS='mese articolo famiglia macchina baseline finale storico lag ordini consumi velocita oee gp costo_eccesso costo_urgenza'.split()
OPTIONAL='lotto setup materiale lead_time scorta scorta_min arrivi costo_reale alt_setup alt_macchina alt_velocita alt_oee'.split()


def read_url(url,token):
    u=urlsplit(url)
    if u.scheme!='https' or not u.hostname or u.username is not None or u.fragment:
        raise ValueError('Provide an HTTPS endpoint without embedded credentials.')
    conn=http.client.HTTPSConnection(u.hostname,u.port or 443,timeout=45)
    try:
        headers={'Accept':'application/json'}
        if token:
            headers['Authorization']='Bearer '+token
        conn.request('GET',(u.path or '/')+('?' + u.query if u.query else ''),headers=headers)
        r=conn.getresponse()
        if r.status!=200:
            raise ValueError('OData request failed, status '+str(r.status))
        raw=r.read(25_000_001)
        if len(raw)>25_000_000:
            raise ValueError('Export exceeds 25 MB.')
        return json.loads(raw)
    finally:
        conn.close()


def convert(data,mapping):
    if isinstance(data,dict):
        page=data.get('d',data)
        if any(k in page or k in data for k in ('@odata.nextLink','odata.nextLink','__next')):
            raise ValueError('Partial export. Request a complete period or consolidate pages offline.')
        data=page.get('results',page.get('value'))
    if not isinstance(data,list) or not 1<=len(data)<=50000:
        raise ValueError('Expected 1–50000 records.')
    if set(FIELDS)-set(mapping) or any(k not in FIELDS+OPTIONAL and not re.fullmatch(r'storico_([0-9]|[1-5][0-9]|60)',k) for k in mapping):
        raise ValueError('Invalid column mapping.')
    out=[]
    for i,record in enumerate(data,1):
        row={k:record.get(source) for k,source in mapping.items()}
        if any(row[k] in (None,'') for k in FIELDS) or any(isinstance(v,(list,dict)) for v in row.values()):
            raise ValueError(f'Check fields in record {i}.')
        out.append(row)
    return out


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    source=parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--file',type=Path)
    source.add_argument('--url')
    parser.add_argument('--bearer',action='store_true')
    parser.add_argument('--mapping',type=Path)
    parser.add_argument('--out',required=True,type=Path)
    args=parser.parse_args()
    if args.file and args.bearer:
        parser.error('Use --bearer only with --url.')
    try:
        mapping=json.loads(args.mapping.read_bytes()) if args.mapping else {k:k for k in FIELDS+OPTIONAL+['storico_'+str(i) for i in range(61)]}
        data=json.loads(args.file.read_bytes()) if args.file else read_url(args.url,getpass.getpass('Bearer token: ') if args.bearer else '')
        rows=[{k:v for k,v in row.items() if v is not None} for row in convert(data,mapping)]
        result=json.dumps(rows,ensure_ascii=False,allow_nan=False).encode()
        if len(result)>25_000_000:
            raise ValueError('Result exceeds 25 MB.')
        with args.out.open('xb') as f:
            f.write(result)
        print(len(rows),'records. Review in MasterDemand before use.')
    except (ValueError,TypeError,AttributeError,OSError,http.client.HTTPException) as exc:
        sys.exit(f'Export failed: {exc}')
