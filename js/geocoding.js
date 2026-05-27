const GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search";

export async function geocode(query, country) {
  const params = new URLSearchParams({
    name: query,
    count: "1",
    language: "en",
    format: "json",
  });
  if (country) params.set("countryCode", country);
  const url = `${GEOCODE_URL}?${params.toString()}`;
  const res = await fetch(url);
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
  if (!parts.length && loc.latitude != null) {
    return `${loc.latitude.toFixed(2)}, ${loc.longitude.toFixed(2)}`;
  }
  return parts.join(" ");
}
