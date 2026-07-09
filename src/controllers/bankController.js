/**
 * bankController.js — API danh mục tài khoản ngân hàng (BANK-MASTER)
 *
 * GET    /api/v1/bank-accounts             — danh sách kèm số dư sổ cái + hạn mức
 * POST   /api/v1/bank-accounts             — tạo (bank.manage)
 * PUT    /api/v1/bank-accounts/:id         — sửa (bank.manage)
 * PUT    /api/v1/bank-accounts/:id/status  — khóa/mở (bank.manage)
 */
import {
  listBankAccounts, createBankAccount, updateBankAccount, setBankAccountStatus,
} from '../services/bankService.js';
import { logAudit } from '../utils/logger.js';

export async function getBankAccounts(req, res) {
  try {
    const items = await listBankAccounts({
      status: req.query.status || null,
      branch: req.query.branch || null,
      search: req.query.search || null,
    });
    return res.json({ success: true, data: { items } });
  } catch (err) {
    console.error('getBankAccounts error:', err);
    return res.status(500).json({ success: false, error: { message: 'Không tải được danh mục tài khoản ngân hàng.' } });
  }
}

export async function postBankAccount(req, res) {
  try {
    const result = await createBankAccount(req.body, req.user.username);
    await logAudit(req.user.username, 'CREATE', 'dm_bank_accounts', String(result.id), null, req.body, req.ip);
    return res.status(201).json({ success: true, data: { ...result, message: 'Đã tạo tài khoản ngân hàng.' } });
  } catch (err) {
    return res.status(400).json({ success: false, error: { message: err.message } });
  }
}

export async function putBankAccount(req, res) {
  try {
    const result = await updateBankAccount(parseInt(req.params.id, 10), req.body, req.user.username);
    await logAudit(req.user.username, 'UPDATE', 'dm_bank_accounts', req.params.id, null, req.body, req.ip);
    return res.json({ success: true, data: { ...result, message: 'Đã cập nhật tài khoản ngân hàng.' } });
  } catch (err) {
    return res.status(400).json({ success: false, error: { message: err.message } });
  }
}

export async function putBankAccountStatus(req, res) {
  try {
    const result = await setBankAccountStatus(parseInt(req.params.id, 10), req.body.status, req.user.username);
    await logAudit(req.user.username, 'STATUS', 'dm_bank_accounts', req.params.id, null, { status: req.body.status }, req.ip);
    return res.json({ success: true, data: { ...result, message: result.status === '1' ? 'Đã mở tài khoản.' : 'Đã khóa tài khoản.' } });
  } catch (err) {
    return res.status(400).json({ success: false, error: { message: err.message } });
  }
}
