const express = require('express');
const router = express.Router();
const Stripe = require('stripe');
const stripe = Stripe('sk_test_51Rc9HMHBXBu7SDDOUmCL4Ig9IvclHP8f9SBTbLkllKEkB1ys8ukPFX4Av2evWRvVTEkfFAVBk7cwv49siOfJpgrb00Hh2ra1Sx'); // Replace with your Stripe secret key

exports.processOrder = (req, res) => {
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
};

router.post('/create-checkout-session', async (req, res) => {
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

module.exports = router;