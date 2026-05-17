/**
 * UI Utilities for Custom Premium Modals
 */

function createModalHTML() {
  if (document.getElementById('customModalOverlay')) return;

  const overlay = document.createElement('div');
  overlay.id = 'customModalOverlay';
  overlay.className = 'custom-modal-overlay';
  overlay.innerHTML = `
    <div class="custom-modal-box">
      <div id="customModalTitle" class="custom-modal-title">แจ้งเตือน</div>
      <div id="customModalText" class="custom-modal-text">ข้อความแจ้งเตือน...</div>
      <div id="customModalForm" style="display: none; flex-direction: column; gap: 0.75rem; margin: 1rem 0; width: 100%;">
        <div style="position: relative; width: 100%;">
          <input type="text" id="customModalSearch" placeholder="🔍 พิมพ์ค้นหาลูกค้า..." class="form-control" style="width: 100%; height: 50px; font-size: 1.1rem; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 0.5rem; color: white; padding-left: 1rem;">
          <div id="customModalSearchResults" style="display: none; position: absolute; top: 55px; left: 0; right: 0; background: #1a1a1a; border: 1px solid rgba(255,255,255,0.1); border-radius: 0.5rem; max-height: 200px; overflow-y: auto; z-index: 1001; box-shadow: 0 10px 30px rgba(0,0,0,0.5);"></div>
        </div>
        <input type="number" id="customModalInput" class="form-control" style="width: 100%; height: 50px; font-size: 1.2rem; text-align: center; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 0.5rem; color: white;">
      </div>
      <div id="customModalActions" class="custom-modal-actions">
        <button id="customModalCancel" class="modal-btn modal-btn-cancel">ยกเลิก</button>
        <button id="customModalConfirm" class="modal-btn modal-btn-confirm">ตกลง</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
}

export function customConfirm(title, message) {
  createModalHTML();
  const overlay = document.getElementById('customModalOverlay');
  const titleEl = document.getElementById('customModalTitle');
  const textEl = document.getElementById('customModalText');
  const confirmBtn = document.getElementById('customModalConfirm');
  const cancelBtn = document.getElementById('customModalCancel');

  titleEl.textContent = title;
  textEl.textContent = message;
  cancelBtn.style.display = 'block';
  confirmBtn.textContent = 'ตกลง';

  overlay.classList.add('active');

  return new Promise((resolve) => {
    const handleConfirm = () => {
      overlay.classList.remove('active');
      confirmBtn.removeEventListener('click', handleConfirm);
      cancelBtn.removeEventListener('click', handleCancel);
      resolve(true);
    };
    const handleCancel = () => {
      overlay.classList.remove('active');
      confirmBtn.removeEventListener('click', handleConfirm);
      cancelBtn.removeEventListener('click', handleCancel);
      resolve(false);
    };

    confirmBtn.addEventListener('click', handleConfirm);
    cancelBtn.addEventListener('click', handleCancel);
  });
}

export function customAlert(title, message) {
  createModalHTML();
  const overlay = document.getElementById('customModalOverlay');
  const titleEl = document.getElementById('customModalTitle');
  const textEl = document.getElementById('customModalText');
  const confirmBtn = document.getElementById('customModalConfirm');
  const cancelBtn = document.getElementById('customModalCancel');

  titleEl.textContent = title;
  textEl.textContent = message;
  cancelBtn.style.display = 'none'; // No cancel for alert
  confirmBtn.textContent = 'ปิด';

  overlay.classList.add('active');

  return new Promise((resolve) => {
    const handleClose = () => {
      overlay.classList.remove('active');
      confirmBtn.removeEventListener('click', handleClose);
      resolve();
    };
    confirmBtn.addEventListener('click', handleClose);
  });
}

export function customPrompt(title, message, defaultValue = '') {
  createModalHTML();
  const overlay = document.getElementById('customModalOverlay');
  const titleEl = document.getElementById('customModalTitle');
  const textEl = document.getElementById('customModalText');
  const inputEl = document.getElementById('customModalInput');
  const confirmBtn = document.getElementById('customModalConfirm');
  const cancelBtn = document.getElementById('customModalCancel');

  titleEl.textContent = title;
  textEl.textContent = message;
  inputEl.value = defaultValue;
  inputEl.style.display = 'block';
  cancelBtn.style.display = 'block';
  confirmBtn.textContent = 'บันทึก';

  overlay.classList.add('active');
  inputEl.focus();

  return new Promise((resolve) => {
    const handleConfirm = () => {
      const val = inputEl.value;
      overlay.classList.remove('active');
      inputEl.style.display = 'none';
      confirmBtn.removeEventListener('click', handleConfirm);
      cancelBtn.removeEventListener('click', handleCancel);
      resolve(val);
    };
    const handleCancel = () => {
      overlay.classList.remove('active');
      inputEl.style.display = 'none';
      confirmBtn.removeEventListener('click', handleConfirm);
      cancelBtn.removeEventListener('click', handleCancel);
      resolve(null);
    };

    confirmBtn.addEventListener('click', handleConfirm);
    cancelBtn.addEventListener('click', handleCancel);
  });
}

export function customForm(title, message, options = []) {
  createModalHTML();
  const overlay = document.getElementById('customModalOverlay');
  const titleEl = document.getElementById('customModalTitle');
  const textEl = document.getElementById('customModalText');
  const formEl = document.getElementById('customModalForm');
  const searchEl = document.getElementById('customModalSearch');
  const resultsEl = document.getElementById('customModalSearchResults');
  const inputEl = document.getElementById('customModalInput');
  const confirmBtn = document.getElementById('customModalConfirm');
  const cancelBtn = document.getElementById('customModalCancel');

  titleEl.textContent = title;
  textEl.textContent = message;
  
  let selectedValue = '';
  searchEl.value = '';
  resultsEl.style.display = 'none';

  const renderResults = (filter = '') => {
    const filtered = options.filter(opt => opt.label.toLowerCase().includes(filter.toLowerCase()));
    if (filtered.length === 0) {
      resultsEl.style.display = 'none';
      return;
    }
    resultsEl.innerHTML = filtered.map(opt => `
      <div class="search-item" style="padding: 1rem; cursor: pointer; border-bottom: 1px solid rgba(255,255,255,0.03); transition: background 0.2s;" data-value="${opt.value}">
        ${opt.label}
      </div>
    `).join('');
    resultsEl.style.display = 'block';

    resultsEl.querySelectorAll('.search-item').forEach(item => {
      item.onclick = () => {
        selectedValue = item.getAttribute('data-value');
        searchEl.value = item.textContent.trim();
        resultsEl.style.display = 'none';
      };
      item.onmouseover = () => item.style.background = 'rgba(255,255,255,0.05)';
      item.onmouseout = () => item.style.background = 'transparent';
    });
  };

  searchEl.oninput = () => renderResults(searchEl.value);
  searchEl.onfocus = () => renderResults(searchEl.value);

  formEl.style.display = 'flex';
  inputEl.style.display = 'block';
  inputEl.value = '';
  inputEl.placeholder = 'ระบุจำนวนเงิน...';
  
  cancelBtn.style.display = 'block';
  confirmBtn.textContent = 'บันทึก';

  overlay.classList.add('active');

  return new Promise((resolve) => {
    const handleConfirm = () => {
      const inputValue = inputEl.value;
      
      if (!selectedValue && searchEl.value) {
        // Fallback: if user typed something but didn't click, use the typed value
        selectedValue = searchEl.value;
      }

      if (!selectedValue) {
        alert('กรุณาเลือกลูกค้า');
        return;
      }

      overlay.classList.remove('active');
      formEl.style.display = 'none';
      confirmBtn.removeEventListener('click', handleConfirm);
      cancelBtn.removeEventListener('click', handleCancel);
      resolve({ selectedValue, inputValue });
    };
    const handleCancel = () => {
      overlay.classList.remove('active');
      formEl.style.display = 'none';
      confirmBtn.removeEventListener('click', handleConfirm);
      cancelBtn.removeEventListener('click', handleCancel);
      resolve(null);
    };

    confirmBtn.addEventListener('click', handleConfirm);
    cancelBtn.addEventListener('click', handleCancel);
  });
}
