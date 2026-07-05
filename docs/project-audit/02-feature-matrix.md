# 02 — Bảng kiểm kê chức năng (Feature Matrix)

Cập nhật: 2026-07-05 (đợt 2 — sau BANK-MASTER + BANK-UNC). Sinh tự động từ `MENU_CONFIG` + `FEATURE_REGISTRY` trong `public/app.js`.

Quy tắc trạng thái (Definition of Done rút gọn):
- **DONE** — view hoạt động, API + DB + phân quyền + nghiệp vụ ghi sổ/hủy ghi sổ + test.
- **PARTIAL** — có một phần (API không UI, UI dữ liệu giả, thiếu quyền/test).
- **BROKEN** — có nhưng lỗi.
- **TODO** — chưa phát triển, nằm trong backlog (07-implementation-plan.md).

Lưu ý: nhiều menu item cùng trỏ về một view (`tabTarget`) — item được tính DONE khi view đích đã nghiệm thu.
T峄昻g menu item: 241 | DONE: 55 | TODO: 186

| # | Ph芒n h峄?| Ch峄ヽ n膬ng | Menu ID | View (tabTarget) | Lo岷 CT | Quy峄乶 | Tr岷g th谩i |
|---|---------|-----------|---------|------------------|---------|-------|------------|
| 1 | T峄昻g quan k岷?to谩n | Dashboard k岷?to谩n | `dashboard` | 鈥?| 鈥?| `dashboard.view` | DONE |
| 2 | T峄昻g quan k岷?to谩n | Lu峄搉g k岷?to谩n th峄眂 t岷?| `accounting-flow` | `accounting-flow` | 鈥?| `dashboard.view` | DONE |
| 3 | T峄昻g quan k岷?to谩n | 膼峄慽 chi岷縰 & Kh贸a s峄?| `reconcile-close` | `reconcile-close` | 鈥?| `reports.view` | DONE |
| 4 | T峄昻g quan k岷?to谩n | Ch峄﹏g t峄?ch峄?duy峄噒 | `pending-vouchers` | 鈥?| 鈥?| `jv.view` | TODO |
| 5 | T峄昻g quan k岷?to谩n | Ch峄﹏g t峄?ch瓢a ghi s峄?| `unposted-vouchers` | 鈥?| 鈥?| `jv.view` | TODO |
| 6 | T峄昻g quan k岷?to谩n | C岷h b谩o m岷 c芒n 膽峄慽 | `balance-alert` | 鈥?| 鈥?| `reports.view` | TODO |
| 7 | T峄昻g quan k岷?to谩n | C岷h b谩o c么ng n峄?qu谩 h岷 | `overdue-ar` | 鈥?| 鈥?| `reports.view` | TODO |
| 8 | T峄昻g quan k岷?to谩n | T脿i s岷 ch瓢a ph芒n b峄?| `asset-alert` | 鈥?| 鈥?| `reports.view` | TODO |
| 9 | T峄昻g quan k岷?to谩n | K峄?k岷?to谩n ch瓢a kh贸a | `period-alert` | 鈥?| 鈥?| `reports.view` | TODO |
| 10 | T峄昻g quan k岷?to谩n | Doanh thu 鈥?Chi ph铆 鈥?L峄 nhu岷璶 | `revenue-chart` | 鈥?| 鈥?| `reports.view` | TODO |
| 11 | T峄昻g quan k岷?to谩n | T矛nh h矛nh d貌ng ti峄乶 | `cashflow-chart` | 鈥?| 鈥?| `reports.view` | TODO |
| 12 | T峄昻g quan k岷?to谩n | Truy c岷璸 nhanh | `quick-access` | 鈥?| 鈥?| `dashboard.view` | TODO |
| 13 | Qu峄?ti峄乶 m岷穞 | Phi岷縰 thu | `cash-receipt` | `cash` | PT1 | `cash.view` | DONE |
| 14 | Qu峄?ti峄乶 m岷穞 | Phi岷縰 chi | `cash-payment` | `cash` | PC1 | `cash.view` | DONE |
| 15 | Qu峄?ti峄乶 m岷穞 | Thu kh谩c | `cash-receipt-other` | 鈥?| 鈥?| `cash.view` | TODO |
| 16 | Qu峄?ti峄乶 m岷穞 | Chi kh谩c | `cash-payment-other` | 鈥?| 鈥?| `cash.view` | TODO |
| 17 | Qu峄?ti峄乶 m岷穞 | Chuy峄僴 ti峄乶 gi峄痑 c谩c qu峄?| `cash-transfer` | 鈥?| 鈥?| `cash.view` | TODO |
| 18 | Qu峄?ti峄乶 m岷穞 | T岷 峄﹏g | `advance` | 鈥?| 鈥?| `cash.view` | TODO |
| 19 | Qu峄?ti峄乶 m岷穞 | Ho脿n 峄﹏g | `advance-refund` | 鈥?| 鈥?| `cash.view` | TODO |
| 20 | Qu峄?ti峄乶 m岷穞 | 膼峄?ngh峄?thanh to谩n | `payment-request` | 鈥?| 鈥?| `cash.view` | TODO |
| 21 | Qu峄?ti峄乶 m岷穞 | Ki峄僲 k锚 qu峄?| `cash-count` | 鈥?| 鈥?| `cash.view` | TODO |
| 22 | Qu峄?ti峄乶 m岷穞 | 膼峄慽 chi岷縰 qu峄?| `cash-reconcile` | 鈥?| 鈥?| `cash.view` | TODO |
| 23 | Qu峄?ti峄乶 m岷穞 | S峄?qu峄?ti峄乶 m岷穞 | `cash-ledger` | `cash-ledger` | 鈥?| `reports.view` | DONE |
| 24 | Qu峄?ti峄乶 m岷穞 | B谩o c谩o thu chi theo ng脿y | `cash-daily-report` | 鈥?| 鈥?| `reports.view` | TODO |
| 25 | Qu峄?ti峄乶 m岷穞 | S峄?d瓢 qu峄?theo lo岷 ti峄乶 & 膽啤n v峄?| `cash-balance-report` | 鈥?| 鈥?| `reports.view` | TODO |
| 26 | Ng芒n h脿ng | B谩o C贸 | `bank-credit` | `bank` | BC1 | `bank.view` | DONE |
| 27 | Ng芒n h脿ng | B谩o N峄?| `bank-debit` | `bank` | BN1 | `bank.view` | DONE |
| 28 | Ng芒n h脿ng | Danh m峄 TK ng芒n h脿ng | `bank-accounts` | `bank-accounts` | 鈥?| `bank.view` | DONE |
| 29 | Ng芒n h脿ng | 峄 nhi峄噈 chi | `bank-transfer-order` | `bank-unc` | 鈥?| `bank.view` | DONE |
| 30 | Ng芒n h脿ng | Gi岷 n峄檖 ti峄乶 | `bank-deposit-slip` | 鈥?| 鈥?| `bank.view` | TODO |
| 31 | Ng芒n h脿ng | Chuy峄僴 ti峄乶 n峄檌 b峄?| `bank-internal-transfer` | 鈥?| 鈥?| `bank.view` | TODO |
| 32 | Ng芒n h脿ng | Vay v脿 tr岷?n峄?vay | `bank-loan` | 鈥?| 鈥?| `bank.view` | TODO |
| 33 | Ng芒n h脿ng | Ph铆 ng芒n h脿ng | `bank-fee` | 鈥?| 鈥?| `bank.view` | TODO |
| 34 | Ng芒n h脿ng | L茫i ti峄乶 g峄璱 / L茫i ti峄乶 vay | `bank-interest` | 鈥?| 鈥?| `bank.view` | TODO |
| 35 | Ng芒n h脿ng | Nh岷璸 sao k锚 ng芒n h脿ng | `bank-statement-import` | 鈥?| 鈥?| `bank.view` | TODO |
| 36 | Ng芒n h脿ng | 膼峄慽 chi岷縰 sao k锚 | `bank-reconcile` | 鈥?| 鈥?| `bank.view` | TODO |
| 37 | Ng芒n h脿ng | Giao d峄媍h ch瓢a kh峄沺 | `bank-unmatched` | 鈥?| 鈥?| `bank.view` | TODO |
| 38 | Ng芒n h脿ng | S峄?ti峄乶 g峄璱 ng芒n h脿ng | `bank-ledger` | 鈥?| 鈥?| `reports.view` | TODO |
| 39 | Ng芒n h脿ng | S峄?d瓢 t脿i kho岷 ng芒n h脿ng | `bank-balance-report` | `bank-accounts` | 鈥?| `reports.view` | DONE |
| 40 | Ng芒n h脿ng | Theo d玫i h岷 m峄ヽ t铆n d峄g | `bank-credit-limit` | 鈥?| 鈥?| `reports.view` | TODO |
| 41 | C么ng n峄?ph岷 thu 鈥?AR | Danh s谩ch kh谩ch h脿ng | `ar-customers` | `partners` | 鈥?| `partners.view` | DONE |
| 42 | C么ng n峄?ph岷 thu 鈥?AR | Ch峄﹏g t峄?c么ng n峄?ph岷 thu | `ar-vouchers` | 鈥?| 鈥?| `reports.view` | TODO |
| 43 | C么ng n峄?ph岷 thu 鈥?AR | H贸a 膽啤n b谩n h脿ng c岷 h岷h to谩n | `ar-invoice` | 鈥?| 鈥?| `reports.view` | TODO |
| 44 | C么ng n峄?ph岷 thu 鈥?AR | Thu ti峄乶 kh谩ch h脿ng | `ar-collection` | 鈥?| 鈥?| `cash.view` | TODO |
| 45 | C么ng n峄?ph岷 thu 鈥?AR | Kh谩ch h脿ng 峄﹏g tr瓢峄沜 | `ar-advance` | 鈥?| 鈥?| `reports.view` | TODO |
| 46 | C么ng n峄?ph岷 thu 鈥?AR | B霉 tr峄?c么ng n峄?| `ar-offset` | 鈥?| 鈥?| `reports.view` | TODO |
| 47 | C么ng n峄?ph岷 thu 鈥?AR | 膼i峄乽 ch峄塶h c么ng n峄?| `ar-adjust` | 鈥?| 鈥?| `reports.view` | TODO |
| 48 | C么ng n峄?ph岷 thu 鈥?AR | C么ng n峄?theo h峄 膽峄搉g | `ar-by-contract` | 鈥?| 鈥?| `reports.view` | TODO |
| 49 | C么ng n峄?ph岷 thu 鈥?AR | C么ng n峄?theo 膽啤n h脿ng | `ar-by-order` | 鈥?| 鈥?| `reports.view` | TODO |
| 50 | C么ng n峄?ph岷 thu 鈥?AR | C么ng n峄?theo d峄?谩n | `ar-by-project` | 鈥?| 鈥?| `reports.view` | TODO |
| 51 | C么ng n峄?ph岷 thu 鈥?AR | Tu峄昳 n峄?ph岷 thu | `ar-aging` | 鈥?| 鈥?| `reports.view` | TODO |
| 52 | C么ng n峄?ph岷 thu 鈥?AR | C么ng n峄?膽岷縩 h岷, qu谩 h岷 | `ar-overdue` | 鈥?| 鈥?| `reports.view` | TODO |
| 53 | C么ng n峄?ph岷 thu 鈥?AR | X谩c nh岷璶 c么ng n峄?| `ar-confirm` | 鈥?| 鈥?| `reports.view` | TODO |
| 54 | C么ng n峄?ph岷 thu 鈥?AR | 膼峄慽 chi岷縰 c么ng n峄?| `ar-reconcile` | 鈥?| 鈥?| `reports.view` | TODO |
| 55 | C么ng n峄?ph岷 thu 鈥?AR | D峄?ph貌ng n峄?kh贸 膽貌i | `ar-provision` | 鈥?| 鈥?| `reports.view` | TODO |
| 56 | C么ng n峄?ph岷 thu 鈥?AR | S峄?chi ti岷縯 c么ng n峄?KH | `ar-detail-ledger` | 鈥?| 鈥?| `reports.view` | TODO |
| 57 | C么ng n峄?ph岷 thu 鈥?AR | B谩o c谩o t峄昻g h峄 c么ng n峄?PT | `ar-summary` | 鈥?| 鈥?| `reports.view` | TODO |
| 58 | C么ng n峄?ph岷 tr岷?鈥?AP | Danh s谩ch nh脿 cung c岷 | `ap-vendors` | `partners` | 鈥?| `partners.view` | DONE |
| 59 | C么ng n峄?ph岷 tr岷?鈥?AP | Ch峄﹏g t峄?c么ng n峄?ph岷 tr岷?| `ap-vouchers` | 鈥?| 鈥?| `reports.view` | TODO |
| 60 | C么ng n峄?ph岷 tr岷?鈥?AP | H贸a 膽啤n mua h脿ng c岷 h岷h to谩n | `ap-invoice` | 鈥?| 鈥?| `reports.view` | TODO |
| 61 | C么ng n峄?ph岷 tr岷?鈥?AP | Thanh to谩n nh脿 cung c岷 | `ap-payment` | 鈥?| 鈥?| `bank.view` | TODO |
| 62 | C么ng n峄?ph岷 tr岷?鈥?AP | 峄╪g tr瓢峄沜 nh脿 cung c岷 | `ap-advance` | 鈥?| 鈥?| `reports.view` | TODO |
| 63 | C么ng n峄?ph岷 tr岷?鈥?AP | B霉 tr峄?c么ng n峄?| `ap-offset` | 鈥?| 鈥?| `reports.view` | TODO |
| 64 | C么ng n峄?ph岷 tr岷?鈥?AP | 膼i峄乽 ch峄塶h c么ng n峄?| `ap-adjust` | 鈥?| 鈥?| `reports.view` | TODO |
| 65 | C么ng n峄?ph岷 tr岷?鈥?AP | C么ng n峄?theo h峄 膽峄搉g | `ap-by-contract` | 鈥?| 鈥?| `reports.view` | TODO |
| 66 | C么ng n峄?ph岷 tr岷?鈥?AP | C么ng n峄?theo 膽啤n mua h脿ng | `ap-by-po` | 鈥?| 鈥?| `reports.view` | TODO |
| 67 | C么ng n峄?ph岷 tr岷?鈥?AP | C么ng n峄?theo l么 nh岷璸 kh岷﹗ | `ap-by-import` | 鈥?| 鈥?| `reports.view` | TODO |
| 68 | C么ng n峄?ph岷 tr岷?鈥?AP | Tu峄昳 n峄?ph岷 tr岷?| `ap-aging` | 鈥?| 鈥?| `reports.view` | TODO |
| 69 | C么ng n峄?ph岷 tr岷?鈥?AP | C么ng n峄?膽岷縩 h岷, qu谩 h岷 | `ap-overdue` | 鈥?| 鈥?| `reports.view` | TODO |
| 70 | C么ng n峄?ph岷 tr岷?鈥?AP | K岷?ho岷h thanh to谩n | `ap-payment-plan` | 鈥?| 鈥?| `reports.view` | TODO |
| 71 | C么ng n峄?ph岷 tr岷?鈥?AP | X谩c nh岷璶 c么ng n峄?| `ap-confirm` | 鈥?| 鈥?| `reports.view` | TODO |
| 72 | C么ng n峄?ph岷 tr岷?鈥?AP | 膼峄慽 chi岷縰 c么ng n峄?| `ap-reconcile` | 鈥?| 鈥?| `reports.view` | TODO |
| 73 | C么ng n峄?ph岷 tr岷?鈥?AP | S峄?chi ti岷縯 c么ng n峄?NCC | `ap-detail-ledger` | 鈥?| 鈥?| `reports.view` | TODO |
| 74 | C么ng n峄?ph岷 tr岷?鈥?AP | B谩o c谩o t峄昻g h峄 c么ng n峄?PT | `ap-summary` | 鈥?| 鈥?| `reports.view` | TODO |
| 75 | K岷?to谩n kho & HTK | Ch峄﹏g t峄?nh岷璸 kho c岷 h岷h to谩n | `inv-receipt-post` | 鈥?| 鈥?| `reports.view` | TODO |
| 76 | K岷?to谩n kho & HTK | Ch峄﹏g t峄?xu岷 kho c岷 h岷h to谩n | `inv-issue-post` | 鈥?| 鈥?| `reports.view` | TODO |
| 77 | K岷?to谩n kho & HTK | Chuy峄僴 kho | `inv-transfer` | 鈥?| 鈥?| `reports.view` | TODO |
| 78 | K岷?to谩n kho & HTK | H脿ng 膽i 膽瓢峄漬g | `inv-transit` | 鈥?| 鈥?| `reports.view` | TODO |
| 79 | K岷?to谩n kho & HTK | H脿ng g峄璱 b谩n | `inv-consign` | 鈥?| 鈥?| `reports.view` | TODO |
| 80 | K岷?to谩n kho & HTK | H脿ng nh岷璶 gia c么ng | `inv-process` | 鈥?| 鈥?| `reports.view` | TODO |
| 81 | K岷?to谩n kho & HTK | Nh岷璸 kh岷﹗ v脿 chi ph铆 mua h脿ng | `inv-import-cost` | 鈥?| 鈥?| `reports.view` | TODO |
| 82 | K岷?to谩n kho & HTK | Ph芒n b峄?chi ph铆 mua h脿ng | `inv-cost-alloc` | 鈥?| 鈥?| `reports.view` | TODO |
| 83 | K岷?to谩n kho & HTK | T铆nh gi谩 xu岷 kho | `inv-cost-method` | 鈥?| 鈥?| `reports.view` | TODO |
| 84 | K岷?to谩n kho & HTK | Ki峄僲 k锚 h脿ng t峄搉 kho | `inv-count` | 鈥?| 鈥?| `reports.view` | TODO |
| 85 | K岷?to谩n kho & HTK | 膼i峄乽 ch峄塶h th峄玜 thi岷縰 kho | `inv-adjust` | 鈥?| 鈥?| `reports.view` | TODO |
| 86 | K岷?to谩n kho & HTK | 膼峄慽 chi岷縰 kho v脿 s峄?c谩i | `inv-reconcile` | 鈥?| 鈥?| `reports.view` | TODO |
| 87 | K岷?to谩n kho & HTK | D峄?ph貌ng gi岷 gi谩 HTK | `inv-provision` | 鈥?| 鈥?| `reports.view` | TODO |
| 88 | K岷?to谩n kho & HTK | S峄?chi ti岷縯 v岷璽 t瓢 h脿ng h贸a | `inv-detail-ledger` | 鈥?| 鈥?| `reports.view` | TODO |
| 89 | K岷?to谩n kho & HTK | B岷g t峄昻g h峄 nh岷璸 鈥?xu岷 鈥?t峄搉 | `inv-summary` | 鈥?| 鈥?| `reports.view` | TODO |
| 90 | K岷?to谩n kho & HTK | B谩o c谩o t峄搉 kho ch岷璵 lu芒n chuy峄僴 | `inv-slow-moving` | 鈥?| 鈥?| `reports.view` | TODO |
| 91 | Chi ph铆 v脿 gi谩 v峄憂 鈥?Qu岷 l媒 chi ph铆 | Ch峄﹏g t峄?chi ph铆 | `cost-vouchers` | 鈥?| 鈥?| `reports.view` | TODO |
| 92 | Chi ph铆 v脿 gi谩 v峄憂 鈥?Qu岷 l媒 chi ph铆 | Chi ph铆 theo kho岷 m峄 | `cost-by-category` | 鈥?| 鈥?| `reports.view` | TODO |
| 93 | Chi ph铆 v脿 gi谩 v峄憂 鈥?Qu岷 l媒 chi ph铆 | Chi ph铆 theo ph貌ng ban | `cost-by-dept` | 鈥?| 鈥?| `reports.view` | TODO |
| 94 | Chi ph铆 v脿 gi谩 v峄憂 鈥?Qu岷 l媒 chi ph铆 | Chi ph铆 theo nh脿 m谩y | `cost-by-factory` | 鈥?| 鈥?| `reports.view` | TODO |
| 95 | Chi ph铆 v脿 gi谩 v峄憂 鈥?Qu岷 l媒 chi ph铆 | Chi ph铆 theo ph芒n x瓢峄焠g | `cost-by-workshop` | 鈥?| 鈥?| `reports.view` | TODO |
| 96 | Chi ph铆 v脿 gi谩 v峄憂 鈥?Qu岷 l媒 chi ph铆 | Chi ph铆 theo trung t芒m chi ph铆 | `cost-by-cc` | 鈥?| 鈥?| `reports.view` | TODO |
| 97 | Chi ph铆 v脿 gi谩 v峄憂 鈥?Qu岷 l媒 chi ph铆 | Chi ph铆 tr岷?tr瓢峄沜 | `cost-prepaid` | 鈥?| 鈥?| `reports.view` | TODO |
| 98 | Chi ph铆 v脿 gi谩 v峄憂 鈥?Qu岷 l媒 chi ph铆 | Ph芒n b峄?chi ph铆 tr岷?tr瓢峄沜 | `cost-prepaid-alloc` | 鈥?| 鈥?| `reports.view` | TODO |
| 99 | Chi ph铆 v脿 gi谩 v峄憂 鈥?Qu岷 l媒 chi ph铆 | Chi ph铆 tr铆ch tr瓢峄沜 | `cost-accrued` | 鈥?| 鈥?| `reports.view` | TODO |
| 100 | Chi ph铆 v脿 gi谩 v峄憂 鈥?K岷?to谩n s岷 xu岷 | Chi ph铆 NVL tr峄眂 ti岷縫 | `cost-material` | 鈥?| 鈥?| `reports.view` | TODO |
| 101 | Chi ph铆 v脿 gi谩 v峄憂 鈥?K岷?to谩n s岷 xu岷 | Chi ph铆 nh芒n c么ng tr峄眂 ti岷縫 | `cost-labor` | 鈥?| 鈥?| `reports.view` | TODO |
| 102 | Chi ph铆 v脿 gi谩 v峄憂 鈥?K岷?to谩n s岷 xu岷 | Chi ph铆 s岷 xu岷 chung | `cost-overhead` | 鈥?| 鈥?| `reports.view` | TODO |
| 103 | Chi ph铆 v脿 gi谩 v峄憂 鈥?K岷?to谩n s岷 xu岷 | S岷 ph岷﹎ d峄?dang | `cost-wip` | 鈥?| 鈥?| `reports.view` | TODO |
| 104 | Chi ph铆 v脿 gi谩 v峄憂 鈥?K岷?to谩n s岷 xu岷 | T岷璸 h峄 CP theo l峄噉h SX | `cost-by-wo` | 鈥?| 鈥?| `reports.view` | TODO |
| 105 | Chi ph铆 v脿 gi谩 v峄憂 鈥?K岷?to谩n s岷 xu岷 | T铆nh gi谩 th脿nh s岷 ph岷﹎ | `cost-costing` | 鈥?| 鈥?| `reports.view` | TODO |
| 106 | Chi ph铆 v脿 gi谩 v峄憂 鈥?K岷?to谩n s岷 xu岷 | Gi谩 th脿nh theo 膽啤n h脿ng | `cost-order-cost` | 鈥?| 鈥?| `reports.view` | TODO |
| 107 | Chi ph铆 v脿 gi谩 v峄憂 鈥?K岷?to谩n s岷 xu岷 | Ph芒n t铆ch ch锚nh l峄嘽h gi谩 th脿nh | `cost-variance` | 鈥?| 鈥?| `reports.view` | TODO |
| 108 | Chi ph铆 v脿 gi谩 v峄憂 鈥?Gi谩 v峄憂 | Gi谩 v峄憂 b谩n h脿ng | `cogs-sale` | 鈥?| 鈥?| `reports.view` | TODO |
| 109 | Chi ph铆 v脿 gi谩 v峄憂 鈥?Gi谩 v峄憂 | Gi谩 v峄憂 theo 膽啤n h脿ng | `cogs-by-order` | 鈥?| 鈥?| `reports.view` | TODO |
| 110 | Chi ph铆 v脿 gi谩 v峄憂 鈥?Gi谩 v峄憂 | Gi谩 v峄憂 theo s岷 ph岷﹎ | `cogs-by-product` | 鈥?| 鈥?| `reports.view` | TODO |
| 111 | Chi ph铆 v脿 gi谩 v峄憂 鈥?Gi谩 v峄憂 | 膼i峄乽 ch峄塶h gi谩 v峄憂 | `cogs-adjust` | 鈥?| 鈥?| `reports.view` | TODO |
| 112 | Chi ph铆 v脿 gi谩 v峄憂 鈥?Gi谩 v峄憂 | K岷縯 chuy峄僴 gi谩 v峄憂 | `cogs-transfer` | 鈥?| 鈥?| `reports.view` | TODO |
| 113 | Chi ph铆 v脿 gi谩 v峄憂 鈥?Gi谩 v峄憂 | Doanh thu 鈥?Gi谩 v峄憂 鈥?L峄 nhu岷璶 | `cogs-report` | 鈥?| 鈥?| `reports.view` | TODO |
| 114 | Ti峄乶 l瓢啤ng | H峄?s啤 nh芒n vi锚n | `payroll-employees` | `payroll` | 鈥?| `payroll.view` | DONE |
| 115 | Ti峄乶 l瓢啤ng | Nh岷璸 d峄?li峄噓 ch岷 c么ng | `payroll-import` | `payroll` | 鈥?| `payroll.view` | DONE |
| 116 | Ti峄乶 l瓢啤ng | B岷g c么ng th谩ng | `payroll-timesheet` | `payroll` | 鈥?| `payroll.view` | DONE |
| 117 | Ti峄乶 l瓢啤ng | T铆nh l瓢啤ng / K峄?l瓢啤ng | `payroll-calculate` | `payroll` | 鈥?| `payroll.view` | DONE |
| 118 | Ti峄乶 l瓢啤ng | B岷g thanh to谩n l瓢啤ng | `payroll-sheet` | `payroll` | 鈥?| `payroll.view` | DONE |
| 119 | Ti峄乶 l瓢啤ng | H岷h to谩n ti峄乶 l瓢啤ng | `payroll-post` | `payroll` | 鈥?| `payroll.view` | DONE |
| 120 | Ti峄乶 l瓢啤ng | Thi岷縯 l岷璸 ca l脿m vi峄嘽 | `payroll-shift` | 鈥?| 鈥?| `admin.view` | TODO |
| 121 | Ti峄乶 l瓢啤ng | Th脿nh ph岷 thu nh岷璸 / kh岷 tr峄?| `payroll-components` | 鈥?| 鈥?| `admin.view` | TODO |
| 122 | Ti峄乶 l瓢啤ng | Th瓢峄焠g | `payroll-bonus` | 鈥?| 鈥?| `payroll.view` | TODO |
| 123 | Ti峄乶 l瓢啤ng | Phi岷縰 l瓢啤ng c谩 nh芒n | `payroll-slip` | 鈥?| 鈥?| `payroll.view` | TODO |
| 124 | Ti峄乶 l瓢啤ng | B谩o c谩o t峄昻g h峄 ti峄乶 l瓢啤ng | `payroll-report` | 鈥?| 鈥?| `payroll.view` | TODO |
| 125 | BHXH v脿 C么ng 膽o脿n | T峄?l峄?膽贸ng theo phi锚n b岷 | `ins-rate` | `insurance` | 鈥?| `insurance.view` | DONE |
| 126 | BHXH v脿 C么ng 膽o脿n | Phi锚n t铆nh b岷 hi峄僲 th谩ng | `ins-run` | `insurance` | 鈥?| `insurance.view` | DONE |
| 127 | BHXH v脿 C么ng 膽o脿n | 膼峄慽 chi岷縰 v峄沬 b岷g l瓢啤ng | `ins-reconcile` | `insurance` | 鈥?| `insurance.view` | DONE |
| 128 | BHXH v脿 C么ng 膽o脿n | H岷h to谩n b岷 hi峄僲 v脿 c么ng 膽o脿n | `ins-post` | `insurance` | 鈥?| `insurance.view` | DONE |
| 129 | BHXH v脿 C么ng 膽o脿n | T膬ng, gi岷 lao 膽峄檔g | `ins-change` | 鈥?| 鈥?| `insurance.view` | TODO |
| 130 | BHXH v脿 C么ng 膽o脿n | Truy thu b岷 hi峄僲 | `ins-retro` | 鈥?| 鈥?| `insurance.view` | TODO |
| 131 | BHXH v脿 C么ng 膽o脿n | B谩o c谩o b岷 hi峄僲 theo th谩ng | `ins-report` | 鈥?| 鈥?| `insurance.view` | TODO |
| 132 | BHXH v脿 C么ng 膽o脿n | Theo d玫i s峄?ph岷 n峄檖 v脿 膽茫 n峄檖 | `ins-tracking` | 鈥?| 鈥?| `insurance.view` | TODO |
| 133 | Thu岷?| H贸a 膽啤n 膽岷 v脿o | `tax-invoice-in` | 鈥?| 鈥?| `reports.view` | TODO |
| 134 | Thu岷?| H贸a 膽啤n 膽岷 ra | `tax-invoice-out` | 鈥?| 鈥?| `reports.view` | TODO |
| 135 | Thu岷?| Nh岷璸 d峄?li峄噓 h贸a 膽啤n 膽i峄噉 t峄?| `tax-einvoice` | 鈥?| 鈥?| `reports.view` | TODO |
| 136 | Thu岷?| Ki峄僲 tra h贸a 膽啤n | `tax-verify` | 鈥?| 鈥?| `reports.view` | TODO |
| 137 | Thu岷?| 膼峄慽 chi岷縰 H膼 v峄沬 ch峄﹏g t峄?KT | `tax-reconcile` | 鈥?| 鈥?| `reports.view` | TODO |
| 138 | Thu岷?| Thu岷?GTGT 膽瓢峄 kh岷 tr峄?| `tax-vat-in` | 鈥?| 鈥?| `reports.view` | TODO |
| 139 | Thu岷?| Thu岷?GTGT ph岷 n峄檖 | `tax-vat-out` | 鈥?| 鈥?| `reports.view` | TODO |
| 140 | Thu岷?| Thu岷?TNCN | `tax-pit` | 鈥?| 鈥?| `reports.view` | TODO |
| 141 | Thu岷?| Thu岷?TNDN | `tax-cit` | 鈥?| 鈥?| `reports.view` | TODO |
| 142 | Thu岷?| Thu岷?nh脿 th岷 | `tax-contractor` | 鈥?| 鈥?| `reports.view` | TODO |
| 143 | Thu岷?| Thu岷?xu岷 nh岷璸 kh岷﹗ | `tax-import-export` | 鈥?| 鈥?| `reports.view` | TODO |
| 144 | Thu岷?| H岷h to谩n thu岷?| `tax-post` | 鈥?| 鈥?| `jv.view` | TODO |
| 145 | Thu岷?| Theo d玫i ngh末a v峄?thu岷?| `tax-tracking` | 鈥?| 鈥?| `reports.view` | TODO |
| 146 | Thu岷?| B谩o c谩o v脿 ph峄?l峄 thu岷?| `tax-report` | 鈥?| 鈥?| `reports.view` | TODO |
| 147 | T脿i s岷 c峄?膽峄媙h | Danh m峄 & h峄?s啤 t脿i s岷 | `fa-list` | `fa` | 鈥?| `assets.view` | DONE |
| 148 | T脿i s岷 c峄?膽峄媙h | Nh岷璸 s峄?d瓢 膽岷 k峄?| `fa-opening` | `fa` | 鈥?| `assets.manage` | DONE |
| 149 | T脿i s岷 c峄?膽峄媙h | T铆nh & ghi s峄?kh岷 hao | `fa-depreciation` | `fa` | 鈥?| `assets.view` | DONE |
| 150 | T脿i s岷 c峄?膽峄媙h | B岷g t铆nh kh岷 hao | `fa-schedule` | `fa` | 鈥?| `assets.view` | DONE |
| 151 | T脿i s岷 c峄?膽峄媙h | 膼i峄乽 chuy峄僴 / T岷 d峄玭g | `fa-transfer` | `fa` | 鈥?| `assets.view` | DONE |
| 152 | T脿i s岷 c峄?膽峄媙h | Thanh l媒, nh瓢峄g b谩n | `fa-disposal` | `fa` | 鈥?| `assets.view` | DONE |
| 153 | T脿i s岷 c峄?膽峄媙h | 膼峄慽 chi岷縰 t脿i s岷 v峄沬 s峄?c谩i | `fa-reconcile` | `fa` | 鈥?| `assets.view` | DONE |
| 154 | T脿i s岷 c峄?膽峄媙h | Ghi t膬ng t峄?mua s岷痬/XDCB | `fa-increase` | 鈥?| 鈥?| `assets.view` | TODO |
| 155 | T脿i s岷 c峄?膽峄媙h | N芒ng c岷 t脿i s岷 | `fa-upgrade` | 鈥?| 鈥?| `assets.view` | TODO |
| 156 | T脿i s岷 c峄?膽峄媙h | S峄璦 ch峄痑 l峄沶 | `fa-repair` | 鈥?| 鈥?| `assets.view` | TODO |
| 157 | T脿i s岷 c峄?膽峄媙h | Ki峄僲 k锚 t脿i s岷 | `fa-count` | 鈥?| 鈥?| `assets.view` | TODO |
| 158 | T脿i s岷 c峄?膽峄媙h | 膼谩nh gi谩 l岷 t脿i s岷 | `fa-revalue` | 鈥?| 鈥?| `assets.view` | TODO |
| 159 | T脿i s岷 c峄?膽峄媙h | Th岷?t脿i s岷 c峄?膽峄媙h | `fa-card` | 鈥?| 鈥?| `assets.view` | TODO |
| 160 | T脿i s岷 c峄?膽峄媙h | S峄?t脿i s岷 c峄?膽峄媙h | `fa-ledger` | 鈥?| 鈥?| `assets.view` | TODO |
| 161 | T脿i s岷 c峄?膽峄媙h | B谩o c谩o t膬ng gi岷 t脿i s岷 | `fa-report` | 鈥?| 鈥?| `assets.view` | TODO |
| 162 | C么ng c峄?d峄g c峄?| Danh m峄 & h峄?s啤 CCDC | `tool-list` | `ccdc` | 鈥?| `assets.view` | DONE |
| 163 | C么ng c峄?d峄g c峄?| Nh岷璸 s峄?d瓢 膽岷 k峄?| `tool-opening` | `ccdc` | 鈥?| `assets.manage` | DONE |
| 164 | C么ng c峄?d峄g c峄?| T铆nh & ghi s峄?ph芒n b峄?| `tool-allocate` | `ccdc` | 鈥?| `assets.view` | DONE |
| 165 | C么ng c峄?d峄g c峄?| B岷g ph芒n b峄?CCDC | `tool-alloc-table` | `ccdc` | 鈥?| `assets.view` | DONE |
| 166 | C么ng c峄?d峄g c峄?| 膼i峄乽 chuy峄僴 / T岷 d峄玭g | `tool-transfer` | `ccdc` | 鈥?| `assets.view` | DONE |
| 167 | C么ng c峄?d峄g c峄?| B谩o h峄弉g, m岷 | `tool-broken` | `ccdc` | 鈥?| `assets.view` | DONE |
| 168 | C么ng c峄?d峄g c峄?| Thanh l媒 c么ng c峄?| `tool-disposal` | `ccdc` | 鈥?| `assets.view` | DONE |
| 169 | C么ng c峄?d峄g c峄?| 膼峄慽 chi岷縰 CCDC v峄沬 s峄?c谩i | `tool-reconcile` | `ccdc` | 鈥?| `assets.view` | DONE |
| 170 | C么ng c峄?d峄g c峄?| Ghi t膬ng t峄?mua h脿ng | `tool-increase` | 鈥?| 鈥?| `assets.view` | TODO |
| 171 | C么ng c峄?d峄g c峄?| Xu岷 d霉ng t峄?kho | `tool-issue` | 鈥?| 鈥?| `assets.view` | TODO |
| 172 | C么ng c峄?d峄g c峄?| Thu h峄搃 c么ng c峄?| `tool-return` | 鈥?| 鈥?| `assets.view` | TODO |
| 173 | C么ng c峄?d峄g c峄?| S峄?theo d玫i c么ng c峄?d峄g c峄?| `tool-ledger` | 鈥?| 鈥?| `assets.view` | TODO |
| 174 | C么ng c峄?d峄g c峄?| Ki峄僲 k锚 c么ng c峄?d峄g c峄?| `tool-count` | 鈥?| 鈥?| `assets.view` | TODO |
| 175 | K岷?to谩n t峄昻g h峄 | Phi岷縰 k岷?to谩n (PK1) | `jv` | `jv` | 鈥?| `jv.view` | DONE |
| 176 | K岷?to谩n t峄昻g h峄 | S峄?nh岷璽 k媒 chung | `general-journal` | `general-journal` | 鈥?| `reports.view` | DONE |
| 177 | K岷?to谩n t峄昻g h峄 | Danh m峄 t脿i kho岷 | `accounts` | `accounts` | 鈥?| `accounts.view` | DONE |
| 178 | K岷?to谩n t峄昻g h峄 | S峄?d瓢 膽岷 k峄?| `opening-balance` | 鈥?| 鈥?| `reports.view` | TODO |
| 179 | K岷?to谩n t峄昻g h峄 | B煤t to谩n 膽峄媙h k峄?| `periodic-entry` | 鈥?| 鈥?| `jv.view` | TODO |
| 180 | K岷?to谩n t峄昻g h峄 | 膼谩nh gi谩 l岷 ngo岷 t峄?| `fx-revalue` | 鈥?| 鈥?| `jv.view` | DONE |
| 181 | K岷?to谩n t峄昻g h峄 | K岷縯 chuy峄僴 cu峄慽 k峄?| `closing-entries` | 鈥?| 鈥?| `jv.view` | DONE |
| 182 | K岷?to谩n t峄昻g h峄 | Ki峄僲 tra c芒n 膽峄慽 t脿i kho岷 | `balance-check` | 鈥?| 鈥?| `reports.view` | TODO |
| 183 | K岷?to谩n t峄昻g h峄 | 膼峄慽 chi岷縰 s峄?chi ti岷縯 & t峄昻g h峄 | `detail-vs-summary` | 鈥?| 鈥?| `reports.view` | TODO |
| 184 | K岷?to谩n t峄昻g h峄 | Ch峄﹏g t峄?ch瓢a ghi s峄?| `unposted-list` | 鈥?| 鈥?| `jv.view` | TODO |
| 185 | K岷?to谩n t峄昻g h峄 | Ghi s峄?h脿ng lo岷 | `batch-post` | 鈥?| 鈥?| `jv.approve` | TODO |
| 186 | K岷?to谩n t峄昻g h峄 | B峄?ghi s峄?| `batch-unpost` | 鈥?| 鈥?| `jv.cancel` | TODO |
| 187 | K岷?to谩n t峄昻g h峄 | Kh贸a k峄?k岷?to谩n | `period-close` | 鈥?| 鈥?| `jv.approve` | TODO |
| 188 | K岷?to谩n t峄昻g h峄 | M峄?l岷 k峄?k岷?to谩n | `period-open` | 鈥?| 鈥?| `jv.approve` | TODO |
| 189 | K岷?to谩n t峄昻g h峄 | B岷g c芒n 膽峄慽 ph谩t sinh | `trial-balance` | `trial-balance` | 鈥?| `reports.view` | DONE |
| 190 | K岷?to谩n t峄昻g h峄 | Nh岷璽 k媒 thay 膽峄昳 | `audit-logs` | `audit-logs` | 鈥?| `admin.view` | DONE |
| 191 | Ng芒n s谩ch & Qu岷 tr峄?TC | L岷璸 ng芒n s谩ch n膬m | `budget-annual` | 鈥?| 鈥?| `reports.view` | TODO |
| 192 | Ng芒n s谩ch & Qu岷 tr峄?TC | Ng芒n s谩ch theo th谩ng | `budget-monthly` | 鈥?| 鈥?| `reports.view` | TODO |
| 193 | Ng芒n s谩ch & Qu岷 tr峄?TC | Ng芒n s谩ch theo ph貌ng ban | `budget-by-dept` | 鈥?| 鈥?| `reports.view` | TODO |
| 194 | Ng芒n s谩ch & Qu岷 tr峄?TC | Ng芒n s谩ch theo nh脿 m谩y | `budget-by-factory` | 鈥?| 鈥?| `reports.view` | TODO |
| 195 | Ng芒n s谩ch & Qu岷 tr峄?TC | Ng芒n s谩ch theo d峄?谩n | `budget-by-project` | 鈥?| 鈥?| `reports.view` | TODO |
| 196 | Ng芒n s谩ch & Qu岷 tr峄?TC | Ng芒n s谩ch doanh thu | `budget-revenue` | 鈥?| 鈥?| `reports.view` | TODO |
| 197 | Ng芒n s谩ch & Qu岷 tr峄?TC | Ng芒n s谩ch chi ph铆 | `budget-expense` | 鈥?| 鈥?| `reports.view` | TODO |
| 198 | Ng芒n s谩ch & Qu岷 tr峄?TC | Ng芒n s谩ch 膽岷 t瓢 | `budget-invest` | 鈥?| 鈥?| `reports.view` | TODO |
| 199 | Ng芒n s谩ch & Qu岷 tr峄?TC | Ng芒n s谩ch d貌ng ti峄乶 | `budget-cashflow` | 鈥?| 鈥?| `reports.view` | TODO |
| 200 | Ng芒n s谩ch & Qu岷 tr峄?TC | 膼i峄乽 ch峄塶h ng芒n s谩ch | `budget-adjust` | 鈥?| 鈥?| `reports.view` | TODO |
| 201 | Ng芒n s谩ch & Qu岷 tr峄?TC | Ph锚 duy峄噒 ng芒n s谩ch | `budget-approve` | 鈥?| 鈥?| `jv.approve` | TODO |
| 202 | Ng芒n s谩ch & Qu岷 tr峄?TC | So s谩nh th峄眂 t岷?v峄沬 ng芒n s谩ch | `budget-vs-actual` | 鈥?| 鈥?| `reports.view` | TODO |
| 203 | Ng芒n s谩ch & Qu岷 tr峄?TC | C岷h b谩o v瓢峄 ng芒n s谩ch | `budget-alert` | 鈥?| 鈥?| `reports.view` | TODO |
| 204 | Ng芒n s谩ch & Qu岷 tr峄?TC | Ph芒n t铆ch bi岷縩 膽峄檔g | `budget-analysis` | 鈥?| 鈥?| `reports.view` | TODO |
| 205 | B谩o c谩o 鈥?B谩o c谩o t脿i ch铆nh TT99 | B岷g c芒n 膽峄慽 k岷?to谩n (B01) | `tt200` | `tt200` | 鈥?| `reports.view` | DONE |
| 206 | B谩o c谩o 鈥?B谩o c谩o t脿i ch铆nh TT99 | K岷縯 qu岷?ho岷 膽峄檔g kinh doanh | `rpt-income` | 鈥?| 鈥?| `reports.view` | TODO |
| 207 | B谩o c谩o 鈥?B谩o c谩o t脿i ch铆nh TT99 | B谩o c谩o l瓢u chuy峄僴 ti峄乶 t峄?| `rpt-cashflow` | 鈥?| 鈥?| `reports.view` | TODO |
| 208 | B谩o c谩o 鈥?B谩o c谩o t脿i ch铆nh TT99 | Thuy岷縯 minh BCTC | `rpt-notes` | 鈥?| 鈥?| `reports.view` | TODO |
| 209 | B谩o c谩o 鈥?B谩o c谩o t脿i ch铆nh TT99 | B岷g c芒n 膽峄慽 s峄?ph谩t sinh | `trial-balance` | `trial-balance` | 鈥?| `reports.view` | DONE |
| 210 | B谩o c谩o 鈥?S峄?k岷?to谩n | S峄?nh岷璽 k媒 chung | `general-journal` | `general-journal` | 鈥?| `reports.view` | DONE |
| 211 | B谩o c谩o 鈥?S峄?k岷?to谩n | S峄?chi ti岷縯 t脿i kho岷 | `cash-ledger` | `cash-ledger` | 鈥?| `reports.view` | DONE |
| 212 | B谩o c谩o 鈥?S峄?k岷?to谩n | S峄?qu峄?ti峄乶 m岷穞 | `rpt-cash-book` | 鈥?| 鈥?| `reports.view` | TODO |
| 213 | B谩o c谩o 鈥?S峄?k岷?to谩n | S峄?ti峄乶 g峄璱 ng芒n h脿ng | `rpt-bank-ledger` | 鈥?| 鈥?| `reports.view` | TODO |
| 214 | B谩o c谩o 鈥?S峄?k岷?to谩n | S峄?c么ng n峄?| `rpt-ap-ledger` | 鈥?| 鈥?| `reports.view` | TODO |
| 215 | B谩o c谩o 鈥?S峄?k岷?to谩n | S峄?t脿i s岷 c峄?膽峄媙h | `rpt-fa-ledger` | 鈥?| 鈥?| `reports.view` | TODO |
| 216 | B谩o c谩o 鈥?S峄?k岷?to谩n | S峄?chi ph铆 s岷 xu岷 | `rpt-prod-ledger` | 鈥?| 鈥?| `reports.view` | TODO |
| 217 | B谩o c谩o 鈥?B谩o c谩o qu岷 tr峄?| Doanh thu theo s岷 ph岷﹎ / KH | `rpt-revenue-product` | 鈥?| 鈥?| `reports.view` | TODO |
| 218 | B谩o c谩o 鈥?B谩o c谩o qu岷 tr峄?| L峄 nhu岷璶 theo 膽啤n h脿ng | `rpt-profit-order` | 鈥?| 鈥?| `reports.view` | TODO |
| 219 | B谩o c谩o 鈥?B谩o c谩o qu岷 tr峄?| Chi ph铆 theo trung t芒m CP | `rpt-cost-cc` | 鈥?| 鈥?| `reports.view` | TODO |
| 220 | B谩o c谩o 鈥?B谩o c谩o qu岷 tr峄?| B谩o c谩o d貌ng ti峄乶 | `rpt-cashflow-mgmt` | 鈥?| 鈥?| `reports.view` | TODO |
| 221 | B谩o c谩o 鈥?B谩o c谩o qu岷 tr峄?| C么ng n峄?膽岷縩 h岷 | `rpt-ar-aging` | 鈥?| 鈥?| `reports.view` | TODO |
| 222 | B谩o c谩o 鈥?B谩o c谩o qu岷 tr峄?| T峄搉 kho ch岷璵 lu芒n chuy峄僴 | `rpt-inv-slow` | 鈥?| 鈥?| `reports.view` | TODO |
| 223 | B谩o c谩o 鈥?B谩o c谩o qu岷 tr峄?| Dashboard qu岷 tr峄?t脿i ch铆nh | `rpt-dashboard` | `dashboard` | 鈥?| `reports.view` | DONE |
| 224 | Thi岷縯 l岷璸 k岷?to谩n | Thi岷縯 l岷璸 doanh nghi峄噋 | `setup-company` | 鈥?| 鈥?| `admin.view` | DONE |
| 225 | Thi岷縯 l岷璸 k岷?to谩n | N膬m t脿i ch铆nh | `setup-fiscal-year` | 鈥?| 鈥?| `admin.view` | TODO |
| 226 | Thi岷縯 l岷璸 k岷?to谩n | K峄?k岷?to谩n | `setup-period` | `setup-period` | 鈥?| `admin.view` | DONE |
| 227 | Thi岷縯 l岷璸 k岷?to谩n | H峄?th峄憂g t脿i kho岷 | `setup-coa` | `accounts` | 鈥?| `accounts.view` | DONE |
| 228 | Thi岷縯 l岷璸 k岷?to谩n | T脿i kho岷 m岷穋 膽峄媙h | `setup-default-acc` | 鈥?| 鈥?| `admin.view` | TODO |
| 229 | Thi岷縯 l岷璸 k岷?to谩n | 膼峄慽 t瓢峄g k岷?to谩n | `setup-dimensions` | 鈥?| 鈥?| `admin.view` | TODO |
| 230 | Thi岷縯 l岷璸 k岷?to谩n | Ph貌ng ban / Nh脿 m谩y / Ph芒n x瓢峄焠g | `setup-dept` | 鈥?| 鈥?| `admin.view` | TODO |
| 231 | Thi岷縯 l岷璸 k岷?to谩n | Lo岷 ti峄乶 & T峄?gi谩 | `setup-currency` | 鈥?| 鈥?| `admin.view` | DONE |
| 232 | Thi岷縯 l岷璸 k岷?to谩n | Quy t岷痗 膽谩nh s峄?ch峄﹏g t峄?| `setup-voucher-seq` | 鈥?| 鈥?| `admin.view` | TODO |
| 233 | Thi岷縯 l岷璸 k岷?to谩n | Quy t岷痗 h岷h to谩n t峄?膽峄檔g | `setup-posting-rules` | 鈥?| 鈥?| `admin.view` | TODO |
| 234 | Thi岷縯 l岷璸 k岷?to谩n | Quy t岷痗 ph芒n b峄?& k岷縯 chuy峄僴 | `setup-alloc-rules` | 鈥?| 鈥?| `admin.view` | TODO |
| 235 | Thi岷縯 l岷璸 k岷?to谩n | Quy tr矛nh ph锚 duy峄噒 | `setup-approval` | 鈥?| 鈥?| `admin.view` | TODO |
| 236 | Thi岷縯 l岷璸 k岷?to谩n | Thi岷縯 l岷璸 m岷玼 in | `setup-print` | 鈥?| 鈥?| `admin.view` | TODO |
| 237 | Thi岷縯 l岷璸 k岷?to谩n | Kh贸a d峄?li峄噓 | `setup-lock` | 鈥?| 鈥?| `admin.view` | TODO |
| 238 | Thi岷縯 l岷璸 k岷?to谩n | Ph芒n quy峄乶 k岷?to谩n | `users` | `users` | 鈥?| `admin.manage` | DONE |
| 239 | Thi岷縯 l岷璸 k岷?to谩n | T铆ch h峄 h贸a 膽啤n 膽i峄噉 t峄?| `setup-einvoice` | 鈥?| 鈥?| `admin.view` | TODO |
| 240 | Thi岷縯 l岷璸 k岷?to谩n | T铆ch h峄 ng芒n h脿ng | `setup-bank-connect` | 鈥?| 鈥?| `admin.view` | TODO |
| 241 | Thi岷縯 l岷璸 k岷?to谩n | T铆ch h峄 h峄?th峄憂g kh谩c | `setup-integrations` | 鈥?| 鈥?| `admin.view` | TODO |
