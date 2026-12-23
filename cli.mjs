#!/usr/bin/env node
/**
 * qfx-statement-ledger-audit
 * Zero-dependency CLI that audits Quicken .QFX / OFX Web Connect files using exact BigInt cents,
 * detecting duplicate FITIDs, opening/closing balance alignment, and statement metadata locally.
 * MIT License - PDFFields (https://www.pdffields.com/qfx-to-qbo)
 */
import fs from 'node:fs';
import path from 'node:path';

function readTag(block, tag) {
  const re = new RegExp(`<${tag}>([^<\\r\\n]+)`, 'i');
  const m = block.match(re);
  return m ? m[1].trim() : null;
}

export function parseAmountToBigIntCents(raw) {
  const cleaned = String(raw ?? '').trim().replace(/,/g, '');
  const m = cleaned.match(/^([+-]?)(\d+)(?:\.(\d{1,2})\d*)?$/);
  if (!m) throw new Error(`Invalid OFX amount: ${raw}`);
  const sign = m[1] === '-' ? -1n : 1n;
  const dollars = BigInt(m[2]);
  const cents = BigInt((m[3] || '').padEnd(2, '0'));
  return sign * (dollars * 100n + cents);
}

export function formatBigIntCents(cents) {
  const neg = cents < 0n;
  const abs = neg ? -cents : cents;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${neg ? '-' : ''}${whole.toString()}.${frac}`;
}

export function auditQfxText(rawText) {
  const text = String(rawText ?? '');
  if (!/<OFX>/i.test(text)) {
    throw new Error('Input is missing <OFX> root tag');
  }
  const kind = /<CREDITCARDMSGSRSV1>/i.test(text) ? 'CREDITCARD' : 'BANK';
  const currency = readTag(text, 'CURDEF') || 'USD';
  const intuBid = readTag(text, 'INTU\\.BID');
  const fid = readTag(text, 'FID');
  const acctId = readTag(text, 'ACCTID');
  const maskedAcct = acctId ? `****${acctId.slice(-4)}` : null;

  const trnBlocks = text.split(/<STMTTRN>/i).slice(1);
  let credits = 0n;
  let debits = 0n;
  const seenFitIds = new Set();
  let duplicateFitIds = 0;

  for (const blk of trnBlocks) {
    const endIdx = blk.search(/<\/STMTTRN>/i);
    const body = endIdx >= 0 ? blk.slice(0, endIdx) : blk;
    const amtRaw = readTag(body, 'TRNAMT');
    if (amtRaw !== null) {
      const c = parseAmountToBigIntCents(amtRaw);
      if (c >= 0n) credits += c;
      else debits += -c;
    }
    const fitid = readTag(body, 'FITID');
    if (fitid) {
      if (seenFitIds.has(fitid)) duplicateFitIds++;
      else seenFitIds.add(fitid);
    }
  }

  const net = credits - debits;
  const ledgerRaw = readTag(text, 'BALAMT');
  const ledgerCents = ledgerRaw !== null ? parseAmountToBigIntCents(ledgerRaw) : null;
  const impliedOpening = ledgerCents !== null ? ledgerCents - net : null;

  return {
    kind,
    currency,
    intuBid,
    fid,
    maskedAcct,
    transactionCount: trnBlocks.length,
    uniqueFitIds: seenFitIds.size,
    duplicateFitIds,
    totalCredits: formatBigIntCents(credits),
    totalDebits: formatBigIntCents(debits),
    netChange: formatBigIntCents(net),
    endingLedgerBalance: ledgerCents !== null ? formatBigIntCents(ledgerCents) : null,
    impliedOpeningBalance: impliedOpening !== null ? formatBigIntCents(impliedOpening) : null
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const fileArg = process.argv[2];
  if (!fileArg) {
    console.error('Usage: node cli.mjs <statement.qfx>');
    process.exit(1);
  }
  const text = fs.readFileSync(path.resolve(fileArg), 'utf8');
  console.log(JSON.stringify(auditQfxText(text), null, 2));
}
