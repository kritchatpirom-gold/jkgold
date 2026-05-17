import { checkSession, logout, supabase } from './auth.js';

// Elements
const layout = document.getElementById('sellLayout');
const logoutBtn = document.getElementById('logoutBtn');
const cancelBtn = document.getElementById('cancelBtn');
const confirmBtn = document.getElementById('confirmBtn');
const lockedPriceDisplay = document.getElementById('lockedPriceDisplay');
const amountInput = document.getElementById('amountInput');
const totalValueDisplay = document.getElementById('totalValueDisplay');
const errorMessage = document.getElementById('errorMessage');
const assetTypeTitle = document.getElementById('assetTypeTitle');
const weightLabel = document.getElementById('weightLabel');
const sellBox = document.getElementById('sellBox');

let currentUserEmail = '';
let lockedPrice = 0;
let assetType = 'gold'; // default
let isSilver = false;
let userCreditBalance = 0;

const creditBadge = document.getElementById('creditBadge');
const currentCreditDisplay = document.getElementById('currentCreditDisplay');

// Initialization
async function init() {
  const session = await checkSession();
  if (!session) {
    window.location.href = '/';
    return;
  }
  currentUserEmail = session.user.email;

  // Get params from URL
  const urlParams = new URLSearchParams(window.location.search);
  const priceParam = urlParams.get('price');
  assetType = urlParams.get('type') || 'gold';
  isSilver = assetType === 'silver';

  if (!priceParam || isNaN(parseFloat(priceParam))) {
    alert('ไม่พบราคาที่ล็อคไว้ กรุณากลับไปเริ่มใหม่');
    window.location.href = '/dashboard.html';
    return;
  }

  lockedPrice = parseFloat(priceParam);
  lockedPriceDisplay.textContent = new Intl.NumberFormat('th-TH').format(lockedPrice);

  // Update UI for Silver
  if (isSilver) {
    assetTypeTitle.textContent = 'ราคาซิลเวอร์ JK Gold ล็อคไว้ที่';
    weightLabel.textContent = 'จำนวนน้ำหนักสุทธิ (กิโลกรัม)';
    lockedPriceDisplay.style.color = 'var(--silver-color)';
    sellBox.style.borderColor = 'var(--silver-color)';
    confirmBtn.style.background = 'linear-gradient(135deg, #e2e8f0 0%, #94a3b8 100%)';
  }

  // Fetch current credit
  fetchUserCredit();

  layout.style.display = 'flex';

  // Setup logic
  logoutBtn.addEventListener('click', async () => {
    await logout();
    window.location.href = '/';
  });

  cancelBtn.addEventListener('click', () => {
    window.location.href = '/dashboard.html';
  });

  amountInput.addEventListener('input', calculateTotal);

  confirmBtn.addEventListener('click', saveTransaction);
}

async function fetchUserCredit() {
  try {
    const { data } = await supabase
      .from('jkgold_branch_credits')
      .select('balance')
      .eq('branch_email', currentUserEmail)
      .maybeSingle();
    
    if (data && data.balance > 0) {
      userCreditBalance = Number(data.balance);
      currentCreditDisplay.textContent = new Intl.NumberFormat('th-TH').format(userCreditBalance);
      creditBadge.style.display = 'inline-block';
    }
  } catch (err) {
    console.error('Error fetching credit:', err);
  }
}

function calculateTotal() {
  const amountBaht = parseFloat(amountInput.value);
  if (isNaN(amountBaht) || amountBaht <= 0) {
    totalValueDisplay.textContent = '0.000';
    return;
  }

  // Calculate weight based on type
  // Gold: price per Baht (15.244g)
  // Silver: price per Kg
  const totalWeight = isSilver ? (amountBaht / lockedPrice) : (amountBaht / lockedPrice) * 15.244;
  totalValueDisplay.textContent = new Intl.NumberFormat('th-TH', { minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(totalWeight);
}

async function saveTransaction() {
  errorMessage.textContent = '';
  errorMessage.style.color = 'var(--down-color)';

  const amountBaht = parseFloat(amountInput.value);
  if (isNaN(amountBaht) || amountBaht < 100000) {
    errorMessage.textContent = 'กรุณาระบุยอดขั้นต่ำ 100,000 บาท';
    return;
  }

  const totalWeight = isSilver ? (amountBaht / lockedPrice) : (amountBaht / lockedPrice) * 15.244;

  confirmBtn.disabled = true;
  confirmBtn.textContent = 'กำลังบันทึก...';

  try {
    // 1. เช็คยอดเงินค้าง (Credit)
    const { data: creditData } = await supabase
      .from('jkgold_branch_credits')
      .select('balance')
      .eq('branch_email', currentUserEmail)
      .single();

    let creditUsed = 0;
    let newCreditBalance = creditData ? Number(creditData.balance) : 0;

    if (newCreditBalance > 0) {
      if (newCreditBalance >= amountBaht) {
        creditUsed = amountBaht;
        newCreditBalance -= amountBaht;
      } else {
        creditUsed = newCreditBalance;
        newCreditBalance = 0;
      }
    }

    // 2. บันทึกรายการขาย
    const { error: insertError } = await supabase
      .from('jkgold_sales_transactions')
      .insert([
        {
          branch_email: currentUserEmail,
          locked_price: lockedPrice,
          amount: totalWeight,
          total_value: amountBaht,
          asset_type: assetType,
          paid_amount: creditUsed, // เริ่มต้นจ่ายด้วยเครดิตที่มี
          status: 'locked'
        }
      ]);

    if (insertError) throw insertError;

    // 3. อัปเดตยอด Credit
    if (creditUsed > 0) {
      await supabase
        .from('jkgold_branch_credits')
        .update({ 
          balance: newCreditBalance,
          updated_at: new Date().toISOString()
        })
        .eq('branch_email', currentUserEmail);
      const { customAlert } = await import('./ui_utils.js');
      await customAlert('หักยอดเงินเบิกเกิน', `ใช้ยอดเงินเบิกเกิน (Credit) หักลบไปจำนวน ${new Intl.NumberFormat('th-TH').format(creditUsed)} บาท`);
    }

    errorMessage.style.color = 'var(--up-color)';
    errorMessage.textContent = 'บันทึกข้อมูลสำเร็จ! กำลังกลับสู่หน้าหลัก...';

    // 4. เช็คยอดและแจ้งเตือน LINE
    try {
      const { checkAndNotifyThreshold } = await import('./notifications.js');
      await checkAndNotifyThreshold(supabase, amountBaht);
    } catch (notifyErr) {
      console.error('Notification error:', notifyErr);
    }

    setTimeout(() => {
      window.location.href = '/dashboard.html';
    }, 2000);

  } catch (err) {
    console.error(err);
    errorMessage.textContent = 'เกิดข้อผิดพลาด: ' + err.message;
    confirmBtn.disabled = false;
    confirmBtn.textContent = 'ยืนยันการขาย (บันทึกข้อมูล)';
  }
}

// Run
init();
