import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Import Controllers and Middlewares
import { login } from './src/controllers/authController.js';
import { getFinancialMetrics } from './src/controllers/dashboardController.js';
import { authenticateToken, requirePermission, requireVoucherPermission } from './src/middlewares/authMiddleware.js';
import { getAccounts, getAccountByTk } from './src/controllers/accountController.js';
import { getPartners, getPartnerByMa, createPartner } from './src/controllers/partnerController.js';
import { getSerials } from './src/controllers/serialController.js';
import {
  getVouchers,
  getVoucherById,
  createVoucher,
  updateVoucher,
  deleteVoucher,
  postVoucher,
  unpostVoucher
} from './src/controllers/voucherController.js';
import {
  getTrialBalance,
  getAccountLedger,
  getGeneralJournal,
  getAuditLogs
} from './src/controllers/reportController.js';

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

// Accounts APIs (Protected)
app.get('/api/v1/accounts', authenticateToken, requirePermission('accounts.view'), getAccounts);
app.get('/api/v1/accounts/:tk', authenticateToken, requirePermission('accounts.view'), getAccountByTk);

// Partners APIs (Protected)
app.get('/api/v1/partners', authenticateToken, requirePermission('partners.view'), getPartners);
app.get('/api/v1/partners/:ma', authenticateToken, requirePermission('partners.view'), getPartnerByMa);
app.post('/api/v1/partners', authenticateToken, requirePermission('partners.create'), createPartner);

// Serials APIs (Protected)
app.get('/api/v1/serials', authenticateToken, getSerials);

// Vouchers APIs (Protected)
app.get('/api/v1/vouchers/:type', authenticateToken, requireVoucherPermission('view'), getVouchers);
app.get('/api/v1/vouchers/:type/:id', authenticateToken, requireVoucherPermission('view'), getVoucherById);
app.post('/api/v1/vouchers/:type', authenticateToken, requireVoucherPermission('write'), createVoucher);
app.put('/api/v1/vouchers/:type/:id', authenticateToken, requireVoucherPermission('write'), updateVoucher);
app.delete('/api/v1/vouchers/:type/:id', authenticateToken, requireVoucherPermission('delete'), deleteVoucher);
app.post('/api/v1/vouchers/:type/:id/post', authenticateToken, requireVoucherPermission('approve'), postVoucher);
app.post('/api/v1/vouchers/:type/:id/unpost', authenticateToken, requireVoucherPermission('cancel'), unpostVoucher);

// Financial Reports APIs (Protected)
app.get('/api/v1/reports/trial-balance', authenticateToken, requirePermission('reports.view'), getTrialBalance);
app.get('/api/v1/reports/account-ledger', authenticateToken, requirePermission('reports.view'), getAccountLedger);
app.get('/api/v1/reports/general-journal', authenticateToken, requirePermission('reports.view'), getGeneralJournal);

// Audit System logs (Protected - Admin only)
app.get('/api/v1/reports/audit-logs', authenticateToken, requirePermission('admin.view'), getAuditLogs);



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
