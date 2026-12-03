// LocalStorage Keys
const STORAGE_KEYS = {
  SAVED_CITIES: "weathernow_saved_cities",
  LAST_CITY: "weathernow_last_city",
  UNIT: "weathernow_unit",
};

// Safe JSON storage helpers
function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error("Storage error:", err);
  }
}

// App State
let weatherData = null;
let currentLocationMeta = null; // { name, latitude, longitude }
let savedCities = readStorage(STORAGE_KEYS.SAVED_CITIES, []);
let currentUnit = readStorage(STORAGE_KEYS.UNIT, "C");

// DOM Elements
const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchBtn = document.getElementById("search-btn");
const locationBtn = document.getElementById("location-btn");
const savedCitiesSection = document.getElementById("saved-cities-section");
const savedChipsEl = document.getElementById("saved-chips");
const saveCityBtn = document.getElementById("save-city-btn");
const statusMessage = document.getElementById("status-message");
const currentCityEl = document.getElementById("current-city");
const currentConditionEl = document.getElementById("current-condition");
const currentEmojiEl = document.getElementById("current-emoji");
const currentTempEl = document.getElementById("current-temp");
const currentWindEl = document.getElementById("current-wind");
const currentHumidityEl = document.getElementById("current-humidity");
const hourlyChartEl = document.getElementById("hourly-chart");
const forecastRowEl = document.getElementById("forecast-row");
const unitToggleBtn = document.getElementById("unit-toggle");

// 1. Helper Functions
function toFahrenheit(celsius) {
  return Math.round((celsius * 9) / 5 + 32);
}

function formatTemp(celsius) {
  const value = currentUnit === "C" ? Math.round(celsius) : toFahrenheit(celsius);
  return `${value}°${currentUnit}`;
}

function getWeatherInfo(code) {
  if (code === 0) return { emoji: "☀️", text: "Clear Sky", theme: "sunny" };
  if (code >= 1 && code <= 3) return { emoji: "⛅", text: "Partly Cloudy", theme: "cloudy" };
  if (code === 45 || code === 48) return { emoji: "🌫️", text: "Foggy", theme: "cloudy" };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { emoji: "🌧️", text: "Rainy", theme: "rain" };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { emoji: "❄️", text: "Snow", theme: "snow" };
  }
  if (code >= 95 && code <= 99) return { emoji: "⛈️", text: "Thunderstorm", theme: "rain" };
  return { emoji: "🌤️", text: "Fair Weather", theme: "cloudy" };
}

function getWeatherEmoji(code) {
  return getWeatherInfo(code).emoji;
}

function formatDayName(dateString) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "short",
  });
}

function applyTheme(theme) {
  document.body.classList.remove("theme-sunny", "theme-cloudy", "theme-rain", "theme-snow");
  if (theme) document.body.classList.add(`theme-${theme}`);
}

function showStatus(msg, type = "error") {
  statusMessage.className = "status-message";
  if (!msg) {
    statusMessage.textContent = "";
    return;
  }
  statusMessage.textContent = msg;
  statusMessage.classList.add(type);
}

function setLoadingState(isLoading) {
  searchBtn.disabled = isLoading;
  locationBtn.disabled = isLoading;
  searchBtn.textContent = isLoading ? "Searching..." : "Search";
  if (isLoading) {
    showStatus("Loading live weather data...", "loading");
  }
}

// 2. Saved Cities Management
function isCitySaved(cityObj) {
  if (!cityObj) return false;
  return savedCities.some(
    (item) =>
      item.name.toLowerCase() === cityObj.name.toLowerCase() ||
      (Math.abs(item.latitude - cityObj.latitude) < 0.05 &&
        Math.abs(item.longitude - cityObj.longitude) < 0.05)
  );
}

function updateSaveButtonState() {
  if (!currentLocationMeta) return;
  const alreadySaved = isCitySaved(currentLocationMeta);
  saveCityBtn.textContent = alreadySaved ? "★ Saved" : "☆ Save City";
  saveCityBtn.classList.toggle("saved", alreadySaved);
}

function renderSavedCities() {
  if (savedCities.length === 0) {
    savedCitiesSection.classList.remove("has-items");
    savedChipsEl.innerHTML = "";
    updateSaveButtonState();
    return;
  }

  savedCitiesSection.classList.add("has-items");
  savedChipsEl.innerHTML = savedCities
    .map(
      (city, index) => `
      <div class="city-chip">
        <button
          type="button"
          class="chip-load-btn"
          data-index="${index}"
          aria-label="Load weather for ${city.name}"
        >
          ${city.name}
        </button>
        <button
          type="button"
          class="chip-remove-btn"
          data-remove-index="${index}"
          aria-label="Remove ${city.name} from saved cities"
        >
          ×
        </button>
      </div>
    `
    )
    .join("");

  updateSaveButtonState();
}

function saveCurrentCity() {
  if (!currentLocationMeta) return;
  if (isCitySaved(currentLocationMeta)) {
    showStatus(`${currentLocationMeta.name} is already in your saved cities.`, "error");
    return;
  }

  savedCities.push({ ...currentLocationMeta });
  writeStorage(STORAGE_KEYS.SAVED_CITIES, savedCities);
  showStatus("");
  renderSavedCities();
}

function removeSavedCity(index) {
  savedCities.splice(index, 1);
  writeStorage(STORAGE_KEYS.SAVED_CITIES, savedCities);
  renderSavedCities();
}

// 3. Open-Meteo API Functions
async function getCoordinates(city) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    city
  )}&count=1&language=en&format=json`;

  const response = await fetch(url);
  if (!response.ok) throw new Error("Failed to reach geocoding service.");

  const data = await response.json();
  if (!data.results || data.results.length === 0) return null;

  const place = data.results[0];
  const displayName = place.country_code
    ? `${place.name}, ${place.country_code}`
    : place.name;

  return {
    name: displayName,
    latitude: place.latitude,
    longitude: place.longitude,
  };
}

async function getWeather(lat, lon) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m&hourly=temperature_2m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_hours=24`;

  const response = await fetch(url);
  if (!response.ok) throw new Error("Failed to fetch weather forecast.");
  return response.json();
}

function mapApiToWeatherShape(displayName, apiData) {
  const info = getWeatherInfo(apiData.current.weather_code);

  // Sample every 3 hours across the next 24 hours (8 clean bars)
  const hourlyList = [];
  if (apiData.hourly && apiData.hourly.time) {
    for (let i = 0; i < Math.min(24, apiData.hourly.time.length); i += 3) {
      const hourLabel = new Date(apiData.hourly.time[i]).toLocaleTimeString("en-IN", {
        hour: "numeric",
        hour12: true,
      });
      hourlyList.push({
        time: hourLabel,
        tempC: apiData.hourly.temperature_2m[i],
      });
    }
  }

  const dailyList = apiData.daily.time.map((dateStr, index) => ({
    date: dateStr,
    weatherCode: apiData.daily.weather_code[index],
    maxC: apiData.daily.temperature_2m_max[index],
    minC: apiData.daily.temperature_2m_min[index],
  }));

  return {
    current: {
      city: displayName,
      tempC: apiData.current.temperature_2m,
      weatherCode: apiData.current.weather_code,
      conditionText: info.text,
      theme: info.theme,
      windKmh: Math.round(apiData.current.wind_speed_10m),
      humidity: apiData.current.relative_humidity_2m,
    },
    hourly: hourlyList,
    daily: dailyList,
  };
}

// 4. Render Functions
function renderCurrent(currentData) {
  currentCityEl.textContent = currentData.city;
  currentConditionEl.textContent = currentData.conditionText;
  currentEmojiEl.textContent = getWeatherEmoji(currentData.weatherCode);
  currentTempEl.textContent = formatTemp(currentData.tempC);
  currentWindEl.textContent = `${currentData.windKmh} km/h`;
  currentHumidityEl.textContent = `${currentData.humidity}%`;

  unitToggleBtn.textContent =
    currentUnit === "C" ? "Switch to °F" : "Switch to °C";

  applyTheme(currentData.theme);
  updateSaveButtonState();
}

function renderHourly(hourlyItems) {
  if (!hourlyItems || hourlyItems.length === 0) return;

  const temps = hourlyItems.map((h) => h.tempC);
  const minT = Math.min(...temps);
  const maxT = Math.max(...temps);
  const range = Math.max(maxT - minT, 1);

  hourlyChartEl.innerHTML = hourlyItems
    .map((item) => {
      // Scale bar height between 25% and 100%
      const heightPct = Math.round(((item.tempC - minT) / range) * 75 + 25);
      return `
        <div class="hour-col">
          <span class="hour-temp">${formatTemp(item.tempC)}</span>
          <div class="hour-bar-track">
            <div class="hour-bar-fill" style="height: ${heightPct}%"></div>
          </div>
          <span class="hour-time">${item.time}</span>
        </div>
      `;
    })
    .join("");
}

function renderForecast(days) {
  forecastRowEl.innerHTML = days
    .map(
      (day) => `
      <article class="forecast-card">
        <span class="forecast-day">${formatDayName(day.date)}</span>
        <span class="forecast-icon" aria-hidden="true">${getWeatherEmoji(
          day.weatherCode
        )}</span>
        <div class="forecast-temps">
          <span class="temp-max">${formatTemp(day.maxC)}</span>
          <span class="temp-min">${formatTemp(day.minC)}</span>
        </div>
      </article>
    `
    )
    .join("");
}

function renderDashboard() {
  if (!weatherData) return;
  renderCurrent(weatherData.current);
  renderHourly(weatherData.hourly);
  renderForecast(weatherData.daily);
}

// 5. Controllers
async function loadWeatherByCoords(locationObj) {
  setLoadingState(true);
  try {
    const rawWeather = await getWeather(locationObj.latitude, locationObj.longitude);
    currentLocationMeta = locationObj;
    weatherData = mapApiToWeatherShape(locationObj.name, rawWeather);
    writeStorage(STORAGE_KEYS.LAST_CITY, locationObj);
    showStatus("");
    renderDashboard();
  } catch (error) {
    console.error("Weather fetch error:", error);
    showStatus(
      "Network error: Unable to fetch live weather. Check your connection and try again.",
      "error"
    );
  } finally {
    setLoadingState(false);
  }
}

async function loadCityWeather(cityQuery) {
  setLoadingState(true);
  try {
    const location = await getCoordinates(cityQuery);
    if (!location) {
      showStatus(`City not found: "${cityQuery}". Please check the spelling.`, "error");
      return;
    }
    await loadWeatherByCoords(location);
  } catch (error) {
    console.error("Geocoding error:", error);
    showStatus("Network error: Unable to search for city right now.", "error");
  } finally {
    setLoadingState(false);
  }
}

// 6. Event Listeners
unitToggleBtn.addEventListener("click", () => {
  currentUnit = currentUnit === "C" ? "F" : "C";
  writeStorage(STORAGE_KEYS.UNIT, currentUnit);
  renderDashboard();
});

saveCityBtn.addEventListener("click", saveCurrentCity);

savedChipsEl.addEventListener("click", (event) => {
  const loadBtn = event.target.closest(".chip-load-btn");
  if (loadBtn) {
    const idx = Number(loadBtn.dataset.index);
    const chosen = savedCities[idx];
    if (chosen) loadWeatherByCoords(chosen);
    return;
  }

  const removeBtn = event.target.closest(".chip-remove-btn");
  if (removeBtn) {
    const idx = Number(removeBtn.dataset.removeIndex);
    removeSavedCity(idx);
  }
});

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const query = cityInput.value.trim();
  if (!query) {
    showStatus("Please enter a city name before searching.", "error");
    return;
  }
  loadCityWeather(query);
  cityInput.value = "";
});

locationBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    showStatus("Geolocation is not supported by your browser.", "error");
    return;
  }

  setLoadingState(true);
  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const { latitude, longitude } = position.coords;
      await loadWeatherByCoords({
        name: "My Current Location",
        latitude,
        longitude,
      });
    },
    () => {
      setLoadingState(false);
      showStatus("Location access denied. Please search for a city manually.", "error");
    }
  );
});

// 7. Initial Boot: Restore Saved Chips, Unit & Last City
renderSavedCities();
const lastSavedCity = readStorage(STORAGE_KEYS.LAST_CITY, null);
if (lastSavedCity && lastSavedCity.latitude && lastSavedCity.longitude) {
  loadWeatherByCoords(lastSavedCity);
} else {
  loadCityWeather("Madanapalle");
}