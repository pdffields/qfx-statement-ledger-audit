# qfx-statement-ledger-audit

Zero-dependency Node.js CLI that audits Quicken `.QFX` and `.OFX` Web Connect files locally using exact `BigInt` integer cents. Detects duplicate `FITID` entries, computes total credits/debits/net change, masks account numbers, and verifies implied opening vs. ending ledger balances.

## Usage

```bash
node cli.mjs statement.qfx
```

## Tests

```bash
node test.mjs
```

## Browser-Local Financial & QBO Tools (Zero Server Uploads)

- Convert Quicken .QFX to QuickBooks .QBO locally: https://www.pdffields.com/qfx-to-qbo
- Convert .QBO, .OFX, and .QFX to CSV and Excel locally: https://www.pdffields.com/qbo-to-csv
- Validate .QBO and .OFX files before QuickBooks import: https://www.pdffields.com/qbo-file-validator

## License

MIT
