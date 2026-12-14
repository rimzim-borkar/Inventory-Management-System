import sys, unittest, tempfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'backend'))
from store import Inventory
class InventoryTests(unittest.TestCase):
    def test_workflow(self):
        with tempfile.TemporaryDirectory() as d:
            i=Inventory(d)
            status,p=i.execute('POST',['products'],{'name':'Pen','price':12.5,'stock':10,'threshold':3})
            self.assertEqual(status,201)
            key=p['id']
            self.assertEqual(i.execute('GET',['products',key])[1],p)
            i.execute('PUT',['products',key],{'name':'Blue pen'})
            with self.assertRaises(ValueError): i.execute('POST',['sales'],{'product_id':key,'quantity':11})
            i.execute('POST',['sales'],{'product_id':key,'quantity':7})
            self.assertEqual(i.execute('GET',['low-stock'])[1][0]['stock'],3)
            self.assertEqual(i.execute('GET',['revenue'])[1]['total_revenue'],87.5)
            i.execute('DELETE',['products',key])
            self.assertEqual(Inventory(d).execute('GET',['sales'])[1][0]['name'],'Blue pen')
            self.assertEqual(i.execute('GET',['dashboard'])[1]['products'],0)
    def test_validation(self):
        with tempfile.TemporaryDirectory() as d:
            i=Inventory(d)
            with self.assertRaises(ValueError): i.execute('POST',['products'],{'name':'x','price':-1,'stock':2})
            with self.assertRaises(KeyError): i.execute('GET',['products','missing'])
if __name__=='__main__': unittest.main()
