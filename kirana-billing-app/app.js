/**
 * Kirana Billing & Inventory Web App
 * ----------------------------------
 * Lightweight, fast, browser-stored (localStorage) POS & inventory system
 * customized for Indian Kirana & General Stores.
 * Includes Indian Mobile validation, WhatsApp digital bills (wa.me), and
 * client-side PDF generation with Web Share API and automatic download fallback.
 */

// ============================================================================
// 1. DEFAULT DATA & STORAGE KEYS
// ============================================================================
const STORAGE_KEYS = {
  PRODUCTS: 'kirana_products_v1',
  BILLS: 'kirana_bills_v1',
  SETTINGS: 'kirana_settings_v1',
  NEXT_BILL_NUM: 'kirana_next_bill_num_v1'
};

// Seed sample Indian Kirana items for immediate out-of-the-box testing
const SAMPLE_PRODUCTS = [
  { id: 'p1', name: 'Aashirvaad Shudh Chakki Atta (5kg)', category: 'Grains & Pulses', price: 235, stock: 12, unit: 'packet', minStock: 5 },
  { id: 'p2', name: 'Amul Taaza Milk (500ml)', category: 'Dairy & Bakery', price: 27, stock: 4, unit: 'packet', minStock: 6 }, // low stock
  { id: 'p3', name: 'Tata Salt Vacuum Evaporated (1kg)', category: 'Spices & Salt', price: 28, stock: 30, unit: 'packet', minStock: 10 },
  { id: 'p4', name: 'Madhur Pure Sugar (1kg)', category: 'Grains & Pulses', price: 46, stock: 3, unit: 'kg', minStock: 8 }, // low stock
  { id: 'p5', name: 'Fortune Sunlite Sunflower Oil (1L)', category: 'Oils & Ghee', price: 135, stock: 15, unit: 'packet', minStock: 5 },
  { id: 'p6', name: 'Unpolished Toor Dal (1kg)', category: 'Grains & Pulses', price: 160, stock: 18, unit: 'kg', minStock: 5 },
  { id: 'p7', name: 'Maggi 2-Minute Masala Noodles (70g)', category: 'Snacks & Biscuits', price: 14, stock: 48, unit: 'packet', minStock: 12 },
  { id: 'p8', name: 'Parle-G Gold Glucose Biscuits (100g)', category: 'Snacks & Biscuits', price: 10, stock: 40, unit: 'packet', minStock: 10 },
  { id: 'p9', name: 'Red Label Tea (250g)', category: 'Beverages', price: 120, stock: 9, unit: 'box', minStock: 4 },
  { id: 'p10', name: 'Surf Excel Quick Wash Detergent (1kg)', category: 'Personal & Home Care', price: 145, stock: 7, unit: 'packet', minStock: 3 }
];

const DEFAULT_SETTINGS = {
  shopName: 'Shree Ganesh Kirana & General Store',
  phone: '+91 98765 43210',
  address: 'Shop No. 4, Main Market Road, Near Gandhi Chowk',
  gstin: '',
  footerMessage: 'धन्यवाद! फिर मिलेंगे। (Thank you! Visit again)',
  enableGstByDefault: false,
  defaultGstRate: 5
};

// ============================================================================
// 2. STATE MANAGEMENT
// ============================================================================
const AppState = {
  products: [],
  cart: [], // items currently in the active bill: { id, name, price, unit, qty, total }
  bills: [],
  settings: { ...DEFAULT_SETTINGS },
  nextBillNo: 1001,
  activeTab: 'billing',
  inventoryFilter: 'all', // 'all' or 'low-stock'
  selectedSearchIndex: -1,
  lastSavedBill: null // tracks recently saved bill for post-save modal & WhatsApp actions
};

// ============================================================================
// 3. INITIALIZATION & LOCAL STORAGE HELPERS
// ============================================================================
function loadDataFromStorage() {
  // Load products
  const storedProds = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
  if (storedProds) {
    try {
      AppState.products = JSON.parse(storedProds);
    } catch (e) {
      console.error('Failed to parse products from storage', e);
      AppState.products = [...SAMPLE_PRODUCTS];
    }
  } else {
    AppState.products = [...SAMPLE_PRODUCTS];
    saveProductsToStorage();
  }

  // Load bills
  const storedBills = localStorage.getItem(STORAGE_KEYS.BILLS);
  if (storedBills) {
    try {
      AppState.bills = JSON.parse(storedBills);
    } catch (e) {
      AppState.bills = [];
    }
  } else {
    AppState.bills = [];
  }

  // Load settings
  const storedSettings = localStorage.getItem(STORAGE_KEYS.SETTINGS);
  if (storedSettings) {
    try {
      AppState.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(storedSettings) };
    } catch (e) {
      AppState.settings = { ...DEFAULT_SETTINGS };
    }
  }

  // Load next bill number
  const storedBillNo = localStorage.getItem(STORAGE_KEYS.NEXT_BILL_NUM);
  if (storedBillNo) {
    AppState.nextBillNo = parseInt(storedBillNo, 10) || 1001;
  } else {
    AppState.nextBillNo = 1001;
  }
}

function saveProductsToStorage() {
  localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(AppState.products));
  updateLowStockBadges();
}

function saveBillsToStorage() {
  localStorage.setItem(STORAGE_KEYS.BILLS, JSON.stringify(AppState.bills));
  localStorage.setItem(STORAGE_KEYS.NEXT_BILL_NUM, AppState.nextBillNo.toString());
}

function saveSettingsToStorage() {
  localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(AppState.settings));
}

// ============================================================================
// 4. INDIAN MOBILE NUMBER VALIDATION & FORMATTING
// ============================================================================
/**
 * Validates and normalizes Indian mobile numbers.
 * - Accepts 10 digits starting with 6, 7, 8, or 9
 * - Handles prefixes (+91, 91, 0) and formatting (spaces, dashes)
 * - Returns clean 10-digit string and formatted +91 display
 */
function validateIndianMobile(rawInput) {
  if (!rawInput || !rawInput.trim()) {
    return { isValid: true, isEmpty: true, mobile: '', formatted: '' };
  }

  // Strip all non-digit characters
  let digits = rawInput.replace(/\D/g, '');

  // Strip country code if present (12 digits starting with 91)
  if (digits.startsWith('91') && digits.length === 12) {
    digits = digits.slice(2);
  }
  // Strip leading 0 if present (11 digits starting with 0)
  else if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }

  // Must be exactly 10 digits
  if (digits.length !== 10) {
    return {
      isValid: false,
      isEmpty: false,
      mobile: digits,
      error: `Mobile number must be exactly 10 digits (entered ${digits.length})`
    };
  }

  // Must start with 6, 7, 8, or 9
  if (!/^[6-9]/.test(digits)) {
    return {
      isValid: false,
      isEmpty: false,
      mobile: digits,
      error: 'Indian mobile numbers must start with 6, 7, 8, or 9'
    };
  }

  return {
    isValid: true,
    isEmpty: false,
    mobile: digits,
    formatted: `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`
  };
}

// Real-time UI validation feedback for mobile inputs
function updateMobileValidationUI(inputEl, statusEl) {
  const result = validateIndianMobile(inputEl.value);

  if (result.isEmpty) {
    statusEl.classList.add('hidden');
    statusEl.textContent = '';
    statusEl.className = 'input-status-msg hidden';
    return;
  }

  if (result.isValid) {
    statusEl.textContent = `✓ Valid Indian Number (${result.formatted})`;
    statusEl.className = 'input-status-msg valid';
    statusEl.classList.remove('hidden');
  } else {
    statusEl.textContent = `⚠️ ${result.error}`;
    statusEl.className = 'input-status-msg error';
    statusEl.classList.remove('hidden');
  }
}

// ============================================================================
// 5. DOM ELEMENTS CACHE
// ============================================================================
const DOM = {
  // Navigation
  navButtons: document.querySelectorAll('.nav-btn'),
  tabs: document.querySelectorAll('.tab-content'),
  headerShopName: document.getElementById('headerShopName'),
  lowStockBadge: document.getElementById('lowStockBadge'),

  // Billing Tab
  productSearchInput: document.getElementById('productSearchInput'),
  clearSearchBtn: document.getElementById('clearSearchBtn'),
  searchResultsDropdown: document.getElementById('searchResultsDropdown'),
  quickChipsContainer: document.getElementById('quickChipsContainer'),
  cartTableBody: document.getElementById('cartTableBody'),
  cartItemCount: document.getElementById('cartItemCount'),
  emptyCartMessage: document.getElementById('emptyCartMessage'),
  clearCartBtn: document.getElementById('clearCartBtn'),
  nextBillNo: document.getElementById('nextBillNo'),
  currentDateDisplay: document.getElementById('currentDateDisplay'),

  // Customer Inputs
  custNameInput: document.getElementById('custNameInput'),
  custMobileInput: document.getElementById('custMobileInput'),
  custMobileStatus: document.getElementById('custMobileStatus'),

  // Calculation & Checkout Summary
  summaryTotalQty: document.getElementById('summaryTotalQty'),
  summarySubtotal: document.getElementById('summarySubtotal'),
  enableGstToggle: document.getElementById('enableGstToggle'),
  gstRateSelect: document.getElementById('gstRateSelect'),
  gstAmountRow: document.getElementById('gstAmountRow'),
  summaryGstRate: document.getElementById('summaryGstRate'),
  summaryGstAmount: document.getElementById('summaryGstAmount'),
  summaryGrandTotal: document.getElementById('summaryGrandTotal'),
  cashReceivedInput: document.getElementById('cashReceivedInput'),
  quickCashChips: document.querySelectorAll('.cash-chip'),
  changeDueAmount: document.getElementById('changeDueAmount'),

  // Checkout Actions
  saveAndWhatsappBtn: document.getElementById('saveAndWhatsappBtn'),
  saveAndPrintBtn: document.getElementById('saveAndPrintBtn'),
  saveAndSharePdfBtn: document.getElementById('saveAndSharePdfBtn'),
  saveOnlyBtn: document.getElementById('saveOnlyBtn'),

  // Post-Save Modal (WhatsApp & Sharing)
  postSaveModal: document.getElementById('postSaveModal'),
  postSaveBillNo: document.getElementById('postSaveBillNo'),
  postSaveGrandTotal: document.getElementById('postSaveGrandTotal'),
  postSaveCustomerDisplay: document.getElementById('postSaveCustomerDisplay'),
  postSaveMobileSection: document.getElementById('postSaveMobileSection'),
  postSaveMobileInput: document.getElementById('postSaveMobileInput'),
  postSaveMobileStatus: document.getElementById('postSaveMobileStatus'),
  modalWhatsappBtn: document.getElementById('modalWhatsappBtn'),
  modalSharePdfBtn: document.getElementById('modalSharePdfBtn'),
  modalPrintBtn: document.getElementById('modalPrintBtn'),
  modalNextBillBtn: document.getElementById('modalNextBillBtn'),
  closePostSaveBtn: document.getElementById('closePostSaveBtn'),

  // Inventory Tab
  inventorySearchInput: document.getElementById('inventorySearchInput'),
  filterLowStockBtn: document.getElementById('filterLowStockBtn'),
  showAllStockBtn: document.getElementById('showAllStockBtn'),
  filterLowStockCount: document.getElementById('filterLowStockCount'),
  lowStockAlertBanner: document.getElementById('lowStockAlertBanner'),
  openAddProductModalBtn: document.getElementById('openAddProductModalBtn'),
  inventoryTableBody: document.getElementById('inventoryTableBody'),
  emptyInventoryMessage: document.getElementById('emptyInventoryMessage'),

  // Product Modal
  productModal: document.getElementById('productModal'),
  productModalTitle: document.getElementById('productModalTitle'),
  closeProductModalBtn: document.getElementById('closeProductModalBtn'),
  cancelProductBtn: document.getElementById('cancelProductBtn'),
  productForm: document.getElementById('productForm'),
  editProductId: document.getElementById('editProductId'),
  prodName: document.getElementById('prodName'),
  prodCategory: document.getElementById('prodCategory'),
  prodUnit: document.getElementById('prodUnit'),
  prodPrice: document.getElementById('prodPrice'),
  prodStock: document.getElementById('prodStock'),
  prodMinStock: document.getElementById('prodMinStock'),

  // Reports Tab
  reportTodaySales: document.getElementById('reportTodaySales'),
  reportTodayBillsCount: document.getElementById('reportTodayBillsCount'),
  reportTotalBills: document.getElementById('reportTotalBills'),
  reportLowStockCount: document.getElementById('reportLowStockCount'),
  reportTotalProducts: document.getElementById('reportTotalProducts'),
  billSearchInput: document.getElementById('billSearchInput'),
  pastBillsTableBody: document.getElementById('pastBillsTableBody'),
  emptyBillsMessage: document.getElementById('emptyBillsMessage'),

  // View Bill Modal
  viewBillModal: document.getElementById('viewBillModal'),
  viewBillTitle: document.getElementById('viewBillTitle'),
  viewBillContent: document.getElementById('viewBillContent'),
  viewBillWhatsappBtn: document.getElementById('viewBillWhatsappBtn'),
  viewBillSharePdfBtn: document.getElementById('viewBillSharePdfBtn'),
  closeViewBillBtn: document.getElementById('closeViewBillBtn'),
  closeViewBillBtn2: document.getElementById('closeViewBillBtn2'),
  reprintBillBtn: document.getElementById('reprintBillBtn'),

  // Toast Notification
  toastNotification: document.getElementById('toastNotification'),

  // Settings Tab
  shopSettingsForm: document.getElementById('shopSettingsForm'),
  settingShopName: document.getElementById('settingShopName'),
  settingPhone: document.getElementById('settingPhone'),
  settingGstin: document.getElementById('settingGstin'),
  settingAddress: document.getElementById('settingAddress'),
  settingBillFooter: document.getElementById('settingBillFooter'),
  exportDataBtn: document.getElementById('exportDataBtn'),
  resetSampleDataBtn: document.getElementById('resetSampleDataBtn'),

  // Print Elements
  printShopName: document.getElementById('printShopName'),
  printShopAddress: document.getElementById('printShopAddress'),
  printShopPhone: document.getElementById('printShopPhone'),
  printGstinLine: document.getElementById('printGstinLine'),
  printGstin: document.getElementById('printGstin'),
  printBillNo: document.getElementById('printBillNo'),
  printBillDate: document.getElementById('printBillDate'),
  printCustomerRow: document.getElementById('printCustomerRow'),
  printCustomerName: document.getElementById('printCustomerName'),
  printCustomerPhone: document.getElementById('printCustomerPhone'),
  printReceiptItemsBody: document.getElementById('printReceiptItemsBody'),
  printTotalItems: document.getElementById('printTotalItems'),
  printSubtotal: document.getElementById('printSubtotal'),
  printGstRow: document.getElementById('printGstRow'),
  printGstRate: document.getElementById('printGstRate'),
  printGstAmount: document.getElementById('printGstAmount'),
  printGrandTotal: document.getElementById('printGrandTotal'),
  printFooterMessage: document.getElementById('printFooterMessage')
};

// ============================================================================
// 6. NAVIGATION & TAB SWITCHING
// ============================================================================
function switchTab(tabId) {
  AppState.activeTab = tabId;
  DOM.navButtons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  DOM.tabs.forEach(tab => {
    tab.classList.toggle('active', tab.id === `${tabId}Tab`);
  });

  if (tabId === 'billing') {
    renderBillingTab();
    DOM.productSearchInput.focus();
  } else if (tabId === 'inventory') {
    renderInventoryTable();
  } else if (tabId === 'reports') {
    renderReports();
  } else if (tabId === 'settings') {
    populateSettingsForm();
  }
}

// Toast notification display helper
function showToast(message, type = 'info', durationMs = 4500) {
  if (!DOM.toastNotification) return;
  DOM.toastNotification.textContent = message;
  DOM.toastNotification.classList.remove('hidden');
  setTimeout(() => {
    DOM.toastNotification.classList.add('hidden');
  }, durationMs);
}

// ============================================================================
// 7. 5-SECOND FAST BILLING LOGIC
// ============================================================================
function renderBillingTab() {
  DOM.headerShopName.textContent = AppState.settings.shopName;
  DOM.nextBillNo.textContent = `#${AppState.nextBillNo}`;

  // Format Indian localized date
  const now = new Date();
  DOM.currentDateDisplay.textContent = now.toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric'
  });

  renderQuickChips();
  renderCart();
}

// Render quick-add chips for fast Kirana counter service
function renderQuickChips() {
  DOM.quickChipsContainer.innerHTML = '';
  // Show up to 8 available items
  const quickItems = AppState.products.slice(0, 8);
  quickItems.forEach(prod => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip-btn';
    chip.innerHTML = `<span>${escapeHtml(prod.name.split('(')[0].trim())}</span> <span class="chip-price">₹${prod.price}</span>`;
    chip.addEventListener('click', () => {
      addToCart(prod);
      DOM.productSearchInput.value = '';
      hideSearchResults();
      DOM.productSearchInput.focus();
    });
    DOM.quickChipsContainer.appendChild(chip);
  });
}

// Add an item to the active bill cart
function addToCart(product) {
  const existing = AppState.cart.find(item => item.id === product.id);
  if (existing) {
    if (existing.qty + 1 > product.stock) {
      alert(`⚠️ Only ${product.stock} ${product.unit} available in stock!`);
      return;
    }
    existing.qty += 1;
    existing.total = Math.round(existing.qty * existing.price * 100) / 100;
  } else {
    if (product.stock <= 0) {
      if (!confirm(`⚠️ "${product.name}" is OUT OF STOCK. Do you still want to bill it?`)) {
        return;
      }
    }
    AppState.cart.push({
      id: product.id,
      name: product.name,
      price: product.price,
      unit: product.unit,
      qty: 1,
      total: product.price
    });
  }
  renderCart();
}

function updateCartQty(productId, newQty) {
  const item = AppState.cart.find(i => i.id === productId);
  if (!item) return;

  const prod = AppState.products.find(p => p.id === productId);
  const maxStock = prod ? prod.stock : 9999;

  if (newQty <= 0) {
    removeFromCart(productId);
    return;
  }

  if (newQty > maxStock) {
    alert(`⚠️ Warning: Quantity exceeds current available stock (${maxStock} ${item.unit}).`);
  }

  item.qty = Math.round(newQty * 100) / 100;
  item.total = Math.round(item.qty * item.price * 100) / 100;
  renderCart();
}

function removeFromCart(productId) {
  AppState.cart = AppState.cart.filter(i => i.id !== productId);
  renderCart();
}

function clearCart() {
  if (AppState.cart.length === 0) return;
  if (confirm('Are you sure you want to clear this entire bill?')) {
    AppState.cart = [];
    DOM.cashReceivedInput.value = '';
    DOM.custNameInput.value = '';
    DOM.custMobileInput.value = '';
    DOM.custMobileStatus.classList.add('hidden');
    renderCart();
  }
}

// Render the cart table and recalculate all totals
function renderCart() {
  const count = AppState.cart.length;
  DOM.cartItemCount.textContent = count;
  DOM.emptyCartMessage.style.display = count === 0 ? 'block' : 'none';

  DOM.cartTableBody.innerHTML = '';
  let subtotal = 0;
  let totalQty = 0;

  AppState.cart.forEach(item => {
    subtotal += item.total;
    totalQty += item.qty;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <span class="cart-item-name">${escapeHtml(item.name)}</span>
        <span class="cart-item-unit">₹${item.price} / ${item.unit}</span>
      </td>
      <td>
        <div class="qty-control">
          <button type="button" class="qty-btn btn-minus" data-id="${item.id}">-</button>
          <input type="number" class="qty-input" data-id="${item.id}" value="${item.qty}" min="0.1" step="any">
          <button type="button" class="qty-btn btn-plus" data-id="${item.id}">+</button>
        </div>
      </td>
      <td>₹${item.price}</td>
      <td><strong>₹${item.total.toFixed(2)}</strong></td>
      <td>
        <button type="button" class="remove-btn" data-id="${item.id}" title="Remove item">&times;</button>
      </td>
    `;
    DOM.cartTableBody.appendChild(tr);
  });

  // Calculate GST & Grand Total
  DOM.summaryTotalQty.textContent = `${count} items (${totalQty} units)`;
  DOM.summarySubtotal.textContent = subtotal.toFixed(2);

  const gstEnabled = DOM.enableGstToggle.checked;
  DOM.gstRateSelect.disabled = !gstEnabled;

  let gstAmount = 0;
  let gstRate = 0;

  if (gstEnabled) {
    gstRate = parseFloat(DOM.gstRateSelect.value) || 0;
    gstAmount = Math.round((subtotal * gstRate / 100) * 100) / 100;
    DOM.gstAmountRow.classList.remove('hidden');
    DOM.summaryGstRate.textContent = gstRate;
    DOM.summaryGstAmount.textContent = gstAmount.toFixed(2);
  } else {
    DOM.gstAmountRow.classList.add('hidden');
  }

  const grandTotal = Math.round(subtotal + gstAmount);
  DOM.summaryGrandTotal.textContent = grandTotal;

  calculateChange(grandTotal);
}

// Kirana cash change calculator
function calculateChange(grandTotal) {
  const cashGiven = parseFloat(DOM.cashReceivedInput.value) || 0;
  if (cashGiven > 0 && grandTotal > 0) {
    const change = cashGiven - grandTotal;
    if (change >= 0) {
      DOM.changeDueAmount.textContent = `₹${change.toFixed(2)}`;
      DOM.changeDueAmount.style.color = '#0284c7';
    } else {
      DOM.changeDueAmount.textContent = `₹${Math.abs(change).toFixed(2)} (Due)`;
      DOM.changeDueAmount.style.color = '#dc2626';
    }
  } else {
    DOM.changeDueAmount.textContent = '₹0.00';
    DOM.changeDueAmount.style.color = '#64748b';
  }
}

// Save Bill and deduct inventory stock
function completeBill(checkoutAction = 'save_only') {
  if (AppState.cart.length === 0) {
    alert('🛒 Cart is empty! Add products before completing the bill.');
    DOM.productSearchInput.focus();
    return null;
  }

  // Validate mobile number if entered
  const rawMobile = DOM.custMobileInput.value.trim();
  const mobileValidation = validateIndianMobile(rawMobile);

  if (!mobileValidation.isValid) {
    DOM.custMobileInput.focus();
    updateMobileValidationUI(DOM.custMobileInput, DOM.custMobileStatus);
    alert(`⚠️ Invalid Customer Mobile:\n${mobileValidation.error}`);
    return null;
  }

  // If user explicitly clicked "Save & Send WhatsApp", require mobile number
  if (checkoutAction === 'save_and_whatsapp' && mobileValidation.isEmpty) {
    DOM.custMobileInput.focus();
    DOM.custMobileStatus.textContent = '⚠️ Please enter customer 10-digit mobile number for WhatsApp bill';
    DOM.custMobileStatus.className = 'input-status-msg error';
    DOM.custMobileStatus.classList.remove('hidden');
    alert('⚠️ Please enter the customer mobile number to send the bill on WhatsApp.');
    return null;
  }

  const customerName = DOM.custNameInput.value.trim();
  const customerMobile = mobileValidation.isEmpty ? '' : mobileValidation.mobile;

  const subtotal = parseFloat(DOM.summarySubtotal.textContent) || 0;
  const gstEnabled = DOM.enableGstToggle.checked;
  const gstRate = gstEnabled ? (parseFloat(DOM.gstRateSelect.value) || 0) : 0;
  const gstAmount = gstEnabled ? (parseFloat(DOM.summaryGstAmount.textContent) || 0) : 0;
  const grandTotal = parseFloat(DOM.summaryGrandTotal.textContent) || 0;
  const cashReceived = parseFloat(DOM.cashReceivedInput.value) || grandTotal;

  // 1. Deduct Stock from Inventory
  AppState.cart.forEach(cartItem => {
    const prod = AppState.products.find(p => p.id === cartItem.id);
    if (prod) {
      prod.stock = Math.max(0, Math.round((prod.stock - cartItem.qty) * 100) / 100);
    }
  });
  saveProductsToStorage();

  // 2. Create Bill Record
  const billRecord = {
    billNo: AppState.nextBillNo,
    timestamp: new Date().toISOString(),
    customerName: customerName,
    customerMobile: customerMobile,
    items: [...AppState.cart],
    subtotal: subtotal,
    gstEnabled: gstEnabled,
    gstRate: gstRate,
    gstAmount: gstAmount,
    grandTotal: grandTotal,
    cashReceived: cashReceived,
    paymentMode: 'Cash'
  };

  AppState.bills.unshift(billRecord);
  AppState.lastSavedBill = billRecord;
  AppState.nextBillNo += 1;
  saveBillsToStorage();

  // 3. Clear Active Cart & Inputs
  AppState.cart = [];
  DOM.cashReceivedInput.value = '';
  DOM.custNameInput.value = '';
  DOM.custMobileInput.value = '';
  DOM.custMobileStatus.classList.add('hidden');
  renderBillingTab();

  // 4. Handle Requested Checkout Action
  if (checkoutAction === 'save_and_print') {
    prepareAndPrintReceipt(billRecord);
    showPostSaveModal(billRecord);
  } else if (checkoutAction === 'save_and_whatsapp') {
    openWhatsAppBill(billRecord);
    showPostSaveModal(billRecord);
  } else if (checkoutAction === 'save_and_share_pdf') {
    shareBillPdf(billRecord);
    showPostSaveModal(billRecord);
  } else {
    // Quick Save: Show post-save modal for instant options
    showPostSaveModal(billRecord);
  }

  return billRecord;
}

// Show Post-Save Confirmation Modal with WhatsApp & Sharing options
function showPostSaveModal(bill) {
  DOM.postSaveBillNo.textContent = bill.billNo;
  DOM.postSaveGrandTotal.textContent = bill.grandTotal.toFixed(2);

  // Customer line
  if (bill.customerMobile) {
    const formatted = `+91 ${bill.customerMobile.slice(0, 5)} ${bill.customerMobile.slice(5)}`;
    DOM.postSaveCustomerDisplay.innerHTML = `👤 Customer: <strong>${escapeHtml(bill.customerName || 'Customer')}</strong> (${formatted})`;
    DOM.postSaveMobileSection.classList.add('hidden');
  } else {
    DOM.postSaveCustomerDisplay.innerHTML = `👤 Customer: <em>Walk-in cash customer (No mobile entered)</em>`;
    DOM.postSaveMobileSection.classList.remove('hidden');
    DOM.postSaveMobileInput.value = '';
    DOM.postSaveMobileStatus.classList.add('hidden');
  }

  DOM.postSaveModal.classList.remove('hidden');
}

function closePostSaveModal() {
  DOM.postSaveModal.classList.add('hidden');
  DOM.productSearchInput.focus();
}

// ============================================================================
// 8. WHATSAPP BILL GENERATOR (wa.me)
// ============================================================================
/**
 * Formats a clean, professional text receipt for WhatsApp.
 * Uses bold headers, itemized pricing in ₹, dividers, and shop details.
 */
function generateWhatsAppMessage(bill) {
  const shopName = (AppState.settings.shopName || 'Kirana Store').toUpperCase();
  const phone = AppState.settings.phone || '';
  const address = AppState.settings.address || '';
  const dt = new Date(bill.timestamp);
  const dateStr = dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

  const lines = [];
  lines.push(`🛒 *${shopName}*`);
  if (address) lines.push(`📍 ${address}`);
  if (phone) lines.push(`📞 ${phone}`);
  lines.push(`--------------------------------`);
  lines.push(`🧾 *Bill No:* #${bill.billNo}`);
  lines.push(`📅 *Date:* ${dateStr}, ${timeStr}`);
  if (bill.customerName) {
    lines.push(`👤 *Customer:* ${bill.customerName}`);
  }
  if (bill.customerMobile) {
    lines.push(`📱 *Mobile:* +91 ${bill.customerMobile}`);
  }
  lines.push(`--------------------------------`);
  lines.push(`*ITEMS PURCHASED:*`);

  bill.items.forEach((item, index) => {
    const itemNum = index + 1;
    lines.push(`${itemNum}. *${item.name}*`);
    lines.push(`   ${item.qty} ${item.unit} × ₹${item.price} = ₹${item.total.toFixed(2)}`);
  });

  lines.push(`--------------------------------`);
  lines.push(`*Total Items:* ${bill.items.length} (${bill.items.reduce((acc, i) => acc + i.qty, 0)} units)`);
  lines.push(`*Subtotal:* ₹${bill.subtotal.toFixed(2)}`);
  if (bill.gstEnabled && bill.gstAmount > 0) {
    lines.push(`*GST (${bill.gstRate}%):* +₹${bill.gstAmount.toFixed(2)}`);
  }
  lines.push(`💰 *GRAND TOTAL:* *₹${bill.grandTotal}*`);
  lines.push(`💳 *Payment Mode:* ${bill.paymentMode || 'Cash'}`);
  lines.push(`--------------------------------`);
  lines.push(`🙏 ${AppState.settings.footerMessage || 'Thank you for shopping with us! Visit again.'}`);

  return lines.join('\n');
}

/**
 * Opens wa.me with the pre-filled message and customer's mobile number.
 * URL-encodes everything properly so ₹ symbols, spaces, and line breaks work seamlessly.
 */
function openWhatsAppBill(bill, fallbackMobile = '') {
  let mobile = bill.customerMobile || fallbackMobile;

  // If no mobile saved yet, check post-save modal input
  if (!mobile && DOM.postSaveMobileInput && DOM.postSaveMobileInput.value.trim()) {
    const val = validateIndianMobile(DOM.postSaveMobileInput.value.trim());
    if (val.isValid && !val.isEmpty) {
      mobile = val.mobile;
      bill.customerMobile = mobile;
      saveBillsToStorage();
    }
  }

  // Validate mobile if provided
  let cleanMobile = '';
  if (mobile) {
    const val = validateIndianMobile(mobile);
    if (val.isValid && !val.isEmpty) {
      cleanMobile = val.mobile;
    } else {
      alert(`⚠️ Invalid mobile number: ${val.error}`);
      return;
    }
  }

  const messageText = generateWhatsAppMessage(bill);
  const encodedText = encodeURIComponent(messageText);

  let waUrl = '';
  if (cleanMobile) {
    // Directly opens chat with customer: https://wa.me/91XXXXXXXXXX?text=...
    waUrl = `https://wa.me/91${cleanMobile}?text=${encodedText}`;
  } else {
    // If no mobile, opens WhatsApp so shopkeeper can choose contact
    waUrl = `https://wa.me/?text=${encodedText}`;
  }

  window.open(waUrl, '_blank');
}

// ============================================================================
// 9. CLIENT-SIDE PDF GENERATION & WEB SHARE API
// ============================================================================
/**
 * Renders an ultra-clean receipt onto an HTML5 Canvas at 2x resolution
 * and packages it into a valid PDF 1.4 document with zero external dependencies.
 */
async function generateBillPdfBlob(bill) {
  // 1. Calculate dynamic canvas height based on item count
  const scale = 2; // High-DPI crisp rendering
  const widthPt = 280; // Standard 80mm thermal receipt width in points
  const pixelWidth = widthPt * scale;

  const headerHeight = 150 * scale;
  const custHeight = (bill.customerName || bill.customerMobile) ? (35 * scale) : 0;
  const itemsHeight = (bill.items.length * 40 + 40) * scale;
  const totalsHeight = 130 * scale;
  const footerHeight = 70 * scale;
  const pixelHeight = headerHeight + custHeight + itemsHeight + totalsHeight + footerHeight;
  const heightPt = pixelHeight / scale;

  // 2. Create offscreen canvas
  const canvas = document.createElement('canvas');
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, pixelWidth, pixelHeight);

  // Fonts & styles
  let y = 28 * scale;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0f172a';

  // Shop Name
  ctx.font = `bold ${16 * scale}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.fillText(AppState.settings.shopName || 'Apna Kirana Store', pixelWidth / 2, y);

  // Address & Phone
  y += 18 * scale;
  ctx.font = `${10 * scale}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = '#475569';
  if (AppState.settings.address) {
    ctx.fillText(AppState.settings.address, pixelWidth / 2, y);
    y += 14 * scale;
  }
  if (AppState.settings.phone) {
    ctx.fillText(`Phone: ${AppState.settings.phone}`, pixelWidth / 2, y);
    y += 14 * scale;
  }
  if (AppState.settings.gstin) {
    ctx.fillText(`GSTIN: ${AppState.settings.gstin}`, pixelWidth / 2, y);
    y += 14 * scale;
  }

  // Divider
  y += 6 * scale;
  drawDottedLine(ctx, 16 * scale, pixelWidth - 16 * scale, y);

  // Bill Meta
  y += 16 * scale;
  ctx.font = `bold ${11 * scale}px sans-serif`;
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'left';
  ctx.fillText(`Bill No: #${bill.billNo}`, 16 * scale, y);

  ctx.textAlign = 'right';
  const dt = new Date(bill.timestamp);
  ctx.font = `${10 * scale}px sans-serif`;
  ctx.fillStyle = '#475569';
  ctx.fillText(dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }), pixelWidth - 16 * scale, y);

  // Customer details if present
  if (bill.customerName || bill.customerMobile) {
    y += 16 * scale;
    ctx.textAlign = 'left';
    ctx.font = `${10 * scale}px sans-serif`;
    ctx.fillStyle = '#1e293b';
    const custText = `Customer: ${bill.customerName || 'Customer'} ${bill.customerMobile ? `(+91 ${bill.customerMobile})` : ''}`;
    ctx.fillText(custText, 16 * scale, y);
  }

  // Divider
  y += 10 * scale;
  drawDottedLine(ctx, 16 * scale, pixelWidth - 16 * scale, y);

  // Items Table Header
  y += 16 * scale;
  ctx.font = `bold ${10 * scale}px sans-serif`;
  ctx.fillStyle = '#64748b';
  ctx.textAlign = 'left';
  ctx.fillText('ITEM', 16 * scale, y);
  ctx.textAlign = 'center';
  ctx.fillText('QTY', pixelWidth * 0.58, y);
  ctx.textAlign = 'right';
  ctx.fillText('AMT (₹)', pixelWidth - 16 * scale, y);

  y += 6 * scale;
  drawSolidLine(ctx, 16 * scale, pixelWidth - 16 * scale, y, '#cbd5e1');

  // Items List
  bill.items.forEach(item => {
    y += 18 * scale;
    ctx.textAlign = 'left';
    ctx.font = `bold ${11 * scale}px sans-serif`;
    ctx.fillStyle = '#0f172a';
    ctx.fillText(item.name, 16 * scale, y, pixelWidth * 0.52);

    ctx.textAlign = 'center';
    ctx.font = `${10 * scale}px sans-serif`;
    ctx.fillStyle = '#334155';
    ctx.fillText(`${item.qty} ${item.unit}`, pixelWidth * 0.58, y);

    ctx.textAlign = 'right';
    ctx.font = `bold ${11 * scale}px sans-serif`;
    ctx.fillStyle = '#0f172a';
    ctx.fillText(`₹${item.total.toFixed(2)}`, pixelWidth - 16 * scale, y);

    // Sub-line with unit rate
    y += 12 * scale;
    ctx.textAlign = 'left';
    ctx.font = `${9 * scale}px sans-serif`;
    ctx.fillStyle = '#64748b';
    ctx.fillText(`@ ₹${item.price} per ${item.unit}`, 16 * scale, y);
  });

  // Divider
  y += 10 * scale;
  drawDottedLine(ctx, 16 * scale, pixelWidth - 16 * scale, y);

  // Totals Section
  y += 16 * scale;
  ctx.font = `${10 * scale}px sans-serif`;
  ctx.fillStyle = '#475569';
  ctx.textAlign = 'left';
  ctx.fillText('Total Items:', 16 * scale, y);
  ctx.textAlign = 'right';
  ctx.fillText(`${bill.items.length}`, pixelWidth - 16 * scale, y);

  y += 14 * scale;
  ctx.textAlign = 'left';
  ctx.fillText('Subtotal:', 16 * scale, y);
  ctx.textAlign = 'right';
  ctx.fillText(`₹${bill.subtotal.toFixed(2)}`, pixelWidth - 16 * scale, y);

  if (bill.gstEnabled && bill.gstAmount > 0) {
    y += 14 * scale;
    ctx.textAlign = 'left';
    ctx.fillText(`GST (${bill.gstRate}%):`, 16 * scale, y);
    ctx.textAlign = 'right';
    ctx.fillText(`+₹${bill.gstAmount.toFixed(2)}`, pixelWidth - 16 * scale, y);
  }

  // Grand Total Highlight Box
  y += 12 * scale;
  ctx.fillStyle = '#ecfdf5';
  ctx.fillRect(14 * scale, y, pixelWidth - 28 * scale, 32 * scale);
  ctx.strokeStyle = '#059669';
  ctx.lineWidth = 1 * scale;
  ctx.strokeRect(14 * scale, y, pixelWidth - 28 * scale, 32 * scale);

  ctx.fillStyle = '#059669';
  ctx.font = `bold ${13 * scale}px sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText('GRAND TOTAL:', 22 * scale, y + 21 * scale);
  ctx.textAlign = 'right';
  ctx.font = `bold ${15 * scale}px sans-serif`;
  ctx.fillText(`₹${bill.grandTotal}`, pixelWidth - 22 * scale, y + 21 * scale);

  // Footer Message
  y += 48 * scale;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#475569';
  ctx.font = `italic ${9 * scale}px sans-serif`;
  ctx.fillText(AppState.settings.footerMessage || 'Thank you! Visit again.', pixelWidth / 2, y);

  y += 12 * scale;
  ctx.font = `${8 * scale}px sans-serif`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('Computer Generated Invoice', pixelWidth / 2, y);

  // 3. Convert Canvas to JPEG Binary String
  const dataUrl = canvas.toDataURL('image/jpeg', 0.90);
  const base64Data = dataUrl.split(',')[1];
  const binaryJpeg = atob(base64Data);

  // 4. Assemble Valid PDF 1.4 Binary Document
  return buildPdfFromJpeg(binaryJpeg, widthPt, heightPt, pixelWidth, pixelHeight);
}

function drawDottedLine(ctx, x1, x2, y) {
  ctx.save();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function drawSolidLine(ctx, x1, x2, y, color = '#cbd5e1') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

/**
 * Packs binary JPEG bytes into a standard PDF 1.4 container.
 */
function buildPdfFromJpeg(jpegBinaryString, widthPt, heightPt, pixelWidth, pixelHeight) {
  let pdf = '%PDF-1.4\n';
  const offsets = [];

  function addObj(str) {
    offsets.push(pdf.length);
    pdf += str + '\n';
  }

  // 1 0 obj: Catalog
  addObj('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj');

  // 2 0 obj: Pages
  addObj('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj');

  // 3 0 obj: Page
  addObj(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${widthPt.toFixed(2)} ${heightPt.toFixed(2)}] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>\nendobj`);

  // 4 0 obj: Image XObject with JPEG
  const imgHeader = `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBinaryString.length} >>\nstream\n`;
  offsets.push(pdf.length);
  pdf += imgHeader + jpegBinaryString + '\nendstream\nendobj\n';

  // 5 0 obj: Content stream to paint image
  const contentStream = `q\n${widthPt.toFixed(2)} 0 0 ${heightPt.toFixed(2)} 0 0 cm\n/Im1 Do\nQ\n`;
  addObj(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj`);

  // Xref table
  const startXref = pdf.length;
  pdf += 'xref\n0 6\n0000000000 65535 f \n';
  for (let i = 0; i < offsets.length; i++) {
    pdf += offsets[i].toString().padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${startXref}\n%%EOF`;

  // Convert binary string to Uint8Array
  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  return new Blob([bytes], { type: 'application/pdf' });
}

/**
 * Web Share API with File sharing & automatic download fallback.
 */
async function shareBillPdf(bill) {
  try {
    const pdfBlob = await generateBillPdfBlob(bill);
    const fileName = `Bill_${bill.billNo}_${(bill.customerName || 'Kirana').replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
    const pdfFile = new File([pdfBlob], fileName, { type: 'application/pdf' });

    // 1. Check if Web Share API with files is supported
    if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
      try {
        await navigator.share({
          files: [pdfFile],
          title: `Bill #${bill.billNo} - ${AppState.settings.shopName}`,
          text: `Invoice #${bill.billNo} from ${AppState.settings.shopName} - Grand Total: ₹${bill.grandTotal}`
        });
        showToast('✅ Bill shared successfully via Web Share!', 'success');
        return;
      } catch (err) {
        if (err.name === 'AbortError') {
          // User cancelled native share picker
          return;
        }
        console.warn('Web Share API error, falling back to download:', err);
      }
    }

    // 2. Fallback: Trigger instant download of the PDF
    const fileUrl = URL.createObjectURL(pdfBlob);
    const a = document.createElement('a');
    a.href = fileUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(fileUrl), 2000);

    // Show clear helpful instructions
    showToast(`📥 Bill PDF downloaded (${fileName}). Direct file sharing isn't supported on this browser — you can attach this PDF in WhatsApp!`, 'info', 6000);
  } catch (err) {
    console.error('Error generating PDF:', err);
    alert('Failed to generate PDF. Please try again.');
  }
}

// Print Bill Layout (A4 or thermal)
function prepareAndPrintReceipt(bill) {
  DOM.printShopName.textContent = AppState.settings.shopName;
  DOM.printShopAddress.textContent = AppState.settings.address || '';
  DOM.printShopPhone.textContent = AppState.settings.phone ? `Phone: ${AppState.settings.phone}` : '';

  if (AppState.settings.gstin) {
    DOM.printGstinLine.classList.remove('hidden');
    DOM.printGstin.textContent = AppState.settings.gstin;
  } else {
    DOM.printGstinLine.classList.add('hidden');
  }

  DOM.printBillNo.textContent = `#${bill.billNo}`;
  const dt = new Date(bill.timestamp);
  DOM.printBillDate.textContent = dt.toLocaleString('en-IN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true
  });

  // Customer display on print
  if (bill.customerName || bill.customerMobile) {
    DOM.printCustomerRow.classList.remove('hidden');
    DOM.printCustomerName.textContent = bill.customerName || 'Customer';
    DOM.printCustomerPhone.textContent = bill.customerMobile ? `+91 ${bill.customerMobile}` : '--';
  } else {
    DOM.printCustomerRow.classList.add('hidden');
  }

  DOM.printReceiptItemsBody.innerHTML = '';
  bill.items.forEach(item => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${escapeHtml(item.name)}</td>
      <td style="text-align: center;">${item.qty} ${item.unit}</td>
      <td style="text-align: right;">₹${item.price}</td>
      <td style="text-align: right;">₹${item.total.toFixed(2)}</td>
    `;
    DOM.printReceiptItemsBody.appendChild(tr);
  });

  DOM.printTotalItems.textContent = bill.items.length;
  DOM.printSubtotal.textContent = bill.subtotal.toFixed(2);

  if (bill.gstEnabled && bill.gstAmount > 0) {
    DOM.printGstRow.classList.remove('hidden');
    DOM.printGstRate.textContent = bill.gstRate;
    DOM.printGstAmount.textContent = bill.gstAmount.toFixed(2);
  } else {
    DOM.printGstRow.classList.add('hidden');
  }

  DOM.printGrandTotal.textContent = bill.grandTotal;
  DOM.printFooterMessage.textContent = AppState.settings.footerMessage || 'Thank you! Visit again.';

  window.print();
}

// ============================================================================
// 10. FAST PRODUCT SEARCH & AUTOCOMPLETE
// ============================================================================
function handleProductSearch() {
  const query = DOM.productSearchInput.value.trim().toLowerCase();
  if (!query) {
    hideSearchResults();
    DOM.clearSearchBtn.classList.add('hidden');
    return;
  }

  DOM.clearSearchBtn.classList.remove('hidden');
  const matches = AppState.products.filter(p =>
    p.name.toLowerCase().includes(query) ||
    p.category.toLowerCase().includes(query)
  );

  renderSearchResults(matches);
}

function renderSearchResults(matches) {
  DOM.searchResultsDropdown.innerHTML = '';
  AppState.selectedSearchIndex = -1;

  if (matches.length === 0) {
    DOM.searchResultsDropdown.innerHTML = `
      <div class="search-result-item" style="cursor: default; color: #64748b;">
        <span>No product found. Press Esc to cancel.</span>
      </div>
    `;
    DOM.searchResultsDropdown.classList.remove('hidden');
    return;
  }

  matches.slice(0, 7).forEach((prod, idx) => {
    const itemEl = document.createElement('div');
    itemEl.className = 'search-result-item';
    itemEl.dataset.index = idx;

    const stockClass = prod.stock <= prod.minStock ? 'color: #dc2626; font-weight: bold;' : '';
    itemEl.innerHTML = `
      <div>
        <div class="item-title">${escapeHtml(prod.name)}</div>
        <div class="item-stock-info">
          Category: ${escapeHtml(prod.category)} | <span style="${stockClass}">Stock: ${prod.stock} ${prod.unit}</span>
        </div>
      </div>
      <div class="item-price">₹${prod.price}</div>
    `;

    itemEl.addEventListener('click', () => {
      addToCart(prod);
      DOM.productSearchInput.value = '';
      hideSearchResults();
      DOM.productSearchInput.focus();
    });

    DOM.searchResultsDropdown.appendChild(itemEl);
  });

  DOM.searchResultsDropdown.classList.remove('hidden');
}

function hideSearchResults() {
  DOM.searchResultsDropdown.classList.add('hidden');
  AppState.selectedSearchIndex = -1;
}

// ============================================================================
// 11. INVENTORY MANAGEMENT
// ============================================================================
function updateLowStockBadges() {
  const lowCount = AppState.products.filter(p => p.stock <= p.minStock).length;
  DOM.lowStockBadge.textContent = lowCount;
  DOM.lowStockBadge.classList.toggle('hidden', lowCount === 0);
  DOM.filterLowStockCount.textContent = lowCount;
  DOM.lowStockAlertBanner.classList.toggle('hidden', lowCount === 0);
  DOM.reportLowStockCount.textContent = lowCount;
}

function renderInventoryTable() {
  updateLowStockBadges();
  DOM.headerShopName.textContent = AppState.settings.shopName;

  const searchQuery = DOM.inventorySearchInput.value.trim().toLowerCase();
  let list = AppState.products;

  if (AppState.inventoryFilter === 'low-stock') {
    list = list.filter(p => p.stock <= p.minStock);
  }

  if (searchQuery) {
    list = list.filter(p =>
      p.name.toLowerCase().includes(searchQuery) ||
      p.category.toLowerCase().includes(searchQuery)
    );
  }

  DOM.emptyInventoryMessage.classList.toggle('hidden', list.length > 0);
  DOM.inventoryTableBody.innerHTML = '';

  list.forEach(prod => {
    const tr = document.createElement('tr');

    // Status Pill
    let statusPill = '<span class="stock-pill in-stock">In Stock</span>';
    if (prod.stock <= 0) {
      statusPill = '<span class="stock-pill out-of-stock">Out of Stock</span>';
    } else if (prod.stock <= prod.minStock) {
      statusPill = `<span class="stock-pill low-stock">Low Stock (≤ ${prod.minStock})</span>`;
    }

    tr.innerHTML = `
      <td><strong>${escapeHtml(prod.name)}</strong></td>
      <td>${escapeHtml(prod.category)}</td>
      <td>₹${prod.price.toFixed(2)}</td>
      <td><strong>${prod.stock}</strong></td>
      <td>${prod.unit}</td>
      <td>${statusPill}</td>
      <td>
        <div class="action-btn-group">
          <button type="button" class="icon-btn" onclick="quickAddStock('${prod.id}', 10)" title="Quick Add +10 stock">+10</button>
          <button type="button" class="icon-btn" onclick="openEditProductModal('${prod.id}')" title="Edit Product">✏️ Edit</button>
          <button type="button" class="icon-btn delete-icon" onclick="deleteProduct('${prod.id}')" title="Delete Product">🗑️</button>
        </div>
      </td>
    `;
    DOM.inventoryTableBody.appendChild(tr);
  });
}

// Quick +Stock adder directly from table
window.quickAddStock = function(prodId, qty) {
  const prod = AppState.products.find(p => p.id === prodId);
  if (!prod) return;
  prod.stock += qty;
  saveProductsToStorage();
  renderInventoryTable();
};

window.openEditProductModal = function(prodId) {
  const prod = AppState.products.find(p => p.id === prodId);
  if (!prod) return;

  DOM.productModalTitle.textContent = 'Edit Product';
  DOM.editProductId.value = prod.id;
  DOM.prodName.value = prod.name;
  DOM.prodCategory.value = prod.category;
  DOM.prodUnit.value = prod.unit;
  DOM.prodPrice.value = prod.price;
  DOM.prodStock.value = prod.stock;
  DOM.prodMinStock.value = prod.minStock;

  DOM.productModal.classList.remove('hidden');
  DOM.prodName.focus();
};

window.deleteProduct = function(prodId) {
  const prod = AppState.products.find(p => p.id === prodId);
  if (!prod) return;

  if (confirm(`Are you sure you want to delete "${prod.name}" from inventory?`)) {
    AppState.products = AppState.products.filter(p => p.id !== prodId);
    saveProductsToStorage();
    renderInventoryTable();
  }
};

function openAddProductModal() {
  DOM.productModalTitle.textContent = 'Add New Product';
  DOM.productForm.reset();
  DOM.editProductId.value = '';
  DOM.prodMinStock.value = '5';
  DOM.productModal.classList.remove('hidden');
  DOM.prodName.focus();
}

function closeProductModal() {
  DOM.productModal.classList.add('hidden');
}

function handleProductFormSubmit(e) {
  e.preventDefault();
  const id = DOM.editProductId.value;
  const name = DOM.prodName.value.trim();
  const category = DOM.prodCategory.value;
  const unit = DOM.prodUnit.value;
  const price = parseFloat(DOM.prodPrice.value) || 0;
  const stock = parseFloat(DOM.prodStock.value) || 0;
  const minStock = parseFloat(DOM.prodMinStock.value) || 5;

  if (!name) {
    alert('Please enter a product name');
    return;
  }

  if (id) {
    // Edit existing
    const existing = AppState.products.find(p => p.id === id);
    if (existing) {
      existing.name = name;
      existing.category = category;
      existing.unit = unit;
      existing.price = price;
      existing.stock = stock;
      existing.minStock = minStock;
    }
  } else {
    // Add new
    const newProduct = {
      id: 'p_' + Date.now(),
      name,
      category,
      unit,
      price,
      stock,
      minStock
    };
    AppState.products.push(newProduct);
  }

  saveProductsToStorage();
  closeProductModal();
  renderInventoryTable();
}

// ============================================================================
// 12. REPORTS & PAST BILLS
// ============================================================================
function renderReports() {
  DOM.headerShopName.textContent = AppState.settings.shopName;

  // Calculate Today's Sales
  const todayStr = new Date().toISOString().split('T')[0];
  const todayBills = AppState.bills.filter(b => b.timestamp.startsWith(todayStr));

  const todaySalesTotal = todayBills.reduce((sum, b) => sum + (b.grandTotal || 0), 0);
  DOM.reportTodaySales.textContent = todaySalesTotal.toLocaleString('en-IN');
  DOM.reportTodayBillsCount.textContent = `${todayBills.length} bills generated today`;

  // All-time stats
  DOM.reportTotalBills.textContent = AppState.bills.length;
  DOM.reportTotalProducts.textContent = AppState.products.length;
  updateLowStockBadges();

  renderPastBillsList();
}

function renderPastBillsList() {
  const query = DOM.billSearchInput.value.trim().toLowerCase();
  let filtered = AppState.bills;

  if (query) {
    filtered = filtered.filter(b =>
      b.billNo.toString().includes(query) ||
      b.grandTotal.toString().includes(query) ||
      (b.customerName && b.customerName.toLowerCase().includes(query)) ||
      (b.customerMobile && b.customerMobile.includes(query))
    );
  }

  DOM.emptyBillsMessage.classList.toggle('hidden', filtered.length > 0);
  DOM.pastBillsTableBody.innerHTML = '';

  filtered.forEach(bill => {
    const dt = new Date(bill.timestamp);
    const dateFormatted = dt.toLocaleDateString('en-IN', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
    });

    const custInfo = bill.customerMobile
      ? `${escapeHtml(bill.customerName || 'Customer')}<br><small class="text-muted">+91 ${bill.customerMobile}</small>`
      : '<small class="text-muted">Walk-in Cash</small>';

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>#${bill.billNo}</strong></td>
      <td>${dateFormatted}</td>
      <td>${custInfo}</td>
      <td>${bill.items.length} items (${bill.items.reduce((acc, i) => acc + i.qty, 0)} units)</td>
      <td><strong>₹${bill.grandTotal}</strong></td>
      <td><span class="stock-pill in-stock">${bill.paymentMode || 'Cash'}</span></td>
      <td>
        <div class="action-btn-group">
          <button type="button" class="icon-btn" onclick="openWhatsAppBillFromHistory(${bill.billNo})" title="Send on WhatsApp">💬</button>
          <button type="button" class="icon-btn" onclick="sharePdfFromHistory(${bill.billNo})" title="Share PDF">📄</button>
          <button type="button" class="btn btn-sm btn-outline-secondary" onclick="viewBillDetails(${bill.billNo})">
            👁️ Details
          </button>
        </div>
      </td>
    `;
    DOM.pastBillsTableBody.appendChild(tr);
  });
}

window.openWhatsAppBillFromHistory = function(billNo) {
  const bill = AppState.bills.find(b => b.billNo === billNo);
  if (bill) openWhatsAppBill(bill);
};

window.sharePdfFromHistory = function(billNo) {
  const bill = AppState.bills.find(b => b.billNo === billNo);
  if (bill) shareBillPdf(bill);
};

window.viewBillDetails = function(billNo) {
  const bill = AppState.bills.find(b => b.billNo === billNo);
  if (!bill) return;

  const dt = new Date(bill.timestamp);
  DOM.viewBillTitle.textContent = `Bill #${bill.billNo} - Details`;

  let itemsHtml = `
    <div style="margin-bottom: 1rem; font-size: 0.9rem; background: #f8fafc; padding: 0.75rem; border-radius: 8px;">
      <p><strong>Date & Time:</strong> ${dt.toLocaleString('en-IN')}</p>
      ${bill.customerName || bill.customerMobile ? `
        <p><strong>Customer:</strong> ${escapeHtml(bill.customerName || 'Customer')} ${bill.customerMobile ? `(+91 ${bill.customerMobile})` : ''}</p>
      ` : ''}
      <p><strong>Payment Mode:</strong> ${bill.paymentMode || 'Cash'}</p>
    </div>
    <table class="data-table" style="font-size: 0.9rem;">
      <thead>
        <tr>
          <th>Item</th>
          <th>Qty</th>
          <th>Rate</th>
          <th>Total</th>
        </tr>
      </thead>
      <tbody>
  `;

  bill.items.forEach(item => {
    itemsHtml += `
      <tr>
        <td>${escapeHtml(item.name)}</td>
        <td>${item.qty} ${item.unit}</td>
        <td>₹${item.price}</td>
        <td>₹${item.total.toFixed(2)}</td>
      </tr>
    `;
  });

  itemsHtml += `
      </tbody>
    </table>
    <div style="margin-top: 1rem; text-align: right; font-size: 1rem;">
      <p>Subtotal: ₹${bill.subtotal.toFixed(2)}</p>
      ${bill.gstEnabled ? `<p>GST (${bill.gstRate}%): ₹${bill.gstAmount.toFixed(2)}</p>` : ''}
      <h3 style="color: #059669; margin-top: 0.25rem;">Grand Total: ₹${bill.grandTotal}</h3>
    </div>
  `;

  DOM.viewBillContent.innerHTML = itemsHtml;
  DOM.reprintBillBtn.onclick = () => prepareAndPrintReceipt(bill);
  DOM.viewBillWhatsappBtn.onclick = () => openWhatsAppBill(bill);
  DOM.viewBillSharePdfBtn.onclick = () => shareBillPdf(bill);
  DOM.viewBillModal.classList.remove('hidden');
};

// ============================================================================
// 13. SHOP SETTINGS & DATA BACKUP
// ============================================================================
function populateSettingsForm() {
  DOM.settingShopName.value = AppState.settings.shopName || '';
  DOM.settingPhone.value = AppState.settings.phone || '';
  DOM.settingGstin.value = AppState.settings.gstin || '';
  DOM.settingAddress.value = AppState.settings.address || '';
  DOM.settingBillFooter.value = AppState.settings.footerMessage || '';
}

function handleSaveSettings(e) {
  e.preventDefault();
  AppState.settings.shopName = DOM.settingShopName.value.trim() || 'My Kirana Store';
  AppState.settings.phone = DOM.settingPhone.value.trim();
  AppState.settings.gstin = DOM.settingGstin.value.trim();
  AppState.settings.address = DOM.settingAddress.value.trim();
  AppState.settings.footerMessage = DOM.settingBillFooter.value.trim();

  saveSettingsToStorage();
  DOM.headerShopName.textContent = AppState.settings.shopName;
  showToast('✅ Shop settings saved successfully!', 'success');
}

function exportDataBackup() {
  const data = {
    products: AppState.products,
    bills: AppState.bills,
    settings: AppState.settings,
    nextBillNo: AppState.nextBillNo,
    exportedAt: new Date().toISOString()
  };

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `kirana_backup_${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function resetToSampleData() {
  if (confirm('⚠️ Are you sure you want to reset all products & settings to Kirana sample data? (Your past bills will remain safe).')) {
    AppState.products = [...SAMPLE_PRODUCTS];
    AppState.settings = { ...DEFAULT_SETTINGS };
    saveProductsToStorage();
    saveSettingsToStorage();
    renderBillingTab();
    renderInventoryTable();
    populateSettingsForm();
    showToast('✅ Reset completed with default Kirana staple inventory!', 'success');
  }
}

// ============================================================================
// 14. EVENT LISTENERS & KEYBOARD SHORTCUTS
// ============================================================================
function setupEventListeners() {
  // Navigation tabs
  DOM.navButtons.forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Fast search input
  DOM.productSearchInput.addEventListener('input', handleProductSearch);
  DOM.clearSearchBtn.addEventListener('click', () => {
    DOM.productSearchInput.value = '';
    hideSearchResults();
    DOM.clearSearchBtn.classList.add('hidden');
    DOM.productSearchInput.focus();
  });

  // Customer Mobile Real-time Validation
  DOM.custMobileInput.addEventListener('input', () => {
    updateMobileValidationUI(DOM.custMobileInput, DOM.custMobileStatus);
  });

  // Post-Save Mobile Real-time Validation
  if (DOM.postSaveMobileInput) {
    DOM.postSaveMobileInput.addEventListener('input', () => {
      updateMobileValidationUI(DOM.postSaveMobileInput, DOM.postSaveMobileStatus);
    });
  }

  // Keyboard navigation inside search dropdown
  DOM.productSearchInput.addEventListener('keydown', (e) => {
    const items = DOM.searchResultsDropdown.querySelectorAll('.search-result-item');
    if (!items.length || DOM.searchResultsDropdown.classList.contains('hidden')) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      AppState.selectedSearchIndex = (AppState.selectedSearchIndex + 1) % items.length;
      highlightSearchItem(items);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      AppState.selectedSearchIndex = (AppState.selectedSearchIndex - 1 + items.length) % items.length;
      highlightSearchItem(items);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (AppState.selectedSearchIndex >= 0 && items[AppState.selectedSearchIndex]) {
        items[AppState.selectedSearchIndex].click();
      } else if (items.length > 0) {
        items[0].click(); // Quick enter top item
      }
    } else if (e.key === 'Escape') {
      hideSearchResults();
    }
  });

  // Click outside to close search dropdown
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-box-card')) {
      hideSearchResults();
    }
  });

  // Global Kirana Keyboard Shortcuts
  document.addEventListener('keydown', (e) => {
    // Press '/' to instantly focus search bar
    if (e.key === '/' && document.activeElement !== DOM.productSearchInput && document.activeElement.tagName !== 'INPUT') {
      e.preventDefault();
      switchTab('billing');
      DOM.productSearchInput.focus();
    }
    // F1 -> Billing, F2 -> Inventory, F3 -> Reports
    if (e.key === 'F1') { e.preventDefault(); switchTab('billing'); }
    if (e.key === 'F2') { e.preventDefault(); switchTab('inventory'); }
    if (e.key === 'F3') { e.preventDefault(); switchTab('reports'); }

    // Close modals on Escape
    if (e.key === 'Escape') {
      if (!DOM.postSaveModal.classList.contains('hidden')) closePostSaveModal();
      if (!DOM.viewBillModal.classList.contains('hidden')) DOM.viewBillModal.classList.add('hidden');
      if (!DOM.productModal.classList.contains('hidden')) closeProductModal();
    }
  });

  // Cart Table Events (delegation for +/- qty and remove)
  DOM.cartTableBody.addEventListener('click', (e) => {
    const plusBtn = e.target.closest('.btn-plus');
    const minusBtn = e.target.closest('.btn-minus');
    const removeBtn = e.target.closest('.remove-btn');

    if (plusBtn) {
      const id = plusBtn.dataset.id;
      const item = AppState.cart.find(i => i.id === id);
      if (item) updateCartQty(id, item.qty + 1);
    } else if (minusBtn) {
      const id = minusBtn.dataset.id;
      const item = AppState.cart.find(i => i.id === id);
      if (item) updateCartQty(id, item.qty - 1);
    } else if (removeBtn) {
      removeFromCart(removeBtn.dataset.id);
    }
  });

  DOM.cartTableBody.addEventListener('change', (e) => {
    if (e.target.classList.contains('qty-input')) {
      const id = e.target.dataset.id;
      const val = parseFloat(e.target.value) || 1;
      updateCartQty(id, val);
    }
  });

  DOM.clearCartBtn.addEventListener('click', clearCart);

  // GST Toggle & Rate selector
  DOM.enableGstToggle.addEventListener('change', renderCart);
  DOM.gstRateSelect.addEventListener('change', renderCart);

  // Cash Received Input & Quick Chips
  DOM.cashReceivedInput.addEventListener('input', () => {
    const total = parseFloat(DOM.summaryGrandTotal.textContent) || 0;
    calculateChange(total);
  });

  DOM.quickCashChips.forEach(chip => {
    chip.addEventListener('click', () => {
      DOM.cashReceivedInput.value = chip.dataset.val;
      const total = parseFloat(DOM.summaryGrandTotal.textContent) || 0;
      calculateChange(total);
    });
  });

  // Checkout Actions
  DOM.saveAndWhatsappBtn.addEventListener('click', () => completeBill('save_and_whatsapp'));
  DOM.saveAndPrintBtn.addEventListener('click', () => completeBill('save_and_print'));
  DOM.saveAndSharePdfBtn.addEventListener('click', () => completeBill('save_and_share_pdf'));
  DOM.saveOnlyBtn.addEventListener('click', () => completeBill('save_only'));

  // Post-Save Modal Actions
  DOM.modalWhatsappBtn.addEventListener('click', () => {
    if (AppState.lastSavedBill) openWhatsAppBill(AppState.lastSavedBill);
  });
  DOM.modalSharePdfBtn.addEventListener('click', () => {
    if (AppState.lastSavedBill) shareBillPdf(AppState.lastSavedBill);
  });
  DOM.modalPrintBtn.addEventListener('click', () => {
    if (AppState.lastSavedBill) prepareAndPrintReceipt(AppState.lastSavedBill);
  });
  DOM.modalNextBillBtn.addEventListener('click', closePostSaveModal);
  DOM.closePostSaveBtn.addEventListener('click', closePostSaveModal);

  // Inventory Toolbar & Filters
  DOM.inventorySearchInput.addEventListener('input', renderInventoryTable);
  DOM.filterLowStockBtn.addEventListener('click', () => {
    AppState.inventoryFilter = 'low-stock';
    DOM.filterLowStockBtn.classList.add('active');
    DOM.showAllStockBtn.classList.remove('active');
    renderInventoryTable();
  });
  DOM.showAllStockBtn.addEventListener('click', () => {
    AppState.inventoryFilter = 'all';
    DOM.showAllStockBtn.classList.add('active');
    DOM.filterLowStockBtn.classList.remove('active');
    renderInventoryTable();
  });
  DOM.openAddProductModalBtn.addEventListener('click', openAddProductModal);

  // Product Modal Controls
  DOM.closeProductModalBtn.addEventListener('click', closeProductModal);
  DOM.cancelProductBtn.addEventListener('click', closeProductModal);
  DOM.productForm.addEventListener('submit', handleProductFormSubmit);

  // View Bill Modal
  DOM.closeViewBillBtn.addEventListener('click', () => DOM.viewBillModal.classList.add('hidden'));
  DOM.closeViewBillBtn2.addEventListener('click', () => DOM.viewBillModal.classList.add('hidden'));

  // Reports
  DOM.billSearchInput.addEventListener('input', renderPastBillsList);

  // Settings
  DOM.shopSettingsForm.addEventListener('submit', handleSaveSettings);
  DOM.exportDataBtn.addEventListener('click', exportDataBackup);
  DOM.resetSampleDataBtn.addEventListener('click', resetToSampleData);
}

function highlightSearchItem(items) {
  items.forEach((item, i) => {
    item.classList.toggle('highlighted', i === AppState.selectedSearchIndex);
  });
}

// Utility: HTML Escaping
function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ============================================================================
// 15. APP BOOTSTRAP
// ============================================================================
window.addEventListener('DOMContentLoaded', () => {
  loadDataFromStorage();
  setupEventListeners();
  renderBillingTab();
  updateLowStockBadges();
});
