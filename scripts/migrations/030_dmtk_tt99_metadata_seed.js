// ============================================================
// Migration 030 (SEED) — IFS-TT99-ACCOUNT-FOUNDATION-T01
// Đọc trực tiếp TT99.xlsx (sheet Detail, 184 tài khoản) — không hardcode danh sách tài
// khoản trong JS. Backfill 3 cột đã thêm ở 030_dmtk_tt99_metadata_up.sql:
//   - Insert các tài khoản TT99 còn thiếu trong dmtk (thứ tự cha trước con, tự tính
//     bằng thuật toán longest-proper-prefix-match trên toàn bộ mã TT99 + dmtk hiện có).
//   - tt99_source = 1 cho toàn bộ 184 mã TT99 (đã có sẵn hoặc vừa insert).
//   - is_posting_account backfill cho TOÀN BỘ dmtk bằng đúng logic
//     validateDetailAccount() (postingEngine.js): không có TK con (LIKE-prefix) = được
//     hạch toán trực tiếp.
//   - normal_balance: TT99 lấy trực tiếp từ cột "Loại"; tài khoản ngoài TT99 kế thừa từ
//     TK cha gần nhất (theo tk_me) đã xác định được normal_balance; không tìm được thì
//     để NULL + cảnh báo trong log.
// KHÔNG bao giờ sửa ten_tk/tk_me/bac_tk của tài khoản đã tồn tại — chỉ set khi INSERT
// tài khoản mới hoàn toàn.
// Idempotent — chạy lại nhiều lần cho kết quả giống nhau (không insert trùng, không
// overwrite tên tài khoản cũ). Toàn bộ chạy trong 1 transaction; lỗi giữa chừng ROLLBACK
// toàn bộ, không để dmtk ở trạng thái nửa chừng.
//
// Usage:
//   node scripts/migrations/030_dmtk_tt99_metadata_seed.js --dry-run   (không ghi, chỉ báo cáo)
//   node scripts/migrations/030_dmtk_tt99_metadata_seed.js             (chạy thật, COMMIT)
// ============================================================
import ExcelJS from 'exceljs';
import sql from 'mssql';
import dotenv from 'dotenv';

dotenv.config({ path: ['.env', 'local.env'], override: true });

const DRY_RUN = process.argv.includes('--dry-run');
const XLSX_PATH = process.argv.find((a) => a.toLowerCase().endsWith('.xlsx')) || 'F:/MiniERP/TT99.xlsx';

// Bảng ánh xạ cột "Loại" (nguyên văn TT99.xlsx, 26 giá trị đã khảo sát) -> normal_balance.
// 'Tài khoản xác định kết quả' (911) cố ý map sang null — TK 911 không có số dư, được
// phép NULL theo quyết định người phụ trách dự án.
const TYPE_TO_NORMAL_BALANCE = {
  'Tài sản ngắn hạn': 'D',
  'Tài sản tài chính': 'D',
  'Tài sản dài hạn': 'D',
  'Tài sản': 'D',
  'Hàng tồn kho': 'D',
  'Giảm tài sản (Contra Asset)': 'C',
  'Giảm tài sản': 'C',
  'Đầu tư tài chính dài hạn': 'D',
  'Nợ phải trả ngắn hạn': 'C',
  'Nợ phải trả': 'C',
  'Nợ phải trả dài hạn': 'C',
  'Nợ phải trả đặc thù': 'C',
  'Vốn chủ sở hữu': 'C',
  'Giảm vốn chủ sở hữu': 'D',
  'Doanh thu': 'C',
  'Doanh thu tài chính': 'C',
  'Giảm doanh thu': 'D',
  'Chi phí sản xuất': 'D',
  'Giá vốn': 'D',
  'Chi phí tài chính': 'D',
  'Chi phí bán hàng': 'D',
  'Chi phí quản lý': 'D',
  'Thu nhập khác': 'C',
  'Chi phí khác': 'D',
  'Chi phí thuế TNDN': 'D',
  'Tài khoản xác định kết quả': null,
};

const config = {
  server: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 1433,
  database: process.env.DB_DATABASE || 'MinERP_DEV', // KHÔNG dùng "MiniERP_DEV" — xem CLAUDE.md §2
  options: { encrypt: false, trustServerCertificate: true },
};
if (process.env.DB_USER && process.env.DB_USER.trim() !== '') {
  config.user = process.env.DB_USER;
  config.password = process.env.DB_PASSWORD;
} else {
  config.options.trustedConnection = true;
}

function longestParent(code, universe) {
  let best = null;
  for (const c of universe) {
    if (c !== code && code.startsWith(c) && (!best || c.length > best.length)) best = c;
  }
  return best;
}

async function main() {
  const pool = await new sql.ConnectionPool(config).connect();
  console.log(`Connected to ${config.server}/${config.database}${DRY_RUN ? '  [DRY RUN]' : ''}`);
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  const req = () => new sql.Request(transaction);

  try {
    // 0. Thêm 3 cột metadata nếu chưa có (idempotent — cùng nội dung với
    // 030_dmtk_tt99_metadata_up.sql, chạy trong cùng transaction với phần seed để dry-run
    // (--dry-run) ROLLBACK cả schema lẫn dữ liệu, không để lại dấu vết nào trên MinERP_DEV).
    await req().batch(`
      IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.dmtk') AND name = 'is_posting_account')
        ALTER TABLE dmtk ADD is_posting_account BIT NULL;
      IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.dmtk') AND name = 'normal_balance')
        ALTER TABLE dmtk ADD normal_balance CHAR(1) NULL;
      IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.dmtk') AND name = 'tt99_source')
        ALTER TABLE dmtk ADD tt99_source BIT NOT NULL CONSTRAINT DF_dmtk_tt99_source DEFAULT 0;
    `);
    const colCheck = await req().query(`SELECT COUNT(*) n FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_NAME = 'dmtk' AND COLUMN_NAME IN ('is_posting_account','normal_balance','tt99_source')`);
    if (colCheck.recordset[0].n !== 3) {
      throw new Error('Thêm cột metadata thất bại — kiểm tra lại 030_dmtk_tt99_metadata_up.sql.');
    }

    // 1. Đọc TT99.xlsx sheet Detail
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(XLSX_PATH);
    const ws = wb.worksheets.find((w) => w.name === 'Detail');
    if (!ws) throw new Error(`Không tìm thấy sheet 'Detail' trong ${XLSX_PATH}`);
    const ttMap = new Map();
    for (let i = 2; i <= ws.rowCount; i++) {
      const v = ws.getRow(i).values;
      const code = v[1] != null ? String(v[1]).trim() : '';
      if (!code) continue;
      const name = v[2] != null ? String(v[2]).trim() : '';
      const typeText = v[3] != null ? String(v[3]).trim() : '';
      if (!(typeText in TYPE_TO_NORMAL_BALANCE)) {
        throw new Error(`Loại tài khoản chưa có trong bảng ánh xạ: '${typeText}' (mã ${code}) — cần cập nhật TYPE_TO_NORMAL_BALANCE trước khi chạy lại.`);
      }
      ttMap.set(code, { name, typeText });
    }
    console.log(`Đọc TT99.xlsx sheet Detail: ${ttMap.size} tài khoản.`);

    // 2. Load dmtk hiện có
    const existingRs = await req().query(`SELECT RTRIM(tk) tk, RTRIM(tk_me) tk_me, bac_tk FROM dmtk`);
    const existingCodes = new Set(existingRs.recordset.map((r) => r.tk));
    const bacTkMap = new Map(existingRs.recordset.map((r) => [r.tk, r.bac_tk]));
    console.log(`dmtk hiện có trước khi seed: ${existingRs.recordset.length} dòng.`);

    // 3. Xác định TT99 thiếu / đã có
    const missing = [...ttMap.keys()].filter((c) => !existingCodes.has(c));
    const matchedExisting = [...ttMap.keys()].filter((c) => existingCodes.has(c));
    console.log(`TT99 đã tồn tại trong dmtk: ${matchedExisting.length}`);
    console.log(`TT99 cần insert mới: ${missing.length}${missing.length ? ' (' + missing.join(', ') + ')' : ''}`);

    // 4. Insert theo thứ tự cha trước con (tự tính, không hardcode thứ tự)
    const universe = new Set([...existingCodes, ...ttMap.keys()]);
    const resolvedBacTk = new Map(bacTkMap);
    const toInsert = new Set(missing);
    const insertedOrder = [];
    let progress = true;
    while (toInsert.size > 0 && progress) {
      progress = false;
      for (const code of [...toInsert]) {
        const parent = longestParent(code, universe);
        if (!parent || resolvedBacTk.has(parent)) {
          const bac = parent ? resolvedBacTk.get(parent) + 1 : 1;
          resolvedBacTk.set(code, bac);
          insertedOrder.push({ code, parent, bac });
          toInsert.delete(code);
          progress = true;
        }
      }
    }
    if (toInsert.size > 0) {
      throw new Error(`Không xác định được tài khoản cha cho: ${[...toInsert].join(', ')}`);
    }
    for (const { code, parent, bac } of insertedOrder) {
      const info = ttMap.get(code);
      await req()
        .input('tk', sql.Char(16), code)
        .input('ten_tk', sql.NVarChar(254), info.name)
        .input('tk_me', sql.Char(16), parent || null)
        .input('bac_tk', sql.Numeric(1, 0), bac)
        .query(`INSERT INTO dmtk (tk, ten_tk, tk_me, bac_tk, status, tt99_source)
                VALUES (@tk, @ten_tk, @tk_me, @bac_tk, '1', 1)`);
    }
    console.log(`Đã insert ${insertedOrder.length} tài khoản mới${insertedOrder.length ? ': ' + insertedOrder.map((x) => `${x.code}(cha=${x.parent || '—'})`).join(', ') : ''}.`);

    // 5. tt99_source=1 cho các mã đã tồn tại từ trước (KHÔNG đụng ten_tk/tk_me/bac_tk)
    for (const code of matchedExisting) {
      await req().input('tk', sql.Char(16), code).query(`UPDATE dmtk SET tt99_source = 1 WHERE RTRIM(tk) = @tk`);
    }

    // 6. Backfill is_posting_account cho TOÀN BỘ dmtk — đúng logic validateDetailAccount()
    await req().query(`
      UPDATE t SET is_posting_account = CASE WHEN EXISTS (
        SELECT 1 FROM dmtk c WHERE RTRIM(c.tk) <> RTRIM(t.tk) AND RTRIM(c.tk) LIKE RTRIM(t.tk) + '%'
      ) THEN 0 ELSE 1 END
      FROM dmtk t
    `);

    // 7. normal_balance — TT99 lấy trực tiếp
    for (const [code, info] of ttMap) {
      const nb = TYPE_TO_NORMAL_BALANCE[info.typeText];
      await req().input('tk', sql.Char(16), code).input('nb', sql.Char(1), nb)
        .query(`UPDATE dmtk SET normal_balance = @nb WHERE RTRIM(tk) = @tk`);
    }

    // 8. normal_balance — kế thừa từ cha gần nhất (theo tk_me) cho tài khoản ngoài TT99
    const allRs = await req().query(`SELECT RTRIM(tk) tk, RTRIM(tk_me) tk_me, normal_balance FROM dmtk`);
    const tkMeMap = new Map(allRs.recordset.map((r) => [r.tk, r.tk_me]));
    const nbMap = new Map(allRs.recordset.map((r) => [r.tk, r.normal_balance]));
    let inheritedCount = 0;
    const warnings = [];
    for (const r of allRs.recordset) {
      if (ttMap.has(r.tk)) continue; // đã set ở bước 7 (kể cả NULL cố ý của 911)
      let cur = r.tk_me;
      let found;
      let hops = 0;
      while (cur && hops < 15) {
        if (nbMap.has(cur) && nbMap.get(cur) != null) { found = nbMap.get(cur); break; }
        cur = tkMeMap.get(cur);
        hops++;
      }
      if (found) {
        await req().input('tk', sql.Char(16), r.tk).input('nb', sql.Char(1), found)
          .query(`UPDATE dmtk SET normal_balance = @nb WHERE RTRIM(tk) = @tk`);
        inheritedCount++;
      } else {
        warnings.push(r.tk);
      }
    }
    console.log(`normal_balance: ${ttMap.size} từ TT99 trực tiếp, ${inheritedCount} kế thừa từ cha, ${warnings.length} không tìm được cha (NULL + cảnh báo).`);
    if (warnings.length) console.log('  WARNING (normal_balance NULL — không tìm được cha):', warnings.join(', '));

    // 9. Post-check
    const total = (await req().query(`SELECT COUNT(*) n FROM dmtk`)).recordset[0].n;
    const tt99Count = (await req().query(`SELECT COUNT(*) n FROM dmtk WHERE tt99_source = 1`)).recordset[0].n;
    const postingNull = (await req().query(`SELECT COUNT(*) n FROM dmtk WHERE is_posting_account IS NULL`)).recordset[0].n;
    const nbNullRs = (await req().query(`SELECT RTRIM(tk) tk FROM dmtk WHERE normal_balance IS NULL`)).recordset;
    const dupRs = (await req().query(`SELECT RTRIM(tk) tk, COUNT(*) c FROM dmtk GROUP BY RTRIM(tk) HAVING COUNT(*) > 1`)).recordset;
    const orphanParentRs = (await req().query(`
      SELECT DISTINCT RTRIM(p.tk) AS tk FROM dmtk p
      WHERE EXISTS (SELECT 1 FROM dmtk c WHERE RTRIM(c.tk_me) = RTRIM(p.tk))
        AND NOT EXISTS (SELECT 1 FROM dmtk c2 WHERE RTRIM(c2.tk) <> RTRIM(p.tk) AND RTRIM(c2.tk) LIKE RTRIM(p.tk) + '%')
    `)).recordset;

    console.log('\n=== BÁO CÁO (10 mục theo yêu cầu duyệt) ===');
    console.log(`1. Tổng dmtk sau chạy: ${total} (trước: ${existingRs.recordset.length})`);
    console.log(`2. TT99 đã tồn tại trước: ${matchedExisting.length}`);
    console.log(`3. TT99 insert mới: ${insertedOrder.length}`);
    console.log(`4. TT99 update metadata (đã tồn tại, chỉ tt99_source/normal_balance/is_posting_account): ${matchedExisting.length}`);
    console.log(`5. tt99_source=1 sau chạy: ${tt99Count} (kỳ vọng ${ttMap.size})`);
    console.log(`6. is_posting_account IS NULL sau backfill: ${postingNull} (kỳ vọng 0)`);
    console.log(`7. normal_balance IS NULL sau backfill: ${nbNullRs.length}`);
    console.log(`8. Danh sách normal_balance NULL: ${nbNullRs.map((r) => r.tk).join(', ') || '(none)'}`);
    console.log(`9. Tài khoản không xác định được cha khi insert: 0 (nếu có, script đã throw lỗi và ROLLBACK ở trên)`);
    console.log(`10. Tài khoản là cha theo tk_me nhưng 0 con theo LIKE-prefix (đáng chú ý, không chặn): ${orphanParentRs.map((r) => r.tk).join(', ') || '(none)'}`);
    console.log(`    Trùng mã tk (kỳ vọng 0): ${dupRs.length ? dupRs.map((r) => r.tk).join(', ') : '(none)'}`);

    if (dupRs.length > 0) throw new Error('Phát hiện mã tk trùng lặp sau seed — hủy toàn bộ.');

    if (!DRY_RUN) {
      if (postingNull === 0) {
        await req().query(`ALTER TABLE dmtk ALTER COLUMN is_posting_account BIT NOT NULL`);
        console.log('\nĐã ALTER is_posting_account thành NOT NULL.');
      } else {
        throw new Error(`is_posting_account vẫn còn ${postingNull} dòng NULL — không thể ALTER NOT NULL, hủy toàn bộ.`);
      }
    }

    if (DRY_RUN) {
      await transaction.rollback();
      console.log('\n[DRY RUN] Đã ROLLBACK toàn bộ — không có gì được ghi vào MinERP_DEV. Xem lại báo cáo ở trên trước khi chạy thật (bỏ --dry-run).');
    } else {
      await transaction.commit();
      console.log('\n✅ Đã COMMIT — migration 030 hoàn tất trên MinERP_DEV.');
    }
  } catch (err) {
    try { await transaction.rollback(); } catch (_) { /* transaction có thể đã rollback */ }
    console.error('❌ Lỗi — đã ROLLBACK toàn bộ, dmtk không thay đổi:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.close();
  }
}

main();
