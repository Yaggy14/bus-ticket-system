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

## 🚀 Getting Started

### 1. Prerequisites
* [Node.js](https://nodejs.org/) (v20.19 or higher; Node 22+ recommended)
* [MongoDB](https://www.mongodb.com/) (MongoDB Atlas or a local replica set; booking transactions require a replica set)
* Git

### 2. Environment Setup
Install the backend and shared database dependencies from the repository root:
```bash
npm install
```

`npm install` also works without `package-lock.json` and generates it again.
For an install using the exact versions in the included lockfile, use `npm ci`.

Copy `backend/.env.example` to `backend/.env`, then set your connection address:
```env
MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/bus_ticket_db
PORT=5000
NODE_ENV=development
```

The API and seed both read `MONGODB_URI` from `backend/.env`, regardless of the
working directory. `MONGO_URI` is not used. Without `MONGODB_URI`, the fallback is
`mongodb://127.0.0.1:27017/bus_booking`. For local booking tests, configure that
MongoDB instance as a replica set (for example `rs0`) and include
`?replicaSet=rs0` in the URI. A standalone server can serve searches but cannot
complete the booking transaction.

### 3. Backend Setup
```bash
npm run seed
npm run dev
# Server starts at http://localhost:5000
```

Run these commands from the repository root. The seed updates its sample buses
and trips without duplicating them when run again on the same day. It also fills
in company names for those sample buses. Existing custom bus records can keep
their current values; `company_name` is optional for backward compatibility.

`GET http://localhost:5000/api/health` returns HTTP 200 with `connected: true`
when the Mongoose connection is ready, and HTTP 503 after it is disconnected.
The API does not start listening if its initial database connection fails.

### 4. Frontend Setup
```bash
cd frontend
npm install
npm run dev
# Client runs at http://localhost:5173
```

### 5. Backend and Database Tests

From the repository root:
```bash
npm test
```

Tests start an isolated, temporary MongoDB replica set with
`mongodb-memory-server-core`; they do not connect to your Atlas database. The first
run downloads a MongoDB executable. If MongoDB is already installed, set
`MONGOMS_SYSTEM_BINARY` to the absolute path of `mongod` and set
`MONGOMS_VERSION` to that executable's version to avoid the download.

Coverage includes persisted company/gender fields, API search responses, all
three seating layouts, lock release/reuse, successful booking transactions,
gender-conflict rejection without partial writes, repeatable seeding from
different working directories, and HTTP API startup with the shared database
connection. Frontend source files are unchanged by these fixes.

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
