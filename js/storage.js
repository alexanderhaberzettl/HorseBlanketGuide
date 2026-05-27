const KEY_LOCATION = "hbg.location.v1";
const KEY_PROFILE = "hbg.profile.v1";

export const DEFAULT_PROFILE = {
  coat: "unclipped",
  age: "adult",
  breed: "standard",
  housing: "turnout",
};

export function loadLocation() {
  try {
    const raw = localStorage.getItem(KEY_LOCATION);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveLocation(loc) {
  localStorage.setItem(KEY_LOCATION, JSON.stringify(loc));
}

export function loadProfile() {
  try {
    const raw = localStorage.getItem(KEY_PROFILE);
    if (!raw) return { ...DEFAULT_PROFILE };
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function saveProfile(profile) {
  localStorage.setItem(KEY_PROFILE, JSON.stringify(profile));
}
