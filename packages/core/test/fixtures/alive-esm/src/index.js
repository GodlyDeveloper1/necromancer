export const DEFAULT_UNIT = 'celsius';

/** Fetch current weather for a location from Open-Meteo. */
export async function fetchWeather(latitude, longitude) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Open-Meteo request failed: ${response.status}`);
  }
  return response.json();
}

export function formatTemperature(value, unit = DEFAULT_UNIT) {
  return unit === 'fahrenheit' ? `${Math.round((9 / 5) * value + 32)}°F` : `${Math.round(value)}°C`;
}
