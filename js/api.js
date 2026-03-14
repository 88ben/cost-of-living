const STATE_ABBR = {
    'Alabama': 'AL', 'Alaska': 'AK', 'Arizona': 'AZ', 'Arkansas': 'AR',
    'California': 'CA', 'Colorado': 'CO', 'Connecticut': 'CT', 'Delaware': 'DE',
    'District of Columbia': 'DC', 'Florida': 'FL', 'Georgia': 'GA', 'Hawaii': 'HI',
    'Idaho': 'ID', 'Illinois': 'IL', 'Indiana': 'IN', 'Iowa': 'IA',
    'Kansas': 'KS', 'Kentucky': 'KY', 'Louisiana': 'LA', 'Maine': 'ME',
    'Maryland': 'MD', 'Massachusetts': 'MA', 'Michigan': 'MI', 'Minnesota': 'MN',
    'Mississippi': 'MS', 'Missouri': 'MO', 'Montana': 'MT', 'Nebraska': 'NE',
    'Nevada': 'NV', 'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM',
    'New York': 'NY', 'North Carolina': 'NC', 'North Dakota': 'ND', 'Ohio': 'OH',
    'Oklahoma': 'OK', 'Oregon': 'OR', 'Pennsylvania': 'PA', 'Rhode Island': 'RI',
    'South Carolina': 'SC', 'South Dakota': 'SD', 'Tennessee': 'TN', 'Texas': 'TX',
    'Utah': 'UT', 'Vermont': 'VT', 'Virginia': 'VA', 'Washington': 'WA',
    'West Virginia': 'WV', 'Wisconsin': 'WI', 'Wyoming': 'WY', 'Puerto Rico': 'PR'
};

const CensusAPI = {
    BASE_URL: 'https://api.census.gov/data',
    DATASET: 'acs/acs5',
    YEARS: ['2023', '2022', '2021'],

    VARIABLES: [
        'NAME',
        'B01003_001E',
        'B19013_001E',
        'B25077_001E',
        'B25064_001E',
        'B25088_002E',
        'B25071_001E'
    ],

    usedYear: null,

    async fetchWithYearFallback(buildUrl) {
        for (const year of this.YEARS) {
            try {
                const url = buildUrl(year);
                const resp = await fetch(url);
                if (resp.ok) {
                    const data = await resp.json();
                    this.usedYear = year;
                    return data;
                }
            } catch (_) {
                continue;
            }
        }
        throw new Error(
            'Could not reach the Census Bureau API. Please check your connection and try again.'
        );
    },

    async fetchCities() {
        const vars = this.VARIABLES.join(',');
        const data = await this.fetchWithYearFallback(
            year => `${this.BASE_URL}/${year}/${this.DATASET}?get=${vars}&for=place:*&in=state:*`
        );
        return this.parseCities(data);
    },

    async fetchNationalAverages() {
        const vars = this.VARIABLES.slice(1).join(',');
        const data = await this.fetchWithYearFallback(
            year => `${this.BASE_URL}/${year}/${this.DATASET}?get=${vars}&for=us:*`
        );
        return this.parseNational(data);
    },

    parseCities(raw) {
        const headers = raw[0];
        const rows = raw.slice(1);
        const col = {};
        headers.forEach((h, i) => col[h] = i);

        const cities = [];

        for (const row of rows) {
            const fullName = row[col['NAME']];
            if (!fullName) continue;

            const parts = fullName.split(', ');
            if (parts.length < 2) continue;

            const cityRaw = parts[0];
            const stateName = parts.slice(1).join(', ');

            const city = cityRaw
                .replace(/ (city|town|village|borough|CDP|municipality|city and borough|unified government|metro government|consolidated government|metropolitan government|urban county)$/i, '')
                .replace(/ \(balance\)$/i, '');

            const population  = parseInt(row[col['B01003_001E']]) || 0;
            const medianIncome     = this.cleanNum(row[col['B19013_001E']]);
            const medianHomeValue  = this.cleanNum(row[col['B25077_001E']]);
            const medianRent       = this.cleanNum(row[col['B25064_001E']]);
            const monthlyOwnerCosts = this.cleanNum(row[col['B25088_002E']]);
            const rentBurden       = this.cleanNum(row[col['B25071_001E']]);

            if (population < 5000 || medianIncome === null || medianHomeValue === null) continue;

            cities.push({
                city,
                cityFull: cityRaw,
                state: stateName,
                stateAbbr: STATE_ABBR[stateName] || stateName,
                stateFips: row[col['state']],
                placeFips: row[col['place']],
                population,
                medianIncome,
                medianHomeValue,
                medianRent,
                monthlyOwnerCosts,
                rentBurden
            });
        }

        cities.sort((a, b) => b.population - a.population);
        return cities;
    },

    parseNational(raw) {
        const headers = raw[0];
        const vals = raw[1];
        const col = {};
        headers.forEach((h, i) => col[h] = i);

        return {
            medianIncome:       this.cleanNum(vals[col['B19013_001E']]),
            medianHomeValue:    this.cleanNum(vals[col['B25077_001E']]),
            medianRent:         this.cleanNum(vals[col['B25064_001E']]),
            monthlyOwnerCosts:  this.cleanNum(vals[col['B25088_002E']]),
            rentBurden:         this.cleanNum(vals[col['B25071_001E']])
        };
    },

    cleanNum(val) {
        const n = parseFloat(val);
        if (isNaN(n) || n <= 0 || n === -666666666) return null;
        return n;
    }
};

const Geocoder = {
    cache: new Map(),
    lastRequestTime: 0,

    async geocode(city, state) {
        const key = `${city}|${state}`;
        if (this.cache.has(key)) return this.cache.get(key);

        const now = Date.now();
        const wait = Math.max(0, 1100 - (now - this.lastRequestTime));
        if (wait > 0) await new Promise(r => setTimeout(r, wait));
        this.lastRequestTime = Date.now();

        const q = encodeURIComponent(`${city}, ${state}, United States`);
        const url = `https://nominatim.openstreetmap.org/search?q=${q}&format=json&limit=1&countrycodes=us`;

        const resp = await fetch(url);
        if (!resp.ok) return null;

        const results = await resp.json();
        if (!results.length) return null;

        const coords = {
            lat: parseFloat(results[0].lat),
            lng: parseFloat(results[0].lon)
        };
        this.cache.set(key, coords);
        return coords;
    }
};
