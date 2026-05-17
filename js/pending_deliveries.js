/**
 * JKGOLD Pending Deliveries Logic (Modern UI + Date Filter)
 */

const pendingList = document.getElementById('pendingList');
const totalPendingValue = document.getElementById('totalPendingValue');
const pendingCount = document.getElementById('pendingCount');
const searchBranch = document.getElementById('searchBranch');
const filterDate = document.getElementById('filterDate');
const clearFilters = document.getElementById('clearFilters');

let allPending = [];

async function init() {
  const { checkSession, supabase: sb } = await import('./auth.js');
  window.supabase = sb;
  const session = await checkSession();
  
  window.isAdmin = session && session.user.email === 'admin@jkgold.com';
  window.currentUserEmail = session ? session.user.email : null;

  // If not admin, hide search/filter section and some actions
  if (!window.isAdmin) {
    const searchArea = document.querySelector('.search-box')?.parentElement;
    if (searchArea) searchArea.style.display = 'none';
  }
  
  // Set default date to today
  const today = new Date().toISOString().split('T')[0];
  filterDate.value = today;

  fetchPending();
}

async function fetchPending() {
  try {
    const { data, error } = await supabase
      .from('jkgold_sales_transactions')
      .select('*')
      .eq('status', 'locked')
      .order('created_at', { ascending: false });

    if (error) throw error;
    
    allPending = data;
    applyFilters(); // Apply default filters (today's date)
  } catch (err) {
    console.error(err);
    pendingList.innerHTML = `<div class="error-text">เกิดข้อผิดพลาด: ${err.message}</div>`;
  }
}

function renderList(data) {
  pendingList.innerHTML = '';
  
  if (data.length === 0) {
    pendingList.innerHTML = '<div class="no-data">ไม่พบรายการค้างส่งตามเงื่อนไขที่ระบุ ✨</div>';
    totalPendingValue.innerHTML = `0 <small style="font-size: 1.5rem; font-weight: 400; opacity: 0.5;">บาท</small>`;
    pendingCount.textContent = `0 รายการค้างส่ง`;
    const branchSummaryCount = document.getElementById('branchSummaryCount');
    if (branchSummaryCount) branchSummaryCount.textContent = `จากลูกค้า 0 ราย`;
    return;
  }

  // Group by branch
  const grouped = data.reduce((acc, item) => {
    if (!acc[item.branch_email]) acc[item.branch_email] = [];
    acc[item.branch_email].push(item);
    return acc;
  }, {});

  let grandTotalValue = 0;
  
  Object.keys(grouped).sort().forEach(email => {
    const branchItems = grouped[email];
    const branchTotalValue = branchItems.reduce((sum, i) => sum + Number(i.total_value), 0);
    grandTotalValue += branchTotalValue;

    const branchCard = document.createElement('div');
    branchCard.className = 'pending-branch-card';
    
    branchCard.innerHTML = `
      <div class="branch-header">
        <div class="branch-name">${email}</div>
        <div class="branch-summary-info">
          <div style="font-size: 0.75rem; color: var(--text-secondary);">ค้างรวม (${branchItems.length} รายการ)</div>
          <div style="font-weight: 800; color: var(--down-color); font-size: 1.25rem;">${formatNumber(branchTotalValue)} บ.</div>
        </div>
      </div>
      
      <div style="padding: 0.75rem 0;">
        ${branchItems.map(item => {
          const d = new Date(item.created_at);
          const unit = item.asset_type === 'silver' ? 'กก.' : 'กรัม';
          const typeLabel = item.asset_type === 'silver' ? 'เงิน' : 'ทอง';
          return `
            <div class="pending-item-row">
              <div class="item-main-info" style="flex: 2;">
                <div class="item-date">${d.toLocaleDateString('th-TH')} | ${d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.</div>
                <div class="item-asset">${typeLabel} ${formatNumber(item.amount)} ${unit}</div>
              </div>
              <div class="item-value-info" style="flex: 1.5; text-align: right; padding-right: ${window.isAdmin ? '1.5rem' : '0'};">
                <div class="item-locked-price">Lock: ${formatNumber(item.locked_price)} บ.</div>
                <div class="item-total-price">${formatNumber(item.total_value)} บ.</div>
              </div>
              ${window.isAdmin ? `
              <div class="item-actions" style="flex: 0; white-space: nowrap;">
                <button class="btn" style="padding: 0.6rem 1.2rem; font-size: 0.8rem; background: var(--up-color); color: black; border-radius: 0.5rem; width: 120px; font-weight: 700;" 
                  onclick="window.confirmItemDelivery('${item.id}', '${email}', ${item.amount}, '${unit}')">
                  รับของแล้ว
                </button>
              </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
      
      <div class="branch-actions">
        <a href="admin_calendar.html" class="btn-manage" style="background: rgba(255,255,255,0.05); color: white; border: 1px solid rgba(255,255,255,0.1); box-shadow: none;">ไปหน้าปฏิทิน</a>
      </div>
    `;
    pendingList.appendChild(branchCard);
  });

  totalPendingValue.innerHTML = `${formatNumber(grandTotalValue)} <small style="font-size: 1.5rem; font-weight: 400; opacity: 0.5;">บาท</small>`;
  pendingCount.textContent = `${data.length} รายการค้างส่ง`;
  const branchSummaryCount = document.getElementById('branchSummaryCount');
  if (branchSummaryCount) {
    branchSummaryCount.textContent = `จากลูกค้า ${Object.keys(grouped).length} ราย`;
  }
}

// Global filter function
function applyFilters() {
  const searchVal = searchBranch.value.toLowerCase();
  const dateVal = filterDate.value;

  const filtered = allPending.filter(t => {
    const matchesSearch = t.branch_email.toLowerCase().includes(searchVal);
    
    let matchesDate = true;
    if (dateVal) {
      const itemDate = new Date(t.created_at).toISOString().split('T')[0];
      matchesDate = itemDate === dateVal;
    }
    
    return matchesSearch && matchesDate;
  });

  renderList(filtered);
}

// Individual Item Delivery Confirmation
window.confirmItemDelivery = async (id, email, amount, unit) => {
  const { customConfirm, customAlert } = await import('./ui_utils.js');

  const confirmed = await customConfirm('ยืนยันการรับของ', `ยืนยันว่าได้รับของจาก ${email} จำนวน ${formatNumber(amount)} ${unit} เรียบร้อยแล้ว?`);
  if (!confirmed) return;

  try {
    const { error } = await supabase
      .from('jkgold_sales_transactions')
      .update({ status: 'completed' })
      .eq('id', id);

    if (error) throw error;
    
    await customAlert('สำเร็จ', 'บันทึกการรับของเรียบร้อยแล้ว');
    fetchPending(); // Refresh list
  } catch (err) {
    await customAlert('เกิดข้อผิดพลาด', err.message);
  }
};

function formatNumber(num) {
  return new Intl.NumberFormat('th-TH').format(num);
}

// Event Listeners
searchBranch.addEventListener('input', applyFilters);
filterDate.addEventListener('change', applyFilters);
clearFilters.addEventListener('click', () => {
  searchBranch.value = '';
  filterDate.value = '';
  renderList(allPending);
});

init();
