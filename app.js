/* SkyFlow Application Controller - Asynchronous JS & RESTful APIs */

// Weather condition codes mapping (WMO weather interpretation codes)
const WEATHER_CODES = {
    0: { label: 'Clear Sky', icon: 'sun', theme: 'theme-sunny' },
    1: { label: 'Mainly Clear', icon: 'cloud-sun', theme: 'theme-sunny' },
    2: { label: 'Partly Cloudy', icon: 'cloud-sun', theme: 'theme-cloudy' },
    3: { label: 'Overcast', icon: 'cloud', theme: 'theme-cloudy' },
    45: { label: 'Fog', icon: 'align-justify', theme: 'theme-cloudy' },
    48: { label: 'Depositing Rime Fog', icon: 'align-justify', theme: 'theme-cloudy' },
    51: { label: 'Light Drizzle', icon: 'cloud-drizzle', theme: 'theme-rainy' },
    53: { label: 'Moderate Drizzle', icon: 'cloud-drizzle', theme: 'theme-rainy' },
    55: { label: 'Dense Drizzle', icon: 'cloud-drizzle', theme: 'theme-rainy' },
    56: { label: 'Light Freezing Drizzle', icon: 'snowflake', theme: 'theme-snowy' },
    57: { label: 'Dense Freezing Drizzle', icon: 'snowflake', theme: 'theme-snowy' },
    61: { label: 'Slight Rain', icon: 'cloud-drizzle', theme: 'theme-rainy' },
    63: { label: 'Moderate Rain', icon: 'cloud-rain', theme: 'theme-rainy' },
    65: { label: 'Heavy Rain', icon: 'cloud-rain', theme: 'theme-rainy' },
    66: { label: 'Light Freezing Rain', icon: 'cloud-snow', theme: 'theme-snowy' },
    67: { label: 'Heavy Freezing Rain', icon: 'cloud-snow', theme: 'theme-snowy' },
    71: { label: 'Slight Snow Fall', icon: 'snowflake', theme: 'theme-snowy' },
    73: { label: 'Moderate Snow Fall', icon: 'snowflake', theme: 'theme-snowy' },
    75: { label: 'Heavy Snow Fall', icon: 'snowflake', theme: 'theme-snowy' },
    77: { label: 'Snow Grains', icon: 'snowflake', theme: 'theme-snowy' },
    80: { label: 'Slight Rain Showers', icon: 'cloud-drizzle', theme: 'theme-rainy' },
    81: { label: 'Moderate Rain Showers', icon: 'cloud-rain', theme: 'theme-rainy' },
    82: { label: 'Violent Rain Showers', icon: 'cloud-rain', theme: 'theme-rainy' },
    85: { label: 'Slight Snow Showers', icon: 'cloud-snow', theme: 'theme-snowy' },
    86: { label: 'Heavy Snow Showers', icon: 'cloud-snow', theme: 'theme-snowy' },
    95: { label: 'Thunderstorm', icon: 'cloud-lightning', theme: 'theme-stormy' },
    96: { label: 'Thunderstorm with Hail', icon: 'cloud-lightning', theme: 'theme-stormy' },
    99: { label: 'Thunderstorm with Heavy Hail', icon: 'cloud-lightning', theme: 'theme-stormy' }
};

// Application State
const appState = {
    currentCity: "Paris",
    currentCountry: "FR",
    latitude: 48.8534,
    longitude: 2.3488,
    timezone: "Europe/Paris",
    units: "celsius", // 'celsius' or 'fahrenheit'
    weatherData: null,
    recentSearches: [],
    currentChartType: "temp", // 'temp' or 'wind'
    chartInstance: null,
    searchDebounceTimer: null,
    lastLoadParams: null // Used for retry action
};

// DOM Cache
const dom = {
    searchForm: document.getElementById('search-form'),
    searchInput: document.getElementById('search-input'),
    clearSearch: document.getElementById('clear-search'),
    searchSuggestions: document.getElementById('search-suggestions'),
    detectLocationBtn: document.getElementById('detect-location-btn'),
    unitToggleBtn: document.getElementById('unit-toggle-btn'),
    unitC: document.getElementById('unit-c'),
    unitF: document.getElementById('unit-f'),
    errorBanner: document.getElementById('error-banner'),
    errorMessage: document.getElementById('error-message'),
    errorRetryBtn: document.getElementById('error-retry-btn'),
    errorCloseBtn: document.getElementById('error-close-btn'),
    skeletonLoader: document.getElementById('skeleton-loader'),
    weatherDashboard: document.getElementById('weather-dashboard'),
    recentSearchesList: document.getElementById('recent-searches-list'),
    
    // Weather Card elements
    cityName: document.getElementById('city-name'),
    countryName: document.getElementById('country-name'),
    currentDateTime: document.getElementById('current-date-time'),
    currentWeatherIcon: document.getElementById('current-weather-icon'),
    currentTemp: document.getElementById('current-temp'),
    currentUnit: document.getElementById('current-unit'),
    weatherDesc: document.getElementById('weather-desc'),
    
    // Metrics elements
    metricFeelsLike: document.getElementById('metric-feels-like'),
    metricHumidity: document.getElementById('metric-humidity'),
    metricWindSpeed: document.getElementById('metric-wind-speed'),
    metricWindDir: document.getElementById('metric-wind-dir'),
    metricUv: document.getElementById('metric-uv'),
    metricUvLevel: document.getElementById('metric-uv-level'),
    metricPressure: document.getElementById('metric-pressure'),
    metricClouds: document.getElementById('metric-clouds'),
    windVaneIcon: document.getElementById('wind-vane-icon'),
    
    // Sub-forecast components
    hourlyCardsContainer: document.getElementById('hourly-cards-container'),
    dailyForecastList: document.getElementById('daily-forecast-list'),
    chartToggleTemp: document.getElementById('chart-toggle-temp'),
    chartToggleWind: document.getElementById('chart-toggle-wind')
};

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

function initApp() {
    // 1. Load Local Preference units and searches
    const storedUnits = localStorage.getItem('skyflow_units');
    if (storedUnits) {
        appState.units = storedUnits;
        updateUnitToggleUI();
    }
    
    const storedRecent = localStorage.getItem('skyflow_recent_searches');
    if (storedRecent) {
        appState.recentSearches = JSON.parse(storedRecent);
        renderRecentSearches();
    }
    
    // 2. Setup Events
    setupEventListeners();
    
    // 3. Auto Detect Location or load Default city
    detectUserLocation(true); // pass true for initial silent check
}

function setupEventListeners() {
    // Search form submission (fallback behavior)
    dom.searchForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const query = dom.searchInput.value.trim();
        if (query.length >= 2) {
            dom.searchSuggestions.classList.add('hidden');
            toggleLoader(true);
            const results = await fetchGeocoding(query);
            if (results && results.length > 0) {
                const firstResult = results[0];
                loadWeatherForCity(firstResult.latitude, firstResult.longitude, firstResult.name, firstResult.country_code || firstResult.country, firstResult.timezone);
            } else {
                toggleLoader(false);
                showError(`No cities matching "${query}" were found.`);
            }
        }
    });

    // Input autocomplete suggestions with debounce
    dom.searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim();
        
        if (query.length > 0) {
            dom.clearSearch.classList.remove('hidden');
        } else {
            dom.clearSearch.classList.add('hidden');
        }
        
        clearTimeout(appState.searchDebounceTimer);
        if (query.length < 2) {
            dom.searchSuggestions.classList.add('hidden');
            return;
        }

        appState.searchDebounceTimer = setTimeout(async () => {
            const results = await fetchGeocoding(query);
            renderSuggestions(results);
        }, 300);
    });

    // Clear search query
    dom.clearSearch.addEventListener('click', () => {
        dom.searchInput.value = '';
        dom.clearSearch.classList.add('hidden');
        dom.searchSuggestions.classList.add('hidden');
        dom.searchInput.focus();
    });

    // Close suggestions on clicking outside
    document.addEventListener('click', (e) => {
        if (!dom.searchForm.contains(e.target) && !dom.searchSuggestions.contains(e.target)) {
            dom.searchSuggestions.classList.add('hidden');
        }
    });

    // Detect Location
    dom.detectLocationBtn.addEventListener('click', () => {
        detectUserLocation(false);
    });

    // Unit toggle
    dom.unitToggleBtn.addEventListener('click', () => {
        appState.units = appState.units === 'celsius' ? 'fahrenheit' : 'celsius';
        localStorage.setItem('skyflow_units', appState.units);
        updateUnitToggleUI();
        if (appState.weatherData) {
            renderWeatherData();
        }
    });

    // Chart toggles
    dom.chartToggleTemp.addEventListener('click', () => {
        if (appState.currentChartType !== 'temp') {
            appState.currentChartType = 'temp';
            dom.chartToggleTemp.classList.add('active');
            dom.chartToggleWind.classList.remove('active');
            if (appState.weatherData) renderChart();
        }
    });

    dom.chartToggleWind.addEventListener('click', () => {
        if (appState.currentChartType !== 'wind') {
            appState.currentChartType = 'wind';
            dom.chartToggleWind.classList.add('active');
            dom.chartToggleTemp.classList.remove('active');
            if (appState.weatherData) renderChart();
        }
    });

    // Error Retry & Close
    dom.errorRetryBtn.addEventListener('click', () => {
        hideError();
        if (appState.lastLoadParams) {
            const { lat, lon, name, country, timezone } = appState.lastLoadParams;
            loadWeatherForCity(lat, lon, name, country, timezone);
        } else {
            detectUserLocation(false);
        }
    });

    dom.errorCloseBtn.addEventListener('click', hideError);
}

// ----------------------------------------------------
// Asynchronous API Integrations
// ----------------------------------------------------

// Fetch city coordinates from Open-Meteo Geocoding REST API
async function fetchGeocoding(query) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`;
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Geocoding server responded with ${response.status}`);
        }
        const data = await response.json();
        return data.results || [];
    } catch (err) {
        console.error("Geocoding fetch error:", err);
        showError("Unable to load city suggestions. Check your internet connection.");
        return [];
    }
}

// Fetch weather details from Open-Meteo Forecast REST API
async function fetchWeather(lat, lon, timezone) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m&hourly=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,sunrise,sunset,uv_index_max,precipitation_sum&timezone=${encodeURIComponent(timezone)}`;
    
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Weather server responded with status: ${response.status}`);
        }
        return await response.json();
    } catch (err) {
        console.error("Weather fetch error:", err);
        throw err;
    }
}

// Geocode coordinates back to city name using OSM Nominatim (Optional Fallback)
async function fetchReverseGeocoding(lat, lon) {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=en`;
    try {
        const response = await fetch(url, {
            headers: { 'User-Agent': 'SkyFlowWeatherDashboard/1.0' }
        });
        if (!response.ok) throw new Error("Reverse geocoding failed");
        const data = await response.json();
        const address = data.address || {};
        const name = address.city || address.town || address.village || address.suburb || "Local Coordinates";
        const country = address.country_code ? address.country_code.toUpperCase() : "";
        return { name, country };
    } catch (err) {
        console.error("Reverse geocoding error:", err);
        return { name: `${lat.toFixed(2)}, ${lon.toFixed(2)}`, country: "" };
    }
}

// ----------------------------------------------------
// UI Logic & Rendering
// ----------------------------------------------------

// Load all weather components for a specific coordinates profile
async function loadWeatherForCity(lat, lon, name, country, timezone) {
    // Save last load params for error retries
    appState.lastLoadParams = { lat, lon, name, country, timezone };
    
    hideError();
    toggleLoader(true);
    dom.searchInput.value = '';
    dom.clearSearch.classList.add('hidden');
    
    try {
        const weatherData = await fetchWeather(lat, lon, timezone || "auto");
        
        // Update state
        appState.latitude = lat;
        appState.longitude = lon;
        appState.currentCity = name;
        appState.currentCountry = country;
        appState.timezone = weatherData.timezone;
        appState.weatherData = weatherData;
        
        // Save searches & display
        renderWeatherData();
        saveRecentSearch(name, country, lat, lon, weatherData.current.temperature_2m);
    } catch (err) {
        showError("Failed to fetch weather data. Please retry.");
    } finally {
        toggleLoader(false);
    }
}

// Render dynamic elements to the page
function renderWeatherData() {
    const current = appState.weatherData.current;
    const daily = appState.weatherData.daily;
    const info = WEATHER_CODES[current.weather_code] || { label: 'Unknown', icon: 'help-circle', theme: 'theme-cloudy' };

    // Apply Weather Condition Background Theme to body
    document.body.className = ''; // Reset
    document.body.classList.add(info.theme);
    
    // Update core weather card details
    dom.cityName.innerText = appState.currentCity;
    dom.countryName.innerText = appState.currentCountry;
    dom.currentDateTime.innerText = getFormattedDateTime(appState.timezone);
    dom.weatherDesc.innerText = info.label;
    
    // Set Weather Icon
    dom.currentWeatherIcon.setAttribute('data-lucide', info.icon);
    
    // Set colors & floating animations depending on day/night
    if (current.is_day === 0) {
        dom.currentWeatherIcon.style.color = '#a5b4fc'; // Moon blue
        if (info.icon === 'sun') {
            dom.currentWeatherIcon.setAttribute('data-lucide', 'moon');
        } else if (info.icon === 'cloud-sun') {
            dom.currentWeatherIcon.setAttribute('data-lucide', 'cloud-moon');
        }
    } else {
        dom.currentWeatherIcon.style.color = 'var(--accent-yellow)'; // Sun gold
    }
    
    // Large temp display
    dom.currentTemp.innerText = formatTemp(current.temperature_2m);
    dom.currentUnit.innerText = appState.units === 'celsius' ? '°C' : '°F';
    
    // Core Metrics Panel
    dom.metricFeelsLike.innerText = formatTemp(current.apparent_temperature);
    document.querySelectorAll('.unit-temp').forEach(el => {
        el.innerText = appState.units === 'celsius' ? '°C' : '°F';
    });
    
    dom.metricHumidity.innerText = `${current.relative_humidity_2m}%`;
    dom.metricWindSpeed.innerText = formatWindSpeed(current.wind_speed_10m);
    dom.metricWindDir.innerText = `${getWindDirection(current.wind_direction_10m)} (${current.wind_direction_10m}°)`;
    
    // Animate wind icon rotation relative to wind angle
    dom.windVaneIcon.style.transform = `rotate(${current.wind_direction_10m}deg)`;
    
    // UV Index mapping from daily forecasts
    const uvIndex = Math.round(daily.uv_index_max[0]);
    dom.metricUv.innerText = uvIndex;
    
    const uvBadge = dom.metricUvLevel;
    uvBadge.className = 'metric-badge';
    if (uvIndex <= 2) {
        uvBadge.innerText = 'Low';
        uvBadge.classList.add('level-low');
    } else if (uvIndex <= 5) {
        uvBadge.innerText = 'Moderate';
        uvBadge.classList.add('level-mod');
    } else {
        uvBadge.innerText = 'High';
        uvBadge.classList.add('level-high');
    }
    
    dom.metricPressure.innerText = `${Math.round(current.pressure_msl)} hPa`;
    dom.metricClouds.innerText = `${current.cloud_cover}%`;
    
    // Render child lists and visualizations
    renderHourlyCards();
    renderDailyList();
    renderChart();
    
    // Reinitialize Lucide SVGs
    lucide.createIcons();
}

// Render dynamic hourly horizontal cards list
function renderHourlyCards() {
    dom.hourlyCardsContainer.innerHTML = '';
    
    const hourly = appState.weatherData.hourly;
    const now = new Date();
    
    // Find index of starting hour (current or next hour)
    const currentHourIndex = hourly.time.findIndex(t => {
        const d = new Date(t);
        return d.getTime() > now.getTime() - 60 * 60 * 1000;
    }) || 0;
    
    const sliceStart = currentHourIndex >= 0 ? currentHourIndex : 0;
    // Show next 12 hours inside card scroll
    const sliceEnd = sliceStart + 12;
    
    for (let i = sliceStart; i < sliceEnd && i < hourly.time.length; i++) {
        const timeVal = new Date(hourly.time[i]);
        const timeLabel = timeVal.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
        const temp = formatTemp(hourly.temperature_2m[i]);
        const codeInfo = WEATHER_CODES[hourly.weather_code[i]] || { icon: 'cloud' };
        
        const card = document.createElement('div');
        card.className = 'hourly-item glass-nested';
        card.innerHTML = `
            <span class="hourly-time">${timeLabel}</span>
            <i class="hourly-icon" data-lucide="${codeInfo.icon}"></i>
            <span class="hourly-temp">${temp}°</span>
        `;
        dom.hourlyCardsContainer.appendChild(card);
    }
}

// Render 7-day daily forecast table list
function renderDailyList() {
    dom.dailyForecastList.innerHTML = '';
    const daily = appState.weatherData.daily;
    
    // Render 7 days
    for (let i = 0; i < 7 && i < daily.time.length; i++) {
        const dateVal = new Date(daily.time[i]);
        
        // Formulate day name
        let dayName = dateVal.toLocaleDateString([], { weekday: 'long' });
        if (i === 0) dayName = 'Today';
        
        const maxTemp = formatTemp(daily.temperature_2m_max[i]);
        const minTemp = formatTemp(daily.temperature_2m_min[i]);
        const precSum = daily.precipitation_sum[i];
        
        const codeInfo = WEATHER_CODES[daily.weather_code[i]] || { icon: 'cloud' };
        
        const item = document.createElement('div');
        item.className = 'daily-item glass-nested';
        item.innerHTML = `
            <span class="daily-day">${dayName}</span>
            <div class="daily-icon-wrapper">
                <i class="daily-icon" data-lucide="${codeInfo.icon}"></i>
            </div>
            <span class="daily-pop">${precSum > 0.1 ? `<i data-lucide="droplets"></i> ${precSum.toFixed(1)}mm` : ''}</span>
            <div class="daily-temp-range">
                <span class="daily-temp-min">${minTemp}°</span>
                <span class="daily-temp-max">${maxTemp}°</span>
            </div>
        `;
        dom.dailyForecastList.appendChild(item);
    }
}

// Render Chart.js dynamic visualizations (Temp or Wind trends)
function renderChart() {
    const canvas = document.getElementById('hourly-chart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    // Destroy previous Chart instance if active
    if (appState.chartInstance) {
        appState.chartInstance.destroy();
    }
    
    const hourly = appState.weatherData.hourly;
    const now = new Date();
    
    const currentHourIndex = hourly.time.findIndex(t => {
        const d = new Date(t);
        return d.getTime() > now.getTime() - 60 * 60 * 1000;
    }) || 0;
    
    const sliceStart = currentHourIndex >= 0 ? currentHourIndex : 0;
    const sliceEnd = sliceStart + 24; // Show full 24h trend
    
    const timeSlice = hourly.time.slice(sliceStart, sliceEnd);
    const tempSlice = hourly.temperature_2m.slice(sliceStart, sliceEnd);
    const windSlice = hourly.wind_speed_10m.slice(sliceStart, sliceEnd);
    
    const labels = timeSlice.map(t => {
        const d = new Date(t);
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    });
    
    let datasetLabel = '';
    let datasetData = [];
    let borderColor = '';
    let backgroundColor = '';
    
    if (appState.currentChartType === 'temp') {
        datasetLabel = `Temperature (${appState.units === 'celsius' ? '°C' : '°F'})`;
        datasetData = tempSlice.map(t => formatTemp(t));
        borderColor = '#3b82f6';
        
        // Gradient background fill
        const gradient = ctx.createLinearGradient(0, 0, 0, 160);
        gradient.addColorStop(0, 'rgba(59, 130, 246, 0.45)');
        gradient.addColorStop(1, 'rgba(59, 130, 246, 0)');
        backgroundColor = gradient;
    } else {
        datasetLabel = `Wind Speed (${appState.units === 'celsius' ? 'km/h' : 'mph'})`;
        datasetData = windSlice.map(w => {
            if (appState.units === 'fahrenheit') {
                return Math.round(w * 0.621371);
            }
            return Math.round(w);
        });
        borderColor = '#8b5cf6';
        
        // Gradient background fill
        const gradient = ctx.createLinearGradient(0, 0, 0, 160);
        gradient.addColorStop(0, 'rgba(139, 92, 246, 0.45)');
        gradient.addColorStop(1, 'rgba(139, 92, 246, 0)');
        backgroundColor = gradient;
    }
    
    appState.chartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: datasetLabel,
                data: datasetData,
                borderColor: borderColor,
                backgroundColor: backgroundColor,
                borderWidth: 2.5,
                fill: true,
                tension: 0.4,
                pointBackgroundColor: borderColor,
                pointBorderColor: '#ffffff',
                pointHoverRadius: 6,
                pointRadius: 2.5,
                pointHoverBackgroundColor: '#ffffff',
                pointHoverBorderColor: borderColor,
                pointHoverBorderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    backgroundColor: 'rgba(17, 24, 39, 0.95)',
                    titleColor: '#f3f4f6',
                    bodyColor: '#f3f4f6',
                    borderColor: 'rgba(255, 255, 255, 0.1)',
                    borderWidth: 1,
                    padding: 10,
                    cornerRadius: 8,
                    displayColors: false
                }
            },
            scales: {
                x: {
                    grid: {
                        color: 'rgba(255, 255, 255, 0.04)',
                        borderColor: 'transparent'
                    },
                    ticks: {
                        color: '#9ca3af',
                        maxTicksLimit: 8,
                        font: {
                            family: 'Inter',
                            size: 10
                        }
                    }
                },
                y: {
                    grid: {
                        color: 'rgba(255, 255, 255, 0.04)',
                        borderColor: 'transparent'
                    },
                    ticks: {
                        color: '#9ca3af',
                        font: {
                            family: 'Inter',
                            size: 10
                        }
                    }
                }
            }
        }
    });
}

// Render search suggestions dropdown menu
function renderSuggestions(results) {
    dom.searchSuggestions.innerHTML = '';
    
    if (!results || results.length === 0) {
        dom.searchSuggestions.classList.add('hidden');
        return;
    }
    
    dom.searchSuggestions.classList.remove('hidden');
    
    results.forEach(res => {
        const item = document.createElement('div');
        item.className = 'suggestion-item';
        
        const stateStr = res.admin1 ? `, ${res.admin1}` : '';
        const regionText = `${stateStr}`;
        
        item.innerHTML = `
            <div>
                <span class="suggestion-name">${res.name}</span>
                <span class="suggestion-region">${regionText}</span>
            </div>
            <span class="suggestion-country">${res.country_code || ''}</span>
        `;
        
        item.addEventListener('click', () => {
            dom.searchSuggestions.classList.add('hidden');
            loadWeatherForCity(res.latitude, res.longitude, res.name, res.country_code || res.country, res.timezone);
        });
        
        dom.searchSuggestions.appendChild(item);
    });
}

// Render recent searches inside left sidebar menu
function renderRecentSearches() {
    dom.recentSearchesList.innerHTML = '';
    
    if (appState.recentSearches.length === 0) {
        dom.recentSearchesList.innerHTML = `<div class="no-recent-msg">No recent searches yet</div>`;
        return;
    }
    
    appState.recentSearches.forEach((item, index) => {
        const el = document.createElement('div');
        el.className = 'recent-item glass-nested';
        el.innerHTML = `
            <div class="recent-city-details">
                <span class="recent-city-name">${item.name}</span>
                <span class="recent-country">${item.country}</span>
            </div>
            <div style="display: flex; align-items: center; gap: 8px;">
                <span class="recent-temp-value">${formatTemp(item.temp)}°</span>
                <button class="recent-delete-btn" data-index="${index}" title="Remove search">
                    <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
                </button>
            </div>
        `;
        
        // Left click retrieves city weather
        el.addEventListener('click', (e) => {
            if (e.target.closest('.recent-delete-btn')) return; // Ignore if delete clicked
            loadWeatherForCity(item.lat, item.lon, item.name, item.country, item.timezone || "auto");
        });
        
        // Delete button deletes city search from local storage cache
        const deleteBtn = el.querySelector('.recent-delete-btn');
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            removeRecentSearch(index);
        });
        
        dom.recentSearchesList.appendChild(el);
    });
    
    // Update Lucide icons inside list
    lucide.createIcons();
}

// ----------------------------------------------------
// Helpers & Utilities
// ----------------------------------------------------

// Convert and format temperatures
function formatTemp(celsius) {
    if (appState.units === 'fahrenheit') {
        return Math.round((celsius * 9/5) + 32);
    }
    return Math.round(celsius);
}

// Convert and format wind speeds
function formatWindSpeed(kmh) {
    if (appState.units === 'fahrenheit') {
        return Math.round(kmh * 0.621371) + ' mph';
    }
    return Math.round(kmh) + ' km/h';
}

// Get wind direction cardinal label
function getWindDirection(deg) {
    const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    const index = Math.round(deg / 22.5) % 16;
    return directions[index];
}

// Get clean system formatted current time
function getFormattedDateTime(timeZone) {
    const options = { 
        weekday: 'long', 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: false
    };
    if (timeZone) {
        options.timeZone = timeZone;
    }
    try {
        return new Intl.DateTimeFormat('en-US', options).format(new Date());
    } catch (err) {
        // Fallback to local time if timezone lookup fails
        return new Intl.DateTimeFormat('en-US', {
            weekday: 'long', 
            hour: '2-digit', 
            minute: '2-digit',
            hour12: false
        }).format(new Date());
    }
}

// Save city to Recent Searches cache list
function saveRecentSearch(name, country, lat, lon, temp) {
    // Filter duplicates
    appState.recentSearches = appState.recentSearches.filter(
        item => !(item.name.toLowerCase() === name.toLowerCase() && item.country.toLowerCase() === country.toLowerCase())
    );
    
    // Insert new item at start
    appState.recentSearches.unshift({ name, country, lat, lon, temp, timezone: appState.timezone });
    
    // Bound searches size to 5
    if (appState.recentSearches.length > 5) {
        appState.recentSearches.pop();
    }
    
    localStorage.setItem('skyflow_recent_searches', JSON.stringify(appState.recentSearches));
    renderRecentSearches();
}

// Delete recent search item from cache list
function removeRecentSearch(index) {
    appState.recentSearches.splice(index, 1);
    localStorage.setItem('skyflow_recent_searches', JSON.stringify(appState.recentSearches));
    renderRecentSearches();
}

// Toggle loading skeleton animations
function toggleLoader(isLoading) {
    if (isLoading) {
        dom.skeletonLoader.classList.remove('hidden');
        dom.weatherDashboard.classList.add('hidden');
    } else {
        dom.skeletonLoader.classList.add('hidden');
        dom.weatherDashboard.classList.remove('hidden');
    }
}

// Update unit indicator toggle buttons
function updateUnitToggleUI() {
    if (appState.units === 'celsius') {
        dom.unitC.classList.add('active');
        dom.unitF.classList.remove('active');
    } else {
        dom.unitF.classList.add('active');
        dom.unitC.classList.remove('active');
    }
}

// Display error message banner
function showError(message) {
    dom.errorMessage.innerText = message;
    dom.errorBanner.classList.remove('hidden');
}

// Hide error message banner
function hideError() {
    dom.errorBanner.classList.add('hidden');
}

// Detect client device coordinates via HTML Geolocation API
function detectUserLocation(silentOnDeny = false) {
    if (!navigator.geolocation) {
        if (!silentOnDeny) showError("Geolocation is not supported by your browser.");
        // Fallback default
        loadWeatherForCity(48.8534, 2.3488, "Paris", "FR", "Europe/Paris");
        return;
    }

    toggleLoader(true);
    hideError();

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;
            
            // Convert coords to text address names using OpenStreetMap Nominatim reverse geocode
            const locationInfo = await fetchReverseGeocoding(lat, lon);
            loadWeatherForCity(lat, lon, locationInfo.name, locationInfo.country, "auto");
        },
        (error) => {
            console.warn("Geolocation permission error:", error);
            toggleLoader(false);
            
            // Check if user has cached previous searches
            if (appState.recentSearches.length > 0) {
                const lastSearch = appState.recentSearches[0];
                loadWeatherForCity(lastSearch.lat, lastSearch.lon, lastSearch.name, lastSearch.country, lastSearch.timezone);
            } else {
                // Default fallback to Paris
                loadWeatherForCity(48.8534, 2.3488, "Paris", "FR", "Europe/Paris");
            }
            
            if (!silentOnDeny && error.code === error.PERMISSION_DENIED) {
                showError("Location access denied. Displaying default/last search city instead.");
            }
        },
        { timeout: 8000 }
    );
}
