# RELink Pico 2 W Reference Lab

[日本語版](README.ja.md)

This repository is a minimal L1 reference lab that connects a Raspberry Pi Pico 2 W as a physical entity with the existing RELink Resolver, AR-XML Core 0.1 Draft 5, RELink Web Runtime 0.3.0, Apache + PHP + SQLite, and Pico MicroPython.

This lab is not a replacement for `relink-web-runtime`, `relink-resolver`, or `relink-testbed`. It reuses the existing Apache + PHP + SQLite implementation as a separate Resolver service and provides the AR-XML fixture, Web UI, Capability API, and device command store.

This version also includes an opt-in, read-only [Resolver L2 preview](docs/l2-preview.md) at `/l2.html`. It uses Resolver `v0.1.0-alpha.1` and the verified Web Runtime `v0.3.0` release asset. The Pico page remains on L1/Draft 5.

## What this lab validates

- The Resolver Core 0.1 L1 path.
- UUID → `303 See Other` → AR-XML resolution by the existing Resolver.
- Resolver-mediated loading with Web Runtime 0.3.0.
- Native Draft 5 parsing, validation, shared Interface, and InterfaceUse routing.
- Exact-versioned Contract/Profile fixtures and separate Profile Claim/conformance display.
- Relative HTTP route resolution based on the final AR-XML URL.
- Explicit HTTP Capability invocation.
- A physical output: the Pico onboard LED.
- A physical input: the RP2350 internal temperature reading.

The L2 preview verifies signed Resolver data only against independent, operator-supplied trust settings. Without them it shows `UNVERIFIED` without contacting the Resolver. It does not fetch AR-XML, authorize or invoke a Capability, or establish L2 conformance. Public deployment and real-browser acceptance are separate from this release.

This lab does not claim production authorization or security, complete RELink or AR-XML conformance, automatic Runtime execution, or accurate room-temperature measurement.

## Architecture

```text
[Discovery / Description]
QR / Anchor
  ↓
existing relink-resolver (Apache + PHP + SQLite)
  ↓ 303
Lab AR-XML (Apache static file: public/arxml/pico2w.arxml)
  ↓
Browser + RELink Web Runtime 0.3.0
  ↓ exact semantic identifiers
Local Contract/Profile definition fixtures

[Execution]
Human → Web App → RuntimeCapability.invoke()
  → Lab Capability API (PHP)
  → SQLite command store / correlation
  ⇅ outbound-only HTTPS polling
Pico 2 W (MicroPython)
```

The boundaries are intentional:

```text
Entity      ≠ Location
Capability  ≠ Interface
Entity Resolution ≠ Semantic Definition Resolution
Profile Claim ≠ Profile Conformance
Description ≠ Execution
Resolution  ≠ Authentication
```

The Resolver maps a UUID to the current AR-XML Description Location. It does not fetch or parse AR-XML, resolve semantic definitions, evaluate Profiles, or execute Capabilities. The browser Runtime resolves the local definition fixtures and evaluates Profile conformance separately from the issuer's claim. Runtime `load()` and evaluation do not execute Capabilities; execution happens only after a user action calls `invoke()`.

## Requirements

- Apache 2.4 with `mod_rewrite` and `.htaccess` `AllowOverride FileInfo`.
- PHP 8.1+ with PDO, `pdo_sqlite`, and JSON.
- Public deployments must use a PHP runtime patched for PHP2Shell (CVE-2026-109618 / CVE-2026-109619); see the [setup guide](docs/setup.md) for version verification.
- SQLite 3.
- Composer for PHPUnit and PHPStan.
- Node.js 20+ and pnpm for Vitest and ESLint.
- Python 3.11+ and `uv` for Runtime download and Apache acceptance.
- Raspberry Pi Pico 2 W with compatible MicroPython.
- Wi-Fi or phone tethering.

Python is not the server runtime. PHP serves the Web and Capability/device endpoints; SQLite stores shared state outside the Apache DocumentRoot.

## Setup

On Ubuntu 24.04 or later, configure Resolver, the AR-XML/Web app, Apache, and SQLite with one command. Debian is not supported by this bootstrap until a compatibility test is added:

```bash
sudo ./scripts/setup-linux.sh
```

See the [integrated setup guide](docs/integrated-setup.md) for defaults, the development-only CA, public TLS, reruns, removal, and Pico steps ([日本語](docs/integrated-setup.ja.md)). The shorter manual Apache/PHP reference is available in [docs/setup.md](docs/setup.md) ([日本語](docs/setup.ja.md)).

See the [public server setup guide](docs/public-server-setup.md) for a fictionalized end-to-end deployment example ([日本語](docs/public-server-setup.ja.md)).

### 1. Download Runtime 0.3.0

Do not copy the Runtime source tree. Download the pinned standalone ESM asset and verify its SHA-256 digest:

```text
uv run python scripts/download_runtime.py
```

The asset is written to `public/vendor/relink-web-runtime.js` and is excluded from Git. The script pins the `relink-web-runtime` `v0.3.0` Release asset and SHA-256.

### 2. Initialize SQLite

```text
php scripts/init_db.php
```

The default database is `data/lab.sqlite`. Keep `data/` outside the Apache DocumentRoot. If another location is used, set the same absolute `LAB_DB_PATH` for initialization and runtime.

### 3. Configure Apache

Set the Apache VirtualHost `DocumentRoot` to this repository's `public/` directory and allow overrides:

```apache
<Directory "<checkout>/public">
    AllowOverride FileInfo
    Require all granted
</Directory>
```

For public deployment, keep the execution surface private by adding a `<LocationMatch "^/(api|device)(/|$)">` block with `Require local` or an explicit trusted CIDR. `Require all granted` is for local experiments only; HTTPS does not provide authentication or authorization.

`public/.htaccess` hides PHP filenames from the AR-XML and Web UI and rewrites these public routes:

```text
/api/light/state
/api/temperature
/device/commands?device_id=pico2w-01
/device/results/{command_id}
```

Configure `LAB_DB_PATH`, `DEVICE_ID`, and `DEVICE_COMMAND_TIMEOUT` in the Apache VirtualHost or PHP-FPM pool. Terminate TLS with the normal HTTPS reverse proxy or hosting service before production use.

### 4. Register the existing Resolver

Run `relink-resolver` as a separate service and register the following values in its administration interface:

```text
Anchor UUID: 550e8400-e29b-41d4-a716-446655440000
Description Location: https://<lab-host>/arxml/pico2w.arxml
Lifecycle: ACTIVE
```

Use the Resolver's public URL in the QR code or Anchor:

```text
https://<resolver-host>/relink/550e8400-e29b-41d4-a716-446655440000
```

Normal L1 behavior is a direct Resolver → AR-XML `303`; it does not require a Manifest.

### 5. Configure the Pico 2 W

Copy `firmware/pico2w/config.example.py` to `config.py` on the Pico and set the Wi-Fi and device endpoint values:

```python
WIFI_SSID = "your-wifi"
WIFI_PASSWORD = "your-password"
DEVICE_ID = "pico2w-01"
GATEWAY_URL = "https://<lab-host>/device"
```

Copy `boot.py`, `main.py`, and `config.py` to the Pico root and reboot it. The Pico repeatedly performs `GET /device/commands`, executes the command, and posts to `POST /device/results/{id}`. Connection failures use exponential backoff.

TLS/CA verification on real Pico hardware has not been completed in this repository. Verify the MicroPython `urequests` implementation, firmware CA validation, SNI behavior, and memory limits before public deployment.

## Using the Web UI

1. Open `https://<lab-host>/`.
2. Select English or 日本語, enter the existing Resolver Anchor URL, and select **Load Entity**.
3. Confirm that `indicator` and `controller-temperature` appear.
4. Inspect Profile Claim, Profile Definition, and evaluated conformance as separate values.
5. Select **LED ON**, **LED OFF**, or **Read controller temperature**.
6. Confirm the LED state or JSON temperature value.

Loading, semantic definition resolution, and Profile evaluation never cause a physical operation. `controller-temperature` describes the RP2350 internal MCU temperature; it does not claim ambient or room temperature. `public/arxml/simulator-controller.arxml` shows how a different local Capability ID and HTTP path can claim the same Profile.

## Tests

Download the Runtime asset before running the Runtime integration tests:

```text
uv run python scripts/download_runtime.py
```

```text
composer install
composer test
composer static-analysis
pnpm install
pnpm test
pnpm lint
uv run pytest
uv run ruff check .
```

PHPUnit tests the SQLite command-store transitions, PHPStan checks PHP sources and tests, Vitest tests the Web UI's explicit load/invoke behavior and language switching, and ESLint checks JavaScript. Python tests and Ruff cover the Apache acceptance helper and Runtime download script.

When Apache is running, execute the real HTTP acceptance checks with:

```text
uv run python scripts/apache_acceptance.py --base-url https://<lab-host>
```

The acceptance script checks static AR-XML, rewrite and input validation, OPTIONS/CORS, empty device polling, and malformed result responses. Physical success paths require the manual checklist below.

## Manual physical acceptance checklist

- [ ] The Pico connects to the documented Wi-Fi or tethering within the bounded timeout.
- [ ] The Pico establishes an outbound HTTPS device session.
- [ ] The Anchor URL resolves through Resolver L1 to the AR-XML URL with `303`.
- [ ] Web Runtime 0.3.0 loads the Anchor path in its default Draft 5 mode.
- [ ] The Web UI displays `indicator` and `controller-temperature`.
- [ ] Profile Claim, Profile Definition resolution, and evaluated conformance appear separately.
- [ ] Loading, parsing, definition resolution, and Profile evaluation issue no device command.
- [ ] `indicator.set(on=true)` turns the LED on.
- [ ] `indicator.set(on=false)` turns the LED off.
- [ ] `temperature.read()` returns a number.
- [ ] When the device is stopped, the API returns 504 and the UI displays an error.
- [ ] Loading alone never executes a Capability.
- [ ] Apache acceptance verifies real HTTP routes, JSON status, and CORS.

## Troubleshooting and limitations

- Run the Runtime download script when the asset is missing.
- A 504 may indicate an offline Pico, Wi-Fi failure, command expiry, or timeout.
- A `204` response from `commands` means there is no pending command; expired commands are not delivered.
- Treat 404/403/409/5xx result responses as failures on the Pico and return to backoff.
- If the Pico loses the result callback after a physical command, the side effect may have happened while the Web API returns 504. Commands are not redelivered and are intentionally close to at-most-once semantics.
- The SQLite command store is a minimal single-lab shared-state implementation. It does not provide authentication, encryption, or high availability.
- The Gateway/Capability API (Apache + PHP) and the existing `relink-resolver` are separate responsibilities.

## Findings

Observations about Draft 5 routes, internal MCU temperature, MicroPython TLS/CA behavior, and SQLite sessions are classified in [docs/findings.md](docs/findings.md) ([日本語](docs/findings.ja.md)).

See the optional [Resolver L2 preview](docs/l2-preview.md).
