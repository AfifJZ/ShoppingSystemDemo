const express = require('express');
const path = require('path');
const mysql = require('mysql2');
const multer = require('multer');
const Stripe = require('stripe');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = 3000;
const stripe = Stripe('sk_test_51Rc9HMHBXBu7SDDOUmCL4Ig9IvclHP8f9SBTbLkllKEkB1ys8ukPFX4Av2evWRvVTEkfFAVBk7cwv49siOfJpgrb00Hh2ra1Sx'); // Replace with your Stripe secret key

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

// Create order_history table if not exists (run once at server start)
const createHistoryTable = `CREATE TABLE IF NOT EXISTS order_history (
  id VARCHAR(32) PRIMARY KEY,
  fullName VARCHAR(255),
  phoneNumber VARCHAR(50),
  deliveryAddress TEXT,
  message TEXT,
  shippingOption VARCHAR(50),
  products JSON,
  totalQty INT,
  totalCost DECIMAL(10,2),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`;
db.query(createHistoryTable, (err) => {
  if (err) console.error('Failed to ensure order_history table:', err);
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
      const user = results[0];
      if (role === 'admin') {
        return res.json({ success: true, redirect: '/index.html', userId: user.id });
      } else {
        return res.json({ success: true, redirect: '/homepage.html', userId: user.id });
      }
    } else {
      return res.json({ success: false, message: `❌ Invalid ${role} credentials` });
    }
  });
});

// STEP 1: Basic user registration
app.post('/api/register', (req, res) => {
  const { username, password, id } = req.body;
  if (!username || !password) {
    return res.json({ success: false, message: 'Username and password are required.' });
  }

  const userId = id || uuidv4();
  const checkSql = 'SELECT * FROM users WHERE username = ?';
  db.query(checkSql, [username], (err, results) => {
    if (err) return res.json({ success: false, message: 'Database error.' });
    if (results.length > 0) {
      return res.json({ success: false, message: 'Username already exists.' });
    }

    const insertSql = 'INSERT INTO users (id, username, password, role) VALUES (?, ?, ?, ?)';
    db.query(insertSql, [userId, username, password, 'user'], (err2) => {
      if (err2) return res.json({ success: false, message: 'Registration failed.' });
      return res.json({ success: true, id: userId });
    });
  });
});

// STEP 2: User details update
app.post('/api/register-details', (req, res) => {
  const { id, fullName, phoneNumber, homeAddress } = req.body;
  if (!id || !fullName || !phoneNumber || !homeAddress) {
    return res.json({ success: false, message: 'All fields are required.' });
  }

  const updateSql = `
    UPDATE users SET fullName = ?, phoneNumber = ?, homeAddress = ? WHERE id = ?
  `;
  db.query(updateSql, [fullName, phoneNumber, homeAddress, id], (err, result) => {
    if (err) return res.json({ success: false, message: 'Database error.' });
    if (result.affectedRows === 0) return res.json({ success: false, message: 'User not found.' });
    return res.json({ success: true, message: 'Details updated.' });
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

// Process order form submission
app.post('/process-order', (req, res) => {
  const orderData = {
    userID: req.body.userID,
    products: req.body.products,
    deliveryAddress: req.body.deliveryAddress,
    paymentMethod: req.body.paymentMethod,
    totalAmount: req.body.totalAmount,
    sellerMessage: req.body.sellerMessage
  };
  // Here you would typically save to database
  console.log('Processing order:', orderData);
  res.json({
    success: true,
    message: 'Order received successfully',
    orderId: Date.now() // Temporary mock order ID
  });
});

// Stripe Checkout Session endpoint
app.post('/create-checkout-session', async (req, res) => {
  const { products, totalAmount } = req.body;
  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: products.map(p => ({
        price_data: {
          currency: 'myr',
          product_data: { name: p.productName },
          unit_amount: Math.round(Number(p.unitPrice) * 100),
        },
        quantity: Number(p.quantity),
      })),
      mode: 'payment',
      success_url: 'http://localhost:3000/success',
      cancel_url: 'http://localhost:3000/cancel',
    });
    res.json({ id: session.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Save order to history (API)
app.post('/api/history', (req, res) => {
  const { id, fullName, phoneNumber, deliveryAddress, message, shippingOption, products, totalQty, totalCost } = req.body;
  const sql = 'INSERT INTO order_history (id, fullName, phoneNumber, deliveryAddress, message, shippingOption, products, totalQty, totalCost) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)';
  db.query(sql, [id, fullName, phoneNumber, deliveryAddress, message, shippingOption, JSON.stringify(products), totalQty, totalCost], (err) => {
    if (err) return res.json({ success: false, message: 'Database error.' });
    res.json({ success: true });
  });
});

// Get order history (API)
app.get('/api/history', (req, res) => {
  db.query('SELECT * FROM order_history ORDER BY created_at DESC', (err, results) => {
    if (err) return res.json({ success: false, orders: [] });
    // Parse products JSON for each order
    const orders = results.map(row => ({
      ...row,
      products: JSON.parse(row.products || '[]')
    }));
    res.json({ success: true, orders });
  });
});

// Get user details by ID
app.get('/api/user/:id', (req, res) => {
  const userId = req.params.id;
  db.query('SELECT id, fullName, phoneNumber, homeAddress FROM users WHERE id = ?', [userId], (err, results) => {
    if (err || results.length === 0) {
      return res.json({ success: false, message: 'User not found.' });
    }
    res.json({ success: true, user: results[0] });
  });
});

// Route for homepage.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'homepage.html'));
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}/homepage.html`);
});
