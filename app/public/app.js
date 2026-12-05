(() => {
  const SANDBOX_AUTH = {
    username: 'qa-automation',
    apiKey: 'qa-exam-key-2026'
  };

  let authToken = '';
  let allVehicles = [];
  let selectedVehicle = null;
  let allLcs = [];
  let selectedLc = null;
  let allProperties = [];
  let selectedProperty = null;

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatInr(val) {
    return 'Rs. ' + Number(val || 0).toLocaleString('en-IN');
  }

  async function ensureAuthToken(forceRefresh = false) {
    if (authToken && !forceRefresh) return authToken;
    const res = await fetch('/api/auth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(SANDBOX_AUTH)
    });
    if (!res.ok) {
      throw new Error('Failed to acquire sandbox auth token');
    }
    const data = await res.json();
    authToken = data.token;
    return authToken;
  }

  async function fetchWithBearer(url, options = {}) {
    let token = await ensureAuthToken(false);
    let res = await fetch(url, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${token}`
      }
    });
    if (res.status === 401) {
      token = await ensureAuthToken(true);
      res = await fetch(url, {
        ...options,
        headers: {
          ...(options.headers || {}),
          Authorization: `Bearer ${token}`
        }
      });
    }
    return res;
  }

  // Navigation & Mobile Drawer
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const primaryNav = document.getElementById('primary-nav');
  const navTabs = Array.from(document.querySelectorAll('.nav-tab'));
  const panels = {
    'car-rental': document.getElementById('panel-car-rental'),
    'banking-lc': document.getElementById('panel-banking-lc'),
    realpage: document.getElementById('panel-realpage'),
    'ai-mcp': document.getElementById('panel-ai-mcp')
  };

  function closeMobileDrawer() {
    primaryNav.classList.remove('open');
    mobileMenuBtn.setAttribute('aria-expanded', 'false');
  }

  mobileMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = primaryNav.classList.toggle('open');
    mobileMenuBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeMobileDrawer();
    }
  });

  document.addEventListener('click', (e) => {
    if (
      primaryNav.classList.contains('open') &&
      !primaryNav.contains(e.target) &&
      !mobileMenuBtn.contains(e.target)
    ) {
      closeMobileDrawer();
    }
  });

  function switchTab(tabName) {
    navTabs.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    Object.entries(panels).forEach(([key, panel]) => {
      const active = key === tabName;
      panel.classList.toggle('active', active);
      panel.hidden = !active;
    });
    closeMobileDrawer();
  }

  navTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      switchTab(btn.dataset.tab);
    });
  });

  // =========================================================
  // Domain 1: Car Rental
  // =========================================================
  function updateFarePreview() {
    const nameEl = document.getElementById('selected-vehicle-name');
    const totalEl = document.getElementById('estimated-total');
    if (!selectedVehicle) {
      nameEl.textContent = 'None';
      totalEl.textContent = 'Rs. 0';
      return;
    }
    const days = Math.max(0, Number(document.getElementById('rental-days').value || 0));
    const ins = document.getElementById('include-insurance').checked;
    const promo = document.getElementById('promo-code').value.trim().toUpperCase();
    const base = selectedVehicle.dailyRateInr * days;
    const insFee = ins ? 350 * days : 0;
    const discount = promo === 'SAVE10' ? Math.round(base * 0.1) : 0;
    nameEl.textContent = selectedVehicle.name;
    totalEl.textContent = formatInr(Math.max(0, base + insFee - discount));
  }

  function renderVehicles() {
    const cat = document.getElementById('category-filter').value;
    const availOnly = document.getElementById('available-only').checked;
    const filtered = allVehicles.filter((v) => {
      if (cat !== 'ALL' && v.category !== cat) return false;
      if (availOnly && !v.available) return false;
      return true;
    });
    const container = document.getElementById('vehicle-list');
    container.innerHTML = '';
    filtered.forEach((v) => {
      const isSelected = selectedVehicle && selectedVehicle.id === v.id;
      const div = document.createElement('div');
      div.className = 'list-card' + (isSelected ? ' selected' : '');
      div.setAttribute('data-testid', 'vehicle-card-' + v.id);
      div.innerHTML = `
        <div>
          <strong>${escapeHtml(v.name)}</strong>
          <span class="badge ${v.available ? 'badge-ok' : 'badge-no'}">${v.available ? 'Available' : 'Maintenance'}</span>
          <div class="item-meta">${escapeHtml(v.category)} • ${escapeHtml(v.transmission)} • ${v.seats} seats • ${formatInr(v.dailyRateInr)}/day</div>
        </div>
        <button type="button" class="btn-select ${isSelected ? 'selected' : ''}" data-testid="select-${escapeHtml(v.id)}" ${v.available ? '' : 'disabled'}>
          ${isSelected ? 'Selected' : 'Select'}
        </button>
      `;
      div.querySelector('button').addEventListener('click', () => {
        selectedVehicle = v;
        renderVehicles();
        updateFarePreview();
      });
      container.appendChild(div);
    });
  }

  async function loadVehicles() {
    const res = await fetch('/api/vehicles');
    const data = await res.json();
    allVehicles = data.vehicles || [];
    selectedVehicle = allVehicles.find((v) => v.available) || null;
    renderVehicles();
    updateFarePreview();
  }

  document.getElementById('category-filter').addEventListener('change', renderVehicles);
  document.getElementById('available-only').addEventListener('change', renderVehicles);
  document.getElementById('rental-days').addEventListener('input', updateFarePreview);
  document.getElementById('promo-code').addEventListener('input', updateFarePreview);
  document.getElementById('include-insurance').addEventListener('change', updateFarePreview);

  document.getElementById('booking-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const feedback = document.getElementById('booking-feedback');
    feedback.innerHTML = '';
    const payload = {
      vehicleId: selectedVehicle ? selectedVehicle.id : '',
      customerName: document.getElementById('customer-name').value.trim(),
      days: Number(document.getElementById('rental-days').value),
      includeInsurance: document.getElementById('include-insurance').checked,
      promoCode: document.getElementById('promo-code').value.trim()
    };
    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      feedback.innerHTML = `<div class="alert alert-error" data-testid="booking-error">${escapeHtml(data.error)}</div>`;
      return;
    }
    feedback.innerHTML = `<div class="alert alert-success" data-testid="booking-confirmation">Booking Confirmed! ID: <strong>${escapeHtml(data.booking.bookingId)}</strong> | Total: <strong>${formatInr(data.booking.pricing.totalInr)}</strong></div>`;
  });

  // =========================================================
  // Domain 2: Banking Letter of Credit
  // =========================================================
  function renderSelectedLcSummary() {
    const statusPill = document.getElementById('lc-detail-status');
    const summaryEl = document.getElementById('lc-selected-summary');
    if (!selectedLc) {
      statusPill.textContent = 'NONE';
      summaryEl.textContent =
        'Select an LC row on the left to inspect status, run transitions, or submit amendments.';
      return;
    }
    statusPill.textContent = selectedLc.status;
    summaryEl.innerHTML = `
      <div><strong>${escapeHtml(selectedLc.lcId)}</strong> • v${selectedLc.version}</div>
      <div>${escapeHtml(selectedLc.applicantName)} &rarr; ${escapeHtml(selectedLc.beneficiaryName)}</div>
      <div>Amount: <strong>${escapeHtml(selectedLc.currency)} ${Number(selectedLc.amountMinor).toLocaleString('en-US')}</strong> (${escapeHtml(selectedLc.incoterm)})</div>
      <div>KYC Verified: <strong>${selectedLc.kycVerified ? 'Yes' : 'No'}</strong> | Expiry: ${escapeHtml(selectedLc.expiryDate)}</div>
    `;
  }

  function renderLcs() {
    const filter = document.getElementById('lc-status-filter').value;
    const filtered = allLcs.filter((lc) => filter === 'ALL' || lc.status === filter);
    const list = document.getElementById('lc-list');
    list.innerHTML = '';
    filtered.forEach((lc) => {
      const isSelected = selectedLc && selectedLc.lcId === lc.lcId;
      const div = document.createElement('div');
      div.className = 'list-card' + (isSelected ? ' selected' : '');
      div.setAttribute('data-testid', 'lc-row-' + lc.lcId);
      div.innerHTML = `
        <div>
          <strong>${escapeHtml(lc.lcId)}</strong>
          <span class="badge ${lc.kycVerified ? 'badge-ok' : 'badge-no'}">${lc.kycVerified ? 'KYC OK' : 'KYC Pending'}</span>
          <div class="item-meta">${escapeHtml(lc.applicantName)} &rarr; ${escapeHtml(lc.beneficiaryName)}</div>
          <div class="item-meta">${escapeHtml(lc.currency)} ${Number(lc.amountMinor).toLocaleString('en-US')} • Status: <strong>${escapeHtml(lc.status)}</strong></div>
        </div>
        <button type="button" class="btn-select ${isSelected ? 'selected' : ''}" data-testid="select-lc-${escapeHtml(lc.lcId)}">
          ${isSelected ? 'Selected' : 'Select'}
        </button>
      `;
      div.querySelector('button').addEventListener('click', () => {
        selectedLc = lc;
        renderLcs();
        renderSelectedLcSummary();
      });
      list.appendChild(div);
    });
  }

  async function loadLcs(selectLcId = null) {
    const res = await fetch('/api/lcs');
    const data = await res.json();
    allLcs = data.lcs || [];
    if (selectLcId) {
      selectedLc = allLcs.find((l) => l.lcId === selectLcId) || allLcs[0] || null;
    } else if (selectedLc) {
      selectedLc = allLcs.find((l) => l.lcId === selectedLc.lcId) || allLcs[0] || null;
    } else {
      selectedLc = allLcs[0] || null;
    }
    renderLcs();
    renderSelectedLcSummary();
  }

  document.getElementById('lc-status-filter').addEventListener('change', renderLcs);

  document.getElementById('lc-create-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const feedback = document.getElementById('lc-feedback');
    feedback.innerHTML = '';
    const payload = {
      applicantName: document.getElementById('lc-applicant-input').value.trim(),
      beneficiaryName: document.getElementById('lc-beneficiary-input').value.trim(),
      currency: document.getElementById('lc-currency-select').value,
      amountMinor: Number(document.getElementById('lc-amount-input').value),
      incoterm: document.getElementById('lc-incoterm-select').value,
      expiryDate: document.getElementById('lc-expiry-input').value,
      kycVerified: document.getElementById('lc-kyc-checkbox').checked,
      status: 'DRAFT'
    };
    const res = await fetch('/api/lcs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      feedback.innerHTML = `<div class="alert alert-error">${escapeHtml(data.error)}</div>`;
      return;
    }
    await loadLcs(data.lc.lcId);
    feedback.innerHTML = `<div class="alert alert-success">LC Created: <strong>${escapeHtml(data.lc.lcId)}</strong> (${escapeHtml(data.lc.status)})</div>`;
  });

  document.getElementById('lc-advance-btn').addEventListener('click', async () => {
    const feedback = document.getElementById('lc-feedback');
    if (!selectedLc) {
      feedback.innerHTML = '<div class="alert alert-error">Please select an LC application first.</div>';
      return;
    }
    const targetStatus = document.getElementById('lc-target-status-select').value;
    const res = await fetchWithBearer(`/api/lcs/${encodeURIComponent(selectedLc.lcId)}/transition`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetStatus })
    });
    const data = await res.json();
    if (!res.ok) {
      feedback.innerHTML = `<div class="alert alert-error">${escapeHtml(data.error)}</div>`;
      return;
    }
    await loadLcs(data.lc.lcId);
    feedback.innerHTML = `<div class="alert alert-success">${escapeHtml(data.lc.lcId)} transitioned to <strong>${escapeHtml(data.lc.status)}</strong>.</div>`;
  });

  document.getElementById('lc-amend-btn').addEventListener('click', async () => {
    const feedback = document.getElementById('lc-feedback');
    if (!selectedLc) {
      feedback.innerHTML = '<div class="alert alert-error">Please select an LC application first.</div>';
      return;
    }
    const newAmountMinor = Number(document.getElementById('lc-amend-amount-input').value);
    const reason = document.getElementById('lc-amend-reason-input').value.trim();
    const res = await fetchWithBearer(`/api/lcs/${encodeURIComponent(selectedLc.lcId)}/amend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newAmountMinor, reason })
    });
    const data = await res.json();
    if (!res.ok) {
      feedback.innerHTML = `<div class="alert alert-error">${escapeHtml(data.error)}</div>`;
      return;
    }
    await loadLcs(data.lc.lcId);
    feedback.innerHTML = `<div class="alert alert-success">${escapeHtml(data.lc.lcId)} amended (${escapeHtml(data.amendment.amendmentId)}) to ${Number(data.lc.amountMinor).toLocaleString('en-US')}.</div>`;
  });

  // =========================================================
  // Domain 3: RealPage Property Management
  // =========================================================
  function renderSelectedProperty() {
    document.getElementById('selected-prop-label').textContent = selectedProperty
      ? `${selectedProperty.title} (${selectedProperty.propertyId})`
      : 'None';
  }

  function renderProperties() {
    const city = document.getElementById('prop-city-filter').value;
    const type = document.getElementById('prop-type-filter').value;
    const filtered = allProperties.filter((p) => {
      if (city !== 'ALL' && p.city !== city) return false;
      if (type !== 'ALL' && p.propertyType !== type) return false;
      return true;
    });
    const list = document.getElementById('prop-list');
    list.innerHTML = '';
    filtered.forEach((p) => {
      const isSelected = selectedProperty && selectedProperty.propertyId === p.propertyId;
      const div = document.createElement('div');
      div.className = 'list-card' + (isSelected ? ' selected' : '');
      div.setAttribute('data-testid', 'prop-card-' + p.propertyId);
      div.innerHTML = `
        <div>
          <strong>${escapeHtml(p.title)}</strong>
          <span class="badge ${p.status === 'AVAILABLE' ? 'badge-ok' : 'badge-no'}">${escapeHtml(p.status)}</span>
          <div class="item-meta">${escapeHtml(p.city)} • ${escapeHtml(p.propertyType)} • Rent: ${formatInr(p.monthlyRentInr)}/mo</div>
        </div>
        <button type="button" class="btn-select ${isSelected ? 'selected' : ''}" data-testid="select-prop-${escapeHtml(p.propertyId)}">
          ${isSelected ? 'Selected' : 'Select'}
        </button>
      `;
      div.querySelector('button').addEventListener('click', () => {
        selectedProperty = p;
        renderProperties();
        renderSelectedProperty();
      });
      list.appendChild(div);
    });
  }

  async function loadRealPageData() {
    const [propsRes, agentsRes, ledgerRes] = await Promise.all([
      fetch('/api/properties'),
      fetch('/api/agents'),
      fetch('/api/ledger')
    ]);
    const propsData = await propsRes.json();
    const agentsData = await agentsRes.json();
    const ledgerData = await ledgerRes.json();

    allProperties = propsData.properties || [];
    selectedProperty = allProperties.find((p) => p.status === 'AVAILABLE') || allProperties[0] || null;
    renderProperties();
    renderSelectedProperty();

    const agentSelect = document.getElementById('agent-select');
    agentSelect.innerHTML = '';
    (agentsData.agents || []).forEach((a) => {
      const opt = document.createElement('option');
      opt.value = a.agentId;
      opt.textContent = `${a.fullName} (${a.reraLicense}) — ${a.verified ? 'Verified' : 'Unverified'}`;
      agentSelect.appendChild(opt);
    });

    const ledgerRows = document.getElementById('ledger-rows');
    ledgerRows.innerHTML = '';
    (ledgerData.entries || []).forEach((entry) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(entry.entryId)}</td>
        <td>${escapeHtml(entry.tenantName)}</td>
        <td>${escapeHtml(entry.billingMonth)}</td>
        <td>${formatInr(entry.totalBilledInr)}</td>
        <td>${formatInr(entry.paidInr)}</td>
        <td>${escapeHtml(entry.ledgerStatus)}</td>
      `;
      ledgerRows.appendChild(tr);
    });
    document.getElementById('ledger-outstanding-total').textContent = formatInr(
      ledgerData.summary ? ledgerData.summary.totalOutstandingInr : 0
    );
  }

  document.getElementById('prop-city-filter').addEventListener('change', renderProperties);
  document.getElementById('prop-type-filter').addEventListener('change', renderProperties);

  document.getElementById('tour-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const feedback = document.getElementById('schedule-feedback');
    feedback.innerHTML = '';
    const payload = {
      propertyId: selectedProperty ? selectedProperty.propertyId : '',
      agentId: document.getElementById('agent-select').value,
      prospectName: document.getElementById('prospect-name-input').value.trim(),
      slotIso: document.getElementById('tour-slot-input').value.trim()
    };
    const res = await fetch('/api/schedules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      feedback.innerHTML = `<div class="alert alert-error">${escapeHtml(data.error)}</div>`;
      return;
    }
    feedback.innerHTML = `<div class="alert alert-success">Tour Scheduled! ID: <strong>${escapeHtml(data.schedule.scheduleId)}</strong> for ${escapeHtml(data.schedule.slotIso)}</div>`;
  });

  // =========================================================
  // Domain 4: AI RAG & MCP
  // =========================================================
  document.getElementById('rag-submit').addEventListener('click', async () => {
    const question = document.getElementById('rag-input').value;
    const resultEl = document.getElementById('rag-result');
    const res = await fetch('/api/rag/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question })
    });
    const data = await res.json();
    if (!res.ok) {
      resultEl.innerHTML = `<div class="alert alert-error" data-testid="rag-error">${escapeHtml(data.error)}</div>`;
      return;
    }
    const citationsHtml = (data.citations || [])
      .map(
        (c) =>
          `<div class="citation" data-testid="rag-citation"><strong>${escapeHtml(c.docId)}</strong> — ${escapeHtml(c.title)}</div>`
      )
      .join('');
    resultEl.innerHTML = `
      <div class="alert ${data.blocked ? 'alert-error' : 'alert-success'}" data-testid="rag-answer">${escapeHtml(data.answer)}</div>
      ${citationsHtml}
    `;
  });

  const defaultMcpArgs = {
    get_vehicle_catalog: '{"category": "SUV", "availableOnly": true}',
    lookup_lc_status: '{"lcId": "LC-2026-001"}',
    search_properties: '{"city": "Noida", "propertyType": "Residential"}',
    query_policy_docs: '{"query": "SAVE10 refund"}'
  };

  document.getElementById('mcp-tool-select').addEventListener('change', (e) => {
    const tool = e.target.value;
    if (defaultMcpArgs[tool]) {
      document.getElementById('mcp-args-input').value = defaultMcpArgs[tool];
    }
  });

  document.getElementById('mcp-call-btn').addEventListener('click', async () => {
    const toolName = document.getElementById('mcp-tool-select').value;
    const argsRaw = document.getElementById('mcp-args-input').value;
    const outputEl = document.getElementById('mcp-result');
    let parsedArgs = {};
    try {
      parsedArgs = argsRaw.trim() ? JSON.parse(argsRaw) : {};
    } catch {
      outputEl.textContent = JSON.stringify({ error: 'Invalid JSON arguments' }, null, 2);
      return;
    }
    const res = await fetch('/api/mcp/call', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ toolName, arguments: parsedArgs })
    });
    const data = await res.json();
    outputEl.textContent = JSON.stringify(data, null, 2);
  });

  // Boot
  Promise.all([loadVehicles(), loadLcs(), loadRealPageData(), ensureAuthToken().catch(() => null)]);
})();
