const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');

// Process order form submission
router.post('/process-order', orderController.processOrder);

module.exports = router;