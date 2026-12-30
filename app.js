import { PLANS, BUILDING_GRADES, TERM_OPTIONS, FAQ_ITEMS } from './data.js';

const STORAGE_KEYS = {
  quotes: 'bp_fire_saved_quotes_v1',
  consults: 'bp_fire_consult_history_v1'
};

// Google Apps Script 웹 앱 연동 주소 (구글 시트 기록 + 담당자 이메일 알림)
const CONSULT_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbwlSs_ah6WEdedNHv_PixVQ_q7shqVcfc1oasFoDDBMIlNmPmZAfaArogIcTgqMB7gGfQ/exec';

// ===== App State =====
const state = {
  activeView: 'home',
  savedSubTab: 'quotes',
  sim: {
    planId: 'factory',
    areaPyeong: 100,
    gradeId: 'grade1',
    termYears: 5,
    refundType: 'refund', // 'refund' | 'pure'
    fireLimit: 10000,
    selectedRiders: new Set(['explosionCoverage', 'gasLiability', 'workInjury'])
  },
  attachedQuoteForConsult: null,
  deferredInstallPrompt: null,
  savedQuotes: [],
  consultHistory: []
};

// ===== Helpers =====
function formatKRW(amount) {
  return Math.round(amount).toLocaleString('ko-KR') + '원';
}

function formatManwon(manwon) {
  if (manwon >= 10000) {
    const eok = Math.floor(manwon / 10000);
    const rem = manwon % 10000;
    return rem === 0 ? `${eok}억 원` : `${eok}억 ${rem.toLocaleString('ko-KR')}만 원`;
  }
  return `${manwon.toLocaleString('ko-KR')}만 원`;
}

function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getPlan(planId) {
  return PLANS.find((p) => p.id === planId) || PLANS[0];
}

function getGrade(gradeId) {
  return BUILDING_GRADES.find((g) => g.id === gradeId) || BUILDING_GRADES[0];
}

function getTerm(years) {
  return TERM_OPTIONS.find((t) => t.years === years) || TERM_OPTIONS[1];
}

function loadStorage() {
  try {
    state.savedQuotes = JSON.parse(localStorage.getItem(STORAGE_KEYS.quotes) || '[]');
    state.consultHistory = JSON.parse(localStorage.getItem(STORAGE_KEYS.consults) || '[]');
  } catch {
    state.savedQuotes = [];
    state.consultHistory = [];
  }
}

function persistStorage() {
  try {
    localStorage.setItem(STORAGE_KEYS.quotes, JSON.stringify(state.savedQuotes));
    localStorage.setItem(STORAGE_KEYS.consults, JSON.stringify(state.consultHistory));
  } catch {
    // Ignore quota errors
  }
  updateSavedBadges();
}

let toastTimer = null;
function showToast(message) {
  const el = document.getElementById('app-toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
  }, 2400);
}

// ===== Actuarial Simulation Engine =====
export function calculateSimulation(sim = state.sim) {
  const plan = getPlan(sim.planId);
  const grade = getGrade(sim.gradeId);
  const term = getTerm(sim.termYears);
  const months = term.years * 12;

  // 1. 순수 보장보험료(월) 계산: 면적 + 화재한도 + 건물급수 + 선택특약
  const fireRiskMonthly =
    (sim.areaPyeong * plan.baseRiskPerPyeong + sim.fireLimit * 0.95) * grade.multiplier;

  const areaScale = Math.min(
    1.45,
    Math.max(0.85, 1 + (sim.areaPyeong - plan.defaultArea) * 0.0018)
  );

  let ridersMonthly = 0;
  const activeRiders = [];
  for (const rider of plan.riders) {
    if (sim.selectedRiders.has(rider.id)) {
      ridersMonthly += rider.monthlyRisk * areaScale;
      activeRiders.push(rider);
    }
  }

  const protectionMonthly = Math.max(
    12000,
    Math.round((fireRiskMonthly + ridersMonthly) / 100) * 100
  );

  // 2. 환급 유형별 월 적립보험료 및 만기 예상환급금 계산
  let savingsMonthly = 0;
  let totalMonthly = protectionMonthly;
  let totalPaid = totalMonthly * months;
  let expectedRefund = 0;
  let refundRate = 0;

  if (sim.refundType === 'refund') {
    const targetRateDecimal = term.refundRate / 100;
    const denom = Math.max(0.12, term.yieldFactor - targetRateDecimal);
    // 적립보험료 역산 (만기 시 목표 환급률 도달)
    savingsMonthly = Math.round(((protectionMonthly * targetRateDecimal) / denom) / 1000) * 1000;
    totalMonthly = protectionMonthly + savingsMonthly;
    totalPaid = totalMonthly * months;
    expectedRefund = Math.round((totalPaid * targetRateDecimal) / 1000) * 1000;
    refundRate = term.refundRate;
  }

  const netTotalCost = Math.max(0, totalPaid - expectedRefund);
  const netMonthlyCost = Math.round(netTotalCost / months);

  return {
    plan,
    grade,
    term,
    months,
    areaPyeong: sim.areaPyeong,
    areaSqm: (sim.areaPyeong * 3.3058).toFixed(1),
    fireLimit: sim.fireLimit,
    refundType: sim.refundType,
    activeRiders,
    protectionMonthly,
    savingsMonthly,
    totalMonthly,
    totalPaid,
    expectedRefund,
    refundRate,
    netTotalCost,
    netMonthlyCost
  };
}

// ===== Navigation =====
function switchView(viewName, updateHash = true) {
  const validViews = ['home', 'simulator', 'plans', 'saved'];
  if (!validViews.includes(viewName)) viewName = 'home';
  state.activeView = viewName;

  document.querySelectorAll('.app-view').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `view-${viewName}`);
  });

  document.querySelectorAll('[data-nav]').forEach((btn) => {
    if (btn.classList.contains('nav-pill') || btn.classList.contains('bottom-tab')) {
      btn.classList.toggle('active', btn.dataset.nav === viewName);
    }
  });

  if (updateHash && window.location.hash !== `#${viewName}`) {
    history.replaceState(null, '', `#${viewName}`);
  }

  if (viewName === 'saved') {
    renderSavedViews();
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function selectIndustryAndSimulate(planId) {
  applyPlanDefaults(planId);
  renderSimulatorControls();
  updateSimulationUI();
  switchView('simulator');
}

function applyPlanDefaults(planId) {
  const plan = getPlan(planId);
  state.sim.planId = plan.id;
  state.sim.areaPyeong = plan.defaultArea;
  state.sim.fireLimit = plan.defaultFireLimit;
  state.sim.selectedRiders = new Set(plan.riders.filter((r) => r.defaultOn).map((r) => r.id));
}

// ===== Render Home =====
function renderHome() {
  const quickEl = document.getElementById('quick-industry-launcher');
  const plansGridEl = document.getElementById('home-plans-grid');

  quickEl.innerHTML = PLANS.map((p) => {
    return `
      <button type="button" class="quick-industry-btn" data-quick-sim="${p.id}">
        <span class="quick-ind-name">${p.navLabel}</span>
        <span class="quick-ind-sub">${p.subtitle}</span>
        <span class="quick-ind-tag">기본 ${p.defaultArea}평 견적 →</span>
      </button>
    `;
  }).join('');

  plansGridEl.innerHTML = PLANS.map((p) => {
    const bullets = p.summaryBullets
      .map((b) => `<li><span>${b.label}</span><strong>${b.value}</strong></li>`)
      .join('');
    return `
      <article class="plan-card ${p.popular ? 'popular' : ''}">
        ${p.popular ? '<span class="popular-ribbon">인기</span>' : ''}
        <div>
          <span class="plan-badge ${p.badgeTheme}">${p.badge}</span>
          <h3 class="plan-card-title">${p.subtitle}</h3>
          <ul class="plan-bullets">${bullets}</ul>
        </div>
        <div class="plan-card-actions">
          <button type="button" class="btn ${p.popular ? 'btn-primary' : 'btn-navy'} btn-sm" data-quick-sim="${p.id}">
            시뮬레이션
          </button>
          <button type="button" class="btn btn-soft btn-sm" data-open-consult="${p.name}">
            설계 문의
          </button>
        </div>
      </article>
    `;
  }).join('');
}

// ===== Render Simulator =====
function renderSimulatorControls() {
  const plan = getPlan(state.sim.planId);

  // 1. 업종 선택
  document.getElementById('sim-industry-grid').innerHTML = PLANS.map((p) => `
    <button type="button" class="select-tile ${p.id === state.sim.planId ? 'active' : ''}" data-sim-plan="${p.id}">
      <span class="tile-title">${p.navLabel}</span>
      <span class="tile-sub">${p.subtitle}</span>
    </button>
  `).join('');

  // 2. 사업장 면적 슬라이더 & 프리셋
  const slider = document.getElementById('sim-area-slider');
  slider.min = String(plan.minArea);
  slider.max = String(plan.maxArea);
  slider.value = String(state.sim.areaPyeong);

  document.getElementById('sim-area-presets').innerHTML = plan.areaPresets.map((py) => `
    <button type="button" class="chip-btn ${py === state.sim.areaPyeong ? 'active' : ''}" data-sim-area="${py}">
      ${py}평 (${Math.round(py * 3.3058)}㎡)
    </button>
  `).join('');

  // 3. 건물 급수
  document.getElementById('sim-grade-grid').innerHTML = BUILDING_GRADES.map((g) => `
    <button type="button" class="select-tile ${g.id === state.sim.gradeId ? 'active' : ''}" data-sim-grade="${g.id}">
      <span class="tile-title">${g.shortLabel}</span>
      <span class="tile-sub">${g.desc}</span>
    </button>
  `).join('');

  // 4. 보험기간
  document.getElementById('sim-term-grid').innerHTML = TERM_OPTIONS.map((t) => `
    <button type="button" class="term-tile ${t.years === state.sim.termYears ? 'active' : ''}" data-sim-term="${t.years}">
      <span class="term-years">${t.label}</span>
      <span class="term-tag">${t.tag}</span>
    </button>
  `).join('');

  // 환급 유형 토글 상태
  const activeTerm = getTerm(state.sim.termYears);
  document.getElementById('refund-type-rate-hint').textContent = `만기 시 약 ${activeTerm.refundRate}% 환급`;
  document.getElementById('refund-type-refund').classList.toggle('active', state.sim.refundType === 'refund');
  document.getElementById('refund-type-pure').classList.toggle('active', state.sim.refundType === 'pure');

  // 5. 화재손해 한도 & 업종별 특약
  document.getElementById('sim-fire-limit-row').innerHTML = plan.fireLimitOptions.map((opt) => `
    <button type="button" class="chip-btn ${opt.value === state.sim.fireLimit ? 'active' : ''}" data-sim-fire="${opt.value}">
      화재손해 ${opt.label}
    </button>
  `).join('');

  document.getElementById('sim-riders-list').innerHTML = plan.riders.map((r) => {
    const checked = state.sim.selectedRiders.has(r.id);
    return `
      <label class="rider-item ${checked ? 'checked' : ''}">
        <div class="rider-left">
          <input type="checkbox" class="rider-checkbox" data-sim-rider="${r.id}" ${checked ? 'checked' : ''} />
          <div>
            <div class="rider-name">${r.name}</div>
            <div class="rider-desc">${r.desc}</div>
          </div>
        </div>
        <span class="rider-limit">${r.limit}</span>
      </label>
    `;
  }).join('');
}

function updateSimulationUI() {
  const res = calculateSimulation(state.sim);

  // 면적 라벨
  document.getElementById('sim-area-pyeong').textContent = `${res.areaPyeong}평`;
  document.getElementById('sim-area-sqm').textContent = `(약 ${res.areaSqm}㎡)`;

  // 면적 프리셋 활성화 동기화
  document.querySelectorAll('[data-sim-area]').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.simArea) === res.areaPyeong);
  });

  // 결과 상단 태그
  document.getElementById('res-tags').innerHTML = `
    <span class="result-tag orange">${res.plan.badge}</span>
    <span class="result-tag">${res.areaPyeong}평 · ${res.grade.shortLabel}</span>
    <span class="result-tag">${res.term.years}년 ${res.refundType === 'refund' ? '만기환급형' : '순수보장형'}</span>
  `;

  // 핵심 숫자
  document.getElementById('res-monthly-total').innerHTML =
    `${Math.round(res.totalMonthly).toLocaleString('ko-KR')}<span>원 / 월</span>`;
  document.getElementById('res-total-paid').textContent =
    `${res.term.years}년(${res.months}개월) 총 납입 예상액 ${formatKRW(res.totalPaid)}`;

  document.getElementById('res-refund-amount').textContent = formatKRW(res.expectedRefund);
  document.getElementById('res-refund-rate').textContent = `${res.refundRate}%`;
  document.getElementById('res-net-monthly').textContent = `약 ${formatKRW(res.netMonthlyCost)} / 월`;

  // 비율 게이지 바
  const refundPct = res.refundRate;
  const netPct = 100 - refundPct;
  document.getElementById('res-bar-refund').style.width = `${refundPct}%`;
  document.getElementById('res-bar-net').style.width = `${netPct}%`;
  document.getElementById('res-legend-refund').textContent =
    refundPct > 0 ? `만기 예상 환급 ${refundPct}%` : '순수보장형 (만기환급 없음)';
  document.getElementById('res-legend-net').textContent = `실질 부담 ${netPct}%`;

  // 세부 항목
  document.getElementById('res-protection-monthly').textContent = formatKRW(res.protectionMonthly);
  document.getElementById('res-savings-monthly').textContent = formatKRW(res.savingsMonthly);
  document.getElementById('res-fire-limit').textContent = formatManwon(res.fireLimit);
  document.getElementById('res-rider-count').textContent = `${res.activeRiders.length}개 포함`;
}

// ===== Render Plans Comparison & FAQ =====
function renderPlansComparison() {
  const tableWrap = document.getElementById('plans-comparison-container');
  const detailCards = document.getElementById('plans-detail-cards');
  const faqEl = document.getElementById('faq-container');

  tableWrap.innerHTML = `
    <table class="comparison-table">
      <thead>
        <tr>
          <th>구분</th>
          ${PLANS.map(
            (p) =>
              `<th class="${p.popular ? 'highlight-col' : ''}">
                ${p.badge}${p.popular ? ' ★인기' : ''}<br/>
                <span style="font-size:12px;font-weight:600;color:var(--text-muted);">${p.subtitle}</span>
              </th>`
          ).join('')}
        </tr>
      </thead>
      <tbody>
        <tr>
          <th>화재·폭발 손해</th>
          ${PLANS.map(
            (p) =>
              `<td class="${p.popular ? 'highlight-col' : ''}"><strong>${p.summaryBullets[0].value}</strong></td>`
          ).join('')}
        </tr>
        <tr>
          <th>핵심 배상책임</th>
          ${PLANS.map(
            (p) =>
              `<td class="${p.popular ? 'highlight-col' : ''}">${p.summaryBullets[1].label}<br/><strong>${p.summaryBullets[1].value}</strong></td>`
          ).join('')}
        </tr>
        <tr>
          <th>업종 특화 보장</th>
          ${PLANS.map(
            (p) =>
              `<td class="${p.popular ? 'highlight-col' : ''}">${p.summaryBullets[2].label}<br/><strong>${p.summaryBullets[2].value}</strong></td>`
          ).join('')}
        </tr>
        <tr>
          <th>5년 만기 환급률</th>
          ${PLANS.map(
            (p) =>
              `<td class="${p.popular ? 'highlight-col' : ''}"><strong style="color:var(--brand-orange);">예상 95%</strong> (조건별 상이)</td>`
          ).join('')}
        </tr>
        <tr>
          <th>빠른 실행</th>
          ${PLANS.map(
            (p) =>
              `<td class="${p.popular ? 'highlight-col' : ''}">
                <button type="button" class="btn ${p.popular ? 'btn-primary' : 'btn-navy'} btn-sm" data-quick-sim="${p.id}">
                  견적 계산
                </button>
              </td>`
          ).join('')}
        </tr>
      </tbody>
    </table>
  `;

  detailCards.innerHTML = PLANS.map((p) => `
    <article class="card-panel">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <span class="plan-badge ${p.badgeTheme}" style="margin-bottom:0;">${p.badge}</span>
        ${p.popular ? '<span style="font-size:12px;font-weight:800;color:var(--brand-orange);">가장 많이 선택</span>' : ''}
      </div>
      <h3 style="margin:10px 0 4px;font-size:19px;font-weight:800;color:var(--brand-navy);">${p.subtitle}</h3>
      <div class="detail-card-meta">
        <div><strong>추천 사업장:</strong> ${p.recommendedFor}</div>
        <div style="margin-top:6px;"><strong>주요 위험요인:</strong> ${p.keyRisk}</div>
      </div>
      <ul class="plan-bullets">
        ${p.riders.map((r) => `<li><span>${r.name}</span><strong>${r.limit}</strong></li>`).join('')}
      </ul>
      <div class="plan-card-actions">
        <button type="button" class="btn btn-navy btn-sm" data-quick-sim="${p.id}">시뮬레이터로 계산</button>
        <button type="button" class="btn btn-outline btn-sm" data-open-consult="${p.name}">담당 PA 상담</button>
      </div>
    </article>
  `).join('');

  faqEl.innerHTML = FAQ_ITEMS.map((item, idx) => `
    <details class="faq-item" ${idx === 0 ? 'open' : ''}>
      <summary>${item.q}</summary>
      <div class="faq-answer">${item.a}</div>
    </details>
  `).join('');
}

// ===== Saved Quotes & Consult History =====
function updateSavedBadges() {
  const total = state.savedQuotes.length + state.consultHistory.length;
  const desktopBadge = document.getElementById('desktop-saved-badge');
  const mobileBadge = document.getElementById('mobile-saved-badge');
  [desktopBadge, mobileBadge].forEach((el) => {
    if (!el) return;
    el.textContent = String(total);
    el.classList.toggle('hidden', total === 0);
  });

  const qCount = document.getElementById('saved-quotes-count');
  const cCount = document.getElementById('saved-consults-count');
  if (qCount) qCount.textContent = String(state.savedQuotes.length);
  if (cCount) cCount.textContent = String(state.consultHistory.length);
}

function saveCurrentQuote() {
  const res = calculateSimulation(state.sim);
  const quote = {
    id: 'q_' + Date.now(),
    createdAt: new Date().toLocaleString('ko-KR'),
    planId: res.plan.id,
    planName: res.plan.name,
    planBadge: res.plan.badge,
    areaPyeong: res.areaPyeong,
    gradeId: res.grade.id,
    gradeLabel: res.grade.shortLabel,
    termYears: res.term.years,
    refundType: res.refundType,
    fireLimit: res.fireLimit,
    riderIds: Array.from(state.sim.selectedRiders),
    riderNames: res.activeRiders.map((r) => r.name),
    totalMonthly: res.totalMonthly,
    expectedRefund: res.expectedRefund,
    refundRate: res.refundRate,
    netMonthlyCost: res.netMonthlyCost
  };

  state.savedQuotes.unshift(quote);
  persistStorage();
  showToast('내 견적함에 저장되었습니다!');
}

function formatQuoteSummaryText(q) {
  const refundStr =
    q.refundType === 'refund'
      ? `만기환급형 (${q.termYears}년, 예상 환급금 ${formatKRW(q.expectedRefund)} / ${q.refundRate}%)`
      : `순수보장형 (${q.termYears}년)`;
  return [
    `[비즈니스파트너 화재보험 시뮬레이션 견적]`,
    `- 업종: ${q.planName}`,
    `- 면적/급수: ${q.areaPyeong}평 / ${q.gradeLabel}`,
    `- 화재한도: ${formatManwon(q.fireLimit)}`,
    `- 선택특약: ${q.riderNames.length ? q.riderNames.join(', ') : '없음'}`,
    `- 유형/기간: ${refundStr}`,
    `- 예상 월 보험료: ${formatKRW(q.totalMonthly)} (실질 월 부담 약 ${formatKRW(q.netMonthlyCost)})`
  ].join('\n');
}

function renderSavedViews() {
  updateSavedBadges();

  const quotesPane = document.getElementById('saved-quotes-pane');
  const consultsPane = document.getElementById('saved-consults-pane');

  quotesPane.style.display = state.savedSubTab === 'quotes' ? 'block' : 'none';
  consultsPane.style.display = state.savedSubTab === 'consults' ? 'block' : 'none';

  document.querySelectorAll('[data-saved-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.savedTab === state.savedSubTab);
  });

  if (state.savedQuotes.length === 0) {
    quotesPane.innerHTML = `
      <div class="empty-state">
        <h3>저장한 시뮬레이션 견적이 아직 없습니다</h3>
        <p>시뮬레이터에서 업종과 면적을 설정하고 '내 견적함에 저장하기'를 눌러 비교해 보세요.</p>
        <button type="button" class="btn btn-primary btn-md" data-nav="simulator">시뮬레이터로 이동</button>
      </div>
    `;
  } else {
    quotesPane.innerHTML = `
      <div class="saved-grid">
        ${state.savedQuotes
          .map(
            (q) => `
          <article class="saved-card">
            <div class="saved-card-head">
              <div>
                <strong style="font-size:16px;color:var(--brand-navy);">${escapeHTML(q.planName)}</strong>
                <div class="saved-meta-line">${escapeHTML(q.createdAt)}</div>
              </div>
              <span class="plan-badge orange" style="margin:0;">${q.areaPyeong}평 · ${q.termYears}년</span>
            </div>
            <div style="font-size:13px;color:var(--text-secondary);">
              ${escapeHTML(q.gradeLabel)} · 화재 ${formatManwon(q.fireLimit)} ·
              ${q.refundType === 'refund' ? `만기환급형 (${q.refundRate}%)` : '순수보장형'}
            </div>
            <div class="saved-price-box">
              <div>
                <div style="font-size:11.5px;color:var(--text-muted);">예상 월 보험료</div>
                <strong style="font-size:18px;color:var(--brand-navy);">${formatKRW(q.totalMonthly)}</strong>
              </div>
              <div style="text-align:right;">
                <div style="font-size:11.5px;color:var(--text-muted);">만기 예상 환급금</div>
                <strong style="font-size:16px;color:var(--brand-orange);">${formatKRW(q.expectedRefund)}</strong>
              </div>
            </div>
            <div class="saved-actions">
              <button type="button" class="btn btn-navy btn-sm" data-load-quote="${q.id}">다시 불러오기</button>
              <button type="button" class="btn btn-primary btn-sm" data-consult-quote="${q.id}">이 견적으로 상담</button>
              <button type="button" class="btn btn-soft btn-sm" data-copy-quote="${q.id}">복사</button>
              <button type="button" class="btn btn-soft btn-sm" style="color:var(--danger-text);" data-delete-quote="${q.id}">삭제</button>
            </div>
          </article>
        `
          )
          .join('')}
      </div>
    `;
  }

  if (state.consultHistory.length === 0) {
    consultsPane.innerHTML = `
      <div class="empty-state">
        <h3>접수한 상담 내역이 없습니다</h3>
        <p>무료 맞춤 설계 상담을 신청하면 여기에 접수 기록이 안전하게 보관됩니다.</p>
        <button type="button" class="btn btn-primary btn-md" data-open-consult="종합 맞춤 상담">무료 맞춤 상담 신청</button>
      </div>
    `;
  } else {
    consultsPane.innerHTML = `
      <div class="saved-grid">
        ${state.consultHistory
          .map(
            (c) => `
          <article class="saved-card">
            <div class="saved-card-head">
              <div>
                <strong style="font-size:16px;color:var(--brand-navy);">${escapeHTML(c.planName)}</strong>
                <div class="saved-meta-line">${escapeHTML(c.createdAt)}</div>
              </div>
              <span class="status-chip">${c.synced === false ? '기기 저장 (전송 대기)' : '접수 완료'}</span>
            </div>
            <div style="font-size:13.5px;color:var(--text-primary);">
              <strong>신청자:</strong> ${escapeHTML(c.name)} (${escapeHTML(c.phone)})
            </div>
            ${
              c.quoteSummary
                ? `<div class="attached-quote-box" style="margin:0;">${escapeHTML(c.quoteSummary)}</div>`
                : ''
            }
            ${
              c.memo
                ? `<div style="font-size:12.5px;color:var(--text-secondary);">메모: ${escapeHTML(c.memo)}</div>`
                : ''
            }
            <div class="saved-actions">
              <button type="button" class="btn btn-soft btn-sm" style="color:var(--danger-text);" data-delete-consult="${c.id}">기록 삭제</button>
            </div>
          </article>
        `
          )
          .join('')}
      </div>
    `;
  }
}

// ===== Modals =====
function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.add('open');
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.remove('open');
}

function openConsultModal(planName, attachedQuote = null) {
  state.attachedQuoteForConsult = attachedQuote;
  document.getElementById('modal-plan-name').textContent = `선택 플랜: ${planName}`;
  document.getElementById('consult-success').classList.add('hidden');

  const box = document.getElementById('modal-attached-quote');
  if (attachedQuote) {
    box.classList.remove('hidden');
    box.innerHTML = `
      <strong>첨부된 시뮬레이션 조건</strong><br/>
      ${escapeHTML(attachedQuote.planName)} · ${attachedQuote.areaPyeong}평 · ${escapeHTML(attachedQuote.gradeLabel)} ·
      ${attachedQuote.termYears}년 ${attachedQuote.refundType === 'refund' ? `만기환급형(${attachedQuote.refundRate}%)` : '순수보장형'}<br/>
      예상 월 보험료 <strong>${formatKRW(attachedQuote.totalMonthly)}</strong> / 만기환급금 <strong>${formatKRW(attachedQuote.expectedRefund)}</strong>
    `;
  } else {
    box.classList.add('hidden');
    box.innerHTML = '';
  }

  openModal('consult-modal');
}

function formatKoreanPhone(value) {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length < 4) return digits;
  if (digits.length < 8) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}

// ===== PWA Install & Service Worker =====
function setupPWA() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Ignore if opened via file:// protocol
      });
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
  });

  window.addEventListener('appinstalled', () => {
    state.deferredInstallPrompt = null;
    showToast('비즈니스파트너 앱이 설치되었습니다!');
  });

  document.getElementById('install-app-btn').addEventListener('click', async () => {
    if (state.deferredInstallPrompt) {
      state.deferredInstallPrompt.prompt();
      const choice = await state.deferredInstallPrompt.userChoice;
      state.deferredInstallPrompt = null;
      if (choice.outcome === 'accepted') {
        showToast('앱 설치를 시작합니다.');
      }
    } else {
      openModal('install-modal');
    }
  });
}

// ===== Event Wiring =====
function bindEvents() {
  // Delegated click handler
  document.addEventListener('click', (e) => {
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) {
      e.preventDefault();
      switchView(navBtn.dataset.nav);
      return;
    }

    const quickSimBtn = e.target.closest('[data-quick-sim]');
    if (quickSimBtn) {
      selectIndustryAndSimulate(quickSimBtn.dataset.quickSim);
      return;
    }

    const consultBtn = e.target.closest('[data-open-consult]');
    if (consultBtn) {
      openConsultModal(consultBtn.dataset.openConsult, null);
      return;
    }

    const closeModalBtn = e.target.closest('[data-close-modal]');
    if (closeModalBtn) {
      closeModal(closeModalBtn.dataset.closeModal);
      return;
    }

    // Backdrop click closes modal
    if (e.target.classList.contains('modal-backdrop')) {
      e.target.classList.remove('open');
      return;
    }

    // Simulator buttons
    const simPlanBtn = e.target.closest('[data-sim-plan]');
    if (simPlanBtn) {
      applyPlanDefaults(simPlanBtn.dataset.simPlan);
      renderSimulatorControls();
      updateSimulationUI();
      return;
    }

    const simAreaBtn = e.target.closest('[data-sim-area]');
    if (simAreaBtn) {
      state.sim.areaPyeong = Number(simAreaBtn.dataset.simArea);
      document.getElementById('sim-area-slider').value = String(state.sim.areaPyeong);
      updateSimulationUI();
      return;
    }

    const simGradeBtn = e.target.closest('[data-sim-grade]');
    if (simGradeBtn) {
      state.sim.gradeId = simGradeBtn.dataset.simGrade;
      renderSimulatorControls();
      updateSimulationUI();
      return;
    }

    const simTermBtn = e.target.closest('[data-sim-term]');
    if (simTermBtn) {
      state.sim.termYears = Number(simTermBtn.dataset.simTerm);
      renderSimulatorControls();
      updateSimulationUI();
      return;
    }

    const refundTypeBtn = e.target.closest('[data-refund-type]');
    if (refundTypeBtn) {
      state.sim.refundType = refundTypeBtn.dataset.refundType;
      renderSimulatorControls();
      updateSimulationUI();
      return;
    }

    const simFireBtn = e.target.closest('[data-sim-fire]');
    if (simFireBtn) {
      state.sim.fireLimit = Number(simFireBtn.dataset.simFire);
      renderSimulatorControls();
      updateSimulationUI();
      return;
    }

    // Saved view sub-tabs & actions
    const savedTabBtn = e.target.closest('[data-saved-tab]');
    if (savedTabBtn) {
      state.savedSubTab = savedTabBtn.dataset.savedTab;
      renderSavedViews();
      return;
    }

    const loadQuoteBtn = e.target.closest('[data-load-quote]');
    if (loadQuoteBtn) {
      const q = state.savedQuotes.find((item) => item.id === loadQuoteBtn.dataset.loadQuote);
      if (q) {
        state.sim.planId = q.planId;
        state.sim.areaPyeong = q.areaPyeong;
        state.sim.gradeId = q.gradeId;
        state.sim.termYears = q.termYears;
        state.sim.refundType = q.refundType;
        state.sim.fireLimit = q.fireLimit;
        state.sim.selectedRiders = new Set(q.riderIds);
        renderSimulatorControls();
        updateSimulationUI();
        switchView('simulator');
        showToast('저장한 견적 조건을 불러왔습니다.');
      }
      return;
    }

    const consultQuoteBtn = e.target.closest('[data-consult-quote]');
    if (consultQuoteBtn) {
      const q = state.savedQuotes.find((item) => item.id === consultQuoteBtn.dataset.consultQuote);
      if (q) {
        openConsultModal(q.planName, q);
      }
      return;
    }

    const copyQuoteBtn = e.target.closest('[data-copy-quote]');
    if (copyQuoteBtn) {
      const q = state.savedQuotes.find((item) => item.id === copyQuoteBtn.dataset.copyQuote);
      if (q) {
        const text = formatQuoteSummaryText(q);
        navigator.clipboard?.writeText(text).then(
          () => showToast('견적 요약이 클립보드에 복사되었습니다.'),
          () => showToast('복사 권한이 없어 직접 확인해 주세요.')
        );
      }
      return;
    }

    const deleteQuoteBtn = e.target.closest('[data-delete-quote]');
    if (deleteQuoteBtn) {
      state.savedQuotes = state.savedQuotes.filter((item) => item.id !== deleteQuoteBtn.dataset.deleteQuote);
      persistStorage();
      renderSavedViews();
      showToast('견적이 삭제되었습니다.');
      return;
    }

    const deleteConsultBtn = e.target.closest('[data-delete-consult]');
    if (deleteConsultBtn) {
      state.consultHistory = state.consultHistory.filter((item) => item.id !== deleteConsultBtn.dataset.deleteConsult);
      persistStorage();
      renderSavedViews();
      showToast('상담 내역이 삭제되었습니다.');
      return;
    }
  });

  // Area slider real-time input
  document.getElementById('sim-area-slider').addEventListener('input', (e) => {
    state.sim.areaPyeong = Number(e.target.value);
    updateSimulationUI();
  });

  // Rider checkbox toggle
  document.getElementById('sim-riders-list').addEventListener('change', (e) => {
    const checkbox = e.target.closest('[data-sim-rider]');
    if (!checkbox) return;
    const riderId = checkbox.dataset.simRider;
    if (checkbox.checked) {
      state.sim.selectedRiders.add(riderId);
    } else {
      state.sim.selectedRiders.delete(riderId);
    }
    checkbox.closest('.rider-item')?.classList.toggle('checked', checkbox.checked);
    updateSimulationUI();
  });

  // Header & Hero Consult Buttons
  document.getElementById('header-consult-btn').addEventListener('click', () => {
    openConsultModal('종합 맞춤 상담', null);
  });
  document.getElementById('hero-consult-btn').addEventListener('click', () => {
    openConsultModal('히어로 맞춤 설계', null);
  });

  // Simulator Consult & Save Buttons
  document.getElementById('sim-consult-btn').addEventListener('click', () => {
    const res = calculateSimulation(state.sim);
    const snapshot = {
      planName: res.plan.name,
      areaPyeong: res.areaPyeong,
      gradeLabel: res.grade.shortLabel,
      termYears: res.term.years,
      refundType: res.refundType,
      refundRate: res.refundRate,
      totalMonthly: res.totalMonthly,
      expectedRefund: res.expectedRefund
    };
    openConsultModal(`${res.plan.name} (시뮬레이션 연계)`, snapshot);
  });

  document.getElementById('sim-save-btn').addEventListener('click', saveCurrentQuote);

  // Phone input auto formatting
  document.getElementById('consult-phone').addEventListener('input', (e) => {
    e.target.value = formatKoreanPhone(e.target.value);
  });

  // Consult form submit (구글 시트 + 이메일 알림 전송 & 로컬 기록 저장)
  document.getElementById('consult-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const submitBtn = form.querySelector('button[type="submit"]');
    const successBanner = document.getElementById('consult-success');

    const name = form.name.value.trim();
    const phone = form.phone.value.trim();
    const memo = form.memo.value.trim();
    const planLabel = document
      .getElementById('modal-plan-name')
      .textContent.replace('선택 플랜: ', '');

    const q = state.attachedQuoteForConsult;
    const quoteSummary = q
      ? `${q.planName} · ${q.areaPyeong}평 · ${q.gradeLabel} · ${q.termYears}년 ${
          q.refundType === 'refund' ? `만기환급형(${q.refundRate}%)` : '순수보장형'
        } / 월 ${formatKRW(q.totalMonthly)} / 환급 ${formatKRW(q.expectedRefund)}`
      : '';

    const planExtras = [quoteSummary, memo ? `메모: ${memo}` : ''].filter(Boolean).join(' / ');
    const payload = {
      plan: planExtras ? `${planLabel} [${planExtras}]` : planLabel,
      planBase: planLabel,
      name,
      phone,
      memo,
      quoteSummary
    };

    const origBtnText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = '담당자에게 전송 중...';
    successBanner.classList.add('hidden');

    let synced = false;
    try {
      const response = await fetch(CONSULT_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        redirect: 'follow'
      });
      if (response.ok || response.type === 'opaque') {
        synced = true;
        try {
          const resultData = await response.json();
          if (resultData && resultData.result === 'error') {
            synced = false;
          }
        } catch {
          // Non-JSON or opaque response is still treated as delivered
        }
      }
    } catch {
      synced = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = origBtnText;
    }

    state.consultHistory.unshift({
      id: 'c_' + Date.now(),
      createdAt: new Date().toLocaleString('ko-KR'),
      planName: planLabel,
      name,
      phone,
      memo,
      quoteSummary,
      synced
    });
    persistStorage();

    successBanner.textContent = synced
      ? '상담 요청이 담당자에게 정상 접수되었습니다. 곧 연락드리겠습니다!'
      : '네트워크 연결이 원활하지 않아 기기에 먼저 저장되었습니다. 잠시 후 다시 시도해 주세요.';
    successBanner.classList.remove('hidden');
    showToast(synced ? '상담 신청이 정상 접수되었습니다!' : '오프라인 상태: 기기에 임시 저장되었습니다.');

    setTimeout(() => {
      closeModal('consult-modal');
      form.reset();
      if (state.activeView === 'saved') {
        renderSavedViews();
      }
    }, 1500);
  });

  // Escape closes modals
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop.open').forEach((m) => m.classList.remove('open'));
    }
  });

  // Hash navigation
  window.addEventListener('hashchange', () => {
    const target = window.location.hash.replace('#', '') || 'home';
    switchView(target, false);
  });
}

// ===== Init =====
function init() {
  loadStorage();
  renderHome();
  renderSimulatorControls();
  updateSimulationUI();
  renderPlansComparison();
  updateSavedBadges();
  bindEvents();
  setupPWA();

  const initialHash = window.location.hash.replace('#', '');
  if (initialHash) {
    switchView(initialHash, false);
  }
}

init();
