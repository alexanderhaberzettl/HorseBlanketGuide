const GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search";
const ZIPPO_URL = "https://api.zippopotam.us";

const POSTCODE_RE = /^\d{4,5}$/;

// Plausible countries to try when the selected country has no match,
// keyed by postcode length. Ordered roughly by likelihood for a European user.
const POSTCODE_FALLBACK_COUNTRIES = {
  4: ["AT", "CH", "BE", "NL", "DK", "HU", "NO", "LU"],
  5: ["DE", "FR", "IT", "ES", "US", "PL", "CZ", "SK"],
};

export async function geocode(query, country) {
  const q = query.trim();
  if (POSTCODE_RE.test(q)) {
    if (country) {
      try { return await zippoLookup(q, country); } catch {}
    }
    const fallbacks = (POSTCODE_FALLBACK_COUNTRIES[q.length] || [])
      .filter((c) => c !== country);
    for (const c of fallbacks) {
      try { return await zippoLookup(q, c); } catch {}
    }
  }
  return await openMeteoLookup(q, country);
}

async function zippoLookup(postcode, country) {
  const res = await fetch(`${ZIPPO_URL}/${country.toLowerCase()}/${encodeURIComponent(postcode)}`);
  if (!res.ok) throw new Error(`Postal code ${postcode} not found in ${country}.`);
  const data = await res.json();
  const place = data?.places?.[0];
  if (!place) throw new Error(`Postal code ${postcode} not found in ${country}.`);
  return {
    latitude: parseFloat(place.latitude),
    longitude: parseFloat(place.longitude),
    name: place["place name"] || null,
    admin1: place.state || null,
    country: (data["country abbreviation"] || country).toUpperCase(),
    postcode: data["post code"] || postcode,
  };
}

async function openMeteoLookup(query, country) {
  const params = new URLSearchParams({
    name: query,
    count: "1",
    language: "en",
    format: "json",
  });
  if (country) params.set("countryCode", country);
  const res = await fetch(`${GEOCODE_URL}?${params.toString()}`);
  if (!res.ok) throw new Error(`Geocoding failed (${res.status})`);
  const data = await res.json();
  const hit = data?.results?.[0];
  if (!hit) throw new Error("No location found for that query.");
  return {
    latitude: hit.latitude,
    longitude: hit.longitude,
    name: hit.name,
    admin1: hit.admin1,
    country: hit.country_code,
    postcode: hit.postcodes?.[0] ?? null,
  };
}

export async function reverseGeocode(latitude, longitude) {
  // Open-Meteo doesn't expose a true reverse geocoder; we approximate by
  // searching for the nearest place via a coarse name lookup using
  // the BigDataCloud free reverse endpoint (no key required, CORS-enabled).
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("reverse geocode failed");
    const data = await res.json();
    return {
      latitude,
      longitude,
      name: data.city || data.locality || data.principalSubdivision || null,
      admin1: data.principalSubdivision || null,
      country: data.countryCode || null,
      postcode: data.postcode || null,
    };
  } catch {
    return { latitude, longitude, name: null, admin1: null, country: null, postcode: null };
  }
}

export function getBrowserLocation() {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("Geolocation is not available in this browser."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      (err) => reject(new Error(err.message || "Could not get your location.")),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 }
    );
  });
}

export function formatLocation(loc) {
  if (!loc) return "Set location";
  const parts = [];
  if (loc.name) parts.push(loc.name);
  if (loc.postcode) parts.push(loc.postcode);
  if (loc.country) parts.push(`(${loc.country})`);
  if (!parts.length && loc.latitude != null) {
    return `${loc.latitude.toFixed(2)}, ${loc.longitude.toFixed(2)}`;
  }
  return parts.join(" ");
}
