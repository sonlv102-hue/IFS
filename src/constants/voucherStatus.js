/**
 * voucherStatus.js — Vòng đời chứng từ dùng chung cho PK1/PT1/PC1/BC1/BN1
 * (IFS-G1-VOUCHER-LIFECYCLE-T01)
 *
 * Cột status của ph11/ph41/ph46/ph51/ph56 là CHAR(1) — giữ nguyên 2 giá trị cũ ('0','2')
 * để không phá logic/báo cáo đang phụ thuộc quy ước này (xem migration 027, đã khảo sát
 * toàn bộ codebase trước khi quyết định không đổi kiểu cột). Thêm 3 giá trị mới: '1' Chờ
 * duyệt, '3' Đã duyệt, '4' Đã hủy.
 *
 * Mọi code đọc/ghi status của 5 bảng này phải dùng constant ở đây, không viết trực tiếp
 * '0'/'1'/'2'/'3'/'4'.
 */

export const VOUCHER_STATUS = {
  DRAFT: '0',
  PENDING: '1',
  POSTED: '2',
  APPROVED: '3',
  CANCELLED: '4',
};

export const VOUCHER_STATUS_LABELS = {
  [VOUCHER_STATUS.DRAFT]: 'Nháp',
  [VOUCHER_STATUS.PENDING]: 'Chờ duyệt',
  [VOUCHER_STATUS.POSTED]: 'Đã ghi sổ',
  [VOUCHER_STATUS.APPROVED]: 'Đã duyệt',
  [VOUCHER_STATUS.CANCELLED]: 'Đã hủy',
};

/** Nháp: sửa được. */
export function canEdit(status) {
  return status === VOUCHER_STATUS.DRAFT;
}

/** Nháp: gửi duyệt được (chuyển sang Chờ duyệt). */
export function canSubmit(status) {
  return status === VOUCHER_STATUS.DRAFT;
}

/** Chờ duyệt: duyệt được (chuyển sang Đã duyệt). */
export function canApprove(status) {
  return status === VOUCHER_STATUS.PENDING;
}

/** Chờ duyệt hoặc Đã duyệt: trả về Nháp được (chưa ghi sổ). */
export function canReturnToDraft(status) {
  return status === VOUCHER_STATUS.PENDING || status === VOUCHER_STATUS.APPROVED;
}

/**
 * Ghi sổ được khi: Đã duyệt (luôn được, bất kể cấu hình), hoặc Nháp NẾU loại chứng từ này
 * không bắt buộc duyệt. requireApproval do gọi nơi khác tính sẵn (company default + override
 * theo ma_ct qua company_settings) rồi truyền vào — hàm này không tự đọc DB.
 */
export function canPost(status, requireApproval) {
  if (status === VOUCHER_STATUS.APPROVED) return true;
  if (status === VOUCHER_STATUS.DRAFT && !requireApproval) return true;
  return false;
}

/** Đã ghi sổ: hủy ghi sổ được (còn phải kiểm tra kỳ khóa riêng, xem periodService). */
export function canUnpost(status) {
  return status === VOUCHER_STATUS.POSTED;
}

/**
 * Nháp: sửa/xóa trực tiếp bị chặn ở mọi trạng thái khác — dùng chung 1 chỗ để không lặp
 * lại điều kiện "!== DRAFT" rải rác.
 */
export function canDeleteDirectly(status) {
  return status === VOUCHER_STATUS.DRAFT;
}

/** Đã hủy: chỉ xem/in/export, không còn hành động ghi nào khác. */
export function isTerminalCancelled(status) {
  return status === VOUCHER_STATUS.CANCELLED;
}
