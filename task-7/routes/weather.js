// External API #1: Open-Meteo (free, no API key).
// Two upstream calls: city name → coordinates, then coordinates → forecast.

const express = require('express');
const { fetchJson } = require('../lib/http');
const { AppError, asyncHandler } = require('../lib/errors');

const router = express.Router();

const WEATHER_CODES = {
  0: ['Clear sky', '☀️'], 1: ['Mainly clear', '🌤'], 2: ['Partly cloudy', '⛅'], 3: ['Overcast', '☁️'],
  45: ['Fog', '🌫'], 48: ['Rime fog', '🌫'], 51: ['Light drizzle', '🌦'], 53: ['Drizzle', '🌦'], 55: ['Heavy drizzle', '🌧'],
  61: ['Light rain', '🌦'], 63: ['Rain', '🌧'], 65: ['Heavy rain', '🌧'], 71: ['Light snow', '🌨'], 73: ['Snow', '🌨'],
  75: ['Heavy snow', '❄️'], 80: ['Rain showers', '🌦'], 81: ['Rain showers', '🌧'], 82: ['Violent showers', '⛈'],
  95: ['Thunderstorm', '⛈'], 96: ['Thunderstorm with hail', '⛈'], 99: ['Thunderstorm with hail', '⛈'],
};
const describe = (code) => WEATHER_CODES[code] || ['Unknown', '🌡'];

router.get('/', asyncHandler(async (req, res) => {
  const city = String(req.query.city || '').trim();
  if (city.length < 2 || city.length > 80) throw new AppError(400, 'Query parameter "city" must be 2–80 characters.');

  const geo = await fetchJson(
    `https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name: city, count: 1, language: 'en', format: 'json' })}`,
    { service: 'Open-Meteo geocoding' }
  );
  const place = geo.body?.results?.[0];
  if (!place) throw new AppError(404, `No city called "${city}" was found.`);

  const params = new URLSearchParams({
    latitude: place.latitude,
    longitude: place.longitude,
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: 'auto',
    forecast_days: 5,
  });
  const { body: wx } = await fetchJson(`https://api.open-meteo.com/v1/forecast?${params}`, { service: 'Open-Meteo forecast' });

  const [summary, icon] = describe(wx.current.weather_code);
  res.json({
    place: { name: place.name, region: place.admin1, country: place.country, latitude: place.latitude, longitude: place.longitude, timezone: wx.timezone },
    current: {
      temperature: wx.current.temperature_2m,
      feelsLike: wx.current.apparent_temperature,
      humidity: wx.current.relative_humidity_2m,
      wind: wx.current.wind_speed_10m,
      summary,
      icon,
      units: { temperature: wx.current_units.temperature_2m, wind: wx.current_units.wind_speed_10m },
    },
    daily: wx.daily.time.map((date, i) => {
      const [s, ic] = describe(wx.daily.weather_code[i]);
      return { date, summary: s, icon: ic, max: wx.daily.temperature_2m_max[i], min: wx.daily.temperature_2m_min[i], rainChance: wx.daily.precipitation_probability_max[i] };
    }),
    source: 'open-meteo.com',
  });
}));

module.exports = router;
