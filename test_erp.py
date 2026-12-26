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
