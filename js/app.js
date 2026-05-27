import { loadLocation, saveLocation, loadProfile, saveProfile, DEFAULT_PROFILE } from "./storage.js";
import { geocode, reverseGeocode, getBrowserLocation, formatLocation } from "./geocoding.js";
import { fetchTodayForecast, describeWeather } from "./weather.js";
import { recommendBlanket } from "./blanket.js";

const state = {
  location: loadLocation(),
  profile: loadProfile(),
  weather: null,
};

// --- DOM refs ---
const els = {
  locationBtn: document.getElementById("location-btn"),
  locationLabel: document.getElementById("location-label"),
  profileBtn: document.getElementById("profile-btn"),
  profileLabel: document.getElementById("profile-label"),
  forecastCard: document.getElementById("forecast-card"),
  recCard: document.getElementById("recommendation-card"),
  warnings: document.getElementById("warnings"),
  locationDialog: document.getElementById("location-dialog"),
  locationForm: document.getElementById("location-form"),
  locationInput: document.getElementById("location-input"),
  countryInput: document.getElementById("country-input"),
  locationError: document.getElementById("location-error"),
  geoBtn: document.getElementById("geo-btn"),
  locationCancel: document.getElementById("location-cancel"),
  profileDialog: document.getElementById("profile-dialog"),
  profileForm: document.getElementById("profile-form"),
  profileCancel: document.getElementById("profile-cancel"),
};

// --- Event wiring ---
els.locationBtn.addEventListener("click", () => openLocationDialog());
els.locationCancel.addEventListener("click", () => els.locationDialog.close());
els.locationForm.addEventListener("submit", handleLocationSubmit);
els.geoBtn.addEventListener("click", handleUseMyLocation);

els.profileBtn.addEventListener("click", () => openProfileDialog());
els.profileCancel.addEventListener("click", () => els.profileDialog.close());
els.profileForm.addEventListener("submit", handleProfileSubmit);

// --- Initial render ---
renderProfileChip();
renderLocationChip();
if (state.location) {
  refreshForecast();
} else {
  openLocationDialog();
}

// --- Handlers ---
function openLocationDialog() {
  els.locationError.hidden = true;
  els.locationError.textContent = "";
  if (state.location?.postcode || state.location?.name) {
    els.locationInput.value = state.location.postcode || state.location.name || "";
  }
  if (state.location?.country) {
    els.countryInput.value = state.location.country;
  }
  els.locationDialog.showModal();
  setTimeout(() => els.locationInput.focus(), 50);
}

async function handleLocationSubmit(e) {
  e.preventDefault();
  const query = els.locationInput.value.trim();
  const country = els.countryInput.value || null;
  if (!query) return;
  setDialogLoading(els.locationForm, true);
  try {
    const loc = await geocode(query, country);
    state.location = loc;
    saveLocation(loc);
    els.locationDialog.close();
    renderLocationChip();
    await refreshForecast();
  } catch (err) {
    showLocationError(err.message);
  } finally {
    setDialogLoading(els.locationForm, false);
  }
}

async function handleUseMyLocation() {
  setDialogLoading(els.locationForm, true);
  els.locationError.hidden = true;
  try {
    const coords = await getBrowserLocation();
    const loc = await reverseGeocode(coords.latitude, coords.longitude);
    state.location = loc;
    saveLocation(loc);
    els.locationDialog.close();
    renderLocationChip();
    await refreshForecast();
  } catch (err) {
    showLocationError(err.message);
  } finally {
    setDialogLoading(els.locationForm, false);
  }
}

function openProfileDialog() {
  const p = state.profile || DEFAULT_PROFILE;
  for (const [key, value] of Object.entries(p)) {
    const radio = els.profileForm.querySelector(`input[name="${key}"][value="${value}"]`);
    if (radio) radio.checked = true;
  }
  els.profileDialog.showModal();
}

function handleProfileSubmit(e) {
  e.preventDefault();
  const formData = new FormData(els.profileForm);
  const profile = {
    coat: formData.get("coat") || DEFAULT_PROFILE.coat,
    age: formData.get("age") || DEFAULT_PROFILE.age,
    breed: formData.get("breed") || DEFAULT_PROFILE.breed,
    housing: formData.get("housing") || DEFAULT_PROFILE.housing,
  };
  state.profile = profile;
  saveProfile(profile);
  els.profileDialog.close();
  renderProfileChip();
  rerenderRecommendation();
}

// --- Data flow ---
async function refreshForecast() {
  if (!state.location) return;
  els.forecastCard.classList.add("loading");
  els.recCard.classList.add("loading");
  try {
    state.weather = await fetchTodayForecast(state.location.latitude, state.location.longitude);
    renderForecast();
    rerenderRecommendation();
  } catch (err) {
    els.forecastCard.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
    els.recCard.innerHTML = `<div class="card-empty">No recommendation — could not load weather.</div>`;
    els.warnings.innerHTML = "";
  } finally {
    els.forecastCard.classList.remove("loading");
    els.recCard.classList.remove("loading");
  }
}

function rerenderRecommendation() {
  if (!state.weather) return;
  const result = recommendBlanket(state.weather, state.profile);
  renderRecommendation(result);
  renderWarnings(result.warnings);
}

// --- Renderers ---
function renderLocationChip() {
  els.locationLabel.textContent = formatLocation(state.location);
}

function renderProfileChip() {
  const p = state.profile;
  els.profileLabel.textContent = `${cap(p.coat)} ${cap(p.age)}`;
}

function renderForecast() {
  const w = state.weather;
  const [condition, icon] = describeWeather(w.weatherCode);
  const dateLabel = new Date(w.date + "T00:00:00").toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
  els.forecastCard.innerHTML = `
    <div class="forecast-header">
      <div>
        <p class="forecast-date">${escapeHtml(dateLabel)}</p>
        <p class="forecast-place">${escapeHtml(formatLocation(state.location))}</p>
      </div>
      <div class="forecast-icon" aria-hidden="true">${icon}</div>
    </div>
    <p class="forecast-condition">${escapeHtml(condition)}</p>
    <div class="forecast-stats">
      <div class="stat">
        <div class="stat-label">High</div>
        <div class="stat-value">${w.tempMax.toFixed(0)}°C</div>
      </div>
      <div class="stat">
        <div class="stat-label">Low</div>
        <div class="stat-value">${w.tempMin.toFixed(0)}°C</div>
      </div>
      <div class="stat">
        <div class="stat-label">Rain</div>
        <div class="stat-value">${w.precipMm.toFixed(1)} mm</div>
      </div>
      <div class="stat">
        <div class="stat-label">Wind max</div>
        <div class="stat-value">${w.windKmh.toFixed(0)} km/h</div>
      </div>
    </div>
  `;
}

function renderRecommendation(result) {
  const { blanket, waterproof, reasoning, summary } = result;
  els.recCard.dataset.level = blanket.level;
  const wpBadge = waterproof ? `<span class="badge">Waterproof</span>` : "";
  const fillText = blanket.fill ? `<span class="rec-fill">${blanket.fill}g fill</span>` : "";
  els.recCard.innerHTML = `
    <div class="rec-header">
      <div class="rec-icon" aria-hidden="true">${blanket.icon}</div>
      <div>
        <h2 class="rec-title">${escapeHtml(blanket.name)}</h2>
        ${fillText}
        <div class="rec-badges">${wpBadge}</div>
      </div>
    </div>
    <p class="rec-summary">${escapeHtml(summary)}</p>
    <details class="rec-details">
      <summary>Why?</summary>
      <ul>
        ${reasoning.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}
      </ul>
    </details>
  `;
}

function renderWarnings(warnings) {
  if (!warnings.length) {
    els.warnings.innerHTML = "";
    return;
  }
  els.warnings.innerHTML = warnings
    .map((w) => `<div class="warning ${w.level}">${escapeHtml(w.text)}</div>`)
    .join("");
}

// --- Helpers ---
function setDialogLoading(form, loading) {
  form.classList.toggle("loading", loading);
}

function showLocationError(msg) {
  els.locationError.textContent = msg;
  els.locationError.hidden = false;
}

function cap(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : "";
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}
