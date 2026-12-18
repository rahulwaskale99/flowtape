import type { Session } from './engine'
type Line = [string, string, number, number, number, unknown]
const checkout: Line[] = [
  ['GET', '/api/session', 200, 0, 224, { user: 'demo', currency: 'USD' }],
  [
    'GET',
    '/api/products',
    200,
    145,
    405,
    { items: [{ id: 'sku-01', name: 'Studio headphones', price: 129 }] },
  ],
  ['GET', '/api/cart', 200, 361, 258, { items: 1, subtotal: 129 }],
  ['POST', '/api/cart/items', 201, 634, 347, { ok: true, quantity: 2 }],
  ['GET', '/api/shipping', 200, 882, 438, { standard: 5, express: 14 }],
  ['POST', '/api/discount', 200, 1168, 296, { savings: 18 }],
  ['GET', '/api/inventory', 200, 1385, 508, { available: true, units: 12 }],
  [
    'POST',
    '/api/payments',
    502,
    1820,
    684,
    {
      error: 'gateway_timeout',
      message: 'Payment provider did not respond',
      retryable: true,
      attempt: 1,
    },
  ],
  ['POST', '/api/payments', 200, 2570, 535, { id: 'pay_demo', status: 'confirmed', amount: 245 }],
  ['POST', '/api/orders', 201, 3068, 308, { orderId: 'ord_42', total: 245 }],
  ['GET', '/api/orders/42', 200, 3300, 384, { orderId: 'ord_42', status: 'processing' }],
  ['PATCH', '/api/cart', 204, 3620, 220, null],
]
function demo(name: string, lines: Line[]): Session {
  return {
    name,
    rows: lines.map(([method, path, status, start, ms, payload], id) => ({
      method,
      path,
      status,
      start,
      ms,
      id,
      enabled: true,
      body: JSON.stringify(payload, null, 2),
    })),
    notes: [],
    skipped: 0,
  }
}
export const samples = [
  demo('Checkout flow', checkout),
  demo('AI chat', [
    ['GET', '/v1/models', 200, 0, 189, { data: [{ id: 'example-small' }] }],
    ['GET', '/v1/history', 200, 129, 490, { messages: [] }],
    ['POST', '/v1/chat', 429, 632, 346, { error: 'rate_limit', retryAfter: 1 }],
    ['POST', '/v1/chat', 200, 1978, 1321, { text: 'Welcome to FlowTape.', tokens: 5 }],
    ['PATCH', '/v1/history', 200, 3310, 213, { saved: true }],
    ['GET', '/v1/usage', 200, 3357, 342, { remaining: 491 }],
  ]),
  demo('Task board', [
    ['GET', '/teams', 200, 0, 428, [{ name: 'Studio' }]],
    ['GET', '/tasks', 200, 402, 630, [{ id: 7, title: 'Review design' }]],
    ['POST', '/tasks', 201, 1170, 363, { id: 8, title: 'Publish release' }],
    ['PATCH', '/tasks/7', 409, 1546, 310, { error: 'version_conflict' }],
    ['GET', '/tasks/7', 200, 1885, 152, { revision: 2 }],
    ['PATCH', '/tasks/7', 200, 2050, 403, { revision: 3, done: true }],
    ['DELETE', '/tasks/8', 204, 2612, 298, null],
  ]),
]
