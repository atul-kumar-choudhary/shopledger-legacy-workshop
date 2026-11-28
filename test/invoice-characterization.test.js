'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');
const reports = require('../lib/reports');

test('CURRENT BEHAVIOUR: order pricing uses the HSN slab and taxes the discounted line', function () {
  const items = [{ id: 1, name: 'Rice', hsn: '1006', price: 500, qty: 1 }];

  const totals = pricing.computeTotals(items, 'SAVE10');

  assert.equal(totals.subtotal, 500);
  assert.equal(totals.discount, 50);
  assert.equal(totals.tax, 22.5);
  assert.equal(totals.cgst, 11.25);
  assert.equal(totals.sgst, 11.25);
  assert.equal(totals.total, 472.5);
  assert.deepEqual(
    { gstPercent: totals.lines[0].gstPercent, taxable: totals.lines[0].taxable, tax: totals.lines[0].tax },
    { gstPercent: 5, taxable: 450, tax: 22.5 }
  );
});

test('invoice totals and GST breakdown match order pricing', function () {
  const items = [{ id: 1, name: 'Rice', sku: 'R-1', hsn: '1006', price: 640, qty: 1 }];
  const orderTotals = pricing.computeTotals(items, 'SAVE10');
  const invoiceFigures = invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' });

  assert.deepEqual(
    {
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total
    },
    {
      subtotal: orderTotals.subtotal,
      discount: orderTotals.discount,
      tax: orderTotals.tax,
      cgst: orderTotals.cgst,
      sgst: orderTotals.sgst,
      total: orderTotals.total
    }
  );
  assert.deepEqual(
    { gstPercent: invoiceFigures.rows[0].gstPercent, lineTax: invoiceFigures.rows[0].lineTax },
    { gstPercent: orderTotals.lines[0].gstPercent, lineTax: orderTotals.lines[0].tax }
  );
});

test('invoice resolves the HSN slab when the item has no gstRate', function () {
  const figures = invoice.computeInvoiceFigures({
    items: [{ name: 'Rice', sku: 'R-1', hsn: '1006', price: 100, qty: 1 }],
    coupon: ''
  });

  assert.equal(figures.subtotal, 100);
  assert.equal(figures.rows[0].gstPercent, 5);
  assert.equal(figures.tax, 5);
  assert.equal(figures.cgst, 2.5);
  assert.equal(figures.sgst, 2.5);
  assert.equal(figures.total, 105);
});

test('invoice applies the capped coupon discount before GST', function () {
  const figures = invoice.computeInvoiceFigures({
    items: [{ name: 'Rice', hsn: '1006', price: 2000, qty: 1 }],
    coupon: 'SAVE10'
  });

  assert.equal(figures.tax, 92.5);
  assert.equal(figures.discount, 150);
  assert.equal(figures.total, 1942.5);
});

test('GST reconciliation matches invoice and order-ledger figures', function () {
  const items = [{ id: 1, name: 'Rice', sku: 'R-1', hsn: '1006', price: 500, qty: 1 }];
  const totals = pricing.computeTotals(items, 'SAVE10');
  const db = {
    orders: [{
      id: 1001,
      date: '01/01/2026',
      customer: 'Walk-in',
      status: 'completed',
      items: items,
      coupon: 'SAVE10',
      subtotal: totals.subtotal,
      discount: totals.discount,
      tax: totals.tax,
      total: totals.total
    }]
  };

  const reconciliation = reports.getGstReconciliation(db);

  assert.equal(reconciliation.totalChecked, 1);
  assert.equal(reconciliation.mismatchCount, 0);
  assert.equal(reconciliation.totalDelta, 0);
  assert.equal(reconciliation.rows[0].ledgerTax, 22.5);
  assert.equal(reconciliation.rows[0].invoiceTax, 22.5);
  assert.equal(reconciliation.rows[0].ledgerTotal, 472.5);
  assert.equal(reconciliation.rows[0].invoiceTotal, 472.5);
  assert.equal(reconciliation.rows[0].delta, 0);
  assert.equal(reconciliation.rows[0].matched, true);
});
