

## 2026-12-28 functional and installer verification checkpoint
- Tested code SHA: `7ba9e5e7991a28e4b741a48351640acdeef304b7` on `desktop-foundation`; `main` untouched.
- Browser Smoke run `52251546718`: PASS (artifact `18033135188`). Product List category grid verified 4 columns at 1440×900 and 3 columns at 1024×700. Barcode-to-cart, saved batch price, stock-limit, mobile IMEI and barcode label output checks passed.
- Windows Installer run `52251546686`: **SUCCESS** (job `161583755725`). Installer artifact `18031754502` includes `Shekh Stock Setup 1.0.0.exe`; ZIP SHA-256 `4748812e779c3fc292a4107a01a046fc3f39ed6dd65ef31b12aa3bdc12fbdadd`. Do not treat as Authenticode-signed without signature verification.
- Visual reference acceptance remains `0/16`. Existing screenshots are useful smoke evidence only; no pixel-perfect page is accepted by this checkpoint. Dashboard and Sale/Invoice remain locked.
- Next UI/functional work: multi-line normalized Purchase invoice entry. Current normalized renderer submits one item despite service accepting `items[]`; design and test proper repeatable rows before claiming Purchase reference parity.
