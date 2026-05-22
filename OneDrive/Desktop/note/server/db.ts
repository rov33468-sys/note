import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import { products as mockProducts, editorialStories as mockStories } from '../src/data.js';

// Get current directory path
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = path.resolve(__dirname, 'atelier.db');

// Handle both ESM default and CommonJS namespace
const sqlite3Lib = (sqlite3 as any).default || sqlite3;
export const db = new sqlite3Lib.Database(DB_PATH);

// Helper function to run queries using promises
export const run = (sql: string, params: any[] = []): Promise<sqlite3.RunResult> => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
};

// Helper function to get a single row
export const get = <T>(sql: string, params: any[] = []): Promise<T | undefined> => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row as T);
    });
  });
};

// Helper function to get all rows
export const all = <T>(sql: string, params: any[] = []): Promise<T[]> => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows as T[]);
    });
  });
};

export const initDb = async () => {
  // Enable foreign keys
  await run('PRAGMA foreign_keys = ON;');

  // Create products table
  await run(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      price REAL NOT NULL,
      collection TEXT NOT NULL,
      description TEXT NOT NULL
    );
  `);

  // Create product images table
  await run(`
    CREATE TABLE IF NOT EXISTS product_images (
      product_id TEXT NOT NULL,
      image_url TEXT NOT NULL,
      display_order INTEGER DEFAULT 0,
      PRIMARY KEY (product_id, image_url),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );
  `);

  // Create product details table
  await run(`
    CREATE TABLE IF NOT EXISTS product_details (
      product_id TEXT NOT NULL,
      detail_text TEXT NOT NULL,
      display_order INTEGER DEFAULT 0,
      PRIMARY KEY (product_id, detail_text),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );
  `);

  // Create product sizes table
  await run(`
    CREATE TABLE IF NOT EXISTS product_sizes (
      product_id TEXT NOT NULL,
      size_name TEXT NOT NULL,
      PRIMARY KEY (product_id, size_name),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );
  `);

  // Create editorial stories table
  await run(`
    CREATE TABLE IF NOT EXISTS editorial_stories (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      image TEXT NOT NULL,
      content TEXT NOT NULL
    );
  `);

  // Create cart items table
  await run(`
    CREATE TABLE IF NOT EXISTS cart_items (
      session_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      selected_size TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (session_id, product_id, selected_size),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );
  `);

  // Create archive items table
  await run(`
    CREATE TABLE IF NOT EXISTS archive_items (
      session_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      PRIMARY KEY (session_id, product_id),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );
  `);

  // Create orders table
  await run(`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      email TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      city TEXT NOT NULL,
      postal_code TEXT NOT NULL,
      subtotal REAL NOT NULL,
      shipping REAL NOT NULL,
      total REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'COMPLETED',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Create order items table
  await run(`
    CREATE TABLE IF NOT EXISTS order_items (
      order_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      selected_size TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      price REAL NOT NULL,
      PRIMARY KEY (order_id, product_id, selected_size),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );
  `);

  // Check if products are already seeded
  const existingProducts = await all('SELECT id FROM products LIMIT 1');
  if (existingProducts.length === 0) {
    console.log('Seeding database with premium garments...');

    for (const p of mockProducts) {
      await run(
        'INSERT INTO products (id, title, category, price, collection, description) VALUES (?, ?, ?, ?, ?, ?)',
        [p.id, p.title, p.category, p.price, p.collection, p.description]
      );

      // Seed images
      for (let i = 0; i < p.images.length; i++) {
        await run(
          'INSERT INTO product_images (product_id, image_url, display_order) VALUES (?, ?, ?)',
          [p.id, p.images[i], i]
        );
      }

      // Seed details
      for (let i = 0; i < p.details.length; i++) {
        await run(
          'INSERT INTO product_details (product_id, detail_text, display_order) VALUES (?, ?, ?)',
          [p.id, p.details[i], i]
        );
      }

      // Seed sizes
      for (const size of p.sizeAvailability) {
        await run(
          'INSERT INTO product_sizes (product_id, size_name) VALUES (?, ?)',
          [p.id, size]
        );
      }
    }

    console.log('Seeding editorial stories...');
    for (const s of mockStories) {
      await run(
        'INSERT INTO editorial_stories (id, title, subtitle, image, content) VALUES (?, ?, ?, ?, ?)',
        [s.id, s.title, s.subtitle, s.image, s.content]
      );
    }

    console.log('Database seeding completed.');
  }
};
