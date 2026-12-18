require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'laundry_secret_key';
const UPLOAD_DIR = process.env.UPLOAD_DIR || 'uploads-laundry-app';

// Ensure upload directory exists
const uploadPath = path.join(__dirname, UPLOAD_DIR);
if (!fs.existsSync(uploadPath)) {
  fs.mkdirSync(uploadPath, { recursive: true });
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(`/${UPLOAD_DIR}`, express.static(uploadPath));

// Multer configuration for receipt/expense images
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadPath),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `receipt-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|webp/;
    const valid = allowed.test(path.extname(file.originalname).toLowerCase()) && allowed.test(file.mimetype);
    cb(valid ? null : new Error('Hanya file gambar (jpg, jpeg, png, webp) yang diperbolehkan'), valid);
  },
});

// MySQL Connection Pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'laundry_app',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Helpers
const parsePagination = (query) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 10));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
};

const sendPaginated = (res, data, page, limit, total) => {
  res.json({
    success: true,
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
};

// Auth Middleware
const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Token tidak ditemukan' });
  }
  const token = authHeader.split(' ')[1];
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Token tidak valid atau kedaluwarsa' });
  }
};

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Akses ditolak' });
  }
  next();
};

// =============================================
// AUTH ROUTES
// =============================================
app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Username dan password wajib diisi' });
    }
    const [rows] = await pool.query('SELECT * FROM users WHERE username = ? LIMIT 1', [username.trim()]);
    const user = rows[0];
    if (!user || !user.is_active) {
      return res.status(401).json({ success: false, message: 'Username atau password salah / akun nonaktif' });
    }
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json({ success: false, message: 'Username atau password salah' });
    }
    const token = jwt.sign(
      { id: user.id, name: user.name, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );
    res.json({
      success: true,
      data: {
        token,
        user: { id: user.id, name: user.name, username: user.username, role: user.role, phone: user.phone },
      },
    });
  } catch (err) {
    next(err);
  }
});

app.get('/api/auth/profile', authenticate, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, name, username, role, phone, is_active, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ success: false, message: 'User tidak ditemukan' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
});

// =============================================
// DASHBOARD ROUTES
// =============================================
app.get('/api/dashboard', authenticate, async (req, res, next) => {
  try {
    const [[todayRevenue]] = await pool.query(
      "SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE DATE(paid_at) = CURDATE()"
    );
    const [[todayExpense]] = await pool.query(
      "SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE expense_date = CURDATE()"
    );
    const [[inProgress]] = await pool.query(
      "SELECT COUNT(*) AS total FROM transactions WHERE status IN ('antrian', 'dicuci', 'disetrika')"
    );
    const [[readyPickup]] = await pool.query(
      "SELECT COUNT(*) AS total FROM transactions WHERE status = 'siap_diambil'"
    );
    const [[totalCustomers]] = await pool.query('SELECT COUNT(*) AS total FROM customers');
    const [recentTransactions] = await pool.query(`
      SELECT t.*, c.name AS customer_name, c.phone AS customer_phone
      FROM transactions t
      JOIN customers c ON t.customer_id = c.id
      ORDER BY t.created_at DESC
      LIMIT 6
    `);

    res.json({
      success: true,
      data: {
        todayRevenue: Number(todayRevenue.total),
        todayExpense: Number(todayExpense.total),
        inProgressCount: Number(inProgress.total),
        readyPickupCount: Number(readyPickup.total),
        totalCustomers: Number(totalCustomers.total),
        recentTransactions,
      },
    });
  } catch (err) {
    next(err);
  }
});

// =============================================
// CUSTOMERS ROUTES
// =============================================
app.get('/api/customers', authenticate, async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const search = (req.query.search || '').trim();
    const sortBy = ['name', 'created_at'].includes(req.query.sortBy) ? req.query.sortBy : 'created_at';
    const sortOrder = req.query.sortOrder === 'asc' ? 'ASC' : 'DESC';

    const where = search ? 'WHERE name LIKE ? OR phone LIKE ? OR address LIKE ?' : '';
    const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`] : [];

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM customers ${where}`, params);
    const [rows] = await pool.query(
      `SELECT c.*,
        (SELECT COUNT(*) FROM transactions t WHERE t.customer_id = c.id) AS total_transactions,
        (SELECT COALESCE(SUM(total_amount), 0) FROM transactions t WHERE t.customer_id = c.id) AS total_spent
       FROM customers c
       ${where}
       ORDER BY c.${sortBy} ${sortOrder}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, page, limit, total);
  } catch (err) {
    next(err);
  }
});

app.post('/api/customers', authenticate, async (req, res, next) => {
  try {
    const { name, phone, address, notes } = req.body;
    if (!name || !phone) {
      return res.status(400).json({ success: false, message: 'Nama dan nomor HP wajib diisi' });
    }
    const [result] = await pool.query(
      'INSERT INTO customers (name, phone, address, notes) VALUES (?, ?, ?, ?)',
      [name.trim(), phone.trim(), address || null, notes || null]
    );
    const [rows] = await pool.query('SELECT * FROM customers WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, message: 'Pelanggan berhasil ditambahkan', data: rows[0] });
  } catch (err) {
    next(err);
  }
});

app.put('/api/customers/:id', authenticate, async (req, res, next) => {
  try {
    const { name, phone, address, notes } = req.body;
    if (!name || !phone) {
      return res.status(400).json({ success: false, message: 'Nama dan nomor HP wajib diisi' });
    }
    await pool.query(
      'UPDATE customers SET name = ?, phone = ?, address = ?, notes = ? WHERE id = ?',
      [name.trim(), phone.trim(), address || null, notes || null, req.params.id]
    );
    res.json({ success: true, message: 'Data pelanggan diperbarui' });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/customers/:id', authenticate, async (req, res, next) => {
  try {
    const [[{ cnt }]] = await pool.query('SELECT COUNT(*) AS cnt FROM transactions WHERE customer_id = ?', [req.params.id]);
    if (cnt > 0) {
      return res.status(400).json({ success: false, message: 'Pelanggan memiliki riwayat transaksi dan tidak dapat dihapus' });
    }
    await pool.query('DELETE FROM customers WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Pelanggan berhasil dihapus' });
  } catch (err) {
    next(err);
  }
});

// =============================================
// SERVICES ROUTES
// =============================================
app.get('/api/services', authenticate, async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const search = (req.query.search || '').trim();
    const category = req.query.category || '';
    const activeOnly = req.query.activeOnly === 'true';

    const conditions = [];
    const params = [];
    if (search) {
      conditions.push('(name LIKE ? OR description LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (category) {
      conditions.push('category = ?');
      params.push(category);
    }
    if (activeOnly) {
      conditions.push('is_active = 1');
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM services ${where}`, params);
    const [rows] = await pool.query(
      `SELECT * FROM services ${where} ORDER BY category ASC, name ASC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, page, limit, total);
  } catch (err) {
    next(err);
  }
});

app.post('/api/services', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const { name, category, unit, price, duration_hours, description, is_active } = req.body;
    if (!name || price === undefined) {
      return res.status(400).json({ success: false, message: 'Nama layanan dan harga wajib diisi' });
    }
    const [result] = await pool.query(
      'INSERT INTO services (name, category, unit, price, duration_hours, description, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [name.trim(), category || 'kiloan', unit || 'kg', Number(price), Number(duration_hours) || 48, description || null, is_active ?? 1]
    );
    res.status(201).json({ success: true, message: 'Layanan berhasil ditambahkan', data: { id: result.insertId } });
  } catch (err) {
    next(err);
  }
});

app.put('/api/services/:id', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const { name, category, unit, price, duration_hours, description, is_active } = req.body;
    await pool.query(
      'UPDATE services SET name = ?, category = ?, unit = ?, price = ?, duration_hours = ?, description = ?, is_active = ? WHERE id = ?',
      [name.trim(), category, unit, Number(price), Number(duration_hours), description || null, is_active ?? 1, req.params.id]
    );
    res.json({ success: true, message: 'Layanan berhasil diperbarui' });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/services/:id', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    await pool.query('DELETE FROM services WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Layanan berhasil dihapus' });
  } catch (err) {
    next(err);
  }
});

// =============================================
// TRANSACTIONS ROUTES
// =============================================
app.get('/api/transactions', authenticate, async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const search = (req.query.search || '').trim();
    const status = req.query.status || '';
    const paymentStatus = req.query.payment_status || '';
    const startDate = req.query.startDate || '';
    const endDate = req.query.endDate || '';

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push('(t.invoice_number LIKE ? OR c.name LIKE ? OR c.phone LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (status) {
      conditions.push('t.status = ?');
      params.push(status);
    }
    if (paymentStatus) {
      conditions.push('t.payment_status = ?');
      params.push(paymentStatus);
    }
    if (startDate) {
      conditions.push('DATE(t.created_at) >= ?');
      params.push(startDate);
    }
    if (endDate) {
      conditions.push('DATE(t.created_at) <= ?');
      params.push(endDate);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM transactions t JOIN customers c ON t.customer_id = c.id ${where}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT t.*, c.name AS customer_name, c.phone AS customer_phone, c.address AS customer_address, u.name AS cashier_name
       FROM transactions t
       JOIN customers c ON t.customer_id = c.id
       JOIN users u ON t.user_id = u.id
       ${where}
       ORDER BY t.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    // Attach items to each transaction
    if (rows.length > 0) {
      const ids = rows.map((r) => r.id);
      const [items] = await pool.query('SELECT * FROM transaction_items WHERE transaction_id IN (?)', [ids]);
      rows.forEach((r) => {
        r.items = items.filter((i) => i.transaction_id === r.id);
      });
    }

    sendPaginated(res, rows, page, limit, total);
  } catch (err) {
    next(err);
  }
});

app.get('/api/transactions/:id', authenticate, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT t.*, c.name AS customer_name, c.phone AS customer_phone, c.address AS customer_address, u.name AS cashier_name
       FROM transactions t
       JOIN customers c ON t.customer_id = c.id
       JOIN users u ON t.user_id = u.id
       WHERE t.id = ?`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan' });
    const [items] = await pool.query('SELECT * FROM transaction_items WHERE transaction_id = ?', [req.params.id]);
    const [payments] = await pool.query(
      'SELECT p.*, u.name AS cashier_name FROM payments p JOIN users u ON p.user_id = u.id WHERE p.transaction_id = ? ORDER BY p.paid_at DESC',
      [req.params.id]
    );
    res.json({ success: true, data: { ...rows[0], items, payments } });
  } catch (err) {
    next(err);
  }
});

app.post('/api/transactions', authenticate, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { customer_id, items, discount = 0, paid_amount = 0, payment_method = 'tunai', notes } = req.body;

    if (!customer_id || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Pelanggan dan minimal 1 layanan wajib dipilih' });
    }

    let subtotal = 0;
    let maxDuration = 24;
    const preparedItems = [];

    for (const item of items) {
      const [[service]] = await conn.query('SELECT * FROM services WHERE id = ?', [item.service_id]);
      if (!service) throw new Error('Layanan tidak ditemukan');
      const qty = Number(item.quantity) || 1;
      const itemSub = Number(service.price) * qty;
      subtotal += itemSub;
      if (service.duration_hours > maxDuration) maxDuration = service.duration_hours;
      preparedItems.push({
        service_id: service.id,
        service_name: service.name,
        unit: service.unit,
        quantity: qty,
        price: Number(service.price),
        subtotal: itemSub,
      });
    }

    const totalAmount = Math.max(0, subtotal - Number(discount));
    const paid = Math.min(totalAmount, Math.max(0, Number(paid_amount)));
    let paymentStatus = 'belum_bayar';
    if (paid >= totalAmount && totalAmount > 0) paymentStatus = 'lunas';
    else if (paid > 0) paymentStatus = 'dp';

    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(100 + Math.random() * 900);
    const invoiceNumber = `INV-${dateStr}-${rand}`;

    const [txRes] = await conn.query(
      `INSERT INTO transactions
        (invoice_number, customer_id, user_id, status, payment_status, subtotal, discount, total_amount, paid_amount, notes, estimated_done_at)
       VALUES (?, ?, ?, 'antrian', ?, ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? HOUR))`,
      [invoiceNumber, customer_id, req.user.id, paymentStatus, subtotal, Number(discount), totalAmount, paid, notes || null, maxDuration]
    );
    const txId = txRes.insertId;

    for (const pi of preparedItems) {
      await conn.query(
        'INSERT INTO transaction_items (transaction_id, service_id, service_name, unit, quantity, price, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [txId, pi.service_id, pi.service_name, pi.unit, pi.quantity, pi.price, pi.subtotal]
      );
    }

    if (paid > 0) {
      await conn.query(
        'INSERT INTO payments (transaction_id, user_id, amount, payment_method, notes) VALUES (?, ?, ?, ?, ?)',
        [txId, req.user.id, paid, payment_method, paid >= totalAmount ? 'Pembayaran lunas saat transaksi' : 'Pembayaran DP']
      );
    }

    await conn.commit();

    const [[created]] = await pool.query(
      `SELECT t.*, c.name AS customer_name, c.phone AS customer_phone, c.address AS customer_address, u.name AS cashier_name
       FROM transactions t
       JOIN customers c ON t.customer_id = c.id
       JOIN users u ON t.user_id = u.id
       WHERE t.id = ?`,
      [txId]
    );
    created.items = preparedItems;

    res.status(201).json({ success: true, message: 'Transaksi berhasil dibuat', data: created });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

app.patch('/api/transactions/:id/status', authenticate, async (req, res, next) => {
  try {
    const { status } = req.body;
    const valid = ['antrian', 'dicuci', 'disetrika', 'siap_diambil', 'selesai'];
    if (!valid.includes(status)) {
      return res.status(400).json({ success: false, message: 'Status tidak valid' });
    }
    await pool.query('UPDATE transactions SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ success: true, message: 'Status cucian diperbarui' });
  } catch (err) {
    next(err);
  }
});

app.put('/api/transactions/:id', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const { status, discount = 0, notes } = req.body;
    const [[tx]] = await pool.query('SELECT * FROM transactions WHERE id = ?', [req.params.id]);
    if (!tx) return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan' });

    const newDiscount = Math.max(0, Number(discount) || 0);
    const totalAmount = Math.max(0, Number(tx.subtotal) - newDiscount);
    const paid = Number(tx.paid_amount);
    let paymentStatus = 'belum_bayar';
    if (paid >= totalAmount && totalAmount > 0) paymentStatus = 'lunas';
    else if (paid > 0) paymentStatus = 'dp';

    await pool.query(
      'UPDATE transactions SET status = ?, discount = ?, total_amount = ?, payment_status = ?, notes = ? WHERE id = ?',
      [status || tx.status, newDiscount, totalAmount, paymentStatus, notes ?? tx.notes, req.params.id]
    );
    res.json({ success: true, message: 'Transaksi berhasil diperbarui' });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/transactions/:id', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    await pool.query('DELETE FROM transactions WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Transaksi berhasil dihapus' });
  } catch (err) {
    next(err);
  }
});

// =============================================
// PAYMENTS ROUTES
// =============================================
app.get('/api/payments', authenticate, async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const search = (req.query.search || '').trim();
    const method = req.query.payment_method || '';
    const startDate = req.query.startDate || '';
    const endDate = req.query.endDate || '';

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push('(t.invoice_number LIKE ? OR c.name LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (method) {
      conditions.push('p.payment_method = ?');
      params.push(method);
    }
    if (startDate) {
      conditions.push('DATE(p.paid_at) >= ?');
      params.push(startDate);
    }
    if (endDate) {
      conditions.push('DATE(p.paid_at) <= ?');
      params.push(endDate);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM payments p JOIN transactions t ON p.transaction_id = t.id JOIN customers c ON t.customer_id = c.id ${where}`,
      params
    );
    const [rows] = await pool.query(
      `SELECT p.*, t.invoice_number, t.total_amount, c.name AS customer_name, u.name AS cashier_name
       FROM payments p
       JOIN transactions t ON p.transaction_id = t.id
       JOIN customers c ON t.customer_id = c.id
       JOIN users u ON p.user_id = u.id
       ${where}
       ORDER BY p.paid_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, page, limit, total);
  } catch (err) {
    next(err);
  }
});

app.post('/api/payments', authenticate, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { transaction_id, amount, payment_method = 'tunai', notes } = req.body;
    const payAmount = Number(amount);
    if (!transaction_id || !payAmount || payAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Nominal pembayaran tidak valid' });
    }

    const [[tx]] = await conn.query('SELECT * FROM transactions WHERE id = ?', [transaction_id]);
    if (!tx) return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan' });

    const newPaid = Math.min(Number(tx.total_amount), Number(tx.paid_amount) + payAmount);
    const newStatus = newPaid >= Number(tx.total_amount) ? 'lunas' : 'dp';

    await conn.query('INSERT INTO payments (transaction_id, user_id, amount, payment_method, notes) VALUES (?, ?, ?, ?, ?)', [
      transaction_id,
      req.user.id,
      payAmount,
      payment_method,
      notes || 'Pelunasan pembayaran',
    ]);
    await conn.query('UPDATE transactions SET paid_amount = ?, payment_status = ? WHERE id = ?', [
      newPaid,
      newStatus,
      transaction_id,
    ]);

    await conn.commit();
    res.status(201).json({ success: true, message: 'Pembayaran berhasil dicatat' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// =============================================
// EXPENSES ROUTES
// =============================================
app.get('/api/expenses', authenticate, async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const search = (req.query.search || '').trim();
    const category = req.query.category || '';
    const startDate = req.query.startDate || '';
    const endDate = req.query.endDate || '';

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push('(e.title LIKE ? OR e.notes LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (category) {
      conditions.push('e.category = ?');
      params.push(category);
    }
    if (startDate) {
      conditions.push('e.expense_date >= ?');
      params.push(startDate);
    }
    if (endDate) {
      conditions.push('e.expense_date <= ?');
      params.push(endDate);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM expenses e ${where}`, params);
    const [rows] = await pool.query(
      `SELECT e.*, u.name AS user_name FROM expenses e JOIN users u ON e.user_id = u.id ${where} ORDER BY e.expense_date DESC, e.id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, page, limit, total);
  } catch (err) {
    next(err);
  }
});

app.post('/api/expenses', authenticate, upload.single('receipt_image'), async (req, res, next) => {
  try {
    const { title, category, amount, expense_date, notes } = req.body;
    if (!title || !amount || !expense_date) {
      return res.status(400).json({ success: false, message: 'Judul, nominal, dan tanggal wajib diisi' });
    }
    const receiptPath = req.file ? `/${UPLOAD_DIR}/${req.file.filename}` : null;
    await pool.query(
      'INSERT INTO expenses (user_id, title, category, amount, expense_date, notes, receipt_image) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [req.user.id, title.trim(), category || 'lainnya', Number(amount), expense_date, notes || null, receiptPath]
    );
    res.status(201).json({ success: true, message: 'Pengeluaran berhasil dicatat' });
  } catch (err) {
    next(err);
  }
});

app.put('/api/expenses/:id', authenticate, async (req, res, next) => {
  try {
    const { title, category, amount, expense_date, notes } = req.body;
    await pool.query(
      'UPDATE expenses SET title = ?, category = ?, amount = ?, expense_date = ?, notes = ? WHERE id = ?',
      [title.trim(), category, Number(amount), expense_date, notes || null, req.params.id]
    );
    res.json({ success: true, message: 'Pengeluaran berhasil diperbarui' });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/expenses/:id', authenticate, async (req, res, next) => {
  try {
    await pool.query('DELETE FROM expenses WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Pengeluaran berhasil dihapus' });
  } catch (err) {
    next(err);
  }
});

// =============================================
// FINANCIAL REPORTS (ADMIN ONLY)
// =============================================
app.get('/api/reports/financial', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const startDate = req.query.startDate || new Date(new Date().setDate(1)).toISOString().slice(0, 10);
    const endDate = req.query.endDate || new Date().toISOString().slice(0, 10);

    const [[income]] = await pool.query(
      'SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE DATE(paid_at) BETWEEN ? AND ?',
      [startDate, endDate]
    );
    const [[expense]] = await pool.query(
      'SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE expense_date BETWEEN ? AND ?',
      [startDate, endDate]
    );
    const [paymentByMethod] = await pool.query(
      'SELECT payment_method, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count FROM payments WHERE DATE(paid_at) BETWEEN ? AND ? GROUP BY payment_method',
      [startDate, endDate]
    );
    const [expenseByCategory] = await pool.query(
      'SELECT category, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count FROM expenses WHERE expense_date BETWEEN ? AND ? GROUP BY category',
      [startDate, endDate]
    );
    const [incomeDetails] = await pool.query(
      `SELECT p.paid_at, t.invoice_number, c.name AS customer_name, p.payment_method, p.amount, u.name AS cashier_name
       FROM payments p
       JOIN transactions t ON p.transaction_id = t.id
       JOIN customers c ON t.customer_id = c.id
       JOIN users u ON p.user_id = u.id
       WHERE DATE(p.paid_at) BETWEEN ? AND ?
       ORDER BY p.paid_at DESC`,
      [startDate, endDate]
    );
    const [expenseDetails] = await pool.query(
      `SELECT e.expense_date, e.title, e.category, e.amount, u.name AS user_name, e.notes
       FROM expenses e
       JOIN users u ON e.user_id = u.id
       WHERE e.expense_date BETWEEN ? AND ?
       ORDER BY e.expense_date DESC, e.id DESC`,
      [startDate, endDate]
    );

    const totalIncome = Number(income.total);
    const totalExpense = Number(expense.total);

    res.json({
      success: true,
      data: {
        startDate,
        endDate,
        totalIncome,
        totalExpense,
        netProfit: totalIncome - totalExpense,
        paymentByMethod,
        expenseByCategory,
        incomeDetails,
        expenseDetails,
      },
    });
  } catch (err) {
    next(err);
  }
});

// =============================================
// USERS / STAFF MANAGEMENT (ADMIN ONLY)
// =============================================
app.get('/api/users', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const search = (req.query.search || '').trim();
    const role = req.query.role || '';

    const conditions = [];
    const params = [];
    if (search) {
      conditions.push('(name LIKE ? OR username LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (role) {
      conditions.push('role = ?');
      params.push(role);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM users ${where}`, params);
    const [rows] = await pool.query(
      `SELECT id, name, username, role, phone, is_active, created_at FROM users ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    sendPaginated(res, rows, page, limit, total);
  } catch (err) {
    next(err);
  }
});

app.post('/api/users', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const { name, username, password, role, phone } = req.body;
    if (!name || !username || !password) {
      return res.status(400).json({ success: false, message: 'Nama, username, dan password wajib diisi' });
    }
    const hashed = await bcrypt.hash(password, 10);
    await pool.query(
      'INSERT INTO users (name, username, password, role, phone) VALUES (?, ?, ?, ?, ?)',
      [name.trim(), username.trim(), hashed, role || 'pegawai', phone || null]
    );
    res.status(201).json({ success: true, message: 'Pegawai berhasil ditambahkan' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ success: false, message: 'Username sudah digunakan' });
    }
    next(err);
  }
});

app.put('/api/users/:id', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const { name, role, phone, is_active, password } = req.body;
    if (password) {
      const hashed = await bcrypt.hash(password, 10);
      await pool.query(
        'UPDATE users SET name = ?, role = ?, phone = ?, is_active = ?, password = ? WHERE id = ?',
        [name.trim(), role, phone || null, is_active ?? 1, hashed, req.params.id]
      );
    } else {
      await pool.query(
        'UPDATE users SET name = ?, role = ?, phone = ?, is_active = ? WHERE id = ?',
        [name.trim(), role, phone || null, is_active ?? 1, req.params.id]
      );
    }
    res.json({ success: true, message: 'Data pegawai diperbarui' });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/users/:id', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    if (Number(req.params.id) === req.user.id) {
      return res.status(400).json({ success: false, message: 'Tidak dapat menghapus akun sendiri' });
    }
    await pool.query('DELETE FROM users WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Pegawai berhasil dihapus' });
  } catch (err) {
    next(err);
  }
});

// =============================================
// SETTINGS ROUTES
// =============================================
app.get('/api/settings', authenticate, async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM settings LIMIT 1');
    res.json({ success: true, data: rows[0] || {} });
  } catch (err) {
    next(err);
  }
});

app.put('/api/settings', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const { shop_name, shop_address, shop_phone, receipt_footer, printer_width } = req.body;
    const width = ['58', '80'].includes(String(printer_width)) ? String(printer_width) : '58';
    await pool.query(
      'UPDATE settings SET shop_name = ?, shop_address = ?, shop_phone = ?, receipt_footer = ?, printer_width = ? WHERE id = 1',
      [shop_name, shop_address, shop_phone, receipt_footer, width]
    );
    res.json({ success: true, message: 'Pengaturan toko & printer berhasil disimpan' });
  } catch (err) {
    next(err);
  }
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Terjadi kesalahan pada server',
  });
});

app.listen(PORT, () => {
  console.log(`Laundry POS Backend running on http://localhost:${PORT}`);
});
