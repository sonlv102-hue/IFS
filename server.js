import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Import Controllers and Middlewares
import { login } from './src/controllers/authController.js';
import { getFinancialMetrics } from './src/controllers/dashboardController.js';
import { authenticateToken, requirePermission } from './src/middlewares/authMiddleware.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS and parsing of JSON bodies
app.use(cors());
app.use(express.json());

// Serve static frontend files from 'public' folder
app.use(express.static(path.join(__dirname, 'public')));

// Authentication API
app.post('/api/v1/auth/login', login);

// Dashboard API (Protected)
app.get('/api/v1/dashboard/metrics', 
  authenticateToken, 
  requirePermission('dashboard.view'), 
  getFinancialMetrics
);

// Health Check API
app.get('/api/v1/health', (req, res) => {
  res.json({
    success: true,
    message: 'MiniERP Backend API is running',
    timestamp: new Date()
  });
});

// Serve frontend SPA for all other routes
app.get('{/*path}', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error: ', err);
  res.status(500).json({
    success: false,
    error: {
      code: 'SERVER_ERROR',
      message: 'Đã xảy ra lỗi hệ thống. Vui lòng liên hệ quản trị viên.'
    }
  });
});

// Start the server
app.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`MiniERP Server is running on port: ${PORT}`);
  console.log(`Local Access: http://localhost:${PORT}`);
  console.log(`==================================================`);
});
