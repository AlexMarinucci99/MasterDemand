"""Loopback integration tests. No real credentials, ERP or language model."""
import contextlib
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import io
import json
from pathlib import Path
import tempfile
import threading
import unittest
from unittest.mock import patch

import desktop
import erp_write


class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, code, payload, headers=None):
        data = json.dumps(payload).encode() if code != 204 else b''
        self.send_response(code)
        for key, value in (headers or {}).items():
            self.send_header(key, value)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == '/api/tags':
            return self.send(200, {'models':[{'name':'synthetic'}, {'name':'other','remote_model':'remote'}]})
        if (self.path != "/Plan(Item='P',Month='2026-01')" or
                self.headers.get('Authorization') != 'Bearer synthetic' or
                self.headers.get('X-CSRF-Token') != 'Fetch'):
            return self.send(400, {})
        self.send(200, {'d':{'Item':'P','Month':'2026-01','Qty':self.server.qty}},
                  {'ETag':self.server.tag, 'X-CSRF-Token':'demo', 'Set-Cookie':'session=test; Path=/; Secure'})

    def do_PATCH(self):
        body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        if (self.path != "/Plan(Item='P',Month='2026-01')" or self.headers.get('Cookie') != 'session=test'
                or self.headers.get('X-CSRF-Token') != 'demo' or self.headers.get('If-Match') != self.server.tag
                or self.headers.get('Authorization') != 'Bearer synthetic' or set(body) != {'Qty'}):
            return self.send(412, {})
        self.server.patches += 1
        self.server.qty = body['Qty']
        self.server.tag = 'W/"changed"'
        self.send(204, {})

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        if self.path != '/api/generate' or body.get('model') != 'synthetic' or body.get('stream') is not False:
            return self.send(400, {})
        self.send(200, {'response':'Seen '+body['prompt']})


class Integrations(unittest.TestCase):
    def setUp(self):
        self.fixture = ThreadingHTTPServer(('127.0.0.1', 0), Fixture)
        self.fixture.qty = '10'
        self.fixture.tag = 'W/"initial"'
        self.fixture.patches = 0
        self.serve(self.fixture)

    def serve(self, server):
        threading.Thread(target=server.serve_forever, args=(.01,), daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)

    def test_synthetic_odata_cli(self):
        def local(host, port, timeout):
            self.assertEqual((host, port), ('example.invalid', 443))
            return HTTPConnection('127.0.0.1', self.fixture.server_port, timeout=3)

        with tempfile.TemporaryDirectory() as td, patch('erp_write.http.client.HTTPSConnection', local):
            root = Path(td)
            config, proposal, review = [root / name for name in ('config','proposal','review')]
            config.write_text(json.dumps(dict(collection='https://example.invalid/Plan',
                                              item='Item', month='Month', quantity='Qty')))
            proposal.write_text(json.dumps(dict(format=erp_write.PROP, rows=[
                dict(mese='2026-01', articolo='P', quantita=45)])))

            def run(mode, answer=''):
                args = ['erp_write.py', str(proposal), '--config', str(config), mode, str(review)]
                with patch('sys.argv', args), patch('getpass.getpass', return_value='synthetic'), \
                        patch('builtins.input', return_value=answer), contextlib.redirect_stdout(io.StringIO()):
                    erp_write.main()

            run('--preview')
            self.assertNotIn('synthetic', review.read_text())
            run('--apply', 'cancel')
            self.assertEqual(self.fixture.patches, 0)
            run('--apply', 'APPLY')
            self.assertEqual(self.fixture.qty, '45')
            with self.assertRaisesRegex(ValueError, 'Stale review'):
                run('--apply', 'APPLY')
            self.assertEqual(self.fixture.patches, 1)

    def test_synthetic_model_via_companion(self):
        def local(host, port, timeout):
            self.assertEqual((host, port), ('127.0.0.1', 11434))
            return HTTPConnection('127.0.0.1', self.fixture.server_port, timeout=3)

        with tempfile.TemporaryDirectory() as td, patch('desktop.http.client.HTTPConnection', local):
            app = desktop.make_server(0, Path(td)/'db')
            self.serve(app)

            def call(path, body):
                conn = HTTPConnection('127.0.0.1', app.server_port, timeout=3)
                try:
                    headers = {'Authorization':'Bearer '+app.token, 'Content-Type':'application/json',
                               'Origin':f'http://127.0.0.1:{app.server_port}'}
                    conn.request('POST', path, json.dumps(body), headers)
                    response = conn.getresponse()
                    return response.status, json.loads(response.read())
                finally:
                    conn.close()

            self.assertEqual(call('/api/models', {}), (200, {'models':['synthetic']}))
            self.assertEqual(call('/api/model', dict(model='synthetic', prompt='45 units')),
                             (200, {'answer':'Seen 45 units'}))
            self.assertEqual(call('/api/model', dict(model='other', prompt='45 units'))[0], 400)
