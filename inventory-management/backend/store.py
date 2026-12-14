import json, os, math
from pathlib import Path
from threading import RLock
from datetime import datetime, timezone
from uuid import uuid4

class Inventory:
    def __init__(self, directory):
        self._directory = Path(directory)
        self._directory.mkdir(parents=True, exist_ok=True)
        self._lock = RLock()
        self._file = self._directory / 'inventory.json'
        if not self._file.exists():
            self._save({'products': [], 'sales': []})

    def _load(self):
        return json.loads(self._file.read_text(encoding='utf-8'))

    def _save(self, data):
        temp = self._file.with_suffix('.tmp')
        temp.write_text(json.dumps(data, indent=2), encoding='utf-8')
        os.replace(temp, self._file)

    def _integer(self, value, minimum=0):
        if type(value) is not int or value < minimum:
            raise ValueError(f'Expected an integer >= {minimum}')
        return value

    def _product(self, body, old=None):
        p = {**(old or {}), **body}
        name = p.get('name')
        if not isinstance(name, str) or not name.strip():
            raise ValueError('Product name is required')
        price = p.get('price')
        if type(price) not in (int, float) or not math.isfinite(price) or price < 0:
            raise ValueError('Price must be a nonnegative number')
        return {'id': old['id'] if old else uuid4().hex[:12], 'name': name.strip(), 'category': str(p.get('category', '')).strip(), 'price': round(price, 2), 'stock': self._integer(p.get('stock')), 'threshold': self._integer(p.get('threshold', 5))}

    def execute(self, method, route, body=None):
        with self._lock:
            data = self._load()
            products, sales = data['products'], data['sales']
            body = body or {}
            if not isinstance(body, dict): raise ValueError('Expected JSON object')
            if route == ['products']:
                if method == 'GET': return 200, products
                if method == 'POST':
                    p = self._product(body); products.append(p); self._save(data); return 201, p
            if len(route) == 2 and route[0] == 'products':
                p = next((p for p in products if p['id'] == route[1]), None)
                if p is None: raise KeyError('Product not found')
                if method == 'GET': return 200, p
                if method == 'PUT':
                    updated = self._product(body, p); products[products.index(p)] = updated; self._save(data); return 200, updated
                if method == 'DELETE':
                    products.remove(p); self._save(data); return 200, {'message': 'Deleted'}
            low = [p for p in products if p['stock'] <= p['threshold']]
            revenue = round(sum(s['total'] for s in sales), 2)
            if route == ['low-stock'] and method == 'GET': return 200, low
            if route == ['revenue'] and method == 'GET': return 200, {'total_revenue': revenue}
            if route == ['dashboard'] and method == 'GET':
                return 200, {'products': len(products), 'units': sum(p['stock'] for p in products), 'low_stock': len(low), 'sales': len(sales), 'total_revenue': revenue, 'inventory_value': round(sum(p['stock']*p['price'] for p in products),2)}
            if route == ['sales']:
                if method == 'GET': return 200, sales[::-1]
                if method == 'POST':
                    p = next((p for p in products if p['id'] == body.get('product_id')), None)
                    if p is None: raise KeyError('Product not found')
                    qty = self._integer(body.get('quantity'), 1)
                    if qty > p['stock']: raise ValueError('Insufficient stock')
                    s = {'id': uuid4().hex[:12], 'product_id': p['id'], 'name': p['name'], 'quantity': qty, 'unit_price': p['price'], 'total': round(qty*p['price'],2), 'date': datetime.now(timezone.utc).isoformat()}
                    p['stock'] -= qty; sales.append(s); self._save(data); return 201, s
            raise KeyError('Endpoint not found')
