/**
 * OR-Route - Logica Applicativa Frontend
 * Gestione Multi-Modello (CVRP, VRPTW, CARP, EV/IF), Canvas Rendering,
 * Wizard di Selezione Aziendale, e Calcolatore ROI.
 */

// Stato Applicazione Globale
const State = {
  activeTab: 'tab-carp',
  hasImportedConfigFile: false,
  cvrpConfig: null,
  cvrpResult: null,
  vrptwConfig: null,
  vrptwResult: null,
  carpConfig: null,
  carpResult: null,
  evConfig: null,
  evResult: null,
  vrppdConfig: null,
  vrppdResult: null,
  mdvrpConfig: null,
  mdvrpResult: null,
  pcarpConfig: null,
  pcarpResult: null,
  pcarpSelectedDay: 'ALL',
  carptwConfig: null,
  carptwResult: null,
  vehicleColors: ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#14b8a6', '#f97316'],
  leafletMaps: {}
};

// ==========================================
// TOAST NOTIFICATIONS
// ==========================================
function showToast(message, duration = 3500) {
  const toast = document.getElementById('toastNotification');
  if (!toast) return;
  toast.innerText = message;
  toast.style.display = 'block';
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => {
    toast.style.display = 'none';
  }, duration);
}

// ==========================================
// TAB SWITCHER
// ==========================================
function trackAnalyticsEvent(eventName, params) {
  try {
    if (typeof window.gtag === 'function' && window.OR_ROUTE_GA_ID && window.OR_ROUTE_GA_ID !== 'G-XXXXXXXXXX') {
      window.gtag('event', eventName, params || {});
    }
  } catch (_) {}
}

function toggleMobileDrawer(forceOpen) {
  const drawer = document.getElementById('mobileNavDrawer');
  const overlay = document.getElementById('mobileDrawerOverlay');
  if (!drawer || !overlay) return;
  const isOpen = typeof forceOpen === 'boolean' ? forceOpen : !drawer.classList.contains('open');
  if (isOpen) {
    drawer.classList.add('open');
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  } else {
    drawer.classList.remove('open');
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  }
}

function mobileNavTo(tabId) {
  toggleMobileDrawer(false);
  if (tabId) {
    switchMainTab(tabId, null);
  }
}

function switchModelFromDropdown(tabId) {
  if (tabId) {
    switchMainTab(tabId, null);
  }
}

function switchMainTab(tabId, btnElement) {
  State.activeTab = tabId;
  trackAnalyticsEvent('select_model', { model_tab: tabId });
  
  // Sincronizza il menù a tendina Modelli nella barra header
  const headerSelect = document.getElementById('headerModelSelect');
  if (headerSelect) {
    const hasOption = !!headerSelect.querySelector(`option[value="${tabId}"]`);
    headerSelect.value = hasOption ? tabId : '';
  }

  // Sincronizza lo stato attivo del tasto Home nella barra header
  const btnHome = document.getElementById('btnHeaderHome');
  if (btnHome) {
    if (tabId === 'tab-selector') {
      btnHome.classList.add('active');
    } else {
      btnHome.classList.remove('active');
    }
  }

  // Aggiorna classi bottoni navigazione se presenti
  document.querySelectorAll('.model-tab').forEach(b => b.classList.remove('active'));
  if (btnElement && btnElement.classList && btnElement.classList.contains('model-tab')) {
    btnElement.classList.add('active');
  } else {
    const navBtn = document.getElementById('tabBtn' + tabId.replace('tab-', '').charAt(0).toUpperCase() + tabId.replace('tab-', '').slice(1)) 
                || document.querySelector(`.model-tab[onclick*="'${tabId}'"]`);
    if (navBtn) navBtn.classList.add('active');
  }

  // Mostra/nascondi sezioni
  const sections = ['tab-selector', 'tab-cvrp', 'tab-vrptw', 'tab-carp', 'tab-intermediate', 'tab-vrppd', 'tab-mdvrp', 'tab-pcarp', 'tab-carptw', 'tab-carpif', 'tab-dcarp', 'tab-roi', 'tab-faq'];
  sections.forEach(s => {
    const el = document.getElementById(s);
    if (el) el.style.display = (s === tabId) ? 'block' : 'none';
  });

  // Riporta sempre la visualizzazione in cima alla scheda selezionata
  window.scrollTo({ top: 0, behavior: 'smooth' });
  const targetSection = document.getElementById(tabId);
  if (targetSection) {
    targetSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // Aggiorna l'hash URL per consentire ricaricamento o link diretto (mantiene l'URL pulito sulla Home)
  try {
    if (window.history && window.history.replaceState) {
      if (tabId === 'tab-selector') {
        const cleanUrl = window.location.pathname + window.location.search;
        window.history.replaceState(null, null, cleanUrl);
      } else {
        window.history.replaceState(null, null, '#' + tabId);
      }
    }
  } catch (_) {}

  // Render o caricamento se non ancora eseguito (SENZA auto-solving)
  if (tabId === 'tab-cvrp') {
    if (!State.cvrpConfig) loadCvrpConfig();
    else drawRouteCanvas('cvrpCanvas', State.cvrpConfig, State.cvrpResult || null);
  } else if (tabId === 'tab-vrptw') {
    if (!State.vrptwConfig) loadVrptwConfig();
    else drawRouteCanvas('vrptwCanvas', State.vrptwConfig, State.vrptwResult || null);
  } else if (tabId === 'tab-carp') {
    if (!State.carpConfig) loadCarpConfig();
    else renderCarpTables();
  } else if (tabId === 'tab-intermediate') {
    if (!State.evConfig) loadEvConfig();
    else drawEvCanvas('evCanvas', State.evConfig, State.evResult || null);
  } else if (tabId === 'tab-vrppd') {
    if (!State.vrppdConfig) loadVrppdConfig();
    else drawVrppdCanvas('vrppdCanvas', State.vrppdConfig, State.vrppdResult || null);
  } else if (tabId === 'tab-mdvrp') {
    if (!State.mdvrpConfig) loadMdvrpConfig();
    else drawMdvrpCanvas('mdvrpCanvas', State.mdvrpConfig, State.mdvrpResult || null);
  } else if (tabId === 'tab-pcarp') {
    if (!State.pcarpConfig) loadPcarpConfig();
    else drawPcarpCanvas('pcarpCanvas', State.pcarpConfig, State.pcarpResult || null);
  } else if (tabId === 'tab-carptw') {
    if (!State.carptwConfig) loadCarptwConfig();
    else drawCarptwCanvas('carptwCanvas', State.carptwConfig, State.carptwResult || null);
  } else if (tabId === 'tab-carpif') {
    if (!State.carpifConfig) loadCarpifConfig();
    else if (State.carpifResult) renderCarpifLeafletMap(State.carpifConfig, State.carpifResult);
  } else if (tabId === 'tab-dcarp') {
    if (!State.dcarpConfig) loadDcarpConfig();
    else if (State.dcarpResult) renderDcarpLeafletMap(State.dcarpConfig, State.dcarpResult);
  }

  // Invalida dimensione mappa Leaflet dopo la visualizzazione per garantire il rendering fluido delle mattonelle Stradario
  setTimeout(() => {
    const mapIdMap = {
      'tab-cvrp': 'cvrpMap',
      'tab-vrptw': 'vrptwMap',
      'tab-intermediate': 'evMap',
      'tab-vrppd': 'vrppdMap',
      'tab-mdvrp': 'mdvrpMap',
      'tab-pcarp': 'pcarpMap',
      'tab-carptw': 'carptwMap',
      'tab-carpif': 'carpifMap',
      'tab-dcarp': 'dcarpMap'
    };
    const targetMapId = mapIdMap[tabId];
    if (targetMapId && State.leafletMaps && State.leafletMaps[targetMapId]) {
      try { State.leafletMaps[targetMapId].invalidateSize(); } catch (_) {}
    }
  }, 120);

  // Riapplica la traduzione multilingua se la lingua attiva è inglese
  if (typeof window.applyTranslationsToDOM === 'function' && typeof window.getLanguage === 'function' && window.getLanguage() === 'en') {
    setTimeout(window.applyTranslationsToDOM, 40);
  }
}

// ==========================================
// 1. WIZARD: SELETTORE GUIDATO E FLOTTA ETEROGENEA
// ==========================================
const wizardAnswers = {
  type: 'streets',
  pickupDelivery: 'no',
  multiDepot: 'no',
  timeWindows: 'no',
  intermediate: 'no',
  periodicCalendar: 'no',
  streetTimeWindows: 'no',
  stopMinutes: 6.0,
  recommendedModel: 'carp',
  fleetCategories: [
    {
      id: 'cat_furgoni',
      name: 'Furgone Patente B (City)',
      qty: 2,
      capacity: 1500,
      driverRate: 20.0,
      crewSize: 1,
      shiftHours: 7.0,
      vehicleDaily: 25.0,
      calculatedFixedCost: 165.0,
      costPerKm: 0.90
    },
    {
      id: 'cat_compattatori',
      name: 'Compattatore Medio 2 Assi',
      qty: 2,
      capacity: 4500,
      driverRate: 22.0,
      crewSize: 1,
      shiftHours: 7.0,
      vehicleDaily: 35.0,
      calculatedFixedCost: 189.0,
      costPerKm: 1.25
    }
  ]
};

function selectWizardOption(step, value, btn) {
  wizardAnswers[step] = value;
  
  if (btn) {
    const container = btn.closest('.wizard-options');
    if (container) {
      container.querySelectorAll('.option-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
    }
  }
  
  evaluateWizard();
}

function renderWizardFleetTable() {
  const tbody = document.getElementById('wizardFleetBody');
  if (!tbody) return;

  tbody.innerHTML = '';
  wizardAnswers.fleetCategories.forEach((cat, idx) => {
    // Ricalcolo costo fisso riga
    cat.calculatedFixedCost = (cat.driverRate * cat.crewSize * cat.shiftHours) + cat.vehicleDaily;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <input type="text" class="cell-inp" style="width: 100%; font-weight: 600;" value="${cat.name}" onchange="updateWizardFleetCategory(${idx}, 'name', this.value)">
      </td>
      <td>
        <input type="number" class="cell-inp" style="width: 100%; text-align: center;" min="1" max="50" value="${cat.qty}" onchange="updateWizardFleetCategory(${idx}, 'qty', parseInt(this.value)||1)">
      </td>
      <td>
        <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="100" max="50000" step="100" value="${cat.capacity}" onchange="updateWizardFleetCategory(${idx}, 'capacity', parseFloat(this.value)||1000)">
      </td>
      <td>
        <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="10" max="100" step="1" value="${cat.driverRate}" onchange="updateWizardFleetCategory(${idx}, 'driverRate', parseFloat(this.value)||20)">
      </td>
      <td>
        <select class="cell-inp" style="width: 100%;" onchange="updateWizardFleetCategory(${idx}, 'crewSize', parseInt(this.value)||1)">
          <option value="1" ${cat.crewSize === 1 ? 'selected' : ''}>1 (Solo autista)</option>
          <option value="2" ${cat.crewSize === 2 ? 'selected' : ''}>2 (Autista+Operatore)</option>
        </select>
      </td>
      <td>
        <input type="number" class="cell-inp" style="width: 100%; text-align: center;" min="4" max="14" step="0.5" value="${cat.shiftHours}" onchange="updateWizardFleetCategory(${idx}, 'shiftHours', parseFloat(this.value)||7)">
      </td>
      <td>
        <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="0" max="500" step="5" value="${cat.vehicleDaily}" onchange="updateWizardFleetCategory(${idx}, 'vehicleDaily', parseFloat(this.value)||0)">
      </td>
      <td style="font-weight: 700; color: #34d399; font-size: 13.5px; text-align: right; padding-right: 10px;">
        ${cat.calculatedFixedCost.toFixed(2)} €
      </td>
      <td>
        <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="0.2" max="10.0" step="0.05" value="${cat.costPerKm}" onchange="updateWizardFleetCategory(${idx}, 'costPerKm', parseFloat(this.value)||1.2)">
      </td>
      <td style="text-align: center;">
        <button class="btn-del" onclick="removeWizardFleetRow(${idx})" title="Rimuovi tipologia mezzo">✕</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  recalcWizardFleetTotals();
}

function updateWizardFleetCategory(index, field, value) {
  if (index >= 0 && index < wizardAnswers.fleetCategories.length) {
    wizardAnswers.fleetCategories[index][field] = value;
    // Ricalcolo del costo fisso
    const cat = wizardAnswers.fleetCategories[index];
    cat.calculatedFixedCost = (cat.driverRate * cat.crewSize * cat.shiftHours) + cat.vehicleDaily;
    renderWizardFleetTable();
    evaluateWizard();
  }
}

function addWizardFleetRow() {
  const newIdx = wizardAnswers.fleetCategories.length + 1;
  wizardAnswers.fleetCategories.push({
    id: `cat_custom_${Date.now()}`,
    name: `Nuova Tipologia Mezzo ${newIdx}`,
    qty: 1,
    capacity: 3500,
    driverRate: 22.0,
    crewSize: 1,
    shiftHours: 7.0,
    vehicleDaily: 30.0,
    calculatedFixedCost: 184.0,
    costPerKm: 1.20
  });
  renderWizardFleetTable();
  evaluateWizard();
  showToast('Nuova tipologia di mezzo aggiunta alla flotta!');
}

function removeWizardFleetRow(index) {
  if (wizardAnswers.fleetCategories.length <= 1) {
    showToast('È necessario mantenere almeno una tipologia di mezzo nella flotta!');
    return;
  }
  wizardAnswers.fleetCategories.splice(index, 1);
  renderWizardFleetTable();
  evaluateWizard();
}

function loadWizardFleetPreset(presetType) {
  if (presetType === 'rsu_mixed') {
    wizardAnswers.fleetCategories = [
      {
        id: 'cat_vasca',
        name: 'Furgone Vasca Ribaltabile (Patente B)',
        qty: 2,
        capacity: 1500,
        driverRate: 20.0,
        crewSize: 1,
        shiftHours: 7.0,
        vehicleDaily: 25.0,
        calculatedFixedCost: 165.0,
        costPerKm: 0.90
      },
      {
        id: 'cat_comp2assi',
        name: 'Compattatore Posteriore 2 Assi',
        qty: 3,
        capacity: 4500,
        driverRate: 22.0,
        crewSize: 2,
        shiftHours: 7.0,
        vehicleDaily: 45.0,
        calculatedFixedCost: 353.0,
        costPerKm: 1.35
      }
    ];
  } else if (presetType === 'express_delivery') {
    wizardAnswers.fleetCategories = [
      {
        id: 'cat_cityvan',
        name: 'City Van Consegne Rapide',
        qty: 3,
        capacity: 1200,
        driverRate: 20.0,
        crewSize: 1,
        shiftHours: 7.5,
        vehicleDaily: 22.0,
        calculatedFixedCost: 172.0,
        costPerKm: 0.85
      },
      {
        id: 'cat_vanmaxi',
        name: 'Furgone Gran Volume Maxi',
        qty: 2,
        capacity: 2500,
        driverRate: 22.0,
        crewSize: 1,
        shiftHours: 7.5,
        vehicleDaily: 32.0,
        calculatedFixedCost: 197.0,
        costPerKm: 1.05
      }
    ];
  } else if (presetType === 'heavy_haul') {
    wizardAnswers.fleetCategories = [
      {
        id: 'cat_motrice2assi',
        name: 'Motrice Pesante 2 Assi (RSU/Merci)',
        qty: 2,
        capacity: 5000,
        driverRate: 22.0,
        crewSize: 1,
        shiftHours: 7.0,
        vehicleDaily: 40.0,
        calculatedFixedCost: 194.0,
        costPerKm: 1.35
      },
      {
        id: 'cat_camion3assi',
        name: 'Camion Pesante 3 Assi / Scarrabile',
        qty: 2,
        capacity: 11000,
        driverRate: 24.0,
        crewSize: 2,
        shiftHours: 7.0,
        vehicleDaily: 75.0,
        calculatedFixedCost: 411.0,
        costPerKm: 1.95
      }
    ];
  } else {
    // Monotipo Standard
    wizardAnswers.fleetCategories = [
      {
        id: 'cat_standard',
        name: 'Compattatore Medio 2 Assi Standard',
        qty: 3,
        capacity: 4500,
        driverRate: 22.0,
        crewSize: 1,
        shiftHours: 7.0,
        vehicleDaily: 35.0,
        calculatedFixedCost: 189.0,
        costPerKm: 1.20
      }
    ];
  }

  renderWizardFleetTable();
  evaluateWizard();
  showToast(`Preset flotta applicato con successo!`);
}

function recalcWizardFleetTotals() {
  let totVehicles = 0;
  let totCapacity = 0;
  let totFixedCost = 0;
  let weightedKmCostSum = 0;

  wizardAnswers.fleetCategories.forEach(cat => {
    totVehicles += cat.qty;
    totCapacity += (cat.qty * cat.capacity);
    totFixedCost += (cat.qty * cat.calculatedFixedCost);
    weightedKmCostSum += (cat.qty * cat.costPerKm);
  });

  const avgKmCost = totVehicles > 0 ? (weightedKmCostSum / totVehicles) : 1.20;

  const vehEl = document.getElementById('wizTotalVehicles');
  if (vehEl) vehEl.innerText = `${totVehicles} mezzi`;

  const capEl = document.getElementById('wizTotalCapacity');
  if (capEl) capEl.innerText = `${totCapacity.toLocaleString('it-IT')} kg`;

  const fixEl = document.getElementById('wizTotalFixedCost');
  if (fixEl) fixEl.innerText = `${totFixedCost.toFixed(2)} €/turno`;

  const kmEl = document.getElementById('wizAvgCostKm');
  if (kmEl) kmEl.innerText = `${avgKmCost.toFixed(2)} €/km`;

  // Badge Riepilogo Flotta
  const summaryParts = wizardAnswers.fleetCategories.map(c => `${c.qty}x ${c.name}`);
  const badgeSummary = document.getElementById('wizBadgeFleetSummary');
  if (badgeSummary) badgeSummary.innerText = summaryParts.join(' + ') || '--';

  const badgeCap = document.getElementById('wizBadgeCapacity');
  if (badgeCap) badgeCap.innerText = `${totCapacity.toLocaleString('it-IT')} kg`;

  const badgeFix = document.getElementById('wizBadgeFixedCost');
  if (badgeFix) badgeFix.innerText = `${totFixedCost.toFixed(2)} €/turno`;

  const badgeKm = document.getElementById('wizBadgeCostKm');
  if (badgeKm) badgeKm.innerText = `${avgKmCost.toFixed(2)} €/km`;

  syncWizardFleetToModels();
}

function getWizardConcreteVehicles() {
  const concreteVehicles = [];
  if (!wizardAnswers || !wizardAnswers.fleetCategories) return concreteVehicles;
  wizardAnswers.fleetCategories.forEach(cat => {
    const qty = parseInt(cat.qty) || 1;
    for (let i = 1; i <= qty; i++) {
      const suffix = qty > 1 ? `_${i}` : '';
      const cleanName = (cat.name || 'Mezzo').replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '') + suffix;
      concreteVehicles.push({
        name: cleanName,
        category: cat.name || 'Standard',
        capacity: parseFloat(cat.capacity) || 1000,
        capacity_kg: parseFloat(cat.capacity) || 1000,
        crew_size: parseInt(cat.crewSize) || 1,
        driver_rate: parseFloat(cat.driverRate) || 22.0,
        vehicle_daily: parseFloat(cat.vehicleDaily) || 40.0,
        fixed_cost: parseFloat(cat.calculatedFixedCost) || 0,
        cost_per_km: parseFloat(cat.costPerKm) || 1.2
      });
    }
  });
  return concreteVehicles;
}

function syncWizardFleetToModels() {
  if (State.hasImportedConfigFile) return;
  const concreteVehicles = getWizardConcreteVehicles();
  if (!concreteVehicles.length) return;

  // CVRP
  if (State.cvrpConfig) {
    State.cvrpConfig.vehicles = concreteVehicles.map(v => ({
      name: v.name,
      capacity: v.capacity,
      fixed_cost: v.fixed_cost,
      cost_per_km: v.cost_per_km
    }));
    if (State.activeTab === 'tab-cvrp') renderCvrpTables();
  }

  // VRPTW
  if (State.vrptwConfig) {
    State.vrptwConfig.vehicles = concreteVehicles.map(v => ({
      name: v.name,
      capacity: v.capacity,
      fixed_cost: v.fixed_cost,
      cost_per_km: v.cost_per_km
    }));
    if (State.activeTab === 'tab-vrptw') renderVrptwTables();
  }

  // CARP
  if (State.carpConfig) {
    const carpDemand = (State.carpConfig.streets || []).reduce((acc, s) => acc + (parseFloat(s.demand_kg) || 0), 0);
    const wizCap = concreteVehicles.reduce((acc, v) => acc + (parseFloat(v.capacity_kg) || 0), 0);
    const curCap = (State.carpConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity_kg) || 0), 0);
    if (!State.carpConfig.vehicles || State.carpConfig.vehicles.length === 0 || wizCap >= carpDemand || curCap < carpDemand) {
      State.carpConfig.vehicles = concreteVehicles.map(v => ({
        name: v.name,
        capacity_kg: v.capacity_kg,
        crew_size: v.crew_size || 1,
        driver_rate: v.driver_rate !== undefined ? v.driver_rate : 22.0,
        vehicle_daily: v.vehicle_daily !== undefined ? v.vehicle_daily : 40.0,
        fixed_cost: v.fixed_cost,
        cost_per_km: v.cost_per_km !== undefined ? v.cost_per_km : 1.20,
        description: v.category
      }));
    }
    if (State.activeTab === 'tab-carp') renderCarpTables();
  }

  // EV-VRP
  if (State.evConfig) {
    State.evConfig.vehicles = concreteVehicles.map((v, idx) => ({
      name: v.name,
      capacity: v.capacity,
      battery_kwh: 60 + (idx * 10),
      fixed_cost: v.fixed_cost,
      kwh_cost: 0.38,
      kwh_per_km: 0.45
    }));
    if (State.activeTab === 'tab-intermediate') renderEvTables();
  }

  // VRPPD
  if (State.vrppdConfig) {
    State.vrppdConfig.vehicles = concreteVehicles.map(v => ({
      name: v.name,
      capacity: v.capacity,
      fixed_cost: v.fixed_cost,
      cost_per_km: v.cost_per_km,
      description: v.category
    }));
    if (State.activeTab === 'tab-vrppd') renderVrppdTables();
  }

  // MDVRP
  if (State.mdvrpConfig) {
    const firstDep = (State.mdvrpConfig.depots && State.mdvrpConfig.depots[0]) ? State.mdvrpConfig.depots[0].id : '';
    State.mdvrpConfig.vehicles = concreteVehicles.map(v => ({
      name: v.name,
      home_depot: firstDep,
      capacity: v.capacity,
      fixed_cost: v.fixed_cost,
      cost_per_km: v.cost_per_km
    }));
    if (State.activeTab === 'tab-mdvrp') renderMdvrpTables();
  }

  // PCARP
  if (State.pcarpConfig && !State.pcarpCustomFleet) {
    State.pcarpConfig.vehicles = concreteVehicles.map(v => {
      const capKg = v.capacity_kg || v.capacity || 4000;
      return {
        name: v.name,
        capacity_kg: capKg,
        volume_m3: v.volume_m3 || Math.round((capKg / 250.0) * 10) / 10,
        fixed_cost: v.fixed_cost,
        cost_per_km: v.cost_per_km,
        description: v.category
      };
    });
    if (State.activeTab === 'tab-pcarp') renderPcarpTables();
  }

  // CARPTW
  if (State.carptwConfig) {
    State.carptwConfig.vehicles = concreteVehicles.map(v => ({
      name: v.name,
      capacity_kg: v.capacity_kg || v.capacity,
      fixed_cost: v.fixed_cost,
      cost_per_km: v.cost_per_km,
      description: v.category
    }));
    if (State.activeTab === 'tab-carptw') renderCarptwTables();
  }
}

function evaluateWizard() {
  const resCard = document.getElementById('wizardResult');
  const title = document.getElementById('wizardModelTitle');
  const desc = document.getElementById('wizardModelDesc');
  const ctaBtn = document.getElementById('wizardCtaBtn');

  const stopMin = parseFloat(document.getElementById('wizStopMinutes')?.value) || 6.0;
  wizardAnswers.stopMinutes = stopMin;

  recalcWizardFleetTotals();

  if (!resCard) return;
  resCard.style.display = 'block';

  // Logica di raccomandazione modello
  if (wizardAnswers.type === 'streets') {
    if (wizardAnswers.periodicCalendar === 'yes') {
      wizardAnswers.recommendedModel = 'pcarp';
      if (title) title.innerText = '🎯 Modello Consigliato: PCARP (Periodic Capacitated Arc Routing Problem)';
      if (desc) desc.innerText = 'La tua flotta opera su rete stradale per la raccolta differenziata porta a porta organizzata su calendario settimanale multi-giorno (es. Lun-Sab) con frazioni alternate (Umido, Carta, Plastica, Secco, Vetro). Il modello PCARP bilancia uniformemente i carichi di lavoro sui 6 giorni, eliminando colli di bottiglia e abbattendo i km di trasferimento.';
      if (ctaBtn) ctaBtn.innerText = '⚡ Inietta Questa Flotta nel Modello PCARP Settimanale ➔';

    } else if (wizardAnswers.streetTimeWindows === 'yes') {
      wizardAnswers.recommendedModel = 'carptw';
      if (title) title.innerText = '🎯 Modello Consigliato: CARPTW (Arc Routing con Finestre Orarie su Strade & ZTL)';
      if (desc) desc.innerText = 'I servizi di spazzamento o raccolta lungo le vie richiedono il rispetto di orari tassativi (es. ZTL prima delle 07:30, strade scolastiche prima delle 08:00, pulizia post-mercato rionale). Il modello CARPTW pianifica i percorsi garantendo il 100% di rispetto delle finestre orarie ed eliminando i tempi morti di attesa.';
      if (ctaBtn) ctaBtn.innerText = '⚡ Inietta Questa Flotta nel Modello CARPTW con Orari ➔';

    } else if (wizardAnswers.intermediate === 'yes') {
      wizardAnswers.recommendedModel = 'intermediate';
      if (title) title.innerText = '🎯 Modello Consigliato: WCVRPTW-IF / EV-VRP (Scarichi Intermedi o Flotta Elettrica)';
      if (desc) desc.innerText = 'I compattatori devono effettuare soste intermedie obbligatorie prima del rientro (svuotamento compattatori in impianti TMB/discariche o ricarica rapida alle colonnine DC per furgoni elettrici). Il modello gestisce cicli multipli con azzeramento di carico o ripristino della batteria a metà turno.';
      if (ctaBtn) ctaBtn.innerText = '⚡ Inietta Questa Flotta nel Modello con Impianti Intermedi ➔';

    } else {
      wizardAnswers.recommendedModel = 'carp';
      if (title) title.innerText = '🎯 Modello Consigliato: CARP (Capacitated Arc Routing Problem)';
      if (desc) desc.innerText = 'La tua flotta opera lungo la rete viaria continua (igiene urbana, raccolta differenziata porta a porta, spazzatrici, sgombero neve, pulizia caditoie, ispezione condotte). Il modello CARP ottimizza i tracciati su archi stradali, abbatte fino al 35% di transiti a vuoto (deadheading) e garantisce il 100% di copertura delle vie con il minor numero di mezzi.';
      if (ctaBtn) ctaBtn.innerText = '⚡ Inietta Questa Flotta nel Modello CARP & Apri Mappa GIS ➔';
    }

  } else {
    // Punti / Clienti
    if (wizardAnswers.pickupDelivery === 'yes') {
      wizardAnswers.recommendedModel = 'vrppd';
      if (title) title.innerText = '🎯 Modello Consigliato: VRPPD (Pickup and Delivery Problem)';
      if (desc) desc.innerText = 'La tua attività prevede ordini in cui ciascun cliente richiede un ritiro e una successiva consegna effettuati dallo stesso mezzo nel corso del medesimo giro (corrieri espressi, navette merci, ritiri ingombranti e recapito a impianto). Il modello VRPPD sincronizza i percorsi rispettando la precedenza Ritiro ➔ Consegna e il carico dinamico a bordo.';
      if (ctaBtn) ctaBtn.innerText = '⚡ Inietta Questa Flotta nel Modello VRPPD Accoppiato ➔';

    } else if (wizardAnswers.multiDepot === 'yes') {
      wizardAnswers.recommendedModel = 'mdvrp';
      if (title) title.innerText = '🎯 Modello Consigliato: MDVRP (Multi-Depot Vehicle Routing Problem)';
      if (desc) desc.innerText = 'L\'azienda dispone di più magazzini territoriali, cantieri operativi o centri di raccolta dislocati. I veicoli partono e tornano al rispettivo Home Depot. Il modello MDVRP clusterizza e assegna in modo matematicamente ottimale i clienti al deposito più conveniente, eliminando sovrapposizioni e abbattendo i km di trasferimento.';
      if (ctaBtn) ctaBtn.innerText = '⚡ Inietta Questa Flotta nel Modello MDVRP Multi-Sito ➔';

    } else if (wizardAnswers.intermediate === 'yes') {
      wizardAnswers.recommendedModel = 'intermediate';
      if (title) title.innerText = '🎯 Modello Consigliato: WCVRPTW-IF / EV-VRP (Scarichi Intermedi o Flotta Elettrica)';
      if (desc) desc.innerText = 'I veicoli devono effettuare soste intermedie obbligatorie prima del rientro (svuotamento in discariche o ricarica rapida alle colonnine DC per furgoni elettrici). Il modello gestisce cicli multipli con azzeramento di carico o ripristino della batteria a metà turno.';
      if (ctaBtn) ctaBtn.innerText = '⚡ Inietta Questa Flotta nel Modello con Impianti Intermedi ➔';

    } else if (wizardAnswers.timeWindows === 'yes') {
      wizardAnswers.recommendedModel = 'vrptw';
      if (title) title.innerText = '🎯 Modello Consigliato: VRPTW (Vehicle Routing with Time Windows)';
      if (desc) desc.innerText = 'I clienti richiedono consegne in orari tassativi (es. farmacie, supermercati con slot di scarico merci, alimentari deperibili, appuntamenti tecnici). Il modello VRPTW calcola gli itinerari garantendo il rispetto del 100% delle finestre temporali ed eliminando le attese a vuoto.';
      if (ctaBtn) ctaBtn.innerText = '⚡ Inietta Questa Flotta nel Modello VRPTW (Finestre Orarie) ➔';

    } else {
      wizardAnswers.recommendedModel = 'cvrp';
      if (title) title.innerText = '🎯 Modello Consigliato: CVRP (Capacitated Vehicle Routing Problem)';
      if (desc) desc.innerText = 'Distribuisci merci o pacchi a singoli indirizzi da un magazzino centrale con vincoli di carico massimo dei furgoni. Il modello CVRP standard minimizza i km totali percorsi e massimizza la saturazione dei veicoli (risparmio medio del 18-24% su carburante e flotta).';
      if (ctaBtn) ctaBtn.innerText = '⚡ Inietta Questa Flotta nel Modello CVRP Logistica ➔';
    }
  }

  // Sincronizza il badge di anteprima in Area 1 della Landing Page
  const recBadge = document.getElementById('landingArea1RecBadge');
  if (recBadge && title) {
    recBadge.innerText = title.innerText.replace('🎯 Modello Consigliato: ', '');
  }
}

async function applyWizardParametersToModel() {
  const model = wizardAnswers.recommendedModel || 'carp';
  
  // Unroll della flotta eterogenea definita dall'utente
  const concreteVehicles = getWizardConcreteVehicles();
  const totVehicles = concreteVehicles.length;
  const avgKmCost = concreteVehicles.reduce((acc, v) => acc + v.cost_per_km, 0) / (totVehicles || 1);

  if (model === 'carp') {
    if (!State.carpConfig || !State.carpConfig.streets || State.carpConfig.streets.length === 0) {
      await loadCarpConfig();
    }
    if (State.carpConfig) {
      State.carpConfig.vehicles = concreteVehicles.map(v => ({
        name: v.name,
        capacity_kg: v.capacity_kg,
        crew_size: v.crew_size || 1,
        driver_rate: v.driver_rate !== undefined ? v.driver_rate : 22.0,
        vehicle_daily: v.vehicle_daily !== undefined ? v.vehicle_daily : 40.0,
        fixed_cost: v.fixed_cost,
        cost_per_km: v.cost_per_km !== undefined ? v.cost_per_km : 1.20,
        description: v.category
      }));
      try {
        await fetch('/api/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(State.carpConfig)
        });
      } catch (e) { console.warn('Errore salvataggio config CARP:', e); }
    }
    renderCarpTables();
    switchMainTab('tab-carp', null);

    // Inietta flotta & Apri Mappa GIS Folium
    const iframe = document.getElementById('carpMapIframe');
    if (iframe) {
      iframe.removeAttribute('srcdoc');
      iframe.src = '/output/percorso_raccolta.html?t=' + Date.now();
      setTimeout(() => {
        iframe.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 250);
    }
    showToast(`Flotta eterogenea (${totVehicles} mezzi) applicata al CARP e Mappa GIS aperta!`);

  } else if (model === 'pcarp') {
    if (!State.pcarpConfig) await loadPcarpConfig();
    if (State.pcarpConfig) {
      State.pcarpCustomFleet = true;
      State.pcarpConfig.vehicles = concreteVehicles.map(v => {
        const capKg = v.capacity_kg || v.capacity || 4000;
        return {
          name: v.name,
          capacity_kg: capKg,
          volume_m3: v.volume_m3 || Math.round((capKg / 250.0) * 10) / 10,
          fixed_cost: v.fixed_cost,
          cost_per_km: v.cost_per_km,
          description: v.category
        };
      });
      try {
        await fetch('/api/pcarp/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(State.pcarpConfig)
        });
      } catch (e) { console.warn('Errore salvataggio PCARP:', e); }
    }
    renderPcarpTables();
    switchMainTab('tab-pcarp', null);
    showToast(`Flotta eterogenea (${totVehicles} mezzi) applicata al PCARP! Verifica il calendario e premi 'Risolvi'.`);

  } else if (model === 'carptw') {
    if (!State.carptwConfig) await loadCarptwConfig();
    if (State.carptwConfig) {
      State.carptwConfig.vehicles = concreteVehicles.map(v => ({
        name: v.name,
        capacity_kg: v.capacity_kg || v.capacity,
        fixed_cost: v.fixed_cost,
        cost_per_km: v.cost_per_km,
        description: v.category
      }));
      try {
        await fetch('/api/carptw/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(State.carptwConfig)
        });
      } catch (e) { console.warn('Errore salvataggio CARPTW:', e); }
    }
    renderCarptwTables();
    switchMainTab('tab-carptw', null);
    showToast(`Flotta eterogenea (${totVehicles} mezzi) applicata al CARPTW! Verifica le finestre orarie e premi 'Risolvi'.`);

  } else if (model === 'vrppd') {
    if (!State.vrppdConfig) await loadVrppdConfig();
    if (State.vrppdConfig) {
      State.vrppdConfig.vehicles = concreteVehicles.map(v => ({
        name: v.name,
        capacity: v.capacity,
        fixed_cost: v.fixed_cost,
        cost_per_km: v.cost_per_km,
        description: v.category
      }));
      State.vrppdConfig.cost_per_km = Math.round(avgKmCost * 100) / 100;
      try {
        await fetch('/api/vrppd/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(State.vrppdConfig)
        });
      } catch (e) { console.warn('Errore salvataggio VRPPD:', e); }
    }
    renderVrppdTables();
    switchMainTab('tab-vrppd', null);
    showToast(`Flotta eterogenea (${totVehicles} mezzi) applicata al VRPPD! Inserisci o verifica le coordinate, poi premi 'Risolvi'.`);

  } else if (model === 'mdvrp') {
    if (!State.mdvrpConfig) await loadMdvrpConfig();
    if (State.mdvrpConfig) {
      const depots = State.mdvrpConfig.depots || [];
      const numDepots = depots.length || 1;
      State.mdvrpConfig.vehicles = concreteVehicles.map((v, idx) => ({
        name: v.name,
        home_depot: depots[idx % numDepots] ? depots[idx % numDepots].id : 'DEP_1',
        capacity: v.capacity,
        fixed_cost: v.fixed_cost,
        cost_per_km: v.cost_per_km
      }));
      State.mdvrpConfig.cost_per_km = Math.round(avgKmCost * 100) / 100;
      try {
        await fetch('/api/mdvrp/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(State.mdvrpConfig)
        });
      } catch (e) { console.warn('Errore salvataggio MDVRP:', e); }
    }
    renderMdvrpTables();
    switchMainTab('tab-mdvrp', null);
    showToast(`Flotta eterogenea (${totVehicles} mezzi) ripartita su MDVRP! Inserisci o verifica le coordinate, poi premi 'Risolvi'.`);

  } else if (model === 'vrptw') {
    if (!State.vrptwConfig) await loadVrptwConfig();
    if (State.vrptwConfig) {
      State.vrptwConfig.vehicles = concreteVehicles.map(v => ({
        name: v.name,
        capacity: v.capacity,
        fixed_cost: v.fixed_cost,
        cost_per_km: v.cost_per_km
      }));
      State.vrptwConfig.cost_per_km = Math.round(avgKmCost * 100) / 100;
      try {
        await fetch('/api/vrptw/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(State.vrptwConfig)
        });
      } catch (e) { console.warn('Errore salvataggio VRPTW:', e); }
    }
    renderVrptwTables();
    switchMainTab('tab-vrptw', null);
    showToast(`Flotta eterogenea (${totVehicles} mezzi) applicata al VRPTW! Inserisci o verifica orari e coordinate, poi premi 'Risolvi'.`);

  } else if (model === 'intermediate') {
    if (!State.evConfig) await loadEvConfig();
    if (State.evConfig) {
      State.evConfig.vehicles = concreteVehicles.map((v, i) => ({
        name: v.name,
        capacity: v.capacity,
        battery_kwh: 60.0 + (i * 10.0),
        fixed_cost: v.fixed_cost,
        kwh_cost: 0.38,
        kwh_per_km: 0.45
      }));
      try {
        await fetch('/api/ev_vrp/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(State.evConfig)
        });
      } catch (e) { console.warn('Errore salvataggio EV-VRP:', e); }
    }
    renderEvTables();
    switchMainTab('tab-intermediate', null);
    showToast(`Flotta (${totVehicles} mezzi) applicata a WCVRPTW-IF / EV-VRP! Inserisci o verifica le coordinate, poi premi 'Risolvi'.`);

  } else {
    // CVRP
    if (!State.cvrpConfig) await loadCvrpConfig();
    if (State.cvrpConfig) {
      State.cvrpConfig.vehicles = concreteVehicles.map(v => ({
        name: v.name,
        capacity: v.capacity,
        fixed_cost: v.fixed_cost,
        cost_per_km: v.cost_per_km
      }));
      State.cvrpConfig.cost_per_km = Math.round(avgKmCost * 100) / 100;
      try {
        await fetch('/api/cvrp/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(State.cvrpConfig)
        });
      } catch (e) { console.warn('Errore salvataggio CVRP:', e); }
    }
    renderCvrpTables();
    switchMainTab('tab-cvrp', null);
    showToast(`Flotta eterogenea (${totVehicles} mezzi) applicata al CVRP! Inserisci o verifica le coordinate, poi premi 'Risolvi'.`);
  }

  saveToLocalStorage();
}

// ==========================================
// GESTIONE SCENARI & SALVATAGGIO UTENTE
// (Deprecato: export/import JSON locale sostituito dalla gestione Cloud Scenarios SQLite)
// ==========================================
function exportPlatformSettings() {
  openSaveScenarioModal();
}

function handleImportConfigFile(event) {
  openScenariosModal();
}

function saveToLocalStorage() {
  try {
    const cache = {
      wizard_answers: wizardAnswers,
      carp_config: State.carpConfig,
      cvrp_config: State.cvrpConfig,
      vrptw_config: State.vrptwConfig,
      ev_vrp_config: State.evConfig,
      vrppd_config: State.vrppdConfig,
      mdvrp_config: State.mdvrpConfig,
      pcarp_config: State.pcarpConfig,
      carptw_config: State.carptwConfig
    };
    localStorage.setItem('or_route_local_backup', JSON.stringify(cache));
  } catch (e) {
    console.warn('Errore salvataggio localStorage:', e);
  }
}

// ==========================================
// 2. MODELLO CVRP: LOGISTICA & CONSEGNE MERCI
// ==========================================
async function loadCvrpConfig() {
  if (!State.cvrpConfig) {
    try {
      const res = await fetch('/api/cvrp/config');
      if (res.ok) State.cvrpConfig = await res.json();
    } catch (e) {
      console.error('Errore caricamento CVRP:', e);
    }
  }
  if (!State.cvrpConfig) {
    State.cvrpConfig = {
      name: 'CVRP Flotta Personalizzata',
      cost_per_km: 1.20,
      depot: { name: 'Hub Logistico', lat: 45.385, lon: 10.95 },
      customers: [],
      vehicles: []
    };
  }
  if (!State.hasImportedConfigFile && typeof syncWizardFleetToModels === 'function') {
    syncWizardFleetToModels();
  }
  renderCvrpTables();
  renderLeafletRouteMap('cvrpMap', 'cvrp', State.cvrpConfig, State.cvrpResult || null);
  drawRouteCanvas('cvrpCanvas', State.cvrpConfig, State.cvrpResult || null);
}

function renderCvrpTables() {
  if (!State.cvrpConfig) return;

  // 0. Deposito CVRP
  const dep = State.cvrpConfig.depot;
  const nameInp = document.getElementById('cvrpDepotName');
  const latInp = document.getElementById('cvrpDepotLat');
  const lonInp = document.getElementById('cvrpDepotLon');
  if (nameInp) nameInp.value = (dep && dep.name) ? dep.name : '';
  if (latInp) latInp.value = (dep && dep.lat !== null && dep.lat !== undefined && !isNaN(dep.lat) && dep.lat !== '') ? dep.lat : '';
  if (lonInp) lonInp.value = (dep && dep.lon !== null && dep.lon !== undefined && !isNaN(dep.lon) && dep.lon !== '') ? dep.lon : '';

  // Conteggio Clienti
  const countEl = document.getElementById('cvrpCustomerCount');
  const custs = State.cvrpConfig.customers || [];
  if (countEl) {
    countEl.innerText = `${custs.length} clienti / destinazioni`;
  }

  // Costo Chilometrico
  const costPerKmInput = document.getElementById('cvrpCostPerKm');
  if (costPerKmInput && State.cvrpConfig.cost_per_km !== undefined) {
    costPerKmInput.value = State.cvrpConfig.cost_per_km;
  }

  // 1. Tabella Clienti con Coordinate Modificabili
  const tbody = document.getElementById('cvrpCustomersBody');
  if (tbody) {
    tbody.innerHTML = '';
    if (custs.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 18px;">Nessun cliente presente. Clicca su <b>+ Nuovo Cliente</b> per inserire le coordinate o importa un file.</td></tr>';
    } else {
      custs.forEach((c, idx) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>
            <input type="text" class="cell-inp" style="width: 100%; font-weight: 600;" value="${c.name || ''}" 
              onchange="updateCvrpCustomerField(${idx}, 'name', this.value)">
          </td>
          <td>
            <input type="number" step="0.0001" class="cell-inp" style="width: 82px;" value="${c.lat != null ? c.lat : ''}" 
              onchange="updateCvrpCustomerCoord(${idx}, 'lat', this.value)">
          </td>
          <td>
            <input type="number" step="0.0001" class="cell-inp" style="width: 82px;" value="${c.lon != null ? c.lon : ''}" 
              onchange="updateCvrpCustomerCoord(${idx}, 'lon', this.value)">
          </td>
          <td>
            <input type="number" class="cell-inp" style="width: 80px;" min="10" step="20" value="${c.demand || ''}" 
              onchange="updateCvrpCustomerDemand(${idx}, this.value)">
          </td>
          <td style="text-align: center;">
            <button class="btn-danger-outline" title="Rimuovi cliente" onclick="removeCvrpCustomer(${idx})">&times;</button>
          </td>
        `;
        tbody.appendChild(tr);
      });
    }
  }

  // 2. Tabella Veicoli CVRP
  const vbody = document.getElementById('cvrpVehiclesBody');
  if (vbody && State.cvrpConfig.vehicles) {
    vbody.innerHTML = '';
    State.cvrpConfig.vehicles.forEach((v, idx) => {
      const kmCost = (v.cost_per_km !== undefined && v.cost_per_km !== null) ? v.cost_per_km : (State.cvrpConfig.cost_per_km || 1.15);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><b>🚐 ${v.name}</b></td>
        <td>
          <input type="number" class="cell-inp" min="100" step="100" value="${v.capacity}" 
            onchange="updateCvrpVehicleCapacity(${idx}, this.value)">
        </td>
        <td>
          <input type="number" class="cell-inp" min="0" step="5" value="${v.fixed_cost}" 
            onchange="updateCvrpVehicleCost(${idx}, this.value)">
        </td>
        <td>
          <input type="number" class="cell-inp" min="0.1" step="0.05" value="${kmCost}" 
            onchange="updateCvrpVehicleKmCost(${idx}, this.value)">
        </td>
        <td style="text-align: center;">
          <button class="btn-danger-outline" title="Rimuovi veicolo" onclick="removeCvrpVehicle(${idx})">&times;</button>
        </td>
      `;
      vbody.appendChild(tr);
    });
  }

  // 3. Bilancio Capacità Flotta vs Domanda Merci
  updateCvrpFleetCapacitySummary();
}

function updateCvrpDepot(field, val) {
  if (!State.cvrpConfig) return;
  if (!State.cvrpConfig.depot) State.cvrpConfig.depot = {};
  if (field === 'lat' || field === 'lon') {
    const num = parseFloat(val);
    State.cvrpConfig.depot[field] = isNaN(num) ? null : num;
  } else {
    State.cvrpConfig.depot[field] = val;
  }
  drawRouteCanvas('cvrpCanvas', State.cvrpConfig, State.cvrpResult || null);
}

function updateCvrpCustomerField(idx, field, val) {
  if (!State.cvrpConfig || !State.cvrpConfig.customers || !State.cvrpConfig.customers[idx]) return;
  State.cvrpConfig.customers[idx][field] = val;
}

function updateCvrpCustomerCoord(idx, coord, val) {
  if (!State.cvrpConfig || !State.cvrpConfig.customers || !State.cvrpConfig.customers[idx]) return;
  const num = parseFloat(val);
  State.cvrpConfig.customers[idx][coord] = isNaN(num) ? null : num;
  drawRouteCanvas('cvrpCanvas', State.cvrpConfig, State.cvrpResult || null);
}

function updateCvrpFleetCapacitySummary() {
  const sumEl = document.getElementById('cvrpFleetCapacitySummary');
  if (!sumEl || !State.cvrpConfig) return;

  const totalDemand = (State.cvrpConfig.customers || []).reduce((acc, c) => acc + (parseFloat(c.demand) || 0), 0);
  const totalCapacity = (State.cvrpConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity) || 0), 0);

  if (totalCapacity < totalDemand) {
    const missing = totalDemand - totalCapacity;
    sumEl.style.background = 'rgba(239, 68, 68, 0.15)';
    sumEl.style.borderColor = 'rgba(239, 68, 68, 0.4)';
    sumEl.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 8px;">
        <div>
          <span style="color: #f87171; font-weight: 700;">⚠️ Portata Flotta Insufficiente!</span> 
          Portata: <b>${totalCapacity.toLocaleString()} kg</b> &lt; Richiesta: <b>${totalDemand.toLocaleString()} kg</b> (Mancano ${missing.toLocaleString()} kg).
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button class="btn btn-sm btn-primary" onclick="autoScaleCvrpFleet()" style="font-size: 11.5px; padding: 4px 10px;">
            ⚡ Adatta Flotta Automaticamente
          </button>
          <button class="btn btn-sm btn-secondary" onclick="filterCvrpCustomersByCapacity()" style="font-size: 11.5px; padding: 4px 10px;">
            ✂️ Riduci Clienti per Flotta Attuale
          </button>
        </div>
      </div>
    `;
  } else {
    const marginPct = totalDemand > 0 ? (((totalCapacity / totalDemand) - 1) * 100).toFixed(0) : 0;
    sumEl.style.background = 'rgba(16, 185, 129, 0.1)';
    sumEl.style.borderColor = 'rgba(16, 185, 129, 0.3)';
    sumEl.innerHTML = `
      <span style="color: #34d399; font-weight: 700;">✅ Flotta Idonea:</span> 
      Portata Flotta <b>${totalCapacity.toLocaleString()} kg</b> per <b>${totalDemand.toLocaleString()} kg</b> di merce (Margine sicurezza: +${marginPct}%).
    `;
  }
}

function updateCvrpCustomerDemand(idx, val) {
  State.cvrpConfig.customers[idx].demand = parseFloat(val) || 50;
  updateCvrpFleetCapacitySummary();
}

function updateCvrpVehicleCapacity(idx, val) {
  State.cvrpConfig.vehicles[idx].capacity = parseFloat(val) || 1000;
  updateCvrpFleetCapacitySummary();
}

function updateCvrpVehicleCost(idx, val) {
  State.cvrpConfig.vehicles[idx].fixed_cost = parseFloat(val) || 50;
}

function updateCvrpVehicleKmCost(idx, val) {
  if (State.cvrpConfig && State.cvrpConfig.vehicles && State.cvrpConfig.vehicles[idx]) {
    State.cvrpConfig.vehicles[idx].cost_per_km = parseFloat(val) || 1.15;
  }
}

function updateCvrpCostPerKm(val) {
  if (!State.cvrpConfig) return;
  State.cvrpConfig.cost_per_km = parseFloat(val) || 1.15;
}

function addCvrpCustomer() {
  const name = prompt('Nome del cliente / punto vendita:', 'Nuovo Cliente');
  if (!name) return;
  const demand = prompt('Domanda merci (kg o colli):', '250');
  
  const dep = State.cvrpConfig.depot;
  const baseLat = (dep && typeof dep.lat === 'number' && !isNaN(dep.lat) && dep.lat !== null) ? dep.lat : 45.4642;
  const baseLon = (dep && typeof dep.lon === 'number' && !isNaN(dep.lon) && dep.lon !== null) ? dep.lon : 9.1900;
  const offsetLat = (Math.random() - 0.5) * 0.15;
  const offsetLon = (Math.random() - 0.5) * 0.25;

  if (!State.cvrpConfig.customers) State.cvrpConfig.customers = [];
  const newId = State.cvrpConfig.customers.length + 1;
  State.cvrpConfig.customers.push({
    id: newId,
    name: name,
    lat: Number((baseLat + offsetLat).toFixed(4)),
    lon: Number((baseLon + offsetLon).toFixed(4)),
    demand: parseFloat(demand) || 200
  });
  renderCvrpTables();
  drawRouteCanvas('cvrpCanvas', State.cvrpConfig, State.cvrpResult || null);
  showToast('Nuovo cliente aggiunto!');
}

function removeCvrpCustomer(idx) {
  if (confirm(`Rimuovere il cliente '${State.cvrpConfig.customers[idx].name}'?`)) {
    State.cvrpConfig.customers.splice(idx, 1);
    renderCvrpTables();
    drawRouteCanvas('cvrpCanvas', State.cvrpConfig, State.cvrpResult || null);
  }
}

function addCvrpVehicleRow() {
  if (!State.cvrpConfig) return;
  if (!State.cvrpConfig.vehicles) State.cvrpConfig.vehicles = [];
  const nextNum = State.cvrpConfig.vehicles.length + 1;
  State.cvrpConfig.vehicles.push({
    name: `Furgone_${nextNum}`,
    capacity: 1000,
    fixed_cost: 60.0,
    cost_per_km: State.cvrpConfig.cost_per_km || 1.15
  });
  renderCvrpTables();
  showToast(`Furgone_${nextNum} aggiunto alla flotta.`);
}

function removeCvrpVehicle(idx) {
  if (!State.cvrpConfig || !State.cvrpConfig.vehicles) return;
  if (State.cvrpConfig.vehicles.length <= 1) {
    alert("È necessario mantenere almeno un veicolo nella flotta CVRP.");
    return;
  }
  const name = State.cvrpConfig.vehicles[idx].name;
  if (confirm(`Rimuovere '${name}' dalla flotta?`)) {
    State.cvrpConfig.vehicles.splice(idx, 1);
    renderCvrpTables();
    showToast(`${name} rimosso.`);
  }
}

function autoScaleCvrpFleet(andSolve = false) {
  if (!State.cvrpConfig) return;
  const totalDemand = (State.cvrpConfig.customers || []).reduce((acc, c) => acc + (parseFloat(c.demand) || 0), 0);
  const totalCapacity = (State.cvrpConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity) || 0), 0);
  const missing = Math.max(0, (totalDemand * 1.15) - totalCapacity);
  const stdCap = 1200;
  const numToAdd = Math.max(1, Math.ceil(missing / stdCap));

  for (let i = 0; i < numToAdd; i++) {
    const nextNum = State.cvrpConfig.vehicles.length + 1;
    State.cvrpConfig.vehicles.push({
      name: `Furgone_Eco_${nextNum}`,
      capacity: stdCap,
      fixed_cost: 65.0,
      cost_per_km: State.cvrpConfig.cost_per_km || 1.15
    });
  }
  renderCvrpTables();
  showToast(`Aggiunti ${numToAdd} furgoni per coprire l'intera domanda merci!`);
  if (andSolve) {
    solveCvrp();
  }
}

function filterCvrpCustomersByCapacity(andSolve = false) {
  if (!State.cvrpConfig) return;
  const totalCapacity = (State.cvrpConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity) || 0), 0);
  const dep = State.cvrpConfig.depot;

  // Ordina i clienti per distanza dal deposito centrale
  const sorted = [...State.cvrpConfig.customers].sort((a, b) => {
    const da = Math.hypot(a.lat - dep.lat, a.lon - dep.lon);
    const db = Math.hypot(b.lat - dep.lat, b.lon - dep.lon);
    return da - db;
  });

  let accumulated = 0;
  const kept = [];
  for (const c of sorted) {
    if (accumulated + c.demand <= totalCapacity) {
      kept.push(c);
      accumulated += c.demand;
    }
  }
  if (kept.length === 0 && sorted.length > 0) kept.push(sorted[0]);

  State.cvrpConfig.customers = kept;
  renderCvrpTables();
  drawRouteCanvas('cvrpCanvas', State.cvrpConfig, null);
  showToast(`Area ridotta a ${kept.length} clienti compatibili con la flotta attuale.`);
  if (andSolve) {
    solveCvrp();
  }
}

async function solveCvrp() {
  if (!State.cvrpConfig || !State.cvrpConfig.customers || State.cvrpConfig.customers.length === 0) {
    showToast('⚠️ Inserisci almeno un cliente e il deposito prima di avviare il calcolo!');
    return;
  }
  const dep = State.cvrpConfig.depot;
  if (!dep || dep.lat == null || dep.lon == null || isNaN(dep.lat) || isNaN(dep.lon)) {
    showToast('⚠️ Inserisci le coordinate del deposito centrale prima di avviare il calcolo!');
    return;
  }

  const btn = document.getElementById('btnSolveCvrp');
  if (btn) {
    btn.innerText = '⏳ Calcolo Ottimo...';
    btn.disabled = true;
  }
  showToast('Risoluzione modello CVRP (PuLP / MILP)...');

  try {
    const res = await fetch('/api/cvrp/solve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(State.cvrpConfig)
    });
    const data = await res.json();
    State.cvrpResult = data;

    const totalDemand = (State.cvrpConfig.customers || []).reduce((acc, c) => acc + (parseFloat(c.demand) || 0), 0);
    const totalCapacity = (State.cvrpConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity) || 0), 0);

    // Se non ottimale o flotta insufficiente, segnala e proponi alternative
    const isEvOptimal = (data.is_optimal === true) || (data.status === 'Ottimale') || (data.status === 'Optimal');
    if (!isEvOptimal || data.status === 'Infeasible' || totalCapacity < totalDemand) {
      if (document.getElementById('cvrpStatus')) {
        document.getElementById('cvrpStatus').innerText = data.status || 'Infeasible';
        document.getElementById('cvrpStatus').className = 'kpi-val red';
      }
      showFleetShortageModal('cvrp', {
        modelName: 'CVRP (Consegne Merci)',
        totalDemand: totalDemand,
        totalCapacity: totalCapacity,
        numVehicles: (State.cvrpConfig.vehicles || []).length,
        avgVehCap: 1200,
        onAutoScale: autoScaleCvrpFleet,
        onCrop: filterCvrpCustomersByCapacity
      });
      return;
    }

    // Aggiornamento KPI
    document.getElementById('cvrpStatus').innerText = data.status;
    document.getElementById('cvrpCost').innerText = data.objective_value ? `${data.objective_value.toFixed(2)} €` : 'N/D';
    document.getElementById('cvrpKm').innerText = `${data.total_distance_km} km`;
    document.getElementById('cvrpDemand').innerText = `${data.total_demand.toLocaleString()} kg`;

    // Render report veicoli
    renderCvrpVehicleReport(data);

    // Render su Canvas
    drawRouteCanvas('cvrpCanvas', State.cvrpConfig, data);
    showToast('CVRP risolto con successo!');
  } catch (e) {
    alert('Errore risoluzione CVRP: ' + e);
  } finally {
    if (btn) {
      btn.innerText = '⚡ Risolvi & Ottimizza Flotta';
      btn.disabled = false;
    }
  }
}

function renderCvrpVehicleReport(data) {
  const container = document.getElementById('cvrpReportList');
  if (!container) return;
  container.innerHTML = '';

  Object.entries(data.vehicles || {}).forEach(([vName, vInfo], idx) => {
    const color = State.vehicleColors[idx % State.vehicleColors.length];
    const div = document.createElement('div');
    div.style.cssText = 'background: #090f1d; border: 1px solid var(--border-color); border-radius: 8px; padding: 14px; margin-bottom: 12px;';
    
    const fixedCost = parseFloat(vInfo.fixed_cost) || 0;
    const kmCost = parseFloat(vInfo.km_cost) || 0;
    const totalCost = fixedCost + kmCost;

    if (vInfo.used) {
      div.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <b style="color: ${color}; font-size: 14px;">🚐 ${vName}</b>
          <span class="badge-free" style="background: rgba(16,185,129,0.15); color: #34d399; font-weight: 700;">ATTIVO</span>
        </div>
        <div style="font-size: 12.5px; color: var(--text-secondary); margin-bottom: 6px;">
          Carico a bordo: <b>${vInfo.total_load} kg</b> su ${vInfo.capacity} kg (${vInfo.saturation_pct}%) | 
          Percorrenza: <b>${vInfo.distance_km} km</b>
        </div>
        <div style="background: #17243c; height: 8px; border-radius: 4px; overflow: hidden; margin-bottom: 10px;">
          <div style="background: ${color}; height: 100%; width: ${Math.min(vInfo.saturation_pct, 100)}%;"></div>
        </div>
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; background: rgba(0,0,0,0.25); padding: 8px; border-radius: 6px; font-size: 12px; margin-bottom: 10px;">
          <div>Costo Fisso: <b>${fixedCost.toFixed(2)} €</b></div>
          <div>Costo Km: <b>${kmCost.toFixed(2)} €</b></div>
          <div style="color: #38bdf8;">Totale Mezzo: <b>${totalCost.toFixed(2)} €</b></div>
        </div>
        <div style="font-size: 12px;">
          Sequenza fermate: ${(vInfo.stops || []).map(s => `<span class="code-tag" style="margin: 2px;">${s.is_depot ? '🏠 Deposito' : s.name}</span>`).join(' ➔ ')}
        </div>
      `;
    } else {
      div.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <b style="color: var(--text-muted);">🚐 ${vName}</b>
          <span style="font-size: 12px; color: var(--text-muted);">NON NECESSARIO (Costo fisso risparmiato: ${fixedCost.toFixed(2)} €)</span>
        </div>
      `;
    }
    container.appendChild(div);
  });
}

// ==========================================
// 3. MODELLO VRPTW: FINESTRE TEMPORALI VINCOLANTI
// ==========================================
async function loadVrptwConfig() {
  if (!State.vrptwConfig) {
    try {
      const res = await fetch('/api/vrptw/config');
      if (res.ok) State.vrptwConfig = await res.json();
    } catch (e) {
      console.error('Errore caricamento VRPTW:', e);
    }
  }
  if (!State.vrptwConfig) {
    State.vrptwConfig = {
      name: 'VRPTW Flotta Personalizzata',
      cost_per_km: 1.20,
      avg_speed_kmh: 40,
      depot: { name: 'Piattaforma Distribuzione', lat: 44.512, lon: 11.398, ready_time: 0, due_time: 480 },
      customers: [],
      vehicles: []
    };
  }
  if (!State.hasImportedConfigFile && typeof syncWizardFleetToModels === 'function') {
    syncWizardFleetToModels();
  }
  renderVrptwTables();
  renderLeafletRouteMap('vrptwMap', 'vrptw', State.vrptwConfig, State.vrptwResult || null);
  drawRouteCanvas('vrptwCanvas', State.vrptwConfig, State.vrptwResult || null);
}

function renderVrptwTables() {
  if (!State.vrptwConfig) return;

  // 0. Deposito VRPTW
  const dep = State.vrptwConfig.depot;
  const nameInp = document.getElementById('vrptwDepotName');
  const latInp = document.getElementById('vrptwDepotLat');
  const lonInp = document.getElementById('vrptwDepotLon');
  const readyInp = document.getElementById('vrptwDepotReady');
  const dueInp = document.getElementById('vrptwDepotDue');
  if (nameInp) nameInp.value = (dep && dep.name) ? dep.name : '';
  if (latInp) latInp.value = (dep && dep.lat !== null && dep.lat !== undefined && !isNaN(dep.lat) && dep.lat !== '') ? dep.lat : '';
  if (lonInp) lonInp.value = (dep && dep.lon !== null && dep.lon !== undefined && !isNaN(dep.lon) && dep.lon !== '') ? dep.lon : '';
  if (readyInp) readyInp.value = (dep && dep.ready_time != null) ? minutesToTime(dep.ready_time) : '';
  if (dueInp) dueInp.value = (dep && dep.due_time != null) ? minutesToTime(dep.due_time) : '';

  // Conteggio Clienti
  const countEl = document.getElementById('vrptwCustomerCount');
  const custs = State.vrptwConfig.customers || [];
  if (countEl) {
    countEl.innerText = `${custs.length} destinazioni`;
  }

  // Input Costo al km e Velocità Media
  const costPerKmInput = document.getElementById('vrptwCostPerKm');
  if (costPerKmInput && State.vrptwConfig.cost_per_km !== undefined) {
    costPerKmInput.value = State.vrptwConfig.cost_per_km;
  }
  const speedInput = document.getElementById('vrptwSpeedKmh');
  if (speedInput && State.vrptwConfig.speed_kmh !== undefined) {
    speedInput.value = State.vrptwConfig.speed_kmh;
  }

  // 1. Tabella Clienti & Finestre con Coordinate ed Orari Modificabili
  const tbody = document.getElementById('vrptwCustomersBody');
  if (tbody) {
    tbody.innerHTML = '';
    if (custs.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 18px;">Nessuna destinazione presente. Clicca su <b>+ Nuovo Cliente</b> per inserire le coordinate e finestre orarie.</td></tr>';
    } else {
      custs.forEach((c, idx) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>
            <input type="text" class="cell-inp" style="width: 100%; font-weight: 600;" value="${c.name || ''}" 
              onchange="updateVrptwCustomerField(${idx}, 'name', this.value)">
          </td>
          <td>
            <input type="number" step="0.0001" class="cell-inp" style="width: 76px;" value="${c.lat != null ? c.lat : ''}" 
              onchange="updateVrptwCustomerCoord(${idx}, 'lat', this.value)">
          </td>
          <td>
            <input type="number" step="0.0001" class="cell-inp" style="width: 76px;" value="${c.lon != null ? c.lon : ''}" 
              onchange="updateVrptwCustomerCoord(${idx}, 'lon', this.value)">
          </td>
          <td>
            <input type="number" class="cell-inp" style="width: 74px;" min="10" step="20" value="${c.demand || ''}" 
              onchange="updateVrptwCustomerDemand(${idx}, this.value)">
          </td>
          <td>
            <div style="display: flex; align-items: center; gap: 4px;">
              <input type="time" class="cell-inp" style="width: 74px; font-size: 11px; padding: 4px 5px;" value="${minutesToTime(c.ready_time != null ? c.ready_time : 0)}" 
                onchange="updateVrptwTimeWindow(${idx}, 'ready', this.value)">
              <span style="color: var(--text-muted);">-</span>
              <input type="time" class="cell-inp" style="width: 74px; font-size: 11px; padding: 4px 5px;" value="${minutesToTime(c.due_time != null ? c.due_time : 480)}" 
                onchange="updateVrptwTimeWindow(${idx}, 'due', this.value)">
            </div>
          </td>
          <td>
            <input type="number" class="cell-inp" style="width: 58px;" min="5" step="5" value="${c.service_time != null ? c.service_time : 15}" 
              onchange="updateVrptwServiceTime(${idx}, this.value)"> min
          </td>
          <td style="text-align: center;">
            <button class="btn-danger-outline" title="Rimuovi cliente" onclick="removeVrptwCustomer(${idx})">&times;</button>
          </td>
        `;
        tbody.appendChild(tr);
      });
    }
  }

  // 2. Tabella Veicoli VRPTW
  const vbody = document.getElementById('vrptwVehiclesBody');
  if (vbody && State.vrptwConfig.vehicles) {
    vbody.innerHTML = '';
    State.vrptwConfig.vehicles.forEach((v, idx) => {
      const kmCost = (v.cost_per_km !== undefined && v.cost_per_km !== null) ? v.cost_per_km : (State.vrptwConfig.cost_per_km || 1.25);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><b>🚚 ${v.name}</b></td>
        <td>
          <input type="number" class="cell-inp" min="200" step="100" value="${v.capacity}" 
            onchange="updateVrptwVehicleCapacity(${idx}, this.value)">
        </td>
        <td>
          <input type="number" class="cell-inp" min="0" step="5" value="${v.fixed_cost}" 
            onchange="updateVrptwVehicleCost(${idx}, this.value)">
        </td>
        <td>
          <input type="number" class="cell-inp" min="0.1" step="0.05" value="${kmCost}" 
            onchange="updateVrptwVehicleKmCost(${idx}, this.value)">
        </td>
        <td style="text-align: center;">
          <button class="btn-danger-outline" title="Rimuovi veicolo" onclick="removeVrptwVehicle(${idx})">&times;</button>
        </td>
      `;
      vbody.appendChild(tr);
    });
  }

  // 3. Bilancio Capacità Flotta vs Richiesta
  updateVrptwFleetCapacitySummary();
}

function updateVrptwDepot(field, val) {
  if (!State.vrptwConfig) return;
  if (!State.vrptwConfig.depot) State.vrptwConfig.depot = {};
  if (field === 'lat' || field === 'lon') {
    const num = parseFloat(val);
    State.vrptwConfig.depot[field] = isNaN(num) ? null : num;
  } else {
    State.vrptwConfig.depot[field] = val;
  }
  drawRouteCanvas('vrptwCanvas', State.vrptwConfig, State.vrptwResult || null);
}

function updateVrptwDepotTime(field, timeStr) {
  if (!State.vrptwConfig || !State.vrptwConfig.depot) return;
  State.vrptwConfig.depot[field] = timeToMinutes(timeStr, 8);
}

function updateVrptwCustomerField(idx, field, val) {
  if (!State.vrptwConfig || !State.vrptwConfig.customers || !State.vrptwConfig.customers[idx]) return;
  State.vrptwConfig.customers[idx][field] = val;
}

function updateVrptwCustomerCoord(idx, coord, val) {
  if (!State.vrptwConfig || !State.vrptwConfig.customers || !State.vrptwConfig.customers[idx]) return;
  const num = parseFloat(val);
  State.vrptwConfig.customers[idx][coord] = isNaN(num) ? null : num;
  drawRouteCanvas('vrptwCanvas', State.vrptwConfig, State.vrptwResult || null);
}

function updateVrptwTimeWindow(idx, type, timeStr) {
  if (!State.vrptwConfig || !State.vrptwConfig.customers || !State.vrptwConfig.customers[idx]) return;
  const mins = timeToMinutes(timeStr, 8);
  if (type === 'ready') {
    State.vrptwConfig.customers[idx].ready_time = mins;
  } else {
    State.vrptwConfig.customers[idx].due_time = mins;
  }
}

function timeToMinutes(timeStr, baseH = 8) {
  if (!timeStr) return 0;
  const parts = timeStr.split(':');
  const h = parseInt(parts[0], 10) || 0;
  const m = parseInt(parts[1], 10) || 0;
  return Math.max(0, ((h * 60) + m) - (baseH * 60));
}

function minutesToTime(mins, baseH = 8) {
  const total = Math.round(mins) + baseH * 60;
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

function updateVrptwCustomerDemand(idx, val) {
  State.vrptwConfig.customers[idx].demand = parseFloat(val) || 50;
  updateVrptwFleetCapacitySummary();
}

function updateVrptwServiceTime(idx, val) {
  State.vrptwConfig.customers[idx].service_time = parseFloat(val) || 15;
}

function updateVrptwVehicleCapacity(idx, val) {
  State.vrptwConfig.vehicles[idx].capacity = parseFloat(val) || 1000;
  updateVrptwFleetCapacitySummary();
}

function updateVrptwVehicleCost(idx, val) {
  State.vrptwConfig.vehicles[idx].fixed_cost = parseFloat(val) || 70;
}

function updateVrptwVehicleKmCost(idx, val) {
  if (State.vrptwConfig && State.vrptwConfig.vehicles && State.vrptwConfig.vehicles[idx]) {
    State.vrptwConfig.vehicles[idx].cost_per_km = parseFloat(val) || 1.25;
  }
}

function updateVrptwCostPerKm(val) {
  if (!State.vrptwConfig) return;
  State.vrptwConfig.cost_per_km = parseFloat(val) || 1.25;
}

function updateVrptwSpeedKmh(val) {
  if (!State.vrptwConfig) return;
  State.vrptwConfig.speed_kmh = parseFloat(val) || 38.0;
}

function addVrptwCustomerRow() {
  const name = prompt('Nome della destinazione / punto vendita:', 'Nuovo Punto Vendita');
  if (!name) return;
  const demand = prompt('Domanda merci (kg):', '350');
  const service = prompt('Tempo di scarico sul posto (minuti):', '20');

  const dep = State.vrptwConfig.depot;
  const baseLat = (dep && typeof dep.lat === 'number' && !isNaN(dep.lat) && dep.lat !== null) ? dep.lat : 45.4642;
  const baseLon = (dep && typeof dep.lon === 'number' && !isNaN(dep.lon) && dep.lon !== null) ? dep.lon : 9.1900;
  const offsetLat = (Math.random() - 0.5) * 0.12;
  const offsetLon = (Math.random() - 0.5) * 0.18;

  if (!State.vrptwConfig.customers) State.vrptwConfig.customers = [];
  const newId = State.vrptwConfig.customers.length + 1;
  State.vrptwConfig.customers.push({
    id: newId,
    name: name,
    lat: Number((baseLat + offsetLat).toFixed(4)),
    lon: Number((baseLon + offsetLon).toFixed(4)),
    demand: parseFloat(demand) || 300,
    ready_time: 60,
    due_time: 300,
    service_time: parseFloat(service) || 20
  });
  renderVrptwTables();
  drawRouteCanvas('vrptwCanvas', State.vrptwConfig, State.vrptwResult || null);
  showToast('Nuovo punto consegna VRPTW aggiunto!');
}

function removeVrptwCustomer(idx) {
  if (confirm(`Rimuovere '${State.vrptwConfig.customers[idx].name}'?`)) {
    State.vrptwConfig.customers.splice(idx, 1);
    renderVrptwTables();
    drawRouteCanvas('vrptwCanvas', State.vrptwConfig, State.vrptwResult || null);
  }
}

function addVrptwVehicleRow() {
  if (!State.vrptwConfig) return;
  if (!State.vrptwConfig.vehicles) State.vrptwConfig.vehicles = [];
  const nextNum = State.vrptwConfig.vehicles.length + 1;
  State.vrptwConfig.vehicles.push({
    name: `Furgone_Frigo_${nextNum}`,
    capacity: 1500,
    fixed_cost: 80.0,
    cost_per_km: State.vrptwConfig.cost_per_km || 1.25
  });
  renderVrptwTables();
  showToast(`Furgone_Frigo_${nextNum} aggiunto alla flotta.`);
}

function removeVrptwVehicle(idx) {
  if (!State.vrptwConfig || !State.vrptwConfig.vehicles) return;
  if (State.vrptwConfig.vehicles.length <= 1) {
    alert("È necessario mantenere almeno un veicolo nella flotta VRPTW.");
    return;
  }
  const name = State.vrptwConfig.vehicles[idx].name;
  if (confirm(`Rimuovere '${name}' dalla flotta?`)) {
    State.vrptwConfig.vehicles.splice(idx, 1);
    renderVrptwTables();
    showToast(`${name} rimosso.`);
  }
}

function updateVrptwFleetCapacitySummary() {
  const sumEl = document.getElementById('vrptwFleetCapacitySummary');
  if (!sumEl || !State.vrptwConfig) return;

  const totalDemand = (State.vrptwConfig.customers || []).reduce((acc, c) => acc + (parseFloat(c.demand) || 0), 0);
  const totalCapacity = (State.vrptwConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity) || 0), 0);

  if (totalCapacity < totalDemand) {
    const missing = totalDemand - totalCapacity;
    sumEl.style.background = 'rgba(239, 68, 68, 0.15)';
    sumEl.style.borderColor = 'rgba(239, 68, 68, 0.4)';
    sumEl.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 8px;">
        <div>
          <span style="color: #f87171; font-weight: 700;">⚠️ Portata Flotta Insufficiente per le consegne con finestre orarie!</span> 
          Portata: <b>${totalCapacity.toLocaleString()} kg</b> &lt; Richiesta: <b>${totalDemand.toLocaleString()} kg</b> (Mancano ${missing.toLocaleString()} kg).
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button class="btn btn-sm btn-primary" onclick="autoScaleVrptwFleet(false)" style="font-size: 11.5px; padding: 4px 10px;">
            ⚡ Adatta Flotta Automaticamente
          </button>
          <button class="btn btn-sm btn-secondary" onclick="filterVrptwCustomersByCapacity(false)" style="font-size: 11.5px; padding: 4px 10px;">
            ✂️ Riduci Destinazioni per Flotta Attuale
          </button>
        </div>
      </div>
    `;
  } else {
    const marginPct = totalDemand > 0 ? (((totalCapacity / totalDemand) - 1) * 100).toFixed(0) : 0;
    sumEl.style.background = 'rgba(16, 185, 129, 0.1)';
    sumEl.style.borderColor = 'rgba(16, 185, 129, 0.3)';
    sumEl.innerHTML = `
      <span style="color: #34d399; font-weight: 700;">✅ Flotta Idonea:</span> 
      Portata Flotta <b>${totalCapacity.toLocaleString()} kg</b> per <b>${totalDemand.toLocaleString()} kg</b> di merce (Margine sicurezza: +${marginPct}%).
    `;
  }
}

function autoScaleVrptwFleet(andSolve = false) {
  if (!State.vrptwConfig) return;
  const totalDemand = (State.vrptwConfig.customers || []).reduce((acc, c) => acc + (parseFloat(c.demand) || 0), 0);
  const totalCapacity = (State.vrptwConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity) || 0), 0);
  const missing = Math.max(0, (totalDemand * 1.15) - totalCapacity);
  const stdCap = 1500;
  const numToAdd = Math.max(1, Math.ceil(missing / stdCap));

  for (let i = 0; i < numToAdd; i++) {
    const nextNum = State.vrptwConfig.vehicles.length + 1;
    State.vrptwConfig.vehicles.push({
      name: `Furgone_Frigo_${nextNum}`,
      capacity: stdCap,
      fixed_cost: 80.0,
      cost_per_km: State.vrptwConfig.cost_per_km || 1.25
    });
  }
  renderVrptwTables();
  showToast(`Aggiunti ${numToAdd} furgoni refrigerati per coprire le consegne!`);
  if (andSolve) {
    solveVrptw();
  }
}

function filterVrptwCustomersByCapacity(andSolve = false) {
  if (!State.vrptwConfig) return;
  const totalCapacity = (State.vrptwConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity) || 0), 0);
  const dep = State.vrptwConfig.depot;

  const sorted = [...State.vrptwConfig.customers].sort((a, b) => {
    const da = Math.hypot(a.lat - dep.lat, a.lon - dep.lon);
    const db = Math.hypot(b.lat - dep.lat, b.lon - dep.lon);
    return da - db;
  });

  let accumulated = 0;
  const kept = [];
  for (const c of sorted) {
    if (accumulated + c.demand <= totalCapacity) {
      kept.push(c);
      accumulated += c.demand;
    }
  }
  if (kept.length === 0 && sorted.length > 0) kept.push(sorted[0]);

  State.vrptwConfig.customers = kept;
  renderVrptwTables();
  drawRouteCanvas('vrptwCanvas', State.vrptwConfig, null);
  showToast(`Destinazioni ridotte a ${kept.length} per la flotta attuale.`);
  if (andSolve) {
    solveVrptw();
  }
}

async function solveVrptw() {
  if (!State.vrptwConfig || !State.vrptwConfig.customers || State.vrptwConfig.customers.length === 0) {
    showToast('⚠️ Inserisci almeno una destinazione e l\'hub prima di avviare il calcolo!');
    return;
  }
  const dep = State.vrptwConfig.depot;
  if (!dep || dep.lat == null || dep.lon == null || isNaN(dep.lat) || isNaN(dep.lon)) {
    showToast('⚠️ Inserisci le coordinate dell\'hub logistico prima di avviare il calcolo!');
    return;
  }

  const btn = document.getElementById('btnSolveVrptw');
  if (btn) {
    btn.innerText = '⏳ Calcolo Orari & Tappe...';
    btn.disabled = true;
  }
  showToast('Risoluzione VRPTW con finestre temporali vincolanti...');

  try {
    const res = await fetch('/api/vrptw/solve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(State.vrptwConfig)
    });
    const data = await res.json();
    State.vrptwResult = data;

    const totalDemand = (State.vrptwConfig.customers || []).reduce((acc, c) => acc + (parseFloat(c.demand) || 0), 0);
    const totalCapacity = (State.vrptwConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity) || 0), 0);

    // Se non ottimale o flotta insufficiente, segnala e proponi alternative
    const isEvOptimal = (data.is_optimal === true) || (data.status === 'Ottimale') || (data.status === 'Optimal');
    if (!isEvOptimal || data.status === 'Infeasible' || totalCapacity < totalDemand) {
      if (document.getElementById('vrptwStatus')) {
        document.getElementById('vrptwStatus').innerText = data.status || 'Infeasible';
        document.getElementById('vrptwStatus').className = 'kpi-val red';
      }
      showFleetShortageModal('vrptw', {
        modelName: 'VRPTW (Finestre Orarie Tassative)',
        totalDemand: totalDemand,
        totalCapacity: totalCapacity,
        numVehicles: (State.vrptwConfig.vehicles || []).length,
        avgVehCap: 1500,
        onAutoScale: autoScaleVrptwFleet,
        onCrop: filterVrptwCustomersByCapacity
      });
      return;
    }

    // Aggiornamento KPI
    document.getElementById('vrptwStatus').innerText = data.status;
    document.getElementById('vrptwCost').innerText = data.objective_value ? `${data.objective_value.toFixed(2)} €` : 'N/D';
    document.getElementById('vrptwKm').innerText = `${data.total_distance_km} km`;

    // Render report veicoli VRPTW
    renderVrptwVehicleReport(data);

    // Render timeline oraria
    renderVrptwTimeline(data);

    // Render su Canvas
    drawRouteCanvas('vrptwCanvas', State.vrptwConfig, data);
    showToast('VRPTW risolto: finestre orarie rispettate!');
  } catch (e) {
    alert('Errore risoluzione VRPTW: ' + e);
  } finally {
    if (btn) {
      btn.innerText = '⚡ Risolvi VRPTW con Finestre Orarie';
      btn.disabled = false;
    }
  }
}

function renderVrptwVehicleReport(data) {
  const container = document.getElementById('vrptwReportList');
  if (!container) return;
  container.innerHTML = '';

  Object.entries(data.vehicles || {}).forEach(([vName, vInfo], idx) => {
    const color = State.vehicleColors[idx % State.vehicleColors.length];
    const div = document.createElement('div');
    div.style.cssText = 'background: #090f1d; border: 1px solid var(--border-color); border-radius: 8px; padding: 14px; margin-bottom: 12px;';
    
    const fixedCost = parseFloat(vInfo.fixed_cost) || 0;
    const kmCost = parseFloat(vInfo.km_cost) || 0;
    const totalCost = fixedCost + kmCost;

    if (vInfo.used) {
      const stopsCount = (vInfo.stops || []).filter(s => !s.is_depot).length;
      div.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <b style="color: ${color}; font-size: 14px;">🚚 ${vName}</b>
          <span class="badge-free" style="background: rgba(16,185,129,0.15); color: #34d399; font-weight: 700;">ATTIVO</span>
        </div>
        <div style="font-size: 12.5px; color: var(--text-secondary); margin-bottom: 6px;">
          Carico a bordo: <b>${vInfo.total_load} kg</b> su ${vInfo.capacity} kg (${vInfo.saturation_pct}%) | 
          Percorrenza: <b>${vInfo.distance_km} km</b> | Fermate: <b>${stopsCount} clienti</b>
        </div>
        <div style="background: #17243c; height: 8px; border-radius: 4px; overflow: hidden; margin-bottom: 10px;">
          <div style="background: ${color}; height: 100%; width: ${Math.min(vInfo.saturation_pct, 100)}%;"></div>
        </div>
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; background: rgba(0,0,0,0.25); padding: 8px; border-radius: 6px; font-size: 12px;">
          <div>Costo Fisso: <b>${fixedCost.toFixed(2)} €</b></div>
          <div>Costo Km: <b>${kmCost.toFixed(2)} €</b></div>
          <div style="color: #38bdf8;">Totale Mezzo: <b>${totalCost.toFixed(2)} €</b></div>
        </div>
      `;
    } else {
      div.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <b style="color: var(--text-muted);">🚚 ${vName}</b>
          <span style="font-size: 12px; color: var(--text-muted);">NON NECESSARIO (Costo fisso evitato: ${fixedCost.toFixed(2)} €)</span>
        </div>
      `;
    }
    container.appendChild(div);
  });
}

function renderVrptwTimeline(data) {
  const container = document.getElementById('vrptwTimelineList');
  if (!container) return;
  container.innerHTML = '';

  Object.entries(data.vehicles || {}).forEach(([vName, vInfo], vIdx) => {
    if (!vInfo.used) return;
    const color = State.vehicleColors[vIdx % State.vehicleColors.length];

    const vHeader = document.createElement('div');
    vHeader.style.cssText = `margin-top: 14px; margin-bottom: 8px; font-weight: 700; color: ${color}; font-size: 13.5px;`;
    vHeader.innerHTML = `🚚 ${vName} (Km: ${vInfo.distance_km} km | Carico: ${vInfo.total_load} kg)`;
    container.appendChild(vHeader);

    (vInfo.stops || []).forEach(stop => {
      const item = document.createElement('div');
      item.className = `timeline-item ${stop.is_depot ? 'depot' : ''}`;
      item.style.borderLeftColor = color;
      const slackHtml = (!stop.is_depot && stop.slack_min !== undefined)
        ? ` | <span style="color: ${stop.is_critical ? '#f87171' : '#34d399'}; font-weight: 600;">Margine CPM (Slack): +${stop.slack_min} min ${stop.is_critical ? '🔴 CRITICA' : '🟢'}</span>`
        : '';
      item.innerHTML = `
        <div>
          <b>${stop.is_depot ? '🏠 ' + stop.name : '📍 ' + stop.name}</b>
          ${!stop.is_depot ? `<div style="font-size: 11.5px; color: var(--text-muted);">Finestra ammessa: ${stop.window} (Scarico: ${stop.demand} kg)${slackHtml}</div>` : ''}
        </div>
        <div>
          <span class="time-badge">Arrivo/Inizio: ${stop.service_start_time}</span>
        </div>
      `;
      container.appendChild(item);
    });
  });
}

function formatMinutesToTime(min) {
  if (typeof min !== 'number' || isNaN(min)) return '';
  const h = Math.floor(min / 60);
  const m = Math.floor(min % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// ==========================================
// 4. MOTORE MAPPE INTERATTIVE GIS (LEAFLET)
// Apertura predefinita su Stradario (OpenStreetMap)
// ==========================================
function createCustomMarkerIcon(content, bg, borderColor = '#ffffff', size = 28) {
  return L.divIcon({
    className: 'custom-leaflet-marker',
    html: `<div style="
      width: ${size}px; height: ${size}px;
      background: ${bg};
      border: 2px solid ${borderColor};
      border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      font-size: ${size * 0.48}px;
      box-shadow: 0 4px 10px rgba(0,0,0,0.5);
      color: #ffffff;
      font-weight: 700;
      line-height: 1;
    ">${content}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2]
  });
}

function getOrCreateLeafletMap(mapId) {
  const container = document.getElementById(mapId);
  if (!container || !window.L) return null;

  if (State.leafletMaps && State.leafletMaps[mapId]) {
    return State.leafletMaps[mapId];
  }

  const map = L.map(mapId, {
    zoomControl: true,
    preferCanvas: true
  });

  // 1. Stradario (OpenStreetMap) - APERTURA PREDEFINITA
  const stradarioLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors'
  });

  // 2. Mappa Stradale Esri
  const esriStreetLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 18,
    attribution: 'Tiles &copy; Esri'
  });

  // 3. Satellite Esri
  const satelliteLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 18,
    attribution: 'Tiles &copy; Esri'
  });

  // Apertura predefinita su Stradario
  stradarioLayer.addTo(map);

  // Controllo Layer (Stradario / Esri / Satellite)
  const baseLayers = {
    "🗺️ Stradario (OpenStreetMap)": stradarioLayer,
    "🛣️ Mappa Stradale (Esri)": esriStreetLayer,
    "🛰️ Satellite (Esri)": satelliteLayer
  };
  L.control.layers(baseLayers, null, { position: 'topright', collapsed: true }).addTo(map);

  // LayerGroup dinamico per marker e rotte
  map._routeLayerGroup = L.layerGroup().addTo(map);

  State.leafletMaps[mapId] = map;
  return map;
}

// Pannello "mostra/nascondi tracciato per mezzo" condiviso da tutte le mappe Leaflet
function resetVehicleToggle(map) {
  if (map._vehCtl) { try { map.removeControl(map._vehCtl); } catch (_) {} map._vehCtl = null; }
  map._vehOverlays = {};
}
function makeVehicleGroup(map, mapKey, name, color, parentGroup) {
  if (!State.vehHidden) State.vehHidden = {};
  if (!State.vehHidden[mapKey]) State.vehHidden[mapKey] = {};
  if (!map._vehOverlays) map._vehOverlays = {};
  const key = `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${color};margin-right:5px;vertical-align:middle;"></span>${name}`;
  let g = map._vehOverlays[key];
  if (!g) {
    g = L.layerGroup();
    g._vName = name;
    map._vehOverlays[key] = g;
    if (!State.vehHidden[mapKey][name]) g.addTo(parentGroup);
  }
  return g;
}
function finalizeVehicleToggle(map, mapKey) {
  if (map._vehCtl) { try { map.removeControl(map._vehCtl); } catch (_) {} map._vehCtl = null; }
  if (!map._vehOverlays || Object.keys(map._vehOverlays).length === 0) return;
  map._vehCtl = L.control.layers(null, map._vehOverlays, { position: 'topleft', collapsed: false }).addTo(map);
  map.off('overlayadd.veh overlayremove.veh');
  map.on('overlayadd.veh', ev => { if (ev.layer._vName && State.vehHidden[mapKey]) delete State.vehHidden[mapKey][ev.layer._vName]; });
  map.on('overlayremove.veh', ev => { if (ev.layer._vName && State.vehHidden[mapKey]) State.vehHidden[mapKey][ev.layer._vName] = true; });
}

function renderLeafletRouteMap(mapId, type, config, solution) {
  const map = getOrCreateLeafletMap(mapId);
  if (!map || !config) return;

  map._routeLayerGroup.clearLayers();
  resetVehicleToggle(map);
  const bounds = L.latLngBounds();

  function addPoint(lat, lon) {
    if (typeof lat === 'number' && typeof lon === 'number' && !isNaN(lat) && !isNaN(lon) && lat !== null && lon !== null) {
      bounds.extend([lat, lon]);
    }
  }

  // 1. GESTIONE DEI DEPOSITI
  if (type === 'mdvrp') {
    (config.depots || []).forEach((d, idx) => {
      if (typeof d.lat !== 'number' || typeof d.lon !== 'number' || isNaN(d.lat) || isNaN(d.lon) || d.lat === null || d.lon === null) return;
      addPoint(d.lat, d.lon);
      const depColor = d.color || State.vehicleColors[idx % State.vehicleColors.length];
      const icon = createCustomMarkerIcon('🏢', depColor, '#ffffff', 32);
      L.marker([d.lat, d.lon], { icon })
        .bindPopup(`<b>🏢 Deposito Base: ${d.name || d.id}</b><br>ID: ${d.id}<br>GPS: ${d.lat.toFixed(5)}, ${d.lon.toFixed(5)}`)
        .addTo(map._routeLayerGroup);
    });
  } else if (config.depot && typeof config.depot.lat === 'number' && typeof config.depot.lon === 'number' && !isNaN(config.depot.lat) && !isNaN(config.depot.lon) && config.depot.lat !== null && config.depot.lon !== null) {
    addPoint(config.depot.lat, config.depot.lon);
    const icon = createCustomMarkerIcon('🏢', '#ef4444', '#ffffff', 32);
    let popupHtml = `<b>🏢 Hub / Deposito Centrale</b><br><b>${config.depot.name || 'Hub'}</b><br>GPS: ${config.depot.lat.toFixed(5)}, ${config.depot.lon.toFixed(5)}`;
    if (type === 'vrptw' && config.depot.open_min !== undefined) {
      popupHtml += `<br>Orario Hub: <b>${formatMinutesToTime(config.depot.open_min)} - ${formatMinutesToTime(config.depot.close_min)}</b>`;
    }
    L.marker([config.depot.lat, config.depot.lon], { icon })
      .bindPopup(popupHtml)
      .addTo(map._routeLayerGroup);
  }

  // 2. GESTIONE IMPIANTI INTERMEDI (EV-VRP)
  if (type === 'ev' && (config.intermediate_facilities || config.facilities)) {
    const facs = config.intermediate_facilities || config.facilities || [];
    facs.forEach(f => {
      if (typeof f.lat !== 'number' || typeof f.lon !== 'number' || isNaN(f.lat) || isNaN(f.lon) || f.lat === null || f.lon === null) return;
      addPoint(f.lat, f.lon);
      const icon = createCustomMarkerIcon('⚡', '#059669', '#34d399', 28);
      L.marker([f.lat, f.lon], { icon })
        .bindPopup(`<b>⚡ Impianto / Ricarica ${f.id}</b><br><b>${f.name}</b><br>Tipo: ${f.type || 'Ricarica Fast'}<br>Potenza: ${f.power_kw || 100} kW<br>GPS: ${f.lat.toFixed(5)}, ${f.lon.toFixed(5)}`)
        .addTo(map._routeLayerGroup);
    });
  }

  // 3. GESTIONE RICHIESTE RITIRO/CONSEGNA (VRPPD)
  if (type === 'vrppd' && config.requests) {
    config.requests.forEach(req => {
      if (req.pickup && typeof req.pickup.lat === 'number' && typeof req.pickup.lon === 'number' && !isNaN(req.pickup.lat) && !isNaN(req.pickup.lon) && req.pickup.lat !== null && req.pickup.lon !== null) {
        addPoint(req.pickup.lat, req.pickup.lon);
        const iconP = createCustomMarkerIcon('P', '#10b981', '#ffffff', 26);
        L.marker([req.pickup.lat, req.pickup.lon], { icon: iconP })
          .bindPopup(`<b>🟢 Ritiro (${req.id})</b><br><b>${req.pickup.name}</b><br>Carico da prelevare: <b>+${req.demand_kg} kg</b><br>GPS: ${req.pickup.lat.toFixed(5)}, ${req.pickup.lon.toFixed(5)}`)
          .addTo(map._routeLayerGroup);
      }
      if (req.delivery && typeof req.delivery.lat === 'number' && typeof req.delivery.lon === 'number' && !isNaN(req.delivery.lat) && !isNaN(req.delivery.lon) && req.delivery.lat !== null && req.delivery.lon !== null) {
        addPoint(req.delivery.lat, req.delivery.lon);
        const iconD = createCustomMarkerIcon('D', '#f59e0b', '#ffffff', 26);
        L.marker([req.delivery.lat, req.delivery.lon], { icon: iconD })
          .bindPopup(`<b>🟠 Consegna (${req.id})</b><br><b>${req.delivery.name}</b><br>Carico da recapitare: <b>-${req.demand_kg} kg</b><br>GPS: ${req.delivery.lat.toFixed(5)}, ${req.delivery.lon.toFixed(5)}`)
          .addTo(map._routeLayerGroup);
      }
      if (req.pickup && req.delivery && typeof req.pickup.lat === 'number' && typeof req.delivery.lat === 'number' && !isNaN(req.pickup.lat) && !isNaN(req.delivery.lat)) {
        L.polyline([[req.pickup.lat, req.pickup.lon], [req.delivery.lat, req.delivery.lon]], {
          color: '#94a3b8',
          weight: 1.5,
          dashArray: '5, 6',
          opacity: 0.5
        }).addTo(map._routeLayerGroup);
      }
    });
  }

  // 4. GESTIONE CLIENTI NORMALI (CVRP, VRPTW, EV, MDVRP)
  if (config.customers && type !== 'vrppd' && type !== 'pcarp' && type !== 'carptw') {
    config.customers.forEach(c => {
      if (typeof c.lat !== 'number' || typeof c.lon !== 'number' || isNaN(c.lat) || isNaN(c.lon) || c.lat === null || c.lon === null) return;
      addPoint(c.lat, c.lon);
      const icon = createCustomMarkerIcon(c.id, '#0284c7', '#ffffff', 24);
      let popupHtml = `<b>📍 Cliente #${c.id}: ${c.name}</b><br>Carico Richiesto: <b>${c.demand_kg || c.demand || 0} kg</b><br>GPS: ${c.lat.toFixed(5)}, ${c.lon.toFixed(5)}`;
      if (type === 'vrptw') {
        popupHtml += `<br>Finestra Oraria: <b>${formatMinutesToTime(c.ready_time)} - ${formatMinutesToTime(c.due_time)}</b><br>Tempo scarico: ${c.service_time} min`;
      }
      L.marker([c.lat, c.lon], { icon })
        .bindPopup(popupHtml)
        .addTo(map._routeLayerGroup);
    });
  }

  // 4.5 GESTIONE STRADE E ARCHI (PCARP & CARPTW)
  if ((type === 'pcarp' || type === 'carptw') && config.streets) {
    config.streets.forEach(s => {
      if (typeof s.lat1 === 'number' && typeof s.lon1 === 'number' && typeof s.lat2 === 'number' && typeof s.lon2 === 'number') {
        addPoint(s.lat1, s.lon1);
        addPoint(s.lat2, s.lon2);
        const arcColor = (type === 'carptw') ? '#fbbf24' : '#38bdf8';
        const poly = L.polyline([[s.lat1, s.lon1], [s.lat2, s.lon2]], {
          color: arcColor,
          weight: 4,
          opacity: 0.65
        }).addTo(map._routeLayerGroup);

        let tooltipHtml = `<b>🛣️ ${s.name}</b><br>Lunghezza: ${s.length_km} km | Carico: ${s.demand_kg} kg`;
        if (type === 'pcarp') {
          tooltipHtml += `<br>Giorni: <b>${(s.days || []).join(', ') || 'Tutti'}</b>`;
        } else if (type === 'carptw') {
          tooltipHtml += `<br>Finestra Oraria: <b>${s.ready_time || '06:00'} - ${s.due_time || '14:00'}</b> (Durata: ${s.serv_min || 15} min)`;
          if (s.reason) tooltipHtml += `<br><i>${s.reason}</i>`;
        }
        poly.bindTooltip(tooltipHtml, { sticky: true });
      }
    });
  }

  // 5. TRACCIAMENTO DEI PERCORSI VEICOLI RISOLTI
  if (solution) {
    if (type === 'pcarp') {
      const depLat = (config.depot && typeof config.depot.lat === 'number') ? config.depot.lat : 45.667;
      const depLon = (config.depot && typeof config.depot.lon === 'number') ? config.depot.lon : 12.245;
      
      const daysToRender = (State.pcarpSelectedDay && State.pcarpSelectedDay !== 'ALL')
        ? [State.pcarpSelectedDay]
        : Object.keys(solution.daily_solutions || {});

      let globalVehCount = 0;
      daysToRender.forEach(dName => {
        const daySol = (solution.daily_solutions && solution.daily_solutions[dName]) || null;
        if (!daySol || !daySol.vehicles) return;
        Object.entries(daySol.vehicles).forEach(([vName, vInfo]) => {
          if (!vInfo.used || !vInfo.streets_served || vInfo.streets_served.length === 0) return;
          const color = State.vehicleColors[globalVehCount % State.vehicleColors.length];
          globalVehCount++;
          const latLngs = [[depLat, depLon]];
          vInfo.streets_served.forEach(st => {
            if (typeof st.lat1 === 'number' && typeof st.lon1 === 'number') latLngs.push([st.lat1, st.lon1]);
            if (typeof st.lat2 === 'number' && typeof st.lon2 === 'number') latLngs.push([st.lat2, st.lon2]);
          });
          latLngs.push([depLat, depLon]);
          const polyline = L.polyline(latLngs, {
            color: color,
            weight: 4,
            opacity: 0.9,
            lineJoin: 'round'
          }).addTo(makeVehicleGroup(map, mapId, `${vName} (${dName})`, color, map._routeLayerGroup));
          polyline.bindTooltip(`<b>${vName} (${dName})</b><br>Carico: ${vInfo.total_load} kg | Km: ${vInfo.total_km} km | Costo: ${vInfo.cost} €`, { sticky: true });
        });
      });
    } else if (type === 'carptw' && solution.vehicles) {
      Object.entries(solution.vehicles).forEach(([vName, vInfo], vIdx) => {
        if (!vInfo.used || !vInfo.stops || vInfo.stops.length < 2) return;
        const color = State.vehicleColors[vIdx % State.vehicleColors.length];
        const latLngs = [];
        vInfo.stops.forEach(st => {
          if (st.type === 'depot' && typeof st.lat === 'number' && typeof st.lon === 'number') {
            latLngs.push([st.lat, st.lon]);
          } else if (st.type === 'street') {
            if (typeof st.entry_lat === 'number' && typeof st.entry_lon === 'number') latLngs.push([st.entry_lat, st.entry_lon]);
            if (typeof st.exit_lat === 'number' && typeof st.exit_lon === 'number') latLngs.push([st.exit_lat, st.exit_lon]);
          }
        });
        if (latLngs.length >= 2) {
          const polyline = L.polyline(latLngs, {
            color: color,
            weight: 4,
            opacity: 0.9,
            lineJoin: 'round'
          }).addTo(makeVehicleGroup(map, mapId, vName, color, map._routeLayerGroup));
          polyline.bindTooltip(`<b>${vName}</b> &mdash; Carico: ${vInfo.total_load} kg (${vInfo.total_km} km, ${vInfo.total_wait_min} min attesa)`, { sticky: true });
        }
      });
    } else if (type === 'vrppd' || type === 'mdvrp') {
      const nodesMap = {};
      if (type === 'vrppd') {
        if (config.depot) nodesMap[config.depot.id] = config.depot;
        (config.requests || []).forEach(r => {
          if (r.pickup) nodesMap[r.pickup.id] = r.pickup;
          if (r.delivery) nodesMap[r.delivery.id] = r.delivery;
        });
      } else {
        (config.depots || []).forEach(d => nodesMap[d.id] = d);
        (config.customers || []).forEach(c => nodesMap[c.id] = c);
      }

      (solution.vehicles || []).forEach((v, vIdx) => {
        if (!v.used || !v.route_nodes || v.route_nodes.length < 2) return;
        const color = State.vehicleColors[vIdx % State.vehicleColors.length];
        const latLngs = [];
        v.route_nodes.forEach(nid => {
          const nd = nodesMap[nid];
          if (nd && typeof nd.lat === 'number' && typeof nd.lon === 'number') {
            latLngs.push([nd.lat, nd.lon]);
          }
        });
        if (latLngs.length >= 2) {
          const polyline = L.polyline(latLngs, {
            color: color,
            weight: 4,
            opacity: 0.9,
            lineJoin: 'round'
          }).addTo(makeVehicleGroup(map, mapId, v.name || v.id || ('Mezzo ' + (vIdx + 1)), color, map._routeLayerGroup));
          polyline.bindTooltip(`<b>${v.name || v.id || ('Mezzo ' + (vIdx + 1))}</b> (${v.route_nodes.length} tappe)`, { sticky: true });
        }
      });
    } else if (solution.vehicles) {
      Object.entries(solution.vehicles).forEach(([vName, vInfo], vIdx) => {
        if (!vInfo.used || !vInfo.stops || vInfo.stops.length < 2) return;
        const color = State.vehicleColors[vIdx % State.vehicleColors.length];
        const latLngs = [];
        vInfo.stops.forEach(s => {
          if (typeof s.lat === 'number' && typeof s.lon === 'number') {
            latLngs.push([s.lat, s.lon]);
          }
        });
        if (latLngs.length >= 2) {
          const polyline = L.polyline(latLngs, {
            color: color,
            weight: 4,
            opacity: 0.9,
            lineJoin: 'round'
          }).addTo(makeVehicleGroup(map, mapId, vName, color, map._routeLayerGroup));
          const totalLoad = vInfo.total_demand || vInfo.total_load || vInfo.total_collected || 0;
          polyline.bindTooltip(`<b>${vName}</b> &mdash; Carico: ${totalLoad} kg (${latLngs.length} fermate)`, { sticky: true });
        }
      });
    }
  }
  finalizeVehicleToggle(map, mapId);

  // 6. CENTRATURA AUTOMATICA SULLE COORDINATE
  if (bounds.isValid()) {
    map.fitBounds(bounds, { padding: [35, 35], maxZoom: 16 });
  } else {
    map.setView([45.4642, 9.1900], 12);
  }
}

// ==========================================
// 4. CANVAS / LEAFLET ROUTE RENDERER (CVRP & VRPTW)
// ==========================================
function drawRouteCanvas(canvasId, config, solution) {
  const mapId = (canvasId === 'cvrpCanvas') ? 'cvrpMap' : (canvasId === 'vrptwCanvas' ? 'vrptwMap' : null);
  if (mapId && window.L && document.getElementById(mapId)) {
    renderLeafletRouteMap(mapId, canvasId === 'cvrpCanvas' ? 'cvrp' : 'vrptw', config, solution);
    return;
  }

  const canvas = document.getElementById(canvasId);
  if (!canvas || !config) return;
  const ctx = canvas.getContext('2d');
  
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * window.devicePixelRatio || 600;
  canvas.height = rect.height * window.devicePixelRatio || 400;
  ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
  
  const w = rect.width;
  const h = rect.height;

  // Background
  ctx.fillStyle = '#080d18';
  ctx.fillRect(0, 0, w, h);

  // Bounding box
  const allPoints = [];
  if (config.depot && typeof config.depot.lat === 'number' && !isNaN(config.depot.lat) && config.depot.lat !== null) allPoints.push(config.depot);
  if (config.customers && config.customers.length > 0) {
    config.customers.forEach(c => {
      if (typeof c.lat === 'number' && !isNaN(c.lat) && c.lat !== null) allPoints.push(c);
    });
  }
  if (allPoints.length === 0) return;

  let minLat = Infinity, maxLat = -Infinity, minLon = Infinity, maxLon = -Infinity;
  allPoints.forEach(p => {
    if (typeof p.lat === 'number') {
      if (p.lat < minLat) minLat = p.lat;
      if (p.lat > maxLat) maxLat = p.lat;
    }
    if (typeof p.lon === 'number') {
      if (p.lon < minLon) minLon = p.lon;
      if (p.lon > maxLon) maxLon = p.lon;
    }
  });

  if (minLat === maxLat) { minLat -= 0.05; maxLat += 0.05; }
  if (minLon === maxLon) { minLon -= 0.05; maxLon += 0.05; }

  const pad = 50;
  const scaleX = (lon) => pad + ((lon - minLon) / (maxLon - minLon || 1)) * (w - pad * 2);
  const scaleY = (lat) => h - (pad + ((lat - minLat) / (maxLat - minLat || 1)) * (h - pad * 2));

  // 1. Percorsi Veicoli
  if (solution && solution.vehicles) {
    Object.entries(solution.vehicles || {}).forEach(([vName, vInfo], vIdx) => {
      if (!vInfo.used || !vInfo.stops || vInfo.stops.length < 2) return;
      const color = State.vehicleColors[vIdx % State.vehicleColors.length];

      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.setLineDash([]);
      ctx.beginPath();

      vInfo.stops.forEach((stop, i) => {
        const x = scaleX(stop.lon);
        const y = scaleY(stop.lat);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });

      ctx.stroke();

      for (let i = 0; i < vInfo.stops.length - 1; i++) {
        const p1 = { x: scaleX(vInfo.stops[i].lon), y: scaleY(vInfo.stops[i].lat) };
        const p2 = { x: scaleX(vInfo.stops[i + 1].lon), y: scaleY(vInfo.stops[i + 1].lat) };
        drawArrow(ctx, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2, Math.atan2(p2.y - p1.y, p2.x - p1.x), color);
      }
    });
  } else {
    // Banner informativo su canvas: non ancora calcolato
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 1;
    ctx.fillRect(20, 14, w - 40, 28);
    ctx.strokeRect(20, 14, w - 40, 28);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 12px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('📍 Coordinate posizionate sulla mappa. Modifica i parametri, poi premi "⚡ Risolvi" per tracciare i percorsi.', w / 2, 32);
    ctx.textAlign = 'left';
  }

  // 2. Nodi Clienti
  config.customers.forEach((c) => {
    const x = scaleX(c.lon);
    const y = scaleY(c.lat);

    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(59, 130, 246, 0.2)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '10.5px Outfit, sans-serif';
    ctx.fillText(`${c.name} (${c.demand}kg)`, x + 9, y + 3);
  });

  // 3. Deposito Centrale
  const depX = scaleX(config.depot.lon);
  const depY = scaleY(config.depot.lat);

  ctx.beginPath();
  ctx.arc(depX, depY, 14, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(depX, depY, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#10b981';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11.5px Outfit, sans-serif';
  ctx.fillText('🏢 ' + config.depot.name, depX + 12, depY - 4);
}

function drawArrow(ctx, x, y, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-7, -4);
  ctx.lineTo(-7, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ==========================================
// 5. MODELLO CARP: RACCOLTA PORTA A PORTA & RETE STRADALE
// ==========================================
async function loadCarpConfig() {
  if (!State.carpConfig) {
    try {
      const res = await fetch('/api/config');
      if (res.ok) {
        State.carpConfig = await res.json();
      }
    } catch (e) {
      console.error('Errore caricamento CARP:', e);
    }
  }
  if (!State.carpConfig) {
    State.carpConfig = {
      name: 'CARP Servizio Stradale',
      depot: { name: 'Sede / Deposito Aziendale', lat: 45.951391386254286, lon: 12.312502178579223, node_id: 0 },
      streets: [],
      vehicles: []
    };
  }
  if (!State.hasImportedConfigFile && typeof syncWizardFleetToModels === 'function') {
    syncWizardFleetToModels();
  }
  renderCarpTables();
}

// ==========================================
// GESTIONE FRAZIONI RIFIUTI CARP (STIME FAQ & DATI STORICI AZIENDALI)
// ==========================================
State.carpFractions = [
  { id: 'umido', icon: '🥑', name: 'Umido / Organico (FORSU)', faqRange: '0,80 – 1,10', faqMin: 0.80, faqAvg: 0.95, faqMax: 1.10, rate: 0.95, selected: true, note: 'Accumulo 3–4 gg (Bisettimanale • Peso elevato)' },
  { id: 'carta', icon: '📦', name: 'Carta e Cartone', faqRange: '0,70 – 1,40', faqMin: 0.70, faqAvg: 1.00, faqMax: 1.40, rate: 1.00, selected: false, note: 'Accumulo 7 gg (Settimanale • Compatt. 1:3)' },
  { id: 'vetro', icon: '🍾', name: 'Vetro', faqRange: '0,60 – 1,00', faqMin: 0.60, faqAvg: 0.80, faqMax: 1.00, rate: 0.80, selected: false, note: 'Accumulo 14 gg (Quindicinale • Non compatt.)' },
  { id: 'plastica', icon: '🧴', name: 'Plastica e Lattine', faqRange: '0,25 – 0,40', faqMin: 0.25, faqAvg: 0.32, faqMax: 0.40, rate: 0.32, selected: false, note: 'Accumulo 7 gg (Settimanale • Satura vol. m³*)' },
  { id: 'secco', icon: '🗑️', name: 'Secco Residuo (PAYT)', faqRange: '0,20 – 0,35', faqMin: 0.20, faqAvg: 0.28, faqMax: 0.35, rate: 0.28, selected: false, note: 'Accumulo 14–21 gg (Tariffa Puntuale)' }
];
State.carpCustomHistoricalMode = false;

function getActiveCarpFractionRate() {
  const selected = (State.carpFractions || []).filter(f => f.selected);
  if (selected.length === 0) return 0.0;
  const sum = selected.reduce((acc, f) => acc + (parseFloat(f.rate) || 0), 0);
  return Math.round(sum * 100) / 100;
}

function getActiveCarpFractionsLabel() {
  if (State.carpCustomHistoricalMode) {
    return 'Calibrazione da Pesata Storica Aziendale';
  }
  const selected = (State.carpFractions || []).filter(f => f.selected);
  if (selected.length === 0) return 'Nessuna frazione selezionata';
  if (selected.length === State.carpFractions.length) return 'Tutte le 5 Frazioni (Settimana Completa)';
  return selected.map(f => `${f.icon} ${f.name.split(' (')[0]}`).join(' + ');
}

function isStreetCollectible(s) {
  if (!s) return false;
  if (s.id === 'R0' || (s.name && s.name.toLowerCase().includes('raccordo cantiere deposito'))) return false;
  const desc = (s.description || '').toLowerCase();
  if (desc.includes('superstrada') || desc.includes('transito veloce')) return false;
  return true;
}

function getStreetLengthMeters(s) {
  const lm = parseFloat(s.length_m);
  if (!isNaN(lm) && lm > 0) return lm;
  const tc = parseFloat(s.transit_cost);
  if (!isNaN(tc) && tc > 0) return Math.round(tc * 100.0);
  return 100.0;
}

function getCarpActiveNetworkStats() {
  const streets = (State.carpConfig && State.carpConfig.streets) ? State.carpConfig.streets : [];
  let totalMeters = 0;
  let activeCount = 0;
  streets.forEach(s => {
    if (isStreetCollectible(s)) {
      totalMeters += getStreetLengthMeters(s);
      activeCount += 1;
    }
  });
  return {
    totalMeters: totalMeters,
    totalKm: totalMeters / 1000.0,
    activeCount: activeCount,
    totalStreets: streets.length
  };
}

function syncCarpFractionPresetUI(activeMode) {
  State.carpFractionPreset = activeMode;
  const modes = ['min', 'avg', 'max'];
  modes.forEach(m => {
    const capitalized = m.charAt(0).toUpperCase() + m.slice(1);
    const btn = document.getElementById(`btnCarpPreset${capitalized}`);
    const icon = document.getElementById(`iconCarpPreset${capitalized}`);
    if (!btn) return;
    if (m === activeMode) {
      btn.style.background = 'rgba(56, 189, 248, 0.25)';
      btn.style.borderColor = '#38bdf8';
      btn.style.color = '#38bdf8';
      btn.style.fontWeight = '700';
      btn.style.boxShadow = '0 0 10px rgba(56, 189, 248, 0.4)';
      if (icon) icon.innerText = '✓ ';
    } else {
      btn.style.background = '#1b263d';
      btn.style.borderColor = 'var(--border-color)';
      btn.style.color = 'var(--text-secondary)';
      btn.style.fontWeight = '500';
      btn.style.boxShadow = 'none';
      if (icon) icon.innerText = '';
    }
  });
}

function setSingleFractionPreset(fracId, mode) {
  const f = (State.carpFractions || []).find(x => x.id === fracId);
  if (!f) return;
  if (mode === 'min') f.rate = f.faqMin;
  else if (mode === 'max') f.rate = f.faqMax;
  else f.rate = f.faqAvg;
  State.carpCustomHistoricalMode = false;
  if (f.selected) {
    applyCarpFractionsToStreets(false);
  } else {
    renderCarpFractionsConfig();
    renderCarpMunicipalitySummaryTable();
  }
}

function renderCarpFractionsConfig() {
  const tbody = document.getElementById('carpFractionsConfigBody');
  if (tbody && State.carpFractions) {
    tbody.innerHTML = '';
    State.carpFractions.forEach((f, idx) => {
      const tr = document.createElement('tr');
      if (f.selected) {
        tr.style.background = 'rgba(56, 189, 248, 0.08)';
      }
      const isMin = Math.abs(f.rate - f.faqMin) < 0.001;
      const isAvg = Math.abs(f.rate - f.faqAvg) < 0.001;
      const isMax = Math.abs(f.rate - f.faqMax) < 0.001;
      tr.innerHTML = `
        <td style="text-align: center;">
          <input type="checkbox" ${f.selected ? 'checked' : ''} onchange="toggleCarpFraction('${f.id}', this.checked)" style="cursor: pointer; accent-color: #38bdf8; width: 15px; height: 15px;">
        </td>
        <td>
          <b style="color: ${f.selected ? '#38bdf8' : 'var(--text-main)'};">${f.icon} ${f.name}</b>
          <br><small style="color: var(--text-muted); font-size: 10px;">${f.note}</small>
        </td>
        <td>
          <div style="display: flex; gap: 3px; align-items: center; flex-wrap: wrap;">
            <button type="button" onclick="setSingleFractionPreset('${f.id}', 'min')" title="Minimo FAQ: ${f.faqMin} kg/m" style="font-size: 9.5px; padding: 1px 4px; border-radius: 4px; cursor: pointer; transition: all 0.2s; ${isMin ? 'background: rgba(56,189,248,0.28); border: 1.5px solid #38bdf8; color: #38bdf8; font-weight:700;' : 'background: #0f172a; border: 1px solid #334155; color: #94a3b8;'}">${isMin ? '✓ ' : ''}Min</button>
            <button type="button" onclick="setSingleFractionPreset('${f.id}', 'avg')" title="Medio FAQ: ${f.faqAvg} kg/m" style="font-size: 9.5px; padding: 1px 4px; border-radius: 4px; cursor: pointer; transition: all 0.2s; ${isAvg ? 'background: rgba(56,189,248,0.28); border: 1.5px solid #38bdf8; color: #38bdf8; font-weight:700;' : 'background: #0f172a; border: 1px solid #334155; color: #94a3b8;'}">${isAvg ? '✓ ' : ''}Med</button>
            <button type="button" onclick="setSingleFractionPreset('${f.id}', 'max')" title="Massimo FAQ: ${f.faqMax} kg/m" style="font-size: 9.5px; padding: 1px 4px; border-radius: 4px; cursor: pointer; transition: all 0.2s; ${isMax ? 'background: rgba(56,189,248,0.28); border: 1.5px solid #38bdf8; color: #38bdf8; font-weight:700;' : 'background: #0f172a; border: 1px solid #334155; color: #94a3b8;'}">${isMax ? '✓ ' : ''}Max</button>
          </div>
          <small style="color: #94a3b8; font-size: 9.5px; display: block; margin-top: 2px;">(${f.faqRange} kg/m)</small>
        </td>
        <td>
          <div style="display: flex; align-items: center; gap: 4px;">
            <input type="number" class="cell-inp" style="width: 65px; font-size: 11.5px; font-weight: 700; color: ${f.selected ? '#34d399' : 'var(--text-secondary)'};" min="0.05" max="10.0" step="0.05" value="${f.rate.toFixed(2)}" onchange="updateCarpFractionRate('${f.id}', this.value)">
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  // Sincronizza l'evidenziazione e l'icona sui tre bottoni globali Min, Medio, Max FAQ
  let detectedMode = null;
  const selFracs = (State.carpFractions || []).filter(f => f.selected);
  if (selFracs.length > 0) {
    if (selFracs.every(f => Math.abs(f.rate - f.faqMin) < 0.001)) detectedMode = 'min';
    else if (selFracs.every(f => Math.abs(f.rate - f.faqMax) < 0.001)) detectedMode = 'max';
    else if (selFracs.every(f => Math.abs(f.rate - f.faqAvg) < 0.001)) detectedMode = 'avg';
  }
  syncCarpFractionPresetUI(detectedMode || State.carpFractionPreset || 'avg');

  const summaryEl = document.getElementById('carpActiveFractionSummary');
  const rate = getActiveCarpFractionRate();
  const totalDemand = ((State.carpConfig && State.carpConfig.streets) || []).reduce((acc, s) => acc + (parseFloat(s.demand_kg) || 0), 0);
  const qt = (totalDemand / 100.0).toFixed(1);
  if (summaryEl) {
    const label = getActiveCarpFractionsLabel();
    if (State.carpCustomHistoricalMode) {
      const stats = getCarpActiveNetworkStats();
      const effRate = stats.totalMeters > 0 ? (totalDemand / stats.totalMeters) : rate;
      summaryEl.innerHTML = `
        Modalità: <b style="color:#fbbf24;">⚖️ ${label}</b> (~${effRate.toFixed(2)} kg/m/giro) &rarr; Carico turno: <b style="color:#34d399;">${qt} qt</b> <small style="color:var(--text-muted);">(${totalDemand.toLocaleString()} kg)</small>
      `;
    } else {
      summaryEl.innerHTML = `
        Giro: <b style="color:#38bdf8;">${label}</b> (${rate.toFixed(2)} kg/m per passaggio) &rarr; Carico turno: <b style="color:#fbbf24;">${qt} qt</b> <small style="color:var(--text-muted);">(${totalDemand.toLocaleString()} kg)</small>
      `;
    }
  }

  const unlockBtn = document.getElementById('btnUnlockManualStreets');
  if (unlockBtn && State.carpConfig && State.carpConfig.streets) {
    const hasManual = State.carpConfig.streets.some(s => s.manual_override);
    unlockBtn.style.display = hasManual ? 'inline-flex' : 'none';
  }
}

function toggleCarpFraction(fracId, checked) {
  const f = (State.carpFractions || []).find(x => x.id === fracId);
  if (!f) return;
  f.selected = !!checked;
  // Assicura che almeno 1 frazione resti attiva se l'utente deseleziona tutto per errore
  if (!State.carpFractions.some(x => x.selected)) {
    f.selected = true;
    showToast('ℹ️ Almeno una frazione merceologica deve essere attiva per il giro di raccolta.');
  }
  State.carpCustomHistoricalMode = false;
  applyCarpFractionsToStreets(false);
}

function updateCarpFractionRate(fracId, val) {
  const f = (State.carpFractions || []).find(x => x.id === fracId);
  if (!f) return;
  const num = parseFloat(val);
  f.rate = (!isNaN(num) && num >= 0.01) ? Math.round(num * 100) / 100 : f.faqAvg;
  State.carpCustomHistoricalMode = false;
  if (f.selected) {
    applyCarpFractionsToStreets(false);
  } else {
    renderCarpFractionsConfig();
    renderCarpMunicipalitySummaryTable();
  }
}

function setCarpFractionPreset(mode) {
  (State.carpFractions || []).forEach(f => {
    if (mode === 'min') f.rate = f.faqMin;
    else if (mode === 'max') f.rate = f.faqMax;
    else f.rate = f.faqAvg;
  });
  State.carpFractionPreset = mode;
  State.carpCustomHistoricalMode = false;
  syncCarpFractionPresetUI(mode);
  applyCarpFractionsToStreets(true);
  const label = mode === 'min' ? 'Minimo FAQ' : (mode === 'max' ? 'Massimo FAQ' : 'Medio FAQ');
  showToast(`✅ Scelta confermata: applicati valori '${label}' con icona attiva.`);
}

function getZoneTypeMultiplier(zoneType) {
  switch (zoneType) {
    case 'res_high': return 1.40;   // Zona Residenziale con maggiore carico rifiuti (+40%)
    case 'commercial': return 1.20; // Attività commerciali / misto (+20%)
    case 'res_std': return 1.00;    // Residenziale ordinario standard
    case 'other': return 0.70;      // Viabilità secondaria / rurale / periferica (-30%)
    case 'transit': return 0.0;     // Solo transito veloce (0 kg)
    default: return 1.00;
  }
}

function applyCarpFractionsToStreets(autoResizeFleet = false) {
  if (!State.carpConfig || !State.carpConfig.streets) return;
  const rate = getActiveCarpFractionRate();
  const factor = (State.carpConfig.settings && State.carpConfig.settings.service_speed_factor)
    ? parseFloat(State.carpConfig.settings.service_speed_factor) : 1.8;

  State.carpConfig.streets.forEach(s => {
    if (!isStreetCollectible(s)) {
      s.demand_kg = 0;
      s.zone_type = 'transit';
      return;
    }
    if (!s.zone_type) {
      const desc = (s.description || '').toLowerCase();
      const nm = (s.name || '').toLowerCase();
      if (desc.includes('alto carico') || desc.includes('commerciale') || nm.includes('roma') || nm.includes('garibaldi') || nm.includes('corso') || nm.includes('viale')) {
        s.zone_type = 'res_high';
      } else {
        s.zone_type = 'res_std';
      }
    }
    if (s.manual_override) {
      return; // Preserva le vie modificate manualmente con dati storici puntuali
    }
    const lengthM = getStreetLengthMeters(s);
    s.length_m = Math.round(lengthM * 10) / 10;
    const mult = getZoneTypeMultiplier(s.zone_type);
    if (rate > 0 && mult > 0) {
      const raw = Math.round((lengthM * rate * mult) / 10.0) * 10.0;
      s.demand_kg = Math.max(10, raw);
    } else {
      s.demand_kg = 0;
    }
    const tCost = parseFloat(s.transit_cost) || Math.max(0.5, Math.round((lengthM / 100.0) * 100) / 100);
    s.service_cost = s.demand_kg > 0 ? Math.max(0.9, Math.round(tCost * factor * 100) / 100) : tCost;
  });

  if (State.carpConfig.settings) {
    State.carpConfig.settings.demand_per_meter = rate;
  }

  if (autoResizeFleet) {
    resizeCarpFleetToMatchDemand();
  }

  renderCarpTables();
}

function resizeCarpFleetToMatchDemand() {
  if (!State.carpConfig) return;
  const totalDemand = (State.carpConfig.streets || []).reduce((acc, s) => acc + (parseFloat(s.demand_kg) || 0), 0);
  const existing = State.carpConfig.vehicles || [];
  const avgCap = existing.length > 0
    ? (existing.reduce((a, v) => a + (parseFloat(v.capacity_kg) || 4500), 0) / existing.length)
    : 4500;
  const avgFixed = existing.length > 0
    ? (existing.reduce((a, v) => a + (parseFloat(v.fixed_cost) || 100), 0) / existing.length)
    : 100.0;

  // Calcola numero ottimale di compattatori con margine operativo del 20%
  const targetCount = Math.max(2, Math.floor(totalDemand / (avgCap * 0.80)) + 1);
  const newVehicles = [];
  for (let i = 0; i < targetCount; i++) {
    if (i < existing.length) {
      newVehicles.push(existing[i]);
    } else {
      newVehicles.push({
        name: `Compattatore_${i + 1}`,
        capacity_kg: Math.round(avgCap),
        fixed_cost: Math.round(avgFixed * 100) / 100,
        description: `Compattatore RSU #${i + 1}`
      });
    }
  }
  State.carpConfig.vehicles = newVehicles;
}

function getCarpHistDivisorForPreset(interval, preset) {
  if (interval === 'shift') return 1.0;
  const table = {
    weekly:      { week: 1.0,  month: 4.33, year: 52.0 },
    biweekly:    { week: 2.0,  month: 8.67, year: 104.0 },
    fortnightly: { week: 0.5,  month: 2.17, year: 26.0 },
    payt3w:      { week: 0.35, month: 1.50, year: 18.0 },
    daily6:      { week: 6.0,  month: 26.0, year: 312.0 }
  };
  const row = table[preset] || table.weekly;
  return row[interval] || 1.0;
}

function onCarpHistUnitChange() {
  const inp = document.getElementById('carpHistoricalTotalKg');
  const unitSel = document.getElementById('carpHistUnitSelect');
  if (!inp || !unitSel) return;
  const unit = unitSel.value || 'qt';
  const prevUnit = inp.dataset.prevUnit || 'qt';
  const rawVal = parseFloat(inp.value);
  if (!isNaN(rawVal) && rawVal > 0 && prevUnit !== unit) {
    if (unit === 'kg' && prevUnit === 'qt') {
      inp.value = Math.round(rawVal * 100);
    } else if (unit === 'qt' && prevUnit === 'kg') {
      inp.value = Math.round((rawVal / 100.0) * 10) / 10;
    }
  }
  inp.placeholder = unit === 'qt' ? 'es. 368' : 'es. 36800';
  inp.dataset.prevUnit = unit;
  updateCarpHistoricalPreview();
}

function onCarpHistIntervalChange() {
  const intervalSel = document.getElementById('carpHistIntervalSelect');
  const freqRow = document.getElementById('carpHistFreqRow');
  const divInp = document.getElementById('carpHistDivisorInput');
  const divLbl = document.getElementById('carpHistDivisorLabel');
  const presetSel = document.getElementById('carpHistFreqPreset');
  if (!intervalSel) return;

  const interval = intervalSel.value || 'shift';
  if (freqRow) {
    freqRow.style.display = (interval === 'shift') ? 'none' : 'block';
  }
  if (divLbl) {
    const names = { week: 'Giri a settimana:', month: 'Giri al mese:', year: 'Giri all\'anno:' };
    divLbl.innerText = names[interval] || 'N° giri nel periodo:';
  }
  if (divInp) {
    if (interval === 'shift') {
      divInp.value = '1';
    } else {
      const preset = (presetSel && presetSel.value !== 'custom') ? presetSel.value : 'weekly';
      divInp.value = String(getCarpHistDivisorForPreset(interval, preset));
    }
  }
  updateCarpHistoricalPreview();
}

function onCarpHistFreqPresetChange() {
  const intervalSel = document.getElementById('carpHistIntervalSelect');
  const presetSel = document.getElementById('carpHistFreqPreset');
  const divInp = document.getElementById('carpHistDivisorInput');
  if (!intervalSel || !presetSel || !divInp) return;
  if (presetSel.value !== 'custom') {
    divInp.value = String(getCarpHistDivisorForPreset(intervalSel.value || 'shift', presetSel.value));
  } else {
    divInp.focus();
  }
  updateCarpHistoricalPreview();
}

function onCarpHistManualDivisorChange() {
  const presetSel = document.getElementById('carpHistFreqPreset');
  if (presetSel) presetSel.value = 'custom';
  updateCarpHistoricalPreview();
}

function computeCarpHistoricalShiftKg() {
  const inp = document.getElementById('carpHistoricalTotalKg');
  const unitSel = document.getElementById('carpHistUnitSelect');
  const intervalSel = document.getElementById('carpHistIntervalSelect');
  const divInp = document.getElementById('carpHistDivisorInput');

  const rawVal = parseFloat(inp ? inp.value : 0);
  const unit = unitSel ? unitSel.value : 'qt';
  const interval = intervalSel ? intervalSel.value : 'shift';
  const divisor = (interval === 'shift') ? 1.0 : Math.max(0.05, parseFloat(divInp ? divInp.value : 1.0) || 1.0);

  if (isNaN(rawVal) || rawVal <= 0) {
    return { valid: false, rawVal: 0, unit, interval, divisor, totalPeriodKg: 0, shiftKg: 0, shiftQt: 0 };
  }

  const totalPeriodKg = (unit === 'qt') ? (rawVal * 100.0) : rawVal;
  const shiftKg = Math.max(10, Math.round(totalPeriodKg / divisor));
  const shiftQt = Math.round((shiftKg / 100.0) * 10) / 10;
  return { valid: true, rawVal, unit, interval, divisor, totalPeriodKg, shiftKg, shiftQt };
}

function updateCarpHistoricalPreview() {
  const badge = document.getElementById('carpHistPreviewBadge');
  if (!badge) return;
  const calc = computeCarpHistoricalShiftKg();
  if (!calc.valid) {
    badge.innerHTML = 'Quota singolo turno: <b style="color: #fbbf24;">inserisci peso sopra</b>';
    return;
  }
  const periodNames = { shift: '1:1 diretto', week: `÷ ${calc.divisor} giri/sett`, month: `÷ ${calc.divisor} giri/mese`, year: `÷ ${calc.divisor} giri/anno` };
  badge.innerHTML = `Quota singolo turno: <b style="color: #34d399; font-size: 12px;">${calc.shiftQt.toFixed(1)} qt</b> <small style="color:#94a3b8;">(${calc.shiftKg.toLocaleString()} kg &bull; ${periodNames[calc.interval] || ''})</small>`;
}

function applyCarpHistoricalTotalKg() {
  if (!State.carpConfig || !State.carpConfig.streets) return;
  const calc = computeCarpHistoricalShiftKg();
  if (!calc.valid || calc.shiftKg <= 0) {
    showToast('⚠️ Inserisci un peso storico valido (es. 368 qt per singolo giro o il totale MUD annuale).');
    return;
  }

  const targetTotal = calc.shiftKg;

  // Calcola quanti kg sono già bloccati manualmente e quanti metri sono liberi
  let lockedKg = 0;
  let unlockedMeters = 0;
  State.carpConfig.streets.forEach(s => {
    if (!isStreetCollectible(s)) return;
    if (s.manual_override) {
      lockedKg += (parseFloat(s.demand_kg) || 0);
    } else {
      unlockedMeters += getStreetLengthMeters(s);
    }
  });

  const remainingKg = Math.max(0, targetTotal - lockedKg);
  if (unlockedMeters <= 0) {
    showToast('Tutte le vie hanno un valore manuale bloccato. Sbloccale prima di riproporzionare.');
    return;
  }

  const effectiveRate = remainingKg / unlockedMeters;
  State.carpConfig.streets.forEach(s => {
    if (!isStreetCollectible(s) || s.manual_override) return;
    const lm = getStreetLengthMeters(s);
    s.demand_kg = Math.max(5, Math.round((lm * effectiveRate) / 5.0) * 5.0);
  });

  State.carpCustomHistoricalMode = true;
  resizeCarpFleetToMatchDemand();
  renderCarpTables();
  updateCarpHistoricalPreview();
  showToast(`✅ Storico applicato: ${calc.shiftQt.toFixed(1)} qt (${targetTotal.toLocaleString()} kg) sul singolo turno (~${effectiveRate.toFixed(2)} kg/m)!`);
}

function unlockCarpStreetManual(idx) {
  if (!State.carpConfig || !State.carpConfig.streets || !State.carpConfig.streets[idx]) return;
  delete State.carpConfig.streets[idx].manual_override;
  applyCarpFractionsToStreets(false);
  showToast('Via sbloccata e riallineata alla stima della frazione.');
}

function unlockAllCarpManualStreets() {
  if (!State.carpConfig || !State.carpConfig.streets) return;
  State.carpConfig.streets.forEach(s => { delete s.manual_override; });
  applyCarpFractionsToStreets(false);
  showToast('🔓 Tutte le vie modificate manualmente sono state riallineate ai coefficienti di frazione.');
}

function simulateSingleCarpFraction(fracId) {
  if (!State.carpFractions) return;
  if (fracId === 'ALL') {
    State.carpFractions.forEach(f => { f.selected = true; });
  } else {
    State.carpFractions.forEach(f => { f.selected = (f.id === fracId); });
  }
  State.carpCustomHistoricalMode = false;
  applyCarpFractionsToStreets(true);
  solveCarp();
}

function renderCarpMunicipalitySummaryTable() {
  const tbody = document.getElementById('carpMunicipalitySummaryBody');
  const titleEl = document.getElementById('carpSummaryTitle');
  const badgeEl = document.getElementById('carpSummaryNetBadge');
  if (!tbody || !State.carpConfig) return;

  const stats = getCarpActiveNetworkStats();
  const placeName = State.carpConfig.place_name
    || (document.getElementById('inpOsmPlace') ? document.getElementById('inpOsmPlace').value.trim() : '')
    || 'Comune Caricato';

  if (titleEl) {
    titleEl.innerText = `Prospetto Frazioni & Stime di Carico — ${placeName}`;
  }
  if (badgeEl) {
    badgeEl.innerText = `${stats.totalKm.toFixed(1)} km rete (${stats.activeCount} vie con raccolta)`;
  }
  const netKpi = document.getElementById('carpNetworkKpi');
  if (netKpi) {
    netKpi.innerHTML = `${stats.totalKm.toFixed(1)} km <span style="font-size:11.5px; color:#34d399; font-weight:600;">(${stats.activeCount} vie)</span>`;
  }

  const vehicles = State.carpConfig.vehicles || [];
  const avgCap = vehicles.length > 0
    ? (vehicles.reduce((a, v) => a + (parseFloat(v.capacity_kg) || 4500), 0) / vehicles.length)
    : 4500;

  tbody.innerHTML = '';

  let sumMinRate = 0;
  let sumMaxRate = 0;
  let sumActiveRate = 0;

  (State.carpFractions || []).forEach(f => {
    sumMinRate += f.faqMin;
    sumMaxRate += f.faqMax;
    sumActiveRate += f.rate;

    // Calcola il carico esatto che questa frazione genera sulle vie del comune
    let estKg = 0;
    (State.carpConfig.streets || []).forEach(s => {
      if (isStreetCollectible(s)) {
        const lm = getStreetLengthMeters(s);
        estKg += Math.max(10, Math.round((lm * f.rate) / 10.0) * 10.0);
      }
    });
    const estQt = (estKg / 100.0).toFixed(1);
    const estTrucksWeight = Math.max(1, Math.ceil(estKg / (avgCap * 0.85)));
    let fleetLabel = `~${estTrucksWeight} mezzi`;
    if (f.id === 'plastica') {
      const estTrucksVol = Math.max(estTrucksWeight + 1, Math.ceil((estKg * 1.9) / (avgCap * 0.85)));
      fleetLabel = `~${estTrucksWeight} (peso) / ~${estTrucksVol} (vol.*)`;
    }

    const isSoleSelected = !State.carpCustomHistoricalMode
      && f.selected
      && State.carpFractions.filter(x => x.selected).length === 1;

    const tr = document.createElement('tr');
    if (f.selected && !State.carpCustomHistoricalMode) {
      tr.style.background = 'rgba(52, 211, 153, 0.10)';
      tr.style.borderLeft = '3px solid #34d399';
    }
    tr.innerHTML = `
      <td>
        <b>${f.icon} ${f.name}</b>
        ${f.selected && !State.carpCustomHistoricalMode ? '<span class="code-tag" style="margin-left:4px; color:#34d399; border-color:rgba(52,211,153,0.4); font-size:9.5px;">NEL GIRO</span>' : ''}
      </td>
      <td><span style="color:var(--text-muted);">${f.faqRange} kg/m</span></td>
      <td><b style="color:#38bdf8;">${f.rate.toFixed(2)} kg/m</b></td>
      <td>
        <b style="color:#fbbf24;">${estQt} qt</b>
      </td>
      <td><span style="color:var(--text-secondary);">${fleetLabel}</span></td>
      <td style="text-align: center;">
        <button type="button" class="btn ${isSoleSelected ? 'btn-primary' : 'btn-secondary'} btn-sm" style="font-size:10.5px; padding:3px 8px;" onclick="simulateSingleCarpFraction('${f.id}')">
          ${isSoleSelected ? '✅ Attivo' : '⚡ Simula'}
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  // Riga Giro Attuale (se sono selezionate più frazioni insieme o storico manuale)
  const selectedFracs = (State.carpFractions || []).filter(x => x.selected);
  const currentActualKg = (State.carpConfig.streets || []).reduce((acc, s) => acc + (parseFloat(s.demand_kg) || 0), 0);
  const currentActualQt = (currentActualKg / 100.0).toFixed(1);
  const currentEffRate = stats.totalMeters > 0 ? (currentActualKg / stats.totalMeters) : getActiveCarpFractionRate();
  const currentTrucks = Math.max(1, Math.ceil(currentActualKg / (avgCap * 0.85)));

  if (selectedFracs.length > 1 || State.carpCustomHistoricalMode) {
    const trCur = document.createElement('tr');
    trCur.style.background = 'rgba(56, 189, 248, 0.14)';
    trCur.innerHTML = `
      <td><b style="color:#38bdf8;">🎯 Giro Attuale (${getActiveCarpFractionsLabel()})</b></td>
      <td><span style="color:var(--text-muted);">Personalizzato</span></td>
      <td><b style="color:#38bdf8;">${currentEffRate.toFixed(2)} kg/m</b></td>
      <td><b style="color:#34d399;">${currentActualQt} qt</b></td>
      <td><b style="color:#34d399;">~${currentTrucks} mezzi</b></td>
      <td style="text-align:center;"><span class="code-tag" style="color:#38bdf8; font-size:10px;">ATTIVO</span></td>
    `;
    tbody.appendChild(trCur);
  }

  // Riga Somma Settimanale Tutte le 5 Frazioni
  let totalWeekKg = 0;
  (State.carpConfig.streets || []).forEach(s => {
    if (isStreetCollectible(s)) {
      const lm = getStreetLengthMeters(s);
      totalWeekKg += Math.max(10, Math.round((lm * sumActiveRate) / 10.0) * 10.0);
    }
  });
  const totalWeekQt = (totalWeekKg / 100.0).toFixed(1);
  const allSelected = selectedFracs.length === (State.carpFractions || []).length && !State.carpCustomHistoricalMode;

  const trTotal = document.createElement('tr');
  trTotal.style.background = 'rgba(245, 158, 11, 0.08)';
  trTotal.style.borderTop = '2px solid rgba(255, 255, 255, 0.12)';
  trTotal.innerHTML = `
    <td><b>🔄 Somma Tutte le 5 Frazioni (Intera Settimana)</b></td>
    <td><span style="color:var(--text-muted);">${sumMinRate.toFixed(2).replace('.', ',')} – ${sumMaxRate.toFixed(2).replace('.', ',')} kg/m</span></td>
    <td><b style="color:#fbbf24;">${sumActiveRate.toFixed(2)} kg/m</b></td>
    <td>
      <b style="color:#fbbf24;">${totalWeekQt} qt</b>
    </td>
    <td><span style="color:var(--text-secondary);">Ciclo 6 giorni</span></td>
    <td style="text-align: center;">
      <button type="button" class="btn ${allSelected ? 'btn-primary' : 'btn-secondary'} btn-sm" style="font-size:10.5px; padding:3px 8px;" onclick="simulateSingleCarpFraction('ALL')">
        ${allSelected ? '✅ Attivo' : '⚡ Simula'}
      </button>
    </td>
  `;
  tbody.appendChild(trTotal);
}

function renderCarpTables() {
  if (!State.carpConfig) return;

  // Renderizza selettore frazioni e tabella riassuntiva del comune
  renderCarpFractionsConfig();
  renderCarpMunicipalitySummaryTable();

  // 0. Deposito CARP
  const dep = State.carpConfig.depot || {};
  const depInfo = State.carpConfig.depot_info || {};
  const node0 = (State.carpConfig.nodes || []).find(n => n.id === 0) || {};
  const depName = dep.name || depInfo.address || node0.name || '';
  const depLat = dep.lat ?? depInfo.exact_lat ?? node0.lat;
  const depLon = dep.lon ?? depInfo.exact_lon ?? node0.lon;
  const nameInp = document.getElementById('carpDepotName');
  const latInp = document.getElementById('carpDepotLat');
  const lonInp = document.getElementById('carpDepotLon');
  if (nameInp) nameInp.value = depName;
  if (latInp) latInp.value = (depLat !== null && depLat !== undefined && !isNaN(depLat) && depLat !== '') ? depLat : '';
  if (lonInp) lonInp.value = (depLon !== null && depLon !== undefined && !isNaN(depLon) && depLon !== '') ? depLon : '';

  // Renderizza tab multi-giorno
  renderCarpDaysTabBar();

  // 1. Tabella Strade
  const tbody = document.getElementById('carpStreetsBody');
  const countEl = document.getElementById('carpStreetsCount');
  const streets = State.carpConfig.streets || [];
  const activeDayFilter = State.carpActiveDayFilter || 'ALL';

  const visibleStreets = (activeDayFilter && activeDayFilter !== 'ALL')
    ? streets.map((s, idx) => ({ s, idx })).filter(item => item.s.day == activeDayFilter || item.s.day === 'ALL' || !isStreetCollectible(item.s))
    : streets.map((s, idx) => ({ s, idx }));

  if (countEl) {
    if (activeDayFilter !== 'ALL') {
      countEl.innerText = `${visibleStreets.length} / ${streets.length} tratte (Giorno ${activeDayFilter})`;
    } else {
      countEl.innerText = `${streets.length} tratte viarie`;
    }
  }

  if (tbody) {
    tbody.innerHTML = '';
    if (streets.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 22px;">Nessuna tratta stradale caricata. Clicca su <b>🌍 Importa da OpenStreetMap</b> per caricare la rete viaria della tua zona.</td></tr>';
    } else {
      visibleStreets.forEach(({ s, idx }) => {
        const tr = document.createElement('tr');
        tr.className = 'carp-street-row';
        tr.dataset.name = (s.name || '').toLowerCase();
        tr.dataset.nodes = `${s.u}-${s.v}`;
        const lm = getStreetLengthMeters(s);
        const manualBadge = s.manual_override
          ? `<button type="button" onclick="unlockCarpStreetManual(${idx})" title="Dato storico manuale bloccato. Clicca per sbloccare" style="background:rgba(245,158,11,0.2); border:1px solid rgba(245,158,11,0.5); color:#fbbf24; border-radius:4px; font-size:10px; padding:1px 5px; cursor:pointer; margin-left:4px;">🔒 Manuale</button>`
          : '';
        const zType = s.zone_type || (isStreetCollectible(s) ? 'res_std' : 'transit');
        const dayBadge = (s.day === 'ALL')
          ? '<span class="code-tag" style="font-size:9px; color:#94a3b8;">Tutti i Giorni</span>'
          : `<span class="code-tag" style="font-size:9.5px; color:#34d399; font-weight:700;">Giorno ${s.day || 1}</span>`;

        tr.innerHTML = `
          <td>
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 4px;">
              <b>${s.name}</b> ${manualBadge}
              ${dayBadge}
            </div>
            <small style="color:var(--text-muted); font-size:10.5px;">${s.description || ''} (${lm.toFixed(0)} m)</small>
          </td>
          <td>
            <select class="cell-inp" style="font-size: 11px; padding: 2px 4px; width: 100%; ${zType === 'res_high' ? 'border-color: #f97316; color: #f97316; font-weight:700;' : ''}" onchange="updateCarpStreetZoneType(${idx}, this.value)">
              <option value="res_high" ${zType === 'res_high' ? 'selected' : ''}>🏘️ Residenziale Alto (+40%)</option>
              <option value="res_std" ${zType === 'res_std' ? 'selected' : ''}>🏡 Residenziale Standard</option>
              <option value="commercial" ${zType === 'commercial' ? 'selected' : ''}>🏢 Commerciale (+20%)</option>
              <option value="other" ${zType === 'other' ? 'selected' : ''}>🛣️ Altra Via (-30%)</option>
              <option value="transit" ${zType === 'transit' ? 'selected' : ''}>🚗 Solo Transito (0 kg)</option>
            </select>
          </td>
          <td><span class="code-tag">${s.u} &rarr; ${s.v}</span></td>
          <td>
            <input type="number" class="cell-inp" min="0" step="0.1" value="${(parseFloat(s.demand_kg || 0) / 100.0).toFixed(1)}"
              style="${s.manual_override ? 'border-color:#fbbf24; color:#fbbf24; font-weight:700;' : (zType === 'res_high' ? 'color:#f97316; font-weight:700;' : '')}"
              onchange="updateCarpStreetDemand(${idx}, this.value)" title="Domanda di rifiuto in quintali (1 qt = 100 kg)">
          </td>
          <td>
            <input type="number" class="cell-inp" min="0.5" step="0.5" value="${s.transit_cost}"
              onchange="updateCarpStreetTransit(${idx}, this.value)">
          </td>
        `;
        tbody.appendChild(tr);
      });
    }
  }

  // Renderizza la Mappa Stradale Interattiva CARP (Leaflet)
  if (typeof renderCarpLeafletMap === 'function') {
    renderCarpLeafletMap(State.carpConfig, State.carpResult);
  }

  // 2. Tabella Veicoli / Compattatori con multi-selezione e parametri completi (portata qt, operatori, costi)
  const vbody = document.getElementById('carpVehiclesBody');
  if (vbody && State.carpConfig.vehicles) {
    vbody.innerHTML = '';
    State.carpConfig.vehicles.forEach((v, idx) => {
      const capQt = (parseFloat(v.capacity_kg || 4500) / 100.0).toFixed(1);
      const crew = parseInt(v.crew_size || 1);
      const dRate = parseFloat(v.driver_rate !== undefined ? v.driver_rate : 22.0);
      const vDaily = parseFloat(v.vehicle_daily !== undefined ? v.vehicle_daily : 40.0);
      const cKm = parseFloat(v.cost_per_km !== undefined ? v.cost_per_km : 1.20);
      const fCost = parseFloat(v.fixed_cost !== undefined ? v.fixed_cost : (dRate * crew * 5.0 + vDaily));

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="text-align: center;">
          <input type="checkbox" class="chk-carp-veh" data-idx="${idx}" onchange="updateCarpVehSelectionUI()">
        </td>
        <td>
          <b>🚛 ${v.name}</b>
          ${v.description ? `<br><small style="color:var(--text-muted); font-size:10px;">${v.description}</small>` : ''}
        </td>
        <td>
          <input type="number" class="cell-inp" min="5" step="0.5" style="width: 100%; text-align: right;" value="${capQt}"
            onchange="updateCarpVehicleCapacity(${idx}, this.value)" title="Portata utile compattatore in quintali">
        </td>
        <td>
          <select class="cell-inp" style="width: 100%; font-size: 11px; padding: 2px 4px;" onchange="updateCarpVehicleCrew(${idx}, this.value)">
            <option value="1" ${crew === 1 ? 'selected' : ''}>1 (Autista)</option>
            <option value="2" ${crew === 2 ? 'selected' : ''}>2 (Autista+Op)</option>
          </select>
        </td>
        <td>
          <input type="number" class="cell-inp" min="10" step="1" style="width: 100%; text-align: right;" value="${dRate}"
            onchange="updateCarpVehicleField(${idx}, 'driver_rate', this.value)" title="Tariffa oraria per singolo operatore (€/h)">
        </td>
        <td>
          <input type="number" class="cell-inp" min="0" step="5" style="width: 100%; text-align: right;" value="${vDaily}"
            onchange="updateCarpVehicleField(${idx}, 'vehicle_daily', this.value)" title="Costo fisso giornaliero ammortamento mezzo (€/g)">
        </td>
        <td>
          <input type="number" class="cell-inp" min="0" step="5" style="width: 100%; text-align: right; font-weight:700; color:#34d399;" value="${fCost}"
            onchange="updateCarpVehicleField(${idx}, 'fixed_cost', this.value)" title="Costo fisso turno (€)">
        </td>
        <td>
          <input type="number" class="cell-inp" min="0.2" step="0.05" style="width: 100%; text-align: right;" value="${cKm}"
            onchange="updateCarpVehicleField(${idx}, 'cost_per_km', this.value)" title="Costo chilometrico variabile (€/km)">
        </td>
        <td style="text-align: center;">
          <button class="btn-danger-outline" style="padding: 2px 6px; font-size: 11px;" title="Rimuovi Compattatore" onclick="removeCarpVehicle(${idx})">&times;</button>
        </td>
      `;
      vbody.appendChild(tr);
    });
    updateCarpVehSelectionUI();
  }

  // 3. Bilancio Capacità Flotta vs Domanda Totale
  updateCarpFleetCapacitySummary();
}

function updateCarpStreetZoneType(idx, val) {
  if (!State.carpConfig || !State.carpConfig.streets || !State.carpConfig.streets[idx]) return;
  const s = State.carpConfig.streets[idx];
  s.zone_type = val;
  const lengthM = getStreetLengthMeters(s);
  const rate = getActiveCarpFractionRate();
  const mult = getZoneTypeMultiplier(val);
  if (mult === 0 || !isStreetCollectible(s)) {
    s.demand_kg = 0;
  } else {
    s.demand_kg = Math.max(10, Math.round((lengthM * rate * mult) / 10.0) * 10.0);
  }
  const factor = (State.carpConfig.settings && State.carpConfig.settings.service_speed_factor)
    ? parseFloat(State.carpConfig.settings.service_speed_factor) : 1.8;
  const tCost = parseFloat(s.transit_cost) || Math.max(0.5, Math.round((lengthM / 100.0) * 100) / 100);
  s.service_cost = s.demand_kg > 0 ? Math.max(0.9, Math.round(tCost * factor * 100) / 100) : tCost;

  renderCarpTables();
  if (typeof renderCarpLeafletMap === 'function') {
    renderCarpLeafletMap(State.carpConfig, State.carpResult);
  }
  const label = val === 'res_high' ? 'Residenziale Alto Carico (+40%)' : (val === 'commercial' ? 'Commerciale (+20%)' : (val === 'transit' ? 'Solo Transito' : 'Standard'));
  showToast(`Via '${s.name}' impostata come '${label}': carico ricalcolato a ${s.demand_kg} kg.`);
}

function batchSetHighResidentialZone() {
  if (!State.carpConfig || !State.carpConfig.streets) return;
  let count = 0;
  const rate = getActiveCarpFractionRate();
  const factor = (State.carpConfig.settings && State.carpConfig.settings.service_speed_factor)
    ? parseFloat(State.carpConfig.settings.service_speed_factor) : 1.8;

  State.carpConfig.streets.forEach(s => {
    if (isStreetCollectible(s)) {
      s.zone_type = 'res_high';
      const lengthM = getStreetLengthMeters(s);
      s.demand_kg = Math.max(15, Math.round((lengthM * rate * 1.40) / 10.0) * 10.0);
      const tCost = parseFloat(s.transit_cost) || Math.max(0.5, Math.round((lengthM / 100.0) * 100) / 100);
      s.service_cost = Math.max(0.9, Math.round(tCost * factor * 100) / 100);
      count++;
    }
  });

  renderCarpTables();
  if (typeof renderCarpLeafletMap === 'function') {
    renderCarpLeafletMap(State.carpConfig, State.carpResult);
  }
  showToast(`🏘️ Assegnata tipologia 'Residenziale Alto Carico (+40%)' a ${count} vie.`);
}

function applyCarpDaysSplit(dayCount) {
  if (!State.carpConfig || !State.carpConfig.streets) return;
  const numDays = Math.max(1, Math.min(6, parseInt(dayCount) || 1));
  State.carpDaysCount = numDays;

  const streets = State.carpConfig.streets;
  const nodes = {};
  (State.carpConfig.nodes || []).forEach(n => { nodes[n.id] = n; });
  const dep = State.carpConfig.depot_info || {};
  const node0 = (State.carpConfig.nodes || [])[0] || {};
  const dLat = parseFloat(dep.exact_lat ?? node0.lat ?? 45.46);
  const dLon = parseFloat(dep.exact_lon ?? node0.lon ?? 9.19);

  const collectible = [];
  streets.forEach(s => {
    if (!isStreetCollectible(s)) {
      s.day = 'ALL';
      return;
    }
    let cLat = dLat, cLon = dLon;
    if (s.geometry && s.geometry.length > 0) {
      cLat = s.geometry.reduce((a, p) => a + p[0], 0) / s.geometry.length;
      cLon = s.geometry.reduce((a, p) => a + p[1], 0) / s.geometry.length;
    } else {
      const uNode = nodes[s.u];
      const vNode = nodes[s.v];
      if (uNode && vNode && uNode.lat != null && vNode.lat != null) {
        cLat = (parseFloat(uNode.lat) + parseFloat(vNode.lat)) / 2.0;
        cLon = (parseFloat(uNode.lon) + parseFloat(vNode.lon)) / 2.0;
      }
    }
    const angle = Math.atan2(cLat - dLat, cLon - dLon);
    collectible.push({ street: s, angle: angle });
  });

  if (numDays <= 1) {
    collectible.forEach(item => { item.street.day = 1; });
    State.carpActiveDayFilter = 'ALL';
  } else {
    collectible.sort((a, b) => a.angle - b.angle);
    const totalDem = collectible.reduce((acc, item) => acc + (parseFloat(item.street.demand_kg) || 0), 0);
    const targetPerDay = Math.max(100, totalDem / numDays);
    let currDay = 1;
    let currDayDem = 0;

    collectible.forEach((item, idx) => {
      item.street.day = currDay;
      currDayDem += parseFloat(item.street.demand_kg) || 0;
      const remainingStreets = collectible.length - (idx + 1);
      const remainingDays = numDays - currDay;
      if (currDay < numDays && currDayDem >= targetPerDay * 0.92 && remainingStreets >= remainingDays) {
        currDay += 1;
        currDayDem = 0;
      }
    });
    // Seleziona automaticamente il Giorno 1 per mostrare subito la prima zona giornaliera pronta da ottimizzare
    State.carpActiveDayFilter = 1;
  }

  // Sincronizza il selettore
  const sel = document.getElementById('carpSplitDaysSelect');
  if (sel) sel.value = String(numDays);

  renderCarpDaysTabBar();
  renderCarpTables();
  if (typeof renderCarpLeafletMap === 'function') {
    renderCarpLeafletMap(State.carpConfig, State.carpResult);
  }

  if (numDays > 1) {
    showToast(`📅 Territorio diviso in ${numDays} zone giornaliere di pari peso! Attiva ora: Zona Giorno 1 (premi "⚡ Risolvi" o cambia giorno).`, 4500);
  } else {
    showToast('📅 Ripristinata area intera in un unico giorno/turno di raccolta.');
  }
}

function renderCarpDaysTabBar() {
  const container = document.getElementById('carpDaysTabBar');
  const infoEl = document.getElementById('carpDaysSummaryInfo');
  if (!container) return;

  const numDays = State.carpDaysCount || 1;
  const activeDay = State.carpActiveDayFilter || 'ALL';
  const streets = (State.carpConfig && State.carpConfig.streets) || [];

  container.innerHTML = '';

  // Bottone "Tutti i Giorni"
  const totalStreets = streets.filter(s => isStreetCollectible(s)).length;
  const totalDem = streets.reduce((acc, s) => acc + (parseFloat(s.demand_kg) || 0), 0);
  const totalQt = (totalDem / 100.0).toFixed(1);

  const btnAll = document.createElement('button');
  btnAll.type = 'button';
  btnAll.className = 'btn btn-secondary btn-sm';
  btnAll.style.fontSize = '10.5px';
  btnAll.style.padding = '3px 8px';
  if (activeDay === 'ALL') {
    btnAll.style.background = 'rgba(56, 189, 248, 0.25)';
    btnAll.style.borderColor = '#38bdf8';
    btnAll.style.color = '#38bdf8';
    btnAll.style.fontWeight = '700';
  }
  btnAll.innerHTML = `🌐 Tutte (${totalStreets} vie &bull; ${totalQt} qt)`;
  btnAll.onclick = () => filterCarpByDay('ALL');
  container.appendChild(btnAll);

  if (numDays > 1) {
    for (let d = 1; d <= numDays; d++) {
      const dayStreets = streets.filter(s => s.day === d && isStreetCollectible(s));
      const dayDem = dayStreets.reduce((acc, s) => acc + (parseFloat(s.demand_kg) || 0), 0);
      const dayQt = (dayDem / 100.0).toFixed(1);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-secondary btn-sm';
      btn.style.fontSize = '10.5px';
      btn.style.padding = '3px 8px';
      if (activeDay === String(d) || activeDay === d) {
        btn.style.background = 'rgba(52, 211, 153, 0.25)';
        btn.style.borderColor = '#34d399';
        btn.style.color = '#34d399';
        btn.style.fontWeight = '700';
      }
      btn.innerHTML = `📅 Giorno ${d} (${dayStreets.length} vie &bull; ${dayQt} qt)`;
      btn.onclick = () => filterCarpByDay(d);
      container.appendChild(btn);
    }
  }

  if (infoEl) {
    if (activeDay === 'ALL') {
      if (numDays > 1) {
        infoEl.innerHTML = `Vista globale: <b>${totalStreets} vie (${totalQt} qt)</b> divise su <b>${numDays} zone</b>. 👉 Clicca su <b>📅 Giorno 1..${numDays}</b> qui sopra se vuoi calcolare i camion di una singola giornata!`;
      } else {
        infoEl.innerHTML = `Copertura in turno unico: <b>${totalStreets} tratte attive</b> per un carico complessivo di <b>${totalQt} qt</b>.`;
      }
    } else {
      const dNum = parseInt(activeDay);
      const dayStreets = streets.filter(s => s.day === dNum && isStreetCollectible(s));
      const dayDem = dayStreets.reduce((acc, s) => acc + (parseFloat(s.demand_kg) || 0), 0);
      const dayQt = (dayDem / 100.0).toFixed(1);
      infoEl.innerHTML = `✅ Zona attiva: <b style="color:#34d399;">Giorno ${dNum} di ${numDays}</b> (<b>${dayStreets.length} vie</b> &bull; <b style="color:#34d399;">${dayQt} qt</b>). Premendo <b>"⚡ Risolvi"</b> il solutore calcolerà i giri solo per il Giorno ${dNum}.`;
    }
  }
}

function filterCarpByDay(day) {
  State.carpActiveDayFilter = day;
  renderCarpDaysTabBar();
  renderCarpTables();
  if (typeof renderCarpLeafletMap === 'function') {
    renderCarpLeafletMap(State.carpConfig, State.carpResult);
  }
  const label = day === 'ALL' ? 'Tutti i Giorni' : `Giorno ${day}`;
  showToast(`Filtro applicato: visualizzazione '${label}'.`);
}

function updateCarpFleetCapacitySummary() {
  const sumEl = document.getElementById('carpFleetCapacitySummary');
  if (!sumEl || !State.carpConfig) return;

  const activeFilter = State.carpActiveDayFilter;
  const streets = State.carpConfig.streets || [];
  const relevantStreets = (activeFilter && activeFilter !== 'ALL')
    ? streets.filter(s => s.day == activeFilter || s.day === 'ALL')
    : streets;

  const totalDemand = relevantStreets.reduce((acc, s) => acc + (parseFloat(s.demand_kg) || 0), 0);
  const totalCapacity = (State.carpConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity_kg) || 0), 0);
  const dayLabel = (activeFilter && activeFilter !== 'ALL') ? ` (Giorno ${activeFilter})` : '';

  const totalCapQt = (totalCapacity / 100.0).toFixed(1);
  const totalDemQt = (totalDemand / 100.0).toFixed(1);

  if (totalCapacity < totalDemand) {
    const missing = totalDemand - totalCapacity;
    const missingQt = (missing / 100.0).toFixed(1);
    sumEl.style.background = 'rgba(239, 68, 68, 0.15)';
    sumEl.style.borderColor = 'rgba(239, 68, 68, 0.4)';
    sumEl.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 8px;">
        <div>
          <span style="color: #f87171; font-weight: 700;">⚠️ Portata Flotta Insufficiente per quest'area!</span> 
          Portata totale: <b>${totalCapQt} qt</b> &lt; Rifiuti stimati: <b>${totalDemQt} qt</b> (Mancano ${missingQt} qt).
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button class="btn btn-sm btn-primary" onclick="autoScaleCarpFleet()" style="font-size: 11.5px; padding: 4px 10px;">
            ⚡ Adatta Flotta Automaticamente
          </button>
          <button class="btn btn-sm btn-secondary" onclick="cropCarpSectorByCurrentCapacity()" style="font-size: 11.5px; padding: 4px 10px;">
            ✂️ Riduci Area alla Capacità Flotta Attuale
          </button>
        </div>
      </div>
    `;
  } else {
    const marginPct = totalDemand > 0 ? (((totalCapacity / totalDemand) - 1) * 100).toFixed(0) : 0;
    sumEl.style.background = 'rgba(16, 185, 129, 0.1)';
    sumEl.style.borderColor = 'rgba(16, 185, 129, 0.3)';
    sumEl.innerHTML = `
      <span style="color: #34d399; font-weight: 700;">✅ Flotta Idonea:</span> 
      Portata Flotta <b>${totalCapQt} qt</b> per <b>${totalDemQt} qt</b> di rifiuti stimati (Margine sicurezza: +${marginPct}%).
    `;
  }
}

function updateCarpDepot(field, val) {
  if (!State.carpConfig) return;
  if (!State.carpConfig.depot) State.carpConfig.depot = {};
  if (!State.carpConfig.depot_info) State.carpConfig.depot_info = {};
  const node0 = (State.carpConfig.nodes || []).find(n => n.id === 0);
  if (field === 'lat' || field === 'lon') {
    const num = parseFloat(val);
    const cleanNum = isNaN(num) ? null : num;
    State.carpConfig.depot[field] = cleanNum;
    if (field === 'lat') {
      State.carpConfig.depot_info.exact_lat = cleanNum;
      if (node0 && cleanNum !== null) node0.lat = cleanNum;
    } else {
      State.carpConfig.depot_info.exact_lon = cleanNum;
      if (node0 && cleanNum !== null) node0.lon = cleanNum;
    }
  } else {
    State.carpConfig.depot[field] = val;
    if (field === 'name') {
      State.carpConfig.depot_info.address = val;
      if (node0 && val) node0.name = val;
    }
  }
}

function filterCarpStreets(query) {
  const q = (query || '').toLowerCase().trim();
  const rows = document.querySelectorAll('.carp-street-row');
  rows.forEach(r => {
    const name = r.dataset.name || '';
    const nodes = r.dataset.nodes || '';
    if (!q || name.includes(q) || nodes.includes(q)) {
      r.style.display = '';
    } else {
      r.style.display = 'none';
    }
  });
}

// ------------------------------------------
// GESTIONE FLOTTA CARP: MULTI-SELEZIONE & MODIFICA IN BLOCCO
// ------------------------------------------

function getSelectedCarpVehicleIndices() {
  const checkboxes = document.querySelectorAll('.chk-carp-veh:checked');
  const indices = [];
  checkboxes.forEach(cb => {
    const idx = parseInt(cb.dataset.idx);
    if (!isNaN(idx)) indices.push(idx);
  });
  return indices;
}

function updateCarpVehSelectionUI() {
  const selected = getSelectedCarpVehicleIndices();
  const bar = document.getElementById('carpVehBatchBar');
  const badge = document.getElementById('carpVehSelectedCountBadge');
  const selectAllCb = document.getElementById('chkCarpSelectAllVeh');

  const total = (State.carpConfig && State.carpConfig.vehicles) ? State.carpConfig.vehicles.length : 0;
  if (selectAllCb) {
    selectAllCb.checked = (total > 0 && selected.length === total);
    selectAllCb.indeterminate = (selected.length > 0 && selected.length < total);
  }

  if (bar) {
    if (selected.length > 0) {
      bar.style.display = 'flex';
      if (badge) badge.innerText = `${selected.length} / ${total} mezzi selezionati`;
    } else {
      bar.style.display = 'none';
    }
  }
}

function toggleCarpSelectAllVehicles(isChecked) {
  const checkboxes = document.querySelectorAll('.chk-carp-veh');
  checkboxes.forEach(cb => { cb.checked = isChecked; });
  updateCarpVehSelectionUI();
}

function deleteSelectedCarpVehicles() {
  const indices = getSelectedCarpVehicleIndices();
  if (indices.length === 0) return;
  if (!State.carpConfig || !State.carpConfig.vehicles) return;

  if (indices.length >= State.carpConfig.vehicles.length) {
    alert("È necessario mantenere almeno un veicolo nella flotta di raccolta.");
    return;
  }

  if (!confirm(`Sei sicuro di voler eliminare ${indices.length} compattatori selezionati dalla flotta?`)) {
    return;
  }

  indices.sort((a, b) => b - a);
  indices.forEach(idx => {
    State.carpConfig.vehicles.splice(idx, 1);
  });

  renderCarpTables();
  showToast(`🗑️ ${indices.length} compattatori rimossi dalla flotta.`);
}

function batchSetCarpVehCrew(crewNum) {
  const indices = getSelectedCarpVehicleIndices();
  if (indices.length === 0) {
    showToast('Spunta almeno un mezzo per impostare gli operatori.');
    return;
  }
  if (!State.carpConfig || !State.carpConfig.vehicles) return;

  indices.forEach(idx => {
    const v = State.carpConfig.vehicles[idx];
    if (v) {
      v.crew_size = crewNum;
      const dRate = parseFloat(v.driver_rate !== undefined ? v.driver_rate : 22.0);
      const vDaily = parseFloat(v.vehicle_daily !== undefined ? v.vehicle_daily : 40.0);
      v.fixed_cost = Math.round((dRate * crewNum * 5.0 + vDaily) * 100) / 100;
    }
  });

  renderCarpTables();
  showToast(`👥 Impostati ${crewNum} operatori su ${indices.length} mezzi selezionati.`);
}

function batchSetCarpVehCapacity(capQt) {
  const indices = getSelectedCarpVehicleIndices();
  if (indices.length === 0) {
    showToast('Spunta almeno un mezzo per impostare la portata.');
    return;
  }
  if (!State.carpConfig || !State.carpConfig.vehicles) return;

  indices.forEach(idx => {
    const v = State.carpConfig.vehicles[idx];
    if (v) {
      v.capacity_kg = capQt * 100.0;
    }
  });

  renderCarpTables();
  showToast(`⚡ Impostata portata ${capQt} qt su ${indices.length} mezzi selezionati.`);
}

function openCarpVehBatchEditModal() {
  const indices = getSelectedCarpVehicleIndices();
  if (indices.length === 0) {
    showToast('Spunta almeno un mezzo per procedere alla modifica.');
    return;
  }
  const modal = document.getElementById('modalCarpVehBatchEdit');
  const sub = document.getElementById('carpVehBatchModalSubtitle');
  if (sub) {
    sub.innerText = `Stai modificando contemporaneamente ${indices.length} compattatori selezionati:`;
  }
  if (modal) modal.style.display = 'flex';
}

function closeCarpVehBatchEditModal() {
  const modal = document.getElementById('modalCarpVehBatchEdit');
  if (modal) modal.style.display = 'none';
}

function applyCarpVehBatchEdit() {
  const indices = getSelectedCarpVehicleIndices();
  if (indices.length === 0 || !State.carpConfig || !State.carpConfig.vehicles) {
    closeCarpVehBatchEditModal();
    return;
  }

  const applyCap = document.getElementById('chkBatchApplyCap')?.checked;
  const applyCrew = document.getElementById('chkBatchApplyCrew')?.checked;
  const applyDriverRate = document.getElementById('chkBatchApplyDriverRate')?.checked;
  const applyDaily = document.getElementById('chkBatchApplyDaily')?.checked;
  const applyCostKm = document.getElementById('chkBatchApplyCostKm')?.checked;

  const capQt = parseFloat(document.getElementById('inpBatchVehCap')?.value) || 45.0;
  const crew = parseInt(document.getElementById('selBatchVehCrew')?.value) || 1;
  const driverRate = parseFloat(document.getElementById('inpBatchVehDriverRate')?.value) || 22.0;
  const daily = parseFloat(document.getElementById('inpBatchVehDaily')?.value) || 40.0;
  const costKm = parseFloat(document.getElementById('inpBatchVehCostKm')?.value) || 1.20;

  indices.forEach(idx => {
    const v = State.carpConfig.vehicles[idx];
    if (!v) return;
    if (applyCap) v.capacity_kg = capQt * 100.0;
    if (applyCrew) v.crew_size = crew;
    if (applyDriverRate) v.driver_rate = driverRate;
    if (applyDaily) v.vehicle_daily = daily;
    if (applyCostKm) v.cost_per_km = costKm;

    const curCrew = parseInt(v.crew_size || 1);
    const curRate = parseFloat(v.driver_rate !== undefined ? v.driver_rate : 22.0);
    const curDaily = parseFloat(v.vehicle_daily !== undefined ? v.vehicle_daily : 40.0);
    v.fixed_cost = Math.round((curRate * curCrew * 5.0 + curDaily) * 100) / 100;
  });

  closeCarpVehBatchEditModal();
  renderCarpTables();
  showToast(`✅ Parametri aggiornati con successo su ${indices.length} compattatori.`);
}

function addCarpVehicleRow() {
  if (!State.carpConfig) return;
  if (!State.carpConfig.vehicles) State.carpConfig.vehicles = [];
  const nextNum = State.carpConfig.vehicles.length + 1;
  State.carpConfig.vehicles.push({
    name: `Compattatore_${nextNum}`,
    capacity_kg: 4500,
    crew_size: 1,
    driver_rate: 22.0,
    vehicle_daily: 40.0,
    fixed_cost: 150.0,
    cost_per_km: 1.20,
    description: `Compattatore RSU #${nextNum}`
  });
  renderCarpTables();
  showToast(`Compattatore_${nextNum} aggiunto alla flotta.`);
}

function removeCarpVehicle(idx) {
  if (!State.carpConfig || !State.carpConfig.vehicles) return;
  if (State.carpConfig.vehicles.length <= 1) {
    alert("È necessario mantenere almeno un veicolo nella flotta di raccolta.");
    return;
  }
  const name = State.carpConfig.vehicles[idx].name;
  if (confirm(`Rimuovere '${name}' dalla flotta?`)) {
    State.carpConfig.vehicles.splice(idx, 1);
    renderCarpTables();
    showToast(`${name} rimosso.`);
  }
}

function updateCarpVehicleCapacity(idx, val) {
  if (!State.carpConfig || !State.carpConfig.vehicles[idx]) return;
  const qt = parseFloat(val) || 45.0;
  State.carpConfig.vehicles[idx].capacity_kg = qt * 100.0;
  updateCarpFleetCapacitySummary();
}

function updateCarpVehicleCrew(idx, val) {
  if (!State.carpConfig || !State.carpConfig.vehicles[idx]) return;
  const v = State.carpConfig.vehicles[idx];
  v.crew_size = parseInt(val) || 1;
  const dRate = parseFloat(v.driver_rate !== undefined ? v.driver_rate : 22.0);
  const vDaily = parseFloat(v.vehicle_daily !== undefined ? v.vehicle_daily : 40.0);
  v.fixed_cost = Math.round((dRate * v.crew_size * 5.0 + vDaily) * 100) / 100;
  renderCarpTables();
}

function updateCarpVehicleField(idx, field, val) {
  if (!State.carpConfig || !State.carpConfig.vehicles[idx]) return;
  const v = State.carpConfig.vehicles[idx];
  v[field] = parseFloat(val) || 0.0;
  if (field === 'driver_rate' || field === 'vehicle_daily') {
    const dRate = parseFloat(v.driver_rate !== undefined ? v.driver_rate : 22.0);
    const vDaily = parseFloat(v.vehicle_daily !== undefined ? v.vehicle_daily : 40.0);
    const crew = parseInt(v.crew_size || 1);
    v.fixed_cost = Math.round((dRate * crew * 5.0 + vDaily) * 100) / 100;
  }
  updateCarpFleetCapacitySummary();
  if (field === 'driver_rate' || field === 'vehicle_daily') {
    renderCarpTables();
  }
}

function updateCarpStreetDemand(idx, val) {
  if (!State.carpConfig || !State.carpConfig.streets || !State.carpConfig.streets[idx]) return;
  const qt = parseFloat(val) || 0;
  State.carpConfig.streets[idx].demand_kg = Math.round(qt * 100.0 * 10) / 10;
  State.carpConfig.streets[idx].manual_override = true;
  updateCarpFleetCapacitySummary();
  renderCarpTables();
}

function updateCarpStreetTransit(idx, val) {
  const t = parseFloat(val) || 1.0;
  State.carpConfig.streets[idx].transit_cost = t;
  const factor = (State.carpConfig.settings && State.carpConfig.settings.service_speed_factor) ? parseFloat(State.carpConfig.settings.service_speed_factor) : 1.8;
  State.carpConfig.streets[idx].service_cost = (State.carpConfig.streets[idx].demand_kg > 0) ? Math.round(t * factor * 100) / 100 : t;
  State.carpConfig.streets[idx].length_m = Math.round(t * 100);
}

function autoScaleCarpFleet(andSolve = false) {
  if (!State.carpConfig) return;
  const totalDemand = (State.carpConfig.streets || []).reduce((acc, s) => acc + (parseFloat(s.demand_kg) || 0), 0);
  const totalCapacity = (State.carpConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity_kg) || 0), 0);
  const missing = Math.max(0, (totalDemand * 1.20) - totalCapacity);
  const stdCap = 4500;
  const numToAdd = Math.max(1, Math.ceil(missing / stdCap));

  for (let i = 0; i < numToAdd; i++) {
    const nextNum = (State.carpConfig.vehicles || []).length + 1;
    State.carpConfig.vehicles.push({
      name: `Compattatore_${nextNum}`,
      capacity_kg: stdCap,
      fixed_cost: 100.0,
      description: `Compattatore RSU #${nextNum} (Auto-scale)`
    });
  }
  renderCarpTables();
  showToast(`Flotta aumentata automaticamente di ${numToAdd} compattatori per coprire l'intera area!`);
  if (andSolve) {
    solveCarp();
  }
}

async function cropCarpSectorByCurrentCapacity(andSolve = false) {
  if (!State.carpConfig) return;
  const totalCapacity = (State.carpConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity_kg) || 0), 0);
  showToast('Riduzione area in corso per la capacità attuale dei mezzi...');
  try {
    const res = await fetch('/api/crop_sector_by_capacity', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target_capacity_kg: totalCapacity })
    });
    const data = await res.json();
    if (data.success) {
      State.carpConfig = data.config;
      renderCarpTables();
      showToast(`Area ridotta con successo attorno al deposito per i mezzi attuali (${totalCapacity.toLocaleString()} kg).`);
      if (andSolve) {
        solveCarp();
      }
    } else {
      if (typeof showErrorModal === 'function') {
        showErrorModal('Errore Riduzione Area', 'Non è stato possibile ridurre il settore attorno al deposito.', data.error || 'Dati non validi');
      } else {
        alert('Errore riduzione area: ' + (data.error || 'Dati non validi'));
      }
    }
  } catch (e) {
    if (typeof showErrorModal === 'function') {
      showErrorModal('Errore Comunicazione Server', 'Impossibile completare la richiesta di riduzione area.', e.toString());
    } else {
      alert('Errore comunicazione server: ' + e);
    }
  }
}

async function applyCarpSectorSize(val) {
  if (val === 'keep') return;
  const maxS = parseInt(val);
  showToast('Partizionamento settore stradale in corso...');
  try {
    const res = await fetch('/api/filter_sector', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ max_streets: maxS })
    });
    const data = await res.json();
    if (data.success) {
      State.carpConfig = data.config;
      renderCarpTables();
      
      const totalDemand = (State.carpConfig.streets || []).reduce((acc, s) => acc + (parseFloat(s.demand_kg) || 0), 0);
      const totalCapacity = (State.carpConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity_kg) || 0), 0);
      
      if (totalCapacity < totalDemand) {
        autoScaleCarpFleet();
      } else {
        showToast(`Settore aggiornato: ${State.carpConfig.streets.length} tratte viarie.`);
      }
    } else {
      if (typeof showErrorModal === 'function') {
        showErrorModal('Errore Filtro Settore', 'Non è stato possibile estrarre il settore operativo.', data.error || 'Dati non validi');
      } else {
        alert('Errore filtro settore: ' + (data.error || 'Dati non validi'));
      }
    }
  } catch (e) {
    if (typeof showErrorModal === 'function') {
      showErrorModal('Errore Richiesta Settore', 'Si è verificato un errore durante l\'estrazione del settore viario.', e.toString());
    } else {
      alert('Errore richiesta settore: ' + e);
    }
  }
}

async function solveCarp() {
  if (!State.carpConfig || !State.carpConfig.streets || State.carpConfig.streets.length === 0) {
    showToast('⚠️ Nessuna tratta stradale presente. Importa prima la rete da OpenStreetMap!');
    return;
  }

  const btn = document.getElementById('btnSolveCarp');
  if (btn) {
    btn.innerText = '⏳ Risoluzione MILP...';
    btn.disabled = true;
  }
  showToast('Risoluzione CARP (Single-Commodity Flow)...');

  try {
    let cfgToSolve = State.carpConfig;
    if (State.carpActiveDayFilter && State.carpActiveDayFilter !== 'ALL') {
      const dNum = parseInt(State.carpActiveDayFilter);
      const filtered = (State.carpConfig.streets || []).filter(s => s.day == dNum || s.day === 'ALL' || !isStreetCollectible(s));
      cfgToSolve = Object.assign({}, State.carpConfig, { streets: filtered });
    }

    const totalDemand = (cfgToSolve.streets || []).reduce((acc, s) => acc + (parseFloat(s.demand_kg) || 0), 0);
    const totalCapacity = (cfgToSolve.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity_kg) || 0), 0);

    if (totalCapacity < totalDemand) {
      showFleetShortageModal('carp', {
        modelName: 'CARP (Servizi Stradali & Rifiuti)',
        totalDemand: totalDemand,
        totalCapacity: totalCapacity,
        numVehicles: (cfgToSolve.vehicles || []).length,
        avgVehCap: 4500,
        onAutoScale: autoScaleCarpFleet,
        onCrop: cropCarpSectorByCurrentCapacity
      });
      return;
    }

    const res = await fetch('/api/solve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cfgToSolve)
    });
    const data = await res.json();
    if (!res.ok || data.success === false) {
      throw new Error(data.error || `Errore HTTP ${res.status}: Impossibile risolvere CARP o generare mappa`);
    }
    State.carpResult = data;

    if (!data.is_optimal || data.status === 'Infeasible') {
      if (document.getElementById('carpStatus')) {
        document.getElementById('carpStatus').innerText = data.status || 'Infeasible';
        document.getElementById('carpStatus').className = 'kpi-val red';
      }
      showFleetShortageModal('carp', {
        modelName: 'CARP (Servizi Stradali & Rifiuti)',
        totalDemand: totalDemand,
        totalCapacity: totalCapacity,
        numVehicles: (cfgToSolve.vehicles || []).length,
        avgVehCap: 4500,
        onAutoScale: autoScaleCarpFleet,
        onCrop: cropCarpSectorByCurrentCapacity
      });
      return;
    }

    const solvedKg = data.total_demand_kg || 0;
    const solvedQt = (solvedKg / 100.0).toFixed(1);
    document.getElementById('carpStatus').innerText = data.status;
    document.getElementById('carpCost').innerText = data.objective_value ? `${data.objective_value.toFixed(2)} €` : 'N/D';
    document.getElementById('carpDemand').innerText = `${solvedQt} qt`;

    // Calcolo KPI aggiuntivi Layout 1 (Compattatori Attivi, Saturazione Media, Rete & Efficienza)
    const vEntries = Object.entries(data.vehicles || {});
    const usedVehicles = vEntries.filter(([_, v]) => v.used);
    const usedCount = usedVehicles.length;
    const totalVehCount = vEntries.length || (cfgToSolve.vehicles || []).length;
    const activeVehKpi = document.getElementById('carpActiveVehiclesKpi');
    if (activeVehKpi) {
      activeVehKpi.innerText = `${usedCount} / ${totalVehCount} Mezzi`;
    }

    const avgSatKpi = document.getElementById('carpAvgSaturationKpi');
    if (avgSatKpi) {
      const totalUsedCap = usedVehicles.reduce((acc, [_, v]) => acc + (parseFloat(v.capacity) || 4500), 0);
      const totalUsedCol = usedVehicles.reduce((acc, [_, v]) => acc + (parseFloat(v.total_collected) || 0), 0);
      const avgSat = totalUsedCap > 0 ? ((totalUsedCol / totalUsedCap) * 100.0).toFixed(1) : '0.0';
      avgSatKpi.innerText = `${avgSat}%`;
    }

    const netStats = getCarpActiveNetworkStats();
    const netKpi = document.getElementById('carpNetworkKpi');
    if (netKpi) {
      netKpi.innerHTML = `${netStats.totalKm.toFixed(1)} km <span style="font-size:11.5px; color:#34d399; font-weight:600;">(${netStats.activeCount} vie)</span>`;
    }

    // CALCOLO DEI DUE NUOVI KPI RICHIESTI (PUNTO 4):
    // 1. Carico di lavoro (qt/km per mezzo e per operatore)
    // 2. Tempo totale di lavoro (limite normativo 5 ore = 300 min)
    let totalActiveDistKm = 0;
    let totalActiveQt = 0;
    let maxDurMin = 0;

    usedVehicles.forEach(([vName, v]) => {
      const moves = v.movements || [];
      const servCost = moves.filter(m => m.type === 'SERVIZIO').reduce((a, m) => a + (parseFloat(m.cost) || 0), 0);
      const transCost = moves.filter(m => m.type === 'TRANSITO').reduce((a, m) => a + (parseFloat(m.cost) || 0), 0);
      const distKm = v.distance_km || Math.max(0.1, Math.round(((servCost / 1.8 * 0.1) + (transCost * 0.1)) * 100) / 100);
      const loadKg = parseFloat(v.total_collected) || 0;
      const loadQt = loadKg / 100.0;
      const crewSize = parseInt(v.crew_size || 1);
      v.distance_km = distKm;
      v.workload_qt_per_km = Math.round((loadQt / Math.max(0.1, distKm)) * 100) / 100;
      v.workload_qt_per_km_person = Math.round((v.workload_qt_per_km / Math.max(1, crewSize)) * 100) / 100;
      v.crew_size = crewSize;
      const dMin = parseFloat(v.shift_duration_min) || 0;
      v.is_compliant_5h = (dMin <= 300.0);

      totalActiveDistKm += distKm;
      totalActiveQt += loadQt;
      if (dMin > maxDurMin) maxDurMin = dMin;
    });

    const avgWorkload = totalActiveDistKm > 0 ? (totalActiveQt / totalActiveDistKm).toFixed(2) : '0.00';
    const avgWorkloadPerson = totalActiveDistKm > 0 ? (totalActiveQt / totalActiveDistKm / 1.0).toFixed(2) : '0.00';

    const kpiWorkload = document.getElementById('carpWorkloadKpi');
    const kpiWorkloadSub = document.getElementById('carpWorkloadPersonSub');
    if (kpiWorkload) {
      kpiWorkload.innerText = `${avgWorkload} qt/km`;
    }
    if (kpiWorkloadSub) {
      kpiWorkloadSub.innerText = `Per operatore: ~${avgWorkloadPerson} qt/km`;
    }

    const kpiWorkTime = document.getElementById('carpWorkTimeKpi');
    const kpiWorkTimeSub = document.getElementById('carpWorkTimeStatusSub');
    if (kpiWorkTime) {
      const maxHours = Math.floor(maxDurMin / 60);
      const maxMins = Math.round(maxDurMin % 60);
      const durStr = `${maxHours}h ${String(maxMins).padStart(2, '0')}m`;
      kpiWorkTime.innerText = `${durStr} / 5h 00m`;
      if (maxDurMin <= 300.0) {
        kpiWorkTime.className = 'kpi-val green';
        if (kpiWorkTimeSub) {
          kpiWorkTimeSub.innerText = `🟢 Limite 5h rispettato (Slack: +${Math.round(300 - maxDurMin)}m)`;
          kpiWorkTimeSub.style.color = '#34d399';
        }
      } else {
        kpiWorkTime.className = 'kpi-val red';
        if (kpiWorkTimeSub) {
          kpiWorkTimeSub.innerText = `🔴 Supera il limite 5h di ${Math.round(maxDurMin - 300)}m (Non a norma!)`;
          kpiWorkTimeSub.style.color = '#f87171';
        }
      }
    }

    // Aggiorna ed evidenzia la Tabella Riassuntiva Merceologica del Comune
    renderCarpMunicipalitySummaryTable();
    const sumCard = document.getElementById('carpMunicipalitySummaryCard');
    if (sumCard) {
      sumCard.style.borderColor = '#34d399';
      sumCard.style.boxShadow = '0 0 18px rgba(52, 211, 153, 0.15)';
    }

    // Renderizza il Pannello Analisi Avanzata Ricerca Operativa
    renderCarpRoAnalytics(data);

    // Render report veicoli (Tabella Comparativa Flotta del Layout 2)
    renderCarpVehicleReport(data);

    // Aggiorna Mappa Stradale Interattiva con Frecce Direzionali e Tappe
    if (typeof renderCarpLeafletMap === 'function') {
      renderCarpLeafletMap(State.carpConfig, data);
    }
    showToast('CARP risolto: mappa GIS e report mezzi aggiornati!');
  } catch (e) {
    if (typeof showErrorModal === 'function') {
      showErrorModal('Errore Ottimizzazione CARP & Mappa GIS', 'Si è verificato un errore durante la risoluzione del modello matematico o la generazione della mappa Folium.', e.message || e.toString());
    } else {
      alert('Errore CARP: ' + e);
    }
  } finally {
    if (btn) {
      btn.innerText = '⚡ Risolvi & Aggiorna Mappa GIS';
      btn.disabled = false;
    }
  }
}

function toggleCarpVehicleMovesRow(rowId, btnEl) {
  const detailRow = document.getElementById(rowId);
  if (!detailRow) return;
  const isHidden = detailRow.style.display === 'none';
  detailRow.style.display = isHidden ? 'table-row' : 'none';
  if (btnEl) {
    const count = btnEl.dataset.count || '';
    btnEl.innerHTML = isHidden ? `🔼 Chiudi (${count})` : `🔍 Vedi ${count} Vie`;
  }
}

function getCarpCurrentCompactedDensityKgM3() {
  // Densità specifica nel cassone compattato in base alle frazioni selezionate (Knapsack Multidimensionale Cap. 4.1.1)
  const selected = (State.carpFractions || []).filter(f => f.selected);
  if (selected.length === 1) {
    const id = selected[0].id;
    if (id === 'plastica') return 135.0; // Multimateriale leggero: satura il volume molto prima del peso!
    if (id === 'carta') return 210.0;    // Carta e cartone
    if (id === 'secco') return 225.0;    // Secco residuo
    if (id === 'umido') return 440.0;    // Organico pesante: satura sempre il peso prima del volume
    if (id === 'vetro') return 480.0;    // Vetro pesante
  }
  return 265.0; // Media combinata
}

function renderCarpRoAnalytics(data) {
  const panel = document.getElementById('carpRoAnalyticsPanel');
  if (!panel) return;
  const ro = data.ro_analytics;
  if (!ro) {
    panel.style.display = 'none';
    return;
  }

  panel.style.display = 'block';
  const eq = ro.equity_minmax || {};
  const cpm = ro.cpm_slack || {};
  const bm = ro.bipartite_matching || {};
  const sens = ro.sensitivity || {};
  const densityKgM3 = getCarpCurrentCompactedDensityKgM3();
  const isLightFraction = densityKgM3 < 200;

  // Diagnosi dinamica sui dati calcolati per orientare l'utente nella scelta
  const gapVal = parseFloat(ro.optimality_gap_pct || 0);
  const dhPct = parseFloat(sens.deadhead_ratio_pct || 0);
  const equityVal = parseFloat(eq.equity_index_pct || 0);
  const savedDoubleTrip = parseInt(bm.vehicles_saved || 0);
  const savedPlus15 = parseInt(sens.plus_15pct_capacity_trucks_saved || 0);
  const minSlack = parseFloat(cpm.min_slack_min !== undefined ? cpm.min_slack_min : 60);

  const hintCard1 = (gapVal <= 8.0 && dhPct <= 22.0)
    ? `✅ <b>Qualità certificata:</b> il piano dista solo il <b>${gapVal}%</b> dal minimo teorico assoluto ($LB$). Puoi validare i fogli di marcia e portare direttamente il risparmio nel <b>Calcolatore ROI</b>.`
    : `🔎 <b>Proposta di affinamento:</b> l'incidenza dei transiti a vuoto è del <b>${dhPct}%</b> (Gap ${gapVal}%). Valuta di suddividere il territorio in zone più compatte (Passo 3B) o verificare sensi unici e vicoli ciechi sulla mappa.`;

  const hintCard2 = isLightFraction
    ? `📦 <b>Attenzione al Volume:</b> stai raccogliendo una frazione leggera (~${densityKgM3.toFixed(0)} kg/m³) che riempie i <b>m³ del cassone</b> prima dei quintali! Non proporre mezzi con più portata in peso, ma <b>vasche di maggiore cubatura o rapporto di compattazione 1:4</b>.`
    : (equityVal < 82.0
      ? `⚖️ <b>Riequilibrio Turni:</b> si rileva uno scarto tra equipaggi ($\\sigma = ${eq.std_saturation_pct || 0}\\%$). Valuta il modello <b>PCARP Settimanale (Modello 7)</b> o la divisione in più giorni per uniformare il carico sindacale.`
      : `✅ <b>Flotta ben bilanciata:</b> vincolo dominante sul <b>Peso (qt)</b> e ottimo indice di equità tra autisti (<b>${equityVal}%</b>).`);

  const hintCard3 = savedDoubleTrip > 0
    ? `🚀 <b>Proposta Strategica Forte:</b> accoppiando i giri brevi con uno scarico intermedio all'impianto risparmi <b>${savedDoubleTrip} compattatori fisici</b> (~<b>${(bm.annual_saved_eur || 0).toLocaleString()} €/anno</b>)! Apri il <b>Modello 9: CARPIF</b> qui sotto per progettare il doppio giro.`
    : `ℹ️ <b>Turno Singolo Ottimale:</b> la durata dei giri copre già l'intero turno lavorativo; non conviene introdurre doppi giri sullo stesso camion nello stesso turno.`;

  const hintCard4 = minSlack < 0
    ? `🔴 <b>Criticità Oraria (> 5h):</b> almeno un mezzo sfora il limite di 5h di raccolta attiva (${Math.abs(Math.round(minSlack))}m oltre soglia). Proponi <b>+1 compattatore</b>, equipaggio a <b>2 operatori</b> sulle tratte lente o la divisione area in più giorni.`
    : (savedPlus15 > 0
      ? `💡 <b>Leva Portata Flotta:</b> aumentando del +15% la capienza dei cassoni risparmieresti <b>${savedPlus15} mezzi (-${(sens.plus_15pct_capacity_eur_saved || 0).toFixed(0)} €/turno)</b> con margine orario sicuro (Slack min: +${Math.round(minSlack)}m).`
      : `🟢 <b>Margine Orario Sicuro:</b> tutti i mezzi rispettano il limite delle 5h (Slack minimo <b>+${Math.round(minSlack)} min</b> per imprevisti/traffico).`);

  let matchedPairsHtml = '';
  if (bm.matched_pairs && bm.matched_pairs.length > 0) {
    matchedPairsHtml = bm.matched_pairs.slice(0, 3).map(p => `
      <div style="font-size: 10.5px; padding: 3px 6px; background: rgba(2,6,23,0.55); border: 1px solid rgba(255,255,255,0.06); border-radius: 4px; display: flex; justify-content: space-between; margin-top: 3px;">
        <span>🚛 <b style="color:#34d399;">${p.physical_vehicle}</b>: 1° + 2° Giro (<span style="color:#38bdf8;">ex ${p.second_trip}</span>)</span>
        <span style="color:var(--text-secondary);"><b>${(p.total_daily_kg / 100.0).toFixed(1)} qt</b> tot | ⏱️ ${p.combined_duration_min}m</span>
      </div>
    `).join('');
  } else {
    matchedPairsHtml = `<div style="font-size:10.5px; color:var(--text-muted); margin-top:4px;">Tutti i giri saturano il turno singolo (nessun accoppiamento multi-corsa necessario).</div>`;
  }

  panel.innerHTML = `
    <div style="background: rgba(9, 15, 29, 0.94); border: 1.5px solid rgba(168, 85, 247, 0.4); border-radius: 10px; padding: 14px;">
      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 8px;">
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          <span class="carp-step-badge">PASSO 7</span>
          <h4 class="carp-step-title" style="font-size: 14px; margin: 0; display: flex; align-items: center; gap: 6px;">
            <span>📐</span> Analisi Avanzata di Ricerca Operativa &amp; Guida alle Scelte Strategiche
            <button type="button" class="help-faq-btn" onclick="openFaqHelpModal('ro-analytics-guide')" title="Guida completa ai concetti della Ricerca Operativa e come usarli per proporre migliorie">?</button>
          </h4>
        </div>
        <div style="display: flex; gap: 6px; flex-wrap: wrap;">
          <span class="code-tag" style="color: #34d399; font-size: 10px;">Lower Bound &amp; 2-Opt</span>
          <span class="code-tag" style="color: #fbbf24; font-size: 10px;">Min-Max &amp; Knapsack</span>
          <span class="code-tag" style="color: #c084fc; font-size: 10px;">Matching &amp; Prezzi Ombra</span>
        </div>
      </div>

      <div style="font-size: 11.5px; color: #cbd5e1; margin-bottom: 12px; line-height: 1.45; background: rgba(56, 189, 248, 0.07); border-radius: 6px; padding: 7px 10px;">
        📖 <b>Come leggere questa analisi:</b> ogni riquadro collega i numeri appena calcolati ai <b>principi della Ricerca Operativa</b> e ti indica <b>quale proposta migliorativa o quale modello successivo</b> presentare al Comune o alla Direzione Operativa.
      </div>

      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(270px, 1fr)); gap: 12px; margin-bottom: 14px;">
        <!-- CARD 1: Lower Bound & Ricerca Locale 2-Opt -->
        <div style="background: rgba(15, 23, 42, 0.78); border: 1px solid rgba(56, 189, 248, 0.28); border-radius: 8px; padding: 11px; display: flex; flex-direction: column; justify-content: space-between;">
          <div>
            <div style="font-size: 12px; font-weight: 700; color: #38bdf8; margin-bottom: 6px;">
              ① Lower Bound &amp; Ricerca Locale 2-Opt
            </div>
            <div style="font-size: 11.5px; color: var(--text-secondary); line-height: 1.5;">
              <div>Lower Bound Teorico ($LB$): <b style="color: #e2e8f0;">${(ro.lower_bound_total || 0).toFixed(2)} €</b> <small style="color:var(--text-muted);">(Serv: ${(ro.lb_service_cost||0).toFixed(0)}€ + Flotta: ${(ro.lb_fixed_cost||0).toFixed(0)}€ + Parità: ${(ro.lb_deadhead_cost||0).toFixed(0)}€)</small></div>
              <div>Greedy Base &rarr; 2-Opt: <span style="text-decoration: line-through; color: #94a3b8;">${(ro.baseline_greedy_cost || 0).toFixed(2)} €</span> &rarr; <b style="color: #34d399;">${(ro.optimized_cost || 0).toFixed(2)} €</b></div>
              <div>Risparmio 2-Opt: <b style="color: #34d399;">-${(ro.local_search_saved_eur || 0).toFixed(2)} € (-${ro.local_search_saved_pct || 0}%)</b> | Gap da $LB$: <b style="color: #fbbf24;">${ro.optimality_gap_pct || 0}%</b></div>
            </div>
            <div class="ro-dispensa-note">
              <b>Concetto:</b> il <i>Lower Bound</i> è la soglia minima insuperabile (rilassamento continuo + accoppiamento di parità sui nodi dispari del Postino Cinese). L'euristica <i>2-Opt + Programmazione Dinamica</i> elimina gli incroci e orienta il senso di marcia riducendo il <i>Gap</i> dall'ottimo teorico.
            </div>
          </div>
          <div class="ro-action-hint">${hintCard1}</div>
        </div>

        <!-- CARD 2: Equità Min-Max & Knapsack Peso/Volume -->
        <div style="background: rgba(15, 23, 42, 0.78); border: 1px solid rgba(52, 211, 153, 0.28); border-radius: 8px; padding: 11px; display: flex; flex-direction: column; justify-content: space-between;">
          <div>
            <div style="font-size: 12px; font-weight: 700; color: #34d399; margin-bottom: 6px;">
              ② Equità Flotta Min-Max &amp; Peso/Volume
            </div>
            <div style="font-size: 11.5px; color: var(--text-secondary); line-height: 1.5;">
              <div>Indice Equità tra Autisti: <b style="color: #34d399;">${eq.equity_index_pct || 0}%</b> <small style="color:var(--text-muted);">(scarto $\\sigma = ${eq.std_saturation_pct || 0}\\%$)</small></div>
              <div>Range Saturazione Flotta: <b>${eq.min_saturation_pct || 0}%</b> (min) &ndash; <b>${eq.max_saturation_pct || 0}%</b> (max)</div>
              <div>Densità Compattata: <b>~${densityKgM3.toFixed(0)} kg/m³</b> | Vincolo: <b style="color: ${isLightFraction ? '#f59e0b' : '#38bdf8'};">${isLightFraction ? '📦 VOLUME (m³)' : '⚖️ PESO (qt)'}</b></div>
            </div>
            <div class="ro-dispensa-note">
              <b>Concetto:</b> l'obiettivo <i>Min-Max</i> bilancia il carico massimo assegnato al singolo equipaggio evitando sperequazioni, mentre il modello <i>Knapsack Multidimensionale</i> individua se il compattatore si riempie prima per portata ponderale (qt) o per cubatura geometrica (m³).
            </div>
          </div>
          <div class="ro-action-hint" style="border-left-color: #34d399;">${hintCard2}</div>
        </div>

        <!-- CARD 3: Accoppiamento Bipartito Multi-Giro -->
        <div style="background: rgba(15, 23, 42, 0.78); border: 1px solid rgba(192, 132, 252, 0.32); border-radius: 8px; padding: 11px; display: flex; flex-direction: column; justify-content: space-between;">
          <div>
            <div style="font-size: 12px; font-weight: 700; color: #c084fc; margin-bottom: 6px;">
              ③ Doppio Giro con Matching Bipartito
            </div>
            <div style="font-size: 11.5px; color: var(--text-secondary); line-height: 1.5;">
              <div>Giri calcolati: <b>${bm.active_tours_count || 0}</b> &rarr; Camion fisici con scarico intermedio: <b style="color: #34d399;">${bm.physical_trucks_needed || 0} mezzi</b></div>
              <div>Mezzi risparmiabili: <b style="color: #fbbf24;">-${bm.vehicles_saved || 0} camion</b> (<b>-${(bm.fixed_cost_saved_eur || 0).toFixed(0)} €/turno</b> | <b>~${(bm.annual_saved_eur || 0).toLocaleString()} €/anno</b>)</div>
              ${matchedPairsHtml}
            </div>
            <div class="ro-dispensa-note">
              <b>Concetto:</b> tramite <i>Accoppiamento Massimo su Grafo Bipartito</i> $G=(A \\cup B, E)$, due giri brevi compatibili per orario e portata vengono concatenati sullo stesso automezzo fisico (1ª corsa + scarico TMB + 2ª corsa), tagliando i costi fissi d'investimento flotta.
            </div>
          </div>
          <div class="ro-action-hint" style="border-left-color: #c084fc;">${hintCard3}</div>
        </div>

        <!-- CARD 4: Prezzi Ombra, Sensibilità & CPM Slack Time -->
        <div style="background: rgba(15, 23, 42, 0.78); border: 1px solid rgba(251, 191, 36, 0.28); border-radius: 8px; padding: 11px; display: flex; flex-direction: column; justify-content: space-between;">
          <div>
            <div style="font-size: 12px; font-weight: 700; color: #fbbf24; margin-bottom: 6px;">
              ④ Prezzi Ombra $u_Q^*$ &amp; Margine Orario CPM
            </div>
            <div style="font-size: 11.5px; color: var(--text-secondary); line-height: 1.5;">
              <div>Costo Specifico: <b>${((sens.marginal_cost_per_ton_eur || 0) / 10.0).toFixed(2)} €/qt</b> (${(sens.marginal_cost_per_ton_eur || 0).toFixed(1)} €/t) | Transiti: <b>${sens.deadhead_ratio_pct || 0}%</b></div>
              <div>Prezzo Ombra Capacità ($u_Q^*$): <b style="color: #38bdf8;">${(sens.shadow_price_per_ton_capacity_eur || 0).toFixed(2)} € / ton portata</b></div>
              <div>What-If Portata <b>+15%</b>: <b style="color: #34d399;">-${sens.plus_15pct_capacity_trucks_saved || 0} mezzi (-${(sens.plus_15pct_capacity_eur_saved || 0).toFixed(1)} €/turno)</b></div>
              <div>Durata Media (CPM): <b>${cpm.avg_duration_min || 0} min</b> | Slack min su 5h: <b style="color: ${minSlack < 25 ? '#f87171' : '#34d399'};">${minSlack >= 0 ? '+' : ''}${Math.round(minSlack)} min</b></div>
            </div>
            <div class="ro-dispensa-note">
              <b>Concetto:</b> l'analisi di <i>Sensibilità Post-Ottimale</i> (Prezzo Ombra duale $u_Q^*$) stima il valore economico di un aumento di portata dei mezzi, mentre il <i>Metodo del Percorso Critico (CPM)</i> misura lo <i>Slack Time</i> (cuscinetto in minuti rispetto al limite normativo di 5h).
            </div>
          </div>
          <div class="ro-action-hint" style="border-left-color: #fbbf24;">${hintCard4}</div>
        </div>
      </div>

      <!-- BARRA AZIONI SUCCESSIVE: Quale ulteriore analisi / proposta portare? -->
      <div style="background: rgba(15, 23, 42, 0.9); border: 1px solid rgba(52, 211, 153, 0.3); border-radius: 8px; padding: 10px 12px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
        <div style="font-size: 11.5px; color: #e2e8f0;">
          <b style="color: #34d399;">🧭 Quale ulteriore analisi o proposta portare ora?</b>
          <span style="color: #94a3b8; display: block; font-size: 10.8px;">Approfondisci lo scenario nei modelli specialistici o genera la relazione di risparmio economico annuo:</span>
        </div>
        <div style="display: flex; gap: 7px; flex-wrap: wrap;">
          <button type="button" class="btn ${savedDoubleTrip > 0 ? 'btn-primary' : 'btn-secondary'} btn-sm" style="font-size: 11px; padding: 5px 10px;" onclick="switchMainTab('tab-carpif', null)" title="Simula più viaggi di scarico all'impianto TMB/Discarica per ridurre il numero di camion">
            ♻️ Scarichi Intermedi TMB (CARPIF)${savedDoubleTrip > 0 ? ' ★ Consigliato' : ''}
          </button>
          <button type="button" class="btn btn-secondary btn-sm" style="font-size: 11px; padding: 5px 10px;" onclick="switchMainTab('tab-pcarp', null)" title="Pianifica il calendario settimanale multi-frazione (Umido, Carta, Plastica, Vetro, Secco)">
            📅 Calendario Settimanale (PCARP)
          </button>
          <button type="button" class="btn btn-secondary btn-sm" style="font-size: 11px; padding: 5px 10px;" onclick="switchMainTab('tab-carptw', null)" title="Aggiungi fasce orarie tassative di accesso a ZTL, scuole e mercati">
            ⏱️ Vincoli ZTL &amp; Orari (CARPTW)
          </button>
          <button type="button" class="btn btn-blue btn-sm" style="font-size: 11px; padding: 5px 11px; font-weight: 700;" onclick="switchMainTab('tab-roi', null)" title="Quantifica il risparmio annuo in euro, carburante ed emissioni CO2 per la relazione tecnica">
            📊 Relazione Risparmio ROI ➔
          </button>
        </div>
      </div>
    </div>
  `;
}

function toggleCarpVehReportExpand() {
  State.carpReportExpanded = !State.carpReportExpanded;
  const wrap = document.getElementById('carpVehiclesScrollWrap');
  const btn = document.getElementById('btnToggleCarpReportScroll');
  if (wrap) {
    wrap.classList.toggle('expanded', !!State.carpReportExpanded);
  }
  if (btn) {
    btn.innerHTML = State.carpReportExpanded ? '↕️ Vista Compatta' : '↕️ Espandi Tutte le Righe';
  }
}

function toggleCarpVehReportCollapse() {
  const bodyWrap = document.getElementById('carpVehReportBodyWrap');
  const btn = document.getElementById('btnCollapseCarpReportBody');
  if (!bodyWrap) return;
  const isHidden = bodyWrap.style.display === 'none';
  bodyWrap.style.display = isHidden ? 'block' : 'none';
  if (btn) {
    btn.innerHTML = isHidden ? '🔼 Comprimi Sezione' : '🔽 Espandi Sezione';
  }
}

function renderCarpVehicleReport(data) {
  const container = document.getElementById('carpVehiclesReport');
  if (!container) return;
  container.innerHTML = '';

  renderCarpRoAnalytics(data);

  const carpVehicleColors = ['#1f77b4', '#2ca02c', '#d62728', '#9467bd', '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22', '#17becf'];
  const chkEl = document.getElementById('chkHideUnusedCarpVehicles');
  const hideUnused = chkEl ? chkEl.checked : true;
  const densityKgM3 = getCarpCurrentCompactedDensityKgM3();

  const streetNameMap = {};
  if (State.carpConfig && State.carpConfig.streets) {
    State.carpConfig.streets.forEach(s => {
      const k1 = `${s.u}-${s.v}`;
      const k2 = `${s.v}-${s.u}`;
      streetNameMap[k1] = s.name;
      streetNameMap[k2] = s.name;
    });
  }

  const vehiclesEntries = Object.entries(data.vehicles || {});
  const usedCount = vehiclesEntries.filter(([_, v]) => v.used).length;
  const unusedCount = vehiclesEntries.length - usedCount;

  const badgeReserve = document.getElementById('carpReserveHiddenBadge');
  if (badgeReserve) {
    badgeReserve.style.display = 'inline-block';
    if (hideUnused && unusedCount > 0) {
      badgeReserve.innerHTML = `<b style="color:#34d399;">${usedCount} attivi</b> &bull; ${unusedCount} riserve nascoste`;
    } else {
      badgeReserve.innerHTML = `<b style="color:#34d399;">${usedCount} attivi</b> su ${vehiclesEntries.length} mezzi`;
    }
  }

  if (vehiclesEntries.length === 0) {
    container.innerHTML = '<div style="color:var(--text-muted); font-size:12px;">Nessun dato veicolo disponibile.</div>';
    return;
  }

  const shownCount = hideUnused ? usedCount : vehiclesEntries.length;
  const btnScroll = document.getElementById('btnToggleCarpReportScroll');
  if (btnScroll) {
    btnScroll.style.display = shownCount > 4 ? 'inline-flex' : 'none';
    btnScroll.innerHTML = State.carpReportExpanded ? '↕️ Vista Compatta' : `↕️ Espandi Tutte (${shownCount})`;
  }

  const tableWrap = document.createElement('div');
  tableWrap.id = 'carpVehiclesScrollWrap';
  tableWrap.className = 'carp-compact-scroll' + (State.carpReportExpanded ? ' expanded' : '');

  let rowsHtml = '';
  vehiclesEntries.forEach(([vName, vInfo], idx) => {
    if (hideUnused && !vInfo.used) return;

    const color = vInfo.used ? carpVehicleColors[idx % carpVehicleColors.length] : '#64748b';
    const fixedCost = parseFloat(vInfo.fixed_cost) || 0;
    const movements = vInfo.movements || [];
    const opCost = movements.reduce((acc, m) => acc + (parseFloat(m.cost) || 0), 0);
    const totalCost = vInfo.used ? (fixedCost + opCost) : 0;
    const capacity = parseFloat(vInfo.capacity) || 4500;
    const collected = parseFloat(vInfo.total_collected) || 0;
    const collectedQt = (collected / 100.0).toFixed(1);
    const satPct = capacity > 0 ? ((collected / capacity) * 100).toFixed(1) : '0.0';

    // Calcolo Volume m3 e Vincolo Dominante (Knapsack Multidimensionale Cap. 4.1.1)
    const volCapM3 = vInfo.volume_capacity_m3 || Math.round((capacity / 250.0) * 10) / 10;
    const volUsedM3 = vInfo.used ? Math.round((collected / densityKgM3) * 10) / 10 : 0.0;
    const volSatPct = volCapM3 > 0 ? Math.min(130, Math.round((volUsedM3 / volCapM3) * 1000) / 10) : 0.0;
    const isVolBinding = volSatPct > parseFloat(satPct);

    // Calcolo km percorsi e carico di lavoro qt/km
    const serviceMoves = movements.filter(m => m.type === 'SERVIZIO');
    const transitMoves = movements.filter(m => m.type === 'TRANSITO');
    const servCostMove = serviceMoves.reduce((acc, m) => acc + (parseFloat(m.cost) || 0), 0);
    const transCostMove = transitMoves.reduce((acc, m) => acc + (parseFloat(m.cost) || 0), 0);
    const distKm = vInfo.distance_km || Math.max(0.1, Math.round(((servCostMove / 1.8 * 0.1) + (transCostMove * 0.1)) * 100) / 100);
    const crewSize = parseInt(vInfo.crew_size || 1);
    const workloadQtKm = vInfo.workload_qt_per_km !== undefined ? vInfo.workload_qt_per_km : Math.round((parseFloat(collectedQt) / Math.max(0.1, distKm)) * 100) / 100;
    const workloadPerson = vInfo.workload_qt_per_km_person !== undefined ? vInfo.workload_qt_per_km_person : Math.round((workloadQtKm / Math.max(1, crewSize)) * 100) / 100;
    vInfo.distance_km = distKm;
    vInfo.workload_qt_per_km = workloadQtKm;
    vInfo.workload_qt_per_km_person = workloadPerson;
    vInfo.crew_size = crewSize;

    // Calcolo Durata & Slack Time CPM con Limite 5 Ore = 300 min
    const durMin = vInfo.shift_duration_min || 0;
    const slackMin = vInfo.slack_min !== undefined ? vInfo.slack_min : (300 - durMin);
    const durHours = Math.floor(durMin / 60);
    const durRemMin = Math.round(durMin % 60);
    const durFormatted = vInfo.used ? `${durHours}h ${String(durRemMin).padStart(2, '0')}m` : '—';
    const isCompliant5h = durMin <= 300.0;
    const cpmStatus = vInfo.cpm_status || (isCompliant5h ? 'MARGINE_AMPIO' : 'SUPERAMENTO_5H');
    let cpmBadgeHtml = '<span style="color:var(--text-muted);">—</span>';
    if (vInfo.used) {
      if (!isCompliant5h || cpmStatus === 'SUPERAMENTO_5H') {
        cpmBadgeHtml = `<span style="color:#f87171; font-size:10px; font-weight:700;">🔴 +${Math.round(durMin - 300)}m</span>`;
      } else if (cpmStatus === 'CRITICO' || slackMin < 25) {
        cpmBadgeHtml = `<span style="color:#f87171; font-size:10px;" title="Margine ridotto">🔴 +${Math.round(slackMin)}m</span>`;
      } else if (cpmStatus === 'ATTENZIONE' || slackMin < 50) {
        cpmBadgeHtml = `<span style="color:#fbbf24; font-size:10px;">🟡 +${Math.round(slackMin)}m</span>`;
      } else {
        cpmBadgeHtml = `<span style="color:#34d399; font-size:10px;">🟢 +${Math.round(slackMin)}m</span>`;
      }
    }

    const transitCount = transitMoves.reduce((acc, m) => acc + (m.times || 1), 0);
    const detailRowId = `carpVehMoves_${idx}`;

    let movesHtml = '';
    if (vInfo.used) {
      movements.forEach((m, mIdx) => {
        const sName = streetNameMap[`${m.u}-${m.v}`] || `Tratta stradale`;
        const dirInfo = (typeof calculateMoveDirection === 'function') ? calculateMoveDirection(m.u, m.v) : { cardinal: 'Avanti ➔' };
        if (m.type === 'SERVIZIO') {
          movesHtml += `
            <div style="font-size: 11px; padding: 4px 7px; border-bottom: 1px solid rgba(255,255,255,0.05); display: flex; justify-content: space-between; align-items: center;">
              <span><b style="color: #34d399;">${mIdx + 1}. [RACCOLTA]</b> <b>${sName}</b> &bull; <span style="color:#38bdf8;">${dirInfo.cardinal}</span></span>
              <span style="color: var(--text-secondary);"><b style="color:#34d399;">${(m.demand_kg / 100.0).toFixed(1)} qt</b> | ${parseFloat(m.cost).toFixed(1)} €</span>
            </div>
          `;
        } else {
          movesHtml += `
            <div style="font-size: 11px; padding: 4px 7px; border-bottom: 1px solid rgba(255,255,255,0.05); display: flex; justify-content: space-between; align-items: center; color: var(--text-muted);">
              <span><b style="color: #fbbf24;">${mIdx + 1}. [TRANSITO]</b> ${sName} &bull; ${dirInfo.cardinal} ${m.times > 1 ? `(${m.times}x)` : ''}</span>
              <span>${parseFloat(m.cost).toFixed(1)} €</span>
            </div>
          `;
        }
      });
    }

    rowsHtml += `
      <tr style="${vInfo.used ? '' : 'opacity: 0.52;'}">
        <td>
          <div style="display: flex; align-items: center; gap: 6px; white-space: nowrap;">
            <span style="display: inline-block; width: 9px; height: 9px; border-radius: 50%; background: ${color};"></span>
            <b style="color: ${vInfo.used ? color : 'var(--text-muted)'}; font-size: 12px;">🚛 ${vName}</b>
          </div>
        </td>
        <td>
          <span class="code-tag" style="color: ${vInfo.used ? '#34d399' : '#94a3b8'}; border-color: ${vInfo.used ? 'rgba(52,211,153,0.35)' : 'rgba(148,163,184,0.25)'}; font-size: 9.5px; padding: 1px 5px;">
            ${vInfo.used ? 'ATTIVO' : 'RISERVA'}
          </span>
        </td>
        <td style="white-space: nowrap;">
          <b>${collectedQt}</b> <span style="color: var(--text-muted); font-size: 10.5px;">/ ${(capacity / 100.0).toFixed(0)} qt</span>
        </td>
        <td style="min-width: 110px;">
          <div style="display: flex; align-items: center; gap: 6px;">
            <div style="flex: 1; background: #17243c; height: 6px; border-radius: 3px; overflow: hidden;">
              <div style="background: ${color}; height: 100%; width: ${Math.min(parseFloat(satPct), 100)}%;"></div>
            </div>
            <b style="font-size: 11px; min-width: 36px; text-align: right;">${satPct}%</b>
          </div>
        </td>
        <td style="white-space: nowrap;">
          ${vInfo.used ? `
            <b style="color: #38bdf8;">${workloadQtKm.toFixed(2)}</b> <small style="color: var(--text-muted);">(${workloadPerson.toFixed(1)}/op)</small>
            <span class="code-tag" style="font-size: 9px; cursor: pointer; padding: 0 4px;" onclick="toggleCarpCrewSize('${vName}')" title="Clicca per cambiare tra 1 e 2 operatori">👥${crewSize}</span>
          ` : '<span style="color:var(--text-muted);">—</span>'}
        </td>
        <td style="white-space: nowrap;">
          ${vInfo.used ? `
            <b>${durFormatted}</b> ${cpmBadgeHtml}
          ` : '<span style="color:var(--text-muted);">—</span>'}
        </td>
        <td style="white-space: nowrap;">
          ${vInfo.used ? `
            <span>${volUsedM3.toFixed(1)}/${volCapM3.toFixed(0)} m³</span> <small style="color: ${isVolBinding ? '#f59e0b' : '#38bdf8'}; font-weight:700;">(${isVolBinding ? 'VOL' : 'PESO'})</small>
          ` : '<span style="color:var(--text-muted);">—</span>'}
        </td>
        <td style="white-space: nowrap;">
          <span style="color: #34d399; font-weight: 700;">${serviceMoves.length} vie</span> <span style="color: #94a3b8; font-size: 10.5px;">&bull; ${transitCount} tr. (${distKm.toFixed(1)} km)</span>
        </td>
        <td style="white-space: nowrap; color: var(--text-secondary);">
          ${vInfo.used ? `${fixedCost.toFixed(0)}+${opCost.toFixed(0)} €` : `<span style="color:#34d399;">-${fixedCost.toFixed(0)} €</span>`}
        </td>
        <td style="white-space: nowrap;">
          <b style="color: #38bdf8; font-size: 12px;">${totalCost.toFixed(1)} €</b>
        </td>
        <td style="text-align: center; white-space: nowrap;">
          ${vInfo.used ? `
            <div style="display: inline-flex; gap: 4px; align-items: center;">
              <button type="button" class="btn btn-primary btn-sm" style="font-size: 10.5px; padding: 2px 7px; background: rgba(56,189,248,0.2); border-color:#38bdf8; color:#38bdf8; font-weight:700;" onclick="openCarpDriverSheet('${vName}')" title="Apri Foglio di Viaggio stampabile per l'Autista">
                📋 Autista
              </button>
              <button type="button" class="btn btn-secondary btn-sm" data-count="${serviceMoves.length}" style="font-size: 10.5px; padding: 2px 6px;" onclick="toggleCarpVehicleMovesRow('${detailRowId}', this)" title="Mostra/nascondi l'elenco rapido delle tappe">
                🔍 Tappe
              </button>
            </div>
          ` : '<span style="color: var(--text-muted);">—</span>'}
        </td>
      </tr>
      ${vInfo.used ? `
      <tr id="${detailRowId}" style="display: none; background: rgba(2, 6, 23, 0.82);">
        <td colspan="11" style="padding: 8px 12px !important;">
          <div style="font-size: 11px; font-weight: 700; color: ${color}; margin-bottom: 5px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px;">
            <span>🗺️ Sequenza Tappe — ${vName} (${serviceMoves.length} vie servite, ${transitCount} transiti, ${distKm.toFixed(1)} km)</span>
            <span style="color: var(--text-muted); font-weight: 400;">Carico: <b>${collectedQt} qt</b> | Durata: <b>${durFormatted}</b></span>
          </div>
          <div style="max-height: 170px; overflow-y: auto; border: 1px solid var(--border-color); border-radius: 5px; background: rgba(9, 15, 29, 0.9); padding: 3px;">
            ${movesHtml}
          </div>
        </td>
      </tr>
      ` : ''}
    `;
  });

  tableWrap.innerHTML = `
    <table class="opt-table carp-compact-table" style="width: 100%;">
      <thead>
        <tr>
          <th>Mezzo</th>
          <th>Stato</th>
          <th>Carico (qt)</th>
          <th>Saturaz.</th>
          <th>qt/km (Op.)</th>
          <th>Durata / Slack</th>
          <th>Volume / Vinc.</th>
          <th>Percorso</th>
          <th>Fisso+Op.</th>
          <th>Totale</th>
          <th style="text-align: center;">Foglio Marcia</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
  `;

  container.appendChild(tableWrap);
}

function toggleCarpCrewSize(vName) {
  if (!State.carpResult || !State.carpResult.vehicles) return;
  const v = State.carpResult.vehicles[vName];
  if (!v) return;
  v.crew_size = (parseInt(v.crew_size || 1) === 2) ? 1 : 2;
  const loadQt = (parseFloat(v.total_collected) || 0) / 100.0;
  const distKm = v.distance_km || 1.0;
  v.workload_qt_per_km = Math.round((loadQt / Math.max(0.1, distKm)) * 100) / 100;
  v.workload_qt_per_km_person = Math.round((v.workload_qt_per_km / v.crew_size) * 100) / 100;
  renderCarpVehicleReport(State.carpResult);
  showToast(`Equipaggio compattatore '${vName}' impostato a ${v.crew_size} ${v.crew_size === 1 ? 'operatore' : 'operatori'}.`);
}

// ==========================================
// 6. MODELLO EV-VRP & WCVRPTW-IF (SCARICHI INTERMEDI & FLOTTE ELETTRICHE)
// ==========================================
async function loadEvConfig() {
  if (!State.evConfig) {
    try {
      const res = await fetch('/api/ev_vrp/config');
      if (res.ok) {
        State.evConfig = await res.json();
        if (State.evConfig && State.evConfig.vehicles) {
          State.evConfig.vehicles.forEach(v => {
            if (v.kwh_cost === undefined || v.kwh_cost === null) v.kwh_cost = State.evConfig.kwh_cost || 0.38;
            if (v.kwh_per_km === undefined || v.kwh_per_km === null) v.kwh_per_km = State.evConfig.kwh_per_km || 0.45;
          });
        }
      }
    } catch (e) {
      console.error('Errore caricamento EV-VRP:', e);
    }
  }
  if (!State.evConfig) {
    State.evConfig = {
      name: 'EV-VRP Flotta',
      depot: { name: 'Hub Flotta EV', lat: 45.4642, lon: 9.1900 },
      kwh_cost: 0.28,
      kwh_per_km: 0.35,
      customers: [],
      intermediate_facilities: [],
      vehicles: []
    };
  }
  if (!State.hasImportedConfigFile && typeof syncWizardFleetToModels === 'function') {
    syncWizardFleetToModels();
  }
  renderEvTables();
  renderLeafletRouteMap('evMap', 'ev', State.evConfig, State.evResult || null);
  drawEvCanvas('evCanvas', State.evConfig, State.evResult || null);
}

function renderEvTables() {
  if (!State.evConfig) return;

  // 0. Deposito EV
  const dep = State.evConfig.depot;
  const nameInp = document.getElementById('evDepotName');
  const latInp = document.getElementById('evDepotLat');
  const lonInp = document.getElementById('evDepotLon');
  if (nameInp) nameInp.value = (dep && dep.name) ? dep.name : '';
  if (latInp) latInp.value = (dep && dep.lat !== null && dep.lat !== undefined && !isNaN(dep.lat) && dep.lat !== '') ? dep.lat : '';
  if (lonInp) lonInp.value = (dep && dep.lon !== null && dep.lon !== undefined && !isNaN(dep.lon) && dep.lon !== '') ? dep.lon : '';

  // Conteggio Clienti
  const countEl = document.getElementById('evCustomerCount');
  const custs = State.evConfig.customers || [];
  if (countEl) {
    countEl.innerText = `${custs.length} clienti / punti`;
  }

  // Costo kWh e Consumo
  const kwhCostInp = document.getElementById('evKwhCost');
  if (kwhCostInp && State.evConfig.kwh_cost !== undefined) {
    kwhCostInp.value = State.evConfig.kwh_cost;
  }
  const kwhPerKmInp = document.getElementById('evKwhPerKm');
  if (kwhPerKmInp && State.evConfig.kwh_per_km !== undefined) {
    kwhPerKmInp.value = State.evConfig.kwh_per_km;
  }

  // 1. Tabella Clienti con Coordinate Modificabili
  const cBody = document.getElementById('evCustomersBody');
  if (cBody) {
    cBody.innerHTML = '';
    if (custs.length === 0) {
      cBody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 18px;">Nessun cliente presente. Clicca su <b>+ Nuovo Cliente</b> per inserire destinazioni.</td></tr>';
    } else {
      custs.forEach((c, idx) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>
            <input type="text" class="cell-inp" style="width: 100%; font-weight: 600;" value="${c.name || ''}"
              onchange="updateEvCustomerField(${idx}, 'name', this.value)">
          </td>
          <td>
            <input type="number" step="0.0001" class="cell-inp" style="width: 78px;" value="${c.lat != null ? c.lat : ''}"
              onchange="updateEvCustomerCoord(${idx}, 'lat', this.value)">
          </td>
          <td>
            <input type="number" step="0.0001" class="cell-inp" style="width: 78px;" value="${c.lon != null ? c.lon : ''}"
              onchange="updateEvCustomerCoord(${idx}, 'lon', this.value)">
          </td>
          <td>
            <input type="number" class="cell-inp" style="width: 80px;" min="10" step="50" value="${c.demand || ''}"
              onchange="updateEvCustomerDemand(${idx}, this.value)">
          </td>
          <td style="text-align: center;">
            <button class="btn-danger-outline" title="Rimuovi cliente" onclick="removeEvCustomer(${idx})">&times;</button>
          </td>
        `;
        cBody.appendChild(tr);
      });
    }
  }

  // 2. Tabella Impianti Intermedi con Coordinate Modificabili
  const fBody = document.getElementById('evFacilitiesBody');
  if (fBody) {
    fBody.innerHTML = '';
    const facs = State.evConfig.intermediate_facilities || [];
    if (facs.length === 0) {
      fBody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 14px;">Nessun impianto intermedio configurato. Clicca su <b>+ Impianto</b> per aggiungerne uno.</td></tr>';
    } else {
      facs.forEach((f, idx) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>
            <input type="text" class="cell-inp" style="width: 100%; font-weight: 600;" value="${f.name || ''}"
              onchange="updateEvFacilityField(${idx}, 'name', this.value)">
          </td>
          <td>
            <input type="number" step="0.0001" class="cell-inp" style="width: 78px;" value="${f.lat != null ? f.lat : ''}"
              onchange="updateEvFacilityCoord(${idx}, 'lat', this.value)">
          </td>
          <td>
            <input type="number" step="0.0001" class="cell-inp" style="width: 78px;" value="${f.lon != null ? f.lon : ''}"
              onchange="updateEvFacilityCoord(${idx}, 'lon', this.value)">
          </td>
          <td>
            <select class="cell-inp" style="width: 100%;" onchange="updateEvFacilityField(${idx}, 'type', this.value)">
              <option value="recharge" ${f.type === 'recharge' ? 'selected' : ''}>⚡ Colonnina DC 150kW</option>
              <option value="dump" ${f.type === 'dump' ? 'selected' : ''}>🔄 Scarico TMB Rifiuti</option>
              <option value="both" ${f.type === 'both' ? 'selected' : ''}>⚡🔄 Multi-servizio</option>
            </select>
          </td>
          <td style="text-align: center;">
            <button class="btn-danger-outline" title="Rimuovi impianto" onclick="removeEvFacility(${idx})">&times;</button>
          </td>
        `;
        fBody.appendChild(tr);
      });
    }
  }

  // 3. Tabella Flotta Veicoli EV
  const vBody = document.getElementById('evVehiclesBody');
  if (vBody && State.evConfig.vehicles) {
    vBody.innerHTML = '';
    State.evConfig.vehicles.forEach((v, idx) => {
      const vKwhCost = (v.kwh_cost !== undefined && v.kwh_cost !== null) ? v.kwh_cost : (State.evConfig.kwh_cost || 0.38);
      const vKwhPerKm = (v.kwh_per_km !== undefined && v.kwh_per_km !== null) ? v.kwh_per_km : (State.evConfig.kwh_per_km || 0.45);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><b>🔋 ${v.name}</b></td>
        <td>
          <input type="number" class="cell-inp" min="100" step="100" value="${v.capacity}"
            onchange="updateEvVehicleCapacity(${idx}, this.value)">
        </td>
        <td>
          <input type="number" class="cell-inp" min="10" step="5" value="${v.battery_kwh}"
            onchange="updateEvVehicleBattery(${idx}, this.value)">
        </td>
        <td>
          <input type="number" class="cell-inp" min="0" step="5" value="${v.fixed_cost}"
            onchange="updateEvVehicleCost(${idx}, this.value)">
        </td>
        <td>
          <input type="number" class="cell-inp" min="0.05" step="0.02" value="${vKwhCost}"
            onchange="updateEvVehicleKwhCost(${idx}, this.value)">
        </td>
        <td>
          <input type="number" class="cell-inp" min="0.05" step="0.05" value="${vKwhPerKm}"
            onchange="updateEvVehicleKwhPerKm(${idx}, this.value)">
        </td>
        <td style="text-align: center;">
          <button class="btn-danger-outline" title="Rimuovi mezzo EV" onclick="removeEvVehicle(${idx})">&times;</button>
        </td>
      `;
      vBody.appendChild(tr);
    });
  }

  // 4. Bilancio Capacità Flotta EV
  updateEvFleetCapacitySummary();
}

function updateEvFleetCapacitySummary() {
  const sumEl = document.getElementById('evFleetCapacitySummary');
  if (!sumEl || !State.evConfig) return;

  const totalDemand = (State.evConfig.customers || []).reduce((acc, c) => acc + (parseFloat(c.demand) || 0), 0);
  const totalCapacity = (State.evConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity) || 0), 0);

  if (totalCapacity < totalDemand) {
    const missing = totalDemand - totalCapacity;
    sumEl.style.background = 'rgba(239, 68, 68, 0.15)';
    sumEl.style.borderColor = 'rgba(239, 68, 68, 0.4)';
    sumEl.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 8px;">
        <div>
          <span style="color: #f87171; font-weight: 700;">⚠️ Portata Flotta EV Insufficiente!</span> 
          Portata: <b>${totalCapacity.toLocaleString()} kg</b> &lt; Domanda: <b>${totalDemand.toLocaleString()} kg</b> (Mancano ${missing.toLocaleString()} kg).
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button class="btn btn-sm btn-primary" onclick="autoScaleEvFleet()" style="font-size: 11.5px; padding: 4px 10px;">
            ⚡ Adatta Flotta Automaticamente
          </button>
          <button class="btn btn-sm btn-secondary" onclick="filterEvCustomersByCapacity()" style="font-size: 11.5px; padding: 4px 10px;">
            ✂️ Riduci Clienti per Flotta Attuale
          </button>
        </div>
      </div>
    `;
  } else {
    const marginPct = totalDemand > 0 ? (((totalCapacity / totalDemand) - 1) * 100).toFixed(0) : 0;
    sumEl.style.background = 'rgba(16, 185, 129, 0.1)';
    sumEl.style.borderColor = 'rgba(16, 185, 129, 0.3)';
    sumEl.innerHTML = `
      <span style="color: #34d399; font-weight: 700;">✅ Flotta EV Idonea:</span> 
      Portata Flotta <b>${totalCapacity.toLocaleString()} kg</b> per <b>${totalDemand.toLocaleString()} kg</b> di carico (Margine: +${marginPct}%).
    `;
  }
}

function updateEvDepot(field, val) {
  if (!State.evConfig) return;
  if (!State.evConfig.depot) State.evConfig.depot = {};
  if (field === 'lat' || field === 'lon') {
    const num = parseFloat(val);
    State.evConfig.depot[field] = isNaN(num) ? null : num;
  } else {
    State.evConfig.depot[field] = val;
  }
  drawEvCanvas('evCanvas', State.evConfig, State.evResult || null);
}

function updateEvCustomerField(idx, field, val) {
  if (!State.evConfig || !State.evConfig.customers || !State.evConfig.customers[idx]) return;
  State.evConfig.customers[idx][field] = val;
}

function updateEvCustomerCoord(idx, coord, val) {
  if (!State.evConfig || !State.evConfig.customers || !State.evConfig.customers[idx]) return;
  const num = parseFloat(val);
  State.evConfig.customers[idx][coord] = isNaN(num) ? null : num;
  drawEvCanvas('evCanvas', State.evConfig, State.evResult || null);
}

function updateEvFacilityField(idx, field, val) {
  if (!State.evConfig || !State.evConfig.intermediate_facilities || !State.evConfig.intermediate_facilities[idx]) return;
  State.evConfig.intermediate_facilities[idx][field] = val;
  drawEvCanvas('evCanvas', State.evConfig, State.evResult || null);
}

function updateEvFacilityCoord(idx, coord, val) {
  if (!State.evConfig || !State.evConfig.intermediate_facilities || !State.evConfig.intermediate_facilities[idx]) return;
  const num = parseFloat(val);
  State.evConfig.intermediate_facilities[idx][coord] = isNaN(num) ? null : num;
  drawEvCanvas('evCanvas', State.evConfig, State.evResult || null);
}

function updateEvCustomerDemand(idx, val) {
  State.evConfig.customers[idx].demand = parseFloat(val) || 100;
  updateEvFleetCapacitySummary();
}

function updateEvVehicleCapacity(idx, val) {
  State.evConfig.vehicles[idx].capacity = parseFloat(val) || 1000;
  updateEvFleetCapacitySummary();
}

function updateEvVehicleBattery(idx, val) {
  State.evConfig.vehicles[idx].battery_kwh = parseFloat(val) || 50;
}

function updateEvVehicleCost(idx, val) {
  State.evConfig.vehicles[idx].fixed_cost = parseFloat(val) || 60;
}

function updateEvVehicleKwhCost(idx, val) {
  if (State.evConfig && State.evConfig.vehicles && State.evConfig.vehicles[idx]) {
    State.evConfig.vehicles[idx].kwh_cost = parseFloat(val) || 0.38;
  }
}

function updateEvVehicleKwhPerKm(idx, val) {
  if (State.evConfig && State.evConfig.vehicles && State.evConfig.vehicles[idx]) {
    State.evConfig.vehicles[idx].kwh_per_km = parseFloat(val) || 0.45;
  }
}

function updateEvKwhCost(val) {
  if (!State.evConfig) return;
  State.evConfig.kwh_cost = parseFloat(val) || 0.38;
}

function updateEvKwhPerKm(val) {
  if (!State.evConfig) return;
  State.evConfig.kwh_per_km = parseFloat(val) || 0.45;
}

function addEvCustomerRow() {
  const name = prompt('Nome del cliente / punto di raccolta:', 'Nuovo Punto EV');
  if (!name) return;
  const demand = prompt('Domanda merci (kg):', '300');

  const dep = State.evConfig.depot;
  const baseLat = (dep && typeof dep.lat === 'number' && !isNaN(dep.lat) && dep.lat !== null) ? dep.lat : 45.4642;
  const baseLon = (dep && typeof dep.lon === 'number' && !isNaN(dep.lon) && dep.lon !== null) ? dep.lon : 9.1900;
  const offsetLat = (Math.random() - 0.5) * 0.14;
  const offsetLon = (Math.random() - 0.5) * 0.20;

  if (!State.evConfig.customers) State.evConfig.customers = [];
  const newId = State.evConfig.customers.length + 10;
  State.evConfig.customers.push({
    id: newId,
    name: name,
    lat: Number((baseLat + offsetLat).toFixed(4)),
    lon: Number((baseLon + offsetLon).toFixed(4)),
    demand: parseFloat(demand) || 250
  });
  renderEvTables();
  drawEvCanvas('evCanvas', State.evConfig, State.evResult || null);
  showToast('Nuovo cliente EV aggiunto!');
}

function removeEvCustomer(idx) {
  if (confirm(`Rimuovere '${State.evConfig.customers[idx].name}'?`)) {
    State.evConfig.customers.splice(idx, 1);
    renderEvTables();
    drawEvCanvas('evCanvas', State.evConfig, State.evResult || null);
  }
}

function addEvFacilityRow() {
  const name = prompt('Nome impianto intermedio o stazione di ricarica:', 'Colonnina Fast DC Sud');
  if (!name) return;

  const dep = State.evConfig.depot;
  const baseLat = (dep && typeof dep.lat === 'number' && !isNaN(dep.lat) && dep.lat !== null) ? dep.lat : 45.4642;
  const baseLon = (dep && typeof dep.lon === 'number' && !isNaN(dep.lon) && dep.lon !== null) ? dep.lon : 9.1900;
  const offsetLat = (Math.random() - 0.5) * 0.10;
  const offsetLon = (Math.random() - 0.5) * 0.12;

  if (!State.evConfig.intermediate_facilities) State.evConfig.intermediate_facilities = [];
  const newId = (State.evConfig.intermediate_facilities || []).length + 100;
  State.evConfig.intermediate_facilities.push({
    id: newId,
    name: name,
    type: 'recharge',
    lat: Number((baseLat + offsetLat).toFixed(4)),
    lon: Number((baseLon + offsetLon).toFixed(4))
  });
  renderEvTables();
  drawEvCanvas('evCanvas', State.evConfig, State.evResult || null);
  showToast('Nuovo impianto di ricarica intermedio aggiunto!');
}

function removeEvFacility(idx) {
  if (confirm(`Rimuovere l'impianto '${State.evConfig.intermediate_facilities[idx].name}'?`)) {
    State.evConfig.intermediate_facilities.splice(idx, 1);
    renderEvTables();
    drawEvCanvas('evCanvas', State.evConfig, State.evResult || null);
  }
}

function addEvVehicleRow() {
  if (!State.evConfig) return;
  if (!State.evConfig.vehicles) State.evConfig.vehicles = [];
  const nextNum = State.evConfig.vehicles.length + 1;
  State.evConfig.vehicles.push({
    name: `EV_Van_${nextNum}`,
    capacity: 1500,
    battery_kwh: 75.0,
    kwh_cost: State.evConfig.kwh_cost || 0.38,
    kwh_per_km: State.evConfig.kwh_per_km || 0.45,
    fixed_cost: 70.0
  });
  renderEvTables();
  showToast(`EV_Van_${nextNum} aggiunto alla flotta elettrica.`);
}

function removeEvVehicle(idx) {
  if (!State.evConfig || !State.evConfig.vehicles) return;
  if (State.evConfig.vehicles.length <= 1) {
    alert("È necessario mantenere almeno un veicolo nella flotta EV.");
    return;
  }
  const name = State.evConfig.vehicles[idx].name;
  if (confirm(`Rimuovere '${name}' dalla flotta?`)) {
    State.evConfig.vehicles.splice(idx, 1);
    renderEvTables();
    showToast(`${name} rimosso.`);
  }
}

function autoScaleEvFleet(andSolve = false) {
  if (!State.evConfig) return;
  const totalDemand = (State.evConfig.customers || []).reduce((acc, c) => acc + (parseFloat(c.demand) || 0), 0);
  const totalCapacity = (State.evConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity) || 0), 0);
  const missing = Math.max(0, (totalDemand * 1.15) - totalCapacity);
  const stdCap = 1500;
  const numToAdd = Math.max(1, Math.ceil(missing / stdCap));

  for (let i = 0; i < numToAdd; i++) {
    const nextNum = State.evConfig.vehicles.length + 1;
    State.evConfig.vehicles.push({
      name: `EV_Van_${nextNum}`,
      capacity: stdCap,
      battery_kwh: 75.0,
      kwh_cost: State.evConfig.kwh_cost || 0.38,
      kwh_per_km: State.evConfig.kwh_per_km || 0.45,
      fixed_cost: 70.0
    });
  }
  renderEvTables();
  showToast(`Aggiunti ${numToAdd} veicoli alla flotta elettrica!`);
  if (andSolve) {
    solveEvVrp();
  }
}

function filterEvCustomersByCapacity(andSolve = false) {
  if (!State.evConfig) return;
  const totalCapacity = (State.evConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity) || 0), 0);
  const dep = State.evConfig.depot;

  const sorted = [...State.evConfig.customers].sort((a, b) => {
    const da = Math.hypot(a.lat - dep.lat, a.lon - dep.lon);
    const db = Math.hypot(b.lat - dep.lat, b.lon - dep.lon);
    return da - db;
  });

  let accumulated = 0;
  const kept = [];
  for (const c of sorted) {
    if (accumulated + c.demand <= totalCapacity) {
      kept.push(c);
      accumulated += c.demand;
    }
  }
  if (kept.length === 0 && sorted.length > 0) kept.push(sorted[0]);

  State.evConfig.customers = kept;
  renderEvTables();
  drawEvCanvas('evCanvas', State.evConfig, null);
  showToast(`Clienti ridotti a ${kept.length} per la capacità della flotta elettrica.`);
  if (andSolve) {
    solveEvVrp();
  }
}

async function solveEvVrp() {
  if (!State.evConfig || !State.evConfig.customers || State.evConfig.customers.length === 0) {
    showToast('⚠️ Inserisci almeno un cliente per ottimizzare il modello EV-VRP!', 4000);
    return;
  }
  const depotLat = parseFloat(State.evConfig.depot?.lat);
  const depotLon = parseFloat(State.evConfig.depot?.lon);
  if (isNaN(depotLat) || isNaN(depotLon)) {
    showToast('⚠️ Inserisci le coordinate del deposito principale (Latitudine e Longitudine)!', 4000);
    return;
  }
  if (!State.evConfig.vehicles || State.evConfig.vehicles.length === 0) {
    showToast('⚠️ Aggiungi almeno un veicolo elettrico alla flotta!', 4000);
    return;
  }

  const btn = document.getElementById('btnSolveEv');
  if (btn) {
    btn.innerText = '⏳ Calcolo Cicli & Ricariche...';
    btn.disabled = true;
  }
  showToast('Risoluzione modello EV-VRP con soste intermedie...');

  try {
    const res = await fetch('/api/ev_vrp/solve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(State.evConfig)
    });
    const data = await res.json();
    State.evResult = data;

    const totalDemand = (State.evConfig.customers || []).reduce((acc, c) => acc + (parseFloat(c.demand) || 0), 0);
    const totalCapacity = (State.evConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity) || 0), 0);

    // Se non ottimale o flotta insufficiente, segnala e proponi alternative
    const isEvOptimal = (data.is_optimal === true) || (data.status === 'Ottimale') || (data.status === 'Optimal');
    if (!isEvOptimal || data.status === 'Infeasible' || totalCapacity < totalDemand) {
      if (document.getElementById('evStatus')) {
        document.getElementById('evStatus').innerText = data.status || 'Infeasible';
        document.getElementById('evStatus').className = 'kpi-val red';
      }
      showFleetShortageModal('ev', {
        modelName: 'EV-VRP & WCVRPTW-IF (Flotta Elettrica)',
        totalDemand: totalDemand,
        totalCapacity: totalCapacity,
        numVehicles: (State.evConfig.vehicles || []).length,
        avgVehCap: 1200,
        onAutoScale: autoScaleEvFleet,
        onCrop: filterEvCustomersByCapacity
      });
      return;
    }

    // Aggiornamento KPI
    document.getElementById('evStatus').innerText = data.status;
    document.getElementById('evCost').innerText = data.objective_value ? `${data.objective_value.toFixed(2)} €` : 'N/D';
    document.getElementById('evKwh').innerText = `${data.total_kwh} kWh`;
    document.getElementById('evKm').innerText = `${data.total_km} km`;

    // Render report veicoli EV
    renderEvVehicleReport(data);

    // Render su Canvas
    drawEvCanvas('evCanvas', State.evConfig, data);
    showToast('Flotta elettrica ottimizzata con soste intermedie!');
  } catch (e) {
    alert('Errore risoluzione EV-VRP: ' + e);
  } finally {
    if (btn) {
      btn.innerText = '⚡ Risolvi Flotta Elettrica';
      btn.disabled = false;
    }
  }
}

function renderEvVehicleReport(data) {
  const container = document.getElementById('evReportList');
  if (!container) return;
  container.innerHTML = '';

  Object.entries(data.vehicles || {}).forEach(([vName, vInfo], idx) => {
    const color = State.vehicleColors[idx % State.vehicleColors.length];
    const div = document.createElement('div');
    div.style.cssText = 'background: #090f1d; border: 1px solid var(--border-color); border-radius: 8px; padding: 14px; margin-bottom: 12px;';

    const fixedCost = parseFloat(vInfo.fixed_cost) || 0;
    const energyCost = parseFloat(vInfo.energy_cost) || 0;
    const totalCost = parseFloat(vInfo.cost) || (fixedCost + energyCost);

    const stopsHtml = (vInfo.stops || []).map(s => {
      if (s.type === 'depot') {
        return `<span class="code-tag" style="margin: 2px; color: #34d399; border-color: rgba(52,211,153,0.3);">🏠 ${s.name}</span>`;
      } else if (s.type === 'facility') {
        return `<span class="code-tag" style="margin: 2px; color: #fbbf24; border-color: rgba(251,191,36,0.3); font-weight:700;">⚡ ${s.name} (${s.action})</span>`;
      } else {
        return `<span class="code-tag" style="margin: 2px;">📍 ${s.name} (${s.demand}kg)</span>`;
      }
    }).join(' ➔ ');

    div.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
        <b style="color: ${color}; font-size: 14px;">🔋 ${vName}</b>
        <span class="badge-free" style="background: rgba(16,185,129,0.15); color: #34d399; font-weight: 700;">ATTIVO</span>
      </div>
      <div style="font-size: 12.5px; color: var(--text-secondary); margin-bottom: 6px;">
        Carico a bordo: <b>${vInfo.total_load} kg</b> su ${vInfo.capacity} kg (${vInfo.saturation_pct}%) | 
        Energia: <b>${vInfo.kwh_used} kWh</b> (${vInfo.total_km} km percorsi) | 
        Parametri Mezzo: <b>${(vInfo.kwh_per_km !== undefined ? vInfo.kwh_per_km : 0.45)} kWh/km</b> (${(vInfo.kwh_cost !== undefined ? vInfo.kwh_cost : 0.38)} €/kWh)
      </div>
      <div style="background: #17243c; height: 8px; border-radius: 4px; overflow: hidden; margin-bottom: 10px;">
        <div style="background: ${color}; height: 100%; width: ${Math.min(vInfo.saturation_pct, 100)}%;"></div>
      </div>
      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; background: rgba(0,0,0,0.25); padding: 8px; border-radius: 6px; font-size: 12px; margin-bottom: 10px;">
        <div>Costo Fisso Mezzo: <b>${fixedCost.toFixed(2)} €</b></div>
        <div>Costo Ricariche DC: <b>${energyCost.toFixed(2)} €</b></div>
        <div style="color: #38bdf8;">Totale Mezzo EV: <b>${totalCost.toFixed(2)} €</b></div>
      </div>
      <div style="font-size: 12px; line-height: 1.6;">
        Sequenza soste & ricariche: ${stopsHtml}
      </div>
    `;

    container.appendChild(div);
  });
}

function drawEvCanvas(canvasId, config, solution) {
  if (canvasId === 'evCanvas' && window.L && document.getElementById('evMap')) {
    renderLeafletRouteMap('evMap', 'ev', config, solution);
    return;
  }

  const canvas = document.getElementById(canvasId);
  if (!canvas || !config) return;
  const ctx = canvas.getContext('2d');

  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * window.devicePixelRatio || 600;
  canvas.height = rect.height * window.devicePixelRatio || 400;
  ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

  const w = rect.width;
  const h = rect.height;

  ctx.fillStyle = '#080d18';
  ctx.fillRect(0, 0, w, h);

  const allPoints = [];
  if (config.depot) allPoints.push(config.depot);
  if (config.intermediate_facilities && config.intermediate_facilities.length > 0) allPoints.push(...config.intermediate_facilities);
  if (config.customers && config.customers.length > 0) allPoints.push(...config.customers);
  if (allPoints.length === 0) return;

  let minLat = Infinity, maxLat = -Infinity, minLon = Infinity, maxLon = -Infinity;
  allPoints.forEach(p => {
    if (typeof p.lat === 'number') {
      if (p.lat < minLat) minLat = p.lat;
      if (p.lat > maxLat) maxLat = p.lat;
    }
    if (typeof p.lon === 'number') {
      if (p.lon < minLon) minLon = p.lon;
      if (p.lon > maxLon) maxLon = p.lon;
    }
  });

  if (minLat === maxLat) { minLat -= 0.05; maxLat += 0.05; }
  if (minLon === maxLon) { minLon -= 0.05; maxLon += 0.05; }

  const pad = 50;
  const scaleX = (lon) => pad + ((lon - minLon) / (maxLon - minLon || 1)) * (w - pad * 2);
  const scaleY = (lat) => h - (pad + ((lat - minLat) / (maxLat - minLat || 1)) * (h - pad * 2));

  // 1. Tracciati Veicoli EV
  if (solution && solution.vehicles) {
    Object.entries(solution.vehicles || {}).forEach(([vName, vInfo], vIdx) => {
      if (!vInfo.used || !vInfo.stops || vInfo.stops.length < 2) return;
      const color = State.vehicleColors[vIdx % State.vehicleColors.length];

      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();

      vInfo.stops.forEach((stop, i) => {
        const x = scaleX(stop.lon);
        const y = scaleY(stop.lat);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });

      ctx.stroke();

      for (let i = 0; i < vInfo.stops.length - 1; i++) {
        const p1 = { x: scaleX(vInfo.stops[i].lon), y: scaleY(vInfo.stops[i].lat) };
        const p2 = { x: scaleX(vInfo.stops[i + 1].lon), y: scaleY(vInfo.stops[i + 1].lat) };
        drawArrow(ctx, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2, Math.atan2(p2.y - p1.y, p2.x - p1.x), color);
      }
    });
  } else {
    // Banner informativo su canvas
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 1;
    ctx.fillRect(20, 14, w - 40, 28);
    ctx.strokeRect(20, 14, w - 40, 28);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 12px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('📍 Nodi EV e impianti caricati. Modifica o aggiungi coordinate, poi premi "⚡ Risolvi" per ottimizzare.', w / 2, 32);
    ctx.textAlign = 'left';
  }

  // 2. Clienti
  config.customers.forEach((c) => {
    const x = scaleX(c.lon);
    const y = scaleY(c.lat);

    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '10px Outfit, sans-serif';
    ctx.fillText(`${c.name} (${c.demand}kg)`, x + 8, y + 3);
  });

  // 3. Impianti Intermedi (Colonnine Fast DC / TMB)
  (config.intermediate_facilities || []).forEach(f => {
    const x = scaleX(f.lon);
    const y = scaleY(f.lat);

    // Rombo / Diamante giallo ambra
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(x, y - 9);
    ctx.lineTo(x + 9, y);
    ctx.lineTo(x, y + 9);
    ctx.lineTo(x - 9, y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 10.5px Outfit, sans-serif';
    ctx.fillText('⚡ ' + f.name, x + 10, y + 3);
  });

  // 4. Deposito Centrale
  const depX = scaleX(config.depot.lon);
  const depY = scaleY(config.depot.lat);

  ctx.beginPath();
  ctx.arc(depX, depY, 14, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(depX, depY, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#10b981';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11.5px Outfit, sans-serif';
  ctx.fillText('🏢 ' + config.depot.name, depX + 12, depY - 4);
}

// ==========================================
// 5. MODELLO VRPPD (PICKUP AND DELIVERY PROBLEM)
// ==========================================
async function loadVrppdConfig() {
  if (!State.vrppdConfig) {
    try {
      const res = await fetch('/api/vrppd/config');
      if (res.ok) State.vrppdConfig = await res.json();
    } catch (e) {
      console.error('Errore caricamento VRPPD:', e);
      showToast('Errore nel caricamento della configurazione VRPPD');
    }
  }
  if (!State.vrppdConfig) {
    State.vrppdConfig = {
      depot: { id: 'DEPOT', name: 'Hub Smistamento (Treviso Nord)', lat: 45.68, lon: 12.24 },
      cost_per_km: 1.25,
      requests: [],
      vehicles: []
    };
  }
  if (!State.hasImportedConfigFile && typeof syncWizardFleetToModels === 'function') {
    syncWizardFleetToModels();
  }
  renderVrppdTables();
  renderLeafletRouteMap('vrppdMap', 'vrppd', State.vrppdConfig, State.vrppdResult || null);
  drawVrppdCanvas('vrppdCanvas', State.vrppdConfig, State.vrppdResult || null);
}

function renderVrppdTables() {
  if (!State.vrppdConfig) return;

  // 0. Deposito VRPPD
  const dep = State.vrppdConfig.depot;
  if (dep) {
    const nameInp = document.getElementById('vrppdDepotName');
    const latInp = document.getElementById('vrppdDepotLat');
    const lonInp = document.getElementById('vrppdDepotLon');
    if (nameInp) nameInp.value = dep.name || '';
    if (latInp) latInp.value = (dep.lat !== undefined && dep.lat !== null) ? dep.lat : '';
    if (lonInp) lonInp.value = (dep.lon !== undefined && dep.lon !== null) ? dep.lon : '';
  }

  // 1. Tabella Richieste Accoppiate (P & D) con Coordinate Modificabili
  const reqBody = document.getElementById('vrppdRequestsBody');
  if (reqBody) {
    reqBody.innerHTML = '';
    const reqs = State.vrppdConfig.requests || [];
    const countEl = document.getElementById('vrppdReqCount');
    if (countEl) countEl.innerText = `${reqs.length} richieste`;

    if (reqs.length === 0) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td colspan="5" style="text-align: center; padding: 22px 10px; color: var(--text-muted); font-style: italic;">
          Nessuna spedizione registrata. Clicca su "+ Aggiungi Richiesta (P&D)" per inserire mittente e destinatario o importa un file.
        </td>
      `;
      reqBody.appendChild(tr);
    } else {
      reqs.forEach((r, idx) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>
            <input type="text" class="cell-inp" style="width: 100%; font-weight: 600;" value="${r.name || ''}" placeholder="Spedizione" onchange="updateVrppdRequest(${idx}, 'name', this.value)">
            <small style="color: var(--text-muted); font-size: 11px;">ID: ${r.id}</small>
          </td>
          <td>
            <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="1" max="10000" step="10" value="${r.demand_kg || 10}" onchange="updateVrppdRequest(${idx}, 'demand_kg', parseFloat(this.value)||10)">
          </td>
          <td>
            <div style="display: flex; flex-direction: column; gap: 4px;">
              <input type="text" class="cell-inp" style="width: 100%; font-size: 11.5px; font-weight:600; color:#34d399;" value="${r.pickup.name || ''}" placeholder="Nome Ritiro" onchange="updateVrppdPoint(${idx}, 'pickup', 'name', this.value)">
              <div style="display: flex; gap: 4px; font-size: 11px;">
                <span>Lat: <input type="number" step="0.0001" class="cell-inp" style="width: 72px;" value="${(r.pickup.lat !== undefined && r.pickup.lat !== null) ? r.pickup.lat : ''}" placeholder="Lat" onchange="updateVrppdPoint(${idx}, 'pickup', 'lat', this.value)"></span>
                <span>Lon: <input type="number" step="0.0001" class="cell-inp" style="width: 72px;" value="${(r.pickup.lon !== undefined && r.pickup.lon !== null) ? r.pickup.lon : ''}" placeholder="Lon" onchange="updateVrppdPoint(${idx}, 'pickup', 'lon', this.value)"></span>
              </div>
            </div>
          </td>
          <td>
            <div style="display: flex; flex-direction: column; gap: 4px;">
              <input type="text" class="cell-inp" style="width: 100%; font-size: 11.5px; font-weight:600; color:#fb923c;" value="${r.delivery.name || ''}" placeholder="Nome Consegna" onchange="updateVrppdPoint(${idx}, 'delivery', 'name', this.value)">
              <div style="display: flex; gap: 4px; font-size: 11px;">
                <span>Lat: <input type="number" step="0.0001" class="cell-inp" style="width: 72px;" value="${(r.delivery.lat !== undefined && r.delivery.lat !== null) ? r.delivery.lat : ''}" placeholder="Lat" onchange="updateVrppdPoint(${idx}, 'delivery', 'lat', this.value)"></span>
                <span>Lon: <input type="number" step="0.0001" class="cell-inp" style="width: 72px;" value="${(r.delivery.lon !== undefined && r.delivery.lon !== null) ? r.delivery.lon : ''}" placeholder="Lon" onchange="updateVrppdPoint(${idx}, 'delivery', 'lon', this.value)"></span>
              </div>
            </div>
          </td>
          <td style="text-align: center;">
            <button class="btn-del" onclick="removeVrppdRequest(${idx})" title="Rimuovi richiesta">✕</button>
          </td>
        `;
        reqBody.appendChild(tr);
      });
    }
  }

  // 2. Tabella Veicoli VRPPD
  const vehBody = document.getElementById('vrppdVehiclesBody');
  if (vehBody) {
    vehBody.innerHTML = '';
    const vehs = State.vrppdConfig.vehicles || [];

    vehs.forEach((v, idx) => {
      const kmCost = (v.cost_per_km !== undefined && v.cost_per_km !== null) ? v.cost_per_km : (State.vrppdConfig.cost_per_km || 1.25);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>
          <input type="text" class="cell-inp" style="width: 100%; font-weight: 600;" value="${v.name}" onchange="updateVrppdVehicle(${idx}, 'name', this.value)">
        </td>
        <td>
          <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="100" max="40000" step="50" value="${v.capacity}" onchange="updateVrppdVehicle(${idx}, 'capacity', parseFloat(this.value)||1000)">
        </td>
        <td>
          <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="0" max="1000" step="5" value="${v.fixed_cost}" onchange="updateVrppdVehicle(${idx}, 'fixed_cost', parseFloat(this.value)||0)">
        </td>
        <td>
          <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="0.1" max="10" step="0.05" value="${kmCost}" onchange="updateVrppdVehicle(${idx}, 'cost_per_km', parseFloat(this.value)||1.25)">
        </td>
        <td style="text-align: center;">
          <button class="btn-del" onclick="removeVrppdVehicle(${idx})" title="Rimuovi veicolo">✕</button>
        </td>
      `;
      vehBody.appendChild(tr);
    });
  }

  // Costo per km
  const kmInp = document.getElementById('vrppdCostPerKm');
  if (kmInp && State.vrppdConfig.cost_per_km !== undefined) {
    kmInp.value = State.vrppdConfig.cost_per_km;
  }

  // Bilancio capacità vs domanda
  updateVrppdFleetCapacitySummary();
}

function updateVrppdFleetCapacitySummary() {
  const sumEl = document.getElementById('vrppdFleetCapacitySummary');
  if (!sumEl || !State.vrppdConfig) return;

  const totCap = (State.vrppdConfig.vehicles || []).reduce((a, b) => a + (Number(b.capacity) || 0), 0);
  const totDemand = (State.vrppdConfig.requests || []).reduce((a, b) => a + (Number(b.demand_kg) || 0), 0);

  if (totCap < totDemand) {
    const missing = totDemand - totCap;
    sumEl.style.background = 'rgba(239, 68, 68, 0.15)';
    sumEl.style.borderColor = 'rgba(239, 68, 68, 0.4)';
    sumEl.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 8px;">
        <div>
          <span style="color: #f87171; font-weight: 700;">⚠️ Portata Flotta Insufficiente per le richieste di trasporto!</span> 
          Portata: <b>${totCap.toLocaleString()} kg</b> &lt; Somma Richieste: <b>${totDemand.toLocaleString()} kg</b> (Mancano ${missing.toLocaleString()} kg).
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button class="btn btn-sm btn-primary" onclick="autoScaleVrppdFleet(false)" style="font-size: 11.5px; padding: 4px 10px;">
            ⚡ Adatta Flotta Automaticamente
          </button>
          <button class="btn btn-sm btn-secondary" onclick="filterVrppdRequestsByCapacity(false)" style="font-size: 11.5px; padding: 4px 10px;">
            ✂️ Riduci Richieste per Flotta Attuale
          </button>
        </div>
      </div>
    `;
  } else {
    const marginPct = totDemand > 0 ? (((totCap / totDemand) - 1) * 100).toFixed(0) : 0;
    sumEl.style.background = 'rgba(16, 185, 129, 0.1)';
    sumEl.style.borderColor = 'rgba(16, 185, 129, 0.3)';
    sumEl.innerHTML = `
      <span style="color: #34d399; font-weight: 700;">✅ Flotta Idonea:</span> 
      Portata Flotta <b>${totCap.toLocaleString()} kg</b> per <b>${totDemand.toLocaleString()} kg</b> di richieste (Margine: +${marginPct}%).
    `;
  }
}

function autoScaleVrppdFleet(andSolve = false) {
  if (!State.vrppdConfig) return;
  const totCap = (State.vrppdConfig.vehicles || []).reduce((a, b) => a + (Number(b.capacity) || 0), 0);
  const totDemand = (State.vrppdConfig.requests || []).reduce((a, b) => a + (Number(b.demand_kg) || 0), 0);
  const missing = Math.max(0, (totDemand * 1.15) - totCap);
  const stdCap = 900;
  const numToAdd = Math.max(1, Math.ceil(missing / stdCap));

  for (let i = 0; i < numToAdd; i++) {
    const nextNum = (State.vrppdConfig.vehicles || []).length + 1;
    State.vrppdConfig.vehicles.push({
      name: `Furgone_Express_${nextNum}`,
      capacity: stdCap,
      fixed_cost: 85.0,
      cost_per_km: State.vrppdConfig.cost_per_km || 1.25,
      description: 'Furgone VRPPD (Auto-scale)'
    });
  }
  renderVrppdTables();
  showToast(`Aggiunti ${numToAdd} furgoni per coprire tutte le spedizioni!`);
  if (andSolve) {
    solveVrppd();
  }
}

function filterVrppdRequestsByCapacity(andSolve = false) {
  if (!State.vrppdConfig) return;
  const totalCapacity = (State.vrppdConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity) || 0), 0);
  const dep = State.vrppdConfig.depot;

  const sorted = [...(State.vrppdConfig.requests || [])].sort((a, b) => {
    const da = Math.hypot((a.pickup?.lat || 0) - dep.lat, (a.pickup?.lon || 0) - dep.lon);
    const db = Math.hypot((b.pickup?.lat || 0) - dep.lat, (b.pickup?.lon || 0) - dep.lon);
    return da - db;
  });

  let accumulated = 0;
  const kept = [];
  for (const r of sorted) {
    if (accumulated + (r.demand_kg || 0) <= totalCapacity) {
      kept.push(r);
      accumulated += (r.demand_kg || 0);
    }
  }
  if (kept.length === 0 && sorted.length > 0) kept.push(sorted[0]);

  State.vrppdConfig.requests = kept;
  renderVrppdTables();
  drawVrppdCanvas('vrppdCanvas', State.vrppdConfig, null);
  showToast(`Richieste ridotte a ${kept.length} per la capacità attuale dei mezzi.`);
  if (andSolve) {
    solveVrppd();
  }
}

function updateVrppdDepot(field, val) {
  if (!State.vrppdConfig) return;
  if (!State.vrppdConfig.depot) State.vrppdConfig.depot = { id: 'DEPOT', name: '', lat: null, lon: null };
  if (field === 'lat' || field === 'lon') {
    const num = parseFloat(val);
    State.vrppdConfig.depot[field] = isNaN(num) ? null : num;
  } else {
    State.vrppdConfig.depot[field] = val;
  }
  drawVrppdCanvas('vrppdCanvas', State.vrppdConfig, State.vrppdResult || null);
}

function updateVrppdPoint(reqIdx, pointType, field, val) {
  if (!State.vrppdConfig || !State.vrppdConfig.requests || !State.vrppdConfig.requests[reqIdx]) return;
  const pt = State.vrppdConfig.requests[reqIdx][pointType];
  if (!pt) return;
  if (field === 'lat' || field === 'lon') {
    const num = parseFloat(val);
    pt[field] = isNaN(num) ? null : num;
  } else {
    pt[field] = val;
  }
  drawVrppdCanvas('vrppdCanvas', State.vrppdConfig, State.vrppdResult || null);
}

function updateVrppdRequest(idx, field, val) {
  if (State.vrppdConfig && State.vrppdConfig.requests && State.vrppdConfig.requests[idx]) {
    State.vrppdConfig.requests[idx][field] = val;
    renderVrppdTables();
  }
}

function removeVrppdRequest(idx) {
  if (!State.vrppdConfig || !State.vrppdConfig.requests) return;
  State.vrppdConfig.requests.splice(idx, 1);
  renderVrppdTables();
  drawVrppdCanvas('vrppdCanvas', State.vrppdConfig, State.vrppdResult || null);
  showToast('Richiesta VRPPD rimossa');
}

function addVrppdRequestRow() {
  if (!State.vrppdConfig) return;
  if (!State.vrppdConfig.requests) State.vrppdConfig.requests = [];
  const dep = State.vrppdConfig.depot || {};
  const baseLat = (typeof dep.lat === 'number' && !isNaN(dep.lat) && dep.lat !== null) ? dep.lat : 45.4642;
  const baseLon = (typeof dep.lon === 'number' && !isNaN(dep.lon) && dep.lon !== null) ? dep.lon : 9.1900;
  const num = State.vrppdConfig.requests.length + 1;

  const pLat = Number((baseLat + (Math.random() - 0.5) * 0.08).toFixed(4));
  const pLon = Number((baseLon + (Math.random() - 0.5) * 0.10).toFixed(4));
  const dLat = Number((baseLat + (Math.random() - 0.5) * 0.08).toFixed(4));
  const dLon = Number((baseLon + (Math.random() - 0.5) * 0.10).toFixed(4));

  State.vrppdConfig.requests.push({
    id: `REQ_${num}`,
    name: `Richiesta Spedizione ${num}`,
    demand_kg: 250.0,
    pickup: {
      id: `P${num}`,
      name: `Ritiro Mittente ${num}`,
      lat: pLat,
      lon: pLon
    },
    delivery: {
      id: `D${num}`,
      name: `Consegna Destinatario ${num}`,
      lat: dLat,
      lon: dLon
    }
  });

  renderVrppdTables();
  drawVrppdCanvas('vrppdCanvas', State.vrppdConfig, State.vrppdResult || null);
  showToast(`Nuova richiesta di ritiro e consegna aggiunta!`);
}

function updateVrppdVehicle(idx, field, val) {
  if (State.vrppdConfig && State.vrppdConfig.vehicles && State.vrppdConfig.vehicles[idx]) {
    State.vrppdConfig.vehicles[idx][field] = val;
    renderVrppdTables();
  }
}

function removeVrppdVehicle(idx) {
  if (!State.vrppdConfig || !State.vrppdConfig.vehicles) return;
  State.vrppdConfig.vehicles.splice(idx, 1);
  renderVrppdTables();
  showToast('Veicolo VRPPD rimosso');
}

function addVrppdVehicleRow() {
  if (!State.vrppdConfig) return;
  if (!State.vrppdConfig.vehicles) State.vrppdConfig.vehicles = [];
  const nextNum = State.vrppdConfig.vehicles.length + 1;
  State.vrppdConfig.vehicles.push({
    name: `Furgone_Express_${nextNum}`,
    capacity: 900.0,
    fixed_cost: 85.0,
    cost_per_km: State.vrppdConfig.cost_per_km || 1.25,
    description: 'Furgone per ritiri e consegne congiunte'
  });
  renderVrppdTables();
  showToast(`Furgone_Express_${nextNum} aggiunto alla flotta VRPPD!`);
}

function updateVrppdCostPerKm(val) {
  if (State.vrppdConfig) {
    State.vrppdConfig.cost_per_km = parseFloat(val) || 1.25;
  }
}

async function solveVrppd() {
  if (!State.vrppdConfig || !State.vrppdConfig.requests || State.vrppdConfig.requests.length === 0) {
    showToast('⚠️ Inserisci almeno una richiesta di trasporto (Ritiro e Consegna)!', 4000);
    return;
  }
  const depotLat = parseFloat(State.vrppdConfig.depot?.lat);
  const depotLon = parseFloat(State.vrppdConfig.depot?.lon);
  if (isNaN(depotLat) || isNaN(depotLon)) {
    showToast('⚠️ Inserisci le coordinate del deposito VRPPD (Latitudine e Longitudine)!', 4000);
    return;
  }
  if (!State.vrppdConfig.vehicles || State.vrppdConfig.vehicles.length === 0) {
    showToast('⚠️ Aggiungi almeno un veicolo alla flotta VRPPD!', 4000);
    return;
  }

  const btn = document.getElementById('btnSolveVrppd');
  if (btn) {
    btn.disabled = true;
    btn.innerText = '⏳ Risoluzione MILP VRPPD...';
  }

  const statEl = document.getElementById('vrppdStatus');
  if (statEl) {
    statEl.innerText = 'Calcolo in corso...';
    statEl.className = 'kpi-val amber';
  }

  try {
    const totCap = (State.vrppdConfig.vehicles || []).reduce((a, b) => a + (Number(b.capacity) || 0), 0);
    const totDemand = (State.vrppdConfig.requests || []).reduce((a, b) => a + (Number(b.demand_kg) || 0), 0);

    const res = await fetch('/api/vrppd/solve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(State.vrppdConfig)
    });
    const data = await res.json();
    State.vrppdResult = data;

    // Se non ottimale o flotta insufficiente, segnala e proponi alternative
    if (!data.is_optimal || data.status === 'Infeasible' || totCap < totDemand) {
      if (statEl) {
        statEl.innerText = data.status || 'Infeasible';
        statEl.className = 'kpi-val red';
      }
      showFleetShortageModal('vrppd', {
        modelName: 'VRPPD (Ritiri & Consegne Accoppiati)',
        totalDemand: totDemand,
        totalCapacity: totCap,
        numVehicles: (State.vrppdConfig.vehicles || []).length,
        avgVehCap: 900,
        onAutoScale: autoScaleVrppdFleet,
        onCrop: filterVrppdRequestsByCapacity
      });
      return;
    }

    if (statEl) {
      statEl.innerText = data.status || 'Ottimale';
      statEl.className = data.is_optimal ? 'kpi-val green' : 'kpi-val amber';
    }

    const costEl = document.getElementById('vrppdCost');
    if (costEl) costEl.innerText = `${(data.total_cost || 0).toFixed(2)} €`;

    const servedEl = document.getElementById('vrppdServed');
    if (servedEl) servedEl.innerText = `${data.requests_served || 0} / ${data.total_requests || 0}`;

    const kmEl = document.getElementById('vrppdKm');
    if (kmEl) kmEl.innerText = `${(data.total_km || 0).toFixed(1)} km`;

    renderVrppdReportList(data);
    drawVrppdCanvas('vrppdCanvas', State.vrppdConfig, data);
    showToast(`VRPPD Ottimizzato! Costo totale: ${(data.total_cost || 0).toFixed(2)} €`);

  } catch (e) {
    console.error('Errore solve VRPPD:', e);
    showToast('Errore durante la risoluzione del modello VRPPD');
    if (statEl) {
      statEl.innerText = 'Errore';
      statEl.className = 'kpi-val red';
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerText = '⚡ Risolvi VRPPD Accoppiato';
    }
  }
}

function renderVrppdReportList(res) {
  const container = document.getElementById('vrppdReportList');
  if (!container) return;

  container.innerHTML = '';
  const vehs = res.vehicles || [];

  vehs.forEach((v, idx) => {
    const color = State.vehicleColors[idx % State.vehicleColors.length];
    const isUsed = v.used;
    const card = document.createElement('div');
    card.style.background = isUsed ? 'rgba(15, 23, 42, 0.75)' : 'rgba(15, 23, 42, 0.35)';
    card.style.border = isUsed ? `1px solid ${color}` : '1px dashed rgba(255,255,255,0.1)';
    card.style.borderRadius = '8px';
    card.style.padding = '12px 16px';
    card.style.marginBottom = '12px';

    let stopBadges = '';
    (v.detailed_stops || []).forEach(st => {
      let badgeStyle = 'background: rgba(59, 130, 246, 0.15); color: #60a5fa; border: 1px solid rgba(59, 130, 246, 0.3);';
      let icon = '🏢';
      if (st.type === 'pickup') {
        badgeStyle = 'background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.3);';
        icon = '🟢';
      } else if (st.type === 'delivery') {
        badgeStyle = 'background: rgba(249, 115, 22, 0.15); color: #fb923c; border: 1px solid rgba(249, 115, 22, 0.3);';
        icon = '🟠';
      }
      stopBadges += `
        <span style="display: inline-block; padding: 3px 8px; border-radius: 6px; font-size: 11.5px; margin: 3px 2px; ${badgeStyle}">
          ${icon} <b>${st.name}</b> (Carico a bordo: ${st.load_onboard_after} kg)
        </span> ➔
      `;
    });
    // Rimuovi ultima freccia
    stopBadges = stopBadges.replace(/➔\s*$/, '');

    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
        <div style="display: flex; align-items: center; gap: 8px;">
          <span style="width: 12px; height: 12px; border-radius: 50%; background: ${color}; display: inline-block;"></span>
          <b style="font-size: 14px; color: ${color};">${v.name}</b>
          <span style="font-size: 11px; color: var(--text-muted);">(Portata: ${v.capacity} kg)</span>
        </div>
        <div>
          ${isUsed 
            ? `<span class="code-tag" style="color: #34d399; font-weight: 700;">IN SERVIZIO</span>` 
            : `<span class="code-tag" style="color: var(--text-muted);">NON NECESSARIO</span>`}
        </div>
      </div>

      ${isUsed ? `
        <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 8px; line-height: 1.5;">
          <b>Sequenza Operativa di Visita (Ritiro ➔ Consegna):</b><br>
          <div style="margin-top: 4px;">${stopBadges}</div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; padding-top: 8px; border-top: 1px solid rgba(255,255,255,0.08); font-size: 11.5px;">
          <div><span style="color: var(--text-muted);">Km Percorsi:</span> <b>${v.km} km</b></div>
          <div><span style="color: var(--text-muted);">Costo Fisso:</span> <b>${v.fixed_cost.toFixed(2)} €</b></div>
          <div><span style="color: var(--text-muted);">Costo Marcia:</span> <b>${v.km_cost.toFixed(2)} €</b></div>
          <div><span style="color: var(--text-muted);">Costo Totale:</span> <b style="color: #34d399;">${v.total_cost.toFixed(2)} €</b></div>
          <div><span style="color: var(--text-muted);">Carico Massimo:</span> <b>${v.max_load_carried} kg</b></div>
        </div>
      ` : `
        <div style="font-size: 12px; color: var(--text-muted);">
          Mezzo lasciato a riposo in rimessa (risparmiati ${v.fixed_cost.toFixed(2)} € di ingaggio giornaliero).
        </div>
      `}
    `;
    container.appendChild(card);
  });
}

function drawVrppdCanvas(canvasId, config, result) {
  if (canvasId === 'vrppdCanvas' && window.L && document.getElementById('vrppdMap')) {
    renderLeafletRouteMap('vrppdMap', 'vrppd', config, result);
    return;
  }

  const canvas = document.getElementById(canvasId);
  if (!canvas || !config) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width = canvas.parentElement.clientWidth || 600;
  const h = canvas.height = 360;

  ctx.clearRect(0, 0, w, h);

  // Raccolta coordinate
  const pts = [];
  if (config.depot && typeof config.depot.lat === 'number' && !isNaN(config.depot.lat) && config.depot.lat !== null) pts.push(config.depot);
  (config.requests || []).forEach(r => {
    if (r.pickup && typeof r.pickup.lat === 'number' && !isNaN(r.pickup.lat) && r.pickup.lat !== null) pts.push(r.pickup);
    if (r.delivery && typeof r.delivery.lat === 'number' && !isNaN(r.delivery.lat) && r.delivery.lat !== null) pts.push(r.delivery);
  });

  if (pts.length === 0) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 1;
    ctx.fillRect(20, 14, w - 40, 28);
    ctx.strokeRect(20, 14, w - 40, 28);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 12px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Nessuna coordinata impostata. Inserisci il deposito e le richieste (P&D) per visualizzarle.', w / 2, 32);
    ctx.textAlign = 'left';
    return;
  }

  const lats = pts.map(p => p.lat);
  const lons = pts.map(p => p.lon);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);

  const pad = 40;
  const scaleX = lon => pad + ((lon - minLon) / ((maxLon - minLon) || 1)) * (w - 2 * pad);
  const scaleY = lat => (h - pad) - ((lat - minLat) / ((maxLat - minLat) || 1)) * (h - 2 * pad);

  // 1. Traccia linee tratteggiate tra coppie Ritiro (P) e Consegna (D)
  (config.requests || []).forEach(r => {
    const px = scaleX(r.pickup.lon);
    const py = scaleY(r.pickup.lat);
    const dx = scaleX(r.delivery.lon);
    const dy = scaleY(r.delivery.lat);

    ctx.save();
    ctx.setLineDash([4, 6]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(dx, dy);
    ctx.stroke();
    ctx.restore();
  });

  // 2. Disegna percorsi dei veicoli ottimizzati
  if (result && result.vehicles) {
    result.vehicles.forEach((v, vIdx) => {
      if (!v.used || !v.route_nodes || v.route_nodes.length < 2) return;
      const color = State.vehicleColors[vIdx % State.vehicleColors.length];

      const nodesMap = { [config.depot.id]: config.depot };
      (config.requests || []).forEach(r => {
        nodesMap[r.pickup.id] = r.pickup;
        nodesMap[r.delivery.id] = r.delivery;
      });

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();

      for (let i = 0; i < v.route_nodes.length; i++) {
        const nid = v.route_nodes[i];
        const nd = nodesMap[nid];
        if (!nd) continue;
        const x = scaleX(nd.lon);
        const y = scaleY(nd.lat);

        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Frecce direzionali
      for (let i = 0; i < v.route_nodes.length - 1; i++) {
        const n1 = nodesMap[v.route_nodes[i]];
        const n2 = nodesMap[v.route_nodes[i + 1]];
        if (!n1 || !n2) continue;
        const x1 = scaleX(n1.lon);
        const y1 = scaleY(n1.lat);
        const x2 = scaleX(n2.lon);
        const y2 = scaleY(n2.lat);

        const midX = (x1 + x2) / 2;
        const midY = (y1 + y2) / 2;
        const angle = Math.atan2(y2 - y1, x2 - x1);

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(midX + 7 * Math.cos(angle), midY + 7 * Math.sin(angle));
        ctx.lineTo(midX + 7 * Math.cos(angle + 2.5), midY + 7 * Math.sin(angle + 2.5));
        ctx.lineTo(midX + 7 * Math.cos(angle - 2.5), midY + 7 * Math.sin(angle - 2.5));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    });
  } else {
    // Banner informativo su canvas per VRPPD
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 1;
    ctx.fillRect(20, 14, w - 40, 28);
    ctx.strokeRect(20, 14, w - 40, 28);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 12px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('📍 Richieste caricate sulla mappa. Modifica o aggiungi punti P/D, poi premi "⚡ Risolvi" per calcolare i percorsi.', w / 2, 32);
    ctx.textAlign = 'left';
  }

  // 3. Disegna nodi Ritiro (P)
  (config.requests || []).forEach(r => {
    const x = scaleX(r.pickup.lon);
    const y = scaleY(r.pickup.lat);

    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#10b981';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#a7f3d0';
    ctx.font = 'bold 10px Outfit, sans-serif';
    ctx.fillText(`${r.pickup.id} (+${r.demand_kg}kg)`, x + 9, y - 2);
  });

  // 4. Disegna nodi Consegna (D)
  (config.requests || []).forEach(r => {
    const x = scaleX(r.delivery.lon);
    const y = scaleY(r.delivery.lat);

    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#f97316';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#fed7aa';
    ctx.font = 'bold 10px Outfit, sans-serif';
    ctx.fillText(`${r.delivery.id} (-${r.demand_kg}kg)`, x + 9, y + 10);
  });

  // 5. Deposito Centrale
  const depX = scaleX(config.depot.lon);
  const depY = scaleY(config.depot.lat);

  ctx.beginPath();
  ctx.arc(depX, depY, 14, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(59, 130, 246, 0.25)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(depX, depY, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#3b82f6';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11.5px Outfit, sans-serif';
  ctx.fillText('🏢 ' + config.depot.name, depX + 12, depY - 4);
}

// ==========================================
// 6. MODELLO MDVRP (MULTI-DEPOT VRP)
// ==========================================
async function loadMdvrpConfig() {
  if (!State.mdvrpConfig) {
    try {
      const res = await fetch('/api/mdvrp/config');
      if (res.ok) State.mdvrpConfig = await res.json();
    } catch (e) {
      console.error('Errore caricamento MDVRP:', e);
      showToast('Errore nel caricamento della configurazione MDVRP');
    }
  }
  if (!State.mdvrpConfig) {
    State.mdvrpConfig = {
      name: 'MDVRP Flotta Personalizzata',
      cost_per_km: 1.20,
      depots: [],
      customers: [],
      vehicles: []
    };
  }
  if (!State.hasImportedConfigFile && typeof syncWizardFleetToModels === 'function') {
    syncWizardFleetToModels();
  }
  renderMdvrpTables();
  renderLeafletRouteMap('mdvrpMap', 'mdvrp', State.mdvrpConfig, State.mdvrpResult || null);
  drawMdvrpCanvas('mdvrpCanvas', State.mdvrpConfig, State.mdvrpResult || null);
}

function renderMdvrpTables() {
  if (!State.mdvrpConfig) return;

  // 1. Tabella Depositi
  const depBody = document.getElementById('mdvrpDepotsBody');
  if (depBody) {
    depBody.innerHTML = '';
    const deps = State.mdvrpConfig.depots || [];

    if (deps.length === 0) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td colspan="5" style="text-align: center; padding: 20px 10px; color: var(--text-muted); font-style: italic;">
          Nessun deposito impostato. Clicca su "+ Aggiungi Deposito" o importa un file per iniziare.
        </td>
      `;
      depBody.appendChild(tr);
    } else {
      deps.forEach((d, idx) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>
            <input type="text" class="cell-inp" style="width: 100%; font-weight: 600;" value="${d.name || ''}" placeholder="Nome Deposito" onchange="updateMdvrpDepot(${idx}, 'name', this.value)">
            <small style="color: var(--text-muted); font-size: 11px;">ID: ${d.id}</small>
          </td>
          <td>
            <input type="number" step="0.0001" class="cell-inp" style="width: 78px;" value="${(d.lat !== undefined && d.lat !== null) ? d.lat : ''}" placeholder="Lat" onchange="updateMdvrpDepotCoord(${idx}, 'lat', this.value)">
          </td>
          <td>
            <input type="number" step="0.0001" class="cell-inp" style="width: 78px;" value="${(d.lon !== undefined && d.lon !== null) ? d.lon : ''}" placeholder="Lon" onchange="updateMdvrpDepotCoord(${idx}, 'lon', this.value)">
          </td>
          <td>
            <input type="color" value="${d.color || '#3b82f6'}" style="width: 32px; height: 24px; border: none; background: none; cursor: pointer;" onchange="updateMdvrpDepot(${idx}, 'color', this.value)">
          </td>
          <td style="text-align: center;">
            <button class="btn-del" onclick="removeMdvrpDepot(${idx})" title="Rimuovi deposito">✕</button>
          </td>
        `;
        depBody.appendChild(tr);
      });
    }
  }

  // 2. Tabella Clienti
  const custBody = document.getElementById('mdvrpCustomersBody');
  if (custBody) {
    custBody.innerHTML = '';
    const custs = State.mdvrpConfig.customers || [];

    if (custs.length === 0) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td colspan="5" style="text-align: center; padding: 20px 10px; color: var(--text-muted); font-style: italic;">
          Nessun cliente inserito. Clicca su "+ Aggiungi Cliente" o importa un file per iniziare.
        </td>
      `;
      custBody.appendChild(tr);
    } else {
      custs.forEach((c, idx) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>
            <input type="text" class="cell-inp" style="width: 100%; font-weight: 600;" value="${c.name || ''}" placeholder="Nome Cliente" onchange="updateMdvrpCustomer(${idx}, 'name', this.value)">
            <small style="color: var(--text-muted); font-size: 11px;">ID: ${c.id}</small>
          </td>
          <td>
            <input type="number" step="0.0001" class="cell-inp" style="width: 78px;" value="${(c.lat !== undefined && c.lat !== null) ? c.lat : ''}" placeholder="Lat" onchange="updateMdvrpCustomerCoord(${idx}, 'lat', this.value)">
          </td>
          <td>
            <input type="number" step="0.0001" class="cell-inp" style="width: 78px;" value="${(c.lon !== undefined && c.lon !== null) ? c.lon : ''}" placeholder="Lon" onchange="updateMdvrpCustomerCoord(${idx}, 'lon', this.value)">
          </td>
          <td>
            <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="10" max="20000" step="50" value="${c.demand || 0}" onchange="updateMdvrpCustomer(${idx}, 'demand', parseFloat(this.value)||100)">
          </td>
          <td style="text-align: center;">
            <button class="btn-del" onclick="removeMdvrpCustomer(${idx})" title="Rimuovi cliente">✕</button>
          </td>
        `;
        custBody.appendChild(tr);
      });
    }
  }

  // 3. Tabella Veicoli con selettore Home Depot
  const vehBody = document.getElementById('mdvrpVehiclesBody');
  if (vehBody) {
    vehBody.innerHTML = '';
    const vehs = State.mdvrpConfig.vehicles || [];
    const deps = State.mdvrpConfig.depots || [];

    vehs.forEach((v, idx) => {
      let depotOptions = '<option value="">-- Seleziona Deposito --</option>';
      deps.forEach(d => {
        depotOptions += `<option value="${d.id}" ${v.home_depot === d.id ? 'selected' : ''}>${d.name || d.id}</option>`;
      });

      const kmCost = (v.cost_per_km !== undefined && v.cost_per_km !== null) ? v.cost_per_km : (State.mdvrpConfig.cost_per_km || 1.20);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>
          <input type="text" class="cell-inp" style="width: 100%; font-weight: 600;" value="${v.name || ''}" onchange="updateMdvrpVehicle(${idx}, 'name', this.value)">
        </td>
        <td>
          <select class="cell-inp" style="width: 100%;" onchange="updateMdvrpVehicle(${idx}, 'home_depot', this.value)">
            ${depotOptions}
          </select>
        </td>
        <td>
          <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="100" max="40000" step="50" value="${v.capacity}" onchange="updateMdvrpVehicle(${idx}, 'capacity', parseFloat(this.value)||1000)">
        </td>
        <td>
          <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="0" max="1000" step="5" value="${v.fixed_cost}" onchange="updateMdvrpVehicle(${idx}, 'fixed_cost', parseFloat(this.value)||0)">
        </td>
        <td>
          <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="0.1" max="10" step="0.05" value="${kmCost}" onchange="updateMdvrpVehicle(${idx}, 'cost_per_km', parseFloat(this.value)||1.20)">
        </td>
        <td style="text-align: center;">
          <button class="btn-del" onclick="removeMdvrpVehicle(${idx})" title="Rimuovi veicolo">✕</button>
        </td>
      `;
      vehBody.appendChild(tr);
    });
  }

  // Costo al km
  const kmInp = document.getElementById('mdvrpCostPerKm');
  if (kmInp && State.mdvrpConfig.cost_per_km !== undefined) {
    kmInp.value = State.mdvrpConfig.cost_per_km;
  }

  // Bilancio capacità vs domanda
  updateMdvrpFleetCapacitySummary();
}

function updateMdvrpFleetCapacitySummary() {
  const sumEl = document.getElementById('mdvrpFleetCapacitySummary');
  if (!sumEl || !State.mdvrpConfig) return;

  const totCap = (State.mdvrpConfig.vehicles || []).reduce((a, b) => a + (Number(b.capacity) || 0), 0);
  const totDemand = (State.mdvrpConfig.customers || []).reduce((a, b) => a + (Number(b.demand) || 0), 0);

  if (totCap < totDemand) {
    const missing = totDemand - totCap;
    sumEl.style.background = 'rgba(239, 68, 68, 0.15)';
    sumEl.style.borderColor = 'rgba(239, 68, 68, 0.4)';
    sumEl.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 8px;">
        <div>
          <span style="color: #f87171; font-weight: 700;">⚠️ Portata Flotta Multi-Sito Insufficiente!</span> 
          Portata: <b>${totCap.toLocaleString()} kg</b> &lt; Domanda: <b>${totDemand.toLocaleString()} kg</b> (Mancano ${missing.toLocaleString()} kg).
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button class="btn btn-sm btn-primary" onclick="autoScaleMdvrpFleet(false)" style="font-size: 11.5px; padding: 4px 10px;">
            ⚡ Adatta Flotta Automaticamente
          </button>
          <button class="btn btn-sm btn-secondary" onclick="filterMdvrpCustomersByCapacity(false)" style="font-size: 11.5px; padding: 4px 10px;">
            ✂️ Riduci Clienti per Flotta Attuale
          </button>
        </div>
      </div>
    `;
  } else {
    const marginPct = totDemand > 0 ? (((totCap / totDemand) - 1) * 100).toFixed(0) : 0;
    sumEl.style.background = 'rgba(16, 185, 129, 0.1)';
    sumEl.style.borderColor = 'rgba(16, 185, 129, 0.3)';
    sumEl.innerHTML = `
      <span style="color: #34d399; font-weight: 700;">✅ Flotta Idonea:</span> 
      Portata Flotta <b>${totCap.toLocaleString()} kg</b> per <b>${totDemand.toLocaleString()} kg</b> di domanda (Margine: +${marginPct}%).
    `;
  }
}

function autoScaleMdvrpFleet(andSolve = false) {
  if (!State.mdvrpConfig) return;
  const totCap = (State.mdvrpConfig.vehicles || []).reduce((a, b) => a + (Number(b.capacity) || 0), 0);
  const totDemand = (State.mdvrpConfig.customers || []).reduce((a, b) => a + (Number(b.demand) || 0), 0);
  const missing = Math.max(0, (totDemand * 1.15) - totCap);
  const stdCap = 2500;
  const numToAdd = Math.max(1, Math.ceil(missing / stdCap));
  const deps = State.mdvrpConfig.depots || [];

  for (let i = 0; i < numToAdd; i++) {
    const nextNum = (State.mdvrpConfig.vehicles || []).length + 1;
    const assignedDep = deps.length > 0 ? deps[i % deps.length].id : 'DEP_1';
    State.mdvrpConfig.vehicles.push({
      name: `Camion_MD_${nextNum}`,
      home_depot: assignedDep,
      capacity: stdCap,
      fixed_cost: 80.0,
      cost_per_km: State.mdvrpConfig.cost_per_km || 1.20
    });
  }
  renderMdvrpTables();
  showToast(`Aggiunti ${numToAdd} camion alla flotta multi-deposito!`);
  if (andSolve) {
    solveMdvrp();
  }
}

function filterMdvrpCustomersByCapacity(andSolve = false) {
  if (!State.mdvrpConfig) return;
  const totalCapacity = (State.mdvrpConfig.vehicles || []).reduce((acc, v) => acc + (parseFloat(v.capacity) || 0), 0);
  const deps = State.mdvrpConfig.depots || [];

  const sorted = [...(State.mdvrpConfig.customers || [])].sort((a, b) => {
    const minDa = deps.length > 0 ? Math.min(...deps.map(d => Math.hypot(a.lat - d.lat, a.lon - d.lon))) : 0;
    const minDb = deps.length > 0 ? Math.min(...deps.map(d => Math.hypot(b.lat - d.lat, b.lon - d.lon))) : 0;
    return minDa - minDb;
  });

  let accumulated = 0;
  const kept = [];
  for (const c of sorted) {
    if (accumulated + (c.demand || 0) <= totalCapacity) {
      kept.push(c);
      accumulated += (c.demand || 0);
    }
  }
  if (kept.length === 0 && sorted.length > 0) kept.push(sorted[0]);

  State.mdvrpConfig.customers = kept;
  renderMdvrpTables();
  drawMdvrpCanvas('mdvrpCanvas', State.mdvrpConfig, null);
  showToast(`Clienti ridotti a ${kept.length} per la capacità attuale dei mezzi.`);
  if (andSolve) {
    solveMdvrp();
  }
}

function updateMdvrpDepot(idx, field, val) {
  if (State.mdvrpConfig && State.mdvrpConfig.depots && State.mdvrpConfig.depots[idx]) {
    State.mdvrpConfig.depots[idx][field] = val;
    drawMdvrpCanvas('mdvrpCanvas', State.mdvrpConfig, State.mdvrpResult || null);
  }
}

function updateMdvrpDepotCoord(idx, coord, val) {
  if (State.mdvrpConfig && State.mdvrpConfig.depots && State.mdvrpConfig.depots[idx]) {
    const num = parseFloat(val);
    State.mdvrpConfig.depots[idx][coord] = isNaN(num) ? null : num;
    drawMdvrpCanvas('mdvrpCanvas', State.mdvrpConfig, State.mdvrpResult || null);
  }
}

function removeMdvrpDepot(idx) {
  if (!State.mdvrpConfig || !State.mdvrpConfig.depots) return;
  const removedId = State.mdvrpConfig.depots[idx].id;
  State.mdvrpConfig.depots.splice(idx, 1);

  // Se qualche veicolo aveva questo home_depot, riassegnalo al primo disponibile o vuoto
  const fallback = State.mdvrpConfig.depots.length > 0 ? State.mdvrpConfig.depots[0].id : '';
  (State.mdvrpConfig.vehicles || []).forEach(v => {
    if (v.home_depot === removedId) v.home_depot = fallback;
  });

  renderMdvrpTables();
  drawMdvrpCanvas('mdvrpCanvas', State.mdvrpConfig, State.mdvrpResult || null);
  showToast('Deposito MDVRP rimosso');
}

function addMdvrpDepotRow() {
  if (!State.mdvrpConfig) return;
  if (!State.mdvrpConfig.depots) State.mdvrpConfig.depots = [];
  const num = State.mdvrpConfig.depots.length + 1;
  const colors = ['#3b82f6', '#10b981', '#8b5cf6', '#ec4899', '#f59e0b'];
  const firstDep = State.mdvrpConfig.depots.find(d => typeof d.lat === 'number' && !isNaN(d.lat) && d.lat !== null);
  const baseLat = firstDep ? firstDep.lat : 45.4642;
  const baseLon = firstDep ? firstDep.lon : 9.1900;

  const newDepId = `DEP_${num}`;
  State.mdvrpConfig.depots.push({
    id: newDepId,
    name: `Magazzino Hub ${num}`,
    lat: Number((baseLat + (Math.random() - 0.5) * 0.15).toFixed(4)),
    lon: Number((baseLon + (Math.random() - 0.5) * 0.18).toFixed(4)),
    color: colors[(num - 1) % colors.length]
  });

  // Se ci sono veicoli senza deposito, assegna questo nuovo deposito
  (State.mdvrpConfig.vehicles || []).forEach(v => {
    if (!v.home_depot) v.home_depot = newDepId;
  });

  renderMdvrpTables();
  drawMdvrpCanvas('mdvrpCanvas', State.mdvrpConfig, State.mdvrpResult || null);
  showToast(`Nuovo magazzino hub aggiunto!`);
}

function updateMdvrpCustomer(idx, field, val) {
  if (State.mdvrpConfig && State.mdvrpConfig.customers && State.mdvrpConfig.customers[idx]) {
    State.mdvrpConfig.customers[idx][field] = val;
    drawMdvrpCanvas('mdvrpCanvas', State.mdvrpConfig, State.mdvrpResult || null);
  }
}

function updateMdvrpCustomerCoord(idx, coord, val) {
  if (State.mdvrpConfig && State.mdvrpConfig.customers && State.mdvrpConfig.customers[idx]) {
    const num = parseFloat(val);
    State.mdvrpConfig.customers[idx][coord] = isNaN(num) ? null : num;
    drawMdvrpCanvas('mdvrpCanvas', State.mdvrpConfig, State.mdvrpResult || null);
  }
}

function removeMdvrpCustomer(idx) {
  if (!State.mdvrpConfig || !State.mdvrpConfig.customers) return;
  State.mdvrpConfig.customers.splice(idx, 1);
  renderMdvrpTables();
  drawMdvrpCanvas('mdvrpCanvas', State.mdvrpConfig, State.mdvrpResult || null);
  showToast('Cliente MDVRP rimosso');
}

function addMdvrpCustomerRow() {
  if (!State.mdvrpConfig) return;
  if (!State.mdvrpConfig.customers) State.mdvrpConfig.customers = [];
  const num = State.mdvrpConfig.customers.length + 1;
  const firstDep = (State.mdvrpConfig.depots || []).find(d => typeof d.lat === 'number' && !isNaN(d.lat) && d.lat !== null);
  const baseLat = firstDep ? firstDep.lat : 45.4642;
  const baseLon = firstDep ? firstDep.lon : 9.1900;

  State.mdvrpConfig.customers.push({
    id: `CUST_${num}`,
    name: `Punto Consegna ${num}`,
    lat: Number((baseLat + (Math.random() - 0.5) * 0.20).toFixed(4)),
    lon: Number((baseLon + (Math.random() - 0.5) * 0.25).toFixed(4)),
    demand: 350.0
  });

  renderMdvrpTables();
  drawMdvrpCanvas('mdvrpCanvas', State.mdvrpConfig, State.mdvrpResult || null);
  showToast(`Nuovo cliente MDVRP aggiunto!`);
}

function updateMdvrpVehicle(idx, field, val) {
  if (State.mdvrpConfig && State.mdvrpConfig.vehicles && State.mdvrpConfig.vehicles[idx]) {
    State.mdvrpConfig.vehicles[idx][field] = val;
    renderMdvrpTables();
  }
}

function removeMdvrpVehicle(idx) {
  if (!State.mdvrpConfig || !State.mdvrpConfig.vehicles) return;
  State.mdvrpConfig.vehicles.splice(idx, 1);
  renderMdvrpTables();
  showToast('Veicolo MDVRP rimosso');
}

function addMdvrpVehicleRow() {
  if (!State.mdvrpConfig) return;
  if (!State.mdvrpConfig.vehicles) State.mdvrpConfig.vehicles = [];
  const nextNum = State.mdvrpConfig.vehicles.length + 1;
  const defaultDep = (State.mdvrpConfig.depots && State.mdvrpConfig.depots[0]) ? State.mdvrpConfig.depots[0].id : '';

  State.mdvrpConfig.vehicles.push({
    name: `Camion_MD_${nextNum}`,
    home_depot: defaultDep,
    capacity: 2500.0,
    fixed_cost: 80.0,
    cost_per_km: State.mdvrpConfig.cost_per_km || 1.20
  });

  renderMdvrpTables();
  showToast(`Camion_MD_${nextNum} aggiunto alla flotta MDVRP!`);
}

function updateMdvrpCostPerKm(val) {
  if (State.mdvrpConfig) {
    State.mdvrpConfig.cost_per_km = parseFloat(val) || 1.20;
  }
}

async function solveMdvrp() {
  if (!State.mdvrpConfig || !State.mdvrpConfig.depots || State.mdvrpConfig.depots.length === 0) {
    showToast('⚠️ Inserisci almeno un deposito base per il modello MDVRP!', 4000);
    return;
  }
  const hasValidDepot = State.mdvrpConfig.depots.some(d => typeof d.lat === 'number' && !isNaN(d.lat) && d.lat !== null && typeof d.lon === 'number' && !isNaN(d.lon) && d.lon !== null);
  if (!hasValidDepot) {
    showToast('⚠️ Inserisci le coordinate valide (Lat/Lon) per almeno un deposito!', 4000);
    return;
  }
  if (!State.mdvrpConfig.customers || State.mdvrpConfig.customers.length === 0) {
    showToast('⚠️ Inserisci almeno un cliente per ottimizzare il modello MDVRP!', 4000);
    return;
  }
  if (!State.mdvrpConfig.vehicles || State.mdvrpConfig.vehicles.length === 0) {
    showToast('⚠️ Aggiungi almeno un veicolo alla flotta MDVRP!', 4000);
    return;
  }

  const btn = document.getElementById('btnSolveMdvrp');
  if (btn) {
    btn.disabled = true;
    btn.innerText = '⏳ Risoluzione MILP Multi-Sito...';
  }

  const statEl = document.getElementById('mdvrpStatus');
  if (statEl) {
    statEl.innerText = 'Calcolo in corso...';
    statEl.className = 'kpi-val amber';
  }

  try {
    const totCap = (State.mdvrpConfig.vehicles || []).reduce((a, b) => a + (Number(b.capacity) || 0), 0);
    const totDemand = (State.mdvrpConfig.customers || []).reduce((a, b) => a + (Number(b.demand) || 0), 0);

    const res = await fetch('/api/mdvrp/solve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(State.mdvrpConfig)
    });
    const data = await res.json();
    State.mdvrpResult = data;

    // Se non ottimale o flotta insufficiente, segnala e proponi alternative
    if (!data.is_optimal || data.status === 'Infeasible' || totCap < totDemand) {
      if (statEl) {
        statEl.innerText = data.status || 'Infeasible';
        statEl.className = 'kpi-val red';
      }
      showFleetShortageModal('mdvrp', {
        modelName: 'MDVRP (Multi-Deposito)',
        totalDemand: totDemand,
        totalCapacity: totCap,
        numVehicles: (State.mdvrpConfig.vehicles || []).length,
        avgVehCap: 2500,
        onAutoScale: autoScaleMdvrpFleet,
        onCrop: filterMdvrpCustomersByCapacity
      });
      return;
    }

    if (statEl) {
      statEl.innerText = data.status || 'Ottimale';
      statEl.className = data.is_optimal ? 'kpi-val green' : 'kpi-val amber';
    }

    const costEl = document.getElementById('mdvrpCost');
    if (costEl) costEl.innerText = `${(data.total_cost || 0).toFixed(2)} €`;

    const depEl = document.getElementById('mdvrpDepotsCount');
    if (depEl) depEl.innerText = `${(data.depots_used || []).length} / ${(data.depots || []).length}`;

    const kmEl = document.getElementById('mdvrpKm');
    if (kmEl) kmEl.innerText = `${(data.total_km || 0).toFixed(1)} km`;

    renderMdvrpReportList(data);
    drawMdvrpCanvas('mdvrpCanvas', State.mdvrpConfig, data);
    showToast(`MDVRP Ottimizzato con successo! Costo: ${(data.total_cost || 0).toFixed(2)} €`);

  } catch (e) {
    console.error('Errore solve MDVRP:', e);
    showToast('Errore durante la risoluzione del modello MDVRP');
    if (statEl) {
      statEl.innerText = 'Errore';
      statEl.className = 'kpi-val red';
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerText = '⚡ Risolvi MDVRP Multi-Sito';
    }
  }
}

function renderMdvrpReportList(res) {
  const container = document.getElementById('mdvrpReportList');
  if (!container) return;

  container.innerHTML = '';
  const vehs = res.vehicles || [];

  // Mappa colori depositi
  const depColors = {};
  (res.depots || []).forEach(d => {
    depColors[d.id] = d.color || '#3b82f6';
  });

  vehs.forEach((v, idx) => {
    const depColor = depColors[v.home_depot] || State.vehicleColors[idx % State.vehicleColors.length];
    const isUsed = v.used;
    const card = document.createElement('div');
    card.style.background = isUsed ? 'rgba(15, 23, 42, 0.75)' : 'rgba(15, 23, 42, 0.35)';
    card.style.border = isUsed ? `1px solid ${depColor}` : '1px dashed rgba(255,255,255,0.1)';
    card.style.borderRadius = '8px';
    card.style.padding = '12px 16px';
    card.style.marginBottom = '12px';

    let stopBadges = '';
    (v.stops || []).forEach(st => {
      let isDepot = st.is_depot;
      let badgeStyle = isDepot 
        ? `background: rgba(59, 130, 246, 0.2); color: #60a5fa; border: 1px solid rgba(59, 130, 246, 0.4);`
        : `background: rgba(168, 85, 247, 0.15); color: #c084fc; border: 1px solid rgba(168, 85, 247, 0.3);`;
      let icon = isDepot ? '🏢' : '📍';
      stopBadges += `
        <span style="display: inline-block; padding: 3px 8px; border-radius: 6px; font-size: 11.5px; margin: 3px 2px; ${badgeStyle}">
          ${icon} <b>${st.name}</b> ${!isDepot ? `(${st.demand} kg)` : ''}
        </span> ➔
      `;
    });
    stopBadges = stopBadges.replace(/➔\s*$/, '');

    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
        <div style="display: flex; align-items: center; gap: 8px;">
          <span style="width: 12px; height: 12px; border-radius: 3px; background: ${depColor}; display: inline-block;"></span>
          <b style="font-size: 14px; color: ${depColor};">${v.name}</b>
          <span class="code-tag" style="background: rgba(255,255,255,0.05); color: var(--text-secondary); font-size: 11px;">
            Home Depot: ${v.home_depot}
          </span>
        </div>
        <div>
          ${isUsed 
            ? `<span class="code-tag" style="color: #34d399; font-weight: 700;">IN MISSIONE</span>` 
            : `<span class="code-tag" style="color: var(--text-muted);">NON ASSEGNATO</span>`}
        </div>
      </div>

      ${isUsed ? `
        <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 8px; line-height: 1.5;">
          <b>Itinerario di Partenza e Rientro nel Deposito:</b><br>
          <div style="margin-top: 4px;">${stopBadges}</div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; padding-top: 8px; border-top: 1px solid rgba(255,255,255,0.08); font-size: 11.5px;">
          <div><span style="color: var(--text-muted);">Km Percorsi:</span> <b>${v.km} km</b></div>
          <div><span style="color: var(--text-muted);">Carico Servito:</span> <b>${v.total_load} / ${v.capacity} kg</b></div>
          <div><span style="color: var(--text-muted);">Costo Fisso:</span> <b>${v.fixed_cost.toFixed(2)} €</b></div>
          <div><span style="color: var(--text-muted);">Costo Marcia:</span> <b>${v.km_cost.toFixed(2)} €</b></div>
          <div><span style="color: var(--text-muted);">Costo Totale:</span> <b style="color: #34d399;">${v.total_cost.toFixed(2)} €</b></div>
        </div>
      ` : `
        <div style="font-size: 12px; color: var(--text-muted);">
          Veicolo rimasto parcheggiato nel magazzino ${v.home_depot} (costo fisso azzerato).
        </div>
      `}
    `;
    container.appendChild(card);
  });
}

function drawMdvrpCanvas(canvasId, config, result) {
  if (canvasId === 'mdvrpCanvas' && window.L && document.getElementById('mdvrpMap')) {
    renderLeafletRouteMap('mdvrpMap', 'mdvrp', config, result);
    return;
  }

  const canvas = document.getElementById(canvasId);
  if (!canvas || !config) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width = canvas.parentElement.clientWidth || 600;
  const h = canvas.height = 360;

  ctx.clearRect(0, 0, w, h);

  const pts = [];
  (config.depots || []).forEach(d => {
    if (typeof d.lat === 'number' && !isNaN(d.lat) && d.lat !== null) pts.push(d);
  });
  (config.customers || []).forEach(c => {
    if (typeof c.lat === 'number' && !isNaN(c.lat) && c.lat !== null) pts.push(c);
  });

  if (pts.length === 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.fillRect(w / 2 - 230, 16, 460, 32);
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.4)';
    ctx.strokeRect(w / 2 - 230, 16, 460, 32);
    ctx.fillStyle = '#93c5fd';
    ctx.font = '12px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Nessuna coordinata impostata. Inserisci i depositi e i clienti per visualizzarli.', w / 2, 36);
    ctx.restore();
    return;
  }

  const lats = pts.map(p => p.lat);
  const lons = pts.map(p => p.lon);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);

  const pad = 40;
  const scaleX = lon => pad + ((lon - minLon) / ((maxLon - minLon) || 1)) * (w - 2 * pad);
  const scaleY = lat => (h - pad) - ((lat - minLat) / ((maxLat - minLat) || 1)) * (h - 2 * pad);

  // Mappa nodi
  const nodesMap = {};
  (config.depots || []).forEach(d => nodesMap[d.id] = d);
  (config.customers || []).forEach(c => nodesMap[c.id] = c);

  // Mappa colori depositi
  const depColors = {};
  (config.depots || []).forEach(d => {
    depColors[d.id] = d.color || '#3b82f6';
  });

  // 1. Tracciamento tratte dei veicoli
  if (result && result.vehicles) {
    result.vehicles.forEach((v, idx) => {
      if (!v.used || !v.route_nodes || v.route_nodes.length < 2) return;
      const strokeColor = depColors[v.home_depot] || State.vehicleColors[idx % State.vehicleColors.length];

      ctx.save();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();

      for (let i = 0; i < v.route_nodes.length; i++) {
        const nid = v.route_nodes[i];
        const nd = nodesMap[nid];
        if (!nd) continue;
        const x = scaleX(nd.lon);
        const y = scaleY(nd.lat);

        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Frecce direzionali
      for (let i = 0; i < v.route_nodes.length - 1; i++) {
        const n1 = nodesMap[v.route_nodes[i]];
        const n2 = nodesMap[v.route_nodes[i + 1]];
        if (!n1 || !n2) continue;
        const x1 = scaleX(n1.lon);
        const y1 = scaleY(n1.lat);
        const x2 = scaleX(n2.lon);
        const y2 = scaleY(n2.lat);

        const midX = (x1 + x2) / 2;
        const midY = (y1 + y2) / 2;
        const angle = Math.atan2(y2 - y1, x2 - x1);

        ctx.fillStyle = strokeColor;
        ctx.beginPath();
        ctx.moveTo(midX + 6 * Math.cos(angle), midY + 6 * Math.sin(angle));
        ctx.lineTo(midX + 6 * Math.cos(angle + 2.5), midY + 6 * Math.sin(angle + 2.5));
        ctx.lineTo(midX + 6 * Math.cos(angle - 2.5), midY + 6 * Math.sin(angle - 2.5));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    });
  } else {
    // Banner indicatore stato coordinate
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.fillRect(w / 2 - 230, 16, 460, 32);
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.4)';
    ctx.strokeRect(w / 2 - 230, 16, 460, 32);
    ctx.fillStyle = '#93c5fd';
    ctx.font = '12px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('📍 Coordinate caricate sulla mappa. Premi "⚡ Risolvi" per calcolare i percorsi', w / 2, 36);
    ctx.restore();
  }

  // 2. Disegna Clienti
  (config.customers || []).forEach(c => {
    const x = scaleX(c.lon);
    const y = scaleY(c.lat);

    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#a78bfa';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#ddd6fe';
    ctx.font = 'bold 10px Outfit, sans-serif';
    ctx.fillText(`${c.name} (${c.demand}kg)`, x + 8, y + 3);
  });

  // 3. Disegna Depositi (Grandi quadrati colorati)
  (config.depots || []).forEach(d => {
    const x = scaleX(d.lon);
    const y = scaleY(d.lat);
    const dColor = d.color || '#3b82f6';

    // Alone esterno
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.fillRect(x - 14, y - 14, 28, 28);

    // Quadrato deposito
    ctx.fillStyle = dColor;
    ctx.fillRect(x - 10, y - 10, 20, 20);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 10, y - 10, 20, 20);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px Outfit, sans-serif';
    ctx.fillText('🏢 ' + d.name, x + 14, y + 4);
  });
}

// ==========================================
// 8. MODELLO PCARP: RACCOLTA SETTIMANALE DIFFERENZIATA (OSM + MILP + PESO/VOLUME)
// ==========================================
const PCARP_DAYS = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
const PCARP_DAY_SHORT = {
  'Lunedì': 'Lun',
  'Martedì': 'Mar',
  'Mercoledì': 'Mer',
  'Giovedì': 'Gio',
  'Venerdì': 'Ven',
  'Sabato': 'Sab'
};
const PCARP_DEFAULT_FRACTIONS = {
  'Lunedì':    { fraction: 'Organico / Umido',      short: 'Umido',    color: '#10b981', density_kg_m3: 450 },
  'Martedì':   { fraction: 'Carta & Cartone',       short: 'Carta',    color: '#38bdf8', density_kg_m3: 210 },
  'Mercoledì': { fraction: 'Plastica & Metalli',    short: 'Plastica', color: '#fbbf24', density_kg_m3: 115 },
  'Giovedì':   { fraction: 'Organico / Umido',      short: 'Umido',    color: '#10b981', density_kg_m3: 450 },
  'Venerdì':   { fraction: 'Secco Indifferenziato', short: 'Secco',    color: '#a855f7', density_kg_m3: 250 },
  'Sabato':    { fraction: 'Vetro & Sfalci',        short: 'Vetro',    color: '#06b6d4', density_kg_m3: 580 }
};
const PCARP_PROFILE_DEFAULT_DAYS = {
  commercial: { freq: 3, days: ['Lunedì', 'Mercoledì', 'Venerdì'], label: '🏬 Comm.' },
  res_high:   { freq: 3, days: ['Martedì', 'Giovedì', 'Sabato'],   label: '🏘️ Alta D.' },
  res_std:    { freq: 2, days: ['Lunedì', 'Giovedì'],              label: '🏠 Resid.' },
  rural:      { freq: 1, days: ['Mercoledì'],                      label: '🌾 Perif.' }
};
const PCARP_FREQ_DEFAULT_DAYS = {
  1: ['Mercoledì'],
  2: ['Lunedì', 'Giovedì'],
  3: ['Lunedì', 'Mercoledì', 'Venerdì'],
  4: ['Lunedì', 'Martedì', 'Giovedì', 'Venerdì'],
  6: ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato']
};

State.pcarpCustomFleet = false;
State.pcarpMapAddMode = false;
State.pcarpMapAddPoints = [];
State.pcarpMapTempMarkers = [];

function ensurePcarpConfigReady() {
  if (State.pcarpConfig && State.pcarpConfig.config && Array.isArray(State.pcarpConfig.config.streets)) {
    State.pcarpConfig = State.pcarpConfig.config;
  }
  if (!State.pcarpConfig || typeof State.pcarpConfig !== 'object') {
    State.pcarpConfig = {
      name: 'Calendario Settimanale PCARP',
      place_name: 'Treviso Centro',
      depot_node: 0,
      depot: { id: 0, name: 'Cantiere Operativo Centrale', lat: 45.6652, lon: 12.2385 },
      days: PCARP_DAYS.slice(),
      fractions_schedule: JSON.parse(JSON.stringify(PCARP_DEFAULT_FRACTIONS)),
      nodes: [{ id: 0, name: 'Cantiere Operativo Centrale', lat: 45.6652, lon: 12.2385 }],
      vehicles: [
        { name: 'Compattatore_Settimanale_1', capacity_kg: 4000, volume_m3: 16.0, fixed_cost: 120.0, cost_per_km: 1.40 }
      ],
      streets: []
    };
  }
  if (!Array.isArray(State.pcarpConfig.vehicles)) State.pcarpConfig.vehicles = [];
  if (!Array.isArray(State.pcarpConfig.streets)) State.pcarpConfig.streets = [];
  if (!Array.isArray(State.pcarpConfig.nodes)) State.pcarpConfig.nodes = [];
  if (!State.pcarpConfig.depot) {
    State.pcarpConfig.depot = { id: 0, name: 'Cantiere Operativo Centrale', lat: 45.6652, lon: 12.2385 };
  }
  if (!State.pcarpConfig.fractions_schedule) {
    State.pcarpConfig.fractions_schedule = JSON.parse(JSON.stringify(PCARP_DEFAULT_FRACTIONS));
  }
  State.pcarpConfig.vehicles.forEach(v => {
    const cap = parseFloat(v.capacity_kg || v.capacity || 4000) || 4000;
    v.capacity_kg = cap;
    if (!v.volume_m3 || isNaN(parseFloat(v.volume_m3))) {
      v.volume_m3 = Math.round((cap / 250.0) * 10) / 10;
    }
  });
}

async function loadPcarpConfig() {
  try {
    const res = await fetch('/api/pcarp/config');
    if (!res.ok) throw new Error('Errore caricamento config PCARP: ' + res.statusText);
    const raw = await res.json();
    State.pcarpConfig = (raw && raw.config && Array.isArray(raw.config.streets)) ? raw.config : raw;
    ensurePcarpConfigReady();

    renderPcarpTables();
    renderPcarpLeafletMap(State.pcarpConfig, State.pcarpResult || null, true);
  } catch (err) {
    console.error('Errore loadPcarpConfig:', err);
    ensurePcarpConfigReady();
    renderPcarpTables();
    renderPcarpLeafletMap(State.pcarpConfig, State.pcarpResult || null, true);
  }
}

function renderPcarpTables(highlightTarget) {
  ensurePcarpConfigReady();

  // Aggiorna badge Comune attivo
  const placeBadge = document.getElementById('pcarpPlaceBadge');
  if (placeBadge) {
    const pName = State.pcarpConfig.place_name || State.pcarpConfig.name || 'Scenario Personalizzato';
    placeBadge.innerText = `📍 ${pName}`;
  }

  // Riepilogo conteggio strade (raccolta vs raccordi di transito)
  const allStreets = State.pcarpConfig.streets || [];
  const serviceStreets = allStreets.filter(s => (parseFloat(s.demand_kg) || 0) > 0 && s.user_type !== 'transit');
  const transitStreets = allStreets.length - serviceStreets.length;
  const commCount = serviceStreets.filter(s => s.user_type === 'commercial').length;
  const countSummary = document.getElementById('pcarpStreetsCountSummary');
  if (countSummary) {
    countSummary.innerText = `🛣️ ${serviceStreets.length} vie in raccolta (${commCount} comm., ${serviceStreets.length - commCount} resid./altre)` +
      (transitStreets > 0 ? ` + ${transitStreets} archi stradali di transito` : '');
  }

  // 1. Tabella Veicoli PCARP
  const vehTbody = document.getElementById('pcarpVehiclesBody');
  if (vehTbody) {
    vehTbody.innerHTML = '';
    (State.pcarpConfig.vehicles || []).forEach((v, idx) => {
      const tr = document.createElement('tr');
      if (highlightTarget && highlightTarget.type === 'vehicle' && highlightTarget.idx === idx) {
        tr.style.background = 'rgba(56, 189, 248, 0.22)';
        tr.style.transition = 'background 1.2s ease';
        setTimeout(() => { tr.style.background = ''; }, 1600);
      }
      const capVal = parseFloat(v.capacity_kg || v.capacity || 4000) || 4000;
      const volVal = parseFloat(v.volume_m3) || (Math.round((capVal / 250.0) * 10) / 10);
      tr.innerHTML = `
        <td>
          <input type="text" class="cell-inp" style="width: 100%; font-weight: 600;" value="${(v.name || 'Compattatore_' + (idx + 1)).replace(/"/g, '&quot;')}" onchange="updatePcarpVehicle(${idx}, 'name', this.value)">
        </td>
        <td>
          <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="200" max="50000" step="100" value="${capVal}" onchange="updatePcarpVehicle(${idx}, 'capacity_kg', parseFloat(this.value)||4000)">
        </td>
        <td>
          <input type="number" class="cell-inp" style="width: 100%; text-align: right; color: #38bdf8;" min="2" max="120" step="0.5" value="${volVal}" onchange="updatePcarpVehicle(${idx}, 'volume_m3', parseFloat(this.value)||16)">
        </td>
        <td>
          <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="0" max="2000" step="5" value="${v.fixed_cost ?? 120}" onchange="updatePcarpVehicle(${idx}, 'fixed_cost', parseFloat(this.value)||0)">
        </td>
        <td>
          <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="0.1" max="15" step="0.05" value="${v.cost_per_km ?? 1.40}" onchange="updatePcarpVehicle(${idx}, 'cost_per_km', parseFloat(this.value)||1.4)">
        </td>
        <td style="text-align: center;">
          <button type="button" class="btn btn-secondary btn-sm" style="padding: 2px 7px; color: #ef4444;" onclick="removePcarpVehicle(${idx})" title="Rimuovi compattatore">✕</button>
        </td>
      `;
      vehTbody.appendChild(tr);
    });
    if (highlightTarget && highlightTarget.type === 'vehicle') {
      const wrap = document.getElementById('pcarpVehiclesTableWrap');
      if (wrap) wrap.scrollTop = wrap.scrollHeight;
    }
  }

  // 2. Tabella Stradario Settimanale PCARP
  const strTbody = document.getElementById('pcarpStreetsBody');
  if (strTbody) {
    strTbody.innerHTML = '';
    const searchVal = (document.getElementById('pcarpStreetSearch')?.value || '').trim().toLowerCase();
    const fracSched = State.pcarpConfig.fractions_schedule || PCARP_DEFAULT_FRACTIONS;

    allStreets.forEach((s, realIdx) => {
      const isTransitOnly = ((parseFloat(s.demand_kg) || 0) <= 0 && (s.user_type === 'transit' || s.zone_type === 'transit' || s.id === 'R0'));
      if (isTransitOnly) return; // Gli archi di puro raccordo stradale restano nel grafo ma non intasano la tabella utenze

      const sName = String(s.name || ('Via ' + (s.id || realIdx + 1)));
      if (searchVal && !sName.toLowerCase().includes(searchVal)) return;

      const tr = document.createElement('tr');
      if (highlightTarget && highlightTarget.type === 'street' && highlightTarget.idx === realIdx) {
        tr.style.background = 'rgba(16, 185, 129, 0.22)';
        tr.style.transition = 'background 1.2s ease';
        setTimeout(() => { tr.style.background = ''; }, 1800);
      }

      const curDays = Array.isArray(s.days) ? s.days : [];
      const uType = (s.user_type && PCARP_PROFILE_DEFAULT_DAYS[s.user_type]) ? s.user_type : 'res_std';
      const freqVal = parseInt(s.freq_per_week) || curDays.length || 2;

      let pillsHtml = `<div style="display: flex; gap: 3px; flex-wrap: wrap; align-items: center;">`;
      PCARP_DAYS.forEach(d => {
        const isSelected = curDays.includes(d);
        const fCol = (fracSched[d] && fracSched[d].color) ? fracSched[d].color : '#3b82f6';
        const activeStyle = isSelected
          ? `background: ${fCol}; border-color: ${fCol}; color: #06101e; font-weight: 800;`
          : `background: rgba(15,23,42,0.7); color: #94a3b8;`;
        pillsHtml += `
          <button type="button" class="btn btn-sm"
            style="padding: 2px 5px; font-size: 10.5px; border-radius: 4px; ${activeStyle}"
            title="${d} (${(fracSched[d] && fracSched[d].fraction) || ''})"
            onclick="togglePcarpStreetDay(${realIdx}, '${d}')">${PCARP_DAY_SHORT[d]}</button>
        `;
      });
      if (s.manual_days) {
        pillsHtml += `<button type="button" onclick="unlockPcarpStreetManualDays(${realIdx})" title="Giorni bloccati manualmente. Clicca per sbloccare nell'ottimizzazione MILP" style="background:transparent;border:none;cursor:pointer;font-size:11px;padding:0 2px;">🔒</button>`;
      }
      pillsHtml += `</div>`;

      const kmVal = parseFloat(s.length_km || ((parseFloat(s.length_m) || 500) / 1000.0)) || 0.5;

      tr.innerHTML = `
        <td>
          <div style="display: flex; align-items: center; gap: 4px;">
            <button type="button" onclick="focusPcarpStreetOnMap(${realIdx})" title="Centra questa via sulla mappa" style="background:transparent;border:none;color:#38bdf8;cursor:pointer;padding:0 2px;font-size:12px;">🎯</button>
            <input type="text" class="cell-inp" style="width: 100%; font-weight: 500; font-size: 12px;" value="${sName.replace(/"/g, '&quot;')}" onchange="updatePcarpStreet(${realIdx}, 'name', this.value)">
          </div>
        </td>
        <td>
          <div style="display: flex; gap: 3px;">
            <select class="cell-inp" style="font-size: 11px; padding: 2px 3px; width: 82px;" onchange="updatePcarpStreetProfile(${realIdx}, this.value)" title="Profilo Utenza">
              <option value="commercial" ${uType === 'commercial' ? 'selected' : ''}>🏬 Comm.</option>
              <option value="res_high" ${uType === 'res_high' ? 'selected' : ''}>🏘️ Alta D.</option>
              <option value="res_std" ${uType === 'res_std' ? 'selected' : ''}>🏠 Resid.</option>
              <option value="rural" ${uType === 'rural' ? 'selected' : ''}>🌾 Perif.</option>
            </select>
            <select class="cell-inp" style="font-size: 11px; padding: 2px 2px; width: 38px; color: #34d399; font-weight: 700;" onchange="updatePcarpStreetFreq(${realIdx}, parseInt(this.value)||2)" title="Passaggi a settimana">
              <option value="1" ${freqVal === 1 ? 'selected' : ''}>1g</option>
              <option value="2" ${freqVal === 2 ? 'selected' : ''}>2g</option>
              <option value="3" ${freqVal === 3 ? 'selected' : ''}>3g</option>
              <option value="4" ${freqVal === 4 ? 'selected' : ''}>4g</option>
              <option value="6" ${freqVal >= 6 ? 'selected' : ''}>6g</option>
            </select>
          </div>
        </td>
        <td>
          <input type="number" class="cell-inp" style="width: 100%; text-align: right; font-size: 12px;" min="0.05" max="50" step="0.05" value="${kmVal.toFixed(2)}" onchange="updatePcarpStreet(${realIdx}, 'length_km', parseFloat(this.value)||0.5)">
        </td>
        <td>
          <input type="number" class="cell-inp" style="width: 100%; text-align: right; font-size: 12px;" min="10" max="25000" step="20" value="${Math.round(parseFloat(s.demand_kg) || 500)}" onchange="updatePcarpStreet(${realIdx}, 'demand_kg', parseFloat(this.value)||500)">
        </td>
        <td>${pillsHtml}</td>
        <td style="text-align: center;">
          <button type="button" class="btn btn-secondary btn-sm" style="padding: 2px 6px; color: #ef4444;" onclick="removePcarpStreet(${realIdx})" title="Elimina via">✕</button>
        </td>
      `;
      strTbody.appendChild(tr);
    });

    if (highlightTarget && highlightTarget.type === 'street') {
      const wrap = document.getElementById('pcarpStreetsTableWrap');
      if (wrap) wrap.scrollTop = wrap.scrollHeight;
    }
  }
}

function updatePcarpVehicle(idx, field, val) {
  ensurePcarpConfigReady();
  const v = State.pcarpConfig.vehicles[idx];
  if (!v) return;
  State.pcarpCustomFleet = true;
  if (field === 'capacity_kg') {
    const oldCap = parseFloat(v.capacity_kg) || 4000;
    const oldVol = parseFloat(v.volume_m3) || (oldCap / 250.0);
    v.capacity_kg = val;
    if (Math.abs(oldVol - oldCap / 250.0) < 0.8) {
      v.volume_m3 = Math.round((val / 250.0) * 10) / 10;
      renderPcarpTables();
    }
  } else {
    v[field] = val;
  }
  savePcarpConfigToServer();
}

async function addPcarpVehicleRow() {
  if (!State.pcarpConfig) {
    await loadPcarpConfig();
  }
  ensurePcarpConfigReady();
  State.pcarpCustomFleet = true;
  const count = State.pcarpConfig.vehicles.length + 1;
  State.pcarpConfig.vehicles.push({
    name: `Compattatore_Settimanale_${count}`,
    capacity_kg: 4000,
    volume_m3: 16.0,
    fixed_cost: 120.0,
    cost_per_km: 1.40,
    max_shift_hours: 6.0,
    description: 'Compattatore 2 Assi 4.0t / 16m³'
  });
  const newIdx = State.pcarpConfig.vehicles.length - 1;
  renderPcarpTables({ type: 'vehicle', idx: newIdx });
  await savePcarpConfigToServer();
  showToast(`🚛 Compattatore_Settimanale_${count} (4.000 kg / 16 m³) aggiunto alla flotta!`);
}

function removePcarpVehicle(idx) {
  ensurePcarpConfigReady();
  if (State.pcarpConfig.vehicles.length <= 1) {
    showToast('⚠️ Mantieni almeno un compattatore attivo nella flotta!');
    return;
  }
  const removed = State.pcarpConfig.vehicles.splice(idx, 1);
  State.pcarpCustomFleet = true;
  renderPcarpTables();
  savePcarpConfigToServer();
  showToast(`🗑️ Rimossa unità ${removed[0]?.name || ''}.`);
}

function updatePcarpStreet(idx, field, val) {
  ensurePcarpConfigReady();
  const s = State.pcarpConfig.streets[idx];
  if (!s) return;
  s[field] = val;
  if (field === 'length_km') {
    s.length_m = Math.round((parseFloat(val) || 0.5) * 1000.0);
  }
  savePcarpConfigToServer();
  renderPcarpLeafletMap(State.pcarpConfig, State.pcarpResult || null, false);
}

function updatePcarpStreetProfile(idx, profileKey) {
  ensurePcarpConfigReady();
  const s = State.pcarpConfig.streets[idx];
  if (!s) return;
  const prof = PCARP_PROFILE_DEFAULT_DAYS[profileKey] || PCARP_PROFILE_DEFAULT_DAYS.res_std;
  s.user_type = profileKey;
  s.zone_type = profileKey;
  s.freq_per_week = prof.freq;
  if (!s.manual_days) {
    s.days = prof.days.slice();
  }
  renderPcarpTables();
  savePcarpConfigToServer();
  renderPcarpLeafletMap(State.pcarpConfig, State.pcarpResult || null, false);
}

function updatePcarpStreetFreq(idx, newFreq) {
  ensurePcarpConfigReady();
  const s = State.pcarpConfig.streets[idx];
  if (!s) return;
  s.freq_per_week = newFreq;
  s.days = (PCARP_FREQ_DEFAULT_DAYS[newFreq] || ['Lunedì', 'Giovedì']).slice();
  s.manual_days = false;
  renderPcarpTables();
  savePcarpConfigToServer();
  renderPcarpLeafletMap(State.pcarpConfig, State.pcarpResult || null, false);
}

function unlockPcarpStreetManualDays(idx) {
  ensurePcarpConfigReady();
  const s = State.pcarpConfig.streets[idx];
  if (!s) return;
  s.manual_days = false;
  renderPcarpTables();
  savePcarpConfigToServer();
  showToast(`🔓 "${s.name}" sbloccata: verrà inclusa nel prossimo bilanciamento MILP.`);
}

function togglePcarpStreetDay(idx, dayName) {
  ensurePcarpConfigReady();
  const s = State.pcarpConfig.streets[idx];
  if (!s) return;
  if (!Array.isArray(s.days)) s.days = [];
  const pos = s.days.indexOf(dayName);
  if (pos >= 0) {
    s.days.splice(pos, 1);
  } else {
    s.days.push(dayName);
  }
  s.freq_per_week = s.days.length;
  s.manual_days = true;
  renderPcarpTables();
  savePcarpConfigToServer();
  renderPcarpLeafletMap(State.pcarpConfig, State.pcarpResult || null, false);
}

function _computeHaversineKmJs(lat1, lon1, lat2, lon2) {
  const R = 6371.0;
  const dLat = (lat2 - lat1) * Math.PI / 180.0;
  const dLon = (lon2 - lon1) * Math.PI / 180.0;
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180.0) * Math.cos(lat2 * Math.PI / 180.0) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}

function _insertConnectedPcarpStreet(name, lat1, lon1, lat2, lon2, demandKg, userType) {
  ensurePcarpConfigReady();
  const nodes = State.pcarpConfig.nodes;
  let maxNodeId = nodes.reduce((m, n) => Math.max(m, parseInt(n.id) || 0), 0);

  function snapOrAddNode(lat, lon, label) {
    let bestId = null;
    let bestDist = 0.045; // 45m snap all'incrocio esistente
    nodes.forEach(n => {
      if (typeof n.lat === 'number' && typeof n.lon === 'number') {
        const d = _computeHaversineKmJs(lat, lon, n.lat, n.lon);
        if (d <= bestDist) {
          bestDist = d;
          bestId = n.id;
        }
      }
    });
    if (bestId !== null) return bestId;
    maxNodeId += 1;
    nodes.push({ id: maxNodeId, name: label, lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)) });
    return maxNodeId;
  }

  const uId = snapOrAddNode(lat1, lon1, `${name} (Inizio)`);
  let vId = snapOrAddNode(lat2, lon2, `${name} (Fine)`);
  if (uId === vId) {
    maxNodeId += 1;
    vId = maxNodeId;
    nodes.push({ id: vId, name: `${name} (Fine)`, lat: Number((lat2 + 0.0012).toFixed(6)), lon: Number((lon2 + 0.0012).toFixed(6)) });
  }

  const uNode = nodes.find(n => n.id === uId) || { lat: lat1, lon: lon1 };
  const vNode = nodes.find(n => n.id === vId) || { lat: lat2, lon: lon2 };
  const lenKm = Math.max(0.15, Math.round(_computeHaversineKmJs(uNode.lat, uNode.lon, vNode.lat, vNode.lon) * 1.15 * 100) / 100);
  const prof = PCARP_PROFILE_DEFAULT_DAYS[userType] || PCARP_PROFILE_DEFAULT_DAYS.res_std;
  const count = State.pcarpConfig.streets.filter(s => (parseFloat(s.demand_kg) || 0) > 0).length + 1;

  const newStreet = {
    id: `SM_${Date.now().toString().slice(-4)}_${count}`,
    name: name || `Nuova Via Comunale ${count}`,
    u: uId,
    v: vId,
    lat1: uNode.lat,
    lon1: uNode.lon,
    lat2: vNode.lat,
    lon2: vNode.lon,
    length_km: lenKm,
    length_m: Math.round(lenKm * 1000),
    transit_cost: Math.round(lenKm * 10 * 10) / 10,
    service_cost: Math.round(lenKm * 18 * 10) / 10,
    demand_kg: demandKg || 950,
    user_type: userType || 'res_std',
    zone_type: userType || 'res_std',
    freq_per_week: prof.freq,
    days: prof.days.slice(),
    manual_days: false,
    geometry: [[uNode.lat, uNode.lon], [vNode.lat, vNode.lon]]
  };

  State.pcarpConfig.streets.push(newStreet);
  return State.pcarpConfig.streets.length - 1;
}

async function addPcarpStreetRow() {
  if (!State.pcarpConfig) {
    await loadPcarpConfig();
  }
  ensurePcarpConfigReady();

  // Svuota eventuale filtro di ricerca così la nuova via è subito visibile
  const searchInp = document.getElementById('pcarpStreetSearch');
  if (searchInp && searchInp.value) searchInp.value = '';

  const serviceStreets = State.pcarpConfig.streets.filter(s => (parseFloat(s.demand_kg) || 0) > 0);
  const count = serviceStreets.length + 1;

  // Aggancia l'inizio della nuova via a un incrocio reale esistente così il compattatore la raggiunge lungo la rete stradale!
  const nodes = State.pcarpConfig.nodes || [];
  let startLat = (State.pcarpConfig.depot && State.pcarpConfig.depot.lat) || 45.6652;
  let startLon = (State.pcarpConfig.depot && State.pcarpConfig.depot.lon) || 12.2385;
  if (nodes.length > 1) {
    const anchor = nodes[(count % (nodes.length - 1)) + 1] || nodes[nodes.length - 1];
    if (anchor && typeof anchor.lat === 'number') {
      startLat = anchor.lat;
      startLon = anchor.lon;
    }
  } else if (serviceStreets.length > 0) {
    const lastSt = serviceStreets[serviceStreets.length - 1];
    startLat = parseFloat(lastSt.lat2) || startLat;
    startLon = parseFloat(lastSt.lon2) || startLon;
  }

  const angle = (count * 1.15) % (2 * Math.PI);
  const endLat = startLat + 0.0028 * Math.sin(angle);
  const endLon = startLon + 0.0036 * Math.cos(angle);

  const newIdx = _insertConnectedPcarpStreet(
    `Nuova Via Comunale ${count}`,
    startLat,
    startLon,
    endLat,
    endLon,
    900,
    'res_std'
  );

  renderPcarpTables({ type: 'street', idx: newIdx });
  renderPcarpLeafletMap(State.pcarpConfig, State.pcarpResult || null, false);
  await savePcarpConfigToServer();
  showToast(`🛣️ "Nuova Via Comunale ${count}" aggiunta e collegata alla rete! Premi "⚡ Risolvi" per aggiornare i giri.`);
}

function togglePcarpMapAddStreetMode() {
  ensurePcarpConfigReady();
  if (State.pcarpMapAddMode) {
    cancelPcarpMapAddMode();
    return;
  }
  State.pcarpMapAddMode = true;
  State.pcarpMapAddPoints = [];
  const bar = document.getElementById('pcarpMapActionBar');
  const msg = document.getElementById('pcarpMapActionMsg');
  const btn = document.getElementById('btnPcarpMapDrawStreet');
  if (bar) bar.style.display = 'flex';
  if (msg) msg.innerText = '📍 Passo 1/2: Clicca sulla mappa il punto di INIZIO della nuova via...';
  if (btn) {
    btn.style.borderColor = '#38bdf8';
    btn.style.color = '#38bdf8';
  }
  document.getElementById('pcarpMap')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function cancelPcarpMapAddMode() {
  State.pcarpMapAddMode = false;
  State.pcarpMapAddPoints = [];
  const bar = document.getElementById('pcarpMapActionBar');
  const btn = document.getElementById('btnPcarpMapDrawStreet');
  if (bar) bar.style.display = 'none';
  if (btn) {
    btn.style.borderColor = '';
    btn.style.color = '';
  }
  const map = State.leafletMaps && State.leafletMaps['pcarpMap'];
  if (map && State.pcarpMapTempMarkers) {
    State.pcarpMapTempMarkers.forEach(m => { try { map.removeLayer(m); } catch (_) {} });
  }
  State.pcarpMapTempMarkers = [];
}

async function handlePcarpMapClickAddStreet(e) {
  if (!State.pcarpMapAddMode || !e || !e.latlng) return;
  const map = State.leafletMaps && State.leafletMaps['pcarpMap'];
  const pt = [e.latlng.lat, e.latlng.lng];
  State.pcarpMapAddPoints.push(pt);

  if (map) {
    const mk = L.circleMarker(pt, { radius: 7, color: '#ffffff', fillColor: '#10b981', fillOpacity: 1, weight: 2 }).addTo(map);
    State.pcarpMapTempMarkers.push(mk);
  }

  const msg = document.getElementById('pcarpMapActionMsg');
  if (State.pcarpMapAddPoints.length === 1) {
    if (msg) msg.innerText = '📍 Passo 2/2: Ora clicca il punto di FINE della via sulla mappa...';
    return;
  }

  const [p1, p2] = State.pcarpMapAddPoints;
  cancelPcarpMapAddMode();

  const count = (State.pcarpConfig.streets || []).filter(s => (parseFloat(s.demand_kg) || 0) > 0).length + 1;
  const customName = prompt('Nome della nuova via da inserire nel calendario settimanale:', `Via Disegnata ${count}`);
  if (customName === null) return;

  const newIdx = _insertConnectedPcarpStreet(
    customName.trim() || `Via Disegnata ${count}`,
    p1[0], p1[1], p2[0], p2[1],
    950,
    'res_std'
  );
  renderPcarpTables({ type: 'street', idx: newIdx });
  renderPcarpLeafletMap(State.pcarpConfig, State.pcarpResult || null, false);
  await savePcarpConfigToServer();
  showToast(`✅ Via "${State.pcarpConfig.streets[newIdx].name}" aggiunta sulla mappa! Premi "⚡ Risolvi" per aggiornare i percorsi.`);
}

function focusPcarpStreetOnMap(idx) {
  ensurePcarpConfigReady();
  const s = State.pcarpConfig.streets[idx];
  const map = State.leafletMaps && State.leafletMaps['pcarpMap'];
  if (!s || !map) return;
  const bounds = L.latLngBounds();
  if (Array.isArray(s.geometry) && s.geometry.length >= 2) {
    s.geometry.forEach(pt => bounds.extend([pt[0], pt[1]]));
  } else if (typeof s.lat1 === 'number' && typeof s.lat2 === 'number') {
    bounds.extend([s.lat1, s.lon1]);
    bounds.extend([s.lat2, s.lon2]);
  }
  if (bounds.isValid()) {
    map.fitBounds(bounds, { padding: [55, 55], maxZoom: 17 });
  }
}

function removePcarpStreet(idx) {
  ensurePcarpConfigReady();
  if (!State.pcarpConfig.streets[idx]) return;
  const removed = State.pcarpConfig.streets.splice(idx, 1);
  renderPcarpTables();
  savePcarpConfigToServer();
  renderPcarpLeafletMap(State.pcarpConfig, State.pcarpResult || null, false);
  showToast(`🗑️ Via "${removed[0]?.name || ''}" rimossa dallo stradario.`);
}

async function savePcarpConfigToServer() {
  if (!State.pcarpConfig) return;
  try {
    await fetch('/api/pcarp/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(State.pcarpConfig)
    });
  } catch (e) {
    console.warn('Errore salvataggio PCARP config:', e);
  }
}

async function syncPcarpFromCarp() {
  showToast('🔄 Importazione stradario comunale dal modulo CARP e bilanciamento settimanale in corso...');
  try {
    const res = await fetch('/api/pcarp/sync_from_carp', { method: 'POST' });
    const data = await res.json();
    if (!data.success || !data.config) {
      throw new Error(data.error || 'Impossibile sincronizzare la rete CARP.');
    }
    State.pcarpConfig = data.config;
    State.pcarpResult = null;
    State.pcarpCustomFleet = true;
    renderPcarpTables();
    renderPcarpLeafletMap(State.pcarpConfig, null, true);
    await solvePcarp(false);
    showToast(`✅ Rete "${data.config.place_name || 'CARP'}" importata nel PCARP con profili utenza e calendario Lun–Sab!`);
  } catch (err) {
    alert('Errore sincronizzazione da CARP: ' + err.message);
  }
}

async function autoProfilePcarpStreets() {
  ensurePcarpConfigReady();
  showToast('🏷️ Classificazione profili Residenziale/Commerciale e bilanciamento MILP in corso...');
  try {
    const res = await fetch('/api/pcarp/auto_profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config: State.pcarpConfig, reset_manual: true })
    });
    const data = await res.json();
    if (!data.success || !data.config) throw new Error(data.error || 'Errore profilazione utenze');
    State.pcarpConfig = data.config;
    renderPcarpTables();
    await solvePcarp(false);
    showToast('✅ Profili utenza applicati e calendario settimanale riequilibrato!');
  } catch (err) {
    alert('Errore auto-profilazione PCARP: ' + err.message);
  }
}

function filterPcarpDay(day) {
  State.pcarpSelectedDay = day;

  document.querySelectorAll('.pcarp-day-btn').forEach(btn => btn.classList.remove('active'));
  const activeBtn = document.getElementById(`btnDayPcarp_${day}`);
  if (activeBtn) activeBtn.classList.add('active');

  const badge = document.getElementById('pcarpMapBadge');
  const fracSched = (State.pcarpConfig && State.pcarpConfig.fractions_schedule) || PCARP_DEFAULT_FRACTIONS;
  if (badge) {
    if (day === 'ALL') {
      badge.innerText = 'Visualizzazione: Settimana Completa (Lun–Sab)';
    } else {
      const f = fracSched[day] || {};
      badge.innerText = `${day} — ${f.fraction || ''} (${f.density_kg_m3 || 250} kg/m³)`;
    }
  }

  if (State.pcarpResult) {
    renderPcarpWeeklyBalance(State.pcarpResult);
    renderPcarpReport(State.pcarpResult);
  }
  renderPcarpLeafletMap(State.pcarpConfig, State.pcarpResult || null, false);
}

async function solvePcarp(autoBalance = false) {
  ensurePcarpConfigReady();
  const btn = document.getElementById('btnSolvePcarp');
  const btnBal = document.getElementById('btnAutoBalancePcarp');
  if (btn) {
    btn.disabled = true;
    btn.innerText = autoBalance ? '⏳ Bilanciamento MILP + Routing...' : '⏳ Calcolo Percorsi Stradali...';
  }
  if (btnBal) btnBal.disabled = true;

  try {
    const payload = {
      config: State.pcarpConfig,
      selected_day: State.pcarpSelectedDay || 'ALL',
      auto_balance_calendar: !!autoBalance,
      respect_manual_locks: true
    };
    const res = await fetch('/api/pcarp/solve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok || data.success === false) {
      throw new Error(data.error || res.statusText);
    }

    if (data.updated_config && Array.isArray(data.updated_config.streets)) {
      State.pcarpConfig = data.updated_config;
      renderPcarpTables();
    }

    State.pcarpResult = data;
    const ws = data.weekly_summary || {};

    // Aggiornamento 6 KPI Card
    const kmEl = document.getElementById('pcarpKpiKm');
    const costEl = document.getElementById('pcarpKpiCost');
    const loadEl = document.getElementById('pcarpKpiLoad');
    const balEl = document.getElementById('pcarpKpiBalance');
    const peakEl = document.getElementById('pcarpKpiPeakTrucks');
    const avgEl = document.getElementById('pcarpKpiDailyAvg');

    const totKm = data.weekly_total_km ?? ws.total_km ?? 0;
    const totCost = data.weekly_total_cost ?? ws.total_cost ?? 0;
    const totKg = data.weekly_total_demand ?? ws.total_demand_kg ?? 0;
    const totM3 = data.weekly_total_volume_m3 ?? ws.total_volume_m3 ?? 0;

    if (kmEl) kmEl.innerText = `${Number(totKm).toFixed(1)} km`;
    if (costEl) costEl.innerText = `${Number(totCost).toFixed(2)} €`;
    if (loadEl) loadEl.innerText = `${Math.round(totKg).toLocaleString('it-IT')} kg (${Number(totM3).toFixed(0)} m³)`;
    if (balEl) balEl.innerText = `${(ws.weekly_balance_index_pct ?? 100).toFixed(1)}%`;
    if (peakEl) {
      const pMax = ws.peak_vehicles_needed ?? 0;
      const pMin = ws.min_vehicles_needed ?? 0;
      peakEl.innerText = (pMax === pMin) ? `${pMax} mezzi/g` : `${pMin}–${pMax} mezzi/g`;
    }
    if (avgEl) avgEl.innerText = `${(Number(totCost) / 6).toFixed(2)} €/g`;

    renderPcarpWeeklyBalance(data);
    renderPcarpReport(data);
    renderPcarpLeafletMap(State.pcarpConfig, data, false);

    showToast(autoBalance
      ? `⚖️ Giorni ottimizzati via MILP (Equità ${(ws.weekly_balance_index_pct ?? 100).toFixed(1)}%) e percorsi stradali tracciati!`
      : `✅ Percorsi compattatori PCARP calcolati! Costo settimanale: ${Number(totCost).toFixed(2)} €`);
  } catch (err) {
    alert('Errore risoluzione PCARP: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerText = '⚡ Risolvi Percorsi PCARP';
    }
    if (btnBal) btnBal.disabled = false;
  }
}

async function resetPcarp() {
  if (!confirm('Ripristinare lo scenario predefinito per la raccolta settimanale PCARP?')) return;
  try {
    const res = await fetch('/api/pcarp/reset', { method: 'POST' });
    const raw = await res.json();
    State.pcarpConfig = (raw && raw.config && Array.isArray(raw.config.streets)) ? raw.config : raw;
    ensurePcarpConfigReady();
    State.pcarpResult = null;
    State.pcarpSelectedDay = 'ALL';
    const balBox = document.getElementById('pcarpWeeklyBalanceBox');
    const repBox = document.getElementById('pcarpReportList');
    if (balBox) balBox.innerHTML = '';
    if (repBox) repBox.innerHTML = '';
    filterPcarpDay('ALL');
    renderPcarpTables();
    renderPcarpLeafletMap(State.pcarpConfig, null, true);
    showToast('🔄 Scenario PCARP ripristinato ai valori predefiniti!');
  } catch (e) {
    alert('Errore reset PCARP: ' + e.message);
  }
}

function renderPcarpWeeklyBalance(data) {
  const box = document.getElementById('pcarpWeeklyBalanceBox');
  if (!box) return;
  const daily = (data && data.daily_solutions) || {};
  const days = PCARP_DAYS.filter(d => daily[d]);
  if (days.length === 0) {
    box.innerHTML = '';
    return;
  }

  const maxCost = Math.max(1, ...days.map(d => daily[d].cost || 0));
  let rowsHtml = '';

  days.forEach(d => {
    const ds = daily[d];
    const isSel = (State.pcarpSelectedDay === d);
    const barPct = Math.min(100, Math.round(((ds.cost || 0) / maxCost) * 100));
    const isVolBound = (ds.binding_constraint || '').includes('VOLUME');
    const bindBadge = ds.streets_count === 0
      ? '<span style="color:#64748b;">Riposo</span>'
      : (isVolBound
          ? '<span style="color:#fbbf24;font-weight:700;">📦 VOLUME (m³)</span>'
          : '<span style="color:#34d399;font-weight:700;">⚖️ PESO (kg)</span>');

    const durH = ((ds.max_shift_duration_min || 0) / 60.0).toFixed(1);
    const rowBg = isSel ? 'background: rgba(56, 189, 248, 0.16);' : '';

    rowsHtml += `
      <tr onclick="filterPcarpDay('${d}')" style="cursor: pointer; ${rowBg}" title="Clicca per filtrare la mappa sui giri di ${d}">
        <td style="font-weight: 700; white-space: nowrap;">
          <span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${ds.fraction_color || '#38bdf8'};margin-right:5px;"></span>${PCARP_DAY_SHORT[d]}
          <span style="font-size:10.5px;color:var(--text-muted);font-weight:400;">${ds.fraction_short || ds.fraction || ''}</span>
        </td>
        <td style="text-align: center; font-weight: 700;">${ds.active_vehicles_count || 0}<span style="font-size:10.5px;color:var(--text-muted);"> (${ds.total_trips_count || 0}g)</span></td>
        <td style="text-align: right;">${Math.round(ds.total_demand_kg || 0).toLocaleString('it-IT')} kg</td>
        <td style="text-align: right; color: #38bdf8; font-weight: 600;">${Number(ds.total_volume_m3 || 0).toFixed(1)} m³</td>
        <td style="font-size: 11px;">${bindBadge}</td>
        <td style="text-align: right;">${Number(ds.total_km || 0).toFixed(1)} km <span style="font-size:10.5px;color:var(--text-muted);">(${durH}h)</span></td>
        <td style="width: 95px;">
          <div style="display:flex;align-items:center;gap:5px;justify-content:flex-end;">
            <b style="color:#34d399;font-size:11.5px;">${Number(ds.cost || 0).toFixed(0)}€</b>
            <div style="width:38px;height:6px;background:#1e293b;border-radius:3px;overflow:hidden;">
              <div style="width:${barPct}%;height:100%;background:${ds.fraction_color || '#38bdf8'};"></div>
            </div>
          </div>
        </td>
      </tr>
    `;
  });

  box.innerHTML = `
    <div style="background: #090f1d; border: 1px solid var(--border-color); border-radius: 8px; padding: 10px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
        <span style="font-size: 12.5px; font-weight: 700; color: #38bdf8;">📊 Quadro Sinottico Bilanciamento Lunedì–Sabato (clicca un giorno per vedere i giri)</span>
        ${State.pcarpSelectedDay !== 'ALL' ? `<button type="button" class="btn btn-secondary btn-sm" style="padding:1px 7px;font-size:10.5px;" onclick="filterPcarpDay('ALL')">Mostra Tutti</button>` : ''}
      </div>
      <div class="table-responsive">
        <table class="opt-table" style="font-size: 11.5px; margin: 0;">
          <thead>
            <tr>
              <th>Giorno &amp; Frazione</th>
              <th style="text-align:center;">Mezzi (Giri)</th>
              <th style="text-align:right;">Peso</th>
              <th style="text-align:right;">Volume</th>
              <th>Vincolo Critico</th>
              <th style="text-align:right;">Km (Turno)</th>
              <th style="text-align:right;">Costo</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderPcarpReport(data) {
  const container = document.getElementById('pcarpReportList');
  if (!container) return;
  container.innerHTML = '';

  const dailySolutions = (data && data.daily_solutions) || {};
  const daysToShow = (State.pcarpSelectedDay && State.pcarpSelectedDay !== 'ALL')
    ? [State.pcarpSelectedDay]
    : PCARP_DAYS.filter(d => dailySolutions[d]);

  if (daysToShow.length === 0) {
    container.innerHTML = '<div style="color:var(--text-muted); font-size:12.5px;">Nessuna soluzione disponibile. Premi "⚡ Risolvi Percorsi PCARP".</div>';
    return;
  }

  daysToShow.forEach(dayName => {
    const daySol = dailySolutions[dayName];
    if (!daySol) return;

    const dayCard = document.createElement('div');
    dayCard.style.cssText = 'background: #090f1d; border: 1px solid var(--border-color); border-radius: 8px; padding: 12px; margin-bottom: 12px;';

    let dayVehiclesHtml = '';
    const vehEntries = Object.entries(daySol.vehicles || {}).filter(([, v]) => v.used && (v.streets_served || []).length > 0);

    if (vehEntries.length === 0) {
      dayVehiclesHtml = '<div style="color: var(--text-muted); font-size: 12px; margin-top: 6px;">Nessuna raccolta programmata per questo giorno.</div>';
    } else {
      vehEntries.forEach(([vName, vInfo]) => {
        const wtSat = Number(vInfo.saturation_pct || 0);
        const volSat = Number(vInfo.volume_saturation_pct || 0);
        const isVol = (vInfo.binding_constraint || '').includes('VOLUME');
        const tripsBadge = (vInfo.trips_count && vInfo.trips_count > 1)
          ? `<span style="background:rgba(245,158,11,0.2);color:#fbbf24;padding:1px 6px;border-radius:4px;font-size:10.5px;margin-left:6px;">🔄 ${vInfo.trips_count} giri (con scarico)</span>`
          : `<span style="background:rgba(16,185,129,0.15);color:#34d399;padding:1px 6px;border-radius:4px;font-size:10.5px;margin-left:6px;">1 giro</span>`;

        const durMin = Math.round(vInfo.shift_duration_min || 0);
        const shiftBadge = vInfo.is_shift_compliant === false
          ? `<span style="color:#f87171;font-weight:700;">⚠️ ${durMin} min (extra-turno)</span>`
          : `<span style="color:#34d399;">⏱️ ${durMin} min</span>`;

        let streetsHtml = '';
        (vInfo.streets_served || []).forEach((st, sIdx) => {
          const tripTag = (vInfo.trips_count > 1 && st.trip) ? `<span style="color:#fbbf24;font-size:10px;">[${st.trip}°g]</span> ` : '';
          streetsHtml += `
            <div style="font-size: 11.5px; padding: 3px 6px; border-bottom: 1px solid rgba(255,255,255,0.05); display: flex; justify-content: space-between; gap: 8px;">
              <span><b style="color: #38bdf8;">${sIdx + 1}.</b> ${tripTag}${st.name}</span>
              <span style="color: var(--text-secondary); white-space: nowrap;">${Math.round(st.demand_kg)} kg · ${st.volume_m3 ?? ''} m³ · ${st.length_km} km</span>
            </div>
          `;
        });

        dayVehiclesHtml += `
          <div style="background: rgba(15,23,42,0.65); border: 1px solid rgba(255,255,255,0.08); border-radius: 6px; padding: 9px 11px; margin-top: 8px;">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px; margin-bottom: 6px;">
              <span style="font-weight: 700; color: #e2e8f0; font-size: 13px;">🚛 ${vName}${tripsBadge}</span>
              <span style="font-size: 11.5px; font-weight: 700; color: ${isVol ? '#fbbf24' : '#34d399'};">
                Vincolo: ${vInfo.binding_constraint || 'PESO (kg)'}
              </span>
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 6px; font-size: 11px;">
              <div>
                <div style="display:flex;justify-content:space-between;margin-bottom:2px;">
                  <span>⚖️ Peso: <b>${Math.round(vInfo.total_load)} kg</b> / ${vInfo.capacity} kg</span>
                  <b>${wtSat}%</b>
                </div>
                <div style="height:5px;background:#1e293b;border-radius:3px;overflow:hidden;">
                  <div style="width:${Math.min(100, wtSat)}%;height:100%;background:#10b981;"></div>
                </div>
              </div>
              <div>
                <div style="display:flex;justify-content:space-between;margin-bottom:2px;">
                  <span>📦 Volume: <b>${vInfo.total_volume_m3 ?? '--'} m³</b> / ${vInfo.volume_capacity_m3 ?? 16} m³</span>
                  <b style="color:#38bdf8;">${volSat}%</b>
                </div>
                <div style="height:5px;background:#1e293b;border-radius:3px;overflow:hidden;">
                  <div style="width:${Math.min(100, volSat)}%;height:100%;background:${volSat > 92 ? '#f59e0b' : '#38bdf8'};"></div>
                </div>
              </div>
            </div>
            <div style="display: flex; gap: 12px; flex-wrap: wrap; font-size: 11.5px; color: var(--text-muted); margin-bottom: 6px;">
              <span>Vie servite: <b>${vInfo.streets_served.length}</b></span>
              <span>Km totali: <b>${vInfo.total_km} km</b> (raccolta ${vInfo.service_km ?? '--'} + transito ${vInfo.deadhead_km ?? '--'})</span>
              <span>Turno: ${shiftBadge}</span>
              <span>Costo: <b style="color: #34d399;">${vInfo.cost} €</b></span>
            </div>
            <details ${daysToShow.length === 1 || vInfo.streets_served.length <= 8 ? 'open' : ''} style="background: rgba(0,0,0,0.25); border-radius: 4px; padding: 4px 6px;">
              <summary style="cursor: pointer; font-size: 11.5px; color: #38bdf8; font-weight: 600; padding: 2px 0;">
                Sequenza cronologica vie raccolte (${vInfo.streets_served.length} tappe)
              </summary>
              <div style="max-height: 190px; overflow-y: auto; margin-top: 4px;">
                ${streetsHtml}
              </div>
            </details>
          </div>
        `;
      });
    }

    const fColor = daySol.fraction_color || '#38bdf8';
    dayCard.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 6px;">
        <span style="font-weight: 800; font-size: 14px; color: ${fColor};">
          📅 ${dayName} &mdash; ${daySol.fraction || ''} <small style="color:var(--text-muted);font-weight:500;">(${daySol.density_kg_m3 || 250} kg/m³)</small>
        </span>
        <span style="font-size: 12px; color: var(--text-secondary);">
          ${daySol.streets_count} vie | <b>${Math.round(daySol.total_demand_kg)} kg</b> (<b>${daySol.total_volume_m3 ?? 0} m³</b>) | <b>${daySol.total_km} km</b> | <b style="color: #34d399;">${daySol.cost} €</b>
        </span>
      </div>
      ${dayVehiclesHtml}
    `;
    container.appendChild(dayCard);
  });
}

function renderPcarpLeafletMap(config, solution, refitBounds = false) {
  const map = getOrCreateLeafletMap('pcarpMap');
  if (!map || !config) return;

  if (!map._pcarpClickBound) {
    map._pcarpClickBound = true;
    map.on('click', ev => {
      if (State.pcarpMapAddMode) {
        handlePcarpMapClickAddStreet(ev);
      }
    });
  }

  setTimeout(() => { try { map.invalidateSize(); } catch (_) {} }, 60);

  map._routeLayerGroup.clearLayers();
  resetVehicleToggle(map);
  const bounds = L.latLngBounds();

  function addPt(lat, lon) {
    if (typeof lat === 'number' && typeof lon === 'number' && !isNaN(lat) && !isNaN(lon)) {
      bounds.extend([lat, lon]);
    }
  }

  // 1. Marker Deposito Centrale + eventuale corridoio stradale OSRM
  const depInfo = config.depot_info || {};
  const depLat = parseFloat(depInfo.exact_lat ?? config.depot?.lat ?? 45.6652);
  const depLon = parseFloat(depInfo.exact_lon ?? config.depot?.lon ?? 12.2385);
  if (!isNaN(depLat) && !isNaN(depLon)) {
    addPt(depLat, depLon);
    const depIcon = createCustomMarkerIcon('🏭', '#dc2626', '#ffffff', 34);
    L.marker([depLat, depLon], { icon: depIcon })
      .bindPopup(`<b>🏭 ${config.depot?.name || 'Cantiere Deposito RSU'}</b><br>${config.depot?.address || depInfo.address || ''}<br><small>GPS: ${depLat.toFixed(5)}, ${depLon.toFixed(5)}</small>`)
      .addTo(map._routeLayerGroup);
  }

  const corridor = depInfo.road_corridor_coords || [];
  if (Array.isArray(corridor) && corridor.length >= 2) {
    corridor.forEach(pt => addPt(pt[0], pt[1]));
    L.polyline(corridor, { color: '#64748b', weight: 2.5, opacity: 0.55, dashArray: '5, 5' })
      .bindTooltip('🛣️ Raccordo Stradale Cantiere Deposito ➔ Rete Comunale')
      .addTo(map._routeLayerGroup);
  }

  // 2. Rete stradale di sfondo (con evidenziazione del giorno selezionato)
  const selDay = State.pcarpSelectedDay || 'ALL';
  const fracSched = config.fractions_schedule || PCARP_DEFAULT_FRACTIONS;
  const nodeLookup = {};
  (config.nodes || []).forEach(n => {
    if (n && n.id !== undefined && !isNaN(parseFloat(n.lat)) && !isNaN(parseFloat(n.lon))) {
      nodeLookup[n.id] = [parseFloat(n.lat), parseFloat(n.lon)];
    }
  });

  (config.streets || []).forEach((s, idx) => {
    let pts = null;
    if (Array.isArray(s.geometry) && s.geometry.length >= 2) {
      pts = s.geometry;
    } else if (s.u !== undefined && s.v !== undefined && nodeLookup[s.u] && nodeLookup[s.v]) {
      pts = [nodeLookup[s.u], nodeLookup[s.v]];
    } else if (!isNaN(parseFloat(s.lat1)) && !isNaN(parseFloat(s.lon1)) && !isNaN(parseFloat(s.lat2)) && !isNaN(parseFloat(s.lon2))) {
      pts = [[parseFloat(s.lat1), parseFloat(s.lon1)], [parseFloat(s.lat2), parseFloat(s.lon2)]];
    }
    if (!pts || pts.length < 2) return;
    pts.forEach(p => addPt(p[0], p[1]));

    const hasDemand = (parseFloat(s.demand_kg) || 0) > 0 && s.user_type !== 'transit';
    const sDays = Array.isArray(s.days) ? s.days : [];
    const activeToday = (selDay === 'ALL') ? (sDays.length > 0) : sDays.includes(selDay);

    let baseColor = '#475569';
    let weight = 2.0;
    let opacity = 0.45;
    let dash = '4, 5';

    if (hasDemand) {
      dash = null;
      if (selDay !== 'ALL' && activeToday) {
        baseColor = (fracSched[selDay] && fracSched[selDay].color) || '#38bdf8';
        weight = 3.8;
        opacity = solution ? 0.35 : 0.85;
      } else if (selDay === 'ALL') {
        baseColor = s.user_type === 'commercial' ? '#a855f7' : (s.user_type === 'res_high' ? '#f97316' : '#38bdf8');
        weight = 3.0;
        opacity = solution ? 0.28 : 0.72;
      } else {
        baseColor = '#334155';
        weight = 1.8;
        opacity = 0.20;
      }
    }

    const bgPoly = L.polyline(pts, { color: baseColor, weight, opacity, dashArray: dash, lineCap: 'round' })
      .addTo(map._routeLayerGroup);

    if (hasDemand) {
      const profLabel = (PCARP_PROFILE_DEFAULT_DAYS[s.user_type] && PCARP_PROFILE_DEFAULT_DAYS[s.user_type].label) || '🏠 Resid.';
      bgPoly.bindTooltip(
        `<b>🛣️ ${s.name}</b> (${profLabel})<br>Lunghezza: ${s.length_km || ((s.length_m || 500)/1000).toFixed(2)} km | Carico: <b>${Math.round(s.demand_kg)} kg</b><br>Giorni: <b>${sDays.join(', ') || 'Nessuno'}</b>`,
        { sticky: true }
      );
    }
  });

  // 3. Tracciati Reali dei Compattatori Risolti (con distinzione SERVIZIO vs TRANSITO, Frecce e Tappe Numerate!)
  if (solution && solution.daily_solutions) {
    const palette = ['#2563eb', '#10b981', '#f59e0b', '#a855f7', '#ec4899', '#06b6d4', '#ef4444', '#14b8a6', '#f97316', '#6366f1'];
    const daysToRender = (selDay && selDay !== 'ALL')
      ? [selDay]
      : PCARP_DAYS.filter(d => solution.daily_solutions[d]);

    let colorCounter = 0;
    const isSingleDayView = (daysToRender.length === 1);

    // Contiamo quante tappe totali vengono disegnate per non appesantire DOM con centinaia di marker quando si guarda tutta la settimana
    let totalServiceMoves = 0;
    daysToRender.forEach(dName => {
      const ds = solution.daily_solutions[dName];
      Object.values((ds && ds.vehicles) || {}).forEach(vi => {
        if (vi.used) totalServiceMoves += (vi.streets_served || []).length;
      });
    });
    const showStepBadges = isSingleDayView ? (totalServiceMoves <= 160) : (totalServiceMoves <= 45);
    const showArrows = totalServiceMoves <= 260;

    daysToRender.forEach(dName => {
      const daySol = solution.daily_solutions[dName];
      if (!daySol || !daySol.vehicles) return;

      Object.entries(daySol.vehicles).forEach(([vName, vInfo]) => {
        if (!vInfo.used || !vInfo.streets_served || vInfo.streets_served.length === 0) return;

        const vColor = palette[colorCounter % palette.length];
        colorCounter++;
        const groupLabel = isSingleDayView ? `${vName}` : `${vName} (${PCARP_DAY_SHORT[dName] || dName})`;
        const vGroup = makeVehicleGroup(map, 'pcarpMap', groupLabel, vColor, map._routeLayerGroup);

        const moves = Array.isArray(vInfo.movements) ? vInfo.movements : [];
        if (moves.length > 0) {
          let stepNum = 0;
          moves.forEach(m => {
            if (!Array.isArray(m.geometry) || m.geometry.length < 2) return;
            const isServ = (m.type === 'SERVIZIO');
            if (isServ) stepNum += 1;

            const segPoly = L.polyline(m.geometry, {
              color: isServ ? vColor : vColor,
              weight: isServ ? 5.5 : 3.0,
              opacity: isServ ? 0.95 : 0.65,
              dashArray: isServ ? null : '7, 6',
              lineCap: 'round',
              lineJoin: 'round'
            }).addTo(vGroup);

            const tipHtml = isServ
              ? `<b>🚛 ${vName} (${dName}) &mdash; Tappa #${stepNum}</b><br>🟢 Raccolta: <b>${m.street_name || ''}</b><br>Carico: <b>${m.demand_kg} kg</b> (${m.volume_m3 ?? '--'} m³) | ${m.length_km} km`
              : `<b>🚛 ${vName} (${dName})</b><br>🟡 Transito stradale: ${m.street_name || ''} (${m.length_km} km)`;
            segPoly.bindTooltip(tipHtml, { sticky: true });

            if (showArrows && typeof L.polylineDecorator !== 'undefined' && (isServ || isSingleDayView)) {
              try {
                L.polylineDecorator(segPoly, {
                  patterns: [{
                    offset: '45%',
                    repeat: isServ ? '85px' : '130px',
                    symbol: L.Symbol.arrowHead({
                      pixelSize: isServ ? 10 : 8,
                      polygon: false,
                      pathOptions: { stroke: true, weight: 2.3, color: vColor, opacity: isServ ? 0.95 : 0.7 }
                    })
                  }]
                }).addTo(vGroup);
              } catch (_) {}
            }

            if (isServ && showStepBadges) {
              const midPt = m.geometry[Math.floor(m.geometry.length / 2)];
              const badgeIcon = L.divIcon({
                className: 'custom-step-marker',
                html: `<div style="background:${vColor};color:#fff;width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:800;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.45);">${stepNum}</div>`,
                iconSize: [20, 20],
                iconAnchor: [10, 10]
              });
              L.marker(midPt, { icon: badgeIcon }).bindTooltip(tipHtml).addTo(vGroup);
            }
          });
        } else if (Array.isArray(vInfo.route_coords) && vInfo.route_coords.length >= 2) {
          L.polyline(vInfo.route_coords, { color: vColor, weight: 5, opacity: 0.9 })
            .bindTooltip(`<b>🚛 ${vName} (${dName})</b><br>Carico: ${vInfo.total_load} kg | Km: ${vInfo.total_km} km`)
            .addTo(vGroup);
        }
      });
    });
  }

  finalizeVehicleToggle(map, 'pcarpMap');

  if (bounds.isValid() && (refitBounds || !map._pcarpHasFitted)) {
    map._pcarpHasFitted = true;
    map.fitBounds(bounds, { padding: [32, 32], maxZoom: 16 });
  }
}

function drawPcarpCanvas(canvasId, config, solution) {
  renderPcarpLeafletMap(config || State.pcarpConfig, solution !== undefined ? solution : (State.pcarpResult || null), false);
}

function exportPcarpExcel() {
  ensurePcarpConfigReady();
  if (typeof XLSX === 'undefined') {
    alert('Libreria Excel (SheetJS) non disponibile.');
    return;
  }
  const wb = XLSX.utils.book_new();
  const cfg = State.pcarpConfig;
  const sol = State.pcarpResult;

  // Foglio 1: Sintesi Settimanale Lun-Sab
  if (sol && sol.daily_solutions) {
    const summaryRows = PCARP_DAYS.map(d => {
      const ds = sol.daily_solutions[d] || {};
      return {
        'Giorno': d,
        'Frazione Differenziata': ds.fraction || '',
        'Densità (kg/m³)': ds.density_kg_m3 || '',
        'Vie Servite': ds.streets_count || 0,
        'Mezzi Attivi': ds.active_vehicles_count || 0,
        'Giri Totali': ds.total_trips_count || 0,
        'Peso Raccolto (kg)': ds.total_demand_kg || 0,
        'Volume Raccolto (m³)': ds.total_volume_m3 || 0,
        'Vincolo Critico': ds.binding_constraint || '',
        'Km Raccolta': ds.service_km || 0,
        'Km Transito a Vuoto': ds.deadhead_km || 0,
        'Km Totali': ds.total_km || 0,
        'Durata Max Turno (min)': ds.max_shift_duration_min || 0,
        'Costo Giornaliero (€)': ds.cost || 0
      };
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Bilanciamento_Lun_Sab');
  }

  // Foglio 2: Stradario & Calendario
  const streetRows = (cfg.streets || [])
    .filter(s => (parseFloat(s.demand_kg) || 0) > 0 && s.user_type !== 'transit')
    .map(s => ({
      'ID': s.id,
      'Via / Tratta': s.name,
      'Profilo Utenza': s.user_type || 'res_std',
      'Frequenza (gg/sett.)': s.freq_per_week || (s.days || []).length,
      'Giorni Programmati': (s.days || []).join(', '),
      'Lunghezza (km)': s.length_km || '',
      'Rifiuti per Passaggio (kg)': s.demand_kg || 0
    }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(streetRows), 'Calendario_Stradario');

  // Foglio 3: Fogli di Marcia Compattatori
  if (sol && sol.daily_solutions) {
    const routeRows = [];
    PCARP_DAYS.forEach(d => {
      const ds = sol.daily_solutions[d];
      if (!ds || !ds.vehicles) return;
      Object.entries(ds.vehicles).forEach(([vName, vi]) => {
        if (!vi.used) return;
        (vi.streets_served || []).forEach((st, idx) => {
          routeRows.push({
            'Giorno': d,
            'Frazione': ds.fraction || '',
            'Compattatore': vName,
            'Giro N°': st.trip || 1,
            'Ordine Tappa': idx + 1,
            'Via Raccolta': st.name,
            'Peso (kg)': st.demand_kg,
            'Volume (m³)': st.volume_m3 || '',
            'Km Tratta': st.length_km
          });
        });
      });
    });
    if (routeRows.length > 0) {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(routeRows), 'Fogli_Marcia_Mezzi');
    }
  }

  const placeSlug = String(cfg.place_name || 'Comune').replace(/[^a-zA-Z0-9]+/g, '_');
  XLSX.writeFile(wb, `OR_Route_PCARP_${placeSlug}.xlsx`);
  showToast('📊 Calendario Settimanale PCARP esportato in Excel (.xlsx)!');
}

// ==========================================
// 9. MODELLO CARPTW: ARC ROUTING CON FINESTRE ORARIE E ZTL
// ==========================================
async function loadCarptwConfig() {
  try {
    const res = await fetch('/api/carptw/config');
    if (!res.ok) throw new Error('Errore caricamento config CARPTW: ' + res.statusText);
    const data = await res.json();
    State.carptwConfig = data;

    // Sincronizza flotta dal wizard se configurata
    if (!State.hasImportedConfigFile && typeof syncWizardFleetToModels === 'function') {
      syncWizardFleetToModels();
    }

    if (data.depot) {
      const startEl = document.getElementById('carptwShiftStart');
      const endEl = document.getElementById('carptwShiftEnd');
      if (startEl && data.depot.open_time) startEl.value = data.depot.open_time;
      if (endEl && data.depot.close_time) endEl.value = data.depot.close_time;
    }
    const speedEl = document.getElementById('carptwSpeed');
    if (speedEl && data.urban_speed_kmh) speedEl.value = data.urban_speed_kmh;

    renderCarptwTables();
    drawCarptwCanvas('carptwCanvas', State.carptwConfig, State.carptwResult || null);
  } catch (err) {
    console.error('Errore loadCarptwConfig:', err);
  }
}

function renderCarptwTables() {
  if (!State.carptwConfig) return;

  // 1. Tabella Veicoli CARPTW
  const vehTbody = document.getElementById('carptwVehiclesBody');
  if (vehTbody) {
    vehTbody.innerHTML = '';
    (State.carptwConfig.vehicles || []).forEach((v, idx) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>
          <input type="text" class="cell-inp" style="width: 100%; font-weight: 600;" value="${v.name || 'Spazzatrice ' + (idx+1)}" onchange="updateCarptwVehicle(${idx}, 'name', this.value)">
        </td>
        <td>
          <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="100" max="50000" step="100" value="${v.capacity_kg || v.capacity || 2500}" onchange="updateCarptwVehicle(${idx}, 'capacity_kg', parseFloat(this.value)||2500)">
        </td>
        <td>
          <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="0" max="1000" step="5" value="${v.fixed_cost || 160}" onchange="updateCarptwVehicle(${idx}, 'fixed_cost', parseFloat(this.value)||0)">
        </td>
        <td>
          <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="0.1" max="10" step="0.05" value="${v.cost_per_km || 1.15}" onchange="updateCarptwVehicle(${idx}, 'cost_per_km', parseFloat(this.value)||1.15)">
        </td>
        <td style="text-align: center;">
          <button class="btn btn-secondary btn-sm" style="padding: 2px 7px; color: #ef4444;" onclick="removeCarptwVehicle(${idx})">✕</button>
        </td>
      `;
      vehTbody.appendChild(tr);
    });
  }

  // 2. Tabella Strade con Finestre Orarie
  const strTbody = document.getElementById('carptwStreetsBody');
  if (strTbody) {
    strTbody.innerHTML = '';
    (State.carptwConfig.streets || []).forEach((s, idx) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>
          <input type="text" class="cell-inp" style="width: 100%; font-weight: 500;" value="${s.name || 'Via ' + s.id}" onchange="updateCarptwStreet(${idx}, 'name', this.value)">
        </td>
        <td>
          <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="0.1" max="50" step="0.1" value="${s.length_km || 1.0}" onchange="updateCarptwStreet(${idx}, 'length_km', parseFloat(this.value)||1.0)">
        </td>
        <td>
          <input type="number" class="cell-inp" style="width: 100%; text-align: right;" min="10" max="20000" step="50" value="${s.demand_kg || 400}" onchange="updateCarptwStreet(${idx}, 'demand_kg', parseFloat(this.value)||400)">
        </td>
        <td>
          <input type="text" class="cell-inp" style="width: 100%; text-align: center; color: #34d399;" value="${s.ready_time || '06:00'}" onchange="updateCarptwStreet(${idx}, 'ready_time', this.value)">
        </td>
        <td>
          <input type="text" class="cell-inp" style="width: 100%; text-align: center; color: #f59e0b;" value="${s.due_time || '12:00'}" onchange="updateCarptwStreet(${idx}, 'due_time', this.value)">
        </td>
        <td>
          <input type="number" class="cell-inp" style="width: 100%; text-align: center;" min="1" max="180" step="1" value="${s.serv_min || 15}" onchange="updateCarptwStreet(${idx}, 'serv_min', parseFloat(this.value)||15)">
        </td>
        <td>
          <input type="text" class="cell-inp" style="width: 100%; font-size: 11px; color: var(--text-muted);" value="${s.reason || ''}" placeholder="es. ZTL / Mercato" onchange="updateCarptwStreet(${idx}, 'reason', this.value)">
        </td>
        <td style="text-align: center;">
          <button class="btn btn-secondary btn-sm" style="padding: 2px 7px; color: #ef4444;" onclick="removeCarptwStreet(${idx})">✕</button>
        </td>
      `;
      strTbody.appendChild(tr);
    });
  }
}

function updateCarptwDepotTimes() {
  if (!State.carptwConfig || !State.carptwConfig.depot) return;
  const startEl = document.getElementById('carptwShiftStart');
  const endEl = document.getElementById('carptwShiftEnd');
  if (startEl) State.carptwConfig.depot.open_time = startEl.value;
  if (endEl) State.carptwConfig.depot.close_time = endEl.value;
  saveCarptwConfigToServer();
}

function updateCarptwSpeed(val) {
  if (!State.carptwConfig) return;
  State.carptwConfig.urban_speed_kmh = parseFloat(val) || 25;
  saveCarptwConfigToServer();
}

function updateCarptwVehicle(idx, field, val) {
  if (!State.carptwConfig || !State.carptwConfig.vehicles[idx]) return;
  State.carptwConfig.vehicles[idx][field] = val;
  saveCarptwConfigToServer();
}

function addCarptwVehicleRow() {
  if (!State.carptwConfig) return;
  const count = (State.carptwConfig.vehicles || []).length + 1;
  State.carptwConfig.vehicles.push({
    name: `Mezzo_Compatibile_${count}`,
    capacity_kg: 3000,
    fixed_cost: 175.0,
    cost_per_km: 1.15,
    description: 'Veicolo compatibile ZTL'
  });
  renderCarptwTables();
  saveCarptwConfigToServer();
}

function removeCarptwVehicle(idx) {
  if (!State.carptwConfig || !State.carptwConfig.vehicles) return;
  if (State.carptwConfig.vehicles.length <= 1) {
    alert('Devi mantenere almeno un veicolo nella flotta!');
    return;
  }
  State.carptwConfig.vehicles.splice(idx, 1);
  renderCarptwTables();
  saveCarptwConfigToServer();
}

function updateCarptwStreet(idx, field, val) {
  if (!State.carptwConfig || !State.carptwConfig.streets[idx]) return;
  State.carptwConfig.streets[idx][field] = val;
  saveCarptwConfigToServer();
  drawCarptwCanvas('carptwCanvas', State.carptwConfig, State.carptwResult || null);
}

function addCarptwStreetRow() {
  if (!State.carptwConfig) return;
  const count = (State.carptwConfig.streets || []).length + 1;
  const depLat = (State.carptwConfig.depot && State.carptwConfig.depot.lat) || 45.464;
  const depLon = (State.carptwConfig.depot && State.carptwConfig.depot.lon) || 9.190;
  const offset = 0.005 * count;

  State.carptwConfig.streets.push({
    id: count,
    name: `Nuova Via Vincolo Orario ${count}`,
    lat1: depLat + offset,
    lon1: depLon + offset,
    lat2: depLat + offset + 0.003,
    lon2: depLon + offset + 0.003,
    length_km: 1.8,
    demand_kg: 700,
    ready_time: "07:30",
    due_time: "09:30",
    serv_min: 15,
    reason: "Fascia oraria ZTL / Consegne"
  });
  renderCarptwTables();
  saveCarptwConfigToServer();
  drawCarptwCanvas('carptwCanvas', State.carptwConfig, State.carptwResult || null);
}

function removeCarptwStreet(idx) {
  if (!State.carptwConfig || !State.carptwConfig.streets) return;
  State.carptwConfig.streets.splice(idx, 1);
  renderCarptwTables();
  saveCarptwConfigToServer();
  drawCarptwCanvas('carptwCanvas', State.carptwConfig, State.carptwResult || null);
}

async function saveCarptwConfigToServer() {
  if (!State.carptwConfig) return;
  try {
    await fetch('/api/carptw/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(State.carptwConfig)
    });
  } catch (e) {
    console.warn('Errore salvataggio CARPTW config:', e);
  }
}

async function solveCarptw() {
  const btn = document.getElementById('btnSolveCarptw');
  if (btn) {
    btn.disabled = true;
    btn.innerText = '⏳ Calcolo Itinerari con Finestre Orarie...';
  }

  try {
    const res = await fetch('/api/carptw/solve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    if (!res.ok) throw new Error('Errore durante il calcolo CARPTW: ' + res.statusText);
    const data = await res.json();
    State.carptwResult = data;

    // Aggiornamento KPI Card
    const kmEl = document.getElementById('carptwKpiKm');
    const costEl = document.getElementById('carptwKpiCost');
    const waitEl = document.getElementById('carptwKpiWait');
    const compEl = document.getElementById('carptwKpiCompliance');

    if (kmEl) kmEl.innerText = `${(data.total_km || 0).toFixed(1)} km`;
    if (costEl) costEl.innerText = `${(data.total_cost || 0).toFixed(2)} €`;
    if (waitEl) waitEl.innerText = `${(data.total_wait_min || 0).toFixed(0)} min`;
    if (compEl) {
      const rate = data.compliance_rate !== undefined ? data.compliance_rate : 100;
      compEl.innerText = `${rate}%`;
      compEl.className = rate === 100 ? 'kpi-val green' : (rate >= 80 ? 'kpi-val amber' : 'kpi-val red');
    }

    renderCarptwReport(data);
    drawCarptwCanvas('carptwCanvas', State.carptwConfig, data);
    showToast(`✅ CARPTW ottimizzato! Rispetto finestre: ${data.compliance_rate || 100}%, Costo: ${(data.total_cost || 0).toFixed(2)} €`);
  } catch (err) {
    alert('Errore risoluzione CARPTW: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerText = '⚡ Risolvi CARPTW con Finestre Orarie';
    }
  }
}

async function resetCarptw() {
  if (!confirm('Ripristinare lo scenario predefinito CARPTW con vincoli ZTL?')) return;
  try {
    const res = await fetch('/api/carptw/reset', { method: 'POST' });
    const data = await res.json();
    State.carptwConfig = data;
    State.carptwResult = null;
    renderCarptwTables();
    drawCarptwCanvas('carptwCanvas', State.carptwConfig, null);
    showToast('Scenario CARPTW ripristinato ai valori di fabbrica!');
  } catch (e) {
    alert('Errore reset CARPTW: ' + e.message);
  }
}

function renderCarptwReport(data) {
  const container = document.getElementById('carptwReportList');
  if (!container) return;
  container.innerHTML = '';

  const vehiclesObj = data.vehicles || {};
  const entries = Object.entries(vehiclesObj);

  if (entries.length === 0) {
    container.innerHTML = '<div style="color:var(--text-muted); font-size:12.5px;">Nessuna pianificazione disponibile. Premi "⚡ Risolvi".</div>';
    return;
  }

  entries.forEach(([vName, vInfo]) => {
    if (!vInfo.used || !vInfo.stops || vInfo.stops.length < 2) return;

    const card = document.createElement('div');
    card.style.cssText = 'background: #090f1d; border: 1px solid var(--border-color); border-radius: 8px; padding: 12px; margin-bottom: 12px;';

    let timelineHtml = '';
    vInfo.stops.forEach(st => {
      if (st.type === 'depot') {
        timelineHtml += `
          <div style="font-size: 11.5px; padding: 4px 6px; border-bottom: 1px solid rgba(255,255,255,0.06); display: flex; justify-content: space-between; background: rgba(59,130,246,0.1); border-radius: 4px; margin-bottom: 2px;">
            <span>🏢 <b>${st.name}</b></span>
            <span style="color: #60a5fa; font-weight: 700;">Ore ${st.time}</span>
          </div>
        `;
      } else if (st.type === 'street') {
        const violBadge = st.violation
          ? `<span style="background: #ef4444; color: #fff; font-size: 10px; padding: 1px 5px; border-radius: 3px; font-weight: 700; margin-left: 6px;">RITARDO</span>`
          : `<span style="background: #10b981; color: #fff; font-size: 10px; padding: 1px 5px; border-radius: 3px; font-weight: 700; margin-left: 6px;">PUNTUALE</span>`;
        const slackInfo = (st.slack_min !== undefined)
          ? ` | <span style="color: ${st.is_critical ? '#f87171' : '#34d399'}; font-weight: 600;">Slack CPM: +${st.slack_min} min ${st.is_critical ? '🔴' : ''}</span>`
          : '';
        
        timelineHtml += `
          <div style="font-size: 11.5px; padding: 4px 6px; border-bottom: 1px solid rgba(255,255,255,0.05); display: flex; justify-content: space-between; align-items: center;">
            <div>
              <b style="color: #fbbf24;">🛣️ ${st.name}</b> ${violBadge}
              <div style="color: var(--text-muted); font-size: 11px;">
                Finestra richiesta: ${st.window} | Durata servizio: ${st.service_min} min
                ${st.wait_min > 0 ? ` | <span style="color: #38bdf8;">Attesa: ${st.wait_min.toFixed(0)} min</span>` : ''}${slackInfo}
              </div>
            </div>
            <div style="text-align: right; color: var(--text-secondary);">
              <div>Arr: <b>${st.arrival_time}</b> &rarr; Inizio: <b>${st.start_service}</b></div>
              <div style="font-size: 10.5px; color: #34d399;">Fine: <b>${st.end_service}</b></div>
            </div>
          </div>
        `;
      }
    });

    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 6px; margin-bottom: 8px;">
        <span style="font-weight: 700; font-size: 13.5px; color: #34d399;">🚛 ${vName}</span>
        <span style="font-size: 12px; color: #f59e0b; font-weight: 600;">
          Carico: ${vInfo.total_load} / ${vInfo.capacity} kg (${vInfo.saturation_pct}%)
        </span>
      </div>
      <div style="display: flex; gap: 12px; font-size: 12px; color: var(--text-muted); margin-bottom: 8px; flex-wrap: wrap;">
        <span>Km percorsi: <b>${vInfo.total_km} km</b></span>
        <span>Attese al cancello: <b>${vInfo.total_wait_min} min</b></span>
        <span>Violazioni orarie: <b style="color: ${(vInfo.violations_count ?? vInfo.violations ?? 0) > 0 ? '#ef4444' : '#34d399'};">${vInfo.violations_count ?? vInfo.violations ?? 0}</b></span>
        <span>Costo totale: <b style="color: #34d399;">${vInfo.cost} €</b></span>
      </div>
      <div style="background: rgba(0,0,0,0.25); border-radius: 4px; padding: 4px 6px;">
        ${timelineHtml}
      </div>
    `;

    container.appendChild(card);
  });
}

function drawCarptwCanvas(canvasId, config, solution) {
  if (window.L && document.getElementById('carptwMap')) {
    renderLeafletRouteMap('carptwMap', 'carptw', config, solution);
    return;
  }
}

// ==========================================
// 7. CALCOLATORE ROI & RIDUZIONE CO2
// ==========================================
function calculateRoi() {
  const numVehicles = parseFloat(document.getElementById('roiVehicles').value) || 10;
  const kmPerDay = parseFloat(document.getElementById('roiKm').value) || 180;
  const consumption = parseFloat(document.getElementById('roiConsumption').value) || 11.0;
  const fuelCost = parseFloat(document.getElementById('roiFuelCost').value) || 1.82;
  const workDays = 250;

  const kmSavedPct = 0.18;
  const totalKmYear = numVehicles * kmPerDay * workDays;
  const kmSavedYear = totalKmYear * kmSavedPct;
  
  const litersSaved = (kmSavedYear / 100) * consumption;
  const moneySaved = litersSaved * fuelCost;
  const maintenanceSaved = kmSavedYear * 0.08;
  const totalSavings = moneySaved + maintenanceSaved;
  const co2Tons = (litersSaved * 2.65) / 1000;

  document.getElementById('resMoneySaved').innerText = `${Math.round(totalSavings).toLocaleString()} €/anno`;
  document.getElementById('resKmSaved').innerText = `${Math.round(kmSavedYear).toLocaleString()} km`;
  document.getElementById('resLitersSaved').innerText = `${Math.round(litersSaved).toLocaleString()} litri`;
  document.getElementById('resCo2Saved').innerText = `${co2Tons.toFixed(1)} t CO2`;
}

// ==========================================
// FAQ & DISPENSA TEORICA: FILTRAGGIO CATEGORIE
// ==========================================
function filterFaqGroup(category, btnElement) {
  document.querySelectorAll('.faq-filter-btn').forEach(b => b.classList.remove('active'));
  if (btnElement) {
    btnElement.classList.add('active');
  }

  const groups = document.querySelectorAll('#tab-faq .faq-group');
  groups.forEach(g => {
    if (category === 'all') {
      g.style.display = 'block';
    } else {
      g.style.display = (g.getAttribute('data-category') === category) ? 'block' : 'none';
    }
  });
}

function toggleAllFaq(shouldOpen) {
  const items = document.querySelectorAll('#tab-faq .faq-item');
  items.forEach(it => {
    if (shouldOpen) {
      it.setAttribute('open', '');
    } else {
      it.removeAttribute('open');
    }
  });
  updateFaqArrows();
  showToast(shouldOpen ? 'Tutte le risposte delle FAQ sono state espanse.' : 'Tutte le FAQ sono state compresse.');
}

function updateFaqArrows() {
  document.querySelectorAll('#tab-faq .faq-item').forEach(it => {
    const arrow = it.querySelector('.faq-arrow');
    if (arrow) {
      arrow.innerText = it.hasAttribute('open') ? '▲' : '▼';
    }
  });
}

// ==========================================
// MODAL SEGNALAZIONE SUPERAMENTO FLOTTA & ALTERNATIVE
// ==========================================
function showFleetShortageModal(modelKey, opts) {
  const modal = document.getElementById('fleetCapacityModal');
  if (!modal) return;

  const titleEl = document.getElementById('fleetCapacityModalTitle');
  const msgEl = document.getElementById('fleetCapacityModalMessage');
  const statsEl = document.getElementById('fleetCapacityModalStats');
  const btnScale = document.getElementById('btnModalAutoScale');
  const btnCrop = document.getElementById('btnModalCropFleet');

  const modelName = opts.modelName || 'Modello di Calcolo';
  const totalDemand = Math.round(opts.totalDemand || 0);
  const totalCapacity = Math.round(opts.totalCapacity || 0);
  const numVehicles = opts.numVehicles || 0;
  const missing = Math.max(0, totalDemand - totalCapacity);
  const avgVehCap = opts.avgVehCap || 1000;
  const estMissingVeh = Math.max(1, Math.ceil(missing / avgVehCap));

  if (titleEl) {
    titleEl.innerHTML = `<span>⚠️</span> Flotta Insufficiente &mdash; ${modelName}`;
  }

  if (msgEl) {
    msgEl.innerHTML = `Il solutore matematico non è riuscito a generare una soluzione ottima perché il numero di mezzi inseriti (<b>${numVehicles} veicoli</b>) o la portata complessiva della flotta (<b>${totalCapacity.toLocaleString()} kg</b>) non è sufficiente per coprire l'intera domanda di carico richiesta dalla mappa (<b>${totalDemand.toLocaleString()} kg</b>).`;
  }

  if (statsEl) {
    statsEl.innerHTML = `
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px;">
        <div><span style="color: var(--text-muted); font-size: 11px;">Mezzi Attuali:</span><br><b style="color: #f87171;">${numVehicles} veicoli</b></div>
        <div><span style="color: var(--text-muted); font-size: 11px;">Portata Attuale:</span><br><b>${totalCapacity.toLocaleString()} kg</b></div>
        <div><span style="color: var(--text-muted); font-size: 11px;">Carico da Servire:</span><br><b>${totalDemand.toLocaleString()} kg</b></div>
        <div><span style="color: var(--text-muted); font-size: 11px;">Deficit / Mancanti:</span><br><b style="color: #f87171;">-${missing.toLocaleString()} kg (~+${estMissingVeh} mezzi)</b></div>
      </div>
    `;
  }

  if (btnScale) {
    btnScale.onclick = () => {
      closeFleetCapacityModal();
      if (typeof opts.onAutoScale === 'function') {
        opts.onAutoScale(true); // true = rilancia calcolo dopo aver scalato la flotta
      }
    };
  }

  if (btnCrop) {
    btnCrop.onclick = () => {
      closeFleetCapacityModal();
      if (typeof opts.onCrop === 'function') {
        opts.onCrop(true); // true = rilancia calcolo dopo aver ridotto i punti
      }
    };
  }

  modal.style.display = 'flex';
}

function closeFleetCapacityModal() {
  const modal = document.getElementById('fleetCapacityModal');
  if (modal) modal.style.display = 'none';
}

// ==========================================

// ==========================================
// 9. CARPIF: ARC ROUTING CON IMPIANTI INTERMEDI (IF)
// ==========================================
async function loadCarpifConfig() {
  try {
    const res = await fetch('/api/carpif/config');
    if (!res.ok) throw new Error('Errore HTTP ' + res.status);
    State.carpifConfig = await res.json();
    renderCarpifTables();
    renderCarpifLeafletMap(State.carpifConfig, null);
  } catch (err) {
    console.error('Errore loadCarpifConfig:', err);
    showToast('Errore caricamento scenario CARPIF', 'error');
  }
}

function renderCarpifTables() {
  if (!State.carpifConfig) return;

  // 1. Facilities
  const facBody = document.getElementById('carpifFacilitiesBody');
  if (facBody) {
    facBody.innerHTML = '';
    (State.carpifConfig.intermediate_facilities || []).forEach((fac, idx) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight:700; color:#38bdf8;">${fac.id}</td>
        <td><input type="text" class="cell-inp" style="width:100%; font-weight:600;" value="${fac.name || ''}" onchange="updateCarpifFacility(${idx}, 'name', this.value)"></td>
        <td>
          <select class="cell-inp" onchange="updateCarpifFacility(${idx}, 'type', this.value)">
            <option value="TMB_RECYCLING" ${fac.type === 'TMB_RECYCLING' ? 'selected' : ''}>TMB / Riciclo</option>
            <option value="LANDFILL_TRANSFER" ${fac.type === 'LANDFILL_TRANSFER' ? 'selected' : ''}>Discarica / Inerti</option>
            <option value="SALT_SILO" ${fac.type === 'SALT_SILO' ? 'selected' : ''}>Silo Rifornimento Sale</option>
          </select>
        </td>
        <td><input type="number" class="cell-inp" style="width:75px;" value="${fac.dump_time_min || 20}" onchange="updateCarpifFacility(${idx}, 'dump_time_min', parseFloat(this.value)||20)"></td>
        <td><input type="number" class="cell-inp" style="width:75px;" value="${fac.dump_cost_eur || 15}" onchange="updateCarpifFacility(${idx}, 'dump_cost_eur', parseFloat(this.value)||15)"></td>
        <td><input type="number" step="0.0001" class="cell-inp" style="width:85px;" value="${fac.lat || 45.90}" onchange="updateCarpifFacility(${idx}, 'lat', parseFloat(this.value))"></td>
        <td><input type="number" step="0.0001" class="cell-inp" style="width:85px;" value="${fac.lon || 12.31}" onchange="updateCarpifFacility(${idx}, 'lon', parseFloat(this.value))"></td>
        <td><button class="btn btn-secondary btn-sm" style="color:#ef4444;" onclick="deleteCarpifFacilityRow(${idx})">🗑️</button></td>
      `;
      facBody.appendChild(tr);
    });
  }

  // 2. Streets
  const strBody = document.getElementById('carpifStreetsBody');
  if (strBody) {
    strBody.innerHTML = '';
    (State.carpifConfig.streets || []).forEach((s, idx) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight:700;">#${s.id}</td>
        <td><input type="text" class="cell-inp" style="width:100%; font-weight:600;" value="${s.name || ''}" onchange="updateCarpifStreet(${idx}, 'name', this.value)"></td>
        <td><input type="number" class="cell-inp" style="width:55px;" value="${s.u}" onchange="updateCarpifStreet(${idx}, 'u', parseInt(this.value)||0)"></td>
        <td><input type="number" class="cell-inp" style="width:55px;" value="${s.v}" onchange="updateCarpifStreet(${idx}, 'v', parseInt(this.value)||0)"></td>
        <td><input type="number" step="0.1" class="cell-inp" style="width:70px;" value="${s.length_km || 2.0}" onchange="updateCarpifStreet(${idx}, 'length_km', parseFloat(this.value)||1.0)"></td>
        <td><input type="number" step="50" class="cell-inp" style="width:85px; font-weight:700; color:#f59e0b;" value="${s.demand_kg || 0}" onchange="updateCarpifStreet(${idx}, 'demand_kg', parseFloat(this.value)||0)"></td>
        <td><input type="number" step="0.1" class="cell-inp" style="width:70px;" value="${s.transit_cost || 2.5}" onchange="updateCarpifStreet(${idx}, 'transit_cost', parseFloat(this.value)||1.0)"></td>
        <td><input type="number" step="0.1" class="cell-inp" style="width:70px;" value="${s.service_cost || 4.5}" onchange="updateCarpifStreet(${idx}, 'service_cost', parseFloat(this.value)||1.0)"></td>
        <td><button class="btn btn-secondary btn-sm" style="color:#ef4444;" onclick="deleteCarpifStreetRow(${idx})">🗑️</button></td>
      `;
      strBody.appendChild(tr);
    });
  }

  // 3. Vehicles
  const vehBody = document.getElementById('carpifVehiclesBody');
  if (vehBody) {
    vehBody.innerHTML = '';
    (State.carpifConfig.vehicles || []).forEach((v, idx) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><input type="text" class="cell-inp" style="width:100%; font-weight:600;" value="${v.name || ''}" onchange="updateCarpifVehicle(${idx}, 'name', this.value)"></td>
        <td><input type="number" step="100" class="cell-inp" style="width:100px; font-weight:700; color:#38bdf8;" value="${v.capacity_kg || 4000}" onchange="updateCarpifVehicle(${idx}, 'capacity_kg', parseFloat(this.value)||4000)"></td>
        <td><input type="number" class="cell-inp" style="width:85px;" value="${v.fixed_cost || 130}" onchange="updateCarpifVehicle(${idx}, 'fixed_cost', parseFloat(this.value)||130)"></td>
        <td><input type="number" step="0.05" class="cell-inp" style="width:85px;" value="${v.cost_per_km || 1.35}" onchange="updateCarpifVehicle(${idx}, 'cost_per_km', parseFloat(this.value)||1.35)"></td>
        <td><input type="number" step="0.5" class="cell-inp" style="width:85px;" value="${v.max_shift_hours || 7.0}" onchange="updateCarpifVehicle(${idx}, 'max_shift_hours', parseFloat(this.value)||7.0)"></td>
        <td><button class="btn btn-secondary btn-sm" style="color:#ef4444;" onclick="deleteCarpifVehicleRow(${idx})">🗑️</button></td>
      `;
      vehBody.appendChild(tr);
    });
  }
}

function updateCarpifFacility(idx, field, val) {
  if (State.carpifConfig && State.carpifConfig.intermediate_facilities && State.carpifConfig.intermediate_facilities[idx]) {
    State.carpifConfig.intermediate_facilities[idx][field] = val;
    renderCarpifLeafletMap(State.carpifConfig, State.carpifResult || null);
  }
}

function addCarpifFacilityRow() {
  if (!State.carpifConfig) return;
  if (!State.carpifConfig.intermediate_facilities) State.carpifConfig.intermediate_facilities = [];
  const nextId = 100 + State.carpifConfig.intermediate_facilities.length + 1;
  State.carpifConfig.intermediate_facilities.push({
    id: nextId,
    name: 'Nuovo Impianto IF #' + nextId,
    type: 'TMB_RECYCLING',
    dump_time_min: 20,
    dump_cost_eur: 18.0,
    lat: 45.8900,
    lon: 12.3100,
    color: '#10b981'
  });
  renderCarpifTables();
  renderCarpifLeafletMap(State.carpifConfig, State.carpifResult || null);
  showToast('Nuovo impianto intermedio aggiunto!');
}

function deleteCarpifFacilityRow(idx) {
  if (State.carpifConfig && State.carpifConfig.intermediate_facilities) {
    State.carpifConfig.intermediate_facilities.splice(idx, 1);
    renderCarpifTables();
    renderCarpifLeafletMap(State.carpifConfig, State.carpifResult || null);
  }
}

function updateCarpifStreet(idx, field, val) {
  if (State.carpifConfig && State.carpifConfig.streets && State.carpifConfig.streets[idx]) {
    State.carpifConfig.streets[idx][field] = val;
    renderCarpifLeafletMap(State.carpifConfig, State.carpifResult || null);
  }
}

function addCarpifStreetRow() {
  if (!State.carpifConfig) return;
  if (!State.carpifConfig.streets) State.carpifConfig.streets = [];
  const nextId = State.carpifConfig.streets.length + 1;
  State.carpifConfig.streets.push({
    id: nextId,
    name: 'Nuova Via Raccolta ' + nextId,
    u: 1, v: 2,
    length_km: 2.0,
    demand_kg: 1500,
    transit_cost: 2.5,
    service_cost: 4.5,
    lat1: 45.8900, lon1: 12.3000,
    lat2: 45.8950, lon2: 12.3080
  });
  renderCarpifTables();
  renderCarpifLeafletMap(State.carpifConfig, State.carpifResult || null);
  showToast('Nuova tratta stradale aggiunta!');
}

function deleteCarpifStreetRow(idx) {
  if (State.carpifConfig && State.carpifConfig.streets) {
    State.carpifConfig.streets.splice(idx, 1);
    renderCarpifTables();
    renderCarpifLeafletMap(State.carpifConfig, State.carpifResult || null);
  }
}

function updateCarpifVehicle(idx, field, val) {
  if (State.carpifConfig && State.carpifConfig.vehicles && State.carpifConfig.vehicles[idx]) {
    State.carpifConfig.vehicles[idx][field] = val;
  }
}

function addCarpifVehicleRow() {
  if (!State.carpifConfig) return;
  if (!State.carpifConfig.vehicles) State.carpifConfig.vehicles = [];
  const nextIdx = State.carpifConfig.vehicles.length + 1;
  State.carpifConfig.vehicles.push({
    name: 'Compattatore_IF_' + nextIdx,
    capacity_kg: 4000,
    fixed_cost: 130.0,
    cost_per_km: 1.35,
    max_shift_hours: 7.0
  });
  renderCarpifTables();
  showToast('Nuovo compattatore CARPIF aggiunto!');
}

function deleteCarpifVehicleRow(idx) {
  if (State.carpifConfig && State.carpifConfig.vehicles) {
    State.carpifConfig.vehicles.splice(idx, 1);
    renderCarpifTables();
  }
}

async function resetCarpif() {
  try {
    const res = await fetch('/api/carpif/reset', { method: 'POST' });
    if (!res.ok) throw new Error('Errore reset CARPIF');
    const data = await res.json();
    State.carpifConfig = data.config;
    State.carpifResult = null;
    const resCard = document.getElementById('carpifResultsCard');
    if (resCard) resCard.style.display = 'none';
    renderCarpifTables();
    renderCarpifLeafletMap(State.carpifConfig, null);
    showToast('Scenario CARPIF ripristinato ai valori predefiniti.');
  } catch (err) {
    console.error('Errore resetCarpif:', err);
    showToast('Errore durante il ripristino CARPIF', 'error');
  }
}

async function solveCarpif() {
  const btn = document.getElementById('btnSolveCarpif');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '⏳ Risoluzione CARPIF in corso...';
  }

  try {
    const res = await fetch('/api/carpif/solve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(State.carpifConfig)
    });
    if (!res.ok) throw new Error('Errore risoluzione CARPIF: ' + res.statusText);
    const result = await res.json();
    State.carpifResult = result;
    renderCarpifResults(result);
    renderCarpifLeafletMap(State.carpifConfig, result);
    showToast('Ottimizzazione CARPIF completata con successo!', 'success');
  } catch (err) {
    console.error('Errore solveCarpif:', err);
    showToast('Errore nel calcolo CARPIF: ' + err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '⚡ Risolvi CARPIF (Scarichi Intermedi)';
    }
  }
}

function renderCarpifResults(res) {
  const card = document.getElementById('carpifResultsCard');
  if (!card || !res) return;
  card.style.display = 'block';

  const kpi = res.carpif_kpi || {};
  document.getElementById('carpifKpiVehUsed').innerText = kpi.vehicles_needed_carpif ?? res.active_vehicles_count ?? '--';
  document.getElementById('carpifKpiVehWithout').innerText = kpi.vehicles_needed_without_if ?? '--';
  document.getElementById('carpifKpiVehSaved').innerText = '-' + (kpi.vehicles_saved_count ?? 0) + ' compattatori';
  document.getElementById('carpifKpiVehSavedPct').innerText = (kpi.efficiency_gain_pct ?? 0) + '% flotta fisica risparmiata';
  document.getElementById('carpifKpiCapitalSaved').innerText = (kpi.fixed_capital_saved_eur ?? 0) + ' €';
  document.getElementById('carpifKpiDumpsCount').innerText = kpi.total_intermediate_dumps ?? 0;

  // Dettaglio corse per veicolo
  const container = document.getElementById('carpifRoutesContainer');
  if (container) {
    container.innerHTML = '';
    const vehMap = res.vehicles || {};
    Object.keys(vehMap).forEach(vname => {
      const v = vehMap[vname];
      if (!v.used) return;

      const vCard = document.createElement('div');
      vCard.style.cssText = 'background: rgba(30, 41, 59, 0.6); border: 1px solid var(--border-color); border-radius: 8px; padding: 14px; margin-bottom: 12px;';

      let tripsHtml = '';
      (v.trips || []).forEach(t => {
        tripsHtml += `
          <div style="background: rgba(15, 23, 42, 0.5); border-left: 3px solid #10b981; padding: 8px 12px; margin-top: 8px; border-radius: 4px; font-size: 12.5px;">
            <div style="font-weight: 700; color: #34d399; margin-bottom: 4px;">
              🚛 Viaggio #${t.trip_number}: ${t.collected_kg} kg raccolti &mdash; Scarico: <span style="color: #38bdf8;">${t.unloaded_at}</span> (${t.duration_min} min)
            </div>
            <div style="color: var(--text-secondary);">
              <b>Vie coperte:</b> ${t.streets_serviced.join(', ')}
            </div>
          </div>
        `;
      });

      let dumpsHtml = '';
      if (v.dumps && v.dumps.length > 0) {
        dumpsHtml = '<div style="margin-top: 8px; font-size: 12px; color: #a7f3d0;"><b>Soste agli Impianti IF:</b> ' +
          v.dumps.map(d => `${d.facility_name} (${d.dumped_kg} kg, +${d.dump_time_min}m sosta)`).join(' &bull; ') + '</div>';
      }

      vCard.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
          <h4 style="font-size: 14.5px; color: #38bdf8; margin: 0;">🚚 ${vname}</h4>
          <span style="font-size: 12px; color: var(--text-muted);">
            Carico Totale: <b>${v.total_collected_kg} kg</b> | Costo Operativo: <b>${v.total_cost_eur} €</b> | Durata Turno: <b>${v.duration_min} min / ${v.max_shift_min} min</b> (Margine: ${v.slack_min} min)
          </span>
        </div>
        ${dumpsHtml}
        <div style="margin-top: 10px;">
          ${tripsHtml}
        </div>
      `;
      container.appendChild(vCard);
    });
  }

  // Scroll verso i risultati
  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderCarpifLeafletMap(cfg, res) {
  const mapDiv = document.getElementById('carpifMap');
  if (!mapDiv || typeof L === 'undefined') return;

  if (!State.leafletMaps) State.leafletMaps = {};
  if (State.leafletMaps['carpifMap']) {
    try { State.leafletMaps['carpifMap'].remove(); } catch (_) {}
  }

  const depot = (cfg && cfg.depot) ? cfg.depot : { lat: 45.885, lon: 12.301 };
  const map = L.map('carpifMap').setView([depot.lat, depot.lon], 13);
  State.leafletMaps['carpifMap'] = map;

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; OpenStreetMap contributors | CARPIF Multi-Trip'
  }).addTo(map);

  // Marker Deposito
  const depotIcon = L.divIcon({
    className: 'custom-depot-marker',
    html: '<div style="background: #2563eb; color: #fff; width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 16px; border: 2px solid #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.4);">🏢</div>',
    iconSize: [30, 30],
    iconAnchor: [15, 15]
  });
  L.marker([depot.lat, depot.lon], { icon: depotIcon })
    .addTo(map)
    .bindPopup(`<b>${depot.name || 'Deposito Centrale'}</b><br>Base operativa di partenza e rientro flotta.`);

  // Marker Impianti Intermedi (IF)
  (cfg.intermediate_facilities || []).forEach(fac => {
    const facIcon = L.divIcon({
      className: 'custom-fac-marker',
      html: `<div style="background: #10b981; color: #fff; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 16px; border: 2px solid #fff; box-shadow: 0 2px 8px rgba(16,185,129,0.5);">♻️</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });
    L.marker([fac.lat, fac.lon], { icon: facIcon })
      .addTo(map)
      .bindPopup(`
        <b style="color:#10b981;">${fac.name}</b><br>
        <b>Tipo:</b> ${fac.type}<br>
        <b>Tempo Scarico:</b> ${fac.dump_time_min} min<br>
        <b>Tariffa Sosta:</b> ${fac.dump_cost_eur} €<br>
        <i>Struttura di azzeramento carico a bordo (CARPIF)</i>
      `);
  });

  // Polylines strade della rete
  (cfg.streets || []).forEach(s => {
    if (s.lat1 && s.lon1 && s.lat2 && s.lon2) {
      const line = L.polyline([[s.lat1, s.lon1], [s.lat2, s.lon2]], {
        color: '#64748b',
        weight: 4,
        opacity: 0.6
      }).addTo(map);
      line.bindPopup(`<b>${s.name}</b><br>Domanda: <b>${s.demand_kg} kg</b><br>Lunghezza: ${s.length_km} km`);
    }
  });

  // Se ci sono risultati, disegna i percorsi colorati per veicolo (attivabili/disattivabili)
  if (res && res.vehicles) {
    const colors = ['#38bdf8', '#f59e0b', '#ec4899', '#8b5cf6', '#22c55e', '#ef4444'];
    const nodeCoord = {};
    nodeCoord[depot.id !== undefined ? depot.id : 0] = [depot.lat, depot.lon];
    (cfg.streets || []).forEach(s => {
      if (s.lat1 && s.lon1) nodeCoord[s.u] = [s.lat1, s.lon1];
      if (s.lat2 && s.lon2) nodeCoord[s.v] = [s.lat2, s.lon2];
    });
    (cfg.intermediate_facilities || []).forEach(f => { nodeCoord[f.id] = [f.lat, f.lon]; });
    const streetById = {};
    (cfg.streets || []).forEach(s => { streetById[s.id] = s; });
    const overlays = {};
    if (!State.vehHidden) State.vehHidden = {};
    if (!State.vehHidden.carpifMap) State.vehHidden.carpifMap = {};
    let cIdx = 0;
    Object.keys(res.vehicles).forEach(vname => {
      const v = res.vehicles[vname];
      if (!v.used) return;
      const vehColor = colors[cIdx % colors.length];
      cIdx++;
      const g = L.layerGroup();
      g._vName = vname;
      overlays[`<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${vehColor};margin-right:5px;vertical-align:middle;"></span>${vname}`] = g;
      if (!State.vehHidden.carpifMap[vname]) g.addTo(map);

      (v.movements || []).forEach(m => {
        const pa = nodeCoord[m.from_node], pb = nodeCoord[m.to_node];
        if (m.type === 'SERVIZIO') {
          const st = streetById[m.street_id];
          const pts = st && st.lat1 ? [[st.lat1, st.lon1], [st.lat2, st.lon2]] : (pa && pb ? [pa, pb] : null);
          if (pts) L.polyline(pts, { color: vehColor, weight: 6, opacity: 0.95 }).addTo(g)
            .bindTooltip(`${vname} • ${m.street_name || ''} (${m.demand_kg} kg)`, { sticky: true });
        } else if (pa && pb && m.type !== 'SCARICO_IF') {
          L.polyline([pa, pb], { color: vehColor, weight: 3, opacity: 0.7, dashArray: '7, 6' }).addTo(g)
            .bindTooltip(`${vname} • ${m.description || m.type}`, { sticky: true });
        }
        if (m.type === 'TRANSITO_IF' || m.type === 'SCARICO_IF') {
          const fac = (cfg.intermediate_facilities || []).find(f => f.id === m.facility_id || f.id === m.to_node);
          if (fac) {
            L.circleMarker([fac.lat, fac.lon], { radius: 12, color: '#34d399', fillColor: '#10b981', fillOpacity: 0.8 })
              .addTo(g).bindPopup(`<b>Scarico ${vname}</b><br>${m.description}`);
          }
        }
      });
    });
    if (Object.keys(overlays).length) {
      L.control.layers(null, overlays, { position: 'topleft', collapsed: false }).addTo(map);
      map.on('overlayadd', ev => { if (ev.layer._vName) delete State.vehHidden.carpifMap[ev.layer._vName]; });
      map.on('overlayremove', ev => { if (ev.layer._vName) State.vehHidden.carpifMap[ev.layer._vName] = true; });
    }
  }
}

// ==========================================
// 10. DCARP: DYNAMIC CARP & GESTIONE IMPREVISTI REAL-TIME
// ==========================================
async function loadDcarpConfig() {
  try {
    const res = await fetch('/api/dcarp/config');
    if (!res.ok) throw new Error('Errore HTTP ' + res.status);
    State.dcarpConfig = await res.json();
    State.dcarpSelectedEvent = (State.dcarpConfig.available_events && State.dcarpConfig.available_events[0]) 
      ? State.dcarpConfig.available_events[0] 
      : { type: 'URGENT_DEMAND' };
    renderDcarpTables();
    renderDcarpLeafletMap(State.dcarpConfig, null);
  } catch (err) {
    console.error('Errore loadDcarpConfig:', err);
    showToast('Errore caricamento scenario DCARP', 'error');
  }
}

function renderDcarpTables() {
  if (!State.dcarpConfig) return;

  // 1. Fleet
  const fleetBody = document.getElementById('dcarpFleetBody');
  if (fleetBody) {
    fleetBody.innerHTML = '';
    (State.dcarpConfig.vehicles || []).forEach(v => {
      const isBroken = (v.status === 'IN_AVARIA');
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight:700; color:#38bdf8;">${v.name}</td>
        <td><span class="badge" style="background:${isBroken ? 'rgba(239,68,68,0.2)' : 'rgba(16,185,129,0.2)'}; color:${isBroken ? '#ef4444' : '#34d399'}; padding:3px 8px; border-radius:4px; font-weight:700;">${v.status || 'OPERATIVO'}</span></td>
        <td style="font-weight:600;">Incrocio Nodo #${v.current_node}</td>
        <td style="font-weight:700; color:#f59e0b;">${v.current_load_kg} kg</td>
        <td>${v.capacity_kg} kg</td>
        <td style="font-weight:700; color:#10b981;">${Math.max(0, v.capacity_kg - v.current_load_kg)} kg</td>
      `;
      fleetBody.appendChild(tr);
    });
  }

  // 2. Streets
  const strBody = document.getElementById('dcarpStreetsBody');
  if (strBody) {
    strBody.innerHTML = '';
    (State.dcarpConfig.streets || []).forEach(s => {
      const isServed = (s.status === 'SERVED');
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight:700;">#${s.id}</td>
        <td style="font-weight:600;">${s.name}</td>
        <td>Nodo ${s.u}</td>
        <td>Nodo ${s.v}</td>
        <td>${s.length_km} km</td>
        <td style="font-weight:700; color:#f59e0b;">${s.demand_kg} kg</td>
        <td>
          <span class="badge" style="background:${isServed ? 'rgba(56,189,248,0.2)' : 'rgba(245,158,11,0.2)'}; color:${isServed ? '#38bdf8' : '#f59e0b'}; padding:3px 8px; border-radius:4px; font-size:11px; font-weight:700;">
            ${isServed ? 'COMPLETATA (Congelata)' : 'IN PROGRAMMA'}
          </span>
        </td>
        <td style="color:var(--text-secondary);">${s.serviced_by || s.original_vehicle || '--'}</td>
      `;
      strBody.appendChild(tr);
    });
  }
}

function selectDcarpEvent(type, el) {
  if (!State.dcarpConfig) return;
  const cards = document.querySelectorAll('#dcarpEventSelector .wizard-option-card');
  cards.forEach(c => {
    c.classList.remove('selected');
    c.style.border = '1px solid var(--border-color)';
    c.style.background = 'rgba(30, 41, 59, 0.5)';
  });

  if (el) {
    el.classList.add('selected');
    el.style.border = '2px solid #38bdf8';
    el.style.background = 'rgba(56, 189, 248, 0.1)';
  }

  const found = (State.dcarpConfig.available_events || []).find(e => e.type === type);
  if (found) {
    State.dcarpSelectedEvent = found;
    showToast('Evento selezionato: ' + found.title);
  }
}

async function resetDcarp() {
  try {
    const res = await fetch('/api/dcarp/reset', { method: 'POST' });
    if (!res.ok) throw new Error('Errore reset DCARP');
    const data = await res.json();
    State.dcarpConfig = data.config;
    State.dcarpResult = null;
    State.dcarpSelectedEvent = (data.config.available_events && data.config.available_events[0]) ? data.config.available_events[0] : null;

    const term = document.getElementById('dcarpTerminalLog');
    if (term) term.innerHTML = '<span style="color: #64748b;">[Scenario ripristinato. In attesa di trigger evento dinamico...]</span>';

    const resCard = document.getElementById('dcarpResultsCard');
    if (resCard) resCard.style.display = 'none';

    renderDcarpTables();
    renderDcarpLeafletMap(State.dcarpConfig, null);
    showToast('Scenario dinamico DCARP ripristinato.');
  } catch (err) {
    console.error('Errore resetDcarp:', err);
    showToast('Errore ripristino DCARP', 'error');
  }
}

async function solveDcarp() {
  const btn = document.getElementById('btnSolveDcarp');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '⏳ Re-routing real-time in corso...';
  }

  try {
    const payload = {
      ...State.dcarpConfig,
      trigger_event: State.dcarpSelectedEvent || (State.dcarpConfig.available_events ? State.dcarpConfig.available_events[0] : null)
    };

    const res = await fetch('/api/dcarp/solve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('Errore HTTP ' + res.status);
    const result = await res.json();
    State.dcarpResult = result;
    renderDcarpResults(result);
    renderDcarpLeafletMap(State.dcarpConfig, result);
    showToast('Re-ottimizzazione dinamica completata!', 'success');
  } catch (err) {
    console.error('Errore solveDcarp:', err);
    showToast('Errore re-routing DCARP: ' + err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '🚨 Simula Evento & Ricalcola (Re-Optimization)';
    }
  }
}

function renderDcarpResults(res) {
  const card = document.getElementById('dcarpResultsCard');
  if (!card || !res) return;
  card.style.display = 'block';

  // Terminal log
  const term = document.getElementById('dcarpTerminalLog');
  if (term && res.event_logs) {
    term.innerHTML = res.event_logs.map(log => `<div>${log}</div>`).join('');
    term.scrollTop = term.scrollHeight;
  }

  // KPI
  const kpi = res.disruption_kpi || {};
  document.getElementById('dcarpKpiSeverity').innerText = kpi.disruption_severity || '--';
  document.getElementById('dcarpKpiFleetPct').innerText = (kpi.operational_fleet_pct || 100) + '%';
  document.getElementById('dcarpKpiReassigned').innerText = (kpi.reassigned_streets_total || 0) + ' tratte';
  document.getElementById('dcarpKpiServedPre').innerText = (res.already_served_count || 0) + ' tratte';

  // Routes container
  const container = document.getElementById('dcarpRoutesContainer');
  if (container) {
    container.innerHTML = '';
    const vehMap = res.vehicles || {};
    Object.keys(vehMap).forEach(vid => {
      const v = vehMap[vid];
      const isBroken = (v.status === 'IN_AVARIA_FERMO');

      const vCard = document.createElement('div');
      vCard.style.cssText = `background: rgba(30, 41, 59, 0.6); border: 1px solid ${isBroken ? 'rgba(239,68,68,0.4)' : 'rgba(56,189,248,0.4)'}; border-radius: 8px; padding: 14px; margin-bottom: 12px;`;

      let movesHtml = '';
      (v.movements || []).forEach(m => {
        let badgeColor = '#38bdf8';
        if (m.type === 'AVARIA_STOP') badgeColor = '#ef4444';
        else if (m.type === 'SERVIZIO_URGENTE') badgeColor = '#f97316';
        else if (m.type === 'TRANSITO_BYPASS') badgeColor = '#f59e0b';

        movesHtml += `
          <div style="font-size: 12px; padding: 4px 8px; border-left: 2px solid ${badgeColor}; margin-top: 4px; background: rgba(15, 23, 42, 0.4);">
            <span style="font-weight: 700; color: ${badgeColor};">[${m.type}]</span> ${m.description}
          </div>
        `;
      });

      vCard.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
          <h4 style="font-size: 14.5px; color: ${isBroken ? '#ef4444' : '#38bdf8'}; margin: 0;">
            ${isBroken ? '💥 [IN AVARIA] ' : '🚚 '} ${v.vehicle_name}
          </h4>
          <span style="font-size: 12px; color: var(--text-muted);">
            Origine Virtuale: <b>Nodo #${v.virtual_start_node}</b> | Carico Pre-Evento: <b>${v.initial_load_at_event_kg} kg</b> | Carico Finale: <b>${v.final_load_kg} kg / ${v.capacity_kg} kg</b>
          </span>
        </div>
        ${v.reassigned_streets && v.reassigned_streets.length > 0 ? `<div style="font-size: 12.5px; color: #a7f3d0; margin-top: 6px;"><b>Tratte Riassegnate Post-Evento:</b> ${v.reassigned_streets.join(', ')}</div>` : ''}
        <div style="margin-top: 8px;">
          ${movesHtml}
        </div>
      `;
      container.appendChild(vCard);
    });
  }

  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderDcarpLeafletMap(cfg, res) {
  const mapDiv = document.getElementById('dcarpMap');
  if (!mapDiv || typeof L === 'undefined') return;

  if (!State.leafletMaps) State.leafletMaps = {};
  if (State.leafletMaps['dcarpMap']) {
    try { State.leafletMaps['dcarpMap'].remove(); } catch (_) {}
  }

  const depot = (cfg && cfg.depot) ? cfg.depot : { lat: 45.885, lon: 12.301 };
  const map = L.map('dcarpMap').setView([depot.lat, depot.lon], 13);
  State.leafletMaps['dcarpMap'] = map;

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; OpenStreetMap contributors | DCARP Real-Time Dispatch'
  }).addTo(map);

  // Marker Deposito
  const depotIcon = L.divIcon({
    className: 'custom-depot-marker',
    html: '<div style="background: #2563eb; color: #fff; width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 16px; border: 2px solid #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.4);">🏢</div>',
    iconSize: [30, 30],
    iconAnchor: [15, 15]
  });
  L.marker([depot.lat, depot.lon], { icon: depotIcon })
    .addTo(map)
    .bindPopup(`<b>${depot.name || 'Deposito Autoparco'}</b>`);

  // Strade
  (cfg.streets || []).forEach(s => {
    if (s.lat1 && s.lon1 && s.lat2 && s.lon2) {
      const isServed = (s.status === 'SERVED');
      const line = L.polyline([[s.lat1, s.lon1], [s.lat2, s.lon2]], {
        color: isServed ? '#10b981' : '#f59e0b',
        weight: 5,
        opacity: isServed ? 0.7 : 0.9,
        dashArray: isServed ? '6, 6' : null
      }).addTo(map);
      line.bindPopup(`
        <b>${s.name}</b><br>
        Stato: <b>${isServed ? 'COMPLETATA (Pre-evento)' : 'DA SERVIRE'}</b><br>
        Domanda: ${s.demand_kg} kg | Lunghezza: ${s.length_km} km
      `);
    }
  });

  // Posizioni live compattatori (Compiti Virtuali)
  (cfg.vehicles || []).forEach(v => {
    const isBroken = (v.status === 'IN_AVARIA');
    // Trova le coordinate del nodo corrente cercando nelle strade
    let p = [depot.lat, depot.lon];
    (cfg.streets || []).forEach(s => {
      if (s.u === v.current_node) p = [s.lat1, s.lon1];
      else if (s.v === v.current_node) p = [s.lat2, s.lon2];
    });

    const truckIcon = L.divIcon({
      className: 'custom-truck-marker',
      html: `<div style="background: ${isBroken ? '#ef4444' : '#38bdf8'}; color: #fff; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 16px; border: 2px solid #fff; box-shadow: 0 2px 8px rgba(0,0,0,0.5);">${isBroken ? '💥' : '🚚'}</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });
    L.marker(p, { icon: truckIcon })
      .addTo(map)
      .bindPopup(`
        <b style="color:${isBroken ? '#ef4444' : '#38bdf8'};">${v.name}</b><br>
        <b>Stato:</b> ${v.status || 'OPERATIVO'}<br>
        <b>Posizione Istantanea:</b> Nodo #${v.current_node}<br>
        <b>Carico a bordo:</b> ${v.current_load_kg} kg / ${v.capacity_kg} kg<br>
        <i>Origine Compito Virtuale</i>
      `);
  });

  // Se l'evento selezionato include una strada bloccata o urgente, evidenziala
  const ev = (res && res.trigger_event) ? res.trigger_event : State.dcarpSelectedEvent;
  if (ev && ev.type === 'ROAD_BLOCK' && ev.data) {
    // Cerchiamo la via bloccata
    const blkStreet = (cfg.streets || []).find(s => s.id === ev.data.blocked_street_id || (s.u === ev.data.blocked_u && s.v === ev.data.blocked_v));
    if (blkStreet && blkStreet.lat1) {
      L.polyline([[blkStreet.lat1, blkStreet.lon1], [blkStreet.lat2, blkStreet.lon2]], {
        color: '#ef4444',
        weight: 8,
        opacity: 0.9
      }).addTo(map).bindPopup(`<b style="color:#ef4444;">⛔ STRADA BLOCCATA</b><br>${blkStreet.name}<br>Cantiere / Fuga gas: bypass attivo`);
    }
  } else if (ev && ev.type === 'URGENT_DEMAND' && ev.data) {
    if (ev.data.lat1 && ev.data.lon1 && ev.data.lat2 && ev.data.lon2) {
      L.polyline([[ev.data.lat1, ev.data.lon1], [ev.data.lat2, ev.data.lon2]], {
        color: '#f97316',
        weight: 7,
        opacity: 0.95
      }).addTo(map).bindPopup(`<b style="color:#f97316;">🚨 TRATTA URGENTE INSERITA</b><br>${ev.data.name}<br>Domanda: ${ev.data.demand_kg} kg`);
    }
  }

  // Tracciati dei mezzi ricalcolati (attivabili/disattivabili)
  if (res && res.vehicles) {
    const colors = ['#38bdf8', '#f59e0b', '#ec4899', '#8b5cf6', '#22c55e', '#ef4444'];
    const nodeCoord = {};
    nodeCoord[depot.id !== undefined ? depot.id : 0] = [depot.lat, depot.lon];
    (cfg.streets || []).forEach(s => {
      if (s.lat1 && s.lon1) nodeCoord[s.u] = [s.lat1, s.lon1];
      if (s.lat2 && s.lon2) nodeCoord[s.v] = [s.lat2, s.lon2];
    });
    const streetById = {};
    (cfg.streets || []).forEach(s => { streetById[s.id] = s; });
    if (!State.vehHidden) State.vehHidden = {};
    if (!State.vehHidden.dcarpMap) State.vehHidden.dcarpMap = {};
    const overlays = {};
    let cIdx = 0;
    Object.keys(res.vehicles).forEach(vid => {
      const v = res.vehicles[vid];
      const name = v.vehicle_name || vid;
      const col = colors[cIdx % colors.length];
      cIdx++;
      const g = L.layerGroup();
      g._vName = name;
      overlays[`<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${col};margin-right:5px;vertical-align:middle;"></span>${name}`] = g;
      if (!State.vehHidden.dcarpMap[name]) g.addTo(map);
      (v.movements || []).forEach(m => {
        const pa = nodeCoord[m.from_node], pb = nodeCoord[m.to_node];
        if (m.type === 'SERVIZIO' || m.type === 'SERVIZIO_URGENTE') {
          const st = streetById[m.street_id];
          const pts = st && st.lat1 ? [[st.lat1, st.lon1], [st.lat2, st.lon2]] : (pa && pb ? [pa, pb] : null);
          if (pts) L.polyline(pts, { color: col, weight: 6, opacity: 0.95 }).addTo(g)
            .bindTooltip(`${name} • ${m.street_name || ''}`, { sticky: true });
        } else if (pa && pb && m.type !== 'AVARIA_STOP') {
          L.polyline([pa, pb], { color: col, weight: 3, opacity: 0.7, dashArray: '7, 6' }).addTo(g)
            .bindTooltip(`${name} • ${m.description || m.type}`, { sticky: true });
        }
      });
    });
    if (Object.keys(overlays).length) {
      L.control.layers(null, overlays, { position: 'topleft', collapsed: false }).addTo(map);
      map.on('overlayadd', ev => { if (ev.layer._vName) delete State.vehHidden.dcarpMap[ev.layer._vName]; });
      map.on('overlayremove', ev => { if (ev.layer._vName) State.vehHidden.dcarpMap[ev.layer._vName] = true; });
    }
  }
}

// AVVIO DOMContentLoaded
// ==========================================
window.addEventListener('DOMContentLoaded', () => {
  if (typeof initAuth === 'function') initAuth();
  const seoPathMap = {
    '/cvrp': 'tab-cvrp',
    '/vrptw': 'tab-vrptw',
    '/carp': 'tab-carp',
    '/ev-vrp': 'tab-intermediate',
    '/vrppd': 'tab-vrppd',
    '/mdvrp': 'tab-mdvrp',
    '/pcarp': 'tab-pcarp',
    '/carptw': 'tab-carptw',
    '/carpif': 'tab-carpif',
    '/dcarp': 'tab-dcarp',
    '/faq': 'tab-faq'
  };
  const cleanPath = (window.location.pathname || '').replace(/\/+$/, '');
  const seoTab = window.__INITIAL_SEO_TAB__ || seoPathMap[cleanPath];
  const hash = (window.location.hash || '').replace('#', '');
  if (seoTab && document.getElementById(seoTab)) {
    switchMainTab(seoTab);
  } else if (hash && document.getElementById(hash) && hash !== 'tab-selector' && hash !== 'tab-faq') {
    switchMainTab(hash);
  } else {
    switchMainTab('tab-selector');
  }
  renderWizardFleetTable();
  calculateRoi();
  evaluateWizard();

  // Listener per aggiornare le freccette dell'accordion FAQ
  document.querySelectorAll('#tab-faq .faq-item summary').forEach(s => {
    s.addEventListener('click', () => {
      setTimeout(updateFaqArrows, 15);
    });
  });
});



// ==========================================
// MODULO CARP INTERATTIVO: MAPPA, MODIFICA VIE, FRECCE & FOGLIO AUTISTA
// ==========================================

State.carpMapDeleteMode = false;
State.carpMapAddMode = false;
State.carpMapAddPoints = [];
State.carpMapTempLayers = [];
State._lastDriverSheetText = '';

function calculateMoveDirection(uId, vId) {
  if (!State.carpConfig || !State.carpConfig.nodes) return { cardinal: 'Avanti ➔', degrees: 0 };
  const u = State.carpConfig.nodes.find(n => n.id === uId);
  const v = State.carpConfig.nodes.find(n => n.id === vId);
  if (!u || !v || u.lat == null || v.lat == null) return { cardinal: 'Avanti ➔', degrees: 0 };

  const dLat = v.lat - u.lat;
  const dLon = v.lon - u.lon;
  const angleDeg = (Math.atan2(dLat, dLon) * 180 / Math.PI + 360) % 360;
  const cardinals = ["Est ➡", "Nord-Est ↗", "Nord ⬆", "Nord-Ovest ↖", "Ovest ⬅", "Sud-Ovest ↙", "Sud ⬇", "Sud-Est ↘"];
  const cardinal = cardinals[Math.round(((angleDeg + 22.5) % 360) / 45) % 8];
  return { cardinal, degrees: Math.round(angleDeg) };
}

function renderCarpLeafletMap(cfg, res) {
  const mapDiv = document.getElementById('carpMap');
  if (!mapDiv || typeof L === 'undefined') return;

  if (!State.leafletMaps) State.leafletMaps = {};
  let map = State.leafletMaps['carpMap'];

  if (!map) {
    map = L.map('carpMap', { zoomControl: true }).setView([45.886, 12.297], 13);
    State.leafletMaps['carpMap'] = map;
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap | OR-Route'
    }).addTo(map);

    // Click handler for map drawing
    map.on('click', function(e) {
      if (State.carpMapAddMode) {
        handleMapClickForAddStreet(e);
      }
    });
  }

  // Clear existing feature layer group if present
  if (map._carpLayers) {
    try { map.removeLayer(map._carpLayers); } catch (_) {}
  }
  map._carpLayers = L.layerGroup().addTo(map);
  const layerGroup = map._carpLayers;
  if (!State.carpHiddenVehicles) State.carpHiddenVehicles = {};
  if (map._carpVehCtl) { try { map.removeControl(map._carpVehCtl); } catch (_) {} map._carpVehCtl = null; }

  if (!cfg || !cfg.nodes || cfg.nodes.length === 0) return;

  const nodeMap = {};
  const latLngs = [];
  cfg.nodes.forEach(n => {
    if (n.lat != null && n.lon != null) {
      nodeMap[n.id] = [parseFloat(n.lat), parseFloat(n.lon)];
      latLngs.push([parseFloat(n.lat), parseFloat(n.lon)]);
    }
  });

  const depInfo = cfg.depot_info || {};
  const exactDepotLat = depInfo.exact_lat ?? (cfg.nodes[0] ? cfg.nodes[0].lat : null);
  const exactDepotLon = depInfo.exact_lon ?? (cfg.nodes[0] ? cfg.nodes[0].lon : null);
  const corridorCoords = depInfo.road_corridor_coords || [];

  if (exactDepotLat != null && exactDepotLon != null) {
    latLngs.push([exactDepotLat, exactDepotLon]);
    const depotIcon = L.divIcon({
      className: 'custom-depot-marker',
      html: '<div style="background: #dc2626; color: #fff; width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 18px; border: 2.5px solid #fff; box-shadow: 0 2px 8px rgba(0,0,0,0.5);">🏭</div>',
      iconSize: [34, 34],
      iconAnchor: [17, 17]
    });
    L.marker([exactDepotLat, exactDepotLon], { icon: depotIcon })
      .addTo(layerGroup)
      .bindPopup(`<b>📍 Cantiere Deposito (Punto di Partenza Flotta)</b><br>${depInfo.address || 'Sede Operativa'}<br><small style="color:#94a3b8;">GPS: ${exactDepotLat.toFixed(5)}, ${exactDepotLon.toFixed(5)}</small>`);
  }

  // 1. Tratto stradale reale Cantiere -> Comune (senza linea retta!)
  if (corridorCoords && corridorCoords.length >= 2) {
    const corridorPoly = L.polyline(corridorCoords, {
      color: '#dc2626',
      weight: 4.5,
      opacity: 0.9,
      lineCap: 'round'
    }).addTo(layerGroup);
    corridorPoly.bindTooltip('🛣️ Tratto Stradale Effettivo: Cantiere Deposito ➔ Rete Comunale', { sticky: true });
    corridorCoords.forEach(pt => latLngs.push(pt));

    if (typeof L.polylineDecorator !== 'undefined') {
      try {
        L.polylineDecorator(corridorPoly, {
          patterns: [
            { offset: '20%', repeat: '80px', symbol: L.Symbol.arrowHead({ pixelSize: 9, polygon: false, pathOptions: { stroke: true, weight: 2.5, color: '#dc2626' } }) }
          ]
        }).addTo(layerGroup);
      } catch (_) {}
    }
  }

  // Street Name lookup & node connectivity
  const streetNameMap = {};
  (cfg.streets || []).forEach(s => {
    streetNameMap[`${s.u}-${s.v}`] = s;
    streetNameMap[`${s.v}-${s.u}`] = s;
  });

  // 2. Disegna tutte le vie della rete (sfondo e click per modifica/eliminazione)
  (cfg.streets || []).forEach(s => {
    if (s.id === 'R0' && corridorCoords.length >= 2) return; // già disegnato con tracciato reale

    const p1 = nodeMap[s.u];
    const p2 = nodeMap[s.v];
    if (!p1 || !p2) return;

    let pts = [p1, p2];
    if (s.geometry && Array.isArray(s.geometry) && s.geometry.length >= 2) {
      pts = s.geometry;
    }

    const hasDemand = (parseFloat(s.demand_kg) || 0) > 0;
    let baseColor = hasDemand ? '#38bdf8' : '#64748b';
    let baseWeight = hasDemand ? 3.5 : 2.5;
    let baseOpacity = 0.75;
    let dashArray = null;

    // Distinzione visiva per zone residenziali ad alto carico e tipologia
    if (s.zone_type === 'res_high') {
      baseColor = '#f97316'; // Arancione brillante per zona residenziale alto carico
      baseWeight = 5.0;
      baseOpacity = 0.9;
    } else if (s.zone_type === 'commercial') {
      baseColor = '#a855f7'; // Viola per commerciale
      baseWeight = 4.0;
    } else if (s.zone_type === 'transit') {
      baseColor = '#64748b'; // Grigio scuro per transito puro
      baseWeight = 2.0;
      dashArray = '5, 5';
    } else if (s.zone_type === 'other') {
      baseColor = '#eab308'; // Ambra
      baseWeight = 3.0;
    }

    // Se c'è un filtro giorno attivo ed è diverso da questo giorno, de-enfatizza visivamente
    const activeDayFilter = State.carpActiveDayFilter;
    if (activeDayFilter && activeDayFilter !== 'ALL' && s.day && s.day != activeDayFilter) {
      baseOpacity = 0.22;
      baseWeight = Math.max(1.5, baseWeight - 1.5);
    }

    const poly = L.polyline(pts, {
      color: baseColor,
      weight: baseWeight,
      opacity: baseOpacity,
      dashArray: dashArray,
      lineCap: 'round'
    }).addTo(layerGroup);

    const lm = s.length_m || (parseFloat(s.transit_cost || 1) * 100);
    const zLabels = {
      res_high: '🏘️ Residenziale Alto Carico (+40%)',
      res_std: '🏠 Residenziale Standard',
      commercial: '🏬 Commerciale (+20%)',
      other: '🌾 Periferica (-30%)',
      transit: '🚫 Solo Transito (0 kg)'
    };
    const zoneBadge = zLabels[s.zone_type] || '🏠 Residenziale Standard';
    const dayBadge = s.day ? `Giorno ${s.day}` : 'Giorno 1';
    const sDemQt = (parseFloat(s.demand_kg || 0) / 100.0).toFixed(1);
    poly.bindTooltip(`<b>${s.name}</b> (${lm.toFixed(0)}m)<br>📅 <b>${dayBadge}</b> &bull; ${zoneBadge}<br>Rifiuti: <b>${sDemQt} qt</b>`, { sticky: true });

    // Click handler sulla tratta: modifica o eliminazione diretta
    poly.on('click', function(e) {
      if (State.carpMapDeleteMode) {
        L.DomEvent.stopPropagation(e);
        deleteStreetFromMap(s.id);
        return;
      }

      // Popup di modifica rapida della via
      const popupHtml = `
        <div style="font-family: Outfit, sans-serif; min-width: 250px; padding: 2px;">
          <div style="font-weight: 700; color: #38bdf8; font-size: 13.5px; margin-bottom: 4px;">🛣️ ${s.name}</div>
          <div style="font-size: 11px; color: #94a3b8; margin-bottom: 8px;">${s.description || 'Tratta comunale'} &bull; ${lm.toFixed(0)} m</div>
          <div style="margin-bottom: 6px;">
            <label style="font-size: 11px; color: #cbd5e1; font-weight: 600; display: block; margin-bottom: 2px;">Nome Via:</label>
            <input type="text" id="mapPopupName_${s.id}" class="cell-inp" style="width: 100%; font-size: 12px; padding: 4px;" value="${s.name}">
          </div>
          <div style="margin-bottom: 6px;">
            <label style="font-size: 11px; color: #cbd5e1; font-weight: 600; display: block; margin-bottom: 2px;">Tipologia Zona & Carico:</label>
            <select id="mapPopupZone_${s.id}" class="cell-inp" style="width: 100%; font-size: 11px; padding: 4px;">
              <option value="res_high" ${s.zone_type === 'res_high' ? 'selected' : ''}>🏘️ Residenziale Alto Carico (+40%)</option>
              <option value="res_std" ${(s.zone_type === 'res_std' || !s.zone_type) ? 'selected' : ''}>🏠 Residenziale Standard (100%)</option>
              <option value="commercial" ${s.zone_type === 'commercial' ? 'selected' : ''}>🏬 Commerciale / Mista (+20%)</option>
              <option value="other" ${s.zone_type === 'other' ? 'selected' : ''}>🌾 Periferica / Altro (-30%)</option>
              <option value="transit" ${s.zone_type === 'transit' ? 'selected' : ''}>🚫 Solo Transito (0 kg)</option>
            </select>
          </div>
          <div style="margin-bottom: 6px;">
            <label style="font-size: 11px; color: #cbd5e1; font-weight: 600; display: block; margin-bottom: 2px;">Giorno di Raccolta:</label>
            <select id="mapPopupDay_${s.id}" class="cell-inp" style="width: 100%; font-size: 11px; padding: 4px;">
              ${[1, 2, 3, 4, 5, 6].map(d => `<option value="${d}" ${(s.day === d || (!s.day && d === 1)) ? 'selected' : ''}>Giorno ${d}</option>`).join('')}
            </select>
          </div>
          <div style="margin-bottom: 8px;">
            <label style="font-size: 11px; color: #cbd5e1; font-weight: 600; display: block; margin-bottom: 2px;">Rifiuti da raccogliere (qt):</label>
            <input type="number" id="mapPopupDemand_${s.id}" class="cell-inp" style="width: 100%; font-size: 12px; padding: 4px;" value="${sDemQt}" step="0.1">
          </div>
          <div style="display: flex; gap: 6px; margin-top: 10px;">
            <button class="btn btn-primary btn-sm" style="flex: 1; font-size: 11px; padding: 4px;" onclick="saveStreetFromMapPopup('${s.id}')">💾 Salva</button>
            <button class="btn btn-danger btn-sm" style="font-size: 11px; padding: 4px; background: #dc2626; color: white;" onclick="deleteStreetFromMap('${s.id}')">🗑️ Togli Via</button>
          </div>
        </div>
      `;
      poly.bindPopup(popupHtml).openPopup(e.latlng);
    });
  });

  // 3. Disegna le soluzioni dei veicoli con FRECCE DIREZIONALI e BADGE NUMERATI
  if (res && res.vehicles) {
    const vColors = ['#2563eb', '#16a34a', '#dc2626', '#9333ea', '#ea580c', '#0891b2', '#d97706', '#4f46e5', '#059669', '#be123c'];
    let vIdx = 0;
    const vehicleOverlays = {};

    Object.entries(res.vehicles).forEach(([vName, vInfo]) => {
      if (!vInfo.used) return;
      const vColor = vColors[vIdx % vColors.length];
      vIdx++;
      const vGroup = L.layerGroup();
      vehicleOverlays[`<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${vColor};margin-right:5px;vertical-align:middle;"></span>${vName}`] = vGroup;
      if (!State.carpHiddenVehicles[vName]) vGroup.addTo(layerGroup);
      vGroup._vName = vName;

      const movements = vInfo.movements || [];
      let stepIdx = 1;

      movements.forEach((m) => {
        const p1 = nodeMap[m.u];
        const p2 = nodeMap[m.v];
        if (!p1 || !p2) return;

        let locs = [p1, p2];
        const st = streetNameMap[`${m.u}-${m.v}`];

        // Se è raccordo dal cantiere con percorso OSRM reale
        if (m.u === 0 && corridorCoords.length >= 2) {
          locs = corridorCoords;
        } else if (m.v === 0 && corridorCoords.length >= 2) {
          locs = corridorCoords.slice().reverse();
        } else if (st && st.geometry && Array.isArray(st.geometry) && st.geometry.length >= 2) {
          // Orienta la geometria nella direzione u -> v
          const dStart = Math.hypot(st.geometry[0][0] - p1[0], st.geometry[0][1] - p1[1]);
          const dEnd = Math.hypot(st.geometry[st.geometry.length - 1][0] - p1[0], st.geometry[st.geometry.length - 1][1] - p1[1]);
          locs = dStart <= dEnd ? st.geometry : st.geometry.slice().reverse();
        }

        const dirInfo = calculateMoveDirection(m.u, m.v);
        const sName = st ? st.name : `Tratta ${m.u} ➔ ${m.v}`;
        const isService = (m.type === 'SERVIZIO');

        const movePoly = L.polyline(locs, {
          color: isService ? vColor : '#f97316',
          weight: isService ? 6 : 3.5,
          opacity: isService ? 0.95 : 0.8,
          dashArray: isService ? null : '7, 6',
          lineCap: 'round'
        }).addTo(vGroup);

        const popupText = `
          <b>🚛 ${vName} &mdash; TAPPA #${stepIdx}</b><br>
          Via: <b>${sName}</b><br>
          Senso di marcia: <b style="color:#38bdf8;">${dirInfo.cardinal}</b><br>
          Azione: <b>${isService ? '🟢 RACCOLTA ATTIVA (' + (parseFloat(m.demand_kg || 0) / 100.0).toFixed(1) + ' qt)' : '🟡 TRANSITO DI COLLEGAMENTO'}</b><br>
          Costo tratta: ${parseFloat(m.cost).toFixed(2)} €
        `;
        movePoly.bindPopup(popupText);
        movePoly.bindTooltip(`Tappa #${stepIdx}: ${vName} &bull; ${sName} (${dirInfo.cardinal}) | ${isService ? (parseFloat(m.demand_kg || 0) / 100.0).toFixed(1) + ' qt' : 'Transito'}`, { sticky: true });

        // Aggiungi frecce direzionali lungo la tratta del compattatore
        if (typeof L.polylineDecorator !== 'undefined') {
          try {
            L.polylineDecorator(movePoly, {
              patterns: [
                {
                  offset: '35%',
                  repeat: '70px',
                  symbol: L.Symbol.arrowHead({
                    pixelSize: isService ? 11 : 9,
                    polygon: false,
                    pathOptions: { stroke: true, weight: 2.5, color: isService ? vColor : '#f97316' }
                  })
                }
              ]
            }).addTo(vGroup);
          } catch (_) {}
        }

        // Badge numerato progressivo al punto centrale della via di raccolta
        if (isService && locs.length >= 2) {
          const midIdx = Math.floor(locs.length / 2);
          const midPt = locs[midIdx];
          const badgeIcon = L.divIcon({
            className: 'custom-step-marker',
            html: `<div style="background:${vColor}; color:#fff; width:22px; height:22px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:11px; font-weight:800; border:2px solid #fff; box-shadow:0 1px 4px rgba(0,0,0,0.4); cursor:pointer;" title="Tappa #${stepIdx}: ${sName}">${stepIdx}</div>`,
            iconSize: [22, 22],
            iconAnchor: [11, 11]
          });
          L.marker(midPt, { icon: badgeIcon }).addTo(vGroup).bindPopup(popupText);
        }

        stepIdx++;
      });
    });

    // Pannello per mostrare/nascondere i singoli tracciati dei mezzi
    if (map._carpVehCtl) { try { map.removeControl(map._carpVehCtl); } catch (_) {} map._carpVehCtl = null; }
    if (Object.keys(vehicleOverlays).length > 0) {
      const ctl = L.control.layers(null, vehicleOverlays, { position: 'topright', collapsed: false });
      ctl.addTo(map);
      map._carpVehCtl = ctl;
      map.off('overlayadd overlayremove');
      map.on('overlayadd', ev => { if (ev.layer._vName) delete State.carpHiddenVehicles[ev.layer._vName]; });
      map.on('overlayremove', ev => { if (ev.layer._vName) State.carpHiddenVehicles[ev.layer._vName] = true; });
    }
  }

  // Centratura mappa su tutta l'estensione geografica
  if (latLngs.length > 0) {
    try {
      const bounds = L.latLngBounds(latLngs);
      map.fitBounds(bounds, { padding: [30, 30], maxZoom: 16 });
    } catch (_) {}
  }

  setTimeout(() => { map.invalidateSize(); }, 150);
}

// ------------------------------------------
// AZIONI MODIFICA / AGGIUNGI / ELIMINA VIE DA MAPPA
// ------------------------------------------

function toggleMapAddStreetMode() {
  State.carpMapAddMode = !State.carpMapAddMode;
  State.carpMapDeleteMode = false;
  State.carpMapAddPoints = [];

  const bar = document.getElementById('carpMapActionBar');
  const msg = document.getElementById('carpMapActionMsg');
  const badge = document.getElementById('carpMapModeBadge');
  const btnAdd = document.getElementById('btnMapAddStreet');
  const btnDel = document.getElementById('btnMapDeleteMode');

  if (btnDel) btnDel.classList.remove('btn-primary');

  if (State.carpMapAddMode) {
    if (btnAdd) btnAdd.classList.add('btn-primary');
    if (badge) { badge.innerText = 'Modalità: Clicca 2 punti per creare la via'; badge.style.color = '#fbbf24'; }
    if (bar && msg) {
      bar.style.display = 'flex';
      msg.innerHTML = '📍 <b>Passo 1/2:</b> Clicca sulla mappa il punto di <b>INIZIO</b> della nuova via...';
    }
    showToast('Modalità disegno attiva: clicca il punto di inizio sulla mappa.');
  } else {
    cancelMapMode();
  }
}

function handleMapClickForAddStreet(e) {
  if (!State.carpMapAddMode) return;
  const lat = e.latlng.lat;
  const lon = e.latlng.lng;
  State.carpMapAddPoints.push([lat, lon]);

  const map = State.leafletMaps['carpMap'];
  const msg = document.getElementById('carpMapActionMsg');

  if (State.carpMapAddPoints.length === 1) {
    if (map) {
      const tempMarker = L.circleMarker([lat, lon], { radius: 6, color: '#10b981', fillOpacity: 0.9 }).addTo(map);
      State.carpMapTempLayers.push(tempMarker);
    }
    if (msg) {
      msg.innerHTML = '📍 <b>Passo 2/2:</b> Clicca sulla mappa il punto di <b>FINE</b> della via...';
    }
  } else if (State.carpMapAddPoints.length >= 2) {
    const pt1 = State.carpMapAddPoints[0];
    const pt2 = State.carpMapAddPoints[1];

    if (map) {
      const tempLine = L.polyline([pt1, pt2], { color: '#10b981', weight: 4, dashArray: '6, 6' }).addTo(map);
      State.carpMapTempLayers.push(tempLine);
    }

    // Apri modal per impostare nome e kg
    const modal = document.getElementById('modalAddStreetFromMap');
    const nameInp = document.getElementById('inpNewStreetName');
    const demandInp = document.getElementById('inpNewStreetDemand');
    const nextNum = ((State.carpConfig && State.carpConfig.streets) ? State.carpConfig.streets.length : 0) + 1;

    if (nameInp) nameInp.value = `Nuova Via ${nextNum}`;
    if (demandInp) demandInp.value = '12.0';
    if (modal) modal.style.display = 'flex';
  }
}

function confirmAddStreetFromMap() {
  if (State.carpMapAddPoints.length < 2) return;
  const pt1 = State.carpMapAddPoints[0];
  const pt2 = State.carpMapAddPoints[1];

  const nameInp = document.getElementById('inpNewStreetName');
  const demandInp = document.getElementById('inpNewStreetDemand');
  const streetName = (nameInp && nameInp.value.trim()) ? nameInp.value.trim() : 'Nuova Via';
  const demandQt = parseFloat(demandInp ? demandInp.value : 12.0) || 0;
  const demandKg = Math.round(demandQt * 100.0 * 10) / 10;

  if (!State.carpConfig) State.carpConfig = { nodes: [], streets: [], vehicles: [] };
  if (!State.carpConfig.nodes) State.carpConfig.nodes = [];
  if (!State.carpConfig.streets) State.carpConfig.streets = [];

  // Calcola id nodi
  const maxNodeId = State.carpConfig.nodes.reduce((max, n) => Math.max(max, parseInt(n.id) || 0), 0);
  const uId = maxNodeId + 1;
  const vId = maxNodeId + 2;

  State.carpConfig.nodes.push({ id: uId, name: `Incrocio_${uId}`, lat: pt1[0], lon: pt1[1] });
  State.carpConfig.nodes.push({ id: vId, name: `Incrocio_${vId}`, lat: pt2[0], lon: pt2[1] });

  // Distanza metrica euclidea approssimata
  const dLat = (pt2[0] - pt1[0]) * 111320;
  const dLon = (pt2[1] - pt1[1]) * 111320 * Math.cos(pt1[0] * Math.PI / 180);
  const lengthM = Math.round(Math.hypot(dLat, dLon)) || 150;
  const transitCost = Math.round(Math.max(lengthM / 100.0, 0.5) * 100) / 100;
  const serviceCost = Math.round(transitCost * 1.8 * 100) / 100;

  const newStreetId = 'S_' + Date.now().toString().slice(-4);
  State.carpConfig.streets.push({
    id: newStreetId,
    name: streetName,
    u: uId,
    v: vId,
    length_m: lengthM,
    transit_cost: transitCost,
    service_cost: serviceCost,
    demand_kg: demandKg,
    description: `Tratta disegnata da mappa (${lengthM}m)`,
    geometry: [pt1, pt2]
  });

  closeAddStreetModal();
  renderCarpTables();
  renderCarpLeafletMap(State.carpConfig, State.carpResult);

  // Auto-save
  fetch('/api/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(State.carpConfig)
  }).catch(() => {});

  showToast(`✅ Via '${streetName}' (${demandQt.toFixed(1)} qt) aggiunta alla rete stradale!`);
}

function toggleMapDeleteStreetMode() {
  State.carpMapDeleteMode = !State.carpMapDeleteMode;
  State.carpMapAddMode = false;
  cancelMapMode(false);

  const badge = document.getElementById('carpMapModeBadge');
  const btnDel = document.getElementById('btnMapDeleteMode');
  const btnAdd = document.getElementById('btnMapAddStreet');
  const bar = document.getElementById('carpMapActionBar');
  const msg = document.getElementById('carpMapActionMsg');

  if (btnAdd) btnAdd.classList.remove('btn-primary');

  if (State.carpMapDeleteMode) {
    if (btnDel) btnDel.classList.add('btn-primary');
    if (badge) { badge.innerText = 'Modalità: Clicca una via per RIMUOVERLA'; badge.style.color = '#f87171'; }
    if (bar && msg) {
      bar.style.display = 'flex';
      bar.style.background = 'rgba(239, 68, 68, 0.15)';
      bar.style.borderColor = '#ef4444';
      msg.innerHTML = '🗑️ <b>Modalità Eliminazione:</b> Clicca direttamente su qualsiasi tratta stradale per toglierla dal piano...';
    }
    showToast('Modalità rimozione attiva: clicca sulle vie da togliere.');
  } else {
    cancelMapMode();
  }
}

function cancelMapMode(resetBadge = true) {
  State.carpMapAddMode = false;
  State.carpMapDeleteMode = false;
  State.carpMapAddPoints = [];

  const map = State.leafletMaps && State.leafletMaps['carpMap'];
  if (map && State.carpMapTempLayers) {
    State.carpMapTempLayers.forEach(l => { try { map.removeLayer(l); } catch (_) {} });
    State.carpMapTempLayers = [];
  }

  const bar = document.getElementById('carpMapActionBar');
  const badge = document.getElementById('carpMapModeBadge');
  const btnAdd = document.getElementById('btnMapAddStreet');
  const btnDel = document.getElementById('btnMapDeleteMode');

  if (bar) bar.style.display = 'none';
  if (btnAdd) btnAdd.classList.remove('btn-primary');
  if (btnDel) btnDel.classList.remove('btn-primary');
  if (resetBadge && badge) {
    badge.innerText = 'Clicca una via per modificarla';
    badge.style.color = '#34d399';
  }
}

function deleteStreetFromMap(streetId) {
  if (!State.carpConfig || !State.carpConfig.streets) return;
  const idx = State.carpConfig.streets.findIndex(s => s.id === streetId);
  if (idx === -1) return;

  const stName = State.carpConfig.streets[idx].name;
  State.carpConfig.streets.splice(idx, 1);

  renderCarpTables();
  renderCarpLeafletMap(State.carpConfig, State.carpResult);

  // Auto-save
  fetch('/api/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(State.carpConfig)
  }).catch(() => {});

  showToast(`🗑️ Via '${stName}' rimossa dalla rete stradale.`);
}

function saveStreetFromMapPopup(streetId) {
  if (!State.carpConfig || !State.carpConfig.streets) return;
  const st = State.carpConfig.streets.find(s => s.id === streetId);
  if (!st) return;

  const nameInp = document.getElementById(`mapPopupName_${streetId}`);
  const demandInp = document.getElementById(`mapPopupDemand_${streetId}`);
  const zoneInp = document.getElementById(`mapPopupZone_${streetId}`);
  const dayInp = document.getElementById(`mapPopupDay_${streetId}`);

  if (nameInp && nameInp.value.trim()) st.name = nameInp.value.trim();
  if (demandInp) st.demand_kg = Math.max(0, Math.round((parseFloat(demandInp.value) || 0) * 100.0 * 10) / 10);
  if (zoneInp) st.zone_type = zoneInp.value;
  if (dayInp) st.day = parseInt(dayInp.value) || 1;
  st.manual_override = true;

  updateCarpFleetCapacitySummary();
  renderCarpTables();
  renderCarpLeafletMap(State.carpConfig, State.carpResult);

  // Auto-save
  fetch('/api/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(State.carpConfig)
  }).catch(() => {});

  const zShort = (st.zone_type === 'res_high') ? 'Residenziale Alto (+40%)' : (st.zone_type || 'standard');
  showToast(`💾 Modifiche per '${st.name}' (Zona: ${zShort}, Giorno ${st.day || 1}) salvate!`);
}

// ------------------------------------------
// FOGLIO DI VIAGGIO SEMPLICE & CHIARO PER L'AUTISTA
// ------------------------------------------


function toggleCarpMapFullscreen() {
  const card = document.getElementById('carpMapCard');
  const btn = document.getElementById('btnCarpMapFullscreen');
  const exitOverlayBtn = document.getElementById('btnCarpMapExitFsOverlay');
  if (!card) return;

  const isFs = card.classList.toggle('carp-map-fullscreen');
  if (btn) {
    if (isFs) {
      btn.innerHTML = '⎋ [ESC] Miniatura';
      btn.style.background = 'rgba(239, 68, 68, 0.22)';
      btn.style.borderColor = '#ef4444';
      btn.style.color = '#fca5a5';
      btn.title = 'Ripristina la mappa in miniatura nella pagina (oppure premi ESC)';
    } else {
      btn.innerHTML = '⛶ Schermo Intero';
      btn.style.background = 'rgba(56, 189, 248, 0.15)';
      btn.style.borderColor = '#38bdf8';
      btn.style.color = '#38bdf8';
      btn.title = 'Espandi la mappa interattiva a schermo intero mantenendo tutti i controlli';
    }
  }
  if (exitOverlayBtn) {
    exitOverlayBtn.style.display = isFs ? 'inline-flex' : 'none';
  }

  // Forza ricalcolo dimensioni viewport Leaflet
  setTimeout(() => {
    const map = State.leafletMaps && State.leafletMaps['carpMap'];
    if (map) map.invalidateSize();
  }, 100);
  setTimeout(() => {
    const map = State.leafletMaps && State.leafletMaps['carpMap'];
    if (map) map.invalidateSize();
  }, 350);
}
window.toggleCarpMapFullscreen = toggleCarpMapFullscreen;

// Supporto tasto ESC per ridurre schermo intero mappa CARP
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape' || e.key === 'Esc') {
    const faqModal = document.getElementById('modalFaqHelpPrompt');
    if (faqModal && faqModal.style.display === 'flex') return; // Lascia prima chiudere il modal guida
    const card = document.getElementById('carpMapCard');
    if (card && card.classList.contains('carp-map-fullscreen')) {
      toggleCarpMapFullscreen();
    }
  }
});

function openCarpDriverSheet(vName) {
  if (!State.carpResult || !State.carpResult.vehicles || !State.carpResult.vehicles[vName]) {
    showToast('Nessun percorso calcolato per questo mezzo. Premi prima "Risolvi".');
    return;
  }

  const vInfo = State.carpResult.vehicles[vName];
  const movements = vInfo.movements || [];
  const cfg = State.carpConfig || {};
  const depInfo = cfg.depot_info || {};
  const depName = depInfo.address || (cfg.nodes && cfg.nodes[0] ? cfg.nodes[0].name : 'Cantiere Deposito');
  const collected = parseFloat(vInfo.total_collected) || 0;
  const capacity = parseFloat(vInfo.capacity) || 4500;
  const satPct = capacity > 0 ? ((collected / capacity) * 100).toFixed(1) : '0';
  const durMin = vInfo.shift_duration_min || 0;
  const durFormatted = `${Math.floor(durMin / 60)}h ${String(Math.round(durMin % 60)).padStart(2, '0')}m`;

  const streetNameMap = {};
  (cfg.streets || []).forEach(s => {
    streetNameMap[`${s.u}-${s.v}`] = s;
    streetNameMap[`${s.v}-${s.u}`] = s;
  });

  const modal = document.getElementById('modalDriverSheet');
  const title = document.getElementById('driverSheetTitle');
  const content = document.getElementById('driverSheetContent');

  const isEn = (typeof window.getLanguage === 'function' && window.getLanguage() === 'en');

  if (title) {
    title.innerHTML = isEn
      ? `<span>📋</span> Driver Route Sheet &mdash; <b>${vName}</b>`
      : `<span>📋</span> Foglio di Viaggio per l'Autista &mdash; <b>${vName}</b>`;
  }

  let rowsHtml = '';
  let plainText = `====================================================\n`;
  if (isEn) {
    plainText += `🚛 MUNICIPAL WASTE COLLECTION DRIVER SHEET - ${vName}\n`;
    plainText += `Base Depot: ${depName}\n`;
    plainText += `Total Expected Payload: ${(collected / 100.0).toFixed(1)} qt / ${(capacity / 100.0).toFixed(1)} qt (${satPct}%)\n`;
    plainText += `Estimated Shift Duration: ${durFormatted}\n`;
    plainText += `====================================================\n\n`;
    plainText += `ORDERED SEQUENCE OF COLLECTION ROUTE:\n\n`;
  } else {
    plainText += `🚛 FOGLIO DI VIAGGIO RACCOLTA RSU - ${vName}\n`;
    plainText += `Base di Partenza e Rientro: ${depName}\n`;
    plainText += `Carico Totale Previsto: ${(collected / 100.0).toFixed(1)} qt / ${(capacity / 100.0).toFixed(1)} qt (${satPct}%)\n`;
    plainText += `Durata Stimata Turno: ${durFormatted}\n`;
    plainText += `====================================================\n\n`;
    plainText += `SEQUENZA ORDINATA DEL TRAGITTO DI RACCOLTA:\n\n`;
  }

  let stepNum = 1;
  movements.forEach((m) => {
    const st = streetNameMap[`${m.u}-${m.v}`];
    let sName = st ? st.name : (isEn ? `Connecting segment` : `Tratta di collegamento`);
    const isService = (m.type === 'SERVIZIO');
    const dirInfo = calculateMoveDirection(m.u, m.v);
    const dKg = parseFloat(m.demand_kg) || 0;

    let actionBadge = '';
    let actionDesc = '';
    if (m.u === 0) {
      sName = isEn ? `Depot Link ➔ Road Network Entrance` : `Raccordo Cantiere ➔ Inizio Rete Stradale`;
      actionBadge = isEn
        ? `<span class="badge-tra" style="background:rgba(245,158,11,0.2); color:#fbbf24; padding:2px 6px; border-radius:4px; font-weight:700;">🟡 DEPOT DEPARTURE</span>`
        : `<span class="badge-tra" style="background:rgba(245,158,11,0.2); color:#fbbf24; padding:2px 6px; border-radius:4px; font-weight:700;">🟡 PARTENZA CANTIERE</span>`;
      actionDesc = isEn
        ? `Merging onto municipal roads toward first collection street`
        : `Immissione su viabilità comunale in direzione prima via di raccolta`;
    } else if (m.v === 0) {
      sName = isEn ? `Return Link ➔ Operational Depot` : `Raccordo Rientro ➔ Cantiere Deposito`;
      actionBadge = isEn
        ? `<span class="badge-tra" style="background:rgba(56,189,248,0.2); color:#38bdf8; padding:2px 6px; border-radius:4px; font-weight:700;">🏠 DEPOT RETURN</span>`
        : `<span class="badge-tra" style="background:rgba(56,189,248,0.2); color:#38bdf8; padding:2px 6px; border-radius:4px; font-weight:700;">🏠 RIENTRO DEPOSITO</span>`;
      actionDesc = isEn
        ? `Returning to operational depot for weighing and waste discharge`
        : `Rientro alla sede operativa per pesatura e scarico rifiuti`;
    } else if (isService) {
      actionBadge = isEn
        ? `<span class="badge-rec" style="background:rgba(16,185,129,0.2); color:#34d399; padding:2px 6px; border-radius:4px; font-weight:700;">🟢 ACTIVE COLLECTION</span>`
        : `<span class="badge-rec" style="background:rgba(16,185,129,0.2); color:#34d399; padding:2px 6px; border-radius:4px; font-weight:700;">🟢 RACCOLTA ATTIVA</span>`;
      actionDesc = isEn
        ? `Bin emptying / curbside collection along entire street`
        : `Svuotamento cassonetti / raccolta porta a porta lungo tutta la via`;
    } else {
      actionBadge = isEn
        ? `<span class="badge-tra" style="background:rgba(148,163,184,0.15); color:#94a3b8; padding:2px 6px; border-radius:4px; font-weight:700;">🟡 DEADHEAD TRANSIT</span>`
        : `<span class="badge-tra" style="background:rgba(148,163,184,0.15); color:#94a3b8; padding:2px 6px; border-radius:4px; font-weight:700;">🟡 TRANSITO DI COLLEGAMENTO</span>`;
      actionDesc = isEn
        ? `Fast repositioning leg (no collection)`
        : `Tratto di transito veloce (nessun cassonetto da svuotare)`;
    }

    rowsHtml += `
      <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
        <td style="font-weight: 800; font-size: 14px; color: #38bdf8; text-align: center; width: 45px;">
          ${stepNum}
        </td>
        <td>
          <b style="font-size: 13.5px; color: #f1f5f9;">${sName}</b>
          <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">${actionDesc}</div>
        </td>
        <td style="min-width: 120px;">
          <span style="font-size: 12px; font-weight: 700; color: #38bdf8;">${dirInfo.cardinal}</span>
        </td>
        <td>
          ${actionBadge}
        </td>
        <td style="text-align: right; font-weight: 700; font-size: 13px; color: ${isService ? '#34d399' : '#94a3b8'};">
          ${isService ? (dKg / 100.0).toFixed(1) + ' qt' : '—'}
        </td>
      </tr>
    `;

    plainText += `${stepNum}. ${sName}\n`;
    plainText += `   ${isEn ? 'Heading' : 'Senso di marcia'}: ${dirInfo.cardinal}\n`;
    plainText += `   ${isEn ? 'Operation' : 'Azione'}: ${isService ? (isEn ? 'COLLECTION (' : 'RACCOLTA (') + (dKg / 100.0).toFixed(1) + ' qt)' : (isEn ? 'Deadhead transit' : 'Transito di collegamento')}\n\n`;

    stepNum++;
  });

  plainText += `${isEn ? 'Total Collected Waste on Board:' : 'Totale Rifiuti Raccolti a Bordo:'} ${(collected / 100.0).toFixed(1)} qt\n`;
  State._lastDriverSheetText = plainText;

  if (content) {
    content.innerHTML = `
      <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid var(--border-color); border-radius: 8px; padding: 12px; margin-bottom: 14px; display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; font-size: 12.5px;">
        <div>${isEn ? 'Base Depot:' : 'Base di Partenza:'} <b style="color:#e2e8f0;">${depName}</b></div>
        <div>${isEn ? 'Total Payload:' : 'Carico Totale:'} <b style="color:#34d399;">${(collected / 100.0).toFixed(1)} qt</b> <small>(${satPct}% ${isEn ? 'capacity' : 'capienza'})</small></div>
        <div>${isEn ? 'Estimated Duration:' : 'Durata Stimata:'} <b style="color:#fbbf24;">${durFormatted}</b></div>
        <div>${isEn ? 'Total Legs:' : 'Tappe Totali:'} <b style="color:#38bdf8;">${movements.length} ${isEn ? 'legs' : 'tratte'}</b></div>
      </div>

      <div style="margin-bottom: 10px; font-size: 12px; color: #94a3b8; background: rgba(56,189,248,0.08); border-left: 3px solid #38bdf8; padding: 6px 10px; border-radius: 4px;">
        ℹ️ <b>${isEn ? 'Driver Instructions:' : 'Istruzioni per l\'Autista:'}</b> ${isEn ? 'Rigorously follow the numbered sequence and indicated headings. The route is mathematically optimized to minimize deadheading and turnaround maneuvers.' : 'Segui rigorosamente la sequenza numerata delle vie e la direzione indicata. La sequenza è ottimizzata matematicamente per minimizzare il tempo a vuoto e le manovre.'}
      </div>

      <div class="table-responsive" style="border: 1px solid var(--border-color); border-radius: 8px;">
        <table class="opt-table" style="font-size: 12px; width: 100%;">
          <thead>
            <tr style="background: rgba(56, 189, 248, 0.12);">
              <th style="text-align: center;">${isEn ? 'Step' : 'Tappa'}</th>
              <th>${isEn ? 'Street / Road Segment' : 'Via / Tratta Stradale'}</th>
              <th>${isEn ? 'Heading / Direction' : 'Direzione di Marcia'}</th>
              <th>${isEn ? 'Operation Type' : 'Tipo Operazione'}</th>
              <th style="text-align: right;">${isEn ? 'Expected Waste' : 'Rifiuti Previsti'}</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
    `;
  }

  if (modal) modal.style.display = 'flex';
}



// ==========================================
// AUTENTICAZIONE UTENTI & GESTIONE SCENARI (SQLITE)
// ==========================================

State.currentUser = null;
State.authToken = localStorage.getItem('or_route_token') || null;
State.activeScenarioId = null;
State.activeScenarioName = null;
State.userScenarios = [];

async function authFetch(url, options = {}) {
  const opts = { ...options };
  opts.headers = opts.headers ? { ...opts.headers } : {};
  if (State.authToken) {
    opts.headers['Authorization'] = `Bearer ${State.authToken}`;
  }
  return fetch(url, opts);
}

async function initAuth() {
  if (!State.authToken) {
    updateAuthUI();
    return;
  }
  try {
    const res = await authFetch('/api/auth/me');
    const data = await res.json();
    if (data.success && data.user) {
      State.currentUser = data.user;
      await fetchUserScenarios();
    } else {
      State.currentUser = null;
      State.authToken = null;
      localStorage.removeItem('or_route_token');
    }
  } catch (err) {
    console.warn('[AUTH] Verifica sessione fallita:', err);
  } finally {
    updateAuthUI();
  }
}

async function fetchUserScenarios() {
  if (!State.currentUser) return;
  try {
    const res = await authFetch('/api/scenarios');
    const data = await res.json();
    if (data.success && Array.isArray(data.scenarios)) {
      State.userScenarios = data.scenarios;
    }
  } catch (err) {
    console.warn('[AUTH] Errore fetch scenari:', err);
  }
}

function updateAuthUI() {
  const container = document.getElementById('headerAuthContainer');
  const banner = document.getElementById('headerActiveScenarioIndicator');
  const bannerName = document.getElementById('headerActiveScenarioName');

  if (banner) {
    if (State.activeScenarioId && State.activeScenarioName) {
      banner.style.display = 'flex';
      if (bannerName) bannerName.innerText = State.activeScenarioName;
    } else {
      banner.style.display = 'none';
    }
  }

  if (!container) return;

  if (State.currentUser) {
    const count = State.userScenarios ? State.userScenarios.length : 0;
    container.innerHTML = `
      <div class="user-badge" title="Accesso effettuato con l'account ${State.currentUser.username}">
        <span style="color: #38bdf8; font-size: 12px;">👤</span>
        <strong style="color: #38bdf8;">${State.currentUser.username}</strong>
      </div>
      <button class="btn btn-secondary btn-sm" onclick="openScenariosModal()" title="Visualizza, carica o elimina le configurazioni salvate">
        📁 Scenari (<span id="userScenarioCount">${count}</span>)
      </button>
      <button class="btn btn-green btn-sm" onclick="openSaveScenarioModal()" title="Salva la configurazione attuale o aggiorna lo scenario aperto">
        💾 Salva
      </button>
      <button class="btn btn-outline btn-sm" onclick="handleLogout()" title="Disconnetti account" style="color: #f87171; border-color: rgba(239, 68, 68, 0.4); padding: 4px 8px;">
        🚪 Esci
      </button>
    `;
  } else {
    container.innerHTML = `
      <button class="btn btn-blue btn-sm" onclick="openAuthModal('login')" title="Accedi per salvare e gestire i tuoi scenari personali">
        👤 Accedi
      </button>
      <button type="button" class="help-faq-btn" onclick="openFaqHelpModal('login-scenarios')" title="Guida su Login e Salvataggio Scenari">?</button>
    `;
  }

  if (typeof updateLandingArea3SessionUI === 'function') {
    updateLandingArea3SessionUI();
  }
}

function openAuthModal(tab = 'login') {
  const modal = document.getElementById('modalAuth');
  if (modal) modal.style.display = 'flex';
  switchAuthTab(tab);
}

function closeAuthModal() {
  const modal = document.getElementById('modalAuth');
  if (modal) modal.style.display = 'none';
}

function switchAuthTab(tab) {
  const tabLogin = document.getElementById('authTabBtnLogin');
  const tabReg = document.getElementById('authTabBtnRegister');
  const panelLogin = document.getElementById('authPanelLogin');
  const panelReg = document.getElementById('authPanelRegister');
  const errLogin = document.getElementById('authLoginError');
  const errReg = document.getElementById('authRegError');

  if (errLogin) errLogin.style.display = 'none';
  if (errReg) errReg.style.display = 'none';

  if (tab === 'register') {
    if (tabLogin) tabLogin.classList.remove('active');
    if (tabReg) tabReg.classList.add('active');
    if (panelLogin) panelLogin.style.display = 'none';
    if (panelReg) panelReg.style.display = 'block';
  } else {
    if (tabLogin) tabLogin.classList.add('active');
    if (tabReg) tabReg.classList.remove('active');
    if (panelLogin) panelLogin.style.display = 'block';
    if (panelReg) panelReg.style.display = 'none';
  }
}

async function submitAuthLogin() {
  const userInp = document.getElementById('authLoginUser');
  const passInp = document.getElementById('authLoginPass');
  const errBox = document.getElementById('authLoginError');

  const username = userInp ? userInp.value.trim() : '';
  const password = passInp ? passInp.value.trim() : '';

  if (!username || !password) {
    if (errBox) {
      errBox.innerText = 'Inserisci nome utente e password.';
      errBox.style.display = 'block';
    }
    return;
  }

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (!data.success) {
      if (errBox) {
        errBox.innerText = data.error || 'Credenziali non valide.';
        errBox.style.display = 'block';
      }
      return;
    }

    State.authToken = data.token;
    State.currentUser = data.user;
    localStorage.setItem('or_route_token', data.token);

    closeAuthModal();
    if (userInp) userInp.value = '';
    if (passInp) passInp.value = '';

    await fetchUserScenarios();
    updateAuthUI();
    showToast(`✅ Benvenuto, ${data.user.username}! Ora puoi salvare e gestire i tuoi scenari.`);
  } catch (err) {
    if (errBox) {
      errBox.innerText = 'Errore di connessione al server.';
      errBox.style.display = 'block';
    }
  }
}

async function submitAuthRegister() {
  const userInp = document.getElementById('authRegUser');
  const emailInp = document.getElementById('authRegEmail');
  const passInp = document.getElementById('authRegPass');
  const passConfInp = document.getElementById('authRegPassConfirm');
  const errBox = document.getElementById('authRegError');

  const username = userInp ? userInp.value.trim() : '';
  const email = emailInp ? emailInp.value.trim() : '';
  const password = passInp ? passInp.value.trim() : '';
  const passConfirm = passConfInp ? passConfInp.value.trim() : '';

  if (username.length < 3) {
    if (errBox) {
      errBox.innerText = 'Il nome utente deve contenere almeno 3 caratteri.';
      errBox.style.display = 'block';
    }
    return;
  }

  if (password.length < 5) {
    if (errBox) {
      errBox.innerText = 'La password deve contenere almeno 5 caratteri.';
      errBox.style.display = 'block';
    }
    return;
  }

  if (password !== passConfirm) {
    if (errBox) {
      errBox.innerText = 'Le password non coincidono.';
      errBox.style.display = 'block';
    }
    return;
  }

  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, email })
    });
    const data = await res.json();
    if (!data.success) {
      if (errBox) {
        errBox.innerText = data.error || 'Errore registrazione.';
        errBox.style.display = 'block';
      }
      return;
    }

    State.authToken = data.token;
    State.currentUser = data.user;
    localStorage.setItem('or_route_token', data.token);

    closeAuthModal();
    if (userInp) userInp.value = '';
    if (emailInp) emailInp.value = '';
    if (passInp) passInp.value = '';
    if (passConfInp) passConfInp.value = '';

    await fetchUserScenarios();
    updateAuthUI();
    showToast(`🎉 Registrazione completata! Benvenuto, ${data.user.username}!`);
  } catch (err) {
    if (errBox) {
      errBox.innerText = 'Errore di connessione al server.';
      errBox.style.display = 'block';
    }
  }
}

async function handleLogout() {
  try {
    await authFetch('/api/auth/logout', { method: 'POST' });
  } catch (e) {}

  State.authToken = null;
  State.currentUser = null;
  State.activeScenarioId = null;
  State.activeScenarioName = null;
  State.userScenarios = [];
  localStorage.removeItem('or_route_token');

  updateAuthUI();
  showToast('👋 Disconnessione effettuata con successo.');
}

async function getCurrentActiveModelInfo(forcedModel = null) {
  let modelType = forcedModel;
  if (!modelType) {
    const tab = State.activeTab || 'tab-carp';
    if (tab === 'tab-cvrp') modelType = 'cvrp';
    else if (tab === 'tab-vrptw') modelType = 'vrptw';
    else if (tab === 'tab-pcarp') modelType = 'pcarp';
    else if (tab === 'tab-carptw') modelType = 'carptw';
    else if (tab === 'tab-carpif') modelType = 'carpif';
    else if (tab === 'tab-dcarp') modelType = 'dcarp';
    else if (tab === 'tab-intermediate') modelType = 'ev_vrp';
    else if (tab === 'tab-vrppd') modelType = 'vrppd';
    else if (tab === 'tab-mdvrp') modelType = 'mdvrp';
    else modelType = 'carp';
  }

  let config = null;
  let modelLabel = 'CARP (Raccolta RSU & Servizi Stradali)';
  let defaultName = 'Scenario Raccolta CARP';

  if (modelType === 'cvrp') {
    modelLabel = 'CVRP (Consegne Merci & Corrieri)';
    defaultName = 'Scenario Consegne CVRP';
    if (!State.cvrpConfig) {
      try { const r = await fetch('/api/cvrp/config'); if (r.ok) State.cvrpConfig = await r.json(); } catch(e){}
    }
    config = State.cvrpConfig;
  } else if (modelType === 'vrptw') {
    modelLabel = 'VRPTW (Finestre Orarie)';
    defaultName = 'Scenario VRPTW Finestre Orarie';
    if (!State.vrptwConfig) {
      try { const r = await fetch('/api/vrptw/config'); if (r.ok) State.vrptwConfig = await r.json(); } catch(e){}
    }
    config = State.vrptwConfig;
  } else if (modelType === 'pcarp') {
    modelLabel = 'PCARP (Raccolta Settimanale)';
    defaultName = 'Scenario PCARP Settimanale';
    if (!State.pcarpConfig) {
      try { const r = await fetch('/api/pcarp/config'); if (r.ok) State.pcarpConfig = await r.json(); } catch(e){}
    }
    config = State.pcarpConfig;
  } else if (modelType === 'carptw') {
    modelLabel = 'CARPTW (Finestre Orarie Stradali)';
    defaultName = 'Scenario CARPTW Stradale';
    if (!State.carptwConfig) {
      try { const r = await fetch('/api/carptw/config'); if (r.ok) State.carptwConfig = await r.json(); } catch(e){}
    }
    config = State.carptwConfig;
  } else if (modelType === 'carpif') {
    modelLabel = 'CARPIF (Scarichi Intermedi)';
    defaultName = 'Scenario CARPIF Scarichi Intermedi';
    if (!State.carpifConfig) {
      try { const r = await fetch('/api/carpif/config'); if (r.ok) State.carpifConfig = await r.json(); } catch(e){}
    }
    config = State.carpifConfig;
  } else if (modelType === 'dcarp') {
    modelLabel = 'DCARP (Gestione Real-Time Dinamica)';
    defaultName = 'Scenario DCARP Dinamico';
    if (!State.dcarpConfig) {
      try { const r = await fetch('/api/dcarp/config'); if (r.ok) State.dcarpConfig = await r.json(); } catch(e){}
    }
    config = State.dcarpConfig;
  } else if (modelType === 'ev_vrp') {
    modelLabel = 'EV-VRP (Flotte Elettriche & Ricariche)';
    defaultName = 'Scenario EV-VRP Flotta Elettrica';
    if (!State.evConfig) {
      try { const r = await fetch('/api/ev_vrp/config'); if (r.ok) State.evConfig = await r.json(); } catch(e){}
    }
    config = State.evConfig;
  } else if (modelType === 'vrppd') {
    modelLabel = 'VRPPD (Ritiri e Consegne)';
    defaultName = 'Scenario VRPPD Ritiri e Consegne';
    if (!State.vrppdConfig) {
      try { const r = await fetch('/api/vrppd/config'); if (r.ok) State.vrppdConfig = await r.json(); } catch(e){}
    }
    config = State.vrppdConfig;
  } else if (modelType === 'mdvrp') {
    modelLabel = 'MDVRP (Multi-Deposito)';
    defaultName = 'Scenario MDVRP Multi-Deposito';
    if (!State.mdvrpConfig) {
      try { const r = await fetch('/api/mdvrp/config'); if (r.ok) State.mdvrpConfig = await r.json(); } catch(e){}
    }
    config = State.mdvrpConfig;
  } else {
    modelType = 'carp';
    modelLabel = 'CARP (Raccolta RSU & Servizi Stradali)';
    defaultName = 'Scenario Raccolta CARP';
    if (!State.carpConfig) {
      try { const r = await fetch('/api/config'); if (r.ok) State.carpConfig = await r.json(); } catch(e){}
    }
    config = State.carpConfig;
  }

  // Personalizza defaultName se presente un comune o deposito
  if (config) {
    if (config.place_name) defaultName += ' - ' + config.place_name;
    else if (config.depot_info && config.depot_info.address) defaultName += ' - ' + config.depot_info.address.split(',')[0];
    else if (config.depot && config.depot.name) defaultName += ' - ' + config.depot.name;
  }

  // Se ancora nullo, usa un fallback vuoto valido
  if (!config) {
    config = { model_type: modelType, created_at: new Date().toISOString() };
  }

  return { modelType, modelLabel, config, defaultName };
}

async function handleSaveScenarioModelChange(newModel) {
  const info = await getCurrentActiveModelInfo(newModel);
  const nameInp = document.getElementById('saveScenarioName');
  if (nameInp && (!nameInp.value || nameInp.value.startsWith('Scenario '))) {
    nameInp.value = info.defaultName;
  }
}

async function openSaveScenarioModal() {
  if (!State.currentUser) {
    showToast('🔑 Accedi o registrati per salvare le tue configurazioni personali.');
    openAuthModal('login');
    return;
  }

  const modal = document.getElementById('modalSaveScenario');
  const info = await getCurrentActiveModelInfo();

  const errBox = document.getElementById('saveScenarioError');
  if (errBox) errBox.style.display = 'none';

  const modelSelect = document.getElementById('saveScenarioModelSelect');
  if (modelSelect) modelSelect.value = info.modelType;

  const nameInp = document.getElementById('saveScenarioName');
  const descInp = document.getElementById('saveScenarioDesc');
  const activeWarning = document.getElementById('saveScenarioActiveWarning');
  const activeLabel = document.getElementById('saveActiveScenarioLabel');
  const radioUpdate = document.getElementById('saveModeUpdate');
  const radioNew = document.getElementById('saveModeNew');
  const btn = document.getElementById('btnConfirmSaveScenario');

  if (State.activeScenarioId && State.activeScenarioName) {
    if (activeWarning) activeWarning.style.display = 'block';
    if (activeLabel) activeLabel.innerText = State.activeScenarioName;
    if (radioUpdate) radioUpdate.checked = true;
    if (radioNew) radioNew.checked = false;
    if (nameInp) nameInp.value = State.activeScenarioName;
    if (btn) btn.innerText = '💾 Aggiorna Scenario Esistente';
  } else {
    if (activeWarning) activeWarning.style.display = 'none';
    if (radioNew) radioNew.checked = true;
    if (radioUpdate) radioUpdate.checked = false;
    if (nameInp) nameInp.value = info.defaultName;
    if (btn) btn.innerText = '💾 Salva nel Profilo';
  }
  if (descInp) descInp.value = '';

  if (modal) modal.style.display = 'flex';
}

function closeSaveScenarioModal() {
  const modal = document.getElementById('modalSaveScenario');
  if (modal) modal.style.display = 'none';
}

function toggleSaveScenarioMode(mode) {
  const nameInp = document.getElementById('saveScenarioName');
  const btn = document.getElementById('btnConfirmSaveScenario');
  if (mode === 'update' && State.activeScenarioName) {
    if (nameInp) nameInp.value = State.activeScenarioName;
    if (btn) btn.innerText = '💾 Aggiorna Scenario Esistente';
  } else {
    const modelSelect = document.getElementById('saveScenarioModelSelect');
    getCurrentActiveModelInfo(modelSelect ? modelSelect.value : null).then(info => {
      if (nameInp) nameInp.value = (State.activeScenarioName ? State.activeScenarioName + ' (Copia)' : info.defaultName);
      if (btn) btn.innerText = '➕ Salva come Nuovo Scenario';
    });
  }
}

async function submitSaveScenario() {
  const btn = document.getElementById('btnConfirmSaveScenario');
  const errBox = document.getElementById('saveScenarioError');
  if (errBox) errBox.style.display = 'none';

  const modelSelect = document.getElementById('saveScenarioModelSelect');
  const chosenModel = modelSelect ? modelSelect.value : null;

  const info = await getCurrentActiveModelInfo(chosenModel);

  const nameInp = document.getElementById('saveScenarioName');
  const descInp = document.getElementById('saveScenarioDesc');
  const radioUpdate = document.getElementById('saveModeUpdate');
  let mode = (radioUpdate && radioUpdate.checked && State.activeScenarioId) ? 'update' : 'new';

  const name = nameInp ? nameInp.value.trim() : '';
  const desc = descInp ? descInp.value.trim() : '';

  if (!name) {
    if (errBox) {
      errBox.innerText = 'Inserisci un nome per la configurazione.';
      errBox.style.display = 'block';
    } else {
      showToast('Inserisci un nome per la configurazione.');
    }
    return;
  }

  if (btn) {
    btn.disabled = true;
    btn.innerText = '⏳ Salvataggio in corso...';
  }

  try {
    if (mode === 'update' && State.activeScenarioId) {
      // Aggiornamento scenario esistente
      const res = await authFetch(`/api/scenarios/${State.activeScenarioId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name,
          description: desc,
          config: info.config
        })
      });
      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error || 'Errore sconosciuto durante l\'aggiornamento.');
      }
      State.activeScenarioName = name;
      showToast(`✅ Scenario "${name}" aggiornato con successo!`);
    } else {
      // Creazione nuovo scenario
      const res = await authFetch('/api/scenarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name,
          model_type: info.modelType,
          description: desc,
          config: info.config
        })
      });
      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error || 'Errore salvataggio scenario.');
      }
      State.activeScenarioId = data.id;
      State.activeScenarioName = name;
      showToast(`✅ Nuovo scenario "${name}" salvato nel tuo profilo!`);
    }

    closeSaveScenarioModal();
    await fetchUserScenarios();
    updateAuthUI();
  } catch (err) {
    console.error('[SCENARIO SAVE ERROR]', err);
    if (errBox) {
      errBox.innerText = 'Errore salvataggio: ' + err.message;
      errBox.style.display = 'block';
    }
    showToast('⚠️ Errore salvataggio: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerText = (mode === 'update') ? '💾 Aggiorna Scenario Esistente' : '💾 Salva nel Profilo';
    }
  }
}

async function quickSaveActiveScenario() {
  if (!State.activeScenarioId) {
    openSaveScenarioModal();
    return;
  }
  const info = getCurrentActiveModelInfo();
  if (!info.config) return;

  try {
    const res = await authFetch(`/api/scenarios/${State.activeScenarioId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: State.activeScenarioName,
        config: info.config
      })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`💾 Scenario "${State.activeScenarioName}" salvato con le modifiche correnti!`);
      await fetchUserScenarios();
      updateAuthUI();
    } else {
      showToast('Errore salvataggio rapido: ' + data.error);
    }
  } catch (err) {
    showToast('Errore di connessione: ' + err.message);
  }
}

async function openScenariosModal(filterModel = '') {
  if (!State.currentUser) {
    showToast('🔑 Accedi per visualizzare i tuoi scenari personali.');
    openAuthModal('login');
    return;
  }

  const modal = document.getElementById('modalScenarios');
  if (modal) modal.style.display = 'flex';

  await fetchUserScenarios();
  filterScenariosList(filterModel);
}

function closeScenariosModal() {
  const modal = document.getElementById('modalScenarios');
  if (modal) modal.style.display = 'none';
}

function filterScenariosList(filterModel = '') {
  const filterSelect = document.getElementById('scenarioFilterModel');
  if (filterSelect && filterModel !== undefined) {
    filterSelect.value = filterModel;
  }
  const selectedModel = filterSelect ? filterSelect.value.trim().toLowerCase() : '';
  const container = document.getElementById('scenariosListContainer');
  if (!container) return;

  let scenarios = State.userScenarios || [];
  if (selectedModel) {
    scenarios = scenarios.filter(s => (s.model_type || '').toLowerCase() === selectedModel);
  }

  if (scenarios.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 48px 20px; color: #94a3b8;">
        <div style="font-size: 40px; margin-bottom: 12px;">📂</div>
        <h4 style="color: #cbd5e1; margin-bottom: 6px;">Nessuno scenario salvato${selectedModel ? ' per questo modello' : ''}</h4>
        <p style="font-size: 13px; max-width: 460px; margin: 0 auto 20px auto;">
          Puoi salvare la configurazione attuale (mappe, strade, veicoli e depositi) cliccando sul tasto sottostante.
        </p>
        <button class="btn btn-blue btn-sm" onclick="closeScenariosModal(); openSaveScenarioModal();">
          💾 Salva la Configurazione Attuale
        </button>
      </div>
    `;
    return;
  }

  let html = '';
  scenarios.forEach(s => {
    const m = (s.model_type || 'carp').toLowerCase();
    let badgeClass = 'scenario-badge-other';
    let badgeLabel = m.toUpperCase();
    if (m === 'carp') { badgeClass = 'scenario-badge-carp'; badgeLabel = 'CARP (RSU)'; }
    else if (m === 'cvrp') { badgeClass = 'scenario-badge-cvrp'; badgeLabel = 'CVRP (Merci)'; }
    else if (m === 'vrptw') { badgeClass = 'scenario-badge-vrptw'; badgeLabel = 'VRPTW (Finestre)'; }
    else if (m === 'pcarp') { badgeClass = 'scenario-badge-pcarp'; badgeLabel = 'PCARP (Settimana)'; }

    const isActive = (State.activeScenarioId === s.id);
    const updatedDate = s.updated_at ? new Date(s.updated_at).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' }) : 'Recentemente';

    let detailsText = '';
    if (s.street_count != null && s.street_count > 0) detailsText += `🛣️ <b>${s.street_count}</b> tratte • `;
    if (s.customer_count != null && s.customer_count > 0) detailsText += `📍 <b>${s.customer_count}</b> clienti • `;
    if (s.vehicle_count != null && s.vehicle_count > 0) detailsText += `🚛 <b>${s.vehicle_count}</b> mezzi • `;
    if (s.total_demand != null && s.total_demand > 0) detailsText += `⚖️ <b>${Math.round(s.total_demand).toLocaleString()} kg</b>`;
    if (!detailsText && s.place_name) detailsText = `📍 ${s.place_name}`;

    html += `
      <div class="scenario-card ${isActive ? 'active-scenario' : ''}">
        <div style="flex: 1; min-width: 200px;">
          <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px; flex-wrap: wrap;">
            <span class="scenario-badge ${badgeClass}">${badgeLabel}</span>
            <strong style="color: #f8fafc; font-size: 15px;">${escapeHtml(s.name)}</strong>
            ${isActive ? '<span style="font-size: 11px; background: rgba(16,185,129,0.2); color:#34d399; padding: 2px 6px; border-radius: 4px; font-weight:700;">ATTIVO ORA</span>' : ''}
          </div>
          ${s.description ? `<div style="font-size: 12.5px; color: #cbd5e1; margin-bottom: 4px;">${escapeHtml(s.description)}</div>` : ''}
          <div style="font-size: 11.5px; color: #94a3b8; display: flex; gap: 12px; flex-wrap: wrap;">
            ${detailsText ? `<span>${detailsText}</span>` : ''}
            <span>🕒 Modificato: ${updatedDate}</span>
          </div>
        </div>

        <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
          <button class="btn btn-blue btn-sm" onclick="loadScenarioById(${s.id})" title="Carica questa configurazione e attiva il modello corrispondente nella dashboard">
            📂 Carica
          </button>
          <button class="btn btn-secondary btn-sm" onclick="overwriteScenarioWithCurrent(${s.id}, '${escapeQuote(s.name)}')" title="Sovrascrivi questo scenario con le modifiche attuali della dashboard">
            💾 Aggiorna
          </button>
          <button class="btn btn-secondary btn-sm" onclick="openEditScenarioModal(${s.id}, '${escapeQuote(s.name)}', '${escapeQuote(s.description || '')}')" title="Rinomina o modifica note">
            ✏️
          </button>
          <button class="btn btn-outline btn-sm" onclick="deleteScenarioById(${s.id}, '${escapeQuote(s.name)}')" title="Elimina scenario" style="color: #ef4444; border-color: rgba(239, 68, 68, 0.4);">
            🗑️
          </button>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function escapeQuote(str) {
  if (!str) return '';
  return String(str).replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

async function loadScenarioById(id) {
  try {
    const res = await authFetch(`/api/scenarios/${id}`);
    const data = await res.json();
    if (!data.success || !data.scenario) {
      showToast('Errore durante il recupero dello scenario.');
      return;
    }

    const s = data.scenario;
    const model = (s.model_type || 'carp').toLowerCase();
    const cfg = s.config || {};

    let badgeLabel = model.toUpperCase();

    // Sincronizza stato locale e backend in base al modello
    if (model === 'carp') {
      badgeLabel = 'CARP';
      State.carpConfig = cfg;
      try {
        await fetch('/api/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cfg)
        });
      } catch (e) {}
      if (typeof renderCarpTables === 'function') renderCarpTables();
      switchMainTab('tab-carp', null);
      if (typeof renderCarpLeafletMap === 'function') {
        renderCarpLeafletMap();
      }
    } else if (model === 'cvrp') {
      badgeLabel = 'CVRP';
      State.cvrpConfig = cfg;
      try {
        await fetch('/api/cvrp/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cfg)
        });
      } catch (e) {}
      if (typeof renderCvrpTables === 'function') renderCvrpTables();
      switchMainTab('tab-cvrp', null);
    } else if (model === 'vrptw') {
      badgeLabel = 'VRPTW';
      State.vrptwConfig = cfg;
      try {
        await fetch('/api/vrptw/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cfg)
        });
      } catch (e) {}
      if (typeof renderVrptwTables === 'function') renderVrptwTables();
      switchMainTab('tab-vrptw', null);
    } else if (model === 'pcarp') {
      badgeLabel = 'PCARP';
      State.pcarpConfig = cfg;
      try {
        await fetch('/api/pcarp/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cfg)
        });
      } catch (e) {}
      if (typeof renderPcarpTables === 'function') renderPcarpTables();
      switchMainTab('tab-pcarp', null);
    } else if (model === 'carptw') {
      badgeLabel = 'CARPTW';
      State.carptwConfig = cfg;
      try {
        await fetch('/api/carptw/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cfg)
        });
      } catch (e) {}
      if (typeof renderCarptwTables === 'function') renderCarptwTables();
      switchMainTab('tab-carptw', null);
    } else if (model === 'carpif') {
      badgeLabel = 'CARPIF';
      State.carpifConfig = cfg;
      try {
        await fetch('/api/carpif/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cfg)
        });
      } catch (e) {}
      if (typeof renderCarpifTables === 'function') renderCarpifTables();
      switchMainTab('tab-carpif', null);
    } else if (model === 'dcarp') {
      badgeLabel = 'DCARP';
      State.dcarpConfig = cfg;
      try {
        await fetch('/api/dcarp/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cfg)
        });
      } catch (e) {}
      if (typeof renderDcarpTables === 'function') renderDcarpTables();
      switchMainTab('tab-dcarp', null);
    } else if (model === 'ev_vrp') {
      badgeLabel = 'EV-VRP';
      State.evConfig = cfg;
      try {
        await fetch('/api/ev_vrp/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cfg)
        });
      } catch (e) {}
      if (typeof renderEvTables === 'function') renderEvTables();
      switchMainTab('tab-intermediate', null);
    } else if (model === 'vrppd') {
      badgeLabel = 'VRPPD';
      State.vrppdConfig = cfg;
      try {
        await fetch('/api/vrppd/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cfg)
        });
      } catch (e) {}
      if (typeof renderVrppdTables === 'function') renderVrppdTables();
      switchMainTab('tab-vrppd', null);
    } else if (model === 'mdvrp') {
      badgeLabel = 'MDVRP';
      State.mdvrpConfig = cfg;
      try {
        await fetch('/api/mdvrp/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cfg)
        });
      } catch (e) {}
      if (typeof renderMdvrpTables === 'function') renderMdvrpTables();
      switchMainTab('tab-mdvrp', null);
    }

    State.activeScenarioId = s.id;
    State.activeScenarioName = s.name;

    closeScenariosModal();
    updateAuthUI();
    showToast(`✅ Scenario "${s.name}" (${badgeLabel}) caricato e attivato nella dashboard!`);
  } catch (err) {
    showToast('Errore durante il caricamento dello scenario: ' + err.message);
  }
}

async function overwriteScenarioWithCurrent(id, name) {
  if (!confirm(`Sei sicuro di voler sovrascrivere lo scenario "${name}" con i dati attualmente presenti nella dashboard?`)) {
    return;
  }
  const info = getCurrentActiveModelInfo();
  if (!info.config) return;

  try {
    const res = await authFetch(`/api/scenarios/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        config: info.config
      })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`✅ Scenario "${name}" sovrascritto con successo con la configurazione attuale!`);
      State.activeScenarioId = id;
      State.activeScenarioName = name;
      await fetchUserScenarios();
      filterScenariosList();
      updateAuthUI();
    } else {
      showToast('Errore durante la sovrascrittura: ' + (data.error || ''));
    }
  } catch (err) {
    showToast('Errore: ' + err.message);
  }
}

function openEditScenarioModal(id, name, desc) {
  const modal = document.getElementById('modalEditScenario');
  const idInp = document.getElementById('editScenarioId');
  const nameInp = document.getElementById('editScenarioName');
  const descInp = document.getElementById('editScenarioDesc');

  if (idInp) idInp.value = id;
  if (nameInp) nameInp.value = name;
  if (descInp) descInp.value = desc || '';

  if (modal) modal.style.display = 'flex';
}

function closeEditScenarioModal() {
  const modal = document.getElementById('modalEditScenario');
  if (modal) modal.style.display = 'none';
}

async function submitEditScenario() {
  const idInp = document.getElementById('editScenarioId');
  const nameInp = document.getElementById('editScenarioName');
  const descInp = document.getElementById('editScenarioDesc');

  const id = idInp ? idInp.value : null;
  const name = nameInp ? nameInp.value.trim() : '';
  const desc = descInp ? descInp.value.trim() : '';

  if (!id || !name) {
    showToast('Inserisci un nome valido per lo scenario.');
    return;
  }

  try {
    const res = await authFetch(`/api/scenarios/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name, description: desc })
    });
    const data = await res.json();
    if (data.success) {
      if (State.activeScenarioId == id) {
        State.activeScenarioName = name;
      }
      closeEditScenarioModal();
      await fetchUserScenarios();
      filterScenariosList();
      updateAuthUI();
      showToast('✅ Scenario aggiornato con successo.');
    } else {
      showToast('Errore aggiornamento: ' + data.error);
    }
  } catch (err) {
    showToast('Errore: ' + err.message);
  }
}

async function deleteScenarioById(id, name) {
  if (!confirm(`Sei sicuro di voler eliminare definitivamente lo scenario "${name}"?\nQuesta azione non può essere annullata.`)) {
    return;
  }

  try {
    const res = await authFetch(`/api/scenarios/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      if (State.activeScenarioId == id) {
        State.activeScenarioId = null;
        State.activeScenarioName = null;
      }
      await fetchUserScenarios();
      filterScenariosList();
      updateAuthUI();
      showToast(`🗑️ Scenario "${name}" eliminato con successo.`);
    } else {
      showToast('Errore eliminazione: ' + (data.error || ''));
    }
  } catch (err) {
    showToast('Errore comunicazione server: ' + err.message);
  }
}


// =========================================================================
// SISTEMA GUIDA RAPIDA (?) CON PROMPT INTERATTIVO & RIMANDO FAQ
// =========================================================================

const FAQ_HELP_TOPICS = {
  'carp-model-intro': {
    title: 'Modello CARP — Guida al Flusso Operativo',
    subtitle: 'Come costruire il piano ottimo in 5 passaggi logici',
    faqId: 'faq-cvrp-vs-carp',
    text: `
      <b>Perché usare il modello CARP (Capacitated Arc Routing Problem):</b><br>
      • A differenza delle consegne per singolo cliente (CVRP), nella raccolta porta a porta e nello spazzamento il servizio avviene <b>lungo le intere vie</b> (archi del grafo).<br>
      • <b>Flusso consigliato:</b><br>
      &nbsp;&nbsp;1️⃣ Importa la mappa reale da OpenStreetMap e verifica la <b>Sede/Cantiere</b>;<br>
      &nbsp;&nbsp;2️⃣ Scegli la frazione del giro (<code>kg/m</code> per singolo passaggio) oppure inserisci lo <b>Storico Pesate Aziendali</b>;<br>
      &nbsp;&nbsp;3️⃣ Scegli se coprire tutto il comune o suddividerlo in <b>più giornate/zone</b>;<br>
      &nbsp;&nbsp;4️⃣ Controlla vie e flotta mezzi e premi <b>⚡ Risolvi &amp; Aggiorna Mappa GIS</b>;<br>
      &nbsp;&nbsp;5️⃣ Consulta Mappa, Fogli di Marcia e <b>Analisi Avanzata RO</b> per decidere eventuali proposte successive.
    `
  },
  'login-scenarios': {
    title: 'Autenticazione & Salvataggio Scenari',
    subtitle: 'Gestione Multi-Utente e Configurazioni Personali',
    faqId: 'faq-login-scenarios',
    text: `
      <b>Salvataggio Cloud & Spazio di Lavoro Privato:</b><br>
      • Effettuando il login con il tuo account, tutte le tue mappe stradali, le flotte di compattatori e le impostazioni del cantiere vengono salvate in modo isolato e protetto sul database centrale.<br>
      • Puoi salvare infiniti scenari con nomi personalizzati (es. <i>"Tarzo Umido Lunedì"</i>, <i>"Conegliano Centro"</i>) e richiamarli istantaneamente con un click.<br>
      • Ogni scenario memorizza la rete viaria reale, le domande in quintali personalizzate e gli itinerari calcolati.
    `
  },
  'carp-depot': {
    title: 'Base Operativa / Cantiere Deposito (Nodo 0)',
    subtitle: 'Punto di Partenza/Rientro Mezzi e Raccordo Viario R0',
    faqId: 'faq-nodes-explained',
    text: `
      <b>Ruolo del Cantiere Deposito nel Calcolo:</b><br>
      • Indica la sede operativa o l'impianto da cui i compattatori escono a inizio turno e a cui rientrano a fine giro.<br>
      • Matematicamente corrisponde al <b>Nodo 0</b> del grafo.<br>
      • Se il cantiere si trova fuori dal perimetro del comune, il sistema calcola tramite OSRM il tratto stradale reale di collegamento (<b>Raccordo R0</b>, domanda 0 qt, solo tempo e costo di trasferimento).
    `
  },
  'nodes-explained': {
    title: 'Cosa sono i Nodi (u ↔ v) nella Tabella Strade?',
    subtitle: 'Incroci Stradali vs Tratte di Raccolta',
    faqId: 'faq-nodes-explained',
    text: `
      <b>Incroci e Continuità del Percorso:</b><br>
      • Ogni riga della tabella è una via compresa tra due incroci stradali numerati (nodo iniziale <i>u</i> e nodo finale <i>v</i>, ciascuno dotato di coordinate GPS reali).<br>
      • I numeri dei nodi garantiscono al solutore la <b>continuità fisica di guida</b>: terminata una strada sull'incrocio <i>v</i>, il mezzo può proseguire solo su vie adiacenti a <i>v</i>.<br>
      • <i>Nota per l'autista:</i> nel <b>Foglio di Viaggio</b> compaiono direttamente i nomi delle vie in ordine di guida e le direzioni cardinali.
    `
  },
  'osm-import': {
    title: 'Importazione Rete da OpenStreetMap',
    subtitle: 'Download Stradario Reale e Classificazione Automatica Vie',
    faqId: 'faq-osm-import',
    text: `
      <b>Download Automatico GIS da OpenStreetMap:</b><br>
      • Inserisci il nome di uno o più comuni/frazioni (es. <i>"Conegliano"</i> oppure <i>"Tarzo e Corbanese"</i>) per scaricare la rete stradale carrabile continua.<br>
      • Le vie vengono classificate automaticamente (Residenziale Alta Densità +40%, Residenziale Standard, Commerciale +20%, Periferica -30%, Superstrade solo transito 0 qt).<br>
      • Vengono escluse automaticamente scalinate, piste ciclabili e sentieri pedonali non transitabili dai compattatori.
    `
  },
  'carp-fractions-kgm': {
    title: 'Coefficienti Frazioni (kg/m): A Quale Consumo Si Riferiscono?',
    subtitle: 'Carico Specifico per SINGOLO PASSAGGIO / TURNO di Raccolta',
    faqId: 'faq-linear-density',
    text: `
      <b>Riferimento Temporale Esatto dei Coefficienti <code>kg/m</code>:</b><br>
      • Ogni coefficiente <b>kg/m</b> esprime i chilogrammi di rifiuto presenti per metro di strada <b>nel SINGOLO GIORNO / PASSAGGIO DI RACCOLTA</b> (e <u>non</u> il consumo mensile o annuo!).<br>
      • I valori standard FAQ riflettono già il rifiuto accumulato tra due passaggi consecutivi secondo i calendari porta a porta italiani:<br>
      &nbsp;&nbsp;– <b>🥑 Umido (0,80–1,10 kg/m):</b> accumulo di 3–4 giorni (ritiro <i>bisettimanale</i>, 2x/sett);<br>
      &nbsp;&nbsp;– <b>📦 Carta (0,70–1,40 kg/m) &amp; 🧴 Plastica (0,25–0,40 kg/m):</b> accumulo di 7 giorni (ritiro <i>settimanale</i>);<br>
      &nbsp;&nbsp;– <b>🍾 Vetro (0,60–1,00 kg/m):</b> accumulo di 14 giorni (ritiro <i>quindicinale</i>);<br>
      &nbsp;&nbsp;– <b>🗑️ Secco PAYT (0,20–0,35 kg/m):</b> accumulo di 14–21 giorni (tariffa puntuale).<br>
      • Selezionando più caselle contemporaneamente simuli un giro congiunto (es. mezzo bivasca).
    `
  },
  'carp-historical-calibration': {
    title: 'Importazione & Calibrazione da Storico Pesate Aziendali',
    subtitle: 'Conversione Automatica da Singolo Turno, Settimana, Mese o Anno (MUD)',
    faqId: 'faq-linear-density',
    text: `
      <b>Come funziona la Calibrazione Storica nel Codice:</b><br>
      • Il motore matematico CARP dimensiona i compattatori per <b>un singolo turno operativo di raccolta</b>.<br>
      • Puoi inserire il dato reale aziendale in <b>quintali (qt)</b> o <b>kg</b> scegliendo l'intervallo a cui si riferisce:<br>
      &nbsp;&nbsp;– <b>🎯 Singolo Giro / Giorno (1:1):</b> usa direttamente la bolla di pesata di fine turno;<br>
      &nbsp;&nbsp;– <b>📅 Settimanale:</b> divide il totale settimanale per i giri/settimana (es. ÷2 per bisettimanale, ÷1 per settimanale);<br>
      &nbsp;&nbsp;– <b>🗓️ Mensile:</b> divide il totale mensile per i giri medi del mese (es. ÷4,33 per settimanale, ÷8,67 per bisettimanale);<br>
      &nbsp;&nbsp;– <b>📊 Annuale (MUD / FIR):</b> divide il totale annuo per i passaggi/anno (es. ÷52 settimanale, ÷104 bisettimanale, ÷26 quindicinale).<br>
      • La quota del singolo turno viene distribuita proporzionalmente alla lunghezza di tutte le vie non bloccate manualmente.
    `
  },
  'carp-sector-crop': {
    title: '3A. Perimetro Mappa (Ritaglio Geografico)',
    subtitle: 'Differenza tra Copertura 100% Comune e Ritaglio Quartiere Pilota',
    faqId: 'faq-osm-import',
    text: `
      <b>Quando usare il Ritaglio Perimetro Mappa (3A):</b><br>
      • Selezionando <b>🌐 Tutto il Comune (100% delle vie)</b> mantieni l'intero territorio comunale.<br>
      • Selezionando invece <b>30, 45, 60, 80 o 120 vie</b>, il sistema <b>ritaglia solo il nucleo urbano più vicino al deposito</b> ed <u>esclude</u> le strade esterne.<br>
      • <i>Attenzione:</i> usa questa opzione solo per test rapidi su un singolo quartiere. Se invece vuoi servire <b>tutto il comune</b> dividendolo su più giorni della settimana, lascia qui il 100% e usa il riquadro verde <b>3B. Zonizzazione in Più Giorni</b>!
    `
  },
  'carp-days-split': {
    title: '3B. Zonizzazione in Più Giorni (Copertura 100%)',
    subtitle: 'Come dividere l\'intero comune in turni giornalieri senza escludere vie',
    faqId: 'faq-osm-import',
    text: `
      <b>Come funziona la Divisione Multi-Giorno (3B):</b><br>
      • A differenza del ritaglio (3A), questa funzione <b>conserva il 100% delle vie</b> e le suddivide in spicchi geografici contigui attorno al deposito (da 2 a 6 zone) aventi <b>lo stesso peso di rifiuti (qt)</b>.<br>
      • <b>Procedura in 2 click:</b><br>
      &nbsp;&nbsp;1. Scegli il numero di giorni (es. <i>3 Giorni</i> o <i>5 Giorni Lun–Ven</i>): viene attivata subito la <b>Zona Giorno 1</b>;<br>
      &nbsp;&nbsp;2. Premi <b>⚡ Risolvi</b> per calcolare i giri dei camion per il Giorno 1, poi clicca su <b>📅 Giorno 2</b>, <b>📅 Giorno 3</b>... per risolvere le altre zone con la stessa flotta!
    `
  },
  'carp-street-demand-qt': {
    title: 'Domanda Rifiuti per Tratta Stradale (Quintali)',
    subtitle: 'Calcolo per Zona Urbanistica e Modifica Puntuale Bloccata',
    faqId: 'faq-linear-density',
    text: `
      <b>Domanda espressa in Quintali (<code>1 qt = 100 kg</code>):</b><br>
      • Per ogni via, il carico è calcolato come: <code>Lunghezza (m) × Coeff. Giro (kg/m) × Moltiplicatore Zona ÷ 100</code>.<br>
      • <b>Moltiplicatori Zona:</b> Residenziale Alto Carico <b>+40%</b>, Commerciale <b>+20%</b>, Residenziale Standard <b>100%</b>, Periferica/Rurale <b>-30%</b>, Solo Transito <b>0 qt</b>.<br>
      • Se modifichi a mano i quintali di una via, la riga viene protetta con lucchetto (🔒) così eventuali ricalcoli globali non sovrascrivono il tuo dato puntuale.
    `
  },
  'fleet-config': {
    title: 'Configurazione Flotta Compattatori',
    subtitle: 'Portata Utile (qt), Operatori e Costi Operativi',
    faqId: 'faq-fleet-config',
    text: `
      <b>Capacità e Costi Operativi dei Mezzi:</b><br>
      • <b>Portata Max (qt):</b> carico utile massimo in quintali (es. 45 qt = 4.500 kg) prima dello scarico.<br>
      • <b>Costo Fisso (€):</b> costo giornaliero di attivazione del mezzo + turno equipaggio; spinge il solutore a usare il minor numero possibile di camion.<br>
      • <b>Costo al Km (€/km):</b> carburante, pneumatici e manutenzione; spinge il solutore a minimizzare i transiti a vuoto.
    `
  },
  'fleet-capacity-qt': {
    title: 'Portata Utile Massima dei Mezzi (qt)',
    subtitle: 'Vincolo di Capacità Ponderale in Quintali (1 qt = 100 kg)',
    faqId: 'faq-fleet-config',
    text: `
      <b>Come impostare la Portata (qt):</b><br>
      • Indica il peso netto massimo caricabile nel cassone nel singolo giro (es. <b>18 qt</b> vasca satellite, <b>45–60 qt</b> compattatore medio 2 assi, <b>90–120 qt</b> compattatore pesante 3 assi).<br>
      • Puoi selezionare più righe con le caselle a sinistra per modificare la portata di tutta la flotta in un solo click.<br>
      • La somma delle portate deve superare la domanda della zona attiva (vedi barra di controllo sotto la tabella).
    `
  },
  'fleet-crew-costs': {
    title: 'Equipaggio a Bordo (Operatori) & Parametri di Costo',
    subtitle: 'Impatto su Costo Fisso Giornaliero e Produttività per Persona',
    faqId: 'faq-fleet-config',
    text: `
      <b>Operatori e Voci Economiche del Compattatore:</b><br>
      • <b>Operatori (1 o 2+ op.):</b> definisce se il mezzo opera a <i>mono-operatore</i> (solo autista) o con <i>autista + agevolatore/i</i>.<br>
      • Modificando <b>Op. (€/h)</b> o <b>Mezzo (€/g)</b>, il <b>Costo Fisso (€)</b> di uscita del turno viene aggiornato automaticamente.<br>
      • Il numero di operatori incide direttamente anche sul KPI ergonomico <b>Carico Lavoro per persona (qt/km/op)</b> nella dashboard risultati.
    `
  },
  'linear-density': {
    title: 'Densità Lineare Rifiuti (kg/m per Passaggio)',
    subtitle: 'Stima del Carico Rifiuti per Metro di Carreggiata',
    faqId: 'faq-linear-density',
    text: `
      <b>Generazione Rifiuti & Stime di Carico:</b><br>
      • Il carico di ciascuna via nel singolo giro è pari a <code>Lunghezza (m) × Densità Lineare (kg/m) × Moltiplicatore Zona</code>.<br>
      • Valori tipici per singolo passaggio: Umido 0,80–1,10 kg/m; Carta 0,70–1,40 kg/m; Plastica 0,25–0,40 kg/m; Vetro 0,60–1,00 kg/m; Secco PAYT 0,20–0,35 kg/m.
    `
  },
  'carp-workload-kpi': {
    title: 'KPI Carico di Lavoro (qt/km)',
    subtitle: 'Intensità di Raccolta per Mezzo e per Singolo Operatore',
    faqId: 'faq-linear-density',
    text: `
      <b>Come leggere l'Indice di Carico Specifico (<code>qt/km</code>):</b><br>
      • Misura quanti <b>quintali di rifiuto vengono raccolti per ogni chilometro totale percorso</b> dal mezzo (raccolta attiva + trasferimenti).<br>
      • Valori <b>alti (&gt; 4–5 qt/km)</b> indicano zone urbane dense con poche percorrenze a vuoto; valori <b>bassi (&lt; 1,5 qt/km)</b> sono tipici di frazioni sparse o rurali.<br>
      • La riga inferiore riporta il carico diviso per la squadra a bordo (<b>qt/km per persona</b>) per valutare lo sforzo fisico degli operatori.
    `
  },
  'carp-shift-5h-kpi': {
    title: 'KPI Tempo Totale Lavoro & Limite Normativo 5 Ore',
    subtitle: 'Verifica Durata Raccolta Attiva (D.Lgs. 81/08 & CCNL) e Slack Time CPM',
    faqId: 'faq-solver-optimization',
    text: `
      <b>Calcolo Cinematica del Turno e Limite 5h (300 min):</b><br>
      • Stima la durata reale del giro più lungo combinando: velocità di raccolta (10 km/h), velocità di trasferimento (28 km/h), soste agli incroci, tempo di compattazione a bordo e <b>25 min di scarico finale</b>.<br>
      • Confronta la durata con la soglia di <b>5h 00m (300 min)</b> di raccolta continua prevista dalle buone pratiche ergonomiche (D.Lgs. 81/08 e CCNL Igiene Ambientale, su turno complessivo di 6h).<br>
      • Lo <b>Slack</b> indica i minuti di margine residuo prima di superare la soglia critica.
    `
  },
  'interactive-map': {
    title: 'Mappa Stradale Interattiva (CARP)',
    subtitle: 'Colori dei Giri, Frecce Direzionali e Modifica Puntuale Vie',
    faqId: 'faq-interactive-map',
    text: `
      <b>Come interagire con la Cartografia GIS:</b><br>
      • <b>Prima della risoluzione:</b> le strade sono colorate in base alla <i>Tipologia di Zona</i> (arancione alto carico, azzurro standard, viola commerciale, giallo periferica, tratteggio grigio solo transito).<br>
      • <b>Dopo la risoluzione:</b> ogni compattatore attivo assume un colore distinto con <b>frecce direzionali</b> lungo il senso di percorrenza ottimizzato.<br>
      • <b>Click su una via:</b> apre il popup rapido per cambiare nome, tipologia zona, giorno di raccolta o quintali previsti.
    `
  },
  'map-add-street': {
    title: 'Strumento ➕ Aggiungi Via su Mappa',
    subtitle: 'Inserimento Grafico di Nuove Strade o Lottizzazioni',
    faqId: 'faq-interactive-map',
    text: `
      <b>Come disegnare una nuova tratta stradale:</b><br>
      1. Clicca sul pulsante <b>➕ Aggiungi Via</b>;<br>
      2. Clicca sulla mappa il <b>punto iniziale</b> (si aggancia automaticamente all'incrocio esistente più vicino se presente) e poi il <b>punto finale</b>;<br>
      3. Il sistema calcola lunghezza e domanda in quintali e collega subito la nuova via al grafo per il prossimo calcolo.
    `
  },
  'map-delete-street': {
    title: 'Strumento 🗑️ Togli Vie su Mappa',
    subtitle: 'Esclusione Rapida di Strade Private, Cantieri o Vie Non Servite',
    faqId: 'faq-interactive-map',
    text: `
      <b>Come rimuovere vie dal piano di raccolta:</b><br>
      • Attiva il pulsante <b>🗑️ Togli Vie</b>: ogni click su una strada della mappa la elimina immediatamente dall'elenco delle vie da servire.<br>
      • Premi nuovamente il pulsante (o <i>Annulla</i>) per tornare alla modalità di ispezione normale, quindi clicca <b>⚡ Risolvi Flotta</b> per ricalcolare i giri.
    `
  },
  'map-fullscreen': {
    title: 'Modalità Mappa a Schermo Intero & Tasto ESC',
    subtitle: 'Ispezione Cartografica Estesa e Ritorno in Miniatura',
    faqId: 'faq-interactive-map',
    text: `
      <b>Gestione Schermo Intero:</b><br>
      • Cliccando <b>⛶ Schermo Intero</b> la mappa si espande all'intero schermo mantenendo attivi i comandi <i>Aggiungi Via</i>, <i>Togli Vie</i> e <i>Risolvi Flotta</i>.<br>
      • Per tornare alla vista normale in miniatura puoi cliccare sul pulsante rosso in sovrimpressione <b>[ESC] Ripristina Mappa in Miniatura</b> in alto a destra sulla mappa oppure premere il tasto <b>ESC</b> sulla tastiera.
    `
  },
  'carp-municipality-prospect': {
    title: 'Prospetto Merceologico & Simulazione Rapida Frazioni',
    subtitle: 'Confronto Fabbisogni per Frazione sulla Rete Caricata',
    faqId: 'faq-linear-density',
    text: `
      <b>A cosa serve il Prospetto Merceologico Comunale:</b><br>
      • Calcola in automatico quanti quintali genera <b>un singolo passaggio</b> di ciascuna delle 5 frazioni (Umido, Carta, Vetro, Plastica, Secco) sui km effettivi della mappa caricata e stima il numero indicativo di compattatori necessari.<br>
      • Premendo <b>⚡ Simula</b> su una riga, imposti quella frazione, adatti automaticamente la flotta e avvii subito il solutore in un solo click!
    `
  },
  'solver-optimization': {
    title: 'Risolutore Matematico CARP (MILP + 2-Opt)',
    subtitle: 'Architettura Dual-Engine per Piccole Aree e Interi Comuni',
    faqId: 'faq-solver-optimization',
    text: `
      <b>Come lavora il motore di ottimizzazione:</b><br>
      • Su settori fino a 45 vie risolve all'ottimo esatto il modello <b>MILP Single-Commodity Flow</b> (COIN-OR CBC / PuLP).<br>
      • Su interi comuni utilizza l'algoritmo <b>Augmented Path-Scanning + k-Clustering + Ricerca Locale 2-Opt e Programmazione Dinamica</b> sull'orientamento di marcia.<br>
      • Minimizza contemporaneamente il numero di mezzi attivati e i chilometri di transito a vuoto (<i>deadheading</i>).
    `
  },
  'driver-sheet': {
    title: 'Tabella Comparativa & Foglio di Viaggio Autista',
    subtitle: 'Confronto Sintetico Compattatori e Scheda Operativa di Bordo',
    faqId: 'faq-driver-sheet',
    text: `
      <b>Lettura della Tabella Flotta e dei Fogli di Marcia:</b><br>
      • Di default i mezzi di riserva non usati sono nascosti e la tabella è mantenuta <b>compatta</b> per snellire la pagina e la stampa.<br>
      • Clicca su <b>📋 Autista</b> per aprire il <i>Foglio di Viaggio</i> pronto per la stampa A4 o per tablet a bordo, con la sequenza numerata delle vie, la direzione cardinale e i quintali da caricare.<br>
      • Clicca su <b>🔍 Tappe</b> per espandere l'anteprima rapida direttamente sotto la riga del mezzo.
    `
  },
  'ro-analytics-guide': {
    title: 'Guida all\'Analisi Avanzata di Ricerca Operativa',
    subtitle: 'Dai Risultati del Calcolo alle Proposte per il Piano Industriale',
    faqId: 'faq-solver-optimization',
    text: `
      <b>Come usare i 4 Indicatori di Ricerca Operativa per prendere decisioni:</b><br>
      • <b>① Lower Bound &amp; Gap %:</b> certifica scientificamente quanto il piano è vicino al minimo costo fisicamente possibile.<br>
      • <b>② Equità Min-Max &amp; Peso/Volume:</b> ti dice se i carichi tra autisti sono equi e se per quella frazione serve più portata in tonnellate o più volume in m³.<br>
      • <b>③ Matching Bipartito Doppio Giro:</b> verifica se un singolo camion può fare 2 giri nello stesso turno con scarico intermedio (passando al modello <b>CARPIF</b>).<br>
      • <b>④ Prezzi Ombra $u_Q^*$ &amp; Slack CPM:</b> quantifica il risparmio ottenibile con camion più capienti (+15%) e il margine di sicurezza rispetto al limite delle 5 ore.
    `
  },
  'deadhead': {
    title: 'Transito a Vuoto (Deadheading) & Raccordo R0',
    subtitle: 'Percorrenze di Trasferimento Senza Raccolta',
    faqId: 'faq-deadhead',
    text: `
      <b>Tratte di Solo Transito:</b><br>
      • Il <b>Deadheading</b> rappresenta la percorrenza di una via senza raccogliere rifiuti (es. perché già servita da un altro passaggio o via di puro collegamento).<br>
      • Il <b>Raccordo R0</b> è il tragitto stradale tra la sede aziendale e la prima via del comune (domanda = 0 qt, solo costo di trasferimento).<br>
      • Il solutore minimizza tutti i chilometri a vuoto garantendo la chiusura continua del circuito.
    `
  },
  'fleet-file-import': {
    title: 'Importazione Flotta da File Esterno',
    subtitle: 'Caricamento Rapido da Excel (.xlsx/.xls), CSV o Testo Tabulato (.txt/.tsv)',
    faqId: 'faq-fleet-file-import',
    text: `
      <b>Specifiche del File Flotta:</b><br>
      • Puoi caricare l'intera flotta da qualsiasi file Excel (<code>.xlsx</code>, <code>.xls</code>), CSV (con <code>,</code> o <code>;</code>) o testo tabulato (<code>.txt</code>, <code>.tsv</code>).<br>
      • <b>Campi principali</b>: <code>nome</code> (es. Compattatore_1), <code>portata_kg</code> (es. 4500 = 45 qt), <code>operatori</code> (1 o 2), <code>costo_autista_h</code>, <code>costo_mezzo_giorno</code>, <code>costo_fisso</code>, <code>costo_km</code>.<br>
      • Clicca su <i>📥 Template (.csv)</i> per scaricare un foglio d'esempio pronto da compilare.
    `
  },
  'streets-file-import': {
    title: 'Importazione Rete Stradale & Storico Utenze da File',
    subtitle: 'Caricamento Anagrafiche da Excel (.xlsx/.xls), CSV o Testo Tabulato (.txt/.tsv)',
    faqId: 'faq-streets-file-import',
    text: `
      <b>Specifiche del File Utenze / Storico Puntuale per Via:</b><br>
      • Importa il tuo foglio storico di vie, civici o pesate puntuali direttamente nel modello CARP.<br>
      • <b>Campi supportati</b>: <code>numero_utenze</code>, <code>indirizzo</code>, <code>cap</code>, <code>comune</code>, <code>provincia</code>, <code>latitudine</code>, <code>longitudine</code>, <code>kg_di_carico</code>.<br>
      • Clicca su <i>📥 Template Utenze (.csv)</i> per scaricare il modello preimpostato.
    `
  }
};

function openFaqHelpModal(topicKey) {
  const topic = FAQ_HELP_TOPICS[topicKey] || FAQ_HELP_TOPICS['nodes-explained'];
  const modal = document.getElementById('modalFaqHelpPrompt');
  if (!modal) return;

  const titleEl = document.getElementById('faqPromptTitle');
  const subEl = document.getElementById('faqPromptSubtitle');
  const bodyEl = document.getElementById('faqPromptBody');
  const btnFaq = document.getElementById('btnGoToFullFaq');

  if (titleEl) titleEl.innerText = topic.title;
  if (subEl) subEl.innerText = topic.subtitle;
  if (bodyEl) bodyEl.innerHTML = topic.text;
  if (btnFaq) btnFaq.setAttribute('data-target-faq', topic.faqId);

  modal.style.display = 'flex';
}
window.openFaqHelpModal = openFaqHelpModal;

function closeFaqHelpModal() {
  const modal = document.getElementById('modalFaqHelpPrompt');
  if (modal) modal.style.display = 'none';
}
window.closeFaqHelpModal = closeFaqHelpModal;

function goToFaqSectionFromPrompt() {
  const btnFaq = document.getElementById('btnGoToFullFaq');
  const targetFaqId = (btnFaq && btnFaq.getAttribute('data-target-faq')) || 'faq-nodes-explained';
  closeFaqHelpModal();

  // Passa al tab FAQ
  switchMainTab('tab-faq', null);

  setTimeout(() => {
    const el = document.getElementById(targetFaqId);
    if (el) {
      el.open = true;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('faq-highlight-pulse');
      setTimeout(() => {
        try { el.classList.remove('faq-highlight-pulse'); } catch (_) {}
      }, 3000);
    }
  }, 120);
}
window.goToFaqSectionFromPrompt = goToFaqSectionFromPrompt;

// Listener tasto ESC per chiudere il modal Guida Rapida
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape' || e.key === 'Esc') {
    closeFaqHelpModal();
    closeSupportCoffeeModal();
  }
});


// =========================================================================
// LANDING PAGE A 3 AREE, MONETIZZAZIONE, LINK REFERENZIALI & BUY ME A COFFEE
// =========================================================================

const MONETIZATION_CONFIG = {
  paypalUrl: 'https://www.paypal.com/paypalme/nicolatrevi',
  bmcUrl: 'https://buymeacoffee.com/ntrevi',
  btcWallet: 'bc1pmws4xk33p32ym5dalx8yhldrpdkw2t642a5c2r5qhxeqvj0rsjzsqaneal',
  solanaWallet: 'FJzHjFJb55GeA2iNjLXaPrtHVkn2B4EwcwX5E2DTrshn',
  ethPolygonWallet: '0xfdEC2547D33ac2B16176c41BC81758cd22dA9e09',
  adsensePublisherId: 'ca-pub-7594990329383062',
  selectedDonationEur: 5
};

function loadMonetizationConfig() {
  try {
    localStorage.removeItem('or_route_monetization_cfg');
    localStorage.removeItem('or_route_monetization_v2');
  } catch (e) {}
  syncMonetizationFieldsUI();
}

function syncMonetizationFieldsUI() {
  const btcAddr = MONETIZATION_CONFIG.btcWallet;
  const solanaAddr = MONETIZATION_CONFIG.solanaWallet;
  const ethPolyAddr = MONETIZATION_CONFIG.ethPolygonWallet;

  const btcEl = document.getElementById('btcWalletDisplay');
  if (btcEl) btcEl.innerText = btcAddr;

  const inlineBtcEl = document.getElementById('inlineBtcDisplay');
  if (inlineBtcEl) inlineBtcEl.innerText = btcAddr;

  const solEl = document.getElementById('solanaWalletDisplay');
  if (solEl) solEl.innerText = solanaAddr;

  const inlineSolEl = document.getElementById('inlineSolanaDisplay');
  if (inlineSolEl) inlineSolEl.innerText = solanaAddr;

  const ethEl = document.getElementById('ethWalletDisplay');
  if (ethEl) ethEl.innerText = ethPolyAddr;

  const polyEl = document.getElementById('polygonWalletDisplay');
  if (polyEl) polyEl.innerText = ethPolyAddr;

  const inlineEthEl = document.getElementById('inlineEthDisplay');
  if (inlineEthEl) inlineEthEl.innerText = ethPolyAddr;
}

function selectCoffeeAmount(amount, btnEl) {
  const val = Math.max(1, parseFloat(amount) || 5);
  MONETIZATION_CONFIG.selectedDonationEur = val;

  // Aggiorna bottoni attivi sia nella card inline sia nel modal
  if (btnEl && btnEl.parentElement) {
    btnEl.parentElement.querySelectorAll('.coffee-tier-btn').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');
  }

  const inlineInp = document.getElementById('inlineCustomCoffeeAmount');
  if (inlineInp) inlineInp.value = val;

  const modalInp = document.getElementById('modalCustomCoffeeAmount');
  if (modalInp) modalInp.value = val;

  const formatted = val.toFixed(2).replace('.', ',') + ' €';
  const badge1 = document.getElementById('coffeeSelectedAmountBadge');
  if (badge1) badge1.innerText = formatted;

  const badge2 = document.getElementById('modalCoffeeAmountLabel');
  if (badge2) badge2.innerText = formatted;
}

function setCustomCoffeeAmount(rawVal) {
  const val = Math.max(1, parseFloat(rawVal) || 5);
  selectCoffeeAmount(val, null);
}

function openSupportCoffeeModal(defaultTab = 'paypal') {
  loadMonetizationConfig();
  const modal = document.getElementById('modalSupportCoffee');
  if (modal) modal.style.display = 'flex';
  switchSupportCoffeeTab(defaultTab);
}

function closeSupportCoffeeModal() {
  const modal = document.getElementById('modalSupportCoffee');
  if (modal) modal.style.display = 'none';
}

function switchSupportCoffeeTab(tabName) {
  const bPaypal = document.getElementById('coffeeTabBtnPaypal');
  const bWallet = document.getElementById('coffeeTabBtnWallet');

  const pPaypal = document.getElementById('coffeePanelPaypal');
  const pWallet = document.getElementById('coffeePanelWallet');
  const amountBox = document.getElementById('coffeeAmountSelectorBox');

  [bPaypal, bWallet].forEach(b => { if (b) b.classList.remove('active'); });
  [pPaypal, pWallet].forEach(p => { if (p) p.style.display = 'none'; });

  if (tabName === 'wallet') {
    if (bWallet) bWallet.classList.add('active');
    if (pWallet) pWallet.style.display = 'block';
    if (amountBox) amountBox.style.display = 'block';
  } else {
    if (bPaypal) bPaypal.classList.add('active');
    if (pPaypal) pPaypal.style.display = 'block';
    if (amountBox) amountBox.style.display = 'block';
  }
}

function executeDonationPayment(provider) {
  loadMonetizationConfig();
  const amount = MONETIZATION_CONFIG.selectedDonationEur || 5;

  if (provider === 'paypal') {
    let base = (MONETIZATION_CONFIG.paypalUrl || 'https://www.paypal.com/paypalme/nicolatrevi').replace(/\/+$/, '');
    if (!base.startsWith('http') && !base.includes('@')) {
      base = 'https://' + base;
    }
    let targetUrl = base;
    if (base.includes('paypal.me') || base.includes('paypalme')) {
      // PayPal.Me personale per invio diretto di denaro (senza passare per il modulo ONLUS _donations)
      targetUrl = `${base}/${amount}`;
    } else if (base.includes('@')) {
      // Usa _xclick (invio pagamento standard) e MAI _donations (che richiede conto ente no-profit/ONLUS)
      targetUrl = `https://www.paypal.com/cgi-bin/webscr?cmd=_xclick&business=${encodeURIComponent(base)}&currency_code=EUR&amount=${amount}&item_name=${encodeURIComponent('Supporto Progetto OR-Route')}`;
    }
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
    showToast(`💳 Apertura PayPal.Me (${targetUrl}) per ricevere ${amount}€!`);
  } else if (provider === 'bmc') {
    const targetUrl = MONETIZATION_CONFIG.bmcUrl || 'https://buymeacoffee.com/ntrevi';
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
    showToast(`☕ Apertura Buy Me a Coffee (buymeacoffee.com/ntrevi)... Grazie per il tuo supporto!`);
  }
}

function copyWalletField(fieldType) {
  loadMonetizationConfig();
  let textToCopy = '';
  let label = 'Valore';

  if (fieldType === 'bitcoin' || fieldType === 'btc') {
    textToCopy = MONETIZATION_CONFIG.btcWallet || 'bc1pmws4xk33p32ym5dalx8yhldrpdkw2t642a5c2r5qhxeqvj0rsjzsqaneal';
    label = 'Wallet Bitcoin (BTC)';
  } else if (fieldType === 'solana') {
    textToCopy = MONETIZATION_CONFIG.solanaWallet || 'FJzHjFJb55GeA2iNjLXaPrtHVkn2B4EwcwX5E2DTrshn';
    label = 'Wallet Solana (SOL)';
  } else if (fieldType === 'ethereum') {
    textToCopy = MONETIZATION_CONFIG.ethPolygonWallet || '0xfdEC2547D33ac2B16176c41BC81758cd22dA9e09';
    label = 'Wallet Ethereum (ERC-20)';
  } else if (fieldType === 'polygon') {
    textToCopy = MONETIZATION_CONFIG.ethPolygonWallet || '0xfdEC2547D33ac2B16176c41BC81758cd22dA9e09';
    label = 'Wallet Polygon (MATIC/POL)';
  }

  navigator.clipboard.writeText(textToCopy).then(() => {
    showToast(`📋 ${label} copiato negli appunti: ${textToCopy}`);
  }).catch(() => {
    showToast(`${label}: ${textToCopy}`);
  });
}

// ==========================================
// FUNZIONI AREA 1: APERTURA E SCROLL ALLA GUIDA WIZARD
// ==========================================
function openAndScrollToWizard(sectionTarget = 'step1') {
  if (sectionTarget === 'matrix') {
    switchMainTab('tab-roi', null);
    setTimeout(() => {
      const matrixEl = document.getElementById('wizardMatrixAnchor');
      if (matrixEl) {
        matrixEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);
    return;
  }

  const content = document.getElementById('wizardCollapsibleContent');
  const btnToggle = document.getElementById('btnToggleWizardBody');
  if (content && content.style.display === 'none') {
    content.style.display = 'block';
    if (btnToggle) btnToggle.innerText = '🔼 Comprimi Guida';
  }

  let anchorId = 'wizardStep1Anchor';
  if (sectionTarget === 'fleet') anchorId = 'wizardFleetAnchor';

  const targetEl = document.getElementById(anchorId) || document.getElementById('wizardGuideContainer');
  if (targetEl) {
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const card = document.getElementById('wizardGuideContainer');
    if (card) {
      card.classList.remove('wizard-highlight-focus');
      void card.offsetWidth;
      card.classList.add('wizard-highlight-focus');
    }
  }
}

function toggleWizardGuideBody() {
  const content = document.getElementById('wizardCollapsibleContent');
  const btn = document.getElementById('btnToggleWizardBody');
  if (!content) return;

  const isEn = (typeof window.getLanguage === 'function' && window.getLanguage() === 'en');
  if (content.style.display === 'none') {
    content.style.display = 'block';
    if (btn) btn.innerText = isEn ? '🔼 Collapse Guide' : '🔼 Comprimi Guida';
  } else {
    content.style.display = 'none';
    if (btn) btn.innerText = isEn ? '🔽 Expand Guide' : '🔽 Espandi Guida';
  }
}

// ==========================================
// FUNZIONI AREA 2: FILTRO E AVVIO DIRETTO DEI 10 MODELLI
// ==========================================
function filterLandingDirectModels(category, btnEl) {
  if (btnEl && btnEl.parentElement) {
    btnEl.parentElement.querySelectorAll('.area-model-filter-btn').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');
  }

  const grid = document.getElementById('landingDirectModelsGrid');
  if (!grid) return;

  grid.querySelectorAll('.direct-model-btn').forEach(card => {
    const itemCat = card.getAttribute('data-cat');
    if (category === 'all' || itemCat === category) {
      card.style.display = 'flex';
    } else {
      card.style.display = 'none';
    }
  });
}

function launchSelectedModelFromLanding() {
  const sel = document.getElementById('landingDirectModelSelect');
  const targetTab = sel ? sel.value : 'tab-carp';
  if (targetTab) {
    switchMainTab(targetTab, null);
    showToast(`🚀 Modello avviato! Configura i parametri o premi Risolvi.`);
  }
}

// ==========================================
// FUNZIONI AREA 3: ACCESSO RAPIDO & RIPRISTINO SESSIONI SALVATE
// ==========================================
async function submitLandingQuickLogin() {
  const userInp = document.getElementById('landingQuickUser');
  const passInp = document.getElementById('landingQuickPass');
  const errBox = document.getElementById('landingQuickLoginError');

  const username = userInp ? userInp.value.trim() : '';
  const password = passInp ? passInp.value.trim() : '';

  if (errBox) errBox.style.display = 'none';

  if (!username || !password) {
    if (errBox) {
      errBox.innerText = 'Inserisci nome utente/email e password.';
      errBox.style.display = 'block';
    } else {
      showToast('Inserisci nome utente e password.');
    }
    return;
  }

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (!data.success) {
      if (errBox) {
        errBox.innerText = data.error || 'Credenziali non valide.';
        errBox.style.display = 'block';
      }
      return;
    }

    State.authToken = data.token;
    State.currentUser = data.user;
    localStorage.setItem('or_route_token', data.token);

    if (userInp) userInp.value = '';
    if (passInp) passInp.value = '';

    await fetchUserScenarios();
    updateAuthUI();
    showToast(`✅ Bentornato, ${data.user.username}! Le tue sessioni salvate sono pronte nell'Area 3.`);
  } catch (err) {
    if (errBox) {
      errBox.innerText = 'Errore di comunicazione con il server.';
      errBox.style.display = 'block';
    }
  }
}

function updateLandingArea3SessionUI() {
  const guestBox = document.getElementById('landingArea3GuestBox');
  const loggedBox = document.getElementById('landingArea3LoggedBox');
  const userLabel = document.getElementById('landingLoggedUsername');
  const countLabel = document.getElementById('landingLoggedScenarioCount');
  const listContainer = document.getElementById('landingRecentScenariosList');

  if (!guestBox || !loggedBox) return;

  if (!State.currentUser) {
    guestBox.style.display = 'block';
    loggedBox.style.display = 'none';
    return;
  }

  guestBox.style.display = 'none';
  loggedBox.style.display = 'block';

  const scenarios = State.userScenarios || [];
  if (userLabel) userLabel.innerText = State.currentUser.username;
  if (countLabel) countLabel.innerText = scenarios.length;

  if (!listContainer) return;

  if (scenarios.length === 0) {
    listContainer.innerHTML = `
      <div style="background: rgba(10, 17, 32, 0.7); border: 1px dashed rgba(255,255,255,0.12); border-radius: 8px; padding: 14px; text-align: center; font-size: 12px; color: #94a3b8;">
        Nessuna sessione ancora salvata nel profilo.<br>
        <button type="button" class="btn btn-blue btn-sm" style="margin-top: 8px; font-size: 11.5px;" onclick="openSaveScenarioModal()">
          💾 Salva la Tua Prima Sessione
        </button>
      </div>
    `;
    return;
  }

  const recent = scenarios.slice(0, 4);
  let html = '';
  recent.forEach(s => {
    const m = (s.model_type || 'carp').toUpperCase();
    const isActive = (State.activeScenarioId === s.id);
    html += `
      <div class="landing-recent-session-item" style="${isActive ? 'border-color:#10b981; background:rgba(16,185,129,0.1);' : ''}">
        <div style="min-width: 0; flex: 1;">
          <div style="display: flex; align-items: center; gap: 6px;">
            <span class="code-tag" style="font-size: 10px; padding: 1px 5px;">${escapeHtml(m)}</span>
            <strong style="font-size: 12.5px; color: #f8fafc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block;">${escapeHtml(s.name)}</strong>
          </div>
          <div style="font-size: 10.5px; color: #94a3b8; margin-top: 2px;">
            ${s.place_name ? '📍 ' + escapeHtml(s.place_name) + ' • ' : ''}ID #${s.id}
          </div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" style="padding: 4px 10px; font-size: 11.5px; white-space: nowrap;" onclick="loadScenarioById(${s.id})" title="Ricomincia subito il lavoro da questa sessione">
          ▶️ Riprendi
        </button>
      </div>
    `;
  });
  listContainer.innerHTML = html;
}

// ==========================================
// BACKUP SESSIONE SU FILE LOCALE (.JSON)
// ==========================================
function triggerSessionFileImport() {
  const inp = document.getElementById('landingSessionFileInput');
  if (inp) {
    inp.value = '';
    inp.click();
  }
}

async function exportCurrentSessionToJson() {
  try {
    const info = await getCurrentActiveModelInfo();
    const exportBundle = {
      platform: 'OR-Route',
      version: '3.0',
      exported_at: new Date().toISOString(),
      active_tab: State.activeTab || 'tab-carp',
      model_type: info.modelType,
      wizard_answers: wizardAnswers,
      config: info.config
    };

    const blob = new Blob([JSON.stringify(exportBundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `or_route_sessione_${info.modelType}_${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast(`📥 Sessione di lavoro esportata in formato .JSON (${a.download})!`);
  } catch (err) {
    showToast('Errore durante l\'esportazione del file JSON: ' + err.message);
  }
}

function handleSessionFileImport(event) {
  const file = event.target?.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async function(e) {
    try {
      const parsed = JSON.parse(e.target.result);
      State.hasImportedConfigFile = true;

      if (parsed.wizard_answers && typeof parsed.wizard_answers === 'object') {
        Object.assign(wizardAnswers, parsed.wizard_answers);
        renderWizardFleetTable();
        evaluateWizard();
      }

      const model = (parsed.model_type || (parsed.streets ? 'carp' : 'cvrp')).toLowerCase();
      const cfg = parsed.config || parsed;

      if (model === 'carp') {
        State.carpConfig = cfg;
        try { await fetch('/api/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cfg) }); } catch (_) {}
        if (typeof renderCarpTables === 'function') renderCarpTables();
        switchMainTab('tab-carp', null);
      } else if (model === 'cvrp') {
        State.cvrpConfig = cfg;
        if (typeof renderCvrpTables === 'function') renderCvrpTables();
        switchMainTab('tab-cvrp', null);
      } else if (model === 'vrptw') {
        State.vrptwConfig = cfg;
        if (typeof renderVrptwTables === 'function') renderVrptwTables();
        switchMainTab('tab-vrptw', null);
      } else if (model === 'pcarp') {
        State.pcarpConfig = cfg;
        if (typeof renderPcarpTables === 'function') renderPcarpTables();
        switchMainTab('tab-pcarp', null);
      } else if (model === 'carptw') {
        State.carptwConfig = cfg;
        if (typeof renderCarptwTables === 'function') renderCarptwTables();
        switchMainTab('tab-carptw', null);
      } else if (model === 'carpif') {
        State.carpifConfig = cfg;
        if (typeof renderCarpifTables === 'function') renderCarpifTables();
        switchMainTab('tab-carpif', null);
      } else if (model === 'dcarp') {
        State.dcarpConfig = cfg;
        if (typeof renderDcarpTables === 'function') renderDcarpTables();
        switchMainTab('tab-dcarp', null);
      } else if (model === 'ev_vrp' || model === 'intermediate') {
        State.evConfig = cfg;
        if (typeof renderEvTables === 'function') renderEvTables();
        switchMainTab('tab-intermediate', null);
      } else if (model === 'vrppd') {
        State.vrppdConfig = cfg;
        if (typeof renderVrppdTables === 'function') renderVrppdTables();
        switchMainTab('tab-vrppd', null);
      } else if (model === 'mdvrp') {
        State.mdvrpConfig = cfg;
        if (typeof renderMdvrpTables === 'function') renderMdvrpTables();
        switchMainTab('tab-mdvrp', null);
      }

      showToast(`✅ Sessione "${file.name}" ripristinata con successo! Modello ${model.toUpperCase()} pronto.`);
    } catch (err) {
      showToast('⚠️ File JSON non valido: ' + err.message);
    }
  };
  reader.readAsText(file);
}

// ==========================================
// NAVIGAZIONE & FILTRI SEZIONE PARTNER / AFFILIAZIONI
// ==========================================
function scrollToPartnerSection() {
  const sec = document.getElementById('partner-section');
  if (sec) {
    sec.style.display = 'block';
    sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function filterPartnerCards(category, btnEl) {
  if (btnEl && btnEl.parentElement) {
    btnEl.parentElement.querySelectorAll('.area-model-filter-btn').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');
  }

  const grid = document.getElementById('partnerCardsGrid');
  if (!grid) return;

  grid.querySelectorAll('.partner-card').forEach(card => {
    const pcat = card.getAttribute('data-pcat');
    if (category === 'all' || pcat === category) {
      card.style.display = 'flex';
    } else {
      card.style.display = 'none';
    }
  });
}

// Inizializza configurazione monetizzazione al caricamento
window.addEventListener('DOMContentLoaded', () => {
  loadMonetizationConfig();
  updateLandingArea3SessionUI();
});




// =========================================================================
// CARICAMENTO & IMPORTAZIONE FILE ESTERNI (EXCEL .XLSX/.XLS, CSV, TXT TABULATO)
// PER FLOTTA MEZZI E RETE STRADALE / DOMANDA UTENZE (CARP & MODELLI A NODI)
// =========================================================================

function normalizeKey(k) {
  return String(k || '')
    .trim()
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

function normalizeRowKeys(row) {
  const norm = {};
  for (const [key, val] of Object.entries(row)) {
    norm[normalizeKey(key)] = typeof val === 'string' ? val.trim() : val;
  }
  return norm;
}

function parseDelimitedText(text) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0 && !l.startsWith('#'));
  if (lines.length < 2) return [];

  const headerLine = lines[0];
  const tabs = (headerLine.match(/\t/g) || []).length;
  const semis = (headerLine.match(/;/g) || []).length;
  const commas = (headerLine.match(/,/g) || []).length;

  let delim = ',';
  if (tabs > semis && tabs > commas) delim = '\t';
  else if (semis >= commas && semis > 0) delim = ';';

  function splitRow(rowText, sep) {
    const res = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < rowText.length; i++) {
      const c = rowText[i];
      if (c === '"') {
        if (inQuotes && rowText[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (c === sep && !inQuotes) {
        res.push(cur.trim());
        cur = '';
      } else {
        cur += c;
      }
    }
    res.push(cur.trim());
    return res;
  }

  const headers = splitRow(headerLine, delim).map(h => normalizeKey(h));
  const rows = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = splitRow(lines[i], delim);
    if (cells.length === 0 || (cells.length === 1 && cells[0] === '')) continue;
    const rowObj = {};
    headers.forEach((h, idx) => {
      rowObj[h] = cells[idx] !== undefined ? cells[idx] : '';
    });
    rows.push(rowObj);
  }
  return rows;
}

async function parseUploadedFile(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();

  if ((ext === 'xlsx' || ext === 'xls') && typeof XLSX !== 'undefined') {
    const data = await file.arrayBuffer();
    const workbook = XLSX.read(data, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    const rawRows = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
    return rawRows.map(row => normalizeRowKeys(row));
  }

  const text = await file.text();
  return parseDelimitedText(text);
}

function triggerFleetFileImport() {
  const inp = document.getElementById('fileImportFleet');
  if (inp) {
    inp.value = '';
    inp.click();
  }
}

function triggerStreetsFileImport() {
  const inp = document.getElementById('fileImportStreets');
  if (inp) {
    inp.value = '';
    inp.click();
  }
}

function downloadFleetTemplate(format = 'csv') {
  const headers = [
    'nome', 'portata_kg', 'operatori', 'costo_autista_h', 'costo_mezzo_giorno',
    'costo_fisso', 'costo_km', 'batteria_kwh', 'costo_kwh', 'consumo_kwh_km',
    'deposito_base', 'categoria'
  ];
  const rows = [
    ['Compattatore_1', 4500, 1, 22.0, 40.0, 150.0, 1.20, '', '', '', '', 'Compattatore 2 assi 4.5t'],
    ['Compattatore_2', 6000, 2, 22.0, 50.0, 270.0, 1.35, '', '', '', '', 'Compattatore 3 assi pesante 6.0t'],
    ['Furgone_PatenteB_1', 1200, 1, 20.0, 30.0, 130.0, 0.95, '', '', '', '', 'Furgone compatto ZTL / centro'],
    ['Compattatore_EV_1', 3500, 1, 22.0, 60.0, 170.0, 0.80, 90, 0.38, 0.45, '', 'Compattatore 100% Elettrico 90kWh']
  ];

  if (format === 'xlsx' && typeof XLSX !== 'undefined') {
    const data = [headers, ...rows];
    const ws = XLSX.utils.aoa_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Flotta');
    XLSX.writeFile(wb, 'template_flotta_or_route.xlsx');
    showToast('📥 Template Flotta (.xlsx) scaricato con successo!');
    return;
  }

  let csvContent = '\uFEFF' + headers.join(';') + '\n';
  rows.forEach(r => {
    csvContent += r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';') + '\n';
  });

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'template_flotta_or_route.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('📥 Template Flotta (.csv) scaricato con successo!');
}

function downloadStreetsTemplate(format = 'csv') {
  const headers = [
    'numero_utenze', 'indirizzo', 'cap', 'comune', 'provincia', 'stato',
    'latitudine', 'longitudine', 'kg_di_carico', 'giorni', 'finestra_inizio', 'finestra_fine'
  ];
  const rows = [
    [42, 'Via XX Settembre 14', '31015', 'Conegliano', 'TV', 'Italia', 45.94523, 12.24156, 310, 'Lunedì, Giovedì', '06:00', '08:00'],
    [68, 'Corso Giuseppe Mazzini 15', '31015', 'Conegliano', 'TV', 'Italia', 45.94781, 12.24320, 480, 'Lunedì, Giovedì', '07:00', '09:30'],
    [25, 'Viale Brigata Bisagno 8', '31015', 'Conegliano', 'TV', 'Italia', 45.94310, 12.23940, 220, 'Martedì, Venerdì', '06:30', '10:00'],
    [54, 'Via Madonna di Loreto 3', '31015', 'Conegliano', 'TV', 'Italia', 45.94605, 12.23950, 390, 'Lunedì, Giovedì', '08:00', '11:00'],
    [18, 'Via Calpena 12', '31015', 'Conegliano', 'TV', 'Italia', 45.95110, 12.24820, 160, 'Mercoledì', '07:00', '12:00']
  ];

  if (format === 'xlsx' && typeof XLSX !== 'undefined') {
    const data = [headers, ...rows];
    const ws = XLSX.utils.aoa_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Rete_Utenze');
    XLSX.writeFile(wb, 'template_utenze_strade_or_route.xlsx');
    showToast('📥 Template Utenze & Vie (.xlsx) scaricato con successo!');
    return;
  }

  let csvContent = '\uFEFF' + headers.join(';') + '\n';
  rows.forEach(r => {
    csvContent += r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';') + '\n';
  });

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'template_utenze_strade_or_route.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('📥 Template Utenze & Vie (.csv) scaricato con successo!');
}

async function handleFleetFileImport(event) {
  const file = event.target?.files?.[0];
  if (!file) return;

  try {
    const rows = await parseUploadedFile(file);
    if (!rows || rows.length === 0) {
      showToast('⚠️ File vuoto o formato non valido. Verifica le intestazioni.');
      return;
    }

    const parsedVehicles = rows.map((r, idx) => {
      const name = r.nome || r.veicolo || r.name || r.vehicle || r.modello || r.tipologia || `Mezzo_${idx + 1}`;

      let capKg = 4500;
      if (r.portata_kg !== undefined && r.portata_kg !== '') {
        capKg = parseFloat(String(r.portata_kg).replace(',', '.'));
      } else if (r.portata !== undefined && r.portata !== '') {
        capKg = parseFloat(String(r.portata).replace(',', '.'));
      } else if (r.capacity_kg !== undefined && r.capacity_kg !== '') {
        capKg = parseFloat(String(r.capacity_kg).replace(',', '.'));
      } else if (r.capacity !== undefined && r.capacity !== '') {
        capKg = parseFloat(String(r.capacity).replace(',', '.'));
      } else if (r.portata_qt !== undefined && r.portata_qt !== '') {
        capKg = parseFloat(String(r.portata_qt).replace(',', '.')) * 100.0;
      }
      if (isNaN(capKg) || capKg <= 0) capKg = 4500;

      const crew = parseInt(r.operatori || r.equipaggio || r.crew_size || r.crew || r.num_operatori || 1) || 1;
      const dRate = parseFloat(String(r.costo_autista_h || r.autista_ora || r.driver_rate || r.costo_ora || 22.0).replace(',', '.')) || 22.0;
      const vDaily = parseFloat(String(r.costo_mezzo_giorno || r.mezzo_giorno || r.vehicle_daily || r.leasing_giorno || 40.0).replace(',', '.')) || 40.0;

      let fCost = null;
      if (r.costo_fisso !== undefined && r.costo_fisso !== '') {
        fCost = parseFloat(String(r.costo_fisso).replace(',', '.'));
      } else if (r.fixed_cost !== undefined && r.fixed_cost !== '') {
        fCost = parseFloat(String(r.fixed_cost).replace(',', '.'));
      }
      if (fCost === null || isNaN(fCost)) {
        fCost = (dRate * crew * 5.0) + vDaily;
      }

      const cKm = parseFloat(String(r.costo_km || r.costo_chilometrico || r.cost_per_km || 1.20).replace(',', '.')) || 1.20;
      const batt = parseFloat(String(r.batteria_kwh || r.battery_kwh || 60).replace(',', '.')) || 60;
      const kwhC = parseFloat(String(r.costo_kwh || r.kwh_cost || 0.38).replace(',', '.')) || 0.38;
      const kwhKm = parseFloat(String(r.consumo_kwh_km || r.kwh_per_km || 0.45).replace(',', '.')) || 0.45;
      const depot = r.deposito_base || r.home_depot || r.cantiere || '';
      const desc = r.descrizione || r.categoria || r.description || r.category || `Portata ${(capKg/100).toFixed(1)} qt, ${crew} op.`;

      return {
        name,
        capacity: capKg,
        capacity_kg: capKg,
        crew_size: crew,
        driver_rate: dRate,
        vehicle_daily: vDaily,
        fixed_cost: fCost,
        cost_per_km: cKm,
        battery_kwh: batt,
        kwh_cost: kwhC,
        kwh_per_km: kwhKm,
        home_depot: depot,
        description: desc,
        category: desc
      };
    });

    const activeTab = State.activeTab || 'tab-carp';

    // Aggiorna CARP
    if (!State.carpConfig) State.carpConfig = { streets: [], vehicles: [] };
    State.carpConfig.vehicles = parsedVehicles.map(v => ({
      name: v.name,
      capacity_kg: v.capacity_kg,
      crew_size: v.crew_size,
      driver_rate: v.driver_rate,
      vehicle_daily: v.vehicle_daily,
      fixed_cost: v.fixed_cost,
      cost_per_km: v.cost_per_km,
      description: v.description
    }));

    // Aggiorna anche gli altri modelli se attivi o presenti
    if (State.cvrpConfig) {
      State.cvrpConfig.vehicles = parsedVehicles.map(v => ({ name: v.name, capacity: v.capacity, fixed_cost: v.fixed_cost, cost_per_km: v.cost_per_km }));
    }
    if (State.vrptwConfig) {
      State.vrptwConfig.vehicles = parsedVehicles.map(v => ({ name: v.name, capacity: v.capacity, fixed_cost: v.fixed_cost, cost_per_km: v.cost_per_km }));
    }
    if (State.evConfig) {
      State.evConfig.vehicles = parsedVehicles.map(v => ({ name: v.name, capacity: v.capacity, battery_kwh: v.battery_kwh, fixed_cost: v.fixed_cost, kwh_cost: v.kwh_cost, kwh_per_km: v.kwh_per_km }));
    }
    if (State.vrppdConfig) {
      State.vrppdConfig.vehicles = parsedVehicles.map(v => ({ name: v.name, capacity: v.capacity, fixed_cost: v.fixed_cost, cost_per_km: v.cost_per_km, description: v.description }));
    }
    if (State.mdvrpConfig) {
      const firstDep = (State.mdvrpConfig.depots && State.mdvrpConfig.depots[0]) ? State.mdvrpConfig.depots[0].id : '';
      State.mdvrpConfig.vehicles = parsedVehicles.map(v => ({ name: v.name, home_depot: v.home_depot || firstDep, capacity: v.capacity, fixed_cost: v.fixed_cost, cost_per_km: v.cost_per_km }));
    }
    if (State.pcarpConfig) {
      State.pcarpConfig.vehicles = parsedVehicles.map(v => ({ name: v.name, capacity_kg: v.capacity_kg, fixed_cost: v.fixed_cost, cost_per_km: v.cost_per_km, description: v.description }));
    }
    if (State.carptwConfig) {
      State.carptwConfig.vehicles = parsedVehicles.map(v => ({ name: v.name, capacity_kg: v.capacity_kg, fixed_cost: v.fixed_cost, cost_per_km: v.cost_per_km, description: v.description }));
    }

    if (typeof wizardAnswers !== 'undefined' && wizardAnswers.fleetCategories) {
      wizardAnswers.fleetCategories = parsedVehicles.map(v => ({
        name: v.name,
        qty: 1,
        capacity: v.capacity_kg,
        driverRate: v.driver_rate,
        crewSize: v.crew_size,
        shiftHours: 7.0,
        vehicleDaily: v.vehicle_daily,
        costPerKm: v.cost_per_km,
        calculatedFixedCost: v.fixed_cost
      }));
      if (typeof renderWizardFleetTable === 'function') renderWizardFleetTable();
    }

    if (activeTab === 'tab-carp') {
      renderCarpTables();
    } else if (activeTab === 'tab-cvrp') {
      renderCvrpTables();
    } else if (activeTab === 'tab-vrptw') {
      renderVrptwTables();
    } else if (activeTab === 'tab-intermediate') {
      renderEvTables();
    } else if (activeTab === 'tab-vrppd') {
      renderVrppdTables();
    } else if (activeTab === 'tab-mdvrp') {
      renderMdvrpTables();
    } else if (activeTab === 'tab-pcarp') {
      renderPcarpTables();
    } else if (activeTab === 'tab-carptw') {
      renderCarptwTables();
    } else {
      renderCarpTables();
    }

    const totCap = parsedVehicles.reduce((acc, v) => acc + v.capacity_kg, 0);
    showToast(`🚛 Flotta caricata con successo: ${parsedVehicles.length} veicoli (Portata totale: ${(totCap/100).toFixed(1)} qt / ${totCap.toLocaleString()} kg)!`);
  } catch (err) {
    console.error('Errore import flotta:', err);
    showToast('❌ Errore durante la lettura del file flotta: ' + err.message);
  } finally {
    event.target.value = '';
  }
}

async function handleStreetsFileImport(event) {
  const file = event.target?.files?.[0];
  if (!file) return;

  try {
    const rows = await parseUploadedFile(file);
    if (!rows || rows.length === 0) {
      showToast('⚠️ File vuoto o privo di righe valide.');
      return;
    }

    const activeTab = State.activeTab || 'tab-carp';
    const isNodeModel = ['tab-cvrp', 'tab-vrptw', 'tab-intermediate', 'tab-vrppd', 'tab-mdvrp'].includes(activeTab);

    if (isNodeModel) {
      importRowsIntoNodeModel(rows, activeTab);
    } else {
      importRowsIntoCarpModel(rows, activeTab);
    }
  } catch (err) {
    console.error('Errore import strade:', err);
    showToast('❌ Errore durante l\'importazione delle tratte/utenze: ' + err.message);
  } finally {
    event.target.value = '';
  }
}

function importRowsIntoCarpModel(rows, activeTab) {
  if (!State.carpConfig) {
    State.carpConfig = {
      name: 'CARP Servizio Stradale',
      depot: { name: 'Sede / Deposito Aziendale', lat: 45.951391, lon: 12.312502, node_id: 0 },
      nodes: [],
      streets: [],
      vehicles: []
    };
  }

  const dep = State.carpConfig.depot || {};
  const depLat = parseFloat(dep.lat || 45.951391);
  const depLon = parseFloat(dep.lon || 12.312502);
  const depName = dep.name || 'Sede / Deposito Aziendale';

  const nodes = [{ id: 0, name: depName, lat: depLat, lon: depLon }];
  const streets = [];
  let totalKg = 0;
  let totalUtenze = 0;

  rows.forEach((r, idx) => {
    const indirizzo = r.indirizzo || r.via || r.street || r.address || r.denominazione || r.nome_via || r.name || `Tratta_${idx + 1}`;
    const utenze = parseInt(r.numero_utenze || r.utenze || r.civici || r.num_utenze || r.n_utenze || 1) || 1;
    const cap = r.cap || r.codice_postale || r.zip || '';
    const comune = r.comune || r.citta || r.city || '';
    const prov = r.provincia || r.prov || '';
    const stato = r.stato || r.paese || 'Italia';

    let lat = parseFloat(String(r.latitudine || r.lat || r.latitude || '').replace(',', '.'));
    let lon = parseFloat(String(r.longitudine || r.lon || r.lng || r.longitude || '').replace(',', '.'));

    if (isNaN(lat) || isNaN(lon)) {
      const angle = (idx / Math.max(1, rows.length)) * 2 * Math.PI;
      const radiusKm = 0.5 + (idx * 0.05);
      lat = depLat + (radiusKm / 111.0) * Math.sin(angle);
      lon = depLon + (radiusKm / (111.0 * Math.cos(depLat * Math.PI / 180))) * Math.cos(angle);
    }

    let demandKg = 0;
    if (r.kg_di_carico !== undefined && r.kg_di_carico !== '') demandKg = parseFloat(String(r.kg_di_carico).replace(',', '.'));
    else if (r.carico_kg !== undefined && r.carico_kg !== '') demandKg = parseFloat(String(r.carico_kg).replace(',', '.'));
    else if (r.demand_kg !== undefined && r.demand_kg !== '') demandKg = parseFloat(String(r.demand_kg).replace(',', '.'));
    else if (r.domanda_kg !== undefined && r.domanda_kg !== '') demandKg = parseFloat(String(r.domanda_kg).replace(',', '.'));
    else if (r.carico_qt !== undefined && r.carico_qt !== '') demandKg = parseFloat(String(r.carico_qt).replace(',', '.')) * 100.0;
    else if (r.domanda_qt !== undefined && r.domanda_qt !== '') demandKg = parseFloat(String(r.domanda_qt).replace(',', '.')) * 100.0;
    else if (r.kg !== undefined && r.kg !== '') demandKg = parseFloat(String(r.kg).replace(',', '.'));
    else if (r.carico !== undefined && r.carico !== '') demandKg = parseFloat(String(r.carico).replace(',', '.'));
    else demandKg = utenze * 8.5;
    if (isNaN(demandKg) || demandKg < 0) demandKg = 0;

    let u, v;
    if (r.da_nodo !== undefined && r.a_nodo !== undefined && r.da_nodo !== '' && r.a_nodo !== '') {
      u = parseInt(r.da_nodo);
      v = parseInt(r.a_nodo);
    } else if (r.u !== undefined && r.v !== undefined && r.u !== '' && r.v !== '') {
      u = parseInt(r.u);
      v = parseInt(r.v);
    } else {
      u = (idx * 2) + 1;
      v = (idx * 2) + 2;
    }

    const nodeNameU = `${indirizzo} (Inizio)`;
    const nodeNameV = `${indirizzo} (Fine)`;
    const latU = lat - 0.0004;
    const lonU = lon - 0.0004;
    const latV = lat + 0.0004;
    const lonV = lon + 0.0004;

    if (!nodes.find(n => n.id === u)) nodes.push({ id: u, name: nodeNameU, lat: latU, lon: lonU });
    if (!nodes.find(n => n.id === v)) nodes.push({ id: v, name: nodeNameV, lat: latV, lon: lonV });

    let lengthM = 150 + (utenze * 8);
    if (r.lunghezza_m !== undefined && r.lunghezza_m !== '') {
      lengthM = parseFloat(String(r.lunghezza_m).replace(',', '.')) || lengthM;
    } else if (r.lunghezza_km !== undefined && r.lunghezza_km !== '') {
      lengthM = (parseFloat(String(r.lunghezza_km).replace(',', '.')) || 0.2) * 1000.0;
    }
    const lengthKm = lengthM / 1000.0;
    const transitCost = Math.max(0.2, Math.round((lengthM / 100.0) * 10) / 10);
    const serviceCost = Math.max(0.3, Math.round(transitCost * 1.5 * 10) / 10);

    const desc = `${utenze} utenze servite | ${indirizzo}${cap ? ', ' + cap : ''} ${comune ? comune : ''} ${prov ? '(' + prov + ')' : ''}`;

    const streetObj = {
      id: `S${idx + 1}`,
      name: indirizzo,
      u: u,
      v: v,
      length_m: lengthM,
      length_km: lengthKm,
      transit_cost: transitCost,
      service_cost: serviceCost,
      demand_kg: demandKg,
      utenze: utenze,
      cap: cap,
      comune: comune,
      provincia: prov,
      stato: stato,
      lat1: latU,
      lon1: lonU,
      lat2: latV,
      lon2: lonV,
      geometry: [[latU, lonU], [latV, lonV]],
      description: desc,
      is_manual_overridden: true
    };

    if (r.giorni || r.giorno || r.days) {
      streetObj.days = String(r.giorni || r.giorno || r.days).split(',').map(d => d.trim());
    }
    if (r.finestra_inizio || r.ready_time) {
      streetObj.ready_time = String(r.finestra_inizio || r.ready_time).trim();
    }
    if (r.finestra_fine || r.due_time) {
      streetObj.due_time = String(r.finestra_fine || r.due_time).trim();
    }
    if (r.tempo_servizio || r.service_time) {
      streetObj.serv_min = parseInt(r.tempo_servizio || r.service_time) || 15;
    }

    streets.push(streetObj);
    totalKg += demandKg;
    totalUtenze += utenze;
  });

  if (streets.length > 0) {
    const firstStreet = streets[0];
    const r0DistKm = 1.2;
    streets.unshift({
      id: 'R0',
      name: 'Raccordo Cantiere Deposito (Tratto Iniziale)',
      u: 0,
      v: firstStreet.u,
      length_m: r0DistKm * 1000.0,
      length_km: r0DistKm,
      transit_cost: 1.2,
      service_cost: 1.2,
      demand_kg: 0.0,
      description: 'Tratto di collegamento tra Sede Cantiere e prima via di raccolta',
      geometry: [[depLat, depLon], [firstStreet.lat1, firstStreet.lon1]],
      is_raccordo: true
    });

    for (let i = 1; i < streets.length; i++) {
      const cur = streets[i];
      if (i > 1) {
        const prev = streets[i - 1];
        streets.push({
          id: `T_${prev.v}_${cur.u}`,
          name: `Transito ${prev.name} -> ${cur.name}`,
          u: prev.v,
          v: cur.u,
          length_m: 200.0,
          length_km: 0.2,
          transit_cost: 0.2,
          service_cost: 0.2,
          demand_kg: 0.0,
          is_transit_only: true,
          description: 'Collegamento di transito a vuoto (Deadheading)'
        });
      }
      streets.push({
        id: `T_${cur.v}_0`,
        name: `Ritorno a Deposito da ${cur.name}`,
        u: cur.v,
        v: 0,
        length_m: 1000.0,
        length_km: 1.0,
        transit_cost: 1.0,
        service_cost: 1.0,
        demand_kg: 0.0,
        is_transit_only: true,
        description: 'Tratta di rientro cantiere'
      });
    }
  }

  State.carpConfig.nodes = nodes;
  State.carpConfig.streets = streets;
  State.carpConfig.depot_node = 0;

  if (activeTab === 'tab-pcarp' && State.pcarpConfig) {
    State.pcarpConfig.streets = streets.filter(s => s.demand_kg > 0);
    renderPcarpTables();
  } else if (activeTab === 'tab-carptw' && State.carptwConfig) {
    State.carptwConfig.streets = streets.filter(s => s.demand_kg > 0);
    renderCarptwTables();
  } else {
    renderCarpTables();
    if (typeof renderCarpLeafletMap === 'function') {
      renderCarpLeafletMap(State.carpConfig, null);
    }
    if (typeof updateCarpFleetCapacitySummary === 'function') {
      updateCarpFleetCapacitySummary();
    }
  }

  try {
    fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(State.carpConfig)
    }).catch(() => {});
  } catch (_) {}

  const realStreetsCount = streets.filter(s => s.demand_kg > 0).length;
  showToast(`🛣️ Rete stradale importata: ${realStreetsCount} tratte viarie (${totalUtenze} utenze, ${(totalKg/100).toFixed(1)} qt / ${totalKg.toLocaleString()} kg rifiuti)!`);
}

function importRowsIntoNodeModel(rows, activeTab) {
  const modelKey = activeTab.replace('tab-', '');
  let configKey = modelKey + 'Config';
  if (activeTab === 'tab-intermediate') configKey = 'evConfig';

  if (!State[configKey]) {
    State[configKey] = {
      name: `Scenario ${modelKey.toUpperCase()}`,
      customers: [],
      vehicles: []
    };
  }

  const customers = rows.map((r, idx) => {
    const indirizzo = r.indirizzo || r.via || r.street || r.address || r.denominazione || `Cliente_${idx + 1}`;
    const utenze = parseInt(r.numero_utenze || r.utenze || r.civici || r.num_utenze || 1) || 1;
    const cap = r.cap || r.codice_postale || r.zip || '';
    const comune = r.comune || r.citta || r.city || '';
    const prov = r.provincia || r.prov || '';
    const stato = r.stato || r.paese || 'Italia';

    let lat = parseFloat(String(r.latitudine || r.lat || r.latitude || '').replace(',', '.'));
    let lon = parseFloat(String(r.longitudine || r.lon || r.lng || r.longitude || '').replace(',', '.'));
    if (isNaN(lat)) lat = 45.438 + (idx * 0.01);
    if (isNaN(lon)) lon = 10.690 + (idx * 0.01);

    let demand = 0;
    if (r.kg_di_carico !== undefined && r.kg_di_carico !== '') demand = parseFloat(String(r.kg_di_carico).replace(',', '.'));
    else if (r.carico_kg !== undefined && r.carico_kg !== '') demand = parseFloat(String(r.carico_kg).replace(',', '.'));
    else if (r.demand_kg !== undefined && r.demand_kg !== '') demand = parseFloat(String(r.demand_kg).replace(',', '.'));
    else if (r.demand !== undefined && r.demand !== '') demand = parseFloat(String(r.demand).replace(',', '.'));
    else if (r.carico_qt !== undefined && r.carico_qt !== '') demand = parseFloat(String(r.carico_qt).replace(',', '.')) * 100.0;
    else demand = utenze * 10;
    if (isNaN(demand) || demand <= 0) demand = 100;

    const rTime = parseInt(r.finestra_inizio || r.ready_time || 0) || 0;
    const dTime = parseInt(r.finestra_fine || r.due_time || 480) || 480;
    const sTime = parseInt(r.tempo_servizio || r.service_time || 15) || 15;

    return {
      id: idx + 1,
      name: `${indirizzo}${comune ? ' (' + comune + ')' : ''}`,
      address: indirizzo,
      cap,
      comune,
      provincia: prov,
      stato,
      lat,
      lon,
      demand,
      demand_kg: demand,
      utenze,
      ready_time: rTime,
      due_time: dTime,
      service_time: sTime
    };
  });

  State[configKey].customers = customers;

  if (activeTab === 'tab-cvrp') renderCvrpTables();
  else if (activeTab === 'tab-vrptw') renderVrptwTables();
  else if (activeTab === 'tab-intermediate') renderEvTables();
  else if (activeTab === 'tab-vrppd') renderVrppdTables();
  else if (activeTab === 'tab-mdvrp') renderMdvrpTables();

  const totDemand = customers.reduce((a, c) => a + c.demand, 0);
  showToast(`📦 Importati con successo ${customers.length} clienti/punti consegna (${totDemand.toLocaleString()} kg domanda totale)!`);
}

