import { checkSession, logout, supabase } from './auth.js';

// Elements
const adminLayout = document.getElementById('adminLayout');
const logoutBtn = document.getElementById('logoutBtn');
const calendarMonth = document.getElementById('calendarMonth');
const calendarGrid = document.getElementById('calendarGrid');
const paymentModal = document.getElementById('paymentModal');
const modalTitle = document.getElementById('modalTitle');
const modalTransactionList = document.getElementById('modalTransactionList');
const closeModal = document.getElementById('closeModal');

// Extra Sale Modal Elements
const extraSaleModal = document.getElementById('extraSaleModal');
const closeExtraModal = document.getElementById('closeExtraModal');
const extraAssetType = document.getElementById('extraAssetType');
const extraCurrentPrice = document.getElementById('extraCurrentPrice');
const extraWeightLabel = document.getElementById('extraWeightLabel');
const extraWeightInput = document.getElementById('extraWeightInput');
const extraTotalValue = document.getElementById('extraTotalValue');
const saveExtraBtn = document.getElementById('saveExtraBtn');

let isAuth = false;
let isAdmin = false;
let currentUserEmail = '';
let allTransactions = [];

// Initialization
async function init() {
  const session = await checkSession();
  if (!session) {
    window.location.href = '/';
    return;
  }
  
  currentUserEmail = session.user.email;
  isAdmin = currentUserEmail === 'admin@jkgold.com';

  // Update User Display
  const userDisplay = document.getElementById('userEmailDisplay');
  if (userDisplay) userDisplay.textContent = `User: ${currentUserEmail}`;

  isAuth = true;
  adminLayout.style.display = 'block';

  if (!isAdmin) {
    document.getElementById('pageTitle').textContent = 'ปฏิทินตรวจสอบการรับเงิน';
  }

  // Setup logout
  logoutBtn.addEventListener('click', async () => {
    await logout();
    window.location.href = '/';
  });

  // Modal events
  closeModal.addEventListener('click', () => paymentModal.style.display = 'none');
  closeExtraModal.addEventListener('click', () => extraSaleModal.style.display = 'none');
  
  window.addEventListener('click', (e) => {
    if (e.target === paymentModal) paymentModal.style.display = 'none';
    if (e.target === extraSaleModal) extraSaleModal.style.display = 'none';
  });

  // Extra Sale Logic
  extraAssetType.addEventListener('change', refreshExtraPrice);
  extraWeightInput.addEventListener('input', calculateExtraTotal);

  // Start polling
  fetchAllTransactionsForAdmin();
  setInterval(fetchAllTransactionsForAdmin, 5000);
}

function formatNumber(num) {
  return new Intl.NumberFormat('th-TH').format(num);
}

async function fetchAllTransactionsForAdmin() {
  try {
    let query = supabase
      .from('jkgold_sales_transactions')
      .select('*');

    if (!isAdmin) {
      query = query.eq('branch_email', currentUserEmail);
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching all transactions:', error);
      return;
    }

    allTransactions = data;
    renderCalendar();
  } catch (err) {
    console.error('Error in fetchAllTransactionsForAdmin:', err);
  }
}

function renderCalendar() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  calendarMonth.textContent = now.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  calendarGrid.innerHTML = '';

  for (let i = 0; i < firstDay; i++) {
    const emptyDay = document.createElement('div');
    emptyDay.className = 'calendar-day empty';
    calendarGrid.appendChild(emptyDay);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dayTransactions = allTransactions.filter(t => {
      const tDate = new Date(t.created_at);
      return tDate.getFullYear() === year && 
             tDate.getMonth() === month && 
             tDate.getDate() === d;
    });

    const dayEl = document.createElement('div');
    dayEl.className = 'calendar-day';
    dayEl.innerHTML = `<div class="day-number">${d}</div>`;

    if (dayTransactions.length > 0) {
      const allPaid = dayTransactions.every(t => Number(t.paid_amount) >= Number(t.total_value));
      const statusDot = document.createElement('div');
      statusDot.className = `status-dot ${allPaid ? 'green' : 'red'}`;
      dayEl.appendChild(statusDot);
      
      dayEl.addEventListener('click', () => showDayDetails(d, dayTransactions));
    }

    calendarGrid.appendChild(dayEl);
  }
}

function showDayDetails(day, transactions) {
  const now = new Date();
  modalTitle.textContent = `รายการวันที่ ${day}/${now.getMonth() + 1}/${now.getFullYear()}`;
  modalTransactionList.innerHTML = '';

  const grouped = transactions.reduce((acc, t) => {
    if (!acc[t.branch_email]) acc[t.branch_email] = [];
    acc[t.branch_email].push(t);
    return acc;
  }, {});

  Object.keys(grouped).forEach(email => {
    const branchTransactions = grouped[email];
    const totalBranchValue = branchTransactions.reduce((sum, t) => sum + Number(t.total_value), 0);
    const totalBranchPaid = branchTransactions.reduce((sum, t) => sum + Number(t.paid_amount), 0);
    const isAllPaid = totalBranchPaid >= totalBranchValue;

    // Fetch credit for this branch
    const branchEl = document.createElement('div');
    branchEl.className = 'payment-item';
    branchEl.id = `branch-item-${email.replace(/[@.]/g, '-')}`;
    
    // Placeholder for credit info
    const creditId = `credit-${email.replace(/[@.]/g, '-')}`;
    const goldWeight = branchTransactions.filter(t => t.asset_type === 'gold').reduce((sum, t) => sum + Number(t.amount), 0);
    const silverWeight = branchTransactions.filter(t => t.asset_type === 'silver').reduce((sum, t) => sum + Number(t.amount), 0);
    const lockedPrices = [...new Set(branchTransactions.map(t => formatNumber(t.locked_price)))].join(', ');

    branchEl.innerHTML = `
      <div class="payment-info">
        <span class="payment-branch">${email}</span>
        <span style="color: var(--text-secondary);">${branchTransactions.length} รายการ</span>
      </div>
      <div class="payment-info" id="${creditId}" style="margin-bottom: 0.5rem; font-size: 0.9rem; color: var(--gold-color);">
        ยอดเงินเบิกเกิน (Credit): กำลังโหลด...
      </div>
      <div class="payment-info" style="margin-bottom: 0.5rem; border-bottom: 1px solid rgba(255,255,255,0.05); padding-bottom: 0.5rem;">
        <div style="font-size: 0.85rem; color: var(--text-secondary);">
          ${goldWeight > 0 ? `ทอง: <span style="color: white;">${formatNumber(goldWeight)} กรัม</span>` : ''}
          ${goldWeight > 0 && silverWeight > 0 ? ' | ' : ''}
          ${silverWeight > 0 ? `เงิน: <span style="color: white;">${formatNumber(silverWeight)} กก.</span>` : ''}
          <br>
          ราคาที่ Lock: <span style="color: var(--gold-color);">${lockedPrices} บ.</span>
        </div>
      </div>
      <div class="payment-info">
        <span>ยอดรวมทั้งหมด: ${formatNumber(totalBranchValue)} บ.</span>
        <span style="color: var(--up-color);">
          จ่ายแล้ว: ${formatNumber(totalBranchPaid)} บ.
        </span>
      </div>
      <div class="payment-info" style="margin-top: 0.25rem; justify-content: flex-end; gap: 0.5rem;">
        <span style="color: var(--text-secondary);">ยอดค้างจ่ายวันนี้:</span>
        <span style="font-weight: bold; color: ${totalBranchValue - totalBranchPaid > 0 ? 'var(--down-color)' : 'var(--up-color)'}">
          ${formatNumber(Math.max(0, totalBranchValue - totalBranchPaid))} บ.
        </span>
      </div>
      <div style="display: flex; flex-direction: column; gap: 1rem; margin-top: 1rem;">
        ${isAdmin ? `
          <div style="display: flex; flex-direction: column; gap: 0.5rem; background: rgba(255,255,255,0.02); padding: 1rem; border-radius: 0.5rem; border: 1px solid rgba(255,255,255,0.05);">
            <div style="display: flex; flex-direction: column; gap: 0.75rem;">
              <div style="width: 100%;">
                <label style="display: block; font-size: 0.75rem; color: var(--text-secondary); margin-bottom: 0.25rem;">ระบุยอดจ่ายรวมของลูกค้านี้ (บาท)</label>
                <input type="number" id="branchTotalInput-${email.replace(/[@.]/g, '-')}" class="form-control" value="${totalBranchPaid}" step="1000">
              </div>
              <button class="btn" style="width: 100%;" onclick="window.payAllForBranch('${email}', '${day}')">บันทึกยอดรวม</button>
            </div>
            <button class="btn" style="background: rgba(16, 185, 129, 0.2); color: var(--up-color); border-color: rgba(16, 185, 129, 0.3); margin-top: 0.5rem;" 
              onclick="window.quickPayFull('${email}', '${day}')" ${isAllPaid ? 'disabled' : ''}>
              ✅ จ่ายครบทุกบิลของลูกค้านี้ (จ่ายเต็ม)
            </button>
            <button class="btn" style="background: rgba(255, 215, 0, 0.1); color: var(--gold-color); border-color: rgba(255, 215, 0, 0.2); margin-top: 0.5rem;" 
              onclick="window.openExtraSaleModal('${email}', '${day}')">
              ➕ เพิ่มรายการขายส่วนเกิน (ราคาปัจจุบัน)
            </button>
          </div>
        ` : `
          <div style="flex: 1; text-align: center; padding: 0.5rem; border: 1px solid ${isAllPaid ? 'var(--up-color)' : 'var(--down-color)'}; color: ${isAllPaid ? 'var(--up-color)' : 'var(--down-color)'}; border-radius: 0.5rem; font-weight: bold;">
            ${isAllPaid ? '✅ จ่ายเงินครบถ้วนแล้ว' : '⏳ รอการชำระเงิน'}
          </div>
        `}
      </div>
      <div style="margin-top: 1.5rem; padding-top: 1rem; border-top: 1px solid rgba(255,255,255,0.05);">
        <details>
          <summary style="cursor: pointer; color: var(--text-secondary); font-size: 0.875rem;">ดูรายละเอียดรายรายการ</summary>
          <div style="margin-top: 1rem; display: flex; flex-direction: column; gap: 1rem;">
            ${branchTransactions.map(t => {
              const unit = t.asset_type === 'silver' ? 'กก.' : 'กรัม';
              const typeLabel = t.asset_type === 'silver' ? 'เงิน' : 'ทอง';
              return `
              <div style="font-size: 0.875rem; background: rgba(0,0,0,0.2); padding: 1rem; border-radius: 0.5rem; border-left: 3px solid ${t.amount < 0 ? 'var(--down-color)' : 'transparent'}">
                <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                  <div>
                    <div style="font-weight: bold;">${typeLabel} | ${formatNumber(t.amount)} ${unit}</div>
                    <div style="font-size: 0.75rem; color: var(--text-secondary); margin-top: 0.25rem;">Locked: ${formatNumber(t.locked_price)} บ.</div>
                  </div>
                  <div style="text-align: right;">
                    <div style="font-weight: bold; color: white;">${formatNumber(t.total_value)} บ.</div>
                  </div>
                </div>

                ${isAdmin ? `
                <div style="margin-top: 1rem; padding-top: 0.75rem; border-top: 1px solid rgba(255,255,255,0.05); display: flex; flex-direction: column; gap: 0.75rem;">
                  <!-- ส่วนแก้ไขยอดจ่าย -->
                  <div style="display: flex; gap: 0.5rem; align-items: center; justify-content: space-between;">
                    <label style="font-size: 0.75rem; color: var(--text-secondary);">ยอดจ่าย:</label>
                    <div style="display: flex; gap: 0.5rem;">
                      <input type="number" id="payInput-${t.id}" class="form-control" value="${t.paid_amount}" style="width: 100px; height: 30px; font-size: 0.8rem; margin: 0;">
                      <button class="btn" style="padding: 0 0.75rem; height: 30px; font-size: 0.75rem;" onclick="window.updatePayment('${t.id}')">จ่าย</button>
                    </div>
                  </div>
                  
                  <!-- ส่วนแก้ไขน้ำหนัก (ส่งไม่ครบ) -->
                  <div style="display: flex; gap: 0.5rem; align-items: center; justify-content: space-between;">
                    <label style="font-size: 0.75rem; color: var(--text-secondary);">ส่งจริง (${unit}):</label>
                    <div style="display: flex; gap: 0.5rem; align-items: center;">
                      <input type="number" id="weightInput-${t.id}" class="form-control" value="${t.amount}" style="width: 100px; height: 30px; font-size: 0.8rem; margin: 0;">
                      <button class="btn" style="padding: 0 0.75rem; height: 30px; font-size: 0.75rem; background: rgba(255,215,0,0.1); color: var(--gold-color); border-color: rgba(255,215,0,0.2);" 
                        onclick="window.splitTransaction('${t.id}', '${email}', ${day})">ปรับยอด</button>
                      
                      ${t.status === 'locked' ? `
                        <button class="btn" style="padding: 0 0.75rem; height: 30px; font-size: 0.75rem; background: var(--up-color); color: black;" 
                          onclick="window.confirmDelivery('${t.id}', '${email}', ${day})">รับของแล้ว</button>
                      ` : `
                        <span style="color: var(--up-color); font-size: 0.75rem;">✅ รับของแล้ว</span>
                      `}

                      <button class="btn-delete" onclick="window.deleteTransaction('${t.id}', ${t.total_value}, '${email}', ${day})" title="ลบ" style="background: none; border: none; color: var(--down-color); cursor: pointer; padding: 0 0.25rem; font-size: 1.1rem;">
                        🗑️
                      </button>
                    </div>
                  </div>
                </div>
                ` : `
                <div style="margin-top: 0.5rem; text-align: right;">
                  <span style="color: ${Number(t.paid_amount) >= Number(t.total_value) ? 'var(--up-color)' : 'var(--text-secondary)'}; font-size: 0.8rem;">
                    จ่ายแล้ว: ${formatNumber(t.paid_amount)} บ.
                  </span>
                </div>
                `}
              </div>
            `;
            }).join('')}
          </div>
        </details>
      </div>
    `;
    modalTransactionList.appendChild(branchEl);

    // Fetch actual credit
    supabase
      .from('jkgold_branch_credits')
      .select('balance')
      .eq('branch_email', email)
      .single()
      .then(({ data }) => {
        const creditEl = document.getElementById(creditId);
        if (creditEl) {
          const balance = data ? data.balance : 0;
          creditEl.textContent = `ยอดเงินเบิกเกิน (Credit): ${formatNumber(balance)} บ.`;
        }
      });
  });

  paymentModal.style.display = 'flex';
}

window.openExtraSaleModal = async (email, day) => {
  extraSaleModal.dataset.email = email;
  extraSaleModal.dataset.day = day;
  extraWeightInput.value = '';
  extraTotalValue.textContent = '0.00 บาท';
  extraSaleModal.style.display = 'flex';
  refreshExtraPrice();
};

async function refreshExtraPrice() {
  const type = extraAssetType.value;
  extraCurrentPrice.textContent = 'กำลังโหลดราคา...';
  extraWeightLabel.textContent = type === 'gold' ? 'น้ำหนักส่วนเกิน (กรัม)' : 'น้ำหนักส่วนเกิน (กิโลกรัม)';
  
  try {
    let price = 0;
    if (type === 'gold') {
      const res = await fetch('https://jkgold.kritgold.workers.dev/?t=' + Date.now());
      const data = await res.json();
      price = data.bar96.tin;
    } else {
      const res = await fetch('https://jksilver.kritgold.workers.dev/?t=' + Date.now());
      const data = await res.json();
      price = Math.round(data.items[0].xagPrice * 32.1507);
    }
    extraCurrentPrice.dataset.price = price;
    extraCurrentPrice.textContent = formatNumber(price) + ' บาท';
    calculateExtraTotal();
  } catch (err) {
    extraCurrentPrice.textContent = 'โหลดราคาไม่สำเร็จ';
  }
}

function calculateExtraTotal() {
  const price = parseFloat(extraCurrentPrice.dataset.price) || 0;
  const weight = parseFloat(extraWeightInput.value) || 0;
  const type = extraAssetType.value;

  if (price > 0 && weight > 0) {
    const total = type === 'gold' ? (weight / 15.244) * price : weight * price;
    extraTotalValue.textContent = formatNumber(Math.round(total)) + ' บาท';
  } else {
    extraTotalValue.textContent = '0.00 บาท';
  }
}

saveExtraBtn.onclick = async () => {
  const email = extraSaleModal.dataset.email;
  const day = extraSaleModal.dataset.day;
  const type = extraAssetType.value;
  const price = parseFloat(extraCurrentPrice.dataset.price);
  const weight = parseFloat(extraWeightInput.value);
  const totalValue = type === 'gold' ? (weight / 15.244) * price : weight * price;

  if (!weight || weight <= 0) {
    alert('กรุณาระบุน้ำหนักที่ถูกต้อง');
    return;
  }

  saveExtraBtn.disabled = true;
  saveExtraBtn.textContent = 'กำลังบันทึก...';

  const { error } = await supabase
    .from('jkgold_sales_transactions')
    .insert({
      branch_email: email,
      locked_price: price,
      amount: weight,
      total_value: Math.round(totalValue),
      asset_type: type,
      created_at: new Date(new Date().getFullYear(), new Date().getMonth(), day, 12, 0, 0).toISOString()
    });

  saveExtraBtn.disabled = false;
  saveExtraBtn.textContent = 'ยืนยันบันทึกรายการ';

  if (error) {
    alert('Error: ' + error.message);
  } else {
    extraSaleModal.style.display = 'none';
    await fetchAllTransactionsForAdmin();
    // Re-render main modal
    const year = new Date().getFullYear();
    const month = new Date().getMonth();
    const dayTransactions = allTransactions.filter(t => {
      const tDate = new Date(t.created_at);
      return tDate.getFullYear() === year && tDate.getMonth() === month && tDate.getDate() == day;
    });
    showDayDetails(day, dayTransactions);
  }
};

window.payAllForBranch = async (email, day) => {
  const inputId = `branchTotalInput-${email.replace(/[@.]/g, '-')}`;
  const input = document.getElementById(inputId);
  const totalToPay = parseFloat(input.value);

  const { customConfirm, customAlert } = await import('./ui_utils.js');

  if (isNaN(totalToPay) || totalToPay < 0) {
    await customAlert('ข้อมูลไม่ถูกต้อง', 'กรุณาระบุยอดเงินที่ถูกต้อง');
    return;
  }

  const confirmed = await customConfirm('ยืนยันการจ่ายเงิน', `ยืนยันการบันทึกยอดจ่ายรวม ${formatNumber(totalToPay)} บาท ให้ลูกค้า ${email}?`);
  if (!confirmed) return;

  const btn = input.parentElement.nextElementSibling;
  btn.disabled = true;
  btn.textContent = '...';

  const year = new Date().getFullYear();
  const month = new Date().getMonth();
  
  // Get transactions ordered by created_at (oldest first to pay off in order)
  const branchTransactions = allTransactions
    .filter(t => {
      const tDate = new Date(t.created_at);
      return t.branch_email === email && 
             tDate.getFullYear() === year && 
             tDate.getMonth() === month && 
             tDate.getDate() == day;
    })
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

  let remainingBudget = totalToPay;

  for (const t of branchTransactions) {
    const billValue = Number(t.total_value);
    let amountForThisBill = 0;

    if (remainingBudget >= billValue) {
      amountForThisBill = billValue;
      remainingBudget -= billValue;
    } else {
      amountForThisBill = remainingBudget;
      remainingBudget = 0;
    }

    await supabase
      .from('jkgold_sales_transactions')
      .update({ paid_amount: amountForThisBill })
      .eq('id', t.id);
  }

  // Handle remaining budget as credit
  if (remainingBudget > 0) {
    // Check if credit record exists
    const { data: existingCredit } = await supabase
      .from('jkgold_branch_credits')
      .select('balance')
      .eq('branch_email', email)
      .single();

    if (existingCredit) {
      await supabase
        .from('jkgold_branch_credits')
        .update({ 
          balance: Number(existingCredit.balance) + remainingBudget,
          updated_at: new Date().toISOString()
        })
        .eq('branch_email', email);
    } else {
      await supabase
        .from('jkgold_branch_credits')
        .insert({ 
          branch_email: email, 
          balance: remainingBudget 
        });
    }
    await customAlert('บันทึกเครดิต', `โอนเงินเกินจำนวน! ระบบบันทึกยอดเงินเบิกเกิน (Credit) ให้ลูกค้า ${email} จำนวน ${formatNumber(remainingBudget)} บาท`);
  }

  await fetchAllTransactionsForAdmin();
  showDayDetails(day, allTransactions.filter(t => {
    const tDate = new Date(t.created_at);
    return tDate.getFullYear() === year && 
           tDate.getMonth() === month && 
           tDate.getDate() == day;
  }));
};

window.quickPayFull = async (email, day) => {
  const { customConfirm } = await import('./ui_utils.js');
  const confirmed = await customConfirm('ยืนยันการจ่ายเต็ม', `ยืนยันการจ่ายเงินทั้งหมด (จ่ายเต็ม) ให้ลูกค้า ${email}?`);
  if (!confirmed) return;

  const year = new Date().getFullYear();
  const month = new Date().getMonth();
  const branchTransactions = allTransactions.filter(t => {
    const tDate = new Date(t.created_at);
    return t.branch_email === email && 
           tDate.getFullYear() === year && 
           tDate.getMonth() === month && 
           tDate.getDate() == day;
  });

  for (const t of branchTransactions) {
    await supabase
      .from('jkgold_sales_transactions')
      .update({ paid_amount: t.total_value })
      .eq('id', t.id);
  }

  await fetchAllTransactionsForAdmin();
  showDayDetails(day, allTransactions.filter(t => {
    const tDate = new Date(t.created_at);
    return tDate.getFullYear() === year && 
           tDate.getMonth() === month && 
           tDate.getDate() == day;
  }));
};

window.updatePayment = async (id) => {
  const input = document.getElementById(`payInput-${id}`);
  const amount = parseFloat(input.value);
  
  if (isNaN(amount) || amount < 0) {
    alert('กรุณาระบุตัวเลขที่ถูกต้อง');
    return;
  }

  const btn = input.nextElementSibling;
  btn.disabled = true;
  btn.textContent = '...';

  const { error } = await supabase
    .from('jkgold_sales_transactions')
    .update({ paid_amount: amount })
    .eq('id', id);

  if (error) {
    alert('Error updating payment: ' + error.message);
    btn.disabled = false;
    btn.textContent = 'บันทึก';
  } else {
    await fetchAllTransactionsForAdmin();
    const t = allTransactions.find(x => x.id === id);
    if (t) {
      const day = new Date(t.created_at).getDate();
      const dayTransactions = allTransactions.filter(x => {
        return new Date(x.created_at).toDateString() === new Date(t.created_at).toDateString();
      });
      showDayDetails(day, dayTransactions);
    }
  }
};

// Delete transaction (Admin only)
window.deleteTransaction = async (id, value, email, day) => {
  const { customConfirm, customAlert } = await import('./ui_utils.js');
  const confirmed = await customConfirm('ยืนยันการลบ', `คุณแน่ใจหรือไม่ว่าต้องการลบรายการมูลค่า ${formatNumber(value)} บาท?`);
  if (!confirmed) return;

  try {
    const { error } = await supabase
      .from('jkgold_sales_transactions')
      .delete()
      .eq('id', id);

    if (error) throw error;
    
    await customAlert('สำเร็จ', 'ลบรายการเรียบร้อยแล้ว');
    
    // Refresh data and modal
    await fetchAllTransactionsForAdmin();
    
    // Filter again for the specific day to refresh the modal
    const dayTransactions = allTransactions.filter(t => new Date(t.created_at).getDate() === day);
    showDayDetails(day, dayTransactions); 
  } catch (err) {
    await customAlert('เกิดข้อผิดพลาด', 'ลบไม่สำเร็จ: ' + err.message);
  }
};

// Split/Adjust transaction (Admin only)
window.splitTransaction = async (id, email, day) => {
  const { customConfirm, customAlert } = await import('./ui_utils.js');
  const input = document.getElementById(`weightInput-${id}`);
  const actualWeight = parseFloat(input.value);

  // Find original
  const t = allTransactions.find(x => x.id === id);
  if (!t) return;

  const originalWeight = Number(t.amount);
  if (actualWeight === originalWeight) {
    await customAlert('ข้อมูลเดิม', 'น้ำหนักเท่ากับยอดที่ Lock ไว้ ไม่มีการเปลี่ยนแปลง');
    return;
  }

  if (actualWeight <= 0) {
    await customAlert('ผิดพลาด', 'กรุณาระบุน้ำหนักที่ถูกต้อง');
    return;
  }

  const confirmed = await customConfirm('ยืนยันการปรับยอด', 
    actualWeight < originalWeight 
    ? `น้ำหนักจริง (${actualWeight}) น้อยกว่าที่ Lock ไว้ (${originalWeight}). ยืนยันการปรับลด และยกยอดส่วนที่ขาด (${formatNumber(originalWeight - actualWeight)}) ไปรอบถัดไป?`
    : `ยืนยันการปรับน้ำหนักเป็น ${actualWeight}?`
  );
  if (!confirmed) return;

  try {
    const diff = originalWeight - actualWeight;
    const newValue = t.asset_type === 'gold' 
      ? (actualWeight / 15.244) * Number(t.locked_price)
      : actualWeight * Number(t.locked_price);

    // 1. Update original
    const { error: updateErr } = await supabase
      .from('jkgold_sales_transactions')
      .update({ 
        amount: actualWeight,
        total_value: Math.round(newValue),
        status: 'completed' // เมื่อปรับยอดน้ำหนักจริงแล้ว ถือว่ารับของส่วนนั้นแล้ว
      })
      .eq('id', id);

    if (updateErr) throw updateErr;

    // 2. If delivered less, create a carry-over record
    if (diff > 0) {
      const carryOverValue = t.asset_type === 'gold'
        ? (diff / 15.244) * Number(t.locked_price)
        : diff * Number(t.locked_price);

      await supabase
        .from('jkgold_sales_transactions')
        .insert({
          branch_email: t.branch_email,
          asset_type: t.asset_type,
          locked_price: t.locked_price,
          amount: diff,
          total_value: Math.round(carryOverValue),
          status: 'locked', // ส่วนที่ยกยอดไป ยังเป็นสถานะค้างส่ง (locked)
          created_at: new Date().toISOString()
        });
    }

    await customAlert('สำเร็จ', 'ปรับยอดและยกยอดส่วนที่ขาดเรียบร้อยแล้ว');
    
    // Refresh
    await fetchAllTransactionsForAdmin();
    const dayTransactions = allTransactions.filter(x => new Date(x.created_at).getDate() === day);
    showDayDetails(day, dayTransactions);
  } catch (err) {
    await customAlert('เกิดข้อผิดพลาด', err.message);
  }
};

// Confirm Delivery (Admin only)
window.confirmDelivery = async (id, email, day) => {
  const { customConfirm, customAlert } = await import('./ui_utils.js');
  const t = allTransactions.find(x => x.id === id);
  if (!t) return;

  const confirmed = await customConfirm('ยืนยันการรับของ', `ยืนยันว่าลูกค้า ${email} ส่งของครบถ้วนจำนวน ${formatNumber(t.amount)} ${t.asset_type === 'silver' ? 'กก.' : 'กรัม'} แล้ว?`);
  if (!confirmed) return;

  try {
    const { error } = await supabase
      .from('jkgold_sales_transactions')
      .update({ status: 'completed' })
      .eq('id', id);

    if (error) throw error;
    
    await customAlert('สำเร็จ', 'บันทึกการรับของเรียบร้อยแล้ว');
    
    // Refresh
    await fetchAllTransactionsForAdmin();
    const dayTransactions = allTransactions.filter(x => new Date(x.created_at).getDate() === day);
    showDayDetails(day, dayTransactions);
  } catch (err) {
    await customAlert('เกิดข้อผิดพลาด', err.message);
  }
};

// Init
init();
