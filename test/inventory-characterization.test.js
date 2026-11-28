'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('checkout accepts a quantity equal to sellable stock', function () {
  const products = [{ id: 1, name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
});

test('cancelling an order restores physical stock and keeps reservations intact', function () {
  const db = {
    products: [{ id: 1, name: 'Byadgi Chilli Powder', stock: 3, reserved: 3 }],
    orders: [{ id: 1007, status: 'pending', items: [{ id: 1, qty: 1 }], paymentMode: 'cash', total: 0 }]
  };

  const result = orders.cancel(db, 1007, 'Ticket characterization');

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(db.products[0].stock, 4);
  assert.equal(db.products[0].reserved, 3);
  assert.equal(inventory.getSellableStock(db.products[0]), 1);
});
