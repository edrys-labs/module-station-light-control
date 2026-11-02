# Station Light Control

An Edrys module that switches an Elgato light in a station on while users are in it. When the first user enters the
station's room the light goes on, and when the last one leaves it goes off. If the station window is closed while the
light is on, the light server switches it off after about 15–25 seconds.

![The station's view: the light is on, one user in the station](screenshot.png)

To add the module to your Edrys class, import the following URL:

```
https://edrys-labs.github.io/module-station-light-control/index.html
```

## How It Works

The system consists of two parts:

1. **The module** runs in the station window. It counts the users in the station's room (the station itself is not
   counted) and asks the light server to switch the light when that changes.
2. **The light server** is a small Node.js server that runs **on the station's machine** (the module calls
   `localhost`) and talks to the Elgato light over the local network.

The station shows the light state (`on`, `off`, `error`, `not configured`) and, when something is wrong, what to
fix. A failed switch is retried every 5 seconds, so the light catches up once the server is reachable again.

The module is meant for the station only (`show-in`: `station, station-only`). If a teacher shows it to other roles
as well, they only see the user count; only the station talks to the light server.

The module follows the classroom's light or dark theme (the operating system's when opened on its own).

## Setup

### Light Server

Run the server with Docker on the station's machine:

```
docker run --init -p 127.0.0.1:3000:3000 edryslabs/station-lights-server
```

or, from a checkout of this repository, `docker compose up -d`.

`127.0.0.1:` keeps the server reachable from this machine only. Environment variables:

| Variable          | Default                       | Meaning                                                            |
| ----------------- | ----------------------------- | ------------------------------------------------------------------ |
| `ALLOWED_ORIGINS` | `https://edrys-labs.github.io` | Comma-separated origins of the pages that may call the server. Set it when the module is served from elsewhere (self-hosted, local development), or `*` for any. |

Example for a module served locally: `docker run --init -p 127.0.0.1:3000:3000 -e ALLOWED_ORIGINS=http://localhost:8080 edryslabs/station-lights-server`

Without Docker: `cd station-lights-server && npm ci && npm start` (Node.js 22).

### Module Configuration

1. Add the module to your Edrys class. It is shown in stations only.
2. In the module's **station settings**, configure:

| Field         | Default                 | Meaning                                                    |
| ------------- | ----------------------- | ---------------------------------------------------------- |
| `lightIp`     | (required)              | IP address of the Elgato light, e.g. `192.168.1.100`       |
| `serverUrl`   | `http://localhost:3000` | The light server on the station's machine                  |
| `brightness`  | `50`                    | Brightness when on, 0–100                                  |
| `temperature` | `213`                   | Colour temperature in Elgato units, 143 (cold) – 344 (warm) |

Empty fields use the default. For example:

```json
{ "lightIp": "192.168.1.100", "brightness": 70 }
```

### Requirements

- An Elgato Key Light (or another light with the same local API on port 9123), on the same network as the station's
  machine.
- A current browser for the station. The module is loaded from a public website and calls the server on
  `localhost`, which Chrome, Edge and Firefox allow (Chrome may ask once for permission to access devices on the
  local network; allow it).


## API Endpoints

The light server provides these endpoints. `ip` / `lightIp` must be an IP address.

- `GET /api/light?ip={light-ip}`: get the current light status.
- `POST /api/light`: switch the light:
  ```json
  {
    "on": 1,              // 1 for on, 0 for off
    "brightness": 50,     // 0-100
    "temperature": 213,   // colour temperature
    "ip": "192.168.1.100" // light IP address (lightIp)
  }
  ```
- `POST /api/heartbeat`: sent by the station every 10 seconds and after every switch. If a light is on and its
  station sends no heartbeat for 15 seconds (the window was closed), the server switches the light off:
  ```json
  {
    "stationId": "Station abc123-<class id>", // the station's name and class, stable across reloads
    "lightIp": "192.168.1.100",               // light IP address
    "lightState": true                        // whether the light is on
  }
  ```

## License

[MIT](LICENSE) © edrys-labs
