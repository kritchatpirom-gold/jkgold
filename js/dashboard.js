import { checkSession, logout, supabase } from './auth.js';

// Elements
const layout = document.getElementById('dashboardLayout');
const logoutBtn = document.getElementById('logoutBtn');
const datetimeDisplay = document.getElementById('datetimeDisplay');
const adminCalendarBtn = document.getElementById('adminCalendarBtn');

// Sidebar Elements
const totalWeightDisplay = document.getElementById('totalWeightDisplay');
const totalValueDisplay = document.getElementById('totalValueDisplay');
const avgGoldPriceDisplay = document.getElementById('avgGoldPriceDisplay');
const avgSilverPriceDisplay = document.getElementById('avgSilverPriceDisplay');
const transactionList = document.getElementById('transactionList');

// Gold Elements
const goldBuy = document.getElementById('goldBuy');
const goldSell = document.getElementById('goldSell');
const jkGoldBuy = document.getElementById('jkGoldBuy');
const jkSilverBuy = document.getElementById('jkSilverBuy');
const sellBtn = document.getElementById('sellBtn');
const sellSilverBtn = document.getElementById('sellSilverBtn');

// Silver Elements
const silverPrice = document.getElementById('silverPrice');
const silverChangeBox = document.getElementById('silverChangeBox');
const silverChangeArrow = document.getElementById('silverChangeArrow');
const silverChange = document.getElementById('silverChange');

let isAuth = false;
let isAdmin = false;

// Initialization
async function init() {
  const session = await checkSession();
  if (!session) {
    window.location.href = '/';
    return;
  }
  isAuth = true;
  const currentUserEmail = session.user.email;
  isAdmin = currentUserEmail === 'admin@jkgold.com';
  
  // Update User Display
  const userDisplay = document.getElementById('userEmailDisplay');
  if (userDisplay) userDisplay.textContent = `User: ${currentUserEmail}`;

  if (isAdmin) {
    const goldTitle = document.getElementById('jkGoldTitle');
    const silverTitle = document.getElementById('jkSilverTitle');
    if (goldTitle) goldTitle.textContent = 'ยอดซื้อทองคำรวมวันนี้';
    if (silverTitle) silverTitle.textContent = 'ยอดซื้อซิลเวอร์รวมวันนี้';
    
    // Hide sell buttons for admin
    if (sellBtn) sellBtn.style.display = 'none';
    if (sellSilverBtn) sellSilverBtn.style.display = 'none';

    // Rename button for admin
    if (adminCalendarBtn) adminCalendarBtn.textContent = '📅 ตรวจสอบการจ่ายเงิน';

    // Show Admin Pay Buttons
    const adminPayBtn = document.getElementById('adminPayBtn');
    const adminPaySilverBtn = document.getElementById('adminPaySilverBtn');
    if (adminPayBtn) {
      adminPayBtn.style.display = 'block';
      adminPayBtn.onclick = () => window.location.href = '/admin_calendar.html';
    }
    if (adminPaySilverBtn) {
      adminPaySilverBtn.style.display = 'block';
      adminPaySilverBtn.onclick = () => window.location.href = '/admin_calendar.html';
    }
  } else {
    if (adminCalendarBtn) adminCalendarBtn.textContent = '📅 ตรวจสอบการรับเงิน';
    const adminPayBtn = document.getElementById('adminPayBtn');
    const adminPaySilverBtn = document.getElementById('adminPaySilverBtn');
    if (adminPayBtn) adminPayBtn.style.display = 'none';
    if (adminPaySilverBtn) adminPaySilverBtn.style.display = 'none';
  }
  
  layout.style.display = 'flex';

  // Setup logout
  logoutBtn.addEventListener('click', async () => {
    await logout();
    window.location.href = '/';
  });

  adminCalendarBtn.addEventListener('click', () => {
    window.location.href = '/admin_calendar.html';
  });

  // Everyone can see the calendar to check payments
  adminCalendarBtn.style.display = 'block';

  const adminReportsBtn = document.getElementById('adminReportsBtn');
  if (adminReportsBtn) {
    adminReportsBtn.style.display = 'block';
    adminReportsBtn.addEventListener('click', () => {
      window.location.href = '/reports.html';
    });
  }

  // Setup sell buttons
  sellBtn.addEventListener('click', () => {
    const currentPriceText = jkGoldBuy.textContent.replace(/,/g, '');
    const price = parseFloat(currentPriceText);
    if (!isNaN(price)) {
      window.location.href = `/sell.html?price=${price}&type=gold`;
    } else {
      alert('ยังไม่สามารถดึงราคาได้ โปรดรอสักครู่');
    }
  });

  sellSilverBtn.addEventListener('click', () => {
    const currentPriceText = jkSilverBuy.textContent.replace(/,/g, '');
    const price = parseFloat(currentPriceText);
    if (!isNaN(price)) {
      window.location.href = `/sell.html?price=${price}&type=silver`;
    } else {
      alert('ยังไม่สามารถดึงราคาได้ โปรดรอสักครู่');
    }
  });

  // Start updating time
  setInterval(updateTime, 1000);
  updateTime();

  // Start polling APIs
  fetchData();
  fetchSalesHistory(currentUserEmail);
  setInterval(() => {
    fetchData();
    fetchSalesHistory(currentUserEmail);
  }, 5000);
}

function updateTime() {
  const now = new Date();
  datetimeDisplay.textContent = now.toLocaleString('th-TH');
}

function formatNumber(num) {
  return new Intl.NumberFormat('th-TH').format(num);
}

function animateUpdate(element, newValue) {
  if (element.textContent !== newValue && element.textContent !== '---') {
    element.classList.remove('blink');
    void element.offsetWidth; // trigger reflow
    element.classList.add('blink');
  }
  element.textContent = newValue;
}

async function fetchData() {
  if (!isAuth) return;

  try {
    // Fetch Gold
    const goldRes = await fetch('https://jkgold.kritgold.workers.dev/?t=' + Date.now(), { cache: 'no-store' });
    if (goldRes.ok) {
      const goldData = await goldRes.json();

      if (goldData.bar96) {
        animateUpdate(goldBuy, formatNumber(goldData.bar96.tin));
        animateUpdate(goldSell, formatNumber(goldData.bar96.tout));
        if (!isAdmin) {
          animateUpdate(jkGoldBuy, formatNumber(goldData.bar96.tin));
        }
      }
    }
  } catch (err) {
    console.error('Error fetching gold data:', err);
  }

  try {
    // Fetch Silver
    const silverRes = await fetch('https://jksilver.kritgold.workers.dev/?t=' + Date.now(), { cache: 'no-store' });
    if (silverRes.ok) {
      const silverData = await silverRes.json();
      if (silverData.items && silverData.items.length > 0) {
        const item = silverData.items[0];

        const silverPriceKg = Math.round(item.xagPrice * 32.1507);
        animateUpdate(silverPrice, formatNumber(silverPriceKg));
        if (!isAdmin) {
          animateUpdate(jkSilverBuy, formatNumber(silverPriceKg));
        }

        const chgKg = Math.round(item.chgXag * 32.1507);
        animateUpdate(silverChange, formatNumber(Math.abs(chgKg)));

        if (chgKg > 0) {
          silverChangeBox.className = 'change-box up';
          silverChangeArrow.textContent = '▲';
        } else if (chgKg < 0) {
          silverChangeBox.className = 'change-box down';
          silverChangeArrow.textContent = '▼';
        } else {
          silverChangeBox.className = 'change-box';
          silverChangeArrow.textContent = '-';
        }
      }
    }
  } catch (err) {
    console.error('Error fetching silver data:', err);
  }
}

async function fetchSalesHistory(email) {
  try {
    let query = supabase
      .from('jkgold_sales_transactions')
      .select('*');

    // ถ้าไม่ใช่ Admin ให้กรองเอาเฉพาะของตัวเอง
    if (!isAdmin) {
      query = query.eq('branch_email', email);
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching history:', error);
      return;
    }

    if (!data || data.length === 0) {
      totalWeightDisplay.innerHTML = `0.000 <small>กรัม</small>`;
      const silverWeightEl = document.getElementById('totalSilverWeightDisplay');
      if (silverWeightEl) silverWeightEl.innerHTML = `0.000 <small>กก.</small>`;
      totalValueDisplay.innerHTML = `0.00 <small>บาท</small>`;
      avgGoldPriceDisplay.innerHTML = `0 <small>บาท/บาททอง</small>`;
      avgSilverPriceDisplay.innerHTML = `0 <small>บาท/กก.</small>`;
      transactionList.innerHTML = '<div class="loading-text">ยังไม่มีรายการขาย</div>';
      return;
    }

    let totalWeightGold = 0;
    let totalWeightSilver = 0;
    let totalValue = 0;
    let totalValueGold = 0;
    let totalValueSilver = 0;
    let sumLockedPriceGold = 0;
    let countGold = 0;
    let sumLockedPriceSilver = 0;
    let countSilver = 0;

    transactionList.innerHTML = '';

    data.forEach(item => {
      const isSilver = item.asset_type === 'silver';
      if (isSilver) {
        totalWeightSilver += Number(item.amount);
        sumLockedPriceSilver += Number(item.locked_price);
        countSilver++;
        totalValueSilver += Number(item.total_value);
      } else {
        totalWeightGold += Number(item.amount);
        sumLockedPriceGold += Number(item.locked_price);
        countGold++;
        totalValueGold += Number(item.total_value);
      }
      totalValue += Number(item.total_value);

      const d = new Date(item.created_at);
      const dateStr = d.toLocaleDateString('th-TH');
      const timeStr = d.toLocaleTimeString('th-TH');

      const unit = isSilver ? 'กก.' : 'กรัม';
      const typeLabel = isSilver ? '[เงิน]' : '[ทอง]';

      const el = document.createElement('div');
      el.className = 'transaction-item';
      el.innerHTML = `
        <div class="transaction-time">
          ${dateStr} ${timeStr} ${typeLabel}
          ${isAdmin ? `<br><small style="color:var(--gold-color)">${item.branch_email}</small>` : ''}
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
      transactionList.appendChild(el);
    });

    const avgPriceGold = countGold > 0 ? sumLockedPriceGold / countGold : 0;
    const avgPriceSilver = countSilver > 0 ? sumLockedPriceSilver / countSilver : 0;

    totalWeightDisplay.innerHTML = `${formatNumber(totalWeightGold)} <small>กรัม</small>`;
    const silverWeightEl = document.getElementById('totalSilverWeightDisplay');
    if (silverWeightEl) {
      silverWeightEl.innerHTML = `${formatNumber(totalWeightSilver)} <small>กก.</small>`;
    }
    totalValueDisplay.innerHTML = `${formatNumber(totalValue)} <small>บาท</small>`;
    avgGoldPriceDisplay.innerHTML = `${formatNumber(avgPriceGold)} <small>บาท/บาททอง</small>`;
    avgSilverPriceDisplay.innerHTML = `${formatNumber(avgPriceSilver)} <small>บาท/กก.</small>`;

    // If admin, update the main large panels with total values
    if (isAdmin) {
      animateUpdate(document.getElementById('jkGoldBuy'), formatNumber(totalValueGold));
      animateUpdate(document.getElementById('jkSilverBuy'), formatNumber(totalValueSilver));
    }

  } catch (err) {
    console.error('Error in fetchSalesHistory:', err);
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
    // Refresh history
    const session = await checkSession();
    fetchSalesHistory(session.user.email);
  } catch (err) {
    await customAlert('เกิดข้อผิดพลาด', 'ลบไม่สำเร็จ: ' + err.message);
  }
};

// Run
init();
