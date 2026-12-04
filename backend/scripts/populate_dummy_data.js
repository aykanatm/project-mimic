const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const dbPath = path.join(__dirname, 'data', 'mimic.db');
const db = new Database(dbPath);

const dummyBins = [
  { desc: 'User Profile API', status: 200, body: JSON.stringify({ id: 1, name: 'John Doe', email: 'john@example.com' }), headers: JSON.stringify({ 'Content-Type': 'application/json' }) },
  { desc: 'Auth Token Service', status: 200, body: JSON.stringify({ token: 'eyJhbGciOiJIUzI1...', expires_in: 3600 }), headers: JSON.stringify({ 'Content-Type': 'application/json' }) },
  { desc: 'Payment Gateway (Fail)', status: 402, body: JSON.stringify({ error: 'Insufficient funds' }), headers: JSON.stringify({ 'Content-Type': 'application/json' }) },
  { desc: 'Product Search API', status: 200, body: JSON.stringify({ results: [{ id: 'p1', name: 'Laptop' }, { id: 'p2', name: 'Mouse' }] }), headers: JSON.stringify({ 'Content-Type': 'application/json' }) },
  { desc: 'Critical System Error', status: 500, body: JSON.stringify({ error: 'Internal Server Error', trace_id: 'abc-123' }), headers: JSON.stringify({ 'Content-Type': 'application/json' }) },
  { desc: 'Resource Not Found', status: 404, body: JSON.stringify({ message: 'The requested resource does not exist' }), headers: JSON.stringify({ 'Content-Type': 'application/json' }) },
  { desc: 'Rate Limit Exceeded', status: 429, body: JSON.stringify({ error: 'Too many requests', retry_after: 60 }), headers: JSON.stringify({ 'Retry-After': '60', 'Content-Type': 'application/json' }) },
  { desc: 'Forbidden Access', status: 403, body: JSON.stringify({ error: 'You do not have permission to access this resource' }), headers: JSON.stringify({ 'Content-Type': 'application/json' }) },
  { desc: 'Weather Forecast API', status: 200, body: JSON.stringify({ city: 'New York', temp: 22, condition: 'Sunny' }), headers: JSON.stringify({ 'Content-Type': 'application/json' }) },
  { desc: 'Stock Market Ticker', status: 200, body: JSON.stringify({ symbol: 'AAPL', price: 150.25, change: '+1.2%' }), headers: JSON.stringify({ 'Content-Type': 'application/json' }) },
  { desc: 'Email Dispatcher', status: 202, body: JSON.stringify({ message: 'Email queued for delivery' }), headers: JSON.stringify({ 'Content-Type': 'application/json' }) },
  { desc: 'File Upload Endpoint', status: 201, body: JSON.stringify({ file_id: 'file_987', url: '/uploads/doc.pdf' }), headers: JSON.stringify({ 'Content-Type': 'application/json' }) },
  { desc: 'Input Validation Error', status: 400, body: JSON.stringify({ error: 'Invalid request parameters', fields: { email: 'invalid format' } }), headers: JSON.stringify({ 'Content-Type': 'application/json' }) },
  { desc: 'Legacy XML API (JSON)', status: 200, body: JSON.stringify({ xml_wrapper: { data: 'legacy content' } }), headers: JSON.stringify({ 'Content-Type': 'application/json' }) },
  { desc: 'Admin Panel Access', status: 401, body: JSON.stringify({ error: 'Authentication required' }), headers: JSON.stringify({ 'WWW-Authenticate': 'Bearer' }) },
  { desc: 'System Health Check', status: 200, body: JSON.stringify({ status: 'up', uptime: '48h', version: '1.0.0' }), headers: JSON.stringify({ 'Content-Type': 'application/json' }) },
  { desc: 'Analytics Event Sink', status: 204, body: null, headers: JSON.stringify({}) },
  { desc: 'User Settings API', status: 200, body: JSON.stringify({ theme: 'dark', notifications: true, language: 'en' }), headers: JSON.stringify({ 'Content-Type': 'application/json' }) },
  { desc: 'Notification Bell', status: 200, body: JSON.stringify({ unread_count: 5, latest: 'New message from Alice' }), headers: JSON.stringify({ 'Content-Type': 'application/json' }) },
  { desc: 'Global Config API', status: 200, body: JSON.stringify({ maintenance_mode: false, feature_flags: { beta_ui: true } }), headers: JSON.stringify({ 'Content-Type': 'application/json' }) },
];

const insertBin = db.prepare(`
  INSERT INTO bins (id, description, mock_status, mock_body, mock_headers) 
  VALUES (?, ?, ?, ?, ?)
`);

console.log('Populating dummy data...');
const transaction = db.transaction((bins) => {
  for (const bin of bins) {
    insertBin.run(uuidv4(), bin.desc, bin.status, bin.body, bin.headers);
  }
});

transaction(dummyBins);
console.log('Successfully created 20 dummy bins!');