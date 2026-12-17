# Intercity Bus Ticket Purchasing System (BiletMatik)

> **Çukurova University | Faculty of Engineering | Department of Computer Engineering**  
> **CEN317 Engineering Design Project - Autumn 2026**

A web-based intercity bus ticket purchasing platform featuring dynamic cabin seating topologies (`1+1+1`, `2+1`, `2+2`), sociocultural adjacent-seat gender constraints, searchable 81-province trip discovery with an interactive Turkish calendar, real-time 300-second (5-minute) TTL seat locking via MongoDB Mongoose ODM, mathematical T.C. identity validation, and simulated 3D Secure checkout.

---

## 👥 Engineering Team & Contributions

| Student No | Name | Role & Responsibility |
| :--- | :--- | :--- |
| **2023555311** | **Fatma Abuabid** | **Backend Core, Concurrency Engine & API Integration:** MongoDB document schemas & Mongoose models (`database/models/`), RESTful APIs (`backend/`), 300s TTL seat lock scheduler (`services/lockScheduler.js`), Mongoose session-based ACID transaction control, connecting search filters and dynamic seat layouts to backend APIs, `/lock` & `/unlock` seat locking endpoints, 300s countdown synchronization, and API loading/error/empty handling. |
| **2023555464** | **Yağız Muhammet Öztürk** | **Frontend UI Architecture, Seating Topologies & Checkout Security:** Searchable 81-province trip search interface & Turkish calendar (`TripSearchPage.jsx`, `CityCombobox.jsx`, `TurkishCalendarPicker.jsx`), dynamic horizontal/responsive bus cabin seating topologies (`1+1+1`, `2+1`, `2+2`) with gender constraint enforcement (`BusSeatMap.jsx`), custom corporate SVG company logos (`CompanyLogo.jsx`), Context + SessionStorage persistence (`BookingContext.jsx`), backend payload/response mapper (`apiMapper.js`), onBlur T.C. modulo validation (`validation.js`), 3D Secure OTP simulation, and printable PNR voucher (`ConfirmationPage.jsx`). |

---

## 🏗️ System Architecture & Tech Stack

```
+-------------------------------------+  REST / JSON   +-------------------------------------+
|      FRONTEND SPA (React + Vite)    | <----------->  |     BACKEND API (Node.js + Express) |
|  - Trip Search & 81-City Filter     |                |  - Concurrency Lock Engine          |
|  - 1+1+1, 2+1, 2+2 Cabin Topologies |                |  - 300s Expired Seat TTL Cron       |
|  - Passenger Forms & T.C. Modulo    |                |  - Search, Lock & Confirm Endpoints |
|  - 3D Secure & SessionStorage       |                +-------------------------------------+
+-------------------------------------+                             |
                                                      Mongoose ODM (TLS/SSL)
                                                                   v
                                                +-------------------------------------+
                                                |     CLOUD NoSQL MongoDB             |
                                                | (trips, seats, seat_locks, bookings)|
                                                +-------------------------------------+
```

* **Frontend:** React 19, Vite v8, React Router v7, Tailwind CSS v4, Lucide Icons
* **Backend:** Node.js, Express.js (v4.21.1)
* **Database:** Cloud-hosted MongoDB via Mongoose ODM (document-oriented NoSQL)
* **State Management:** React Context API synchronized with `SessionStorage`

---

## 📁 Repository Structure

```text
bus-ticket-system/
├── .gitignore
├── README.md
├── database/
│   └── models/                      # Mongoose ODM document schemas (Fatma Abuabid)
│       ├── User.js
│       ├── Bus.js
│       ├── Trip.js
│       ├── Seat.js
│       ├── SeatLock.js              # TTL-indexed collection for seat locking
│       ├── Booking.js
│       ├── Passenger.js
│       └── SecurityLog.js
├── backend/
│   ├── package.json
│   ├── index.js                     # Express server entry point
│   ├── db.js                        # Mongoose connection manager
│   ├── controllers/
│   │   ├── tripController.js        # Journey search & seat status
│   │   └── bookingController.js     # Atomic lock, validate & confirm
│   ├── routes/
│   │   ├── tripRoutes.js
│   │   └── bookingRoutes.js
│   └── services/
│       └── lockScheduler.js         # Background 300s TTL lock release cron
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── App.jsx
        ├── components/              # Header, BusSeatMap, CityCombobox, TurkishCalendarPicker, CompanyLogo, PassengerCard, ThreeDSecureModal, TimeoutModal, TripSummaryCard
        ├── context/                 # BookingContext.jsx (State + SessionStorage + Seat Persistence)
        ├── pages/                   # TripSearchPage, SeatSelectionPlaceholder, PassengerDetailsPage, CheckoutPage, ConfirmationPage
        └── utils/                   # validation.js (T.C. modulo check), apiMapper.js (Backend-Frontend data adapter)
```

---

## 🚀 Windows: first run after extracting the project

Use PowerShell from the main project folder (the folder containing the root package.json).
All commands below work in Windows PowerShell 5.1; no && or administrator terminal is needed.

1. Install **Node.js 24 LTS** from [nodejs.org](https://nodejs.org/en/download), reopen PowerShell, and verify:

~~~powershell
node --version
npm --version
~~~

The project requires Node >=22.12.0; Node 24 LTS is recommended for all packages.
If PowerShell blocks npm.ps1, use npm.cmd in place of npm in the commands below.

2. Install [MongoDB Community Server](https://www.mongodb.com/try/download/community).
For installation without administrator privileges, choose the Windows x64 ZIP, extract it
into a user-writable folder, and locate bin/mongod.exe. See the official
[Windows ZIP instructions](https://www.mongodb.com/docs/v8.0/tutorial/install-mongodb-on-windows-zip/).
Compass alone is insufficient. mongosh is not needed. There is no need to install or modify a Windows service.

3. Install packages using the supplied lockfiles, from the **main project folder**:

~~~powershell
npm ci
npm ci --prefix frontend
~~~

The first command installs the root dependencies **and the backend npm workspace**.
The second installs frontend dependencies. Keep both package-lock.json files; do not regenerate
or remove them when sharing the project. Internet access is needed for package installation.

4. Create the local backend configuration once (do not overwrite an existing .env):

~~~powershell
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
notepad backend/.env
~~~

Use these non-secret development values:

~~~dotenv
MONGODB_URI=mongodb://127.0.0.1:27018/bus_booking?replicaSet=rs0
PORT=5000
NODE_ENV=development
~~~

If mongod is neither on PATH nor in a standard MongoDB installation directory, add
MONGOD_PATH to backend/.env, using the actual location of the extracted executable, for example:

~~~dotenv
MONGOD_PATH=C:/tools/mongodb/bin/mongod.exe
~~~

That is an example only; there is no hardcoded version or machine-specific path in the script.
You can also set it for the current PowerShell terminal:

~~~powershell
$env:MONGOD_PATH = 'C:/tools/mongodb/bin/mongod.exe'
~~~

5. In terminal 1, from the main folder:

~~~powershell
npm run db:up
~~~

Wait for PRIMARY ready and keep this terminal open. The script runs a single-node **rs0**
on **127.0.0.1:27018** using **.local/mongodb-rs0**, and initializes it through the directly
installed Node MongoDB driver. No mongosh, administrator rights, Docker or service changes are needed.
The existing server/service on **27017 is never changed**. The data directory persists across runs;
never delete it to resolve a connection error. Logs append to .local/mongodb-rs0/mongod.log.

The script inspects an occupied port before changing anything, verifies the replica name,
binding and data directory, and refuses mismatches or non-MongoDB listeners. It does not
reconfigure an existing replica set or delete data. Repeating the command reports that rs0
is already initialized and returns if that server is already running. To use an existing
uninitialized rs0 server on 27018, inspect its printed options and explicitly set
MONGO_DATA_DIR in backend/.env to its data directory; relative paths resolve from the project root.
A standalone server on 27018 is refused and must be handled separately after inspecting its data.
Ctrl+C in the terminal that started mongod requests a graceful shutdown of that server only.

6. In terminal 2, from the main folder, seed the **development database** then start the API:

~~~powershell
npm run seed
npm start
~~~

Before running seed on any existing database, inspect MONGODB_URI and confirm its host/database.
The seed upserts sample buses by plate, adds seats if absent, and upserts trips for today/tomorrow.
It does not clear collections, but updates matching demo records. Same-day repeats do not duplicate
those trips; later days add new dated trips. It is optional on subsequent runs.

The API listens on http://localhost:5000 only after connecting to a writable replica set.
Connection failures remain visible and produce a failing exit code; transactions are retained.
API and seed both load backend/.env regardless of the working directory. Environment variables
already set in PowerShell take precedence. MONGO_URI is not used.

7. In terminal 3, from the main folder:

~~~powershell
npm run dev --prefix frontend
~~~

Open the URL Vite prints (normally http://localhost:5173). Keep the API on port 5000 because
the frontend currently calls that port. Check the API in another terminal with:

~~~powershell
Invoke-RestMethod http://localhost:5000/api/health
~~~

### Every subsequent run

From the main folder, in three separate terminals:

~~~powershell
# Terminal 1: keep open if it starts mongod
npm run db:up
~~~

~~~powershell
# Terminal 2
npm start
~~~

~~~powershell
# Terminal 3
npm run dev --prefix frontend
~~~

No package installation is needed again unless package files changed; then repeat both npm ci commands.
Run npm run seed before starting the API if you need today's sample trips.
If you see ReplicaSetNoPrimary, check db:up output, backend/.env, any overriding MONGODB_URI
in PowerShell, and mongod.log. The expected development address uses 27018 and replicaSet=rs0.
Do not point it at a standalone server or reinitialize an existing replica set.

### Stopping the project and trying it again

Stop the running processes before closing their PowerShell windows, in this order:

1. In the frontend terminal, press **Ctrl+C**.
2. In the backend/API terminal, press **Ctrl+C**.
3. In the terminal that started MongoDB with `npm run db:up`, press **Ctrl+C**
   and wait for it to stop. If a repeated `db:up` command already returned to
   the prompt, use the original terminal that is still running MongoDB.

If PowerShell displays `Terminate batch job (Y/N)?`, type **Y** and press **Enter**.
Once the commands have stopped and the prompts return, you can close the windows.
Stopping the project preserves the database; do not delete `.local/mongodb-rs0`.

To try the project again, open **three new PowerShell windows**, all inside the
**main `bus-ticket-system` folder**, where the root `package.json` is located:

~~~powershell
# Window 1: run first, wait for PRIMARY ready, and keep open if it starts MongoDB
npm run db:up
~~~

~~~powershell
# Window 2: start the backend after MongoDB is ready
npm start
~~~

~~~powershell
# Window 3: start the frontend
npm run dev --prefix frontend
~~~

Open http://localhost:5173, or the URL printed by Vite, then try searching for a trip
and completing a test booking. Keep the running terminals open while using the project.

You do **not** need to repeat `npm ci`, copy `.env.example` again, or reinitialize
the replica set on each restart. If today's sample trips are missing, run
`npm run seed` in window 2 **before** `npm start`; otherwise seeding is optional.

### Tests and frontend build

~~~powershell
npm test
npm run build --prefix frontend
~~~

Tests use isolated temporary MongoDB servers, including a replica set for successful booking
transactions, rollback checks and a standalone server to verify startup rejection. They do not
connect to the configured development database. The first run can download a MongoDB binary.
To reuse an installed executable without a download, set MONGOMS_SYSTEM_BINARY to its full path
and MONGOMS_VERSION to its version (reported by mongod.exe --version) before npm test.

### Sharing without node_modules

Send the source tree with the root and frontend package.json/package-lock.json files,
backend/package.json, backend/.env.example, scripts/, backend/, database/ and frontend source/config.
Exclude **every node_modules folder**, **.local/** (local data, logs and verification copies),
**backend/.env** (personal configuration), build output dist/ and any personal secrets.
Do not delete these folders from your working project: simply exclude them from the archive.
.gitignore is not automatically applied by all ZIP tools; inspect the archive contents.
The recipient recreates backend/.env and executes the first-run commands above.

To create a source-only ZIP with these exclusions from Windows PowerShell 5.1:

~~~powershell
npm run package:source
~~~

The command creates a new timestamped ZIP inside .local/, preserves both lockfiles and
.env.example, and leaves every original file in place. Review its contents before sending.

---

## 🔀 Branch Strategy

| Branch | Owner | Description |
| :--- | :--- | :--- |
| `main` | All | Stable integration branch |
| `feature/backend-core-and-db` | Fatma Abuabid | MongoDB models, lock engine, REST APIs & API wiring |
| `feature/search-and-layouts` | Yağız M. Öztürk | Trip search UI, 81-city filter, calendar, `1+1+1`/`2+1`/`2+2` cabin layouts & API mapper |
| `feature/passenger-and-checkout` | Yağız M. Öztürk | Passenger forms, T.C. validation, 3D Secure & PNR voucher |

---

## 🛡️ License
Educational project — CEN317 Engineering Design, Çukurova University, Autumn 2026.
