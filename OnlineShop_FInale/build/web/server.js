const express = require('express');
const path = require('path');
const mysql = require('mysql2');
const multer = require('multer');

const app = express();
const PORT = 3000;

// Serve static files from the web directory
app.use(express.static(path.join(__dirname)));
app.use(express.json());

// MySQL connection
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '', // Set your MySQL password
  database: 'shopping_db',
});

db.connect((err) => {
  if (err) {
    console.error('MySQL connection error:', err);
  } else {
    console.log('Connected to MySQL database.');
  }
});

// Login API
app.post('/api/login', (req, res) => {
  const { role, username, password } = req.body;
  if (!role || !username || !password) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  const sql = 'SELECT * FROM users WHERE username = ? AND password = ? AND role = ?';
  db.query(sql, [username, password, role], (err, results) => {
    if (err) {
      return res.json({ success: false, message: 'Database error.' });
    }
    if (results.length > 0) {
      if (role === 'admin') {
        return res.json({ success: true, redirect: '/index.html' });
      } else {
        return res.json({ success: true, redirect: '/homepage.html' });
      }
    } else {
      return res.json({ success: false, message: `❌ Invalid ${role} credentials` });
    }
  });
});

// Register API (new user only)
app.post('/api/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  // Check if username already exists for user role
  const checkSql = 'SELECT * FROM users WHERE username = ? AND role = ?';
  db.query(checkSql, [username, 'user'], (err, results) => {
    if (err) {
      return res.json({ success: false, message: 'Database error.' });
    }
    if (results.length > 0) {
      return res.json({ success: false, message: 'Username already exists.' });
    }
    // Insert new user
    const insertSql = 'INSERT INTO users (username, password, role) VALUES (?, ?, ?)';
    db.query(insertSql, [username, password, 'user'], (err2) => {
      if (err2) {
        return res.json({ success: false, message: 'Registration failed.' });
      }
      return res.json({ success: true });
    });
  });
});

// Multer setup for image uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(__dirname, 'uploads'));
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  }
});
const upload = multer({ storage: storage });

// Add Product API
app.post('/api/addProduct', upload.single('image'), (req, res) => {
  const { name, cost, description } = req.body;
  const image = req.file ? req.file.filename : null;
  if (!name || !cost || !image || !description) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  const sql = 'INSERT INTO products (name, cost, description, image) VALUES (?, ?, ?, ?)';
  db.query(sql, [name, cost, description, image], (err) => {
    if (err) {
      return res.json({ success: false, message: 'Database error.' });
    }
    return res.json({ success: true });
  });
});

// Get All Products API
app.get('/api/products', (req, res) => {
  db.query('SELECT * FROM products', (err, results) => {
    if (err) {
      return res.json({ success: false, message: 'Database error.', products: [] });
    }
    return res.json({ success: true, products: results });
  });
});

// Delete Product API
app.delete('/api/products/:id', (req, res) => {
  const id = req.params.id;
  db.query('DELETE FROM products WHERE id = ?', [id], (err, result) => {
    if (err) {
      return res.json({ success: false, message: 'Database error.' });
    }
    return res.json({ success: true });
  });
});

// Edit Product API
app.put('/api/products/:id', express.json(), (req, res) => {
  const id = req.params.id;
  const { name, description, cost } = req.body;
  if (!name || !description || !cost) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  db.query('UPDATE products SET name = ?, description = ?, cost = ? WHERE id = ?', [name, description, cost, id], (err, result) => {
    if (err) {
      return res.json({ success: false, message: 'Database error.' });
    }
    return res.json({ success: true });
  });
});

// Purchase API
app.post('/api/purchase', (req, res) => {
  const { products } = req.body;
  if (!Array.isArray(products) || products.length === 0) {
    return res.json({ success: false, message: 'No products selected.' });
  }
  // Example: Insert purchases into a purchases table (create if not exists)
  // You can expand this logic as needed
  const values = products.map(p => [parseInt(p.id), parseInt(p.quantity)]);
  // For demo, just return success (implement your own logic as needed)
  // Optionally, you can insert into a purchases table:
  // db.query('INSERT INTO purchases (product_id, quantity) VALUES ?', [values], ...)
  return res.json({ success: true });
});

// Route for homepage.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'homepage.html'));
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}/homepage.html`);
});
