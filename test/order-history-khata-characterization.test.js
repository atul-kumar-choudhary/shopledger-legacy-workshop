'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

function orderFixture() {
  return {
    orders: [
      { id: 1001, date: '28/12/2021' },
      { id: 1002, date: '05/01/2022' },
      { id: 1003, date: '14/01/2022' },
      { id: 1004, date: '30/01/2022' },
      { id: 1005, date: '02/02/2022' },
      { id: 1006, date: '18/02/2022' },
      { id: 1007, date: '04/03/2022' },
      { id: 1008, date: '15/03/2022' }
    ]
  };
}

test('order history sorts newest calendar date first', function () {
  const result = orders.list(orderFixture(), { status: 'all' });

  assert.deepEqual(result.map(function (order) { return order.id; }), [
    1008, 1007, 1006, 1005, 1004, 1003, 1002, 1001
  ]);
});

test('date range returns only orders within the inclusive calendar dates', function () {
  const result = orders.list(orderFixture(), {
    from: '2022-02-01',
    to: '2022-02-28'
  });

  assert.deepEqual(result.map(function (order) { return order.id; }), [1006, 1005]);
});

test('string settlement amounts are added numerically to the Khata balance', function () {
  const db = {
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200
    }],
    settlements: [],
    nextSettlementId: 505
  };

  const result = ledger.recordSettlement(db, 1, '500', 'cash', 'Ticket fixture');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});
