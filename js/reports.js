import { checkSession, logout, supabase } from '/js/auth.js';

let currentUserEmail = '';
let isAdmin = false;

// UI Elements
const reportDate = document.getElementById('reportDate');
const filterBranchInput = document.getElementById('filterBranchInput');
const customDropdown = document.getElementById('customDropdown');
const filterType = document.getElementById('filterType');
const searchBtn = document.getElementById('searchBtn');
const reportContent = document.getElementById('reportContent');
const noDataText = document.getElementById('noDataText');
const userDisplay = document.getElementById('userEmailDisplay');
const logoutBtn = document.getElementById('logoutBtn');

// Report Results
const resGoldWeight = document.getElementById('resGoldWeight');
const resSilverWeight = document.getElementById('resSilverWeight');
const resTotalValue = document.getElementById('resTotalValue');
const resAvgGold = document.getElementById('resAvgGold');
const resAvgSilver = document.getElementById('resAvgSilver');
const reportTransactionList = document.getElementById('reportTransactionList');
const displayDateText = document.getElementById('displayDateText');

async function init() {
  const session = await checkSession();
  if (!session) {
    window.location.href = '/index.html';
    return;
  }

  currentUserEmail = session.user.email;
  isAdmin = currentUserEmail === 'admin@jkgold.com';

  if (userDisplay) userDisplay.textContent = `User: ${currentUserEmail}`;

  // If not admin, hide branch filter and lock to self
  if (!isAdmin) {
    const branchFilterGroup = filterBranchInput.closest('.form-group');
    if (branchFilterGroup) branchFilterGroup.style.display = 'none';
    filterBranchInput.value = currentUserEmail;
  }

  // Default to today (local time)
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const today = `${year}-${month}-${day}`;

  reportDate.value = today;

  await loadBranches();
  fetchReport(today);

  searchBtn.onclick = () => fetchReport(reportDate.value);
  logoutBtn.onclick = logout;

  // Custom Dropdown Events
  filterBranchInput.addEventListener('focus', () => {
    showDropdown();
  });

  filterBranchInput.addEventListener('input', () => {
    filterDropdown();
  });

  document.addEventListener('click', (e) => {
    if (!filterBranchInput.contains(e.target) && !customDropdown.contains(e.target)) {
      customDropdown.style.display = 'none';
    }
  });
}

let allBranches = [];

async function loadBranches() {
  try {
    const { data } = await supabase.from('jkgold_branches').select('email');
    if (data) {
      allBranches = ['ทั้งหมด', ...data.map(b => b.email)];
      renderDropdown(allBranches);
    }
  } catch (err) {
    console.error('Error loading branches:', err);
  }
}

function renderDropdown(list) {
  customDropdown.innerHTML = '';
  list.forEach(item => {
    const el = document.createElement('div');
    el.className = 'dropdown-item';
    el.style.padding = '12px 15px';
    el.style.cursor = 'pointer';
    el.style.borderBottom = '1px solid rgba(255,255,255,0.05)';
    el.style.color = item === 'ทั้งหมด' ? 'var(--gold-color)' : 'white';
    el.textContent = item;

    el.onmouseover = () => el.style.background = 'rgba(255,215,0,0.1)';
    el.onmouseout = () => el.style.background = 'transparent';

    el.onclick = () => {
      filterBranchInput.value = item;
      customDropdown.style.display = 'none';
    };
    customDropdown.appendChild(el);
  });
}

function showDropdown() {
  customDropdown.style.display = 'block';
  filterDropdown();
}

function filterDropdown() {
  const val = filterBranchInput.value.toLowerCase();
  const filtered = allBranches.filter(b => b.toLowerCase().includes(val));
  renderDropdown(filtered);
  customDropdown.style.display = filtered.length > 0 ? 'block' : 'none';
}

function formatNumber(num) {
  return new Intl.NumberFormat('th-TH').format(num);
}

async function fetchReport(dateStr) {
  if (!dateStr) return;

  reportContent.style.display = 'none';
  noDataText.style.display = 'none';

  const startOfDay = new Date(dateStr);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(dateStr);
  endOfDay.setHours(23, 59, 59, 999);

  try {
    const { data, error } = await supabase
      .from('jkgold_sales_transactions')
      .select('*')
      .gte('created_at', startOfDay.toISOString())
      .lte('created_at', endOfDay.toISOString())
      .order('created_at', { ascending: false });

    if (error) throw error;

    let filteredData = data;
    const branchVal = filterBranchInput.value;
    const typeVal = filterType.value;

    if (branchVal && branchVal !== 'ทั้งหมด') {
      filteredData = filteredData.filter(item => item.branch_email.toLowerCase().includes(branchVal.toLowerCase()));
    }
    if (typeVal !== 'all') {
      filteredData = filteredData.filter(item => item.asset_type === typeVal);
    }

    if (!filteredData || filteredData.length === 0) {
      noDataText.style.display = 'block';
      return;
    }

    displayDateText.textContent = new Date(dateStr).toLocaleDateString('th-TH', {
      year: 'numeric', month: 'long', day: 'numeric'
    });

    let goldW = 0, silverW = 0, totalV = 0;
    let goldL = 0, goldC = 0, silverL = 0, silverC = 0;

    reportTransactionList.innerHTML = '';

    filteredData.forEach(item => {
      const isSilver = item.asset_type === 'silver';
      if (isSilver) {
        silverW += Number(item.amount);
        silverL += Number(item.locked_price);
        silverC++;
      } else {
        goldW += Number(item.amount);
        goldL += Number(item.locked_price);
        goldC++;
      }
      totalV += Number(item.total_value);

      const d = new Date(item.created_at);
      const timeStr = d.toLocaleTimeString('th-TH');
      const unit = isSilver ? 'กก.' : 'กรัม';
      const typeLabel = isSilver ? '[เงิน]' : '[ทอง]';

      const el = document.createElement('div');
      el.className = 'transaction-item';
      el.innerHTML = `
        <div class="transaction-time">
          ${timeStr} ${typeLabel} <br>
          <small style="color:var(--gold-color)">${item.branch_email}</small>
        </div>
        <div class="transaction-details">
          <span class="transaction-weight">${formatNumber(item.amount)} ${unit}</span>
          <span class="transaction-price">${formatNumber(item.total_value)} บ.</span>
          ${isAdmin ? `
            <button class="btn-delete" onclick="window.deleteTransaction('${item.id}', ${item.total_value})" title="ลบรายการนี้" style="background: none; border: none; color: var(--down-color); cursor: pointer; padding: 0 0 0 10px; font-size: 1.2rem;">
              🗑️
            </button>
          ` : ''}
        </div>
        <div class="transaction-locked">Locked: ${formatNumber(item.locked_price)} บ.</div>
      `;
      reportTransactionList.appendChild(el);
    });

    resGoldWeight.innerHTML = `${formatNumber(goldW)} <small>กรัม</small>`;
    resSilverWeight.innerHTML = `${formatNumber(silverW)} <small>กก.</small>`;
    resTotalValue.innerHTML = `${formatNumber(totalV)} <small>บาท</small>`;
    resAvgGold.innerHTML = `${formatNumber(goldC > 0 ? goldL / goldC : 0)} <small>บาท</small>`;
    resAvgSilver.innerHTML = `${formatNumber(silverC > 0 ? silverL / silverC : 0)} <small>บาท</small>`;

    reportContent.style.display = 'block';

  } catch (err) {
    console.error(err);
    alert('Error: ' + err.message);
  }
}

// Delete transaction (Admin only)
window.deleteTransaction = async (id, value) => {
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
    // Refresh current report
    const dateVal = document.getElementById('reportDate').value;
    if (dateVal) fetchReport(dateVal);
  } catch (err) {
    await customAlert('เกิดข้อผิดพลาด', 'ลบไม่สำเร็จ: ' + err.message);
  }
};

init();
