// Station config defaults; empty fields in the settings form mean "use the default"
const DEFAULTS = {
  lightIp: "",
  serverUrl: "http://localhost:3000",
  brightness: 50,
  temperature: 213,
};

// A failed switch is tried again after this long
const RETRY_INTERVAL = 5000;
const HEARTBEAT_INTERVAL = 10000;

const usersNum = document.getElementById("users-num");
const usersLabel = document.getElementById("users-label");
const lightStatus = document.getElementById("light-status");
const message = document.getElementById("message");

let config = { ...DEFAULTS };
let stationId = null;
// Last state the light server confirmed; null until the first switch, so a
// (re)loaded station always sends the current state once
let lightOn = null;
// Why the last switch failed, shown to the station
let error = null;
let switching = false;
let lastAttempt = 0;

Edrys.onReady(() => {
  config = readConfig();

  // Stable across reloads (a station's username is its unique name), so the
  // server does not mistake the previous page load for a station that left
  stationId = Edrys.username + "-" + Edrys.class_id;

  sync();
  Edrys.onUpdate(sync);
  // retries a failed switch; presence changes arrive through onUpdate
  setInterval(sync, RETRY_INTERVAL);

  // Only the station talks to the light server; other roles just see a note
  if (Edrys.role === "station") {
    startHeartbeat();
  }
});

function readConfig() {
  const stationConfig = Edrys.module.stationConfig;
  const merged = { ...DEFAULTS };

  if (stationConfig && typeof stationConfig === "object") {
    for (const [key, value] of Object.entries(stationConfig)) {
      if (value !== "" && value !== null && value !== undefined) {
        merged[key] = value;
      }
    }
  }

  merged.lightIp = String(merged.lightIp).trim();
  merged.serverUrl = String(merged.serverUrl).trim().replace(/\/+$/, "");
  merged.brightness = Number(merged.brightness);
  merged.temperature = Number(merged.temperature);
  return merged;
}

// Users in this station's room, without the station itself
function countUsers() {
  const room = Edrys.liveUser.room;
  return Object.values(Edrys.liveClass.users).filter(
    (user) => user.room === room && user.role !== "station"
  ).length;
}

// Switch the light to match the room: on while anyone is in it
async function sync() {
  const count = countUsers();
  render(count);

  if (Edrys.role !== "station" || !config.lightIp || switching) {
    return;
  }

  const wanted = count > 0;
  if (wanted === lightOn && !error) {
    return;
  }
  if (error && Date.now() - lastAttempt < RETRY_INTERVAL) {
    return;
  }

  switching = true;
  lastAttempt = Date.now();
  try {
    const response = await fetch(`${config.serverUrl}/api/light`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        on: wanted ? 1 : 0,
        brightness: config.brightness,
        temperature: config.temperature,
        ip: config.lightIp,
      }),
    });
    if (!response.ok) {
      throw new Error(`it answered ${response.status}`);
    }
    lightOn = wanted;
    error = null;
    // tell the server at once, so it can turn the light off if the station goes away now
    sendHeartbeat();
  } catch (e) {
    error =
      `Could not switch the light: the light server at ${config.serverUrl} ` +
      `failed (${e.message}). Is it running on this machine and can it reach ${config.lightIp}?`;
    console.error(error);
  } finally {
    switching = false;
  }

  render(countUsers());
}

function render(count) {
  usersNum.textContent = count;
  usersLabel.textContent =
    count === 1 ? "user in this station" : "users in this station";

  if (Edrys.role !== "station") {
    showBadge("wait", "station only");
    showMessage("Only the station switches the light.");
  } else if (!config.lightIp) {
    showBadge("wait", "not configured");
    showMessage(
      "Set lightIp (the IP address of the Elgato light) in this module's station settings."
    );
  } else if (error) {
    showBadge("error", "error");
    showMessage(error, true);
  } else if (lightOn === null) {
    showBadge("wait", "switching…");
    showMessage("");
  } else {
    showBadge(lightOn ? "on" : "off", lightOn ? "on" : "off");
    showMessage("");
  }
}

// state: "on", "off", "wait" or "error"; a light that is off is the idle
// state, not an error
function showBadge(state, text) {
  lightStatus.className = "edrys-pill " + (state === "on" ? "ok" : state === "error" ? "error" : "");
  lightStatus.textContent = text;
}

function showMessage(text, isError = false) {
  message.textContent = text;
  message.hidden = !text;
  message.classList.toggle("error", isError);
}

// Send heartbeats to the server (to keep track of active stations)
function startHeartbeat() {
  sendHeartbeat();
  setInterval(sendHeartbeat, HEARTBEAT_INTERVAL);
}

async function sendHeartbeat() {
  if (!config.lightIp || !stationId) {
    return;
  }

  try {
    await fetch(`${config.serverUrl}/api/heartbeat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        stationId,
        lightIp: config.lightIp,
        lightState: lightOn === true,
      }),
    });
  } catch (e) {
    console.error("Failed to send heartbeat:", e);
  }
}
