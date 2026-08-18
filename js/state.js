// ============================================================
// Lớp dữ liệu & nghiệp vụ trung tâm (state) — lưu trong localStorage.
// Toàn bộ ứng dụng đọc/ghi dữ liệu qua các hàm trong file này.
// ============================================================
import { genId, mulberry32, pick, randInt, addDays, startOfDay } from './utils.js';

export const STORAGE_KEY = 'banhang_app_v2';

export const ORDER_STATUS = [
  { id: 'moi', label: 'Mới', badge: 'badge-blue' },
  { id: 'xac_nhan', label: 'Xác nhận', badge: 'badge-purple' },
  { id: 'dong_goi', label: 'In & đóng gói', badge: 'badge-yellow' },
  { id: 'dang_giao', label: 'Đang chuyển', badge: 'badge-yellow' },
  { id: 'hoan_thanh', label: 'Hoàn thành', badge: 'badge-green' },
  { id: 'huy', label: 'Đã hủy', badge: 'badge-red' },
];
export const ORDER_STATUS_MAP = Object.fromEntries(ORDER_STATUS.map((s) => [s.id, s]));

export const PAYMENT_TYPE = [
  { id: 'tien_mat', label: 'Tiền mặt' },
  { id: 'no', label: 'Ghi nợ toàn bộ' },
  { id: 'mot_phan', label: 'Thanh toán một phần' },
];
export const PAYMENT_TYPE_MAP = Object.fromEntries(PAYMENT_TYPE.map((p) => [p.id, p]));

let state = null;
const listeners = new Set();

function notify() {
  persist();
  listeners.forEach((fn) => fn());
}
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function getState() {
  return state;
}
function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error('Không lưu được dữ liệu vào localStorage', e);
  }
}

export function init() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      state = JSON.parse(raw);
      migrate();
      return;
    } catch (e) {
      console.warn('Dữ liệu lưu bị lỗi, tạo lại dữ liệu mẫu.', e);
    }
  }
  seedDemoData();
  persist();
}

function migrate() {
  if (!state.ui) state.ui = { storeId: 'all', period: 'thang_nay' };
}

export function resetDemoData() {
  seedDemoData();
  notify();
}

// ------------------------------------------------------------
// Cửa hàng / Danh mục
// ------------------------------------------------------------
export function listStores() { return state.stores; }
export function getStore(id) { return state.stores.find((s) => s.id === id); }
export function addStore(data) {
  const store = { id: genId('store'), name: data.name, city: data.city || '' };
  state.stores.push(store);
  notify();
  return store;
}

export function listCategories() { return state.categories; }
export function addCategory(name) {
  const cat = { id: genId('cat'), name };
  state.categories.push(cat);
  notify();
  return cat;
}

// ------------------------------------------------------------
// Sản phẩm & Kho
// ------------------------------------------------------------
export function listProducts() { return state.products; }
export function getProduct(id) { return state.products.find((p) => p.id === id); }

export function stockOf(product, storeId) {
  return (product.stockByStore && product.stockByStore[storeId]) || 0;
}
export function totalStock(product) {
  return Object.values(product.stockByStore || {}).reduce((a, b) => a + b, 0);
}
export function isLowStock(product, storeId) {
  const qty = storeId && storeId !== 'all' ? stockOf(product, storeId) : totalStock(product);
  return qty <= (product.minStock || 0);
}

export function addProduct(data) {
  const product = {
    id: genId('prod'),
    name: data.name,
    sku: data.sku || genSku(),
    unit: data.unit || 'cái',
    categoryId: data.categoryId || null,
    costPrice: Number(data.costPrice) || 0,
    price: Number(data.price) || 0,
    minStock: Number(data.minStock) || 0,
    stockByStore: data.stockByStore || {},
  };
  state.products.push(product);
  notify();
  return product;
}
export function updateProduct(id, data) {
  const p = getProduct(id);
  if (!p) return;
  Object.assign(p, {
    name: data.name ?? p.name,
    sku: data.sku ?? p.sku,
    unit: data.unit ?? p.unit,
    categoryId: data.categoryId ?? p.categoryId,
    costPrice: data.costPrice != null ? Number(data.costPrice) : p.costPrice,
    price: data.price != null ? Number(data.price) : p.price,
    minStock: data.minStock != null ? Number(data.minStock) : p.minStock,
  });
  notify();
}
export function deleteProduct(id) {
  state.products = state.products.filter((p) => p.id !== id);
  notify();
}
function genSku() {
  return 'SP' + Math.floor(10000 + Math.random() * 89999);
}

export function listInventoryTx(filters = {}) {
  let list = [...state.inventoryTx];
  if (filters.storeId && filters.storeId !== 'all') {
    list = list.filter((t) => t.storeId === filters.storeId || t.toStoreId === filters.storeId);
  }
  if (filters.productId) list = list.filter((t) => t.productId === filters.productId);
  return list.sort((a, b) => new Date(b.date) - new Date(a.date));
}

export function createInventoryTransaction(data, opts = {}) {
  const product = getProduct(data.productId);
  if (!product) throw new Error('Sản phẩm không tồn tại');
  if (!product.stockByStore) product.stockByStore = {};
  const qty = Number(data.qty) || 0;
  const tx = {
    id: genId('tx'),
    type: data.type, // nhap | xuat | dieu_chuyen | ban_hang | hoan_kho
    productId: data.productId,
    storeId: data.storeId,
    toStoreId: data.toStoreId || null,
    qty,
    note: data.note || '',
    refOrderId: data.refOrderId || null,
    date: (data.date || new Date()).toISOString ? (data.date || new Date()).toISOString() : data.date,
  };
  applyStockDelta(product, tx);
  state.inventoryTx.push(tx);
  if (!opts.silent) notify();
  return tx;
}

function applyStockDelta(product, tx) {
  const cur = (s) => product.stockByStore[s] || 0;
  if (tx.type === 'nhap' || tx.type === 'hoan_kho') {
    product.stockByStore[tx.storeId] = cur(tx.storeId) + tx.qty;
  } else if (tx.type === 'xuat' || tx.type === 'ban_hang') {
    product.stockByStore[tx.storeId] = Math.max(0, cur(tx.storeId) - tx.qty);
  } else if (tx.type === 'dieu_chuyen') {
    product.stockByStore[tx.storeId] = Math.max(0, cur(tx.storeId) - tx.qty);
    product.stockByStore[tx.toStoreId] = cur(tx.toStoreId) + tx.qty;
  }
}

// ------------------------------------------------------------
// Khách hàng & Công nợ
// ------------------------------------------------------------
export function listCustomers() { return state.customers; }
export function getCustomer(id) { return state.customers.find((c) => c.id === id); }
export function addCustomer(data) {
  const c = {
    id: genId('cust'),
    name: data.name,
    phone: data.phone || '',
    address: data.address || '',
    debtLimit: Number(data.debtLimit) || 0,
  };
  state.customers.push(c);
  notify();
  return c;
}
export function updateCustomer(id, data) {
  const c = getCustomer(id);
  if (!c) return;
  Object.assign(c, {
    name: data.name ?? c.name,
    phone: data.phone ?? c.phone,
    address: data.address ?? c.address,
    debtLimit: data.debtLimit != null ? Number(data.debtLimit) : c.debtLimit,
  });
  notify();
}
export function deleteCustomer(id) {
  state.customers = state.customers.filter((c) => c.id !== id);
  notify();
}

export function listDebtTx(customerId) {
  return state.debtTx
    .filter((t) => !customerId || t.customerId === customerId)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}
export function createDebtTransaction(data, opts = {}) {
  const tx = {
    id: genId('debt'),
    customerId: data.customerId,
    type: data.type, // ghi_no | thu_no
    amount: Number(data.amount) || 0,
    note: data.note || '',
    refOrderId: data.refOrderId || null,
    date: (data.date || new Date()).toISOString ? (data.date || new Date()).toISOString() : data.date,
  };
  state.debtTx.push(tx);
  if (!opts.silent) notify();
  return tx;
}
export function customerDebtBalance(customerId) {
  return state.debtTx
    .filter((t) => t.customerId === customerId)
    .reduce((sum, t) => sum + (t.type === 'ghi_no' ? t.amount : -t.amount), 0);
}
export function totalDebtAll() {
  return state.customers.reduce((sum, c) => sum + Math.max(0, customerDebtBalance(c.id)), 0);
}

// ------------------------------------------------------------
// Đơn hàng
// ------------------------------------------------------------
let orderSeq = null;
function nextOrderCode() {
  if (orderSeq == null) {
    orderSeq = state.orders.reduce((max, o) => Math.max(max, Number(o.code) || 0), 14770771);
  }
  orderSeq += 1;
  return String(orderSeq);
}

export function listOrders(filters = {}) {
  let list = [...state.orders];
  if (filters.storeId && filters.storeId !== 'all') list = list.filter((o) => o.storeId === filters.storeId);
  if (filters.status && filters.status !== 'all') list = list.filter((o) => o.status === filters.status);
  if (filters.customerId) list = list.filter((o) => o.customerId === filters.customerId);
  if (filters.q) {
    const q = filters.q.toLowerCase();
    list = list.filter((o) => o.code.includes(q) || (getCustomer(o.customerId)?.name || '').toLowerCase().includes(q));
  }
  return list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}
export function getOrder(id) { return state.orders.find((o) => o.id === id); }

export function createOrder(data, opts = {}) {
  const items = (data.items || []).map((it) => ({
    productId: it.productId,
    qty: Number(it.qty),
    price: Number(it.price),
  })).filter((it) => it.qty > 0);
  if (!items.length) throw new Error('Đơn hàng cần ít nhất 1 sản phẩm');

  const subtotal = items.reduce((s, it) => s + it.qty * it.price, 0);
  const discount = Number(data.discount) || 0;
  const total = Math.max(0, subtotal - discount);
  const paymentType = data.paymentType || 'tien_mat';
  let paidAmount = 0;
  if (paymentType === 'tien_mat') paidAmount = total;
  else if (paymentType === 'no') paidAmount = 0;
  else paidAmount = Math.min(total, Math.max(0, Number(data.paidAmount) || 0));
  const debtAmount = total - paidAmount;

  const date = data.date || new Date();
  const order = {
    id: genId('order'),
    code: data.code || nextOrderCode(),
    storeId: data.storeId,
    customerId: data.customerId || null,
    items,
    subtotal,
    discount,
    total,
    paymentType,
    paidAmount,
    status: data.status || 'moi',
    note: data.note || '',
    createdAt: date.toISOString ? date.toISOString() : date,
  };
  state.orders.push(order);

  items.forEach((it) => {
    createInventoryTransaction({
      type: 'ban_hang', productId: it.productId, storeId: order.storeId,
      qty: it.qty, note: `Bán hàng - đơn ${order.code}`, refOrderId: order.id, date,
    }, { silent: true });
  });

  if (debtAmount > 0 && order.customerId) {
    createDebtTransaction({
      customerId: order.customerId, type: 'ghi_no', amount: debtAmount,
      note: `Ghi nợ đơn hàng ${order.code}`, refOrderId: order.id, date,
    }, { silent: true });
  }

  if (!opts.silent) notify();
  return order;
}

export function updateOrderStatus(orderId, status) {
  const order = getOrder(orderId);
  if (!order || order.status === status) return;
  const wasCancelled = order.status === 'huy';
  const nowCancelled = status === 'huy';

  if (nowCancelled && !wasCancelled) {
    order.items.forEach((it) => {
      createInventoryTransaction({
        type: 'hoan_kho', productId: it.productId, storeId: order.storeId, qty: it.qty,
        note: `Hoàn kho do hủy đơn ${order.code}`, refOrderId: order.id,
      }, { silent: true });
    });
    const debt = order.total - order.paidAmount;
    if (debt > 0 && order.customerId) {
      createDebtTransaction({
        customerId: order.customerId, type: 'thu_no', amount: debt,
        note: `Xóa công nợ do hủy đơn ${order.code}`, refOrderId: order.id,
      }, { silent: true });
    }
  } else if (!nowCancelled && wasCancelled) {
    order.items.forEach((it) => {
      createInventoryTransaction({
        type: 'ban_hang', productId: it.productId, storeId: order.storeId, qty: it.qty,
        note: `Khôi phục đơn ${order.code}`, refOrderId: order.id,
      }, { silent: true });
    });
    const debt = order.total - order.paidAmount;
    if (debt > 0 && order.customerId) {
      createDebtTransaction({
        customerId: order.customerId, type: 'ghi_no', amount: debt,
        note: `Khôi phục công nợ đơn ${order.code}`, refOrderId: order.id,
      }, { silent: true });
    }
  }
  order.status = status;
  notify();
}

// ------------------------------------------------------------
// Báo cáo / thống kê
// ------------------------------------------------------------
function ordersInRange(from, to, storeId) {
  return state.orders.filter((o) => {
    if (o.status === 'huy') return false;
    const d = new Date(o.createdAt);
    if (d < from || d > to) return false;
    if (storeId && storeId !== 'all' && o.storeId !== storeId) return false;
    return true;
  });
}
export function periodRange(period) {
  const now = new Date();
  if (period === 'hom_nay') return [startOfDay(now), now];
  if (period === '7_ngay') return [startOfDay(addDays(now, -6)), now];
  if (period === 'thang_truoc') {
    const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const last = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
    return [first, last];
  }
  // mặc định: tháng này
  return [new Date(now.getFullYear(), now.getMonth(), 1), now];
}

export function revenueTotal(from, to, storeId) {
  return ordersInRange(from, to, storeId).reduce((s, o) => s + o.total, 0);
}
export function profitTotal(from, to, storeId) {
  return ordersInRange(from, to, storeId).reduce((s, o) => {
    const cost = o.items.reduce((c, it) => c + it.qty * (getProduct(it.productId)?.costPrice || 0), 0);
    return s + (o.total - cost);
  }, 0);
}
export function productsSoldTotal(from, to, storeId) {
  return ordersInRange(from, to, storeId).reduce((s, o) => s + o.items.reduce((n, it) => n + it.qty, 0), 0);
}

export function revenueSeries(days, storeId) {
  const now = new Date();
  const points = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = startOfDay(addDays(now, -i));
    const next = addDays(day, 1);
    const val = revenueTotal(day, next, storeId);
    points.push({ label: day, value: val });
  }
  return points;
}

export function revenueByStore(from, to) {
  return state.stores.map((s) => ({ store: s, value: revenueTotal(from, to, s.id) }));
}
export function profitByStore(from, to) {
  return state.stores.map((s) => ({ store: s, value: profitTotal(from, to, s.id) }));
}

export function ordersStatusCounts(storeId) {
  const counts = Object.fromEntries(ORDER_STATUS.map((s) => [s.id, 0]));
  state.orders.forEach((o) => {
    if (storeId && storeId !== 'all' && o.storeId !== storeId) return;
    counts[o.status] = (counts[o.status] || 0) + 1;
  });
  return counts;
}

export function topProducts(from, to, storeId, limit = 5) {
  const map = new Map();
  ordersInRange(from, to, storeId).forEach((o) => {
    o.items.forEach((it) => {
      const cur = map.get(it.productId) || { qty: 0, revenue: 0 };
      cur.qty += it.qty;
      cur.revenue += it.qty * it.price;
      map.set(it.productId, cur);
    });
  });
  return [...map.entries()]
    .map(([productId, v]) => ({ product: getProduct(productId), ...v }))
    .filter((r) => r.product)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);
}

export function lowStockProducts(storeId) {
  return state.products.filter((p) => isLowStock(p, storeId));
}

// ------------------------------------------------------------
// UI state (bộ lọc đang chọn) — vẫn lưu cùng localStorage cho tiện
// ------------------------------------------------------------
export function getUi() { return state.ui; }
export function setUi(patch) {
  Object.assign(state.ui, patch);
  notify();
}

// ============================================================
// Sinh dữ liệu mẫu
// ============================================================
function seedDemoData() {
  const rng = mulberry32(20260818);
  const stores = [
    { id: 'store_hcm', name: 'Việt Phát Store - Hồ Chí Minh', city: 'TP. Hồ Chí Minh' },
    { id: 'store_ct', name: 'Việt Phát Store - Cần Thơ', city: 'Cần Thơ' },
    { id: 'store_vl', name: 'Việt Phát Store - Vĩnh Long', city: 'Vĩnh Long' },
    { id: 'store_hn', name: 'Việt Phát Store - Gia Lâm, Hà Nội', city: 'Hà Nội' },
  ];

  const categories = [
    { id: 'cat_douong', name: 'Đồ uống' },
    { id: 'cat_thucpham', name: 'Thực phẩm khô' },
    { id: 'cat_banhkeo', name: 'Bánh kẹo' },
    { id: 'cat_giadung', name: 'Gia dụng' },
    { id: 'cat_mypham', name: 'Mỹ phẩm & CSCN' },
    { id: 'cat_vpp', name: 'Văn phòng phẩm' },
  ];

  const productDefs = [
    ['Nước suối Lavie 500ml', 'cat_douong', 'chai', 4000, 6000],
    ['Trà xanh không độ 500ml', 'cat_douong', 'chai', 7000, 10000],
    ['Coca-Cola lon 330ml', 'cat_douong', 'lon', 6500, 9000],
    ['Cà phê hòa tan G7 hộp 21 gói', 'cat_douong', 'hộp', 38000, 52000],
    ['Sữa tươi Vinamilk 1L', 'cat_douong', 'hộp', 28000, 34000],
    ['Gạo ST25 túi 5kg', 'cat_thucpham', 'túi', 130000, 155000],
    ['Mì Hảo Hảo tôm chua cay', 'cat_thucpham', 'gói', 3200, 4500],
    ['Dầu ăn Neptune 1L', 'cat_thucpham', 'chai', 42000, 49000],
    ['Nước mắm Nam Ngư 500ml', 'cat_thucpham', 'chai', 24000, 29000],
    ['Đường trắng Biên Hòa 1kg', 'cat_thucpham', 'túi', 22000, 27000],
    ['Bánh Oreo hộp 133g', 'cat_banhkeo', 'hộp', 15000, 21000],
    ['Kẹo Alpenliebe gói', 'cat_banhkeo', 'gói', 8000, 12000],
    ['Snack Oishi các vị', 'cat_banhkeo', 'gói', 5000, 7500],
    ['Nước giặt Omo 3.7kg', 'cat_giadung', 'túi', 145000, 169000],
    ['Nước rửa chén Sunlight 750ml', 'cat_giadung', 'chai', 18000, 23000],
    ['Bột giặt Ariel 3kg', 'cat_giadung', 'túi', 98000, 115000],
    ['Giấy vệ sinh Pulppy 10 cuộn', 'cat_giadung', 'lốc', 46000, 55000],
    ['Sữa rửa mặt Simple 100ml', 'cat_mypham', 'tuýp', 55000, 72000],
    ['Dầu gội Clear 650ml', 'cat_mypham', 'chai', 65000, 79000],
    ['Kem đánh răng P/S 200g', 'cat_mypham', 'tuýp', 16000, 21000],
    ['Sổ tay lò xo A5', 'cat_vpp', 'cuốn', 8000, 13000],
    ['Bút bi Thiên Long TL-027', 'cat_vpp', 'cây', 2500, 4000],
    ['Giấy in A4 Double A ram 500 tờ', 'cat_vpp', 'ram', 68000, 82000],
    ['Bút xóa kéo', 'cat_vpp', 'cây', 9000, 14000],
  ];
  const products = productDefs.map(([name, categoryId, unit, costPrice, price], i) => ({
    id: `prod_${i + 1}`,
    name, categoryId, unit, costPrice, price,
    sku: `SP${1000 + i}`,
    minStock: randInt(rng, 8, 20),
    stockByStore: {},
  }));

  const customerDefs = [
    ['Nguyễn Văn Giáp', '0901 234 567', 'Q.1, TP. Hồ Chí Minh'],
    ['Trần Thị Mai', '0912 345 678', 'Q.7, TP. Hồ Chí Minh'],
    ['Lê Hoàng Nam', '0987 654 321', 'Ninh Kiều, Cần Thơ'],
    ['Phạm Thu Hà', '0977 111 222', 'Long Hồ, Vĩnh Long'],
    ['Đỗ Minh Tuấn', '0966 888 999', 'Gia Lâm, Hà Nội'],
    ['Vũ Thị Ngọc', '0933 222 111', 'Q.3, TP. Hồ Chí Minh'],
    ['Bùi Văn Sơn', '0944 555 666', 'Cái Răng, Cần Thơ'],
    ['Hoàng Thị Lan', '0955 777 888', 'Bình Thạnh, TP. Hồ Chí Minh'],
    ['Ngô Đức Anh', '0922 333 444', 'Long An'],
    ['Trịnh Thị Thu', '0911 666 555', 'Đống Đa, Hà Nội'],
    ['Khách lẻ', '', ''],
  ];
  const customers = customerDefs.map((c, i) => ({
    id: i === customerDefs.length - 1 ? 'cust_le' : `cust_${i + 1}`,
    name: c[0], phone: c[1], address: c[2], debtLimit: c[0] === 'Khách lẻ' ? 0 : randInt(rng, 3, 15) * 1000000,
  }));

  state = {
    stores, categories, products, customers,
    orders: [], inventoryTx: [], debtTx: [],
    ui: { storeId: 'all', period: 'thang_nay' },
  };
  orderSeq = 14770771;

  const now = new Date();
  const seedStart = addDays(now, -55);

  // Nhập kho ban đầu cho từng sản phẩm ở từng cửa hàng
  products.forEach((p) => {
    stores.forEach((s) => {
      createInventoryTransaction({
        type: 'nhap', productId: p.id, storeId: s.id,
        qty: randInt(rng, 60, 160), note: 'Nhập kho ban đầu', date: seedStart,
      }, { silent: true });
    });
  });

  // Sinh đơn hàng rải rác trong ~55 ngày qua
  const statusPool = ['hoan_thanh', 'hoan_thanh', 'hoan_thanh', 'hoan_thanh', 'dang_giao', 'dong_goi', 'xac_nhan', 'moi', 'huy'];
  const totalOrders = 96;
  for (let i = 0; i < totalOrders; i++) {
    const dayOffset = -Math.floor(rng() * 55);
    const date = addDays(now, dayOffset);
    date.setHours(randInt(rng, 8, 20), randInt(rng, 0, 59), 0, 0);
    const store = pick(rng, stores);
    const customer = rng() < 0.15 ? customers.find((c) => c.id === 'cust_le') : pick(rng, customers);
    const itemCount = randInt(rng, 1, 4);
    const items = [];
    const usedIds = new Set();
    for (let n = 0; n < itemCount; n++) {
      const prod = pick(rng, products);
      if (usedIds.has(prod.id)) continue;
      usedIds.add(prod.id);
      const stockNow = stockOf(prod, store.id);
      const qty = Math.min(stockNow, randInt(rng, 1, 6));
      if (qty <= 0) continue;
      items.push({ productId: prod.id, qty, price: prod.price });
    }
    if (!items.length) continue;

    const paymentRoll = rng();
    const paymentType = paymentRoll < 0.55 ? 'tien_mat' : paymentRoll < 0.8 ? 'no' : 'mot_phan';
    const subtotal = items.reduce((s, it) => s + it.qty * it.price, 0);
    let status = dayOffset < -3 ? pick(rng, statusPool) : pick(rng, ['moi', 'xac_nhan', 'dong_goi', 'dang_giao']);
    let paidAmount;
    if (paymentType === 'tien_mat') paidAmount = subtotal;
    else if (paymentType === 'no') paidAmount = 0;
    else paidAmount = Math.round(subtotal * (0.3 + rng() * 0.4) / 1000) * 1000;

    createOrder({
      storeId: store.id, customerId: customer.id, items,
      paymentType, paidAmount, status, date,
      note: rng() < 0.2 ? 'Giao trước 5h chiều' : '',
    }, { silent: true });
  }

  // Một số khách thanh toán bớt công nợ sau đó
  customers.forEach((c) => {
    if (c.id === 'cust_le') return;
    const balance = customerDebtBalance(c.id);
    if (balance > 0 && rng() < 0.5) {
      const amount = Math.round((balance * (0.2 + rng() * 0.5)) / 1000) * 1000;
      if (amount > 0) {
        createDebtTransaction({
          customerId: c.id, type: 'thu_no', amount,
          note: 'Khách thanh toán bớt công nợ', date: addDays(now, -randInt(rng, 0, 10)),
        }, { silent: true });
      }
    }
  });
}
