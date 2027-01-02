// ▼ 새로 배포한 Apps Script 웹 앱 URL을 넣으세요
const SYNC_URL = ORDER_WEBHOOK_URL;

window.BANK_INFO = { bankName: '농협', accountNumber: '20710252021261', accountHolder: '이강일' };
let adminPw = '';
let lastData = '';

async function api(body) {
  const res = await fetch(SYNC_URL, { method: 'POST', body: JSON.stringify({ ...body, pw: adminPw }) });
  const out = await res.json();
  if (!out.ok) throw new Error(out.error);
  return out;
}

async function pull() {
  const text = await (await fetch(SYNC_URL + '?t=' + Date.now())).text();
  const data = JSON.parse(text);
  if (text === lastData) return;
  lastData = text;
  if (data.products) products = data.products;
  if (data.site) siteConfig = { ...DEFAULT_SITE_CONFIG, ...data.site };
  if (selectedProduct) selectedProduct = products.find(p => p.id === selectedProduct.id) || selectedProduct;
  applySiteConfigToDom();
  renderProducts();
}

async function push(data, message) {
  try {
    await api({ action: 'save', data });
    applySiteConfigToDom();
    renderProducts();
    alert(message);
  } catch (e) {
    alert('저장 실패: ' + e.message);
  }
}

openAdmin = async function () {
  const pw = adminPw || prompt('관리자 비밀번호');
  if (!pw) return;
  adminPw = pw;
  try {
    await api({ action: 'check' });
    await pull();
  } catch (e) {
    adminPw = '';
    return alert('접속 실패: ' + e.message);
  }
  document.getElementById('adminModal').classList.add('open');
  populateProductSelect();
  loadSiteConfigIntoForm();
  renderAdminOrders();
};

const localProductEdit = applyProductEdit;
applyProductEdit = async function () {
  try { await pull(); } catch (e) { return alert('최신 내용을 불러오지 못했습니다.'); }
  const p = products[Number(document.getElementById('editProductSelect').value)];
  const oldMain = p.mainImage;
  const notify = window.alert;
  window.alert = () => {};
  try { localProductEdit(); } finally { window.alert = notify; }
  p.thumbs = p.thumbs.map(src => src === oldMain ? p.mainImage : src);
  loadProductIntoForm();
  await push({ products }, '저장되었습니다. 모든 기기에 반영됩니다.');
};

const localSiteConfig = applySiteConfig;
applySiteConfig = async function () {
  const notify = window.alert;
  window.alert = () => {};
  try { localSiteConfig(); } finally { window.alert = notify; }
  await push({ site: siteConfig }, '배너·푸터가 저장되었습니다.');
};

restoreDefaultProducts = async function () {
  if (!confirm('모든 기기의 상품과 설정을 기본값으로 되돌릴까요?')) return;
  products = buildDefaultProducts();
  siteConfig = { ...DEFAULT_SITE_CONFIG };
  populateProductSelect();
  loadSiteConfigIntoForm();
  await push({ products, site: siteConfig }, '복원되었습니다.');
};

// 사진 선택 → 축소 → 업로드
async function upload(file) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = img.width * scale;
  c.height = img.height * scale;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return (await api({ action: 'image', data: c.toDataURL('image/jpeg', 0.85).split(',')[1] })).url;
}

[['editMainImg'], ['editThumbs', true], ['editDetails', true], ['cfgHeroImg'], ['cfgStripImg']].forEach(([id, many]) => {
  const input = document.getElementById(id);
  const file = document.createElement('input');
  file.type = 'file';
  file.accept = 'image/*';
  file.multiple = !!many;
  input.after(file);
  file.onchange = async () => {
    try {
      for (const f of file.files) {
        const url = await upload(f);
        input.value = many && input.value ? input.value + ', ' + url : url;
      }
      alert('사진 업로드 완료. 저장 버튼을 눌러야 반영됩니다.');
    } catch (e) {
      alert('업로드 실패: ' + e.message);
    }
    file.value = '';
  };
});

// 메인 배너 우클릭/길게 누르기는 관리자만
['contextmenu', 'touchstart'].forEach(type => document.addEventListener(type, e => {
  if (!adminPw && e.target.closest('#heroBox')) e.stopPropagation();
}, true));
heroFileInput.addEventListener('change', async () => {
  const f = heroFileInput.files[0];
  if (!f) return;
  try {
    siteConfig.heroImg = await upload(f);
    localStorage.removeItem(STORAGE_KEY_HERO);
    await push({ site: siteConfig }, '메인 배너가 변경되었습니다.');
  } catch (e) {
    alert('업로드 실패: ' + e.message);
  }
});

// 화면 정리
localStorage.removeItem(STORAGE_KEY_HERO);
document.querySelector('#adminModal h3').textContent = '관리자 모드';
document.querySelectorAll('[onclick="downloadUpdatedIndexHtml()"]').forEach(b => b.remove());
document.querySelector('#adminTabProducts .admin-note').textContent = '저장하면 PC와 스마트폰에 바로 반영됩니다.';
[['bankName', '은행: '], ['bankAccount', '계좌번호: '], ['bankHolder', '예금주: ']].forEach(([id, label]) => {
  document.getElementById(id).previousSibling.textContent = label;
});

// 접속 시, 화면으로 돌아올 때, 30초마다 최신 내용 반영
const refresh = () => pull().catch(e => console.warn('동기화 실패', e));
applySiteConfigToDom();
refresh();
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
setInterval(() => { if (!document.hidden) refresh(); }, 30000);
