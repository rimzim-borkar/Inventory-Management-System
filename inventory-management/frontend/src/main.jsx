import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE = '/api';

const money = n =>
    new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR'
    }).format(n || 0);

// API request handler
async function api(path, method = 'GET', body) {
    const url = `${API_BASE}/${path}`;

    let response;

    try {
        response = await fetch(url, {
            method,
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            ...(body !== undefined
                ? { body: JSON.stringify(body) }
                : {})
        });
    } catch (error) {
        throw new Error(
            'Unable to connect to Python backend. Make sure the server is running on port 8000.'
        );
    }

    const text = await response.text();

    let data;

    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        throw new Error(
            `${method} ${url}: Invalid server response (HTTP ${response.status})`
        );
    }

    if (!response.ok) {
        throw new Error(
            `${method} ${url} failed (HTTP ${response.status}): ${
                data?.error || response.statusText || 'Request failed'
            }`
        );
    }

    return data;
}

const blank = {
    name: '',
    category: '',
    price: '',
    stock: '',
    threshold: 5
};

function App() {

    const [page, setPage] = useState('Dashboard');
    const [products, P] = useState([]);
    const [sales, S] = useState([]);
    const [low, L] = useState([]);
    const [stats, D] = useState({});
    const [form, F] = useState({ ...blank });
    const [edit, E] = useState(null);
    const [search, Q] = useState('');
    const [sale, T] = useState({
        product_id: '',
        quantity: 1
    });

    const [error, X] = useState('');
    const [notice, N] = useState('');
    const [busy, B] = useState(false);

    // Load dashboard data independently
    async function load() {

        const endpoints = [
            'products',
            'sales',
            'low-stock',
            'dashboard'
        ];

        const results = await Promise.allSettled(
            endpoints.map(endpoint => api(endpoint))
        );

        const errors = [];

        results.forEach((result, index) => {

            if (result.status === 'fulfilled') {

                const data = result.value;

                switch (endpoints[index]) {

                    case 'products':
                        P(Array.isArray(data) ? data : []);
                        break;

                    case 'sales':
                        S(Array.isArray(data) ? data : []);
                        break;

                    case 'low-stock':
                        L(Array.isArray(data) ? data : []);
                        break;

                    case 'dashboard':
                        D(data || {});
                        break;

                    default:
                        break;
                }

            } else {
                errors.push(result.reason.message);
            }
        });

        X(errors.join(' | '));

        return errors.length === 0;
    }

    useEffect(() => {
        load().catch(error => X(error.message));
    }, []);

    // Page navigation
    function go(p) {

        setPage(p);
        X('');
        N('');

        if (p === 'Add Product') {
            E(null);
            F({ ...blank });
        }
    }

    // Perform CRUD and sales operations
    async function action(fn, msg) {

        B(true);
        X('');
        N('');

        try {

            await fn();

            const loaded = await load();

            if (loaded) {
                N(msg);
            } else {
                N('Operation completed, but some data could not be refreshed.');
            }

        } catch (error) {

            X(error.message);

        } finally {

            B(false);
        }
    }

    // Product table
    function productTable(rows, actions = false) {

        return (
            <div className="tablewrap">

                <table>

                    <thead>
                        <tr>
                            {[
                                'ID',
                                'Name',
                                'Category',
                                'Price',
                                'Stock',
                                'Alert level',
                                ...(actions ? ['Actions'] : [])
                            ].map(h => (
                                <th key={h}>{h}</th>
                            ))}
                        </tr>
                    </thead>

                    <tbody>

                        {rows.map(p => (

                            <tr key={p.id}>

                                <td>
                                    <code>{p.id}</code>
                                </td>

                                <td>{p.name}</td>

                                <td>{p.category}</td>

                                <td>{money(p.price)}</td>

                                <td
                                    className={
                                        p.stock <= p.threshold
                                            ? 'warning'
                                            : ''
                                    }
                                >
                                    {p.stock}
                                </td>

                                <td>{p.threshold}</td>

                                {actions && (

                                    <td>

                                        <button
                                            disabled={busy}
                                            onClick={() => {
                                                E(p.id);
                                                F({ ...p });
                                                setPage('Add Product');
                                                X('');
                                                N('');
                                            }}
                                        >
                                            Edit
                                        </button>

                                        {' '}

                                        <button
                                            disabled={busy}
                                            className="danger"
                                            onClick={() => {

                                                if (
                                                    window.confirm(
                                                        'Delete ' + p.name + '?'
                                                    )
                                                ) {
                                                    action(
                                                        () =>
                                                            api(
                                                                'products/' +
                                                                encodeURIComponent(p.id),
                                                                'DELETE'
                                                            ),
                                                        'Product deleted'
                                                    );
                                                }
                                            }}
                                        >
                                            Delete
                                        </button>

                                    </td>
                                )}

                            </tr>
                        ))}

                    </tbody>

                </table>

                {!rows.length && (
                    <p className="empty">
                        No products found.
                    </p>
                )}

            </div>
        );
    }

    // Sales history table
    function history() {

        return (
            <div className="tablewrap">

                <table>

                    <thead>

                        <tr>
                            {[
                                'Product',
                                'Quantity',
                                'Unit price',
                                'Total',
                                'Date'
                            ].map(h => (
                                <th key={h}>{h}</th>
                            ))}
                        </tr>

                    </thead>

                    <tbody>

                        {sales.map(s => (

                            <tr key={s.id}>

                                <td>{s.name}</td>

                                <td>{s.quantity}</td>

                                <td>{money(s.unit_price)}</td>

                                <td>{money(s.total)}</td>

                                <td>
                                    {s.date
                                        ? new Date(s.date).toLocaleString()
                                        : '-'}
                                </td>

                            </tr>

                        ))}

                    </tbody>

                </table>

                {!sales.length && (
                    <p className="empty">
                        No sales recorded.
                    </p>
                )}

            </div>
        );
    }

    // Search products
    const filteredProducts = products.filter(p =>
        [p.id, p.name, p.category].some(value =>
            String(value ?? '')
                .toLowerCase()
                .includes(search.toLowerCase())
        )
    );

    return (

        <div className="layout">

            {/* Sidebar */}

            <aside>

                <h2>
                    Stock<span>Desk</span>
                </h2>

                <small>INVENTORY MANAGEMENT</small>

                {[
                    'Dashboard',
                    'Add Product',
                    'Products',
                    'Sales',
                    'Low Stock',
                    'Reports'
                ].map(p => (

                    <button
                        key={p}
                        className={page === p ? 'active' : ''}
                        onClick={() => go(p)}
                    >
                        {p}
                    </button>

                ))}

            </aside>

            {/* Main content */}

            <main>

                <header>

                    <div>

                        <small>
                            WORKSPACE / {page.toUpperCase()}
                        </small>

                        <h1>
                            {page === 'Add Product' && edit
                                ? 'Update Product'
                                : page}
                        </h1>

                    </div>

                    <button
                        disabled={busy}
                        onClick={() =>
                            action(
                                async () => {},
                                'Data refreshed'
                            )
                        }
                    >
                        {busy ? 'Please wait...' : 'Refresh'}
                    </button>

                </header>

                {/* Error message */}

                {error && (
                    <p role="alert" className="error">
                        {error}
                    </p>
                )}

                {/* Success message */}

                {notice && (
                    <p role="status" className="notice">
                        {notice}
                    </p>
                )}

                {/* Dashboard and Reports */}

                {(page === 'Dashboard' ||
                    page === 'Reports') && (

                    <>

                        <div className="cards">

                            {[
                                ['Products', stats.products],
                                ['Stock units', stats.units],
                                ['Low stock', stats.low_stock],
                                ['Sales transactions', stats.sales],
                                [
                                    'Total revenue',
                                    money(stats.total_revenue)
                                ],
                                [
                                    'Inventory value',
                                    money(stats.inventory_value)
                                ]
                            ].map(([key, value]) => (

                                <article key={key}>

                                    <small>{key}</small>

                                    <strong>
                                        {value ?? 0}
                                    </strong>

                                </article>

                            ))}

                        </div>

                        <h2>
                            {page === 'Reports'
                                ? 'Sales report'
                                : 'Recent sales'}
                        </h2>

                        {history()}

                        {page === 'Dashboard' && (

                            <>

                                <h2>Low stock products</h2>

                                {productTable(low)}

                            </>

                        )}

                    </>

                )}

                {/* Add and Update Product */}

                {page === 'Add Product' && (

                    <form
                        onSubmit={e => {

                            e.preventDefault();

                            action(async () => {

                                const productData = {

                                    name: form.name.trim(),

                                    category:
                                        form.category.trim(),

                                    price: Number(form.price),

                                    stock: Number(form.stock),

                                    threshold:
                                        Number(form.threshold)
                                };

                                await api(

                                    edit
                                        ? 'products/' +
                                          encodeURIComponent(edit)
                                        : 'products',

                                    edit ? 'PUT' : 'POST',

                                    productData
                                );

                                E(null);
                                F({ ...blank });
                                setPage('Products');

                            }, edit
                                ? 'Product updated successfully'
                                : 'Product added successfully');
                        }}
                    >

                        {Object.keys(blank).map(k => (

                            <label key={k}>

                                {k === 'threshold'
                                    ? 'Low stock threshold'
                                    : k.charAt(0).toUpperCase() +
                                      k.slice(1)}

                                <input
                                    required={k !== 'category'}

                                    type={
                                        [
                                            'price',
                                            'stock',
                                            'threshold'
                                        ].includes(k)
                                            ? 'number'
                                            : 'text'
                                    }

                                    min={0}

                                    step={
                                        k === 'price'
                                            ? '0.01'
                                            : '1'
                                    }

                                    value={form[k] ?? ''}

                                    onChange={e =>
                                        F({
                                            ...form,
                                            [k]: e.target.value
                                        })
                                    }
                                />

                            </label>

                        ))}

                        <button
                            disabled={busy}
                            className="primary"
                            type="submit"
                        >

                            {busy
                                ? 'Saving...'
                                : edit
                                    ? 'Update Product'
                                    : 'Add Product'}

                        </button>

                    </form>

                )}

                {/* Products Page */}

                {page === 'Products' && (

                    <>

                        <div className="toolbar">

                            <input
                                placeholder="Search by ID, name or category"
                                value={search}
                                onChange={e =>
                                    Q(e.target.value)
                                }
                            />

                            <button
                                className="primary"
                                onClick={() =>
                                    go('Add Product')
                                }
                            >
                                + Add product
                            </button>

                        </div>

                        {productTable(filteredProducts, true)}

                    </>

                )}

                {/* Low Stock Page */}

                {page === 'Low Stock' && (

                    <>

                        <p>
                            Products at or below their
                            configured stock threshold.
                        </p>

                        {productTable(low, true)}

                    </>

                )}

                {/* Sales Management */}

                {page === 'Sales' && (

                    <>

                        <form
                            onSubmit={e => {

                                e.preventDefault();

                                action(async () => {

                                    await api('sales', 'POST', {

                                        product_id:
                                            sale.product_id,

                                        quantity:
                                            Number(sale.quantity)
                                    });

                                    T({
                                        product_id: '',
                                        quantity: 1
                                    });

                                }, 'Sale recorded and stock reduced');
                            }}
                        >

                            <label>

                                Product

                                <select
                                    required
                                    value={sale.product_id}
                                    onChange={e =>
                                        T({
                                            ...sale,
                                            product_id:
                                                e.target.value
                                        })
                                    }
                                >

                                    <option value="">
                                        Select product
                                    </option>

                                    {products.map(p => (

                                        <option
                                            key={p.id}
                                            value={p.id}
                                            disabled={p.stock <= 0}
                                        >

                                            {p.name}
                                            {' '}
                                            ({p.stock} available)

                                        </option>

                                    ))}

                                </select>

                            </label>

                            <label>

                                Quantity

                                <input
                                    required
                                    type="number"
                                    min="1"
                                    step="1"
                                    value={sale.quantity}
                                    onChange={e =>
                                        T({
                                            ...sale,
                                            quantity:
                                                e.target.value
                                        })
                                    }
                                />

                            </label>

                            <button
                                disabled={busy}
                                className="primary"
                                type="submit"
                            >

                                {busy
                                    ? 'Recording...'
                                    : 'Record sale'}

                            </button>

                        </form>

                        <h2>Sales history</h2>

                        {history()}

                    </>

                )}

            </main>

        </div>
    );
}

createRoot(
    document.getElementById('root')
).render(<App />);
