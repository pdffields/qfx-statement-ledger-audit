import test from 'node:test';
import assert from 'node:assert/strict';
import { auditQfxText, parseAmountToBigIntCents } from './cli.mjs';

const SAMPLE_QFX = `OFXHEADER:100
DATA:OFXSGML
<OFX>
<SIGNONMSGSRSV1><SONRS><FI><FID>10898</FID></FI><INTU.BID>2430</INTU.BID></SONRS></SIGNONMSGSRSV1>
<BANKMSGSRSV1><STMTTRNRS><STMTRS>
<CURDEF>USD
<BANKACCTFROM><ACCTID>9940214821</ACCTID></BANKACCTFROM>
<BANKTRANLIST>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261201<TRNAMT>2500.00<FITID>FIT-001<NAME>CLIENT WIRE</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261203<TRNAMT>-425.75<FITID>FIT-002<NAME>CLOUD HOSTING</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261203<TRNAMT>-425.75<FITID>FIT-002<NAME>CLOUD HOSTING DUP</STMTTRN>
</BANKTRANLIST>
<LEDGERBAL><BALAMT>6648.50</BALAMT></LEDGERBAL>
</STMTRS></STMTTRNRS></BANKMSGSRSV1>
</OFX>`;

test('reconciles QFX transactions with exact BigInt cents and detects duplicate FITIDs', () => {
  const r = auditQfxText(SAMPLE_QFX);
  assert.equal(r.kind, 'BANK');
  assert.equal(r.maskedAcct, '****4821');
  assert.equal(r.transactionCount, 3);
  assert.equal(r.duplicateFitIds, 1);
  assert.equal(r.totalCredits, '2500.00');
  assert.equal(r.totalDebits, '851.50');
  assert.equal(r.netChange, '1648.50');
  assert.equal(r.endingLedgerBalance, '6648.50');
  assert.equal(r.impliedOpeningBalance, '5000.00');
});

test('handles large exact BigInt cent values without float drift', () => {
  assert.equal(parseAmountToBigIntCents('99999999999.99'), 9999999999999n);
});

test('rejects non-OFX input cleanly', () => {
  assert.throws(() => auditQfxText('plain text'), /<OFX>/);
});
