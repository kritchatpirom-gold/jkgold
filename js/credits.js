/**
 * JKGOLD Branch Credits Logic (Modern UI + Enhanced User Fetch)
 */

const creditsList = document.getElementById('creditsList');
const totalCreditValue = document.getElementById('totalCreditValue');
const customerCount = document.getElementById('customerCount');
const searchBranch = document.getElementById('searchBranch');
const addCreditBtn = document.getElementById('addCreditBtn');

let allCredits = [];
let allBranches = [];
let isLoadingBranches = false;

async function init() {
  const { checkSession, supabase: sb } = await import('./auth.js');
  window.supabase = sb;
  const session = await checkSession();
  
  window.isAdmin = session && session.user.email === 'admin@jkgold.com';
  window.currentUserEmail = session ? session.user.email : null;

  // If not admin, hide add credit button and search
  if (!window.isAdmin) {
    if (addCreditBtn) addCreditBtn.style.display = 'none';
    const searchArea = document.querySelector('.search-box')?.parentElement;
    if (searchArea) searchArea.style.display = 'none';
  }
  
  fetchCredits();
  fetchBranches(); 
  
  addCreditBtn.addEventListener('click', openAddCreditModal);
}

async function fetchBranches() {
  if (isLoadingBranches) return;
  if (!window.isAdmin) return; // Skip for non-admins
  
  isLoadingBranches = true;
  
  try {
    let combinedEmails = new Set();

    // 1. Try to fetch from custom RPC (Supabase Auth Users)
    const { data: rpcData, error: rpcError } = await supabase.rpc('get_all_users');
    if (!rpcError && rpcData) {
      rpcData.forEach(d => combinedEmails.add(d.email));
    }

    // 2. Fetch from official branches table
    const { data: bData } = await supabase.from('jkgold_branches').select('email');
    if (bData) bData.forEach(d => combinedEmails.add(d.email));

    // 3. Fetch from transactions history
    const { data: tData } = await supabase.from('jkgold_sales_transactions').select('branch_email');
    if (tData) tData.forEach(d => combinedEmails.add(d.branch_email));

    // 4. Fetch from existing credits table
    const { data: cData } = await supabase.from('jkgold_branch_credits').select('branch_email');
    if (cData) cData.forEach(d => combinedEmails.add(d.branch_email));

    // Convert to sorted array and remove admin
    allBranches = Array.from(combinedEmails)
      .filter(email => email && email !== 'admin@jkgold.com')
      .sort();
    
    console.log(`Loaded ${allBranches.length} unique customers`);
  } catch (err) {
    console.error('Error fetching branches:', err);
  } finally {
    isLoadingBranches = false;
  }
}

async function fetchCredits() {
  try {
    const { data, error } = await supabase
      .from('jkgold_branch_credits')
      .select('*')
      .gt('balance', 0)
      .order('balance', { ascending: false });

    if (error) throw error;
    
    allCredits = data;
    renderList(allCredits);
  } catch (err) {
    console.error(err);
    creditsList.innerHTML = `<div class="error-text">เกิดข้อผิดพลาด: ${err.message}</div>`;
  }
}

function renderList(data) {
  creditsList.innerHTML = '';
  
  if (data.length === 0) {
    creditsList.innerHTML = '<div class="no-data">ไม่มีลูกค้าที่มียอดเงินเบิกเกินในขณะนี้ ✨</div>';
    totalCreditValue.innerHTML = `0 <small style="font-size: 1.5rem; font-weight: 400; opacity: 0.5; color: white;">บาท</small>`;
    customerCount.textContent = `ลูกค้า 0 ราย`;
    return;
  }

  let totalValue = 0;
  
  data.forEach(item => {
    totalValue += Number(item.balance);
    const d = new Date(item.updated_at);
    const dateStr = d.toLocaleDateString('th-TH');

    const card = document.createElement('div');
    card.className = 'pending-branch-card';
    card.style.borderLeft = '4px solid var(--up-color)';
    
    card.innerHTML = `
      <div class="branch-header" style="background: linear-gradient(90deg, rgba(16, 185, 129, 0.1) 0%, rgba(0,0,0,0) 100%);">
        <div class="branch-name" style="color: white;">${item.branch_email}</div>
        <div class="branch-summary-info">
          <div style="font-size: 0.75rem; color: var(--text-secondary);">อัปเดตล่าสุด: ${dateStr}</div>
          <div style="font-weight: 800; color: var(--up-color); font-size: 1.5rem;">${formatNumber(item.balance)} บ.</div>
        </div>
      </div>
      
      <div class="branch-actions" style="padding: 1.25rem 2rem; border-top: 1px solid rgba(255,255,255,0.03); background: rgba(0,0,0,0.1); display: flex; align-items: center; justify-content: flex-start;">
        ${window.isAdmin ? `
        <button class="btn" style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: black; border: none; font-weight: 700; padding: 0.75rem 1.5rem; box-shadow: 0 4px 12px rgba(217, 119, 6, 0.2); width: fit-content; min-width: 150px;" 
          onclick="window.adjustCredit('${item.branch_email}', ${item.balance})">
          ⚙️ ปรับยอดวงเงิน
        </button>
        <a href="admin_calendar.html" class="btn-manage" style="margin-left: 1rem; background: rgba(16, 185, 129, 0.2); color: var(--up-color); border: 1px solid rgba(16, 185, 129, 0.3); box-shadow: none;">
          ไปหน้าชำระเงิน
        </a>
        ` : ''}
      </div>
    `;
    creditsList.appendChild(card);
  });

  const totalValueHTML = `${formatNumber(totalValue)} <small style="font-size: 1.5rem; font-weight: 400; opacity: 0.5; color: white;">บาท</small>`;
  totalCreditValue.innerHTML = totalValueHTML;
  customerCount.textContent = `ลูกค้าที่มีเงินเบิกเกิน ${data.length} ราย`;
}

// Open Add Credit Modal
async function openAddCreditModal() {
  const { customForm, customAlert } = await import('./ui_utils.js');
  
  await fetchBranches(); // Refresh list before opening

  if (allBranches.length === 0) {
    await customAlert('ผิดพลาด', 'ไม่พบรายชื่อลูกค้าในฐานข้อมูล กรุณาตรวจสอบว่ามีข้อมูลในตารางสาขาหรือประวัติการขาย');
    return;
  }

  const options = allBranches.map(email => ({ value: email, label: email }));
  
  const result = await customForm('เพิ่มคนเบิกเกิน', 'พิมพ์เพื่อค้นหารายชื่อลูกค้า', options);
  
  if (result) {
    const { selectedValue: email, inputValue: amountStr } = result;
    const balance = parseFloat(amountStr);
    
    if (isNaN(balance) || balance < 0) {
      await customAlert('ผิดพลาด', 'กรุณาระบุจำนวนเงินที่ถูกต้อง');
      return;
    }

    try {
      const { data: existing } = await supabase
        .from('jkgold_branch_credits')
        .select('balance')
        .eq('branch_email', email)
        .maybeSingle();

      const newBalance = existing ? Number(existing.balance) + balance : balance;

      const { error } = await supabase
        .from('jkgold_branch_credits')
        .upsert({ 
          branch_email: email, 
          balance: newBalance,
          updated_at: new Date().toISOString() 
        }, { onConflict: 'branch_email' });

      if (error) throw error;
      
      await customAlert('สำเร็จ', `บันทึกยอดเงินเบิกเกินให้ลูกค้า ${email} เรียบร้อยแล้ว`);
      fetchCredits();
    } catch (err) {
      await customAlert('เกิดข้อผิดพลาด', err.message);
    }
  }
}

// Adjust Credit (Manual adjustment)
window.adjustCredit = async (email, currentBalance) => {
  const { customPrompt, customAlert } = await import('./ui_utils.js');
  
  const newVal = await customPrompt(
    'ปรับยอดเงินเบิกเกิน', 
    `ลูกค้าราย: ${email}\nระบุยอดใหม่ (0 เพื่อล้างยอด):`, 
    currentBalance
  );
  
  if (newVal === null) return;
  const balance = parseFloat(newVal);
  if (isNaN(balance)) return;

  try {
    const { error } = await supabase
      .from('jkgold_branch_credits')
      .update({ balance, updated_at: new Date().toISOString() })
      .eq('branch_email', email);

    if (error) throw error;
    
    await customAlert('สำเร็จ', 'ปรับยอดเงินเบิกเกินเรียบร้อยแล้ว');
    fetchCredits();
  } catch (err) {
    await customAlert('เกิดข้อผิดพลาด', err.message);
  }
};

function formatNumber(num) {
  return new Intl.NumberFormat('th-TH').format(num);
}

searchBranch.addEventListener('input', () => {
  const val = searchBranch.value.toLowerCase();
  const filtered = allCredits.filter(t => t.branch_email.toLowerCase().includes(val));
  renderList(filtered);
});

init();
