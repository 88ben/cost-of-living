const App = {
    cities: [],
    nationalAverages: null,
    searchTerm: '',
    sortField: 'population',
    sortAsc: false,
    maxDisplayRows: 500,

    compareMode: false,
    activePane: 'left',
    cityLeft: null,
    cityRight: null,
    mapLeft: null,
    mapRight: null,

    async init() {
        this.mapLeft = createCityMap('map-left');
        this.bindEvents();
        await this.loadData();
    },

    bindEvents() {
        const searchInput = document.getElementById('city-search');
        const clearBtn = document.getElementById('clear-search');

        searchInput.addEventListener('input', () => {
            this.searchTerm = searchInput.value.trim().toLowerCase();
            clearBtn.style.display = this.searchTerm ? 'flex' : 'none';
            this.renderTable();
        });

        clearBtn.addEventListener('click', () => {
            searchInput.value = '';
            this.searchTerm = '';
            clearBtn.style.display = 'none';
            searchInput.focus();
            this.renderTable();
        });

        document.querySelectorAll('#city-table th[data-sort]').forEach(th => {
            th.addEventListener('click', () => {
                const field = th.dataset.sort;
                if (this.sortField === field) {
                    this.sortAsc = !this.sortAsc;
                } else {
                    this.sortField = field;
                    this.sortAsc = (field === 'city' || field === 'stateAbbr');
                }
                this.updateSortIndicators();
                this.renderTable();
            });
        });

        document.getElementById('sidebar-toggle').addEventListener('click', () => {
            document.getElementById('sidebar').classList.toggle('collapsed');
            setTimeout(() => {
                this.mapLeft.invalidateSize();
                if (this.mapRight) this.mapRight.invalidateSize();
            }, 350);
        });

        document.getElementById('compare-btn').addEventListener('click', () => this.enterCompareMode());
        document.getElementById('close-compare').addEventListener('click', () => this.exitCompareMode());

        document.getElementById('pane-left-head').addEventListener('click', () => this.setActivePane('left'));
        document.getElementById('pane-right-head').addEventListener('click', () => this.setActivePane('right'));
        document.getElementById('psel-left').addEventListener('click', () => this.setActivePane('left'));
        document.getElementById('psel-right').addEventListener('click', () => this.setActivePane('right'));
    },

    async loadData() {
        this.setLoadingState(true);
        try {
            const [cities, national] = await Promise.all([
                CensusAPI.fetchCities(),
                CensusAPI.fetchNationalAverages()
            ]);
            this.cities = cities;
            this.nationalAverages = national;

            const yearEl = document.getElementById('data-year');
            if (yearEl) yearEl.textContent = CensusAPI.usedYear || '2022';

            this.setLoadingState(false);
            this.updateSortIndicators();
            this.renderTable();
        } catch (err) {
            this.showError(err.message);
        }
    },

    setLoadingState(on) {
        document.getElementById('loading-overlay').style.display = on ? 'flex' : 'none';
        document.getElementById('table-loading').style.display = on ? 'block' : 'none';
        document.getElementById('table-container').style.display = on ? 'none' : 'block';
    },

    showError(msg) {
        document.getElementById('loading-overlay').style.display = 'none';
        document.getElementById('error-state').style.display = 'flex';
        document.getElementById('error-message').textContent = msg;
    },

    /* ── Compare mode ─────────────────────────────────── */

    enterCompareMode() {
        this.compareMode = true;
        this.activePane = 'right';

        const content = document.getElementById('content');
        content.classList.add('compare-mode');
        content.classList.remove('has-selection');
        document.body.classList.add('compare-active');

        this.syncPaneUI();
        this.renderTable();

        // Let the DOM reflow before creating the second map
        requestAnimationFrame(() => {
            this.mapRight = createCityMap('map-right');
            setTimeout(() => {
                this.mapLeft.invalidateSize();
                this.mapRight.invalidateSize();
            }, 150);
        });
    },

    exitCompareMode() {
        this.compareMode = false;
        this.activePane = 'left';
        this.cityRight = null;

        if (this.mapRight) {
            this.mapRight.destroy();
            this.mapRight = null;
        }

        // Reset right pane contents so Leaflet can re-init later
        document.getElementById('map-right').innerHTML = '';
        document.getElementById('metrics-right').innerHTML =
            '<div class="metrics-placeholder">' +
            '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.4">' +
            '<path d="M3 21V8l9-6 9 6v13H3z"/><path d="M9 21v-6h6v6"/></svg>' +
            '<p>Select a city to compare</p></div>';

        const content = document.getElementById('content');
        content.classList.remove('compare-mode');
        document.body.classList.remove('compare-active');
        if (this.cityLeft) content.classList.add('has-selection');

        setTimeout(() => this.mapLeft.invalidateSize(), 300);

        this.syncPaneUI();
        this.renderTable();
    },

    setActivePane(pane) {
        this.activePane = pane;
        this.syncPaneUI();
    },

    syncPaneUI() {
        const leftHead = document.getElementById('pane-left-head');
        const rightHead = document.getElementById('pane-right-head');
        leftHead.classList.toggle('active', this.activePane === 'left');
        rightHead.classList.toggle('active', this.activePane === 'right');

        const pselLeft = document.getElementById('psel-left');
        const pselRight = document.getElementById('psel-right');
        pselLeft.classList.toggle('active', this.activePane === 'left');
        pselRight.classList.toggle('active', this.activePane === 'right');

        const leftCity = this.cityLeft;
        const rightCity = this.cityRight;
        document.getElementById('pane-left-head-city').textContent =
            leftCity ? `${leftCity.city}, ${leftCity.stateAbbr}` : 'Select a city';
        document.getElementById('pane-right-head-city').textContent =
            rightCity ? `${rightCity.city}, ${rightCity.stateAbbr}` : 'Select a city';
        document.getElementById('psel-left-city').textContent =
            leftCity ? `${leftCity.city}, ${leftCity.stateAbbr}` : 'City A';
        document.getElementById('psel-right-city').textContent =
            rightCity ? `${rightCity.city}, ${rightCity.stateAbbr}` : 'City B';
    },

    /* ── Data helpers ─────────────────────────────────── */

    cityKey(c) { return c ? `${c.stateFips}-${c.placeFips}` : null; },

    getFilteredCities() {
        let list = this.cities;
        if (this.searchTerm) {
            list = list.filter(c =>
                c.city.toLowerCase().includes(this.searchTerm) ||
                c.state.toLowerCase().includes(this.searchTerm) ||
                c.stateAbbr.toLowerCase() === this.searchTerm ||
                `${c.city}, ${c.stateAbbr}`.toLowerCase().includes(this.searchTerm)
            );
        }
        list.sort((a, b) => {
            let va = a[this.sortField];
            let vb = b[this.sortField];
            if (typeof va === 'string') { va = va.toLowerCase(); vb = (vb || '').toLowerCase(); }
            if (va < vb) return this.sortAsc ? -1 : 1;
            if (va > vb) return this.sortAsc ? 1 : -1;
            return 0;
        });
        return list;
    },

    /* ── Table ────────────────────────────────────────── */

    renderTable() {
        const filtered = this.getFilteredCities();
        const displayed = filtered.slice(0, this.maxDisplayRows);
        const tbody = document.getElementById('city-tbody');
        const countEl = document.getElementById('table-count');

        let countText = `${filtered.length.toLocaleString()} cities`;
        if (this.searchTerm && filtered.length !== this.cities.length) {
            countText = `${filtered.length.toLocaleString()} of ${this.cities.length.toLocaleString()} cities`;
        }
        if (filtered.length > this.maxDisplayRows) {
            countText += ` (showing first ${this.maxDisplayRows})`;
        }
        countEl.textContent = countText;

        const keyL = this.cityKey(this.cityLeft);
        const keyR = this.cityKey(this.cityRight);

        const fragment = document.createDocumentFragment();
        for (const city of displayed) {
            const key = this.cityKey(city);
            const tr = document.createElement('tr');
            tr.dataset.id = key;

            if (this.compareMode) {
                if (key === keyL) tr.classList.add('sel-a');
                if (key === keyR) tr.classList.add('sel-b');
            } else {
                if (key === keyL) tr.classList.add('selected');
            }

            const dotHtml = this.compareMode
                ? (key === keyL ? '<span class="row-dot dot-a"></span>'
                    : key === keyR ? '<span class="row-dot dot-b"></span>' : '')
                : '';

            tr.innerHTML =
                `<td class="cell-city">${dotHtml}${city.city}</td>` +
                `<td class="cell-state">${city.stateAbbr}</td>` +
                `<td class="cell-pop">${city.population.toLocaleString()}</td>`;

            tr.addEventListener('click', () => this.selectCity(city));
            fragment.appendChild(tr);
        }
        tbody.innerHTML = '';
        tbody.appendChild(fragment);
    },

    updateSortIndicators() {
        document.querySelectorAll('#city-table th[data-sort]').forEach(th => {
            th.classList.remove('sort-asc', 'sort-desc');
            if (th.dataset.sort === this.sortField) {
                th.classList.add(this.sortAsc ? 'sort-asc' : 'sort-desc');
            }
        });
    },

    /* ── City selection ───────────────────────────────── */

    async selectCity(city) {
        const pane = this.compareMode ? this.activePane : 'left';

        if (pane === 'left') {
            this.cityLeft = city;
        } else {
            this.cityRight = city;
        }

        if (!this.compareMode) {
            document.getElementById('content').classList.add('has-selection');
        }

        this.syncPaneUI();
        this.renderTable();

        const panelId = pane === 'left' ? 'metrics-left' : 'metrics-right';
        this.renderMetrics(city, panelId);

        const mapInstance = pane === 'left' ? this.mapLeft : this.mapRight;
        if (mapInstance) {
            mapInstance.clearMarker();
            mapInstance.clearNotice();
        }

        try {
            let coords = await Geocoder.geocode(city.city, city.state);
            if (!coords) {
                coords = await Geocoder.geocode(city.cityFull, city.state);
            }

            const stillCurrent = pane === 'left'
                ? this.cityLeft === city
                : this.cityRight === city;

            if (!stillCurrent || !mapInstance) return;

            if (coords) {
                const popup = `<strong>${city.city}</strong>, ${city.stateAbbr}`;
                mapInstance.focusCity(coords.lat, coords.lng, popup);
            } else {
                mapInstance.showNotice('Map location not available for ' + city.city + ', ' + city.stateAbbr);
            }
        } catch (_) {
            if (mapInstance) {
                mapInstance.showNotice('Map location not available for ' + city.city + ', ' + city.stateAbbr);
            }
        }
    },

    /* ── Metrics rendering ────────────────────────────── */

    renderMetrics(city, panelId) {
        const panel = document.getElementById(panelId);
        const nat = this.nationalAverages;
        const costIndex = this.computeCostIndex(city);

        let tier, tierClass;
        if (costIndex < 80)       { tier = 'Very Affordable'; tierClass = 'tier-1'; }
        else if (costIndex < 95)  { tier = 'Affordable';      tierClass = 'tier-2'; }
        else if (costIndex < 105) { tier = 'Near Average';     tierClass = 'tier-3'; }
        else if (costIndex < 125) { tier = 'Above Average';    tierClass = 'tier-4'; }
        else                      { tier = 'Expensive';        tierClass = 'tier-5'; }

        const hvRatio = (city.medianHomeValue && city.medianIncome)
            ? (city.medianHomeValue / city.medianIncome).toFixed(1) : null;
        const natHvRatio = (nat.medianHomeValue && nat.medianIncome)
            ? (nat.medianHomeValue / nat.medianIncome).toFixed(1) : null;

        panel.innerHTML = `
            <div class="metrics-header">
                <div class="metrics-title">
                    <h2>${city.city}<span class="state-tag">, ${city.stateAbbr}</span></h2>
                    <p class="pop-line">Population ${city.population.toLocaleString()}</p>
                </div>
                <div class="cost-badge ${tierClass}">
                    <span class="cost-badge-num">${Math.round(costIndex)}</span>
                    <span class="cost-badge-label">${tier}</span>
                    <span class="cost-badge-base">100 = Nat'l Avg</span>
                </div>
            </div>
            <div class="metrics-grid">
                ${this.metricCard('Median Household Income', city.medianIncome, nat.medianIncome, 'income')}
                ${this.metricCard('Median Home Value', city.medianHomeValue, nat.medianHomeValue, 'cost')}
                ${this.metricCard('Median Monthly Rent', city.medianRent, nat.medianRent, 'cost')}
                ${this.metricCard('Monthly Owner Costs', city.monthlyOwnerCosts, nat.monthlyOwnerCosts, 'cost')}
                ${this.ratioCard('Rent Burden', city.rentBurden, nat.rentBurden, '%', 'Gross rent as percentage of income')}
                ${this.ratioCard('Price-to-Income', hvRatio, natHvRatio, 'x', 'Home value divided by annual income')}
            </div>
            <p class="metrics-source">Source: U.S. Census Bureau, ACS ${CensusAPI.usedYear || '2022'} 5-Year</p>
        `;
    },

    metricCard(label, value, natVal, kind) {
        if (value === null || value === undefined) {
            return '<div class="m-card"><div class="m-label">' + label + '</div><div class="m-val m-na">N/A</div></div>';
        }
        const pct = ((value - natVal) / natVal * 100);
        const good = kind === 'income' ? pct >= 0 : pct <= 0;
        const cls = Math.abs(pct) < 3 ? 'neutral' : good ? 'good' : 'bad';
        const sign = pct > 0 ? '+' : '';
        const barW = (Math.min(Math.max(value / natVal, 0), 2) / 2) * 100;

        return `
        <div class="m-card">
            <div class="m-label">${label}</div>
            <div class="m-val">${this.fmtCurrency(value)}</div>
            <div class="m-bar-track">
                <div class="m-bar-fill ${cls}" style="width:${barW}%"></div>
                <div class="m-bar-mid"></div>
            </div>
            <div class="m-cmp ${cls}">
                <span class="m-badge">${sign}${pct.toFixed(1)}%</span>
                vs national avg (${this.fmtCurrency(natVal)})
            </div>
        </div>`;
    },

    ratioCard(label, value, natVal, unit, desc) {
        if (value === null || value === undefined) {
            return '<div class="m-card"><div class="m-label">' + label + '</div><div class="m-val m-na">N/A</div></div>';
        }
        const nv = parseFloat(value), nn = parseFloat(natVal);
        const pct = nn ? ((nv - nn) / nn * 100) : 0;
        const good = pct <= 0;
        const cls = Math.abs(pct) < 3 ? 'neutral' : good ? 'good' : 'bad';
        const sign = pct > 0 ? '+' : '';

        return `
        <div class="m-card">
            <div class="m-label">${label}</div>
            <div class="m-val">${value}${unit}</div>
            <div class="m-desc">${desc}</div>
            <div class="m-cmp ${cls}">
                <span class="m-badge">${sign}${pct.toFixed(1)}%</span>
                vs national avg (${nn}${unit})
            </div>
        </div>`;
    },

    computeCostIndex(city) {
        const nat = this.nationalAverages;
        let sum = 0, w = 0;
        if (city.medianHomeValue && nat.medianHomeValue) { sum += (city.medianHomeValue / nat.medianHomeValue) * 35; w += 35; }
        if (city.medianRent && nat.medianRent) { sum += (city.medianRent / nat.medianRent) * 30; w += 30; }
        if (city.monthlyOwnerCosts && nat.monthlyOwnerCosts) { sum += (city.monthlyOwnerCosts / nat.monthlyOwnerCosts) * 20; w += 20; }
        if (city.medianIncome && nat.medianIncome) { sum += (nat.medianIncome / city.medianIncome) * 15; w += 15; }
        return w > 0 ? (sum / w) * 100 : 100;
    },

    fmtCurrency(v) {
        if (v == null || isNaN(v)) return 'N/A';
        return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(v);
    }
};

document.addEventListener('DOMContentLoaded', () => App.init());
