const express = require('express');
const fetch = require('node-fetch-commonjs');
const cors = require('cors');
const net = require('net');

const app = express();
const port = 3000;

// Pages allowed to call this server: the published module by default.
// Comma-separated list, or '*' for any origin (e.g. a self-hosted module).
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'https://edrys-labs.github.io')
  .split(',')
  .map((origin) => origin.trim());

app.use(cors({ origin: allowedOrigins.includes('*') ? '*' : allowedOrigins }));
app.use(express.json());

const getLightUrl = (ip) => `http://${ip}:9123/elgato/lights`;

// Only plain IP addresses, so the server cannot be used to reach other hosts or paths
const isLightIp = (ip) => typeof ip === 'string' && net.isIP(ip) !== 0;

const DEFAULT_BRIGHTNESS = 50;
const DEFAULT_TEMPERATURE = 213;

// Lights in use, keyed by light IP: which station drives it, its state and
// the station's last heartbeat. Keyed by light so a reloaded station (new
// stationId) replaces its old entry instead of leaving a stale one behind.
const activeLights = new Map();

function putLight(ip, { on, brightness, temperature }) {
  return fetch(getLightUrl(ip), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      lights: [{ on, brightness, temperature }],
      numberOfLights: 1
    })
  });
}

// Heartbeat endpoint to keep track of active stations
app.post('/api/heartbeat', (req, res) => {
  const { stationId, lightIp, lightState } = req.body;

  if (!stationId || !isLightIp(lightIp)) {
    return res.status(400).json({ error: 'Station ID and a light IP address are required' });
  }

  const light = activeLights.get(lightIp);
  if (!light || light.stationId !== stationId) {
    console.log(`${stationId} drives the light at ${lightIp}`);
  }

  // a new object, so the sweep can tell that a station took the light over
  activeLights.set(lightIp, {
    ...light,
    stationId,
    lightState: !!lightState,
    lastHeartbeat: Date.now()
  });

  res.json({ status: 'OK' });
});

// Endpoint to get the status of the light
app.get('/api/light', async (req, res) => {
  const { ip } = req.query;
  if (!isLightIp(ip)) {
    return res.status(400).json({ error: 'Light IP address is required' });
  }
  try {
    const response = await fetch(getLightUrl(ip));
    const data = await response.json();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch light status', message: error.message });
  }
});

// Endpoint to toggle the light
app.post('/api/light', async (req, res) => {
  const { on, ip } = req.body;
  const brightness = req.body.brightness ?? DEFAULT_BRIGHTNESS;
  const temperature = req.body.temperature ?? DEFAULT_TEMPERATURE;

  if (!isLightIp(ip)) {
    return res.status(400).json({ error: 'Light IP address is required' });
  }

  console.log(`Switching the light at ${ip} ${on ? 'on' : 'off'}`);

  try {
    const response = await putLight(ip, { on, brightness, temperature });
    if (!response.ok) {
      throw new Error(`the light answered ${response.status}`);
    }
    const data = await response.json();

    // A station's light: track the state right away, heartbeats only arrive every 10 seconds
    const light = activeLights.get(ip);
    if (light) {
      Object.assign(light, { lightState: !!on, brightness, temperature });
    }

    res.json(data);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update light', message: error.message });
  }
});

// Check for inactive stations every 10 seconds and turn off their lights
const HEARTBEAT_TIMEOUT = 15000; // 15 seconds timeout
setInterval(async () => {
  const now = Date.now();

  for (const [ip, light] of activeLights.entries()) {
    if (now - light.lastHeartbeat <= HEARTBEAT_TIMEOUT) {
      continue;
    }

    if (!light.lightState) {
      activeLights.delete(ip);
      continue;
    }

    console.log(`${light.stationId || 'The station'} is inactive, turning off the light at ${ip}`);

    try {
      const response = await putLight(ip, {
        on: 0,
        brightness: light.brightness ?? DEFAULT_BRIGHTNESS,
        temperature: light.temperature ?? DEFAULT_TEMPERATURE
      });
      if (!response.ok) {
        throw new Error(`the light answered ${response.status}`);
      }

      // Forget the light, unless a station took it over in the meantime
      if (activeLights.get(ip) === light) {
        activeLights.delete(ip);
      }

      console.log(`Turned off the light at ${ip}`);
    } catch (error) {
      // keep the entry, so the next check tries again
      console.error(`Failed to turn off the light at ${ip}:`, error.message);
    }
  }
}, 10000);


app.listen(port, () => {
  console.log(`Elgato Light Server running on http://localhost:${port}`);
  console.log(`Accepting requests from: ${allowedOrigins.join(', ')}`);
});
