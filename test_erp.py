import unittest
from erp import FIELDS, convert, read_url


class Adapter(unittest.TestCase):
    def test_map(self):
        mapping={k:k.upper() for k in FIELDS}
        row={v:1 for v in mapping.values()}
        row['SECRET']='excluded'
        self.assertEqual(convert({'d':{'results':[row]}},mapping),[dict.fromkeys(FIELDS,1)])
        with self.assertRaises(ValueError):
            convert({'value':[row],'@odata.nextLink':'url'},mapping)

    def test_endpoint(self):
        for url in ('http://example.org','https://user:pass@example.org','file:///abc'):
            with self.assertRaises(ValueError):
                read_url(url,'')


class Write(unittest.TestCase):
    def setUp(self):
        from unittest.mock import patch, MagicMock
        self.row = dict(mese='2026-03', articolo="A/B'1", quantita=42.5)
        self.cfg = dict(collection='https://example.invalid/Plan', item='Item', month='Month',
                        quantity='Qty', fixed={'Plant':'01'})
        mock = patch('erp_write.http.client.HTTPSConnection')
        self.conn = mock.start().return_value
        self.addCleanup(mock.stop)
        self.get = MagicMock(status=200)
        self.get.read.return_value = b'{"Item":"A/B\\u00271","Month":"2026-03","Plant":"01","Qty":"1"}'
        self.headers = {'ETag':'W/"r1"', 'X-CSRF-Token':'synthetic'}
        self.get.getheader.side_effect = self.headers.get
        self.get.getheaders.return_value = [('Set-Cookie','session=demo; Path=/; Secure')]
        self.conn.getresponse.return_value = self.get

    def test_patch(self):
        from erp_write import exchange
        check = exchange(self.cfg, self.row, 'fake')
        self.assertEqual(self.conn.request.call_count, 1)
        self.assertIn("Item='A%2FB''1'",self.conn.request.call_args.args[1])
        from unittest.mock import MagicMock
        self.conn.getresponse.side_effect = [self.get, MagicMock(status=204)]
        self.assertEqual(exchange(self.cfg,self.row,'fake',check),'updated')
        call = self.conn.request.call_args
        self.assertEqual(call.args[0],'PATCH')
        self.assertEqual(call.kwargs['body'],'{"Qty":"42.5"}')
        for k,v in [('If-Match','W/"r1"'),('X-CSRF-Token','synthetic'),('Cookie','session=demo')]:
            self.assertEqual(call.kwargs['headers'][k],v)

    def test_stale_review_and_missing_csrf(self):
        from erp_write import exchange
        review = exchange(self.cfg,self.row,'fake')
        for tag,csrf in [('W/"r2"','demo'),('*','demo'),('W/"r1"',None)]:
            self.headers.update({'ETag':tag,'X-CSRF-Token':csrf})
            with self.assertRaises(ValueError):
                exchange(self.cfg,self.row,'fake',review)
        self.assertTrue(all(c.args[0]=='GET' for c in self.conn.request.call_args_list))

    def test_validate(self):
        from erp_write import validate, PROP, target
        for rows in [[self.row,self.row],[dict(self.row,quantita=-3)],[dict(self.row,crew='private')],[]]:
            with self.assertRaises(ValueError):
                validate(dict(format=PROP,rows=rows))
        with self.assertRaises(ValueError):
            target(dict(self.cfg,collection='http://example.invalid/Plan'),self.row)
