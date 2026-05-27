// Pure recommendation logic. No DOM access here so it can be tested in isolation.

const BLANKETS = {
  none:    { level: "none",    name: "No blanket",     fill: 0,   icon: "🐎" },
  sheet:   { level: "sheet",   name: "Rain sheet",      fill: 0,   icon: "🧥" },
  light:   { level: "light",   name: "Light blanket",   fill: 100, icon: "🧣" },
  medium:  { level: "medium",  name: "Medium blanket",  fill: 200, icon: "🧥" },
  heavy:   { level: "heavy",   name: "Heavy blanket",   fill: 300, icon: "🧥" },
  extreme: { level: "extreme", name: "Heavy + neck cover", fill: 400, icon: "🧥" },
};

function pickBaseBlanket(effLow, isClipped, wet, turnout) {
  if (effLow >= 15) return BLANKETS.none;
  if (effLow >= 10) return (turnout && wet) ? BLANKETS.sheet : BLANKETS.none;
  if (effLow >= 5)  return isClipped ? BLANKETS.light : (turnout && wet ? BLANKETS.sheet : BLANKETS.none);
  if (effLow >= 0)  return BLANKETS.light;
  if (effLow >= -5) return BLANKETS.medium;
  if (effLow >= -10) return BLANKETS.heavy;
  return BLANKETS.extreme;
}

export function recommendBlanket(weather, profile) {
  const { tempMin, tempMax, precipMm, windKmh } = weather;
  const { coat, age, breed, housing } = profile;
  const turnout = housing === "turnout";
  const isClipped = coat === "clipped";
  const wet = precipMm > 1;

  const reasoning = [];
  let effLow = tempMin;
  reasoning.push(`Day's low: ${tempMin.toFixed(1)} °C`);

  if (turnout && windKmh > 35) {
    effLow -= 5;
    reasoning.push(`Strong wind (${windKmh.toFixed(0)} km/h) outdoors: −5 °C wind chill`);
  } else if (turnout && windKmh > 20) {
    effLow -= 3;
    reasoning.push(`Breezy (${windKmh.toFixed(0)} km/h) outdoors: −3 °C wind chill`);
  }

  if (turnout && wet) {
    effLow -= 4;
    reasoning.push(`Rain (${precipMm.toFixed(1)} mm) outdoors: −4 °C (wet coat loses heat fast)`);
  }

  if (isClipped) {
    effLow -= 6;
    reasoning.push("Clipped coat: −6 °C (lost natural insulation)");
  }

  if (age === "senior" || age === "young") {
    effLow -= 2;
    reasoning.push(`${age === "senior" ? "Senior" : "Young"} horse: −2 °C tolerance`);
  }

  if (breed === "hardy") {
    effLow += 3;
    reasoning.push("Hardy breed: +3 °C cold tolerance");
  } else if (breed === "sensitive") {
    effLow -= 3;
    reasoning.push("Sensitive breed: −3 °C tolerance");
  }

  if (!turnout) {
    reasoning.push("Stabled: wind and rain ignored");
  }

  reasoning.push(`Effective low for blanket choice: ${effLow.toFixed(1)} °C`);

  const blanket = pickBaseBlanket(effLow, isClipped, wet, turnout);
  const waterproof = turnout && wet && blanket.level !== "none";

  const warnings = [];
  if (blanket.level !== "none" && blanket.level !== "sheet") {
    if (tempMax > 20) {
      warnings.push({
        level: "danger",
        text: `Daytime high is ${tempMax.toFixed(0)} °C — high overheating risk. Remove the blanket as soon as it warms up, and consider going lighter if you can't check on the horse midday.`,
      });
    } else if (tempMax > 15) {
      warnings.push({
        level: "warn",
        text: `Daytime high is ${tempMax.toFixed(0)} °C — plan to remove or lighten the blanket midday to avoid overheating.`,
      });
    }
  }

  if (
    blanket.level === "none" &&
    tempMin < -5 &&
    coat === "unclipped" &&
    breed === "hardy" &&
    turnout
  ) {
    warnings.push({
      level: "info",
      text: "Hardy unclipped horses generally tolerate this. Check for shivering, tucked tail, or huddling — add a blanket if you see any of those.",
    });
  }

  if (turnout && wet && blanket.level === "none") {
    warnings.push({
      level: "info",
      text: "Rain expected and your horse is outside without a blanket — make sure shelter is available.",
    });
  }

  const summary = buildSummary(blanket, waterproof, profile, weather);

  return {
    blanket,
    waterproof,
    effectiveLow: effLow,
    reasoning,
    warnings,
    summary,
  };
}

function buildSummary(blanket, waterproof, profile, weather) {
  const horse = [
    profile.coat,
    profile.age,
    profile.breed === "standard" ? "" : profile.breed,
    "horse",
  ].filter(Boolean).join(" ");
  if (blanket.level === "none") {
    return `Low of ${weather.tempMin.toFixed(0)} °C — your ${horse} is comfortable without a blanket today.`;
  }
  const wp = waterproof ? "waterproof " : "";
  return `Low of ${weather.tempMin.toFixed(0)} °C — your ${horse} needs a ${wp}${blanket.name.toLowerCase()}${blanket.fill ? ` (${blanket.fill}g)` : ""}.`;
}
