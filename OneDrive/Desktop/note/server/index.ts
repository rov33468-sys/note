import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDb, run, get, all } from './db.js';

// Load environment variables from project root
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Initialize database
initDb().then(() => {
  console.log('SQLite Database initialized.');
}).catch((err) => {
  console.error('Failed to initialize database:', err);
});

// TYPES
interface ProductRaw {
  id: string;
  title: string;
  category: string;
  price: number;
  collection: string;
  description: string;
}

interface ImageRaw {
  product_id: string;
  image_url: string;
  display_order: number;
}

interface DetailRaw {
  product_id: string;
  detail_text: string;
  display_order: number;
}

interface SizeRaw {
  product_id: string;
  size_name: string;
}

interface CartItemRaw {
  session_id: string;
  product_id: string;
  selected_size: string;
  quantity: number;
}

interface ArchiveItemRaw {
  session_id: string;
  product_id: string;
}

// ROUTES

// GET /api/products
app.get('/api/products', async (req, res) => {
  try {
    const productsRaw = await all<ProductRaw>('SELECT * FROM products');
    const imagesRaw = await all<ImageRaw>('SELECT * FROM product_images ORDER BY display_order');
    const detailsRaw = await all<DetailRaw>('SELECT * FROM product_details ORDER BY display_order');
    const sizesRaw = await all<SizeRaw>('SELECT * FROM product_sizes');

    const products = productsRaw.map((p) => ({
      ...p,
      images: imagesRaw.filter((img) => img.product_id === p.id).map((img) => img.image_url),
      details: detailsRaw.filter((d) => d.product_id === p.id).map((d) => d.detail_text),
      sizeAvailability: sizesRaw.filter((s) => s.product_id === p.id).map((s) => s.size_name),
    }));

    res.json(products);
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/products/:id
app.get('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const product = await get<ProductRaw>('SELECT * FROM products WHERE id = ?', [id]);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const images = await all<ImageRaw>('SELECT image_url FROM product_images WHERE product_id = ? ORDER BY display_order', [id]);
    const details = await all<DetailRaw>('SELECT detail_text FROM product_details WHERE product_id = ? ORDER BY display_order', [id]);
    const sizes = await all<SizeRaw>('SELECT size_name FROM product_sizes WHERE product_id = ?', [id]);

    res.json({
      ...product,
      images: images.map((img) => img.image_url),
      details: details.map((d) => d.detail_text),
      sizeAvailability: sizes.map((s) => s.size_name),
    });
  } catch (error) {
    console.error('Error fetching product details:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/stories
app.get('/api/stories', async (req, res) => {
  try {
    const stories = await all('SELECT * FROM editorial_stories');
    res.json(stories);
  } catch (error) {
    console.error('Error fetching stories:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/cart
app.get('/api/cart', async (req, res) => {
  try {
    const { sessionId } = req.query;
    if (!sessionId) {
      return res.status(400).json({ error: 'sessionId query parameter required' });
    }

    const items = await all<CartItemRaw>('SELECT * FROM cart_items WHERE session_id = ?', [sessionId]);
    const cartList = [];

    for (const item of items) {
      const p = await get<ProductRaw>('SELECT * FROM products WHERE id = ?', [item.product_id]);
      if (p) {
        const images = await all<ImageRaw>('SELECT image_url FROM product_images WHERE product_id = ? ORDER BY display_order', [item.product_id]);
        const details = await all<DetailRaw>('SELECT detail_text FROM product_details WHERE product_id = ? ORDER BY display_order', [item.product_id]);
        const sizes = await all<SizeRaw>('SELECT size_name FROM product_sizes WHERE product_id = ?', [item.product_id]);

        cartList.push({
          product: {
            ...p,
            images: images.map((img) => img.image_url),
            details: details.map((d) => d.detail_text),
            sizeAvailability: sizes.map((s) => s.size_name),
          },
          quantity: item.quantity,
          selectedSize: item.selected_size,
        });
      }
    }

    res.json(cartList);
  } catch (error) {
    console.error('Error fetching cart:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/cart (add item or update quantity if same product & size exists)
app.post('/api/cart', async (req, res) => {
  try {
    const { sessionId, productId, selectedSize, quantity = 1 } = req.body;
    if (!sessionId || !productId || !selectedSize) {
      return res.status(400).json({ error: 'Missing required body fields: sessionId, productId, selectedSize' });
    }

    const existing = await get<CartItemRaw>(
      'SELECT * FROM cart_items WHERE session_id = ? AND product_id = ? AND selected_size = ?',
      [sessionId, productId, selectedSize]
    );

    if (existing) {
      await run(
        'UPDATE cart_items SET quantity = quantity + ? WHERE session_id = ? AND product_id = ? AND selected_size = ?',
        [quantity, sessionId, productId, selectedSize]
      );
    } else {
      await run(
        'INSERT INTO cart_items (session_id, product_id, selected_size, quantity) VALUES (?, ?, ?, ?)',
        [sessionId, productId, selectedSize, quantity]
      );
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error adding to cart:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// PUT /api/cart (adjust quantity of specific item by delta)
app.put('/api/cart', async (req, res) => {
  try {
    const { sessionId, productId, selectedSize, delta } = req.body;
    if (!sessionId || !productId || !selectedSize || delta === undefined) {
      return res.status(400).json({ error: 'Missing required body fields: sessionId, productId, selectedSize, delta' });
    }

    const item = await get<CartItemRaw>(
      'SELECT quantity FROM cart_items WHERE session_id = ? AND product_id = ? AND selected_size = ?',
      [sessionId, productId, selectedSize]
    );

    if (!item) {
      return res.status(404).json({ error: 'Item not found in cart' });
    }

    const newQty = item.quantity + delta;
    if (newQty <= 0) {
      await run(
        'DELETE FROM cart_items WHERE session_id = ? AND product_id = ? AND selected_size = ?',
        [sessionId, productId, selectedSize]
      );
    } else {
      await run(
        'UPDATE cart_items SET quantity = ? WHERE session_id = ? AND product_id = ? AND selected_size = ?',
        [newQty, sessionId, productId, selectedSize]
      );
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating cart item quantity:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// DELETE /api/cart (remove specific item from cart)
app.delete('/api/cart', async (req, res) => {
  try {
    const { sessionId, productId, selectedSize } = req.body;
    if (!sessionId || !productId || !selectedSize) {
      return res.status(400).json({ error: 'Missing required body fields: sessionId, productId, selectedSize' });
    }

    await run(
      'DELETE FROM cart_items WHERE session_id = ? AND product_id = ? AND selected_size = ?',
      [sessionId, productId, selectedSize]
    );

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting cart item:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/archive
app.get('/api/archive', async (req, res) => {
  try {
    const { sessionId } = req.query;
    if (!sessionId) {
      return res.status(400).json({ error: 'sessionId query parameter required' });
    }

    const items = await all<ArchiveItemRaw>('SELECT product_id FROM archive_items WHERE session_id = ?', [sessionId]);
    res.json(items.map((item) => item.product_id));
  } catch (error) {
    console.error('Error fetching archive:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/archive (toggle archive item status)
app.post('/api/archive', async (req, res) => {
  try {
    const { sessionId, productId } = req.body;
    if (!sessionId || !productId) {
      return res.status(400).json({ error: 'Missing required body fields: sessionId, productId' });
    }

    const existing = await get<ArchiveItemRaw>(
      'SELECT * FROM archive_items WHERE session_id = ? AND product_id = ?',
      [sessionId, productId]
    );

    let archived = false;
    if (existing) {
      await run('DELETE FROM archive_items WHERE session_id = ? AND product_id = ?', [sessionId, productId]);
    } else {
      await run('INSERT INTO archive_items (session_id, product_id) VALUES (?, ?)', [sessionId, productId]);
      archived = true;
    }

    res.json({ success: true, archived });
  } catch (error) {
    console.error('Error toggling archive item:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/stylist (secure backend AI query routing)
app.post('/api/stylist', async (req, res) => {
  try {
    const { message } = req.body;
    if (!message) {
      return res.status(400).json({ error: 'Message field is required' });
    }

    // Try reading key from request body or process environment variables
    const apiKey = req.body.apiKey || process.env.GEMINI_API_KEY;

    if (apiKey) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              contents: [{
                parts: [{
                  text: `You are the N0TE Editorial Atelier Assistant, an expert in high-end architectural fashion, editorial styling, and minimalist silhouettes. 
                  We have products like: Staged Wool Coat ($840), Sculpted Linen Shirt ($320), Form Trousers ($410), Oversized Structure Jacket ($680), Element Technical Parka ($920), Ribbed Base Layer ($180), Architectural Overcoat ($1240), Rigid Raw Denim V2 ($420).
                  Answer this user question in a premium, sophisticated, architectural tone: "${message}"`
                }]
              }]
            }),
          }
        );
        const data = await response.json();
        const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text || "Unable to formulate a styling response. Please verify server API key configuration.";
        return res.json({ response: responseText });
      } catch (err) {
        console.error('Error calling Gemini API from backend:', err);
        // Fall back to rule based if api call fails
      }
    }

    // Fallback: Sophisticated Rule-Based Consultant Responses
    let reply = "Our archive prioritizes structural integrity and high contrast. ";
    const q = message.toLowerCase();

    if (q.includes('coat') || q.includes('overcoat')) {
      reply += "When styling the Staged Wool Coat or Architectural Overcoat, combine it with the Ribbed Base Layer and raw denim. The structural shoulders of the overcoats frame the minimal knit perfectly. Keep the footwear sharp and monochromatic.";
    } else if (q.includes('shirt') || q.includes('linen')) {
      reply += "The Sculpted Linen Shirt features a high-rigidity collar. Style it untucked over our tapered Form Trousers to break the symmetry, matching the Asymmetric Grid philosophy of Edition 004.";
    } else if (q.includes('denim') || q.includes('trousers') || q.includes('pants')) {
      reply += "For the bottom layer, the Rigid Raw Denim V2 features high-contrast white stitching. Pair it with the Oversized Structure Jacket to emphasize the architectural streetwear aesthetic.";
    } else if (q.includes('sustainability') || q.includes('materials') || q.includes('fabric')) {
      reply += "Our virgin wool is sourced sustainably from Northern Italy, providing optimal thermal regulation. All buttons are natural horn, and the cotton canvas is unbleached organic grain.";
    } else {
      reply += "For Edition 004, we recommend layering heavy structures (canvas jackets, wool coats) over clean form-fitting base layers. Avoid accessories; let the asymmetry of the panels speak for itself.";
    }

    res.json({ response: reply });
  } catch (error) {
    console.error('Error handling stylist query:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

interface OrderRaw {
  id: string;
  session_id: string;
  email: string;
  shipping_address: string;
  city: string;
  postal_code: string;
  subtotal: number;
  shipping: number;
  total: number;
  status: string;
  created_at: string;
}

interface OrderItemRaw {
  order_id: string;
  product_id: string;
  selected_size: string;
  quantity: number;
  price: number;
}

// GET /api/orders/:id (Retrieve receipt details)
app.get('/api/orders/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const order = await get<OrderRaw>('SELECT * FROM orders WHERE id = ?', [id]);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const itemsRaw = await all<OrderItemRaw>('SELECT * FROM order_items WHERE order_id = ?', [id]);
    const items = [];

    for (const item of itemsRaw) {
      const p = await get<ProductRaw>('SELECT * FROM products WHERE id = ?', [item.product_id]);
      if (p) {
        const images = await all<ImageRaw>('SELECT image_url FROM product_images WHERE product_id = ? ORDER BY display_order LIMIT 1', [item.product_id]);
        items.push({
          product: {
            id: p.id,
            title: p.title,
            category: p.category,
            price: item.price, // Snapshot price
            images: images.map((img) => img.image_url),
          },
          quantity: item.quantity,
          selectedSize: item.selected_size,
        });
      }
    }

    res.json({
      ...order,
      items
    });
  } catch (error) {
    console.error('Error fetching order details:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/checkout (Process simulated payment, save orders, clear cart)
app.post('/api/checkout', async (req, res) => {
  try {
    const { sessionId, email, shippingAddress, city, postalCode, paymentDetails } = req.body;

    if (!sessionId || !email || !shippingAddress || !city || !postalCode || !paymentDetails) {
      return res.status(400).json({ error: 'Missing required checkout information.' });
    }

    const { cardNumber, expiry, cvc } = paymentDetails;
    if (!cardNumber || !expiry || !cvc) {
      return res.status(400).json({ error: 'Missing credit card payment details.' });
    }

    // Basic Card Validation Simulation
    const cardDigits = cardNumber.replace(/\D/g, '');
    const cvcDigits = cvc.replace(/\D/g, '');
    
    if (cardDigits.length !== 16) {
      return res.status(400).json({ error: 'Invalid card number. Must be exactly 16 digits.' });
    }
    
    if (!/^\d{2}\/\d{2}$/.test(expiry)) {
      return res.status(400).json({ error: 'Invalid expiry date format. Must be MM/YY.' });
    }
    
    const [monthStr, yearStr] = expiry.split('/');
    const month = parseInt(monthStr, 10);
    if (month < 1 || month > 12) {
      return res.status(400).json({ error: 'Invalid card expiry month (must be 01-12).' });
    }

    if (cvcDigits.length !== 3 && cvcDigits.length !== 4) {
      return res.status(400).json({ error: 'Invalid CVC. Must be 3 or 4 digits.' });
    }

    // Fetch active cart items for this session
    const cartItems = await all<CartItemRaw>('SELECT * FROM cart_items WHERE session_id = ?', [sessionId]);
    if (!cartItems || cartItems.length === 0) {
      return res.status(400).json({ error: 'Your shopping bag is empty. Add items to checkout.' });
    }

    // Calculate checkout totals
    let subtotal = 0;
    const checkoutItems = [];

    for (const item of cartItems) {
      const p = await get<ProductRaw>('SELECT * FROM products WHERE id = ?', [item.product_id]);
      if (!p) {
        return res.status(400).json({ error: `Product with ID ${item.product_id} no longer exists.` });
      }
      subtotal += p.price * item.quantity;
      checkoutItems.push({
        productId: item.product_id,
        selectedSize: item.selected_size,
        quantity: item.quantity,
        price: p.price,
      });
    }

    const shipping = subtotal >= 500 ? 0 : 15;
    const total = subtotal + shipping;

    // Generate Order ID
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const orderId = `N0TE-2026-${randomSuffix}`;

    // SQLite Transaction to save order and clear cart
    await run('BEGIN TRANSACTION;');
    try {
      // Save order record
      await run(
        'INSERT INTO orders (id, session_id, email, shipping_address, city, postal_code, subtotal, shipping, total, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [orderId, sessionId, email, shippingAddress, city, postalCode, subtotal, shipping, total, 'COMPLETED']
      );

      // Save order items
      for (const item of checkoutItems) {
        await run(
          'INSERT INTO order_items (order_id, product_id, selected_size, quantity, price) VALUES (?, ?, ?, ?, ?)',
          [orderId, item.productId, item.selectedSize, item.quantity, item.price]
        );
      }

      // Clear session cart
      await run('DELETE FROM cart_items WHERE session_id = ?', [sessionId]);
      await run('COMMIT;');
    } catch (dbErr) {
      await run('ROLLBACK;');
      throw dbErr;
    }

    // Return the created order details
    res.json({
      success: true,
      order: {
        id: orderId,
        sessionId,
        email,
        shippingAddress,
        city,
        postalCode,
        subtotal,
        shipping,
        total,
        status: 'COMPLETED',
        created_at: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error during checkout transaction:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
