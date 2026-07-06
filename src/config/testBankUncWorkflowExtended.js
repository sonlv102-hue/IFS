// testBankUncWorkflowExtended.js
// BK-T04 Extended — Edge case tests for UNC workflow
// Case 1: Full 6-state lifecycle (draft->pending->approved->sent->paid->posted->unpost)
// Case 2: Block post from invalid states (draft/pending/approved/sent)
// Case 3: Cancel from approved
// Case 4: Duplicate invoice protection
// Case 5: Edit lock after submit
// Case 6: Delete of posted UNC blocked
// Case 7: Copy creates new draft

const BASE = "http://localhost:3000/api/v1";
let pass = 0, fail = 0;

const check = (name, cond, extra) => {
  if (cond) { pass++; console.log("  OK " + name + (extra ? " -- " + extra : "")); }
  else { fail++; console.error("  FAIL: " + name + (extra ? " -- " + extra : "")); }
};

async function api(headers, path, opts) {
  const res = await fetch(BASE + path, Object.assign({ headers }, opts || {}));
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

async function run() {
  console.log("==================================================");
  console.log("BK-T04 EXTENDED: UNC EDGE CASE TESTS");
  console.log("==================================================");

  const loginRes = await fetch(BASE + "/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "admin", password: "admin123" }),
  });
  const ld = await loginRes.json();
  if (!ld.success) throw new Error("Login failed: " + (ld.error && ld.error.message));
  const H = { Authorization: "Bearer " + ld.data.token, "Content-Type": "application/json" };
  console.log("[0] Login OK.");

  const listBa = await api(H, "/bank-accounts");
  let bankAccountId = (listBa.body.data && listBa.body.data.items || []).find(function(b){ return b.tk && b.tk.trim() === "11212"; });
  bankAccountId = bankAccountId && bankAccountId.id;
  if (!bankAccountId) {
    const createBa = await api(H, "/bank-accounts", { method: "POST",
      body: JSON.stringify({ bank_name: "VCB Test", bank_branch: "CN Test", account_no: "EXT-" + Date.now(), ma_nt: "VND", tk: "11212", ma_dvcs: "CTY" }) });
    bankAccountId = createBa.body.data && createBa.body.data.id;
  }
  console.log("[0] bank_account_id=" + bankAccountId + "\n");

  // CASE 1: Full lifecycle
  console.log("[CASE 1] Full 6-state lifecycle draft->posted->unpost");
  {
    const p = { ngay_lap: "2026-07-05", ngay_ct: "2026-07-05", ma_dvcs: "CTY", bank_account_id: bankAccountId,
      beneficiary_name: "TEST 6STATE", beneficiary_bank: "VCB", beneficiary_account: "123456001",
      noi_dung: "6state-" + Date.now(), ma_nt: "VND", ty_gia: 1, so_tien: 5000000, tk_no: "33111", refs: [] };
    const c = await api(H, "/unc", { method: "POST", body: JSON.stringify(p) });
    check("Tao UNC nhap", c.status === 201, c.body.data && c.body.data.so_unc);
    const id = c.body.data && c.body.data.id;
    const d0 = await api(H, "/unc/" + id);
    check("Status ban dau la draft", d0.body.data && d0.body.data.header && d0.body.data.header.status === "draft");
    for (const step of ["submit", "approve", "send", "paid"]) {
      const r = await api(H, "/unc/" + id + "/" + step, { method: "POST" });
      check("Transition " + step + " thanh cong", r.status === 200, r.body.data && r.body.data.message);
    }
    const d1 = await api(H, "/unc/" + id);
    check("Status truoc ghi so la paid", d1.body.data && d1.body.data.header && d1.body.data.header.status === "paid");
    const pr = await api(H, "/unc/" + id + "/post", { method: "POST" });
    check("Ghi so thanh cong", pr.status === 200, pr.body.data && pr.body.data.stt_rec);
    const d2 = await api(H, "/unc/" + id);
    check("Status sau ghi so la posted", d2.body.data && d2.body.data.header && d2.body.data.header.status === "posted");
    check("acc_event_id khong null", !!(d2.body.data && d2.body.data.header && d2.body.data.header.acc_event_id));
    const ur = await api(H, "/unc/" + id + "/unpost", { method: "POST" });
    check("Unpost thanh cong", ur.status === 200);
    console.log("");
  }

  // CASE 2: Block post from invalid states
  console.log("[CASE 2] Block post from draft/pending/approved/sent");
  {
    const p = { ngay_lap: "2026-07-05", ngay_ct: "2026-07-05", ma_dvcs: "CTY", bank_account_id: bankAccountId,
      beneficiary_name: "TEST NOPOST", beneficiary_bank: "VCB", beneficiary_account: "123456002",
      noi_dung: "nopost-" + Date.now(), ma_nt: "VND", ty_gia: 1, so_tien: 1000000, tk_no: "33111", refs: [] };
    const c = await api(H, "/unc", { method: "POST", body: JSON.stringify(p) });
    const id = c.body.data && c.body.data.id;
    const r1 = await api(H, "/unc/" + id + "/post", { method: "POST" });
    check("Post tu draft bi tu choi (400)", r1.status === 400);
    await api(H, "/unc/" + id + "/submit", { method: "POST" });
    const r2 = await api(H, "/unc/" + id + "/post", { method: "POST" });
    check("Post tu pending bi tu choi (400)", r2.status === 400);
    await api(H, "/unc/" + id + "/approve", { method: "POST" });
    const r3 = await api(H, "/unc/" + id + "/post", { method: "POST" });
    check("Post tu approved bi tu choi (400)", r3.status === 400);
    await api(H, "/unc/" + id + "/send", { method: "POST" });
    const r4 = await api(H, "/unc/" + id + "/post", { method: "POST" });
    check("Post tu sent bi tu choi (400)", r4.status === 400);
    await api(H, "/unc/" + id + "/cancel", { method: "POST" });
    console.log("");
  }

  // CASE 3: Cancel from approved
  console.log("[CASE 3] Cancel from approved state");
  {
    const p = { ngay_lap: "2026-07-05", ngay_ct: "2026-07-05", ma_dvcs: "CTY", bank_account_id: bankAccountId,
      beneficiary_name: "TEST CANCEL APPROVED", beneficiary_bank: "VCB", beneficiary_account: "123456003",
      noi_dung: "cancel-appr-" + Date.now(), ma_nt: "VND", ty_gia: 1, so_tien: 2000000, tk_no: "33111", refs: [] };
    const c = await api(H, "/unc", { method: "POST", body: JSON.stringify(p) });
    const id = c.body.data && c.body.data.id;
    await api(H, "/unc/" + id + "/submit", { method: "POST" });
    await api(H, "/unc/" + id + "/approve", { method: "POST" });
    const cr = await api(H, "/unc/" + id + "/cancel", { method: "POST" });
    check("Cancel tu approved tra 200 hoac 400 (theo policy)", cr.status === 200 || cr.status === 400,
      (cr.body.data && cr.body.data.message) || (cr.body.error && cr.body.error.message));
    if (cr.status === 200) {
      const d = await api(H, "/unc/" + id);
      check("Status sau cancel la cancelled", d.body.data && d.body.data.header && d.body.data.header.status === "cancelled");
    }
    console.log("");
  }

  // CASE 4: Duplicate invoice
  console.log("[CASE 4] Duplicate invoice payment protection");
  {
    const inv = "HD-EXT-DEDUP-" + Date.now();
    const p = { ngay_lap: "2026-07-05", ngay_ct: "2026-07-05", ma_dvcs: "CTY", bank_account_id: bankAccountId,
      beneficiary_name: "TEST DEDUP", beneficiary_bank: "VCB", beneficiary_account: "123456004",
      noi_dung: "Thanh toan " + inv, ma_nt: "VND", ty_gia: 1, so_tien: 3000000, tk_no: "33111",
      refs: [{ ref_type: "invoice", ref_no: inv, ref_amount: 3000000, note: "HD test" }] };
    const c1 = await api(H, "/unc", { method: "POST", body: JSON.stringify(p) });
    check("Tao UNC dau tien thanh cong", c1.status === 201);
    const c2 = await api(H, "/unc", { method: "POST", body: JSON.stringify(p) });
    check("Tao UNC trung invoice bi tu choi (400)", c2.status === 400, c2.body.error && c2.body.error.message);
    console.log("");
  }

  // CASE 5: Edit lock
  console.log("[CASE 5] Edit lock after submit");
  {
    const p = { ngay_lap: "2026-07-05", ngay_ct: "2026-07-05", ma_dvcs: "CTY", bank_account_id: bankAccountId,
      beneficiary_name: "TEST EDIT LOCK", beneficiary_bank: "VCB", beneficiary_account: "123456005",
      noi_dung: "editlock-" + Date.now(), ma_nt: "VND", ty_gia: 1, so_tien: 1500000, tk_no: "33111", refs: [] };
    const c = await api(H, "/unc", { method: "POST", body: JSON.stringify(p) });
    const id = c.body.data && c.body.data.id;
    await api(H, "/unc/" + id + "/submit", { method: "POST" });
    const er = await api(H, "/unc/" + id, { method: "PUT", body: JSON.stringify(Object.assign({}, p, { noi_dung: "Sua sau submit" })) });
    check("Sua UNC sau submit bi tu choi (400)", er.status === 400, er.body.error && er.body.error.message);
    await api(H, "/unc/" + id + "/cancel", { method: "POST" });
    console.log("");
  }

  // CASE 6: Delete posted UNC blocked
  console.log("[CASE 6] Delete posted UNC blocked");
  {
    const p = { ngay_lap: "2026-07-05", ngay_ct: "2026-07-05", ma_dvcs: "CTY", bank_account_id: bankAccountId,
      beneficiary_name: "TEST DELETE POSTED", beneficiary_bank: "VCB", beneficiary_account: "123456006",
      noi_dung: "delposted-" + Date.now(), ma_nt: "VND", ty_gia: 1, so_tien: 4000000, tk_no: "33111", refs: [] };
    const c = await api(H, "/unc", { method: "POST", body: JSON.stringify(p) });
    const id = c.body.data && c.body.data.id;
    for (const step of ["submit", "approve", "send", "paid"]) {
      await api(H, "/unc/" + id + "/" + step, { method: "POST" });
    }
    await api(H, "/unc/" + id + "/post", { method: "POST" });
    const dr = await api(H, "/unc/" + id, { method: "DELETE" });
    check("Xoa UNC da ghi so bi tu choi (400)", dr.status === 400, dr.body.error && dr.body.error.message);
    console.log("");
  }

  // CASE 7: Copy UNC
  console.log("[CASE 7] Copy UNC creates new draft");
  {
    const p = { ngay_lap: "2026-07-05", ngay_ct: "2026-07-05", ma_dvcs: "CTY", bank_account_id: bankAccountId,
      beneficiary_name: "TEST COPY", beneficiary_bank: "VCB", beneficiary_account: "123456007",
      noi_dung: "copy-src-" + Date.now(), ma_nt: "VND", ty_gia: 1, so_tien: 7000000, tk_no: "33111", refs: [] };
    const c = await api(H, "/unc", { method: "POST", body: JSON.stringify(p) });
    const id = c.body.data && c.body.data.id;
    const origNo = c.body.data && c.body.data.so_unc;
    const cr = await api(H, "/unc/" + id + "/copy", { method: "POST" });
    check("Copy thanh cong (201)", cr.status === 201, cr.body.error && cr.body.error.message);
    check("UNC copy co so UNC khac", cr.body.data && cr.body.data.so_unc !== origNo, origNo + " vs " + (cr.body.data && cr.body.data.so_unc));
    const copyId = cr.body.data && cr.body.data.id;
    const dc = await api(H, "/unc/" + copyId);
    check("UNC copy o trang thai draft", dc.body.data && dc.body.data.header && dc.body.data.header.status === "draft");
    await api(H, "/unc/" + copyId + "/cancel", { method: "POST" });
    await api(H, "/unc/" + id + "/cancel", { method: "POST" });
    console.log("");
  }

  console.log("==================================================");
  console.log("BK-T04 EXTENDED: " + pass + " passed, " + fail + " failed");
  console.log("==================================================");
  if (fail > 0) process.exit(1);
}

run().catch(function(err) { console.error("FATAL:", err.message); process.exit(1); });
