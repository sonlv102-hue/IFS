import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Import Controllers and Middlewares
import { login, refreshMe } from './src/controllers/authController.js';
import { getFinancialMetrics } from './src/controllers/dashboardController.js';
import { authenticateToken, requirePermission, requireVoucherPermission } from './src/middlewares/authMiddleware.js';
import { getAccounts, getAccountByTk } from './src/controllers/accountController.js';
import { getPartners, getPartnerByMa, createPartner } from './src/controllers/partnerController.js';
import { getSerials } from './src/controllers/serialController.js';
import { getBranches } from './src/controllers/branchController.js';
import {
  getUsers,
  getRoles,
  createUser,
  setUserStatus,
  setUserRoles,
  resetPassword
} from './src/controllers/userController.js';
import {
  getVouchers,
  getApprovalPendingVouchers,
  getUnpostedVouchers,
  getVoucherById,
  createVoucher,
  updateVoucher,
  deleteVoucher,
  submitVoucher,
  approveVoucher,
  returnVoucherToDraft,
  postVoucher,
  unpostVoucher,
  batchPostVouchers
} from './src/controllers/voucherController.js';
import {
  listAssets, importAssets, computeDep, previewDep, postDep, unpostDep,
  depSchedule, assetMovement, faReconcile, assetMovementHistory, assetImportHistory,
  listTools, importTools, computeAlloc, previewAlloc, postAlloc, unpostAlloc,
  allocSchedule, toolMovement, toolReconcile, toolMovementHistory, toolImportHistory
} from './src/controllers/assetController.js';
import {
  listEmployees, importEmployees, setEmployeeStatus,
  importAttendance, getAttendance,
  computeRun, listRuns, getRunDetail, approveRun, postRun, unpostRun, payRun, unpayRun, getPayslip,
  listAdjustments, createAdjustment, updateAdjustment, deleteAdjustment,
  listSlips, getSlipDetail, getMonthlyReportHandler
} from './src/controllers/payrollController.js';
import {
  getInsRules, computeInsRun, listInsRuns, getInsRunDetail,
  postInsRun, unpostInsRun, reconcileInsurance
} from './src/controllers/insuranceController.js';
import {
  getTrialBalance,
  getAccountLedger,
  getGeneralJournal,
  getTT200BalanceSheet,
  getTT200IncomeStatement,
  getFinancialStatement,
  getAuditLogs,
  getReversalHistory,
  getArApLedger,
  getArApAging
} from './src/controllers/reportController.js';
import {
  getProvisionPreview, postProvisionHandler, unpostProvisionHandler
} from './src/controllers/arProvisionController.js';
import {
  getCurrencies,
  createCurrency,
  updateCurrency,
  deleteCurrency,
  getExchangeRates,
  getCurrentRates,
  createExchangeRate,
  updateExchangeRate,
  deleteExchangeRate
} from './src/controllers/currencyController.js';
import {
  listPeriods, lockPeriod, unlockPeriod, checkPeriodDate
} from './src/controllers/periodController.js';
import { getFxRevaluePreview, postFxRevalueHandler, unpostFxRevalueHandler } from './src/controllers/fxRevalueController.js';
import { printVoucher, printPayslip } from './src/controllers/printController.js';
import {
  getClosingPreview, postClosingEntries, postReverseClosing
} from './src/controllers/closingEntryController.js';
import {
  exportFinancialStatement, exportTrialBalance
} from './src/controllers/exportController.js';
import {
  getCompanySettings, updateCompanySettings
} from './src/controllers/companyController.js';
import {
  getBankAccounts, postBankAccount, putBankAccount, putBankAccountStatus
} from './src/controllers/bankController.js';
import {
  getUncList, getUncDetail, postCreateUnc, putUpdateUnc, deleteUncHandler,
  makeTransitionHandler, postUncHandler, unpostUncHandler, copyUncHandler, printUnc
} from './src/controllers/uncController.js';
import { getReconcileSummary } from './src/controllers/reconcileController.js';
import {
  importBankStatement, listBankStatements,
  getBankStatementLines, confirmBankStatement
} from './src/controllers/bankStmtController.js';
import {
  suggestMatches, createReconLink,
  deleteReconLink, getReconReport
} from './src/controllers/bankReconController.js';
import {
  getInvoiceList, getInvoiceDetail, postCreateInvoice, putUpdateInvoice, deleteInvoiceHandler,
  confirmInvoiceHandler, cancelInvoiceHandler, validateInvoiceHandler, postInvoiceHandler, unpostInvoiceHandler
} from './src/controllers/salesInvoiceController.js';
import {
  getInvoiceList as getPurchaseInvoiceList, getInvoiceDetail as getPurchaseInvoiceDetail,
  postCreateInvoice as postCreatePurchaseInvoice, putUpdateInvoice as putUpdatePurchaseInvoice,
  deleteInvoiceHandler as deletePurchaseInvoiceHandler, confirmInvoiceHandler as confirmPurchaseInvoiceHandler,
  cancelInvoiceHandler as cancelPurchaseInvoiceHandler, validateInvoiceHandler as validatePurchaseInvoiceHandler,
  postInvoiceHandler as postPurchaseInvoiceHandler, unpostInvoiceHandler as unpostPurchaseInvoiceHandler,
  getWarehouseList
} from './src/controllers/purchaseInvoiceController.js';
import {
  getAllocationList, getAllocatableLinesHandler, getAllocationDetail, postCreateAllocation,
  putUpdateAllocation, deleteAllocationHandler, calculateAllocationHandler, cancelAllocationHandler,
  validateAllocationHandler, postAllocationHandler, unpostAllocationHandler,
  getLedgerHandler, postLedgerHandler
} from './src/controllers/purchaseAllocationController.js';
import {
  getDiscountList, getDiscountDetail, getInvoiceRemainingHandler, postCreateDiscount, putUpdateDiscount,
  deleteDiscountHandler, confirmDiscountHandler, cancelDiscountHandler, validateDiscountHandler,
  postDiscountHandler, unpostDiscountHandler
} from './src/controllers/salesDiscountController.js';
import {
  getQuoteList, getQuoteDetail, postCreateQuote, putUpdateQuote, deleteQuoteHandler,
  sendQuoteHandler, acceptQuoteHandler, rejectQuoteHandler, expireQuoteHandler, convertQuoteHandler
} from './src/controllers/salesQuoteController.js';
import { getExceptionList } from './src/controllers/exceptionCenterController.js';
import {
  getDisclosureList, getDisclosureDetail, putDisclosureEntry, getFaMovementSummaryHandler
} from './src/controllers/reportDisclosureController.js';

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
app.get('/api/v1/auth/me', authenticateToken, refreshMe);   // Refresh permissions from DB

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

// Branches / Đơn vị cơ sở (Protected - any authenticated user, needed for report filters)
app.get('/api/v1/branches', authenticateToken, getBranches);

// Vouchers APIs (Protected)
// Vouchers: 2 màn hình chuyên biệt (phải trước /:type để không bị override)
app.get('/api/v1/vouchers/approval-pending', authenticateToken, requirePermission('jv.view'), getApprovalPendingVouchers);
app.get('/api/v1/vouchers/unposted',         authenticateToken, requirePermission('jv.view'), getUnpostedVouchers);
app.get('/api/v1/vouchers/:type', authenticateToken, requireVoucherPermission('view'), getVouchers);
app.get('/api/v1/vouchers/:type/:id', authenticateToken, requireVoucherPermission('view'), getVoucherById);
app.post('/api/v1/vouchers/:type', authenticateToken, requireVoucherPermission('write'), createVoucher);
app.put('/api/v1/vouchers/:type/:id', authenticateToken, requireVoucherPermission('update'), updateVoucher);
app.delete('/api/v1/vouchers/:type/:id', authenticateToken, requireVoucherPermission('delete'), deleteVoucher);
app.post('/api/v1/vouchers/:type/:id/submit', authenticateToken, requireVoucherPermission('write'), submitVoucher);
app.post('/api/v1/vouchers/:type/:id/approve', authenticateToken, requireVoucherPermission('approve'), approveVoucher);
app.post('/api/v1/vouchers/:type/:id/return-to-draft', authenticateToken, requireVoucherPermission('cancel'), returnVoucherToDraft);
app.post('/api/v1/vouchers/:type/:id/post', authenticateToken, requireVoucherPermission('approve'), postVoucher);
app.post('/api/v1/vouchers/:type/:id/unpost', authenticateToken, requireVoucherPermission('cancel'), unpostVoucher);
app.post('/api/v1/vouchers/:type/batch-post', authenticateToken, requireVoucherPermission('approve'), batchPostVouchers);

// Financial Reports APIs (Protected)
app.get('/api/v1/reports/trial-balance', authenticateToken, requirePermission('reports.view'), getTrialBalance);
app.get('/api/v1/reports/account-ledger', authenticateToken, requirePermission('reports.view'), getAccountLedger);
app.get('/api/v1/reports/general-journal', authenticateToken, requirePermission('reports.view'), getGeneralJournal);

// TT200 Financial Statements (Protected) - dùng cho các kỳ đến hết 2025
app.get('/api/v1/reports/tt200/balance-sheet', authenticateToken, requirePermission('reports.view'), getTT200BalanceSheet);
app.get('/api/v1/reports/tt200/income-statement', authenticateToken, requirePermission('reports.view'), getTT200IncomeStatement);

// Financial Statements - đa khung pháp lý, tự chọn theo kỳ (TT99 từ 01/01/2026)
app.get('/api/v1/reports/fs', authenticateToken, requirePermission('reports.view'), getFinancialStatement);

// Sổ chi tiết công nợ phải thu / phải trả (TK 131/331) — Ticket 9
app.get('/api/v1/reports/ar-ap-ledger',      authenticateToken, requirePermission('reports.view'), getArApLedger);

// Tuổi nợ AR/AP + Dự phòng phải thu khó đòi (TT48/2019) — Phase 1 TT99 rebuild
app.get('/api/v1/reports/ar-ap-aging',           authenticateToken, requirePermission('reports.view'),      getArApAging);
app.get('/api/v1/reports/ar-provision-preview',  authenticateToken, requirePermission('reports.view'),      getProvisionPreview);
app.post('/api/v1/ar-provision/post',            authenticateToken, requirePermission('ar_provision.manage'), postProvisionHandler);
app.post('/api/v1/ar-provision/unpost',          authenticateToken, requirePermission('ar_provision.manage'), unpostProvisionHandler);

// Audit System logs (Protected - Admin only)
app.get('/api/v1/reports/audit-logs', authenticateToken, requirePermission('admin.view'), getAuditLogs);
app.get('/api/v1/reports/reversal-history', authenticateToken, requirePermission('reports.view'), getReversalHistory);

// Đối chiếu tổng hợp Sổ cái ↔ sổ chi tiết phân hệ (TSCĐ/CCDC/Lương)
app.get('/api/v1/reconcile/summary',           authenticateToken, requirePermission('reports.view'), getReconcileSummary);

// Fixed Assets - TSCĐ (Protected)
app.get('/api/v1/fa/assets', authenticateToken, requirePermission('assets.view'), listAssets);
app.post('/api/v1/fa/assets/import', authenticateToken, requirePermission('assets.manage'), importAssets);
app.post('/api/v1/fa/assets/:id/movements', authenticateToken, requirePermission('assets.manage'), assetMovement);
app.get('/api/v1/fa/assets/import-history', authenticateToken, requirePermission('assets.view'), assetImportHistory);
app.get('/api/v1/fa/assets/:id/movements', authenticateToken, requirePermission('assets.view'), assetMovementHistory);
app.post('/api/v1/fa/depreciation/compute', authenticateToken, requirePermission('assets.manage'), computeDep);
app.get('/api/v1/fa/depreciation/preview', authenticateToken, requirePermission('assets.view'), previewDep);
app.post('/api/v1/fa/depreciation/post', authenticateToken, requirePermission('assets.manage'), postDep);
app.post('/api/v1/fa/depreciation/unpost', authenticateToken, requirePermission('assets.manage'), unpostDep);
app.get('/api/v1/fa/depreciation/schedule', authenticateToken, requirePermission('assets.view'), depSchedule);
app.get('/api/v1/fa/reconcile', authenticateToken, requirePermission('assets.view'), faReconcile);

// Tools - CCDC (Protected)
app.get('/api/v1/tools', authenticateToken, requirePermission('assets.view'), listTools);
app.post('/api/v1/tools/import', authenticateToken, requirePermission('assets.manage'), importTools);
app.post('/api/v1/tools/:id/movements', authenticateToken, requirePermission('assets.manage'), toolMovement);
app.get('/api/v1/tools/import-history', authenticateToken, requirePermission('assets.view'), toolImportHistory);
app.get('/api/v1/tools/:id/movements', authenticateToken, requirePermission('assets.view'), toolMovementHistory);
app.post('/api/v1/tools/allocation/compute', authenticateToken, requirePermission('assets.manage'), computeAlloc);
app.get('/api/v1/tools/allocation/preview', authenticateToken, requirePermission('assets.view'), previewAlloc);
app.post('/api/v1/tools/allocation/post', authenticateToken, requirePermission('assets.manage'), postAlloc);
app.post('/api/v1/tools/allocation/unpost', authenticateToken, requirePermission('assets.manage'), unpostAlloc);
app.get('/api/v1/tools/allocation/schedule', authenticateToken, requirePermission('assets.view'), allocSchedule);
app.get('/api/v1/tools/reconcile', authenticateToken, requirePermission('assets.view'), toolReconcile);

// Payroll - Chấm công & Tiền lương (Protected)
app.get('/api/v1/hr/employees', authenticateToken, requirePermission('payroll.view'), listEmployees);
app.post('/api/v1/hr/employees/import', authenticateToken, requirePermission('payroll.manage'), importEmployees);
app.put('/api/v1/hr/employees/:id/status', authenticateToken, requirePermission('payroll.manage'), setEmployeeStatus);
app.get('/api/v1/hr/attendance', authenticateToken, requirePermission('payroll.view'), getAttendance);
app.post('/api/v1/hr/attendance/import', authenticateToken, requirePermission('payroll.manage'), importAttendance);
app.get('/api/v1/payroll/runs', authenticateToken, requirePermission('payroll.view'), listRuns);
app.post('/api/v1/payroll/runs/compute', authenticateToken, requirePermission('payroll.manage'), computeRun);
app.get('/api/v1/payroll/runs/:id', authenticateToken, requirePermission('payroll.view'), getRunDetail);
app.post('/api/v1/payroll/runs/:id/approve', authenticateToken, requirePermission('payroll.manage'), approveRun);
app.post('/api/v1/payroll/runs/:id/post', authenticateToken, requirePermission('payroll.manage'), postRun);
app.post('/api/v1/payroll/runs/:id/unpost', authenticateToken, requirePermission('payroll.manage'), unpostRun);
app.post('/api/v1/payroll/runs/:id/pay',    authenticateToken, requirePermission('payroll.manage'), payRun);
app.post('/api/v1/payroll/runs/:id/unpay',  authenticateToken, requirePermission('payroll.manage'), unpayRun);
app.get('/api/v1/payroll/runs/:id/payslip/:empId', authenticateToken, requirePermission('payroll.view'), getPayslip);

// Điều chỉnh công — PAY-ADJ-T01
app.get('/api/v1/payroll/adjustments',     authenticateToken, requirePermission('payroll.view'),   listAdjustments);
app.post('/api/v1/payroll/adjustments',    authenticateToken, requirePermission('payroll.manage'), createAdjustment);
app.put('/api/v1/payroll/adjustments/:id', authenticateToken, requirePermission('payroll.manage'), updateAdjustment);
app.delete('/api/v1/payroll/adjustments/:id', authenticateToken, requirePermission('payroll.manage'), deleteAdjustment);

// Phiếu lương — PAY-SLIP-T01
app.get('/api/v1/payroll/slips',                authenticateToken, requirePermission('payroll.view'), listSlips);
app.get('/api/v1/payroll/slips/:runId/:empId',  authenticateToken, requirePermission('payroll.view'), getSlipDetail);
app.get('/api/v1/payroll/monthly-report',       authenticateToken, requirePermission('payroll.view'), getMonthlyReportHandler);
app.get('/api/v1/print/payslip/:runId/:empId',  authenticateToken, requirePermission('payroll.view'), printPayslip);

// Insurance - BHXH & Công đoàn (Protected)
app.get('/api/v1/insurance/rules', authenticateToken, requirePermission('insurance.view'), getInsRules);
app.get('/api/v1/insurance/runs', authenticateToken, requirePermission('insurance.view'), listInsRuns);
app.post('/api/v1/insurance/runs/compute', authenticateToken, requirePermission('insurance.manage'), computeInsRun);
app.get('/api/v1/insurance/runs/:id', authenticateToken, requirePermission('insurance.view'), getInsRunDetail);
app.post('/api/v1/insurance/runs/:id/post', authenticateToken, requirePermission('insurance.manage'), postInsRun);
app.post('/api/v1/insurance/runs/:id/unpost', authenticateToken, requirePermission('insurance.manage'), unpostInsRun);
app.get('/api/v1/insurance/reconcile', authenticateToken, requirePermission('insurance.view'), reconcileInsurance);

// User Management (Protected - requires admin.manage)
app.get('/api/v1/users', authenticateToken, requirePermission('admin.manage'), getUsers);
app.get('/api/v1/roles', authenticateToken, requirePermission('admin.manage'), getRoles);
app.post('/api/v1/users', authenticateToken, requirePermission('admin.manage'), createUser);
app.put('/api/v1/users/:id/status', authenticateToken, requirePermission('admin.manage'), setUserStatus);
app.put('/api/v1/users/:id/roles', authenticateToken, requirePermission('admin.manage'), setUserRoles);
app.post('/api/v1/users/:id/reset-password', authenticateToken, requirePermission('admin.manage'), resetPassword);



// Currency & Exchange Rates APIs (Protected)
app.get('/api/v1/currencies',                  authenticateToken, requirePermission('admin.view'),    getCurrencies);
app.post('/api/v1/currencies',                 authenticateToken, requirePermission('admin.manage'),  createCurrency);
app.put('/api/v1/currencies/:ma',              authenticateToken, requirePermission('admin.manage'),  updateCurrency);
app.delete('/api/v1/currencies/:ma',           authenticateToken, requirePermission('admin.manage'),  deleteCurrency);

app.get('/api/v1/exchange-rates/current',      authenticateToken,                                    getCurrentRates);
app.get('/api/v1/exchange-rates',              authenticateToken, requirePermission('admin.view'),    getExchangeRates);
app.post('/api/v1/exchange-rates',             authenticateToken, requirePermission('admin.manage'),  createExchangeRate);
app.put('/api/v1/exchange-rates/:id',          authenticateToken, requirePermission('admin.manage'),  updateExchangeRate);
app.delete('/api/v1/exchange-rates/:id',       authenticateToken, requirePermission('admin.manage'),  deleteExchangeRate);

// Accounting Periods (Kỳ kế toán / Khóa sổ)
app.get('/api/v1/periods',                     authenticateToken, requirePermission('admin.view'),    listPeriods);
app.get('/api/v1/periods/check',               authenticateToken,                                     checkPeriodDate);
app.post('/api/v1/periods/:id/lock',           authenticateToken, requirePermission('admin.manage'),  lockPeriod);
app.post('/api/v1/periods/:id/unlock',         authenticateToken, requirePermission('admin.manage'),  unlockPeriod);

// FX Revalue (Đánh giá lại ngoại tệ)
app.get('/api/v1/reports/fx-revalue',          authenticateToken, requirePermission('admin.view'), getFxRevaluePreview);
app.post('/api/v1/reports/fx-revalue/post',    authenticateToken, requirePermission('jv.approve'),  postFxRevalueHandler);
app.post('/api/v1/reports/fx-revalue/unpost',  authenticateToken, requirePermission('jv.cancel'),   unpostFxRevalueHandler);

// In chứng từ — Print Voucher (HTML popup, auth via token query param hoặc cookie)
// AUTH-T01: trước đây route này CHỈ có authenticateToken — bất kỳ user đã đăng
// nhập nào (bất kể role/permission) đều xem được toàn bộ nội dung chứng từ
// (đối tác, TK, số tiền) của MỌI loại (PK1/PT1/PC1/BC1/BN1) qua HTML in, kể cả
// khi API JSON tương ứng (/vouchers/:type/:id) đã chặn đúng bằng
// requireVoucherPermission('view'). Đã xác nhận bằng test thật: treasurer
// (không có jv.view) bị chặn 403 ở /vouchers/PK1 nhưng vẫn xem được 200 ở
// /print/PK1/:id trước khi sửa.
app.get('/api/v1/print/:type/:id',             authenticateToken, requireVoucherPermission('view'), printVoucher);

// Kết chuyển cuối kỳ (Closing Entries)
app.get('/api/v1/closing/:periodId/preview',   authenticateToken, requirePermission('admin.view'),    getClosingPreview);
app.post('/api/v1/closing/:periodId/execute',  authenticateToken, requirePermission('admin.manage'),  postClosingEntries);
app.post('/api/v1/closing/:periodId/reverse',  authenticateToken, requirePermission('admin.manage'),  postReverseClosing);

// Xuất Excel — Export
app.get('/api/v1/export/fs',                   authenticateToken, requirePermission('reports.view'),  exportFinancialStatement);
app.get('/api/v1/export/tb',                   authenticateToken, requirePermission('reports.view'),  exportTrialBalance);

// Thiết lập doanh nghiệp — Company Settings
app.get('/api/v1/company/settings',            authenticateToken, requirePermission('admin.view'),    getCompanySettings);
app.put('/api/v1/company/settings',            authenticateToken, requirePermission('admin.manage'),  updateCompanySettings);

// Danh mục tài khoản ngân hàng — BANK-MASTER
app.get('/api/v1/bank-accounts',               authenticateToken, requirePermission('bank.view'),     getBankAccounts);
app.post('/api/v1/bank-accounts',              authenticateToken, requirePermission('bank.manage'),   postBankAccount);
app.put('/api/v1/bank-accounts/:id',           authenticateToken, requirePermission('bank.manage'),   putBankAccount);
app.put('/api/v1/bank-accounts/:id/status',    authenticateToken, requirePermission('bank.manage'),   putBankAccountStatus);

// Ủy nhiệm chi — BANK-UNC (vòng đời: draft→pending→approved→sent→paid→posted; cancel)
app.get('/api/v1/unc',                         authenticateToken, requirePermission('bank.view'),     getUncList);
app.get('/api/v1/unc/:id',                     authenticateToken, requirePermission('bank.view'),     getUncDetail);
app.get('/api/v1/unc/:id/print',               authenticateToken, requirePermission('bank.view'),     printUnc);
app.post('/api/v1/unc',                        authenticateToken, requirePermission('bank.create'),   postCreateUnc);
app.put('/api/v1/unc/:id',                     authenticateToken, requirePermission('bank.create'),   putUpdateUnc);
app.delete('/api/v1/unc/:id',                  authenticateToken, requirePermission('bank.manage'),   deleteUncHandler);
app.post('/api/v1/unc/:id/copy',               authenticateToken, requirePermission('bank.create'),   copyUncHandler);
app.post('/api/v1/unc/:id/submit',             authenticateToken, requirePermission('bank.create'),   makeTransitionHandler('submit'));
app.post('/api/v1/unc/:id/approve',            authenticateToken, requirePermission('bank.manage'),   makeTransitionHandler('approve'));
app.post('/api/v1/unc/:id/send',               authenticateToken, requirePermission('bank.manage'),   makeTransitionHandler('send'));
app.post('/api/v1/unc/:id/paid',               authenticateToken, requirePermission('bank.manage'),   makeTransitionHandler('paid'));
app.post('/api/v1/unc/:id/cancel',             authenticateToken, requirePermission('bank.manage'),   makeTransitionHandler('cancel'));
app.post('/api/v1/unc/:id/post',               authenticateToken, requirePermission('bank.manage'),   postUncHandler);
app.post('/api/v1/unc/:id/unpost',             authenticateToken, requirePermission('bank.manage'),   unpostUncHandler);

// Sao kê ngân hàng — BK-STMT (TICKET 6)
app.get('/api/v1/bank/statements',             authenticateToken, requirePermission('bank.view'),   listBankStatements);
app.post('/api/v1/bank/statements/import',     authenticateToken, requirePermission('bank.edit'),   importBankStatement);
app.get('/api/v1/bank/statements/:id/lines',   authenticateToken, requirePermission('bank.view'),   getBankStatementLines);
app.post('/api/v1/bank/statements/:id/confirm',authenticateToken, requirePermission('bank.edit'),   confirmBankStatement);

// Đối chiếu sao kê — BK-RECON (TICKET 7)
app.get('/api/v1/bank/recon/suggest',          authenticateToken, requirePermission('bank.view'),   suggestMatches);
app.post('/api/v1/bank/recon/link',            authenticateToken, requirePermission('bank.edit'),   createReconLink);
app.delete('/api/v1/bank/recon/link/:id',      authenticateToken, requirePermission('bank.edit'),   deleteReconLink);
app.get('/api/v1/bank/recon/report',           authenticateToken, requirePermission('bank.view'),   getReconReport);

app.get('/api/v1/sales-invoices',                authenticateToken, requirePermission('sales_invoice.view'),   getInvoiceList);
app.get('/api/v1/sales-invoices/:id',            authenticateToken, requirePermission('sales_invoice.view'),   getInvoiceDetail);
app.get('/api/v1/sales-invoices/:id/validate',   authenticateToken, requirePermission('sales_invoice.view'),   validateInvoiceHandler);
app.post('/api/v1/sales-invoices',               authenticateToken, requirePermission('sales_invoice.manage'), postCreateInvoice);
app.put('/api/v1/sales-invoices/:id',            authenticateToken, requirePermission('sales_invoice.manage'), putUpdateInvoice);
app.delete('/api/v1/sales-invoices/:id',         authenticateToken, requirePermission('sales_invoice.manage'), deleteInvoiceHandler);
app.post('/api/v1/sales-invoices/:id/confirm',   authenticateToken, requirePermission('sales_invoice.manage'), confirmInvoiceHandler);
app.post('/api/v1/sales-invoices/:id/cancel',    authenticateToken, requirePermission('sales_invoice.manage'), cancelInvoiceHandler);
app.post('/api/v1/sales-invoices/:id/post',      authenticateToken, requirePermission('sales_invoice.manage'), postInvoiceHandler);
app.post('/api/v1/sales-invoices/:id/unpost',    authenticateToken, requirePermission('sales_invoice.manage'), unpostInvoiceHandler);

app.get('/api/v1/purchase-invoices',                authenticateToken, requirePermission('purchase_invoice.view'),   getPurchaseInvoiceList);
app.get('/api/v1/purchase-invoices/:id',            authenticateToken, requirePermission('purchase_invoice.view'),   getPurchaseInvoiceDetail);
app.get('/api/v1/purchase-invoices/:id/validate',   authenticateToken, requirePermission('purchase_invoice.view'),   validatePurchaseInvoiceHandler);
app.post('/api/v1/purchase-invoices',               authenticateToken, requirePermission('purchase_invoice.manage'), postCreatePurchaseInvoice);
app.put('/api/v1/purchase-invoices/:id',            authenticateToken, requirePermission('purchase_invoice.manage'), putUpdatePurchaseInvoice);
app.delete('/api/v1/purchase-invoices/:id',         authenticateToken, requirePermission('purchase_invoice.manage'), deletePurchaseInvoiceHandler);
app.post('/api/v1/purchase-invoices/:id/confirm',   authenticateToken, requirePermission('purchase_invoice.manage'), confirmPurchaseInvoiceHandler);
app.post('/api/v1/purchase-invoices/:id/cancel',    authenticateToken, requirePermission('purchase_invoice.manage'), cancelPurchaseInvoiceHandler);
app.post('/api/v1/purchase-invoices/:id/post',      authenticateToken, requirePermission('purchase_invoice.manage'), postPurchaseInvoiceHandler);
app.post('/api/v1/purchase-invoices/:id/unpost',    authenticateToken, requirePermission('purchase_invoice.manage'), unpostPurchaseInvoiceHandler);
app.get('/api/v1/warehouses',                       authenticateToken, requirePermission('purchase_invoice.view'),   getWarehouseList);

app.get('/api/v1/purchase-allocations/allocatable-lines', authenticateToken, requirePermission('purchase_allocation.view'),   getAllocatableLinesHandler);
app.get('/api/v1/purchase-allocations/ledger/:goodsReceiptLineId', authenticateToken, requirePermission('purchase_allocation.view'),   getLedgerHandler);
app.post('/api/v1/purchase-allocations/ledger',        authenticateToken, requirePermission('purchase_allocation.manage'), postLedgerHandler);
app.get('/api/v1/purchase-allocations',                authenticateToken, requirePermission('purchase_allocation.view'),   getAllocationList);
app.get('/api/v1/purchase-allocations/:id',            authenticateToken, requirePermission('purchase_allocation.view'),   getAllocationDetail);
app.get('/api/v1/purchase-allocations/:id/validate',   authenticateToken, requirePermission('purchase_allocation.view'),   validateAllocationHandler);
app.post('/api/v1/purchase-allocations',               authenticateToken, requirePermission('purchase_allocation.manage'), postCreateAllocation);
app.put('/api/v1/purchase-allocations/:id',            authenticateToken, requirePermission('purchase_allocation.manage'), putUpdateAllocation);
app.delete('/api/v1/purchase-allocations/:id',         authenticateToken, requirePermission('purchase_allocation.manage'), deleteAllocationHandler);
app.post('/api/v1/purchase-allocations/:id/calculate', authenticateToken, requirePermission('purchase_allocation.manage'), calculateAllocationHandler);
app.post('/api/v1/purchase-allocations/:id/cancel',    authenticateToken, requirePermission('purchase_allocation.manage'), cancelAllocationHandler);
app.post('/api/v1/purchase-allocations/:id/post',      authenticateToken, requirePermission('purchase_allocation.manage'), postAllocationHandler);
app.post('/api/v1/purchase-allocations/:id/unpost',    authenticateToken, requirePermission('purchase_allocation.manage'), unpostAllocationHandler);

app.get('/api/v1/sales-discounts/invoice-remaining/:invoiceId', authenticateToken, requirePermission('sales_discount.view'),   getInvoiceRemainingHandler);
app.get('/api/v1/sales-discounts',                authenticateToken, requirePermission('sales_discount.view'),   getDiscountList);
app.get('/api/v1/sales-discounts/:id',            authenticateToken, requirePermission('sales_discount.view'),   getDiscountDetail);
app.get('/api/v1/sales-discounts/:id/validate',   authenticateToken, requirePermission('sales_discount.view'),   validateDiscountHandler);
app.post('/api/v1/sales-discounts',               authenticateToken, requirePermission('sales_discount.manage'), postCreateDiscount);
app.put('/api/v1/sales-discounts/:id',            authenticateToken, requirePermission('sales_discount.manage'), putUpdateDiscount);
app.delete('/api/v1/sales-discounts/:id',         authenticateToken, requirePermission('sales_discount.manage'), deleteDiscountHandler);
app.post('/api/v1/sales-discounts/:id/confirm',   authenticateToken, requirePermission('sales_discount.manage'), confirmDiscountHandler);
app.post('/api/v1/sales-discounts/:id/cancel',    authenticateToken, requirePermission('sales_discount.manage'), cancelDiscountHandler);
app.post('/api/v1/sales-discounts/:id/post',      authenticateToken, requirePermission('sales_discount.manage'), postDiscountHandler);
app.post('/api/v1/sales-discounts/:id/unpost',    authenticateToken, requirePermission('sales_discount.manage'), unpostDiscountHandler);

app.get('/api/v1/sales-quotes',                authenticateToken, requirePermission('sales_quote.view'),   getQuoteList);
app.get('/api/v1/sales-quotes/:id',            authenticateToken, requirePermission('sales_quote.view'),   getQuoteDetail);
app.post('/api/v1/sales-quotes',               authenticateToken, requirePermission('sales_quote.manage'), postCreateQuote);
app.put('/api/v1/sales-quotes/:id',            authenticateToken, requirePermission('sales_quote.manage'), putUpdateQuote);
app.delete('/api/v1/sales-quotes/:id',         authenticateToken, requirePermission('sales_quote.manage'), deleteQuoteHandler);
app.post('/api/v1/sales-quotes/:id/send',      authenticateToken, requirePermission('sales_quote.manage'), sendQuoteHandler);
app.post('/api/v1/sales-quotes/:id/accept',    authenticateToken, requirePermission('sales_quote.manage'), acceptQuoteHandler);
app.post('/api/v1/sales-quotes/:id/reject',    authenticateToken, requirePermission('sales_quote.manage'), rejectQuoteHandler);
app.post('/api/v1/sales-quotes/:id/expire',    authenticateToken, requirePermission('sales_quote.manage'), expireQuoteHandler);
app.post('/api/v1/sales-quotes/:id/convert',   authenticateToken, requirePermission('sales_quote.manage'), convertQuoteHandler);

app.get('/api/v1/exceptions',                    authenticateToken, requirePermission('reports.view'),         getExceptionList);

app.get('/api/v1/report-disclosures',                     authenticateToken, requirePermission('reports.view'),   getDisclosureList);
app.get('/api/v1/report-disclosures/fa-movement-summary', authenticateToken, requirePermission('reports.view'),   getFaMovementSummaryHandler);
app.get('/api/v1/report-disclosures/:id',                 authenticateToken, requirePermission('reports.view'),   getDisclosureDetail);
app.put('/api/v1/report-disclosures/:id',                 authenticateToken, requirePermission('reports.manage'), putDisclosureEntry);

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
