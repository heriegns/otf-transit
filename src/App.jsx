import React, { useState, useEffect, useRef } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "firebase/auth";
import {
  getFirestore,
  collection,
  addDoc,
  getDoc,
  onSnapshot,
  query,
  where,
  deleteDoc,
  doc,
  setDoc,
  updateDoc
} from "firebase/firestore";
import "./App.css";

// ==========================================
// FIREBASE CONFIGURATION (OTF / OASES TRANSIT)
// ==========================================
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyDYg3s5Co7Nn-woZMtDyNXQbRL12V8MER0",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "oasis-transport-6d791.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "oasis-transport-6d791",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "oasis-transport-6d791.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "575103418371",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:575103418371:web:3352a054c3cc9c1a048e36",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-WE86JGVBLJ"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

const MOMO_NUMBER = "0534163965";
const MOMO_ACCOUNT_NAME = "Emmanuel Owusu Anning";
const PAYMENT_WHATSAPP_URL = "https://wa.me/message/767FVVI4H7T4O1";

const WHATSAPP_GROUP_URL =
  "https://chat.whatsapp.com/Gvz4y3GrFMzBbw75pgyTJz?s=cl&p=i&iam=2";

const SUPPORT_EMAIL = "info@oasestransit.org";

const AUTHORIZED_ADMIN_EMAILS = [
  "oasistransit.frieght@gmail.com",
  "oasistransit.freight@gmail.com"
];

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

// ==========================================
// DATA & CONSTANTS (ALL EXECUTIVE COACHES)
// ==========================================
const ROUTES = [
  {
    id: "kumasi-circle",
    from: "Kumasi",
    to: "Circle",
    code: "KSI-CRC",
    duration: "5h 45m",
    price: 200,
    bus: "OTF Executive 01",
    departure: "06:30 AM",
    driverName: "Yaw Boateng",
    carNumber: "AS-2041-24",
    terminal: "KNUST Parade Grounds"
  },
  {
    id: "kumasi-tema",
    from: "Kumasi",
    to: "Tema",
    code: "KSI-TMA",
    duration: "6h 15m",
    price: 230,
    bus: "OTF Executive 02",
    departure: "06:30 AM",
    driverName: "Kwame Mensah",
    carNumber: "AS-4819-24",
    terminal: "KNUST Parade Grounds"
  },
  {
    id: "kumasi-kasoa",
    from: "Kumasi",
    to: "Kasoa",
    code: "KSI-KSA",
    duration: "6h 00m",
    price: 230,
    bus: "OTF Executive 03",
    departure: "07:00 AM",
    driverName: "Kojo Asare",
    carNumber: "AS-7730-25",
    terminal: "KNUST Parade Grounds"
  }
];

const ROUTE_MAP_META = {
  "kumasi-circle": {
    color: "#2563eb",
    glowColor: "rgba(37, 99, 235, 0.28)",
    hubLabel: "Kwame Nkrumah Circle, Accra",
    summary: "Direct Executive coach link from KNUST Parade Grounds to central Accra.",
    pathD: "M 132 152 C 166 198, 174 252, 206 312",
    destCoord: { x: 206, y: 312 },
    labelOffset: { dx: 12, dy: -6 }
  },
  "kumasi-tema": {
    color: "#0284c7",
    glowColor: "rgba(2, 132, 199, 0.28)",
    hubLabel: "Tema Corridor, Greater Accra",
    summary: "Scheduled Executive service connecting Kumasi to the Tema corridor.",
    pathD: "M 132 152 C 176 196, 196 248, 226 306",
    destCoord: { x: 226, y: 306 },
    labelOffset: { dx: 12, dy: 14 }
  },
  "kumasi-kasoa": {
    color: "#1d4ed8",
    glowColor: "rgba(29, 78, 216, 0.28)",
    hubLabel: "Kasoa Corridor, Greater Accra",
    summary: "Direct Executive coach route from KNUST Parade Grounds to Kasoa.",
    pathD: "M 132 152 C 154 206, 158 264, 186 322",
    destCoord: { x: 186, y: 322 },
    labelOffset: { dx: -68, dy: 16 }
  }
};

const DESTINATION_STORIES = {
  "kumasi-circle": {
    chapter: "CORRIDOR 01 • KUMASI TO CIRCLE",
    tagline: "Direct Executive Travel to Central Accra",
    narrative:
      "Departing KNUST Parade Grounds in Kumasi, our Executive coach travels south to Circle for convenient access to central Accra.",
    landmark: "KNUST Parade Grounds → Circle"
  },
  "kumasi-tema": {
    chapter: "CORRIDOR 02 • KUMASI TO TEMA",
    tagline: "Scheduled Executive Connection to Tema",
    narrative:
      "Designed for comfortable long-distance travel from KNUST Parade Grounds in Kumasi to Tema aboard OTF Executive coaches.",
    landmark: "KNUST Parade Grounds → Tema"
  },
  "kumasi-kasoa": {
    chapter: "CORRIDOR 03 • KUMASI TO KASOA",
    tagline: "Reliable Executive Service to Kasoa",
    narrative:
      "Direct intercity coach service departing KNUST Parade Grounds in Kumasi for Kasoa with clear seat selection and luggage support.",
    landmark: "KNUST Parade Grounds → Kasoa"
  }
};

const FREIGHT_ITEMS = [
  { id: "small-suitcase", name: "Small Suitcase", weight: "Compact / Cabin size", rate: 15 },
  { id: "medium-suitcase", name: "Medium Suitcase", weight: "Standard travel size", rate: 25 },
  { id: "large-suitcase", name: "Large Suitcase", weight: "Full-size luggage", rate: 35 },
  { id: "duffle-bag", name: "Duffle Bag", weight: "Soft carry / gear bag", rate: 10 },
  { id: "fridge", name: "Fridge", weight: "Refrigerator unit", rate: 50 },
  { id: "small-ghana-must-go", name: "Small Ghana Must Go", weight: "Small woven bag", rate: 15 },
  { id: "medium-ghana-must-go", name: "Medium Ghana Must Go", weight: "Medium woven bag", rate: 25 },
  { id: "large-ghana-must-go", name: "Large Ghana Must Go", weight: "Large woven bag", rate: 35 }
];

const PROMO_CODES = {
  OASIS10: { discountPercent: 10, label: "10% Oases Welcome Discount" },
  KNUST5: { discountPercent: 5, label: "5% Campus Rider Discount" }
};

const COORDINATOR_PRESETS = ["Kofi Mensah", "Ama Serwaa", "Kwabena Boateng", "Akosua Frimpong"];

const FAQ_ITEMS = [
  {
    category: "Booking & Tickets",
    q: "How do I book a seat and get my landscape boarding pass?",
    a: "Choose your active bus/route, click any seat to pick your travel date on the calendar pop-up, select your seat(s) on the Executive coach layout, enter passenger details, and choose Pay Now (Mobile Money) or Reserve Without Paying. Once your payment is confirmed by the admin, go to My Bookings to print your landscape boarding pass (1 seat = 1 ticket)."
  },
  {
    category: "Booking & Tickets",
    q: "What are the current fares and departure location?",
    a: "All departures operate on OTF Executive coaches from KNUST Parade Grounds in Kumasi: Kumasi to Circle is GHC 200, Kumasi to Tema is GHC 230, and Kumasi to Kasoa is GHC 230."
  },
  {
    category: "Luggage & Freight",
    q: "How do luggage tags and freight shipments work?",
    a: "When you book a trip with checked luggage bags or submit a freight shipment, unique tracking IDs are generated and stored so dispatchers can view and print luggage tags."
  },
  {
    category: "Coordinators & Payments",
    q: "What happens if I reserve a seat without paying immediately?",
    a: "If you choose 'Reserve Seat Without Paying (Pay Later)', you must complete payment at least 24 hours before your departure date; otherwise, the reservation will be automatically terminated and reassigned to another passenger."
  }
];

const MIN_BUS_SEATS = 32;
const MAX_BUS_SEATS = 40;
const DEFAULT_BUS_SEATS = 36;
const MAX_ACTIVE_DISPATCHED_BUSES = 3;

const clampBusSeats = (val) => {
  const num = Number(val);
  if (Number.isNaN(num)) return DEFAULT_BUS_SEATS;
  return Math.min(MAX_BUS_SEATS, Math.max(MIN_BUS_SEATS, Math.round(num)));
};

const normalizeExecutiveBusName = (busName = "", fallback = "OTF Executive 01") => {
  const raw = String(busName || "").trim();
  if (!raw) return fallback;
  return raw.replace(/sprinter|express/gi, "Executive");
};

const buildTripRecord = (baseRoute, overrides = {}, fallbackSeats = DEFAULT_BUS_SEATS) => {
  const base =
    ROUTES.find((r) => r.id === (overrides.id || overrides.routeId || baseRoute?.id)) ||
    baseRoute ||
    ROUTES[0];
  const seats = clampBusSeats(overrides.totalSeats ?? overrides.busCapacity ?? fallbackSeats);
  return {
    ...base,
    ...overrides,
    id: base.id,
    from: overrides.from || base.from,
    to: overrides.to || base.to,
    code: overrides.code || base.code,
    duration: overrides.duration || base.duration,
    price: Number(overrides.price) || base.price,
    bus: normalizeExecutiveBusName(overrides.bus || base.bus, base.bus),
    departure: overrides.departure || base.departure,
    driverName: overrides.driverName ?? base.driverName ?? "",
    carNumber: overrides.carNumber ?? base.carNumber ?? "",
    terminal: overrides.terminal || base.terminal,
    totalSeats: seats
  };
};

const normalizeDispatchedBusesList = (rawList = [], fallbackSeats = DEFAULT_BUS_SEATS) => {
  if (!Array.isArray(rawList)) return [];
  const seenIds = new Set();
  const normalized = [];
  for (const item of rawList) {
    if (!item) continue;
    const trip = buildTripRecord(ROUTES[0], item, fallbackSeats);
    if (seenIds.has(trip.id)) continue;
    seenIds.add(trip.id);
    normalized.push(trip);
    if (normalized.length >= MAX_ACTIVE_DISPATCHED_BUSES) break;
  }
  return normalized;
};

const pad2 = (n) => String(n).padStart(2, "0");

const formatDateKey = (date) => {
  if (!date || !(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
};

const parseDateKey = (key) => {
  if (!key || typeof key !== "string") return null;
  const parts = key.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
};

const formatDisplayDate = (dateOrKey) => {
  const d = typeof dateOrKey === "string" ? parseDateKey(dateOrKey) : dateOrKey;
  if (!d || !(d instanceof Date) || Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};

const isBookingExpiredForCustomer = (booking) => {
  if (!booking?.customerRetainUntil) return false;
  const expiryMs = new Date(booking.customerRetainUntil).getTime();
  if (Number.isNaN(expiryMs)) return false;
  return Date.now() >= expiryMs;
};

const escapeCsvCell = (value) => {
  const str = String(value ?? "");
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
};

const exportPaidBookingsToExcel = (allBookings = []) => {
  const paidRows = allBookings.filter(
    (b) => (b.paymentStatus || "").toLowerCase() === "paid"
  );
  if (paidRows.length === 0) return 0;

  const headers = [
    "Booking Ref",
    "Passenger Name",
    "Phone",
    "Email",
    "Route",
    "Coach",
    "Departure Time",
    "Travel Date",
    "Seats",
    "Luggage Bags",
    "Snack",
    "Payment Status",
    "Amount (GHC)",
    "Coordinator Code",
    "Created At"
  ];

  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...paidRows.map((b) =>
      [
        b.bookingRef || b.id,
        b.passengerName || "",
        b.passengerPhone || "",
        b.passengerEmail || "",
        b.routeLabel || "",
        b.busName || "",
        b.departureTime || "",
        b.travelDateDisplay || b.travelDate || "",
        Array.isArray(b.seats) ? b.seats.join(", ") : b.seat || "",
        b.luggageCount ?? 0,
        b.includeSnack ? "Yes" : "No",
        b.paymentStatus || "Paid",
        b.amount ?? 0,
        b.coordinatorCode || "",
        b.createdAt || ""
      ]
        .map(escapeCsvCell)
        .join(",")
    )
  ];

  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = formatDateKey(new Date()) || "export";
  link.href = url;
  link.setAttribute("download", `OTF_Paid_Bookings_${stamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return paidRows.length;
};

const slugifyCoordinator = (name = "") =>
  name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);

const to24Hour = (time12h = "06:30 AM") => {
  const match = String(time12h).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return "06:30";
  let hours = parseInt(match[1], 10);
  const minutes = match[2];
  const period = match[3].toUpperCase();
  if (period === "PM" && hours !== 12) hours += 12;
  if (period === "AM" && hours === 12) hours = 0;
  return `${String(hours).padStart(2, "0")}:${minutes}`;
};

const to12Hour = (time24h = "06:30") => {
  const parts = String(time24h).split(":");
  let hours = parseInt(parts[0], 10);
  const minutes = parts[1] || "00";
  if (Number.isNaN(hours)) return "06:30 AM";
  const period = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, "0")}:${minutes} ${period}`;
};

const getInitialReferralCode = () => {
  try {
    const params = new URLSearchParams(window.location.search);
    const rawRef = params.get("ref") || params.get("coordinator") || "";
    const cleaned = slugifyCoordinator(rawRef);
    if (cleaned) {
      sessionStorage.setItem("otf_referral_code", cleaned);
      return cleaned;
    }
    return sessionStorage.getItem("otf_referral_code") || "";
  } catch {
    return "";
  }
};

function useLandscapeTicketScale() {
  const viewportRef = useRef(null);
  const ticketRef = useRef(null);
  const [scale, setScale] = useState(1);
  const [scaledHeight, setScaledHeight] = useState(340);

  useEffect(() => {
    const viewportEl = viewportRef.current;
    const ticketEl = ticketRef.current;
    if (!viewportEl || !ticketEl) return;

    const updateLayout = () => {
      const availableWidth = Math.max(viewportEl.clientWidth || window.innerWidth - 32, 240);
      const naturalWidth = ticketEl.offsetWidth || 740;
      const naturalHeight = ticketEl.scrollHeight || ticketEl.offsetHeight || 340;

      const nextScale = Math.min(1, availableWidth / naturalWidth);
      setScale(nextScale);
      setScaledHeight(Math.ceil(naturalHeight * nextScale) + 12);
    };

    updateLayout();

    let observer = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(updateLayout);
      observer.observe(viewportEl);
      observer.observe(ticketEl);
    }
    window.addEventListener("resize", updateLayout, { passive: true });

    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener("resize", updateLayout);
    };
  }, []);

  return { viewportRef, ticketRef, scale, scaledHeight };
}

// ==========================================
// REUSABLE MICRO-INTERACTION COMPONENT
// ==========================================
function MagneticButton({ children, className = "", onClick, type = "button", disabled = false, ...rest }) {
  const btnRef = useRef(null);

  const handleMouseMove = (e) => {
    if (disabled || window.innerWidth < 1024) return;
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const relX = e.clientX - (rect.left + rect.width / 2);
    const relY = e.clientY - (rect.top + rect.height / 2);
    el.style.transform = `translate3d(${(relX * 0.14).toFixed(2)}px, ${(relY * 0.18).toFixed(2)}px, 0)`;
  };

  const handleMouseLeave = () => {
    const el = btnRef.current;
    if (!el) return;
    el.style.transform = "translate3d(0px, 0px, 0)";
  };

  return (
    <button
      ref={btnRef}
      type={type}
      disabled={disabled}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`otf-magnetic-btn ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

// ==========================================
// ARTISTIC INTERCITY COACH GLIDER (STRAIGHT LINE)
// ==========================================
function ArtisticCoachGlider() {
  return (
    <span className="otf-artistic-coach" aria-hidden="true">
      <svg
        viewBox="0 0 64 26"
        className="otf-coach-svg"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="otfCoachBodyGrad" x1="4" y1="3" x2="58" y2="21" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2563eb" />
            <stop offset="65%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
          <linearGradient id="otfCoachGlassGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e0f2fe" />
            <stop offset="100%" stopColor="#bae6fd" />
          </linearGradient>
        </defs>

        <ellipse cx="32" cy="23.2" rx="23" ry="1.8" fill="rgba(15, 23, 42, 0.22)" />

        <path
          d="M6 7.5C6 5.6 7.6 4 9.5 4H47.5C51.8 4 55.6 6.4 57.6 10.2L59.4 13.6C59.8 14.4 60 15.3 60 16.2V18.2C60 19.4 59 20.4 57.8 20.4H54.2C53.6 17.5 51.1 15.4 48 15.4C44.9 15.4 42.4 17.5 41.8 20.4H22.2C21.6 17.5 19.1 15.4 16 15.4C12.9 15.4 10.4 17.5 9.8 20.4H8.2C6.9 20.4 6 19.4 6 18.2V7.5Z"
          fill="url(#otfCoachBodyGrad)"
          stroke="#ffffff"
          strokeWidth="1.2"
        />

        <path
          d="M8.5 13.3H56.5"
          stroke="#e0f2fe"
          strokeWidth="1.7"
          strokeLinecap="round"
        />

        <rect x="10.5" y="6.8" width="7.2" height="4.8" rx="1.4" fill="url(#otfCoachGlassGrad)" />
        <rect x="19.5" y="6.8" width="7.2" height="4.8" rx="1.4" fill="url(#otfCoachGlassGrad)" />
        <rect x="28.5" y="6.8" width="7.2" height="4.8" rx="1.4" fill="url(#otfCoachGlassGrad)" />
        <rect x="37.5" y="6.8" width="6.8" height="4.8" rx="1.4" fill="url(#otfCoachGlassGrad)" />

        <path
          d="M46.2 6.8H50.5C52.3 6.8 53.9 7.8 54.8 9.4L56 11.6H46.2V6.8Z"
          fill="#f0f9ff"
        />

        <circle cx="58.6" cy="15.2" r="1.4" fill="#fef08a" />

        <g className="otf-coach-wheel">
          <circle cx="16" cy="19.8" r="4.1" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.2" />
          <circle cx="16" cy="19.8" r="1.6" fill="#38bdf8" />
        </g>
        <g className="otf-coach-wheel">
          <circle cx="48" cy="19.8" r="4.1" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.2" />
          <circle cx="48" cy="19.8" r="1.6" fill="#38bdf8" />
        </g>
      </svg>
    </span>
  );
}

// ==========================================
// ANIMATED GHANA ROUTE MAP COMPONENT
// ==========================================
function GhanaRouteMap({ dispatchedBuses, totalSeats, selectedRouteId, onSelectRoute, onNavigate }) {
  const activeBusList = dispatchedBuses && dispatchedBuses.length > 0 ? dispatchedBuses : ROUTES;

  const routeCards = ROUTES.map((baseRoute) => {
    const liveMatch = activeBusList.find((b) => b.id === baseRoute.id);
    const merged = buildTripRecord(baseRoute, liveMatch || {}, totalSeats);
    const meta = ROUTE_MAP_META[baseRoute.id] || ROUTE_MAP_META["kumasi-circle"];
    return { ...merged, ...meta };
  });

  const activeRoute =
    routeCards.find((r) => r.id === selectedRouteId) || routeCards[0];

  return (
    <section className="otf-map-section" aria-labelledby="ghana-route-map-heading">
      <div className="container">
        <div className="otf-map-header">
          <div>
            <span className="small-heading">INTERCITY ROUTE NETWORK</span>
            <h2 id="ghana-route-map-heading">Ghana Route Map</h2>
          </div>
          <p>
            Departing from <strong>KNUST Parade Grounds, Kumasi</strong> to Circle, Tema, and Kasoa. Select a route to highlight its path and view schedule details.
          </p>
        </div>

        <div className="otf-map-legend-bar" role="tablist" aria-label="Select OTF route">
          {routeCards.map((item) => {
            const isSelected = item.id === activeRoute.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectRoute(item)}
                className={`otf-legend-pill ${isSelected ? "is-selected" : ""}`}
                style={{ "--route-color": item.color }}
              >
                <span className="otf-legend-swatch" aria-hidden="true" />
                <span className="otf-legend-label">
                  {item.from} → {item.to}
                </span>
                <small>GHC {item.price}</small>
              </button>
            );
          })}
        </div>

        <div className="otf-map-grid">
          <div className="otf-map-visual-card">
            <div className="otf-map-topbar">
              <span>ORIGIN: KNUST PARADE GROUNDS, KUMASI</span>
              <span
                key={activeRoute.id}
                className="otf-map-active-tag is-animating"
                style={{ color: activeRoute.color }}
              >
                {activeRoute.from} → {activeRoute.to}
              </span>
            </div>

            <div className="otf-map-svg-box">
              <svg
                viewBox="0 0 340 420"
                className="otf-ghana-svg"
                role="img"
                aria-label="Map of Ghana showing Kumasi to Circle, Tema, and Kasoa routes"
              >
                <defs>
                  <linearGradient id="ghanaLandGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#dbeafe" stopOpacity="0.65" />
                    <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0.9" />
                  </linearGradient>
                </defs>

                <path
                  d="M 118 22 L 178 24 L 184 52 L 216 74 L 222 118 L 244 156 L 248 214 L 254 274 L 256 326 L 234 352 L 194 368 L 156 356 L 122 330 L 96 294 L 84 252 L 74 212 L 88 168 L 106 122 L 112 72 Z"
                  className="otf-ghana-country-shape"
                />

                <path
                  d="M 90 156 Q 168 152 246 158"
                  className="otf-ghana-gridline"
                />
                <path
                  d="M 102 316 Q 180 310 256 322"
                  className="otf-ghana-gridline"
                />

                {routeCards.map((rc) => {
                  const isSelected = rc.id === activeRoute.id;
                  return (
                    <g
                      key={rc.id}
                      onClick={() => onSelectRoute(rc)}
                      style={{ cursor: "pointer" }}
                    >
                      <path
                        d={rc.pathD}
                        fill="none"
                        stroke={rc.color}
                        strokeWidth={isSelected ? 5.2 : 2.5}
                        strokeLinecap="round"
                        strokeDasharray={isSelected ? undefined : "6 5"}
                        opacity={isSelected ? 1 : 0.42}
                        className={`otf-map-route-path ${isSelected ? "is-selected" : "otf-map-route-inactive"}`}
                      />
                      {isSelected && (
                        <path
                          d={rc.pathD}
                          fill="none"
                          stroke="#ffffff"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeDasharray="6 14"
                          className="otf-map-flow-dash"
                        />
                      )}
                    </g>
                  );
                })}

                <g transform="translate(132, 152)">
                  <circle r="13" fill="rgba(15, 23, 42, 0.16)" className="otf-pulse-ring" />
                  <circle r="6" fill="#0f172a" stroke="#ffffff" strokeWidth="2.2" />
                  <text x="-58" y="-10" className="otf-map-node-label">
                    Kumasi
                  </text>
                  <text x="-78" y="18" className="otf-map-node-sub">
                    KNUST Parade Grounds
                  </text>
                </g>

                {routeCards.map((rc) => {
                  const isSelected = rc.id === activeRoute.id;
                  return (
                    <g
                      key={`${rc.id}-marker`}
                      transform={`translate(${rc.destCoord.x}, ${rc.destCoord.y})`}
                      onClick={() => onSelectRoute(rc)}
                      className={`otf-dest-pin ${isSelected ? "is-selected" : ""}`}
                      style={{ cursor: "pointer" }}
                    >
                      {isSelected && (
                        <circle
                          r="13"
                          fill={rc.glowColor}
                          className="otf-pulse-ring"
                        />
                      )}
                      <circle
                        r={isSelected ? 6.8 : 5}
                        fill={rc.color}
                        stroke="#ffffff"
                        strokeWidth="2"
                        className="otf-dest-dot"
                      />
                      <text
                        x={rc.labelOffset.dx}
                        y={rc.labelOffset.dy}
                        className={`otf-map-node-label ${isSelected ? "is-highlighted" : ""}`}
                      >
                        {rc.to}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          <aside
            key={activeRoute.id}
            className="otf-map-detail-card is-transitioning"
            aria-live="polite"
          >
            <span className="otf-map-detail-badge" style={{ backgroundColor: activeRoute.color }}>
              {activeRoute.code}
            </span>
            <h3>
              {activeRoute.from} → {activeRoute.to}
            </h3>
            <p className="otf-map-detail-hub">{activeRoute.hubLabel}</p>
            <p className="otf-map-detail-desc">{activeRoute.summary}</p>

            <dl className="otf-map-specs-grid">
              <div>
                <dt>Fare</dt>
                <dd>GHC {activeRoute.price}</dd>
              </div>
              <div>
                <dt>Est. Duration</dt>
                <dd>{activeRoute.duration}</dd>
              </div>
              <div>
                <dt>Departure</dt>
                <dd>{activeRoute.departure}</dd>
              </div>
              <div>
                <dt>Coach</dt>
                <dd>{activeRoute.bus}</dd>
              </div>
              <div>
                <dt>Terminal</dt>
                <dd>{activeRoute.terminal}</dd>
              </div>
              <div>
                <dt>Capacity</dt>
                <dd>{activeRoute.totalSeats} Seats</dd>
              </div>
            </dl>

            <MagneticButton
              className="primary-button otf-map-book-btn"
              onClick={() => {
                onSelectRoute(activeRoute);
                onNavigate("/book");
              }}
            >
              Book {activeRoute.from} → {activeRoute.to} →
            </MagneticButton>
          </aside>
        </div>
      </div>
    </section>
  );
}

// ==========================================
// RESPONSIVE ROAD JOURNEY EXPERIENCE
// ==========================================
function JourneyThroughGhana({ dispatchedBuses, totalSeats, onSelectRoute, onNavigate }) {
  const sectionRef = useRef(null);
  const roadPathRef = useRef(null);
  const coachGroupRef = useRef(null);
  const progressBarRef = useRef(null);

  const [activeStopIdx, setActiveStopIdx] = useState(0);

  const activeBusList = dispatchedBuses && dispatchedBuses.length > 0 ? dispatchedBuses : ROUTES;

  const stops = ROUTES.map((baseRoute, idx) => {
    const liveMatch = activeBusList.find((b) => b.id === baseRoute.id);
    const merged = buildTripRecord(baseRoute, liveMatch || {}, totalSeats);
    const story = DESTINATION_STORIES[baseRoute.id] || DESTINATION_STORIES["kumasi-circle"];
    return { ...merged, ...story, index: idx };
  });

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = null;

    const updateJourney = () => {
      const sectionEl = sectionRef.current;
      const roadEl = roadPathRef.current;
      const coachEl = coachGroupRef.current;
      if (!sectionEl || !roadEl || !coachEl) return;

      const rect = sectionEl.getBoundingClientRect();
      const totalScrollable = Math.max(rect.height - window.innerHeight * 0.65, 1);
      const rawProgress = prefersReduced
        ? 1
        : Math.min(Math.max((-rect.top + window.innerHeight * 0.25) / totalScrollable, 0.05), 1);

      const totalLength = roadEl.getTotalLength();
      const drawLength = totalLength * rawProgress;

      roadEl.style.strokeDasharray = `${totalLength}`;
      roadEl.style.strokeDashoffset = `${Math.max(0, totalLength - drawLength)}`;

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${rawProgress.toFixed(4)})`;
      }

      const pt = roadEl.getPointAtLength(drawLength);
      const aheadPt = roadEl.getPointAtLength(Math.min(totalLength, drawLength + 4));
      const angleDeg = (Math.atan2(aheadPt.y - pt.y, aheadPt.x - pt.x) * 180) / Math.PI;

      coachEl.setAttribute(
        "transform",
        `translate(${pt.x.toFixed(2)}, ${pt.y.toFixed(2)}) rotate(${angleDeg.toFixed(2)})`
      );

      const nextStopIdx = rawProgress < 0.45 ? 0 : rawProgress < 0.78 ? 1 : 2;
      setActiveStopIdx((prev) => (prev === nextStopIdx ? prev : nextStopIdx));
    };

    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        updateJourney();
      });
    };

    updateJourney();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, []);

  const currentStory = stops[activeStopIdx] || stops[0];

  return (
    <section
      ref={sectionRef}
      className="otf-journey-section"
      aria-labelledby="journey-ghana-heading"
    >
      <div className="container">
        <div className="otf-journey-header">
          <span className="small-heading">CORRIDOR JOURNEY</span>
          <h2 id="journey-ghana-heading" className="otf-journey-title">
            From Kumasi to Greater Accra
          </h2>
          <p className="otf-journey-lead">
            Follow our Executive coach progression from KNUST Parade Grounds to Circle, Tema, and Kasoa.
          </p>
        </div>

        <div className="otf-journey-stage">
          <div className="otf-road-canvas-card">
            <div className="otf-road-top-bar">
              <div>
                <small>DEPARTURE TERMINAL</small>
                <strong>KNUST Parade Grounds, Kumasi</strong>
              </div>
              <div className="otf-road-progress-pill">
                <span>Journey Progress</span>
                <div className="otf-road-progress-track">
                  <div ref={progressBarRef} className="otf-road-progress-fill" />
                </div>
              </div>
            </div>

            <div className="otf-road-svg-wrap">
              <svg
                viewBox="0 0 600 320"
                className="otf-road-svg"
                role="img"
                aria-label="Road route progression from Kumasi through Circle, Tema, and Kasoa"
              >
                <path
                  d="M 68 88 C 185 88, 175 156, 285 156 C 390 156, 365 225, 455 225 C 515 225, 515 268, 548 268"
                  fill="none"
                  className="otf-road-ghost"
                  strokeWidth="16"
                  strokeLinecap="round"
                />
                <path
                  ref={roadPathRef}
                  d="M 68 88 C 185 88, 175 156, 285 156 C 390 156, 365 225, 455 225 C 515 225, 515 268, 548 268"
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="12"
                  strokeLinecap="round"
                  className="otf-road-active-stroke"
                />

                <g transform="translate(68, 88)">
                  <circle r="13" fill="rgba(29, 78, 216, 0.2)" className="otf-pulse-ring" />
                  <circle r="7" fill="#1d4ed8" stroke="#ffffff" strokeWidth="2.2" />
                  <text x="-12" y="-16" className="otf-svg-city-title">KUMASI</text>
                </g>

                <g
                  transform="translate(285, 156)"
                  onClick={() => setActiveStopIdx(0)}
                  className={`otf-svg-waypoint ${activeStopIdx >= 0 ? "is-unlocked" : ""} ${activeStopIdx === 0 ? "is-current" : ""}`}
                  style={{ cursor: "pointer" }}
                >
                  <circle r="14" className="otf-waypoint-halo" />
                  <circle r="8" className="otf-waypoint-core" />
                  <text x="-20" y="-16" className="otf-svg-city-title">CIRCLE</text>
                  <text x="-30" y="24" className="otf-svg-city-sub">GHC 200 • 5h 45m</text>
                </g>

                <g
                  transform="translate(455, 225)"
                  onClick={() => setActiveStopIdx(1)}
                  className={`otf-svg-waypoint ${activeStopIdx >= 1 ? "is-unlocked" : ""} ${activeStopIdx === 1 ? "is-current" : ""}`}
                  style={{ cursor: "pointer" }}
                >
                  <circle r="14" className="otf-waypoint-halo" />
                  <circle r="8" className="otf-waypoint-core" />
                  <text x="-16" y="-16" className="otf-svg-city-title">TEMA</text>
                  <text x="-30" y="24" className="otf-svg-city-sub">GHC 230 • 6h 15m</text>
                </g>

                <g
                  transform="translate(548, 268)"
                  onClick={() => setActiveStopIdx(2)}
                  className={`otf-svg-waypoint ${activeStopIdx >= 2 ? "is-unlocked" : ""} ${activeStopIdx === 2 ? "is-current" : ""}`}
                  style={{ cursor: "pointer" }}
                >
                  <circle r="14" className="otf-waypoint-halo" />
                  <circle r="8" className="otf-waypoint-core" />
                  <text x="-48" y="-15" className="otf-svg-city-title">KASOA</text>
                  <text x="-66" y="24" className="otf-svg-city-sub">GHC 230 • 6h 00m</text>
                </g>

                <g ref={coachGroupRef} transform="translate(68, 88)" className="otf-coach-marker">
                  <rect
                    x="-18"
                    y="-9"
                    width="36"
                    height="18"
                    rx="5"
                    fill="#0f172a"
                    stroke="#ffffff"
                    strokeWidth="1.8"
                  />
                  <rect x="-12" y="-5.5" width="20" height="11" rx="2.5" fill="#2563eb" />
                  <rect x="10" y="-4.5" width="4.5" height="9" rx="1" fill="#bae6fd" />
                </g>
              </svg>
            </div>

            <div className="otf-waypoint-pills-row">
              {stops.map((st, i) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setActiveStopIdx(i)}
                  className={`otf-waypoint-tab ${activeStopIdx === i ? "is-active" : ""}`}
                >
                  <span>0{i + 1}</span>
                  <strong>{st.from} → {st.to}</strong>
                </button>
              ))}
            </div>
          </div>

          <article key={currentStory.id} className="otf-story-panel">
            <div className="otf-story-banner-top">
              <span className="otf-story-code-badge">{currentStory.code}</span>
              <span className="otf-story-coach-badge">
                {currentStory.bus}
                {currentStory.carNumber ? ` • ${currentStory.carNumber}` : ""}
              </span>
            </div>

            <small className="otf-story-chapter">{currentStory.chapter}</small>
            <h3>
              {currentStory.from} <span>→</span> {currentStory.to}
            </h3>
            <h4 className="otf-story-tagline">{currentStory.tagline}</h4>
            <p className="otf-story-narrative">{currentStory.narrative}</p>

            <div className="otf-story-metrics">
              <div className="otf-story-metric">
                <span>FARE</span>
                <strong>GHC {currentStory.price}</strong>
              </div>
              <div className="otf-story-metric">
                <span>DURATION</span>
                <strong>{currentStory.duration}</strong>
              </div>
              <div className="otf-story-metric">
                <span>DEPARTURE</span>
                <strong>{currentStory.departure}</strong>
              </div>
            </div>

            <div className="otf-story-actions">
              <MagneticButton
                className="primary-button"
                onClick={() => {
                  onSelectRoute(currentStory);
                  onNavigate("/book");
                }}
              >
                Book This Route →
              </MagneticButton>
              <span className="otf-story-capacity-note">
                {currentStory.totalSeats} Seats • {currentStory.terminal}
              </span>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

// ==========================================
// FREIGHT JOURNEY SHOWCASE (HORIZONTAL ON MOBILE)
// ==========================================
function FreightJourneyShowcase({ selectedCorridor }) {
  const [replayKey, setReplayKey] = useState(0);
  const corridor = selectedCorridor || ROUTES[0];

  return (
    <section className="otf-freight-showcase" aria-label="Parcel Route Preview">
      <div className="otf-freight-showcase-head">
        <div>
          <span className="small-heading">CORRIDOR DISPATCH FLOW</span>
          <h3>Parcel Route Preview</h3>
        </div>
        <button
          type="button"
          className="otf-freight-replay-btn"
          onClick={() => setReplayKey((k) => k + 1)}
        >
          ↻ Replay
        </button>
      </div>

      <div key={`${corridor.id}-${replayKey}`} className="otf-freight-stage">
        <div className="otf-freight-node otf-freight-origin-node">
          <div className="otf-freight-node-icon">📦</div>
          <div className="otf-freight-node-text">
            <small>ORIGIN</small>
            <strong className="otf-single-line-route">{corridor.from}</strong>
            <span className="otf-origin-sub">{corridor.terminal}</span>
          </div>
        </div>

        <div className="otf-freight-track-wrap">
          <svg viewBox="0 0 320 48" className="otf-freight-svg" preserveAspectRatio="none">
            <path
              d="M 10 24 Q 160 6, 310 24"
              fill="none"
              className="otf-freight-base-line"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              d="M 10 24 Q 160 6, 310 24"
              fill="none"
              className="otf-freight-active-line"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              d="M 10 24 Q 160 6, 310 24"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="6 14"
              className="otf-map-flow-dash"
            />
          </svg>
          <span className="otf-freight-corridor-tag otf-single-line-route">
            {corridor.from} → {corridor.to}
          </span>
        </div>

        <div className="otf-freight-node otf-freight-dest-node">
          <div className="otf-freight-node-icon is-verified">✓</div>
          <div className="otf-freight-node-text">
            <small>DESTINATION</small>
            <strong className="otf-single-line-route">{corridor.to}</strong>
            <span className="otf-dest-duration">{corridor.duration} est.</span>
          </div>
        </div>
      </div>
    </section>
  );
}

// ==========================================
// OTF BRAND LOGO & NAVBAR
// ==========================================
function BrandLogo({ isFooter = false, onClick }) {
  return (
    <div
      className={`logo linear-brand ${isFooter ? "footer-logo" : ""}`}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") onClick?.();
      }}
    >
      <div className="otf-logo-badge" aria-hidden="true">
        <svg viewBox="0 0 48 48" fill="none">
          <circle cx="24" cy="24" r="22" fill="#1d4ed8" />
          <path
            d="M15 14.5h18c1.1 0 2 .9 2 2v5.5c0 .7-.4 1.3-1 1.6v1.4c0 .6-.4 1-1 1h-1c-.6 0-1-.4-1-1v-.8H17v.8c0 .6-.4 1-1 1h-1c-.6 0-1-.4-1-1v-1.4c-.6-.3-1-.9-1-1.6v-5.5c0-1.1.9-2 2-2zm1.5 2.5v3.5h15V17h-15zm1 5.2a1.3 1.3 0 100-2.6 1.3 1.3 0 000 2.6zm13 0a1.3 1.3 0 100-2.6 1.3 1.3 0 000 2.6z"
            fill="#ffffff"
          />
          <rect x="10" y="27.5" width="28" height="4.2" rx="2.1" fill="#ffffff" />
          <rect x="12" y="33.2" width="24" height="4.2" rx="2.1" fill="#bfdbfe" />
          <text
            x="24"
            y="12.2"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="7.5"
            fontWeight="800"
            letterSpacing="1.2"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            OTF
          </text>
        </svg>
      </div>
      <div className="linear-brand-text">
        <strong>OTF TRANSIT</strong>
        <small>Oases Transit &amp; Freight</small>
      </div>
    </div>
  );
}

function Navbar({ currentRoute, onNavigate, user, onOpenAuth, onLogout }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { path: "/", label: "Home" },
    { path: "/book", label: "Book Seats" },
    { path: "/freight", label: "Freight" },
    { path: "/about", label: "About" },
    { path: "/faq", label: "FAQ" },
    { path: "/contact", label: "Contact" },
    ...(user ? [{ path: "/my-bookings", label: "My Bookings" }] : [])
  ];

  const handleNav = (e, path) => {
    e.preventDefault();
    setMobileOpen(false);
    onNavigate(path);
  };

  const shortUserLabel =
    user?.displayName?.split(" ")[0] ||
    (user?.email ? user.email.split("@")[0].slice(0, 12) : "Rider");

  return (
    <header className="linear-nav-header">
      <div className="linear-nav-inner">
        <BrandLogo onClick={() => { setMobileOpen(false); onNavigate("/"); }} />

        <nav className="linear-nav-links" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const isActive = currentRoute === item.path;
            return (
              <a
                key={item.path}
                href={`#${item.path}`}
                onClick={(e) => handleNav(e, item.path)}
                className={`linear-nav-link ${isActive ? "is-active active-nav" : ""}`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="linear-nav-actions">
          {currentRoute !== "/book" && (
            <a
              href="#/book"
              onClick={(e) => handleNav(e, "/book")}
              className="linear-cta-btn"
            >
              Book Now
            </a>
          )}

          {user ? (
            <div className="linear-user-chip" title={user.email || user.displayName || ""}>
              <span className="linear-user-name">{shortUserLabel}</span>
              <button type="button" className="logout-btn" onClick={onLogout}>
                Sign Out
              </button>
            </div>
          ) : (
            <button type="button" className="nav-button" onClick={onOpenAuth}>
              Sign In
            </button>
          )}
        </div>

        <div className="mobile-header-controls">
          {currentRoute !== "/book" && (
            <a
              href="#/book"
              onClick={(e) => handleNav(e, "/book")}
              className="mobile-quick-book-btn"
            >
              Book Now
            </a>
          )}

          <button
            type="button"
            className="mobile-menu-toggle"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? "✕" : "☰"}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="mobile-dropdown-menu" role="navigation" aria-label="Mobile Navigation">
          {navItems.map((item) => {
            const isActive = currentRoute === item.path;
            return (
              <a
                key={item.path}
                href={`#${item.path}`}
                onClick={(e) => handleNav(e, item.path)}
                className={isActive ? "active-nav" : ""}
              >
                <span>{item.label}</span>
                <span aria-hidden="true">→</span>
              </a>
            );
          })}

          <div className="mobile-dropdown-divider" />

          {user ? (
            <div className="mobile-dropdown-user">
              <span>{user.displayName || user.email}</span>
              <button
                type="button"
                className="logout-btn"
                onClick={() => {
                  setMobileOpen(false);
                  onLogout();
                }}
              >
                Sign Out
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="primary-button mobile-auth-full"
              onClick={() => {
                setMobileOpen(false);
                onOpenAuth();
              }}
            >
              Sign In / Register
            </button>
          )}
        </div>
      )}
    </header>
  );
}

// ==========================================
// AUTH MODAL
// ==========================================
function AuthModal({ onClose, onSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleGoogleLogin = async () => {
    setError("");
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      onSuccess(result.user);
      onClose();
    } catch (err) {
      setError(err.message || "Google sign-in failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (isRegister) {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim() });
        }
        onSuccess(cred.user);
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        onSuccess(cred.user);
      }
      onClose();
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ticket-overlay" onClick={onClose}>
      <div className="auth-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="close-ticket" onClick={onClose} aria-label="Close modal">
          ✕
        </button>
        <h2>{isRegister ? "Create Rider Account" : "Welcome Back"}</h2>
        <p>
          {isRegister
            ? "Sign up to manage your OTF seats, boarding passes, and freight bookings."
            : "Sign in to access your OTF bookings and saved tickets."}
        </p>

        {error && <div className="booking-error">{error}</div>}

        <button
          type="button"
          className="google-btn"
          onClick={handleGoogleLogin}
          disabled={loading}
        >
          <span>Continue with Google</span>
        </button>

        <div className="auth-divider">
          <span>or use email</span>
        </div>

        <form className="auth-form" onSubmit={handleEmailAuth}>
          {isRegister && (
            <label>
              Full Name
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Manfred Annor"
                required
              />
            </label>
          )}
          <label>
            Email Address
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="rider@oasestransit.org"
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              minLength={6}
              required
            />
          </label>
          <button type="submit" className="primary-button" disabled={loading}>
            {loading ? "Please wait..." : isRegister ? "Create Account" : "Sign In"}
          </button>
        </form>

        <div className="auth-toggle">
          {isRegister ? (
            <>
              Already have an account?{" "}
              <span onClick={() => setIsRegister(false)}>Sign In</span>
            </>
          ) : (
            <>
              New to Oases Transit &amp; Freight?{" "}
              <span onClick={() => setIsRegister(true)}>Create Account</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ==========================================
// LANDSCAPE BOARDING PASS TICKET MODAL (STRICT 1:1 SEAT-TO-TICKET RATIO)
// ==========================================
function TicketModal({ booking, onClose }) {
  const { viewportRef, ticketRef, scale, scaledHeight } = useLandscapeTicketScale();

  if (!booking) return null;

  const rawSeats =
    Array.isArray(booking.seats) && booking.seats.length > 0
      ? booking.seats
      : booking.seat !== undefined && booking.seat !== null
      ? [booking.seat]
      : ["01"];

  const seats = Array.from(new Set(rawSeats.map((s) => String(s).trim()).filter(Boolean)));

  const routeObj =
    ROUTES.find((r) => r.id === booking.routeId) ||
    ROUTES.find((r) => `${r.from} → ${r.to}` === booking.routeLabel) ||
    ROUTES[0];

  const bookingRef = booking.bookingRef || booking.id || "OTF-88421";
  const travelDateLabel = booking.travelDateDisplay || formatDisplayDate(booking.travelDate) || "Upcoming";
  const departureTime = booking.departureTime || routeObj.departure;
  const busName = normalizeExecutiveBusName(booking.busName || routeObj.bus, routeObj.bus);
  const carNumber = booking.carNumber || routeObj.carNumber || "";
  const driverName = booking.driverName || routeObj.driverName || "";
  const terminal = booking.terminal || routeObj.terminal;
  const passengerName = booking.passengerName || "Passenger";
  const luggageIds = Array.isArray(booking.luggageIds) ? booking.luggageIds : [];
  const paymentStatus = booking.paymentStatus || "Pending Verification";
  const isPaid = paymentStatus.toLowerCase() === "paid";

  return (
    <div
      className="ticket-overlay boarding-print-overlay otf-ticket-modal-root"
      onClick={onClose}
    >
      <div className="ticket-modal-wrapper" onClick={(e) => e.stopPropagation()}>
        <div className="ticket-mode-switcher no-print">
          <button type="button" className="mode-btn active">
            Landscape Boarding Pass ({seats.length} {seats.length === 1 ? "Seat = 1 Ticket" : "Seats"})
          </button>
          <button type="button" className="mode-btn" onClick={onClose}>
            Close Preview
          </button>
        </div>

        <div className="tickets-print-area otf-printable-ticket-area">
          {seats.map((seatNum, idx) => (
            <div
              key={`${bookingRef}-seat-${seatNum}`}
              ref={idx === 0 ? viewportRef : null}
              className="ticket-landscape-viewport otf-print-ticket-slot"
              style={{ height: `${scaledHeight}px` }}
            >
              <div
                ref={idx === 0 ? ticketRef : null}
                className="boarding-pass physical-ticket otf-landscape-ticket otf-print-ticket-card"
                style={{
                  width: "740px",
                  minHeight: "330px",
                  height: "auto",
                  overflow: "visible",
                  transform: `scale(${scale})`,
                  transformOrigin: "top left"
                }}
              >
                <div className="ticket-left-col" aria-hidden="true">
                  <div className="vertical-barcode">
                    {Array.from({ length: 24 }).map((_, bIdx) => (
                      <i key={bIdx} />
                    ))}
                  </div>
                </div>

                <div className="ticket-right-col">
                  <div className="ticket-header-row">
                    <div className="boarding-title">BOARDING PASS</div>
                    <div className="ticket-brand">
                      <div className="ticket-logo">OTF</div>
                      <div>
                        <strong>OTF TRANSIT</strong>
                        <span>OASES TRANSIT &amp; FREIGHT</span>
                      </div>
                    </div>
                    <div className="star-alliance">{isPaid ? "CONFIRMED" : paymentStatus.toUpperCase()}</div>
                  </div>

                  <div className="ticket-booking-code">
                    <span>REF</span>
                    <strong>{bookingRef}</strong>
                    {carNumber && <span>CAR: {carNumber}</span>}
                    {driverName && <span>DRIVER: {driverName}</span>}
                    <div className="passenger-name">{passengerName}</div>
                  </div>

                  <div className="ticket-table">
                    <div className="table-header">
                      <span>FROM</span>
                      <span>TO</span>
                      <span>DATE</span>
                      <span>TERMINAL</span>
                      <span>COACH</span>
                      <span>SEAT</span>
                      <span>TIME</span>
                      <span>FARE</span>
                    </div>
                    <div className="table-row main-row">
                      <span>
                        <strong>{routeObj.from}</strong>
                        <small>{routeObj.code.split("-")[0]}</small>
                      </span>
                      <span>
                        <strong>{routeObj.to}</strong>
                        <small>{routeObj.code.split("-")[1]}</small>
                      </span>
                      <span>
                        <strong>{travelDateLabel}</strong>
                        <small>{paymentStatus}</small>
                      </span>
                      <span>
                        <small>{terminal}</small>
                      </span>
                      <span>
                        <small>{busName}</small>
                      </span>
                      <span>
                        <strong className="highlight-seat">#{seatNum}</strong>
                      </span>
                      <span>
                        <strong>{departureTime}</strong>
                      </span>
                      <span>
                        <strong>
                          GHC {Math.round((Number(booking.amount) || routeObj.price) / seats.length)}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {booking.includeSnack && (
                    <div className="ticket-snack-tag">✓ Snack Included</div>
                  )}

                  {luggageIds.length > 0 && (
                    <div className="ticket-snack-tag">
                      Luggage Tags: {luggageIds.join(", ")}
                    </div>
                  )}

                  <div className="ticket-stamp" aria-hidden="true">
                    <div className="stamp-inner">
                      <span>OASES TRANSIT</span>
                      <strong>{isPaid ? "CONFIRMED" : paymentStatus.toUpperCase()}</strong>
                      <span>EXECUTIVE</span>
                    </div>
                  </div>

                  <div className="ticket-footer">
                    <div className="footer-left">
                      <span>TICKET ID: <strong>{bookingRef}-{seatNum}</strong></span>
                      <span>
                        {!isPaid
                          ? "Payment pending admin confirmation. Pay at least 24 hours before departure date."
                          : "Please arrive at KNUST Parade Grounds 30 minutes before departure."}
                      </span>
                    </div>
                    <div className="footer-right">
                      <span>oasestransit.org</span>
                      <span>Ticket {idx + 1} of {seats.length}</span>
                    </div>
                  </div>

                  <div className="ticket-warning">
                    {!isPaid
                      ? "Pay at least 24 hrs before departure date else booking will be terminated & reassigned"
                      : "Present this boarding pass with a valid ID at boarding"}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="ticket-actions no-print">
          {isPaid && (
            <button
              type="button"
              className="download-ticket-button"
              onClick={() => window.print()}
            >
              Print / Save Ticket PDF
            </button>
          )}
          <button
            type="button"
            className="done-ticket-button"
            onClick={onClose}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// HOME PAGE
// ==========================================
function HomePage({ activeTrip, dispatchedBuses, totalSeats, selectedRoute, onSelectRoute, onNavigate }) {
  const heroVideoRef = useRef(null);
  const featuredRoute = activeTrip || dispatchedBuses[0] || ROUTES[0];
  const featuredBusName = normalizeExecutiveBusName(featuredRoute.bus, ROUTES[0].bus);
  const activeBusList = dispatchedBuses && dispatchedBuses.length > 0 ? dispatchedBuses : ROUTES;

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || window.innerWidth < 768) return;

    let rafId = null;
    const handleParallax = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const videoEl = heroVideoRef.current;
        if (!videoEl) return;
        const y = Math.min(window.scrollY || 0, 560);
        videoEl.style.transform = `translate3d(0, ${(y * 0.16).toFixed(1)}px, 0) scale(1.03)`;
      });
    };

    window.addEventListener("scroll", handleParallax, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", handleParallax);
    };
  }, []);

  return (
    <div className="page-container home-video-page">
      <section className="hero">
        <div className="hero-video-wrapper" aria-hidden="true">
          <video
            ref={heroVideoRef}
            className="hero-bg-video"
            src="/hero-video.mp4"
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
          />
          <div className="hero-video-overlay" />
        </div>

        <div className="hero-content">
          <span className="hero-badge">Oases Transit &amp; Freight • Executive Coaches</span>
          <h1>Move Across Ghana With Confidence</h1>
          <p>
            Scheduled Executive coach departures from KNUST Parade Grounds in Kumasi to Circle, Tema, and Kasoa—plus dependable parcel and freight transit.
          </p>

          <div className="hero-actions">
            <MagneticButton
              className="primary-button"
              onClick={() => onNavigate("/book")}
            >
              Book a Seat
            </MagneticButton>
            <MagneticButton
              className="secondary-button"
              onClick={() => onNavigate("/freight")}
            >
              Send Freight
            </MagneticButton>
          </div>

          <div className="hero-stats">
            <div>
              <strong>GHC 200</strong>
              <span>Kumasi → Circle</span>
            </div>
            <div>
              <strong>GHC 230</strong>
              <span>Tema &amp; Kasoa</span>
            </div>
            <div>
              <strong>{activeBusList.length} Active</strong>
              <span>Dispatched Buses</span>
            </div>
          </div>
        </div>

        <div
          className="hero-glass-card"
          onClick={() => {
            onSelectRoute(featuredRoute);
            onNavigate("/book");
          }}
        >
          <div className="glass-header">
            <span className="live-dot" />
            <p>
              Featured Coach • {featuredBusName}
              {featuredRoute.carNumber ? ` (${featuredRoute.carNumber})` : ""}
            </p>
          </div>

          <div className="glass-route otf-straight-route">
            <div className="route-point">
              <div className="route-point-head">
                <span className="dot origin" />
                <p>{featuredRoute.from}</p>
              </div>
              <small>{featuredRoute.departure}</small>
            </div>

            <div className="route-line-animation otf-straight-track" aria-hidden="true">
              <div className="line otf-solid-straight-line" />
              <ArtisticCoachGlider />
            </div>

            <div className="route-point route-point-end">
              <div className="route-point-head">
                <p>{featuredRoute.to}</p>
                <span className="dot destination" />
              </div>
              <small>
                {featuredRoute.driverName
                  ? `Driver: ${featuredRoute.driverName}`
                  : featuredRoute.duration}
              </small>
            </div>
          </div>

          <div className="glass-footer">
            <div>
              <small>Standard Fare</small>
              <strong>GHC {featuredRoute.price}</strong>
            </div>
            <div>
              <small>Coach Capacity</small>
              <strong>{featuredRoute.totalSeats || totalSeats} Seats</strong>
            </div>
          </div>

          <div className="explore-hint">Tap to pick a seat &amp; travel date →</div>
        </div>
      </section>

      <GhanaRouteMap
        dispatchedBuses={dispatchedBuses}
        totalSeats={totalSeats}
        selectedRouteId={selectedRoute?.id || featuredRoute.id}
        onSelectRoute={onSelectRoute}
        onNavigate={onNavigate}
      />

      <JourneyThroughGhana
        dispatchedBuses={dispatchedBuses}
        totalSeats={totalSeats}
        onSelectRoute={onSelectRoute}
        onNavigate={onNavigate}
      />

      <section className="container otf-active-fleet-section">
        <div className="section-heading">
          <div>
            <span className="small-heading">Currently Active Buses</span>
            <h2>Select From Active Dispatched Buses</h2>
          </div>
          <p>
            Up to 3 Executive coaches can be dispatched for Kumasi → Circle, Kumasi → Tema, and Kumasi → Kasoa.
          </p>
        </div>

        <div className="route-grid">
          {activeBusList.map((busItem) => {
            const isSelected = featuredRoute.id === busItem.id;
            const busCapacity = busItem.totalSeats || totalSeats;
            return (
              <div
                key={busItem.id}
                className={`route-card ${isSelected ? "active-route" : ""}`}
                onClick={() => {
                  onSelectRoute(busItem);
                  onNavigate("/book");
                }}
              >
                <div className="route-card-top">
                  <div className="route-icon" aria-hidden="true">🚌</div>
                  <div className="route-price">GHC {busItem.price}</div>
                </div>
                <h3>{busItem.from} → {busItem.to}</h3>
                <p>
                  {normalizeExecutiveBusName(busItem.bus)}
                  {busItem.carNumber ? ` (${busItem.carNumber})` : ""} • Departs {busItem.departure}
                </p>
                {busItem.driverName && (
                  <p className="route-driver-line">
                    Driver: {busItem.driverName}
                  </p>
                )}
                <div className="route-card-bottom">
                  <span>{busCapacity}-Seat Executive</span>
                  <span>Select Bus →</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

// ==========================================
// SEAT BOOKING PAGE (MANUAL MOMO POP-UP + WHATSAPP PROOF + DONE + PAY LATER)
// ==========================================
function BookingPage({
  selectedRoute,
  onSelectRoute,
  dispatchedBuses,
  totalSeats,
  user,
  onOpenAuth,
  onBookingCompleted,
  onNavigateToBookings,
  referralCode,
  availableDates
}) {
  const [travelDate, setTravelDate] = useState(null);
  const [showDateModal, setShowDateModal] = useState(false);
  const [pendingSeatAfterDate, setPendingSeatAfterDate] = useState(null);
  const [bookedSeats, setBookedSeats] = useState([]);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [passengerName, setPassengerName] = useState(user?.displayName || "");
  const [passengerPhone, setPassengerPhone] = useState("");
  const [passengerEmail, setPassengerEmail] = useState(user?.email || "");
  const [luggageCount, setLuggageCount] = useState(0);
  const [includeSnack, setIncludeSnack] = useState(false);
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoMsg, setPromoMsg] = useState({ type: "", text: "" });
  const [paymentChoice, setPaymentChoice] = useState("momo");
  const [showMomoModal, setShowMomoModal] = useState(false);
  const [momoCopied, setMomoCopied] = useState(false);
  const [pendingConfirmationModal, setPendingConfirmationModal] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const activeBusList = dispatchedBuses && dispatchedBuses.length > 0 ? dispatchedBuses : ROUTES;
  const currentBusObj =
    activeBusList.find((b) => b.id === selectedRoute.id) ||
    ROUTES.find((r) => r.id === selectedRoute.id) ||
    selectedRoute;

  const effectiveSeats = clampBusSeats(currentBusObj.totalSeats || totalSeats);
  const executiveBusName = normalizeExecutiveBusName(currentBusObj.bus, "OTF Executive 01");

  useEffect(() => {
    if (user) {
      if (!passengerName && user.displayName) setPassengerName(user.displayName);
      if (!passengerEmail && user.email) setPassengerEmail(user.email);
    }
  }, [user, passengerName, passengerEmail]);

  useEffect(() => {
    setSelectedSeats((prev) => prev.filter((s) => s >= 1 && s <= effectiveSeats));
  }, [effectiveSeats]);

  const dateKey = travelDate ? formatDateKey(travelDate) : "";

  useEffect(() => {
    setSelectedSeats([]);
    setErrorMsg("");
    if (!dateKey) {
      setBookedSeats([]);
      return;
    }

    const qRef = query(
      collection(db, "bookings"),
      where("routeId", "==", currentBusObj.id),
      where("travelDate", "==", dateKey)
    );

    const unsubscribe = onSnapshot(
      qRef,
      (snapshot) => {
        const taken = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (Array.isArray(data.seats)) {
            taken.push(...data.seats);
          } else if (data.seat) {
            taken.push(data.seat);
          }
        });
        setBookedSeats(taken);

        if (
          pendingSeatAfterDate &&
          pendingSeatAfterDate <= effectiveSeats &&
          !taken.includes(pendingSeatAfterDate)
        ) {
          setSelectedSeats([pendingSeatAfterDate]);
        }
        setPendingSeatAfterDate(null);
      },
      (err) => {
        console.error("Error listening to booked seats:", err);
      }
    );

    return () => unsubscribe();
  }, [currentBusObj.id, dateKey, effectiveSeats]);

  const hasConfiguredDates = Array.isArray(availableDates) && availableDates.length > 0;

  useEffect(() => {
    if (travelDate && hasConfiguredDates && !availableDates.includes(formatDateKey(travelDate))) {
      setTravelDate(null);
      setSelectedSeats([]);
    }
  }, [availableDates, hasConfiguredDates, travelDate]);

  const isDateAllowed = (date) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const check = new Date(date);
    check.setHours(0, 0, 0, 0);
    if (check < today) return false;
    if (!hasConfiguredDates) return true;
    return availableDates.includes(formatDateKey(check));
  };

  const handleDatePicked = (date) => {
    setTravelDate(date);
    setShowDateModal(false);
    setErrorMsg("");
  };

  const toggleSeat = (seatNum) => {
    if (!travelDate) {
      setPendingSeatAfterDate(seatNum);
      setShowDateModal(true);
      return;
    }
    if (bookedSeats.includes(seatNum)) return;
    setErrorMsg("");
    setSelectedSeats((prev) =>
      prev.includes(seatNum) ? prev.filter((s) => s !== seatNum) : [...prev, seatNum]
    );
  };

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setPromoMsg({ type: "error", text: "Enter a promo code first." });
      return;
    }
    if (PROMO_CODES[code]) {
      setAppliedPromo({ code, ...PROMO_CODES[code] });
      setPromoMsg({ type: "success", text: `Applied ${code} (${PROMO_CODES[code].label})` });
    } else {
      setAppliedPromo(null);
      setPromoMsg({ type: "error", text: "Invalid promo code." });
    }
  };

  const uniqueSelectedSeats = Array.from(new Set(selectedSeats));
  const seatCount = uniqueSelectedSeats.length;
  const baseFareTotal = seatCount * currentBusObj.price;
  const subtotal = baseFareTotal;
  const discountAmount = appliedPromo
    ? Math.round((subtotal * appliedPromo.discountPercent) / 100)
    : 0;
  const finalAmount = Math.max(0, subtotal - discountAmount);

  const takenWithinCapacity = bookedSeats.filter((s) => s >= 1 && s <= effectiveSeats);
  const isBusFull = takenWithinCapacity.length >= effectiveSeats;

  const finalizeBookingInFirestore = async (
    paymentRef,
    paymentChannel,
    paymentStatus,
    bookingStatus = "Confirmed"
  ) => {
    const bookingRef = `OTF-${Math.floor(100000 + Math.random() * 900000)}`;
    const parsedLuggage = Math.max(0, Math.floor(Number(luggageCount) || 0));
    const luggageIds = Array.from({ length: parsedLuggage }, (_, i) =>
      `${bookingRef}-BAG${i + 1}`
    );

    const record = {
      bookingRef,
      userId: user?.uid || "guest",
      passengerName: passengerName.trim(),
      passengerPhone: passengerPhone.trim(),
      passengerEmail: passengerEmail.trim() || user?.email || "guest@oasestransit.org",
      routeId: currentBusObj.id,
      routeLabel: `${currentBusObj.from} → ${currentBusObj.to}`,
      busName: executiveBusName,
      busCapacity: effectiveSeats,
      departureTime: currentBusObj.departure,
      driverName: currentBusObj.driverName || "",
      carNumber: currentBusObj.carNumber || "",
      terminal: currentBusObj.terminal,
      travelDate: dateKey,
      travelDateDisplay: formatDisplayDate(travelDate),
      seats: uniqueSelectedSeats,
      seatCount: uniqueSelectedSeats.length,
      luggageCount: parsedLuggage,
      luggageIds,
      includeSnack,
      promoCode: appliedPromo?.code || null,
      discountAmount,
      amount: finalAmount,
      paymentMethod: paymentChannel,
      paymentStatus,
      paymentRef,
      coordinatorCode: referralCode || null,
      status: bookingStatus,
      archivedForCustomer: false,
      archivedAt: null,
      customerRetainUntil: null,
      createdAt: new Date().toISOString()
    };

    const docRef = await addDoc(collection(db, "bookings"), record);

    if (luggageIds.length > 0) {
      await addDoc(collection(db, "luggageTickets"), {
        bookingId: docRef.id,
        bookingRef,
        passengerName: record.passengerName,
        passengerPhone: record.passengerPhone,
        routeLabel: record.routeLabel,
        travelDate: record.travelDate,
        travelDateDisplay: record.travelDateDisplay,
        luggageIds,
        luggageCount: record.luggageCount,
        createdAt: record.createdAt
      });
    }

    if (referralCode) {
      await addDoc(collection(db, "referralRegistrations"), {
        coordinatorCode: referralCode,
        bookingRef,
        passengerName: record.passengerName,
        passengerPhone: record.passengerPhone,
        routeLabel: record.routeLabel,
        travelDate: record.travelDate,
        seatCount: uniqueSelectedSeats.length,
        amount: finalAmount,
        paymentStatus,
        createdAt: record.createdAt
      });
    }

    return { id: docRef.id, ...record };
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!travelDate) {
      setShowDateModal(true);
      setErrorMsg("Please select a travel date first.");
      return;
    }
    if (uniqueSelectedSeats.length === 0) {
      setErrorMsg("Please select at least one available seat on the Executive bus.");
      return;
    }
    if (!passengerName.trim() || !passengerPhone.trim()) {
      setErrorMsg("Please enter passenger full name and phone number.");
      return;
    }

    if (paymentChoice === "momo") {
      setShowMomoModal(true);
      return;
    }

    setSubmitting(true);
    try {
      const unpaidRef = `OTF-UNPAID-${Date.now().toString().slice(-6)}`;
      const completed = await finalizeBookingInFirestore(
        unpaidRef,
        "Pay Later (Unpaid Reservation)",
        "Unpaid",
        "Unpaid Reservation"
      );
      setSubmitting(false);
      setSelectedSeats([]);
      onBookingCompleted(completed);
    } catch (err) {
      setSubmitting(false);
      setErrorMsg(err.message || "Unable to complete booking.");
    }
  };

  const handleCopyMomoNumber = async () => {
    try {
      await navigator.clipboard.writeText(MOMO_NUMBER);
      setMomoCopied(true);
      setTimeout(() => setMomoCopied(false), 2200);
    } catch {
      setMomoCopied(false);
    }
  };

  const handleConfirmManualMomoDone = async () => {
    setSubmitting(true);
    setErrorMsg("");
    try {
      const momoRef = `OTF-MOMO-${Date.now().toString().slice(-6)}`;
      const completed = await finalizeBookingInFirestore(
        momoRef,
        "Manual Mobile Money (MTN / Telecel)",
        "Pending Verification",
        "Awaiting Admin Confirmation"
      );
      setSubmitting(false);
      setShowMomoModal(false);
      setSelectedSeats([]);
      setPendingConfirmationModal(completed);
    } catch (err) {
      setSubmitting(false);
      setErrorMsg(err.message || "Unable to submit your payment confirmation.");
    }
  };

  return (
    <div className="page-container container">
      {showDateModal && (
        <div
          className="seat-date-modal-backdrop"
          onClick={() => setShowDateModal(false)}
        >
          <div
            className="seat-date-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="seat-date-modal-close"
              onClick={() => setShowDateModal(false)}
              aria-label="Close date selector"
            >
              ✕
            </button>
            <span className="seat-date-modal-badge">TRAVEL DATE</span>
            <h3>Select Travel Date</h3>
            <p>
              Choose your departure date for <strong>{currentBusObj.from} → {currentBusObj.to}</strong> to see available seats.
            </p>
            <div className="seat-date-modal-calendar">
              <DatePicker
                selected={travelDate}
                onChange={handleDatePicked}
                filterDate={isDateAllowed}
                inline
              />
            </div>
          </div>
        </div>
      )}

      {/* MANUAL MOBILE MONEY POP-UP MODAL */}
      {showMomoModal && (
        <div
          className="ticket-overlay"
          onClick={() => !submitting && setShowMomoModal(false)}
        >
          <div
            className="otf-momo-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="close-ticket"
              disabled={submitting}
              onClick={() => setShowMomoModal(false)}
              aria-label="Close payment instructions"
            >
              ✕
            </button>

            <span className="otf-momo-badge">MOBILE MONEY PAYMENT</span>
            <h3>Pay GHC {finalAmount} via Mobile Money</h3>
            <p className="otf-momo-sub">
              Send the exact fare to the MoMo number below using MTN or Telecel, send proof of receipt on WhatsApp, then select <strong>Done</strong>.
            </p>

            <div className="otf-momo-number-box">
              <div>
                <small>MOMO NUMBER</small>
                <strong>{MOMO_NUMBER}</strong>
                <span>Account Name: {MOMO_ACCOUNT_NAME}</span>
              </div>
              <button
                type="button"
                className="apply-btn"
                onClick={handleCopyMomoNumber}
              >
                {momoCopied ? "Copied ✓" : "Copy Number"}
              </button>
            </div>

            <div className="otf-momo-networks-grid">
              <div className="otf-network-card is-mtn">
                <div className="otf-network-title">
                  <span className="otf-network-dot" />
                  <strong>How to Pay on MTN</strong>
                </div>
                <ol>
                  <li>Dial <strong>*170#</strong> on your MTN phone.</li>
                  <li>Select <strong>1) Transfer Money</strong> → <strong>1) MoMo User</strong>.</li>
                  <li>Enter MoMo Number: <strong>{MOMO_NUMBER}</strong>.</li>
                  <li>Enter Amount: <strong>GHC {finalAmount}</strong>.</li>
                  <li>Enter Reference: <strong>OASES</strong> &amp; confirm with your PIN.</li>
                </ol>
              </div>

              <div className="otf-network-card is-telecel">
                <div className="otf-network-title">
                  <span className="otf-network-dot" />
                  <strong>How to Pay on Telecel</strong>
                </div>
                <ol>
                  <li>Dial <strong>*110#</strong> on your Telecel phone.</li>
                  <li>Select <strong>1) Send Money</strong> → <strong>Other Networks</strong>.</li>
                  <li>Enter MoMo Number: <strong>{MOMO_NUMBER}</strong>.</li>
                  <li>Enter Amount: <strong>GHC {finalAmount}</strong>.</li>
                  <li>Enter Reference: <strong>OASES</strong> &amp; confirm with your PIN.</li>
                </ol>
              </div>
            </div>

            <div className="otf-momo-whatsapp-box">
              <p>
                <strong>Send Proof of Receipt on WhatsApp</strong><br />
                After making payment, send your screenshot or receipt to our WhatsApp link below:
              </p>
              <a
                href={PAYMENT_WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="primary-button whatsapp-group-btn otf-momo-wa-link"
              >
                Send Proof of Receipt on WhatsApp →
              </a>
            </div>

            {errorMsg && <div className="booking-error">{errorMsg}</div>}

            <div className="otf-momo-actions">
              <button
                type="button"
                className="payment-button"
                disabled={submitting}
                onClick={handleConfirmManualMomoDone}
              >
                {submitting ? "Submitting..." : "Done"}
              </button>
              <button
                type="button"
                className="secondary-button"
                disabled={submitting}
                onClick={() => setShowMomoModal(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POST-"DONE" CONFIRMATION POP-UP */}
      {pendingConfirmationModal && (
        <div
          className="ticket-overlay"
          onClick={() => setPendingConfirmationModal(null)}
        >
          <div
            className="otf-momo-confirm-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="otf-confirm-check-circle" aria-hidden="true">✓</div>
            <span className="otf-momo-badge">PAYMENT SENT FOR CONFIRMATION</span>
            <h3>Check Your My Bookings Page</h3>
            <p>
              Your booking (<strong>{pendingConfirmationModal.bookingRef}</strong>) for{" "}
              <strong>{pendingConfirmationModal.routeLabel}</strong> (Seat{" "}
              <strong>{pendingConfirmationModal.seats?.join(", ")}</strong>) has been sent to the admin for payment confirmation.
            </p>
            <div className="booking-deadline-notice" style={{ textAlign: "left" }}>
              <strong>What Happens Next:</strong> Please check your <strong>My Bookings</strong> page. Once the admin confirms your payment, it will show as <strong>Confirmed</strong> there and you will be able to print your ticket.
            </div>
            {!user && (
              <p style={{ fontSize: "13px", marginTop: "10px" }}>
                <em>Sign in with your account so your booking appears under My Bookings.</em>
              </p>
            )}
            <div className="otf-momo-actions" style={{ marginTop: "18px" }}>
              <button
                type="button"
                className="payment-button"
                onClick={() => {
                  setPendingConfirmationModal(null);
                  if (user) {
                    onNavigateToBookings();
                  } else {
                    onOpenAuth();
                  }
                }}
              >
                {user ? "Go to My Bookings" : "Sign In & Check My Bookings"}
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setPendingConfirmationModal(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="booking-header">
        <span className="small-heading">Executive Seat &amp; Luggage Reservation</span>
        <h2>Reserve Your Seat</h2>
        <p>
          {travelDate
            ? `${currentBusObj.from} → ${currentBusObj.to} on ${formatDisplayDate(travelDate)} (${currentBusObj.departure} • ${effectiveSeats}-Seat Executive Coach)`
            : `Select from active dispatched buses and tap any seat on the ${effectiveSeats}-seat Executive bus to pick your travel date.`}
        </p>
      </div>

      {referralCode && (
        <div className="referral-banner" style={{ marginBottom: "20px" }}>
          Coordinator Referral Active: <strong>{referralCode}</strong>
        </div>
      )}

      <div className="booking-layout">
        <div className="seat-area">
          <div className="bus-label">
            FRONT • {executiveBusName.toUpperCase()}
            {currentBusObj.carNumber ? ` (${currentBusObj.carNumber})` : ""} • {effectiveSeats} SEATS
          </div>

          {travelDate && isBusFull ? (
            <div className="bus-full-alert">
              <h3>Bus Fully Booked</h3>
              <p>All {effectiveSeats} seats on {formatDisplayDate(travelDate)} are taken. Try another date.</p>
              <button
                type="button"
                className="primary-button"
                style={{ marginTop: "14px" }}
                onClick={() => setShowDateModal(true)}
              >
                Pick Another Date
              </button>
            </div>
          ) : (
            <div className="bus-seat-layout otf-cabin-layout">
              <div className="driver-area otf-cabin-driver-row">
                <span className="otf-corridor-head-label">AISLE</span>
                <span className="otf-driver-badge">DRIVER</span>
              </div>

              <div className="otf-cabin-rows" role="grid" aria-label="Executive coach seating chart">
                {Array.from(
                  { length: Math.ceil(effectiveSeats / 3) },
                  (_, rowIdx) => {
                    const col1Seat = rowIdx * 3 + 1;
                    const col2Seat = rowIdx * 3 + 2;
                    const col3Seat = rowIdx * 3 + 3;

                    const renderCabinSeat = (seatNum) => {
                      const isBooked =
                        Boolean(travelDate) && bookedSeats.includes(seatNum);
                      const isSelected = uniqueSelectedSeats.includes(seatNum);
                      return (
                        <button
                          key={seatNum}
                          type="button"
                          disabled={isBooked}
                          onClick={() => toggleSeat(seatNum)}
                          style={{ "--seat-delay": `${Math.min(seatNum * 14, 420)}ms` }}
                          className={`seat otf-cabin-seat ${
                            isBooked ? "booked-seat" : ""
                          } ${isSelected ? "selected-seat is-popping" : ""}`}
                        >
                          {seatNum}
                        </button>
                      );
                    };

                    return (
                      <div
                        key={`cabin-row-${rowIdx}`}
                        role="row"
                        className="otf-cabin-row"
                        style={{ "--row-delay": `${Math.min(rowIdx * 30, 360)}ms` }}
                      >
                        <div className="otf-cabin-left-pair">
                          {renderCabinSeat(col1Seat)}
                          {col2Seat <= effectiveSeats ? (
                            renderCabinSeat(col2Seat)
                          ) : (
                            <span className="otf-seat-placeholder" aria-hidden="true" />
                          )}
                        </div>

                        <div className="otf-cabin-corridor" aria-hidden="true">
                          <span className="otf-corridor-line" />
                        </div>

                        <div className="otf-cabin-right-single">
                          {col3Seat <= effectiveSeats ? (
                            renderCabinSeat(col3Seat)
                          ) : (
                            <span className="otf-seat-placeholder" aria-hidden="true" />
                          )}
                        </div>
                      </div>
                    );
                  }
                )}
              </div>

              <div className="seat-legend">
                <span><i className="legend available" /> Available ({effectiveSeats - takenWithinCapacity.length})</span>
                <span><i className="legend selected" /> Selected ({seatCount})</span>
                <span><i className="legend booked" /> Booked ({takenWithinCapacity.length})</span>
              </div>
            </div>
          )}
        </div>

        <form className="booking-form upgraded-booking-form" onSubmit={handleCheckout}>
          <div className="form-top">
            <span className="small-heading">Passenger Details</span>
            <h3>Complete Booking</h3>
          </div>

          {!user && (
            <div className="login-prompt">
              Have an account? <span onClick={onOpenAuth}>Sign in</span> to view &amp; print your confirmed ticket on <strong>My Bookings</strong>.
            </div>
          )}

          {errorMsg && <div className="booking-error">{errorMsg}</div>}

          <div className="booking-form-group">
            <div className="booking-group-label">Active Bus &amp; Travel Date</div>
            <div className="route-date-row">
              <label>
                Active Bus ({activeBusList.length} Available)
                <div className="otf-route-select-wrap">
                  <select
                    className="otf-route-select"
                    value={currentBusObj.id}
                    onChange={(e) => {
                      const found = activeBusList.find((r) => r.id === e.target.value);
                      if (found) onSelectRoute(found);
                    }}
                  >
                    {activeBusList.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.from} → {r.to} • {r.departure} (GHC {r.price})
                      </option>
                    ))}
                  </select>
                  <span className="otf-select-chevron" aria-hidden="true">▾</span>
                </div>
              </label>

              <label>
                Travel Date
                <button
                  type="button"
                  className="otf-date-trigger-btn"
                  onClick={() => setShowDateModal(true)}
                >
                  <span>{travelDate ? formatDisplayDate(travelDate) : "Pick Date"}</span>
                  <span className="otf-date-cal-icon" aria-hidden="true">📅</span>
                </button>
              </label>
            </div>
          </div>

          <div className="booking-form-group">
            <div className="booking-group-label">Passenger &amp; Luggage</div>
            <label>
              Passenger Full Name
              <input
                type="text"
                value={passengerName}
                onChange={(e) => setPassengerName(e.target.value)}
                placeholder="Enter full name"
                required
              />
            </label>

            <div className="booking-fields-grid">
              <label>
                Phone Number
                <input
                  type="tel"
                  value={passengerPhone}
                  onChange={(e) => setPassengerPhone(e.target.value)}
                  placeholder="024 XXX XXXX"
                  required
                />
              </label>

              <label>
                Email (For Receipt)
                <input
                  type="email"
                  value={passengerEmail}
                  onChange={(e) => setPassengerEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </label>
            </div>

            <label>
              Checked Luggage Bags (Number of Bags)
              <input
                type="number"
                min="0"
                step="1"
                value={luggageCount}
                onChange={(e) => setLuggageCount(e.target.value)}
                placeholder="0, 1, 2, 3..."
              />
            </label>
          </div>

          <div className="snack-card">
            <div className="snack-header">
              <div className="snack-icon-wrapper" aria-hidden="true">🥤</div>
              <div className="snack-text">
                <div className="snack-title-row">
                  <strong>Onboard Snack</strong>
                  <span className="snack-badge">{includeSnack ? "Accepted" : "Declined"}</span>
                </div>
                <p>Choose whether to accept or decline the onboard snack</p>
              </div>
            </div>
            <div className="snack-choice-row">
              <button
                type="button"
                className={includeSnack ? "primary-button" : "secondary-button"}
                style={{ padding: "8px 14px" }}
                onClick={() => setIncludeSnack(true)}
              >
                Accept Snack
              </button>
              <button
                type="button"
                className={!includeSnack ? "primary-button" : "secondary-button"}
                style={{ padding: "8px 14px" }}
                onClick={() => setIncludeSnack(false)}
              >
                No Snack
              </button>
            </div>
          </div>

          <div className="promo-section">
            <label htmlFor="promo-code-input">Promo Code</label>
            <div className="promo-input-group">
              <input
                id="promo-code-input"
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder="OASIS10 or KNUST5"
              />
              <button
                type="button"
                className="apply-btn"
                onClick={handleApplyPromo}
              >
                Apply
              </button>
            </div>
            {promoMsg.text && (
              <span className={`promo-message ${promoMsg.type}`}>{promoMsg.text}</span>
            )}
          </div>

          <div className="payment-options-section">
            <span className="payment-option-title">Booking &amp; Payment Option</span>
            <div className="payment-radio-group">
              <label
                className={`payment-radio-card ${paymentChoice === "momo" ? "selected" : ""}`}
              >
                <input
                  type="radio"
                  name="payChoice"
                  value="momo"
                  checked={paymentChoice === "momo"}
                  onChange={() => setPaymentChoice("momo")}
                />
                <div className="radio-content">
                  <strong>Pay Now (Mobile Money — MTN &amp; Telecel)</strong>
                  <span>View MoMo number, send proof on WhatsApp &amp; get confirmed</span>
                </div>
              </label>

              <label
                className={`payment-radio-card ${paymentChoice === "unpaid" ? "selected" : ""}`}
              >
                <input
                  type="radio"
                  name="payChoice"
                  value="unpaid"
                  checked={paymentChoice === "unpaid"}
                  onChange={() => setPaymentChoice("unpaid")}
                />
                <div className="radio-content">
                  <strong>Reserve Seat Without Paying (Pay Later)</strong>
                  <span>Hold your seat now and complete payment before departure</span>
                </div>
              </label>
            </div>

            <div className="booking-deadline-notice">
              <strong>Important Payment Policy:</strong> All seat reservations must be paid at least <strong>24 hours before the departure date</strong>, otherwise the reservation will be terminated and given to somebody else.
            </div>
          </div>

          <div className="booking-summary">
            <div>
              <span>Selected Bus</span>
              <strong>{currentBusObj.from} → {currentBusObj.to} ({currentBusObj.departure})</strong>
            </div>
            <div>
              <span>Selected Seats (1:1 Ticket Ratio)</span>
              <strong>
                {seatCount > 0
                  ? `${uniqueSelectedSeats.join(", ")} (${seatCount} ${seatCount === 1 ? "Ticket" : "Tickets"})`
                  : "None"}
              </strong>
            </div>
            <div>
              <span>Seat Fare ({seatCount} × GHC {currentBusObj.price})</span>
              <strong>GHC {baseFareTotal}</strong>
            </div>
            <div>
              <span>Checked Luggage Bags</span>
              <strong>{Math.max(0, Math.floor(Number(luggageCount) || 0))}</strong>
            </div>
            <div>
              <span>Snack Preference</span>
              <strong>{includeSnack ? "Accepted" : "Declined"}</strong>
            </div>
            {discountAmount > 0 && (
              <div className="discount-row">
                <span>Promo ({appliedPromo.code})</span>
                <strong>-GHC {discountAmount}</strong>
              </div>
            )}
            <div className="total-row">
              <span>Total Fare</span>
              <strong>GHC {finalAmount}</strong>
            </div>
          </div>

          <MagneticButton
            type="submit"
            className="payment-button"
            disabled={submitting || seatCount === 0}
          >
            {submitting
              ? "Processing..."
              : paymentChoice === "momo"
              ? `Pay Now — GHC ${finalAmount} (Mobile Money)`
              : `Confirm Unpaid Reservation (GHC ${finalAmount})`}
          </MagneticButton>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// FREIGHT PAGE
// ==========================================
function FreightPage({ user }) {
  const [senderName, setSenderName] = useState(user?.displayName || "");
  const [senderPhone, setSenderPhone] = useState("");
  const [receiverName, setReceiverName] = useState("");
  const [receiverPhone, setReceiverPhone] = useState("");
  const [corridorId, setCorridorId] = useState(ROUTES[0].id);
  const [quantities, setQuantities] = useState({});
  const [step, setStep] = useState("form");
  const [receipt, setReceipt] = useState(null);
  const [saving, setSaving] = useState(false);

  const updateQty = (itemId, nextVal) => {
    const clamped = Math.max(0, Math.min(99, Number(nextVal) || 0));
    setQuantities((prev) => ({ ...prev, [itemId]: clamped }));
  };

  const selectedItems = FREIGHT_ITEMS.filter((item) => (quantities[item.id] || 0) > 0).map(
    (item) => ({
      ...item,
      qty: quantities[item.id],
      lineTotal: quantities[item.id] * item.rate
    })
  );

  const totalCost = selectedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const corridor = ROUTES.find((r) => r.id === corridorId) || ROUTES[0];

  const handleConfirmFreight = async (e) => {
    e.preventDefault();
    if (!senderName.trim() || !senderPhone.trim() || !receiverName.trim() || !receiverPhone.trim()) {
      return;
    }
    if (selectedItems.length === 0) return;

    setSaving(true);
    const trackingRef = `OTF-FRT-${Math.floor(100000 + Math.random() * 900000)}`;
    const payload = {
      trackingRef,
      userId: user?.uid || "guest",
      senderName: senderName.trim(),
      senderPhone: senderPhone.trim(),
      receiverName: receiverName.trim(),
      receiverPhone: receiverPhone.trim(),
      corridorId: corridor.id,
      corridorLabel: `${corridor.from} → ${corridor.to}`,
      items: selectedItems,
      totalCost,
      status: "Scheduled",
      createdAt: new Date().toISOString()
    };

    try {
      await addDoc(collection(db, "freightBookings"), payload);
    } catch (err) {
      console.error("Freight save warning:", err);
    } finally {
      setSaving(false);
      setReceipt(payload);
      setStep("receipt");
    }
  };

  if (step === "receipt" && receipt) {
    return (
      <div className="freight-page">
        <div className="freight-receipt-container">
          <div className="freight-receipt">
            <div className="freight-receipt-header">
              <div>
                <h2>OTF Freight Waybill</h2>
                <p>Oases Transit &amp; Freight</p>
              </div>
              <div className="freight-receipt-ref">
                <span>Tracking ID</span>
                <strong>{receipt.trackingRef}</strong>
                <small>{formatDisplayDate(new Date(receipt.createdAt))}</small>
              </div>
            </div>

            <div className="freight-receipt-divider" />

            <div className="freight-receipt-parties">
              <div>
                <span>Sender</span>
                <strong>{receipt.senderName}</strong>
                <p>{receipt.senderPhone}</p>
              </div>
              <div>
                <span>Receiver</span>
                <strong>{receipt.receiverName}</strong>
                <p>{receipt.receiverPhone}</p>
              </div>
            </div>

            <div className="freight-receipt-dest">
              <span>Corridor</span>
              <strong className="otf-single-line-route">{receipt.corridorLabel}</strong>
            </div>

            <table className="freight-receipt-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Qty</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {receipt.items.map((it) => (
                  <tr key={it.id}>
                    <td>{it.name}</td>
                    <td>{it.qty}</td>
                    <td>GHC {it.lineTotal}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="freight-receipt-total">
              <span>Total Freight Charge</span>
              <strong>GHC {receipt.totalCost}</strong>
            </div>

            <div className="freight-receipt-footer">
              <p>Keep this tracking reference for dispatch and pickup verification.</p>
            </div>
          </div>

          <div className="freight-receipt-actions no-print">
            <button
              type="button"
              className="primary-button"
              onClick={() => window.print()}
            >
              Print Waybill
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setQuantities({});
                setStep("form");
              }}
            >
              New Shipment
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="freight-page">
      <div className="freight-hero">
        <span className="freight-tag">Cargo &amp; Parcel Dispatch</span>
        <h1>Send Freight Across Corridors</h1>
        <p>
          Ship parcels, suitcases, and trade goods from KNUST Parade Grounds in Kumasi to Circle, Tema, and Kasoa on scheduled Oases Transit &amp; Freight Executive coaches.
        </p>
      </div>

      <FreightJourneyShowcase selectedCorridor={corridor} />

      <form className="freight-form-section" onSubmit={handleConfirmFreight}>
        <h2>Shipment Details</h2>
        <p>Enter sender, receiver, and parcel quantities below.</p>

        <div className="freight-form-grid">
          <label>
            Sender Name
            <input
              type="text"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="Sender full name"
              required
            />
          </label>
          <label>
            Sender Phone
            <input
              type="tel"
              value={senderPhone}
              onChange={(e) => setSenderPhone(e.target.value)}
              placeholder="024 XXX XXXX"
              required
            />
          </label>
          <label>
            Receiver Name
            <input
              type="text"
              value={receiverName}
              onChange={(e) => setReceiverName(e.target.value)}
              placeholder="Receiver full name"
              required
            />
          </label>
          <label>
            Receiver Phone
            <input
              type="tel"
              value={receiverPhone}
              onChange={(e) => setReceiverPhone(e.target.value)}
              placeholder="024 XXX XXXX"
              required
            />
          </label>
          <label className="freight-full-width">
            Transport Corridor
            <select
              className="otf-route-select otf-freight-corridor-select"
              value={corridorId}
              onChange={(e) => setCorridorId(e.target.value)}
            >
              {ROUTES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.from} → {r.to} ({r.bus})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="freight-items-section">
          <h2>Select Parcels &amp; Cargo</h2>
          <p>Adjust quantities using the stepper buttons.</p>

          <div className="freight-items-list">
            {FREIGHT_ITEMS.map((item) => {
              const qty = quantities[item.id] || 0;
              return (
                <div key={item.id} className="freight-item-row">
                  <div className="freight-item-info">
                    <strong>{item.name}</strong>
                    <span>{item.weight} • GHC {item.rate} each</span>
                  </div>
                  <div className="freight-quantity-stepper">
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => updateQty(item.id, qty - 1)}
                      aria-label={`Decrease ${item.name}`}
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min="0"
                      max="99"
                      value={qty}
                      onChange={(e) => updateQty(item.id, e.target.value)}
                    />
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => updateQty(item.id, qty + 1)}
                      aria-label={`Increase ${item.name}`}
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="freight-weight-note">
- Prices vary based on weight and cargo size at terminal dispatch.
          </p>
        </div>

        <div className="freight-total">
          <span>Estimated Freight Charge</span>
          <strong>GHC {totalCost}</strong>
          <small>{selectedItems.length} item category selected</small>
        </div>

        <MagneticButton
          type="submit"
          className="freight-submit-button"
          disabled={saving || totalCost === 0}
        >
          {saving ? "Generating Waybill..." : `Confirm Freight (GHC ${totalCost})`}
        </MagneticButton>
      </form>
    </div>
  );
}

// ==========================================
// MY BOOKINGS PAGE (CONFIRMED TICKET PRINTING AFTER ADMIN APPROVAL + 30-DAY RETENTION)
// ==========================================
function MyBookingsPage({ user, onOpenAuth, onViewTicket, onNavigate }) {
  const [bookings, setBookings] = useState([]);
  const [filterTab, setFilterTab] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setBookings([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const qRef = query(collection(db, "bookings"), where("userId", "==", user.uid));
    const unsubscribe = onSnapshot(
      qRef,
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        list.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
        setBookings(list.filter((item) => !isBookingExpiredForCustomer(item)));
        setLoading(false);
      },
      (err) => {
        console.error("Bookings fetch error:", err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  if (!user) {
    return (
      <div className="page-container container">
        <div className="empty-state">
          <h3>Sign In to View Your Bookings</h3>
          <p>Check your payment confirmation status and print your boarding pass once confirmed.</p>
          <button type="button" className="primary-button" onClick={onOpenAuth}>
            Sign In Now
          </button>
        </div>
      </div>
    );
  }

  const confirmedBookings = bookings.filter((b) => (b.paymentStatus || "Pending Verification") === "Paid");
  const pendingOrUnpaidBookings = bookings.filter((b) => (b.paymentStatus || "Pending Verification") !== "Paid");

  const visibleBookings =
    filterTab === "confirmed"
      ? confirmedBookings
      : filterTab === "pending"
      ? pendingOrUnpaidBookings
      : bookings;

  return (
    <div className="page-container container">
      <div className="section-heading">
        <div>
          <span className="small-heading">Rider Account</span>
          <h2>My Bookings</h2>
        </div>
        <button
          type="button"
          className="primary-button"
          onClick={() => onNavigate("/book")}
        >
          + Book Another Seat
        </button>
      </div>

      <div className="bookings-filter-tabs">
        <button
          type="button"
          className={filterTab === "all" ? "primary-button" : "secondary-button"}
          onClick={() => setFilterTab("all")}
        >
          All Bookings ({bookings.length})
        </button>
        <button
          type="button"
          className={filterTab === "confirmed" ? "primary-button" : "secondary-button"}
          onClick={() => setFilterTab("confirmed")}
        >
          Confirmed ({confirmedBookings.length})
        </button>
        <button
          type="button"
          className={filterTab === "pending" ? "primary-button" : "secondary-button"}
          onClick={() => setFilterTab("pending")}
        >
          Pending / Unpaid ({pendingOrUnpaidBookings.length})
        </button>
      </div>

      {loading ? (
        <div className="empty-state">
          <h3>Loading your tickets...</h3>
        </div>
      ) : visibleBookings.length === 0 ? (
        <div className="empty-state">
          <h3>No {filterTab === "all" ? "" : filterTab.toUpperCase()} Bookings Yet</h3>
          <p>Reserve a seat on any Executive route and track your payment confirmation here.</p>
          <button
            type="button"
            className="primary-button"
            onClick={() => onNavigate("/book")}
          >
            Book a Seat
          </button>
        </div>
      ) : (
        <div className="bookings-list">
          {visibleBookings.map((b) => {
            const seats = Array.isArray(b.seats) ? b.seats.join(", ") : b.seat;
            const rawPayStatus = b.paymentStatus || "Pending Verification";
            const isConfirmed = rawPayStatus === "Paid";
            const isPendingVerify = rawPayStatus === "Pending Verification";

            return (
              <div key={b.id} className="booking-history-card">
                <div className="bh-header">
                  <div className="bh-badges">
                    <span className="bh-status">
                      {isConfirmed ? "Confirmed" : isPendingVerify ? "Pending Verification" : "Unpaid"}
                    </span>
                    <span
                      className={`bh-payment-badge ${
                        isConfirmed ? "is-paid" : isPendingVerify ? "is-pending" : "is-unpaid"
                      }`}
                    >
                      {isConfirmed ? "Confirmed (Paid)" : rawPayStatus}
                    </span>
                  </div>
                  <span className="bh-date">{b.travelDateDisplay || b.travelDate}</span>
                </div>
                <div className="bh-body">
                  <h3>{b.routeLabel}</h3>
                  <p><strong>Ref:</strong> {b.bookingRef || b.id}</p>
                  <p><strong>Passenger:</strong> {b.passengerName}</p>
                  <p><strong>Seats:</strong> {seats}</p>
                  <p><strong>Fare:</strong> GHC {b.amount} ({isConfirmed ? "Confirmed" : rawPayStatus})</p>

                  {b.archivedForCustomer && b.customerRetainUntil && (
                    <p className="pending-verify-text">
                      Archived by dispatch — remains visible here until{" "}
                      <strong>{formatDisplayDate(new Date(b.customerRetainUntil))}</strong> (30-day retention).
                    </p>
                  )}

                  {isPendingVerify && (
                    <p className="pending-verify-text">
                      Awaiting admin payment confirmation. Once confirmed, you can print your ticket here.
                    </p>
                  )}

                  {!isConfirmed && !isPendingVerify && (
                    <p className="unpaid-warning-text">
                      Send GHC {b.amount} to MoMo <strong>{MOMO_NUMBER}</strong> ({MOMO_ACCOUNT_NAME}) &amp; share proof on WhatsApp at least 24 hrs before departure.
                    </p>
                  )}
                </div>

                {isConfirmed ? (
                  <button
                    type="button"
                    className="primary-button"
                    style={{ marginTop: "16px", width: "100%" }}
                    onClick={() => onViewTicket(b)}
                  >
                    Print / Open Landscape Ticket
                  </button>
                ) : (
                  <div style={{ marginTop: "16px", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <button
                      type="button"
                      className="secondary-button"
                      disabled
                      style={{ width: "100%", opacity: 0.65, cursor: "not-allowed" }}
                    >
                      Print Locked Until Payment Confirmed
                    </button>
                    <a
                      href={PAYMENT_WHATSAPP_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="primary-button whatsapp-group-btn"
                      style={{ textAlign: "center", width: "100%" }}
                    >
                      Send Proof of Receipt on WhatsApp
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ==========================================
// ABOUT, FAQ & CONTACT PAGES
// ==========================================
function AboutPage({ totalSeats, onNavigate }) {
  return (
    <div className="page-container container about-modern-page">
      <section className="about-hero-card">
        <div className="about-hero-inner">
          <span className="about-pill-badge">Oases Transit &amp; Freight</span>
          <h1>
            Dependable Executive Travel <span>Built for Reliability</span>
          </h1>
          <p>
            Oases Transit &amp; Freight connects KNUST Parade Grounds in Kumasi with Circle, Tema, and Kasoa on Executive coaches with scheduled departures, seat selection, luggage tags, and parcel shipping.
          </p>
          <div className="about-hero-cta-row">
            <button
              type="button"
              className="primary-button"
              onClick={() => onNavigate("/book")}
            >
              Book a Seat
            </button>
            <button
              type="button"
              className="about-ghost-btn"
              onClick={() => onNavigate("/freight")}
            >
              Explore Freight
            </button>
          </div>
        </div>

        <div className="about-metrics-strip">
          <div className="about-metric-item">
            <strong>3</strong>
            <span>Executive Corridors</span>
          </div>
          <div className="about-metric-item">
            <strong>{totalSeats}</strong>
            <span>Seats per Coach</span>
          </div>
          <div className="about-metric-item">
            <strong>GHC 200–230</strong>
            <span>Standard Fares</span>
          </div>
          <div className="about-metric-item">
            <strong>KNUST</strong>
            <span>Parade Grounds Hub</span>
          </div>
        </div>
      </section>

      <section className="about-story-grid">
        <div className="about-story-card">
          <span className="small-heading">Our Mission</span>
          <h2>Structured, Transparent Executive Mobility</h2>
          <p>
            Passengers and businesses rely on scheduled departures from KNUST Parade Grounds, comfortable Executive coaches, clear seat selection, luggage tracking, and parcel delivery.
          </p>
          <p>
            Every booked seat generates one printable landscape boarding pass (1:1 ratio) once payment is confirmed, plus luggage tag identifiers when checked bags are included.
          </p>
        </div>

        <div className="about-timeline-card">
          <span className="small-heading">How It Works</span>
          <h3>From Seat Pick to Boarding</h3>
          <div className="about-steps-list">
            <div className="about-step-row">
              <span className="about-step-num">01</span>
              <div>
                <strong>Click a Seat &amp; Choose Travel Date</strong>
                <p>Select your departure date on the calendar pop-up.</p>
              </div>
            </div>
            <div className="about-step-row">
              <span className="about-step-num">02</span>
              <div>
                <strong>Enter Passenger Details &amp; Luggage</strong>
                <p>Specify checked bag count and accept or decline onboard snack.</p>
              </div>
            </div>
            <div className="about-step-row">
              <span className="about-step-num">03</span>
              <div>
                <strong>Pay via Mobile Money &amp; Print From My Bookings</strong>
                <p>Send payment to {MOMO_NUMBER} ({MOMO_ACCOUNT_NAME}), share proof on WhatsApp, tap Done, and print your ticket in My Bookings once confirmed.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="about-section-title">
          <span className="small-heading">Active Routes</span>
          <h2>Executive Corridor Overview</h2>
        </div>
        <div className="about-corridors-grid">
          {ROUTES.map((r) => (
            <div key={r.id} className="about-corridor-card">
              <div className="about-corridor-head">
                <span className="about-corridor-code">{r.code}</span>
                <span className="about-corridor-fare">GHC {r.price}</span>
              </div>
              <h3>{r.from} → {r.to}</h3>
              <p>{r.bus} • Departs {r.departure} • {r.terminal}</p>
              <div className="about-corridor-foot">
                <span>{r.duration}</span>
                <a
                  href="#/book"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate("/book");
                  }}
                >
                  Book Route →
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function FaqPage({ onNavigate }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [openIndex, setOpenIndex] = useState(0);

  const categories = ["All", "Booking & Tickets", "Luggage & Freight", "Coordinators & Payments"];

  const filtered = FAQ_ITEMS.filter((item) => {
    const matchesCat = category === "All" || item.category === category;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q || item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  return (
    <div className="page-container container faq-modern-page">
      <div className="faq-hero-banner">
        <h1>Frequently Asked Questions</h1>
        <p>Find quick answers about Executive seat reservations, fares, luggage tags, and payments.</p>
        <div className="faq-search-box">
          <span className="faq-search-icon" aria-hidden="true">🔍</span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search questions..."
          />
          {search && (
            <button
              type="button"
              className="faq-clear-search"
              onClick={() => setSearch("")}
            >
              ✕
            </button>
          )}
        </div>
        <div className="faq-category-pills">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`faq-cat-pill ${category === cat ? "active" : ""}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="faq-accordion-container">
        {filtered.length === 0 ? (
          <div className="faq-empty-card">
            <h3>No matching questions</h3>
            <p>Try clearing your search or switching categories.</p>
          </div>
        ) : (
          filtered.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={item.q}
                className={`faq-accordion-card ${isOpen ? "is-open" : ""}`}
              >
                <button
                  type="button"
                  className="faq-accordion-trigger"
                  onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                >
                  <div className="faq-trigger-left">
                    <span className="faq-item-badge">{item.category}</span>
                    <h3>{item.q}</h3>
                  </div>
                  <span className={`faq-plus-icon ${isOpen ? "rotated" : ""}`}>+</span>
                </button>
                <div className="faq-accordion-body-wrap">
                  <div className="faq-accordion-body">
                    <p>{item.a}</p>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="faq-support-banner">
        <div>
          <span className="small-heading">Need Assistance?</span>
          <h3>Still Have a Question?</h3>
          <p>Reach out to our dispatch support desk or join our passenger WhatsApp group.</p>
        </div>
        <div className="faq-support-actions">
          <button
            type="button"
            className="primary-button"
            onClick={() => onNavigate("/contact")}
          >
            Contact Support
          </button>
        </div>
      </div>
    </div>
  );
}

function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    setErrorMsg("");

    const payload = {
      name: name.trim(),
      email: email.trim(),
      message: message.trim(),
      createdAt: new Date().toISOString()
    };

    try {
      await addDoc(collection(db, "contactMessages"), payload);
    } catch (err) {
      console.error("Message Firestore save warning:", err);
    }

    try {
      const res = await fetch(`https://formsubmit.co/ajax/${SUPPORT_EMAIL}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({
          _subject: `New Oases Transit & Freight Inquiry from ${payload.name}`,
          name: payload.name,
          email: payload.email,
          message: payload.message
        })
      });

      if (!res.ok) {
        throw new Error("Email delivery service returned an error.");
      }
      setSent(true);
      setName("");
      setEmail("");
      setMessage("");
    } catch (err) {
      setErrorMsg(
        `Could not send email automatically right now. You can email ${SUPPORT_EMAIL} or call ${MOMO_NUMBER}.`
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="page-container container">
      <div className="section-heading">
        <div>
          <span className="small-heading">Dispatch &amp; Support</span>
          <h2>Contact Oases Transit &amp; Freight</h2>
        </div>
        <p>Call our dispatch lines, send a message directly to {SUPPORT_EMAIL}, or join our official passenger WhatsApp group.</p>
      </div>

      <div className="contact-grid">
        <div className="contact-info-col">
          <div className="contact-card">
            <h3>Departure Hub</h3>
            <p><strong>KNUST Parade Grounds</strong></p>
            <p>Kumasi, Ashanti Region, Ghana</p>
            <p>Executive Corridors: Circle • Tema • Kasoa</p>
          </div>

          <div className="contact-card">
            <h3>Phone &amp; Email Support</h3>
            <p><strong>Phone / MoMo:</strong> <a href={`tel:${MOMO_NUMBER}`}>{MOMO_NUMBER}</a> ({MOMO_ACCOUNT_NAME})</p>
            <p><strong>Phone 2:</strong> <a href="tel:0500305099">0500305099</a></p>
            <p><strong>Email:</strong> <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
          </div>

          <div className="contact-card">
            <h3>Passenger WhatsApp Community</h3>
            <p>Join our official WhatsApp group for live departure updates and terminal notifications.</p>
            <a
              href={WHATSAPP_GROUP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="primary-button whatsapp-group-btn"
            >
              Join Passenger WhatsApp Group
            </a>
          </div>
        </div>

        <div className="contact-form-card">
          <h3>Send a Message</h3>
          {errorMsg && <div className="booking-error">{errorMsg}</div>}
          {sent ? (
            <div className="success-message">
              <span>✓</span>
              <h4>Message Sent</h4>
              <p>Your message has been sent to {SUPPORT_EMAIL}.</p>
              <button
                type="button"
                className="secondary-button"
                style={{ marginTop: "12px" }}
                onClick={() => setSent(false)}
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form className="contact-form" onSubmit={handleSubmit}>
              <label>
                Your Name
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                  required
                />
              </label>
              <label>
                Email Address
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </label>
              <label>
                Message
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="How can we help?"
                  required
                />
              </label>
              <button type="submit" className="primary-button" disabled={sending}>
                {sending ? "Sending..." : "Send Message"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// ==========================================
// ADMIN PORTAL (DISPATCH UP TO 3 ACTIVE BUSES + CONFIRM PAYMENTS + EXCEL EXPORT + 30-DAY RETENTION)
// ==========================================
function AdminPage({
  user,
  onOpenAuth,
  activeTrip,
  dispatchedBuses,
  onSyncDispatchedBuses,
  onSelectActiveTrip,
  totalSeats,
  onUpdateTotalSeats,
  availableDates,
  onSaveAvailableDates,
  onViewTicket
}) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(true);

  const initialRouteId = activeTrip?.id || ROUTES[0].id;
  const initialRouteObj = ROUTES.find((r) => r.id === initialRouteId) || ROUTES[0];

  const [draftDates, setDraftDates] = useState(() => availableDates || []);
  const [calendarCursor, setCalendarCursor] = useState(null);
  const [pendingDatesConfirm, setPendingDatesConfirm] = useState(false);
  const [datesErrorMsg, setDatesErrorMsg] = useState("");
  const [datesSavedMsg, setDatesSavedMsg] = useState("");
  const [savingDates, setSavingDates] = useState(false);

  const [dispatchRouteId, setDispatchRouteId] = useState(initialRouteId);
  const [draftSeats, setDraftSeats] = useState(() => clampBusSeats(totalSeats));
  const [draftDriverName, setDraftDriverName] = useState(
    () => activeTrip?.driverName || initialRouteObj.driverName || ""
  );
  const [draftCarNumber, setDraftCarNumber] = useState(
    () => activeTrip?.carNumber || initialRouteObj.carNumber || ""
  );
  const [draftDepartureTime, setDraftDepartureTime] = useState(
    () => activeTrip?.departure || initialRouteObj.departure || "06:30 AM"
  );
  const [pendingDispatchConfirm, setPendingDispatchConfirm] = useState(false);
  const [dispatchErrorMsg, setDispatchErrorMsg] = useState("");
  const [dispatchSavedMsg, setDispatchSavedMsg] = useState("");
  const [savingDispatch, setSavingDispatch] = useState(false);

  const [liveTripRouteId, setLiveTripRouteId] = useState(initialRouteId);
  const [liveTripTime24, setLiveTripTime24] = useState(() =>
    to24Hour(activeTrip?.departure || initialRouteObj.departure || "06:30 AM")
  );
  const [liveDropdownOpen, setLiveDropdownOpen] = useState(false);
  const [pendingLiveTripConfirm, setPendingLiveTripConfirm] = useState(false);
  const [liveTripErrorMsg, setLiveTripErrorMsg] = useState("");
  const [liveTripSavedMsg, setLiveTripSavedMsg] = useState("");
  const [savingLiveTrip, setSavingLiveTrip] = useState(false);
  const liveDropdownRef = useRef(null);

  const [coordinatorName, setCoordinatorName] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [bookings, setBookings] = useState([]);
  const [referrals, setReferrals] = useState([]);
  const [luggageTickets, setLuggageTickets] = useState([]);
  const [activeLuggageModal, setActiveLuggageModal] = useState(null);

  useEffect(() => {
    setDraftDates(availableDates || []);
    setPendingDatesConfirm(false);
    setDatesErrorMsg("");
  }, [availableDates]);

  useEffect(() => {
    const rObj = ROUTES.find((r) => r.id === dispatchRouteId) || ROUTES[0];
    const existingDispatched = (dispatchedBuses || []).find((b) => b.id === rObj.id);
    const sourceBus = existingDispatched || (activeTrip?.id === rObj.id ? activeTrip : null);

    setDraftDriverName(sourceBus?.driverName || rObj.driverName || "");
    setDraftCarNumber(sourceBus?.carNumber || rObj.carNumber || "");
    setDraftDepartureTime(sourceBus?.departure || rObj.departure || "06:30 AM");
    if (sourceBus?.totalSeats) {
      setDraftSeats(clampBusSeats(sourceBus.totalSeats));
    }
    setPendingDispatchConfirm(false);
    setDispatchErrorMsg("");
  }, [dispatchRouteId, dispatchedBuses, activeTrip]);

  useEffect(() => {
    setDraftSeats(clampBusSeats(totalSeats));
  }, [totalSeats]);

  useEffect(() => {
    if (activeTrip?.id) {
      setLiveTripRouteId(activeTrip.id);
      if (activeTrip.departure) {
        setLiveTripTime24(to24Hour(activeTrip.departure));
      }
    }
  }, [activeTrip]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (liveDropdownRef.current && !liveDropdownRef.current.contains(e.target)) {
        setLiveDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    let active = true;
    const verifyAdmin = async () => {
      if (!user) {
        if (active) {
          setIsAdmin(false);
          setCheckingAdmin(false);
        }
        return;
      }

      setCheckingAdmin(true);
      try {
        const emailKey = (user.email || "").toLowerCase().trim();
        if (AUTHORIZED_ADMIN_EMAILS.includes(emailKey)) {
          if (active) {
            setIsAdmin(true);
            setCheckingAdmin(false);
          }
          return;
        }

        const byUid = await getDoc(doc(db, "admins", user.uid));
        const byEmail = emailKey ? await getDoc(doc(db, "admins", emailKey)) : null;

        const allowed = Boolean(byUid.exists() || (byEmail && byEmail.exists()));
        if (active) {
          setIsAdmin(allowed);
          setCheckingAdmin(false);
        }
      } catch (err) {
        console.error("Admin verification error:", err);
        if (active) {
          setIsAdmin(false);
          setCheckingAdmin(false);
        }
      }
    };

    verifyAdmin();
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!isAdmin) return;

    const unsubBookings = onSnapshot(collection(db, "bookings"), (snap) => {
      const rows = [];
      snap.forEach((d) => rows.push({ id: d.id, ...d.data() }));
      rows.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
      setBookings(rows);
    });

    const unsubRefs = onSnapshot(collection(db, "referralRegistrations"), (snap) => {
      const rows = [];
      snap.forEach((d) => rows.push({ id: d.id, ...d.data() }));
      rows.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
      setReferrals(rows);
    });

    const unsubLuggage = onSnapshot(collection(db, "luggageTickets"), (snap) => {
      const rows = [];
      snap.forEach((d) => rows.push({ id: d.id, ...d.data() }));
      rows.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
      setLuggageTickets(rows);
    });

    return () => {
      unsubBookings();
      unsubRefs();
      unsubLuggage();
    };
  }, [isAdmin]);

  const handleToggleDraftDate = (date) => {
    if (!date) return;
    const key = formatDateKey(date);
    setCalendarCursor(date);
    setDraftDates((prev) =>
      prev.includes(key) ? prev.filter((d) => d !== key) : [...prev, key].sort()
    );
    setPendingDatesConfirm(false);
    setDatesErrorMsg("");
  };

  const handleRemoveDraftDate = (keyToRemove) => {
    setDraftDates((prev) => prev.filter((d) => d !== keyToRemove));
    setPendingDatesConfirm(false);
    setDatesErrorMsg("");
  };

  const handleConfirmAvailableDates = async () => {
    setSavingDates(true);
    setDatesErrorMsg("");
    setDatesSavedMsg("");

    const sortedDates = [...draftDates].sort();
    const updatedAt = new Date().toISOString();

    try {
      await Promise.all([
        setDoc(
          doc(db, "system_settings", "available_dates"),
          {
            dates: sortedDates,
            updatedAt
          },
          { merge: true }
        ),
        ...ROUTES.map((routeItem) =>
          setDoc(
            doc(db, "routeSchedules", routeItem.id),
            {
              routeId: routeItem.id,
              dates: sortedDates,
              updatedAt
            },
            { merge: true }
          )
        )
      ]);
      onSaveAvailableDates(sortedDates);
      setPendingDatesConfirm(false);
      setDatesSavedMsg(
        `Confirmed ${sortedDates.length} available date${sortedDates.length === 1 ? "" : "s"} across ALL Executive trips (Circle, Tema & Kasoa).`
      );
    } catch (err) {
      setDatesErrorMsg(err?.message || "Failed to save available dates to Firestore.");
    } finally {
      setSavingDates(false);
    }
  };

  const handleRequestDispatchConfirm = (e) => {
    e.preventDefault();
    setDispatchErrorMsg("");
    setDispatchSavedMsg("");

    if (!draftDriverName.trim()) {
      setDispatchErrorMsg("Please enter the driver's name before confirming dispatch.");
      return;
    }
    if (!draftCarNumber.trim()) {
      setDispatchErrorMsg("Please enter the car / bus number before confirming dispatch.");
      return;
    }
    if (!draftDepartureTime.trim()) {
      setDispatchErrorMsg("Please enter the departure time before confirming dispatch.");
      return;
    }

    const currentList = normalizeDispatchedBusesList(dispatchedBuses, totalSeats);
    const alreadyInList = currentList.some((b) => b.id === dispatchRouteId);
    if (!alreadyInList && currentList.length >= MAX_ACTIVE_DISPATCHED_BUSES) {
      setDispatchErrorMsg(
        `You can have up to ${MAX_ACTIVE_DISPATCHED_BUSES} active dispatched buses at once. Remove one from the Active Dispatched Buses list below first.`
      );
      return;
    }

    setPendingDispatchConfirm(true);
  };

  const handleConfirmDispatch = async () => {
    setSavingDispatch(true);
    setDispatchErrorMsg("");
    setDispatchSavedMsg("");

    const clampedSeats = clampBusSeats(draftSeats);
    const chosenRoute = ROUTES.find((r) => r.id === dispatchRouteId) || ROUTES[0];
    const cleanedDriver = draftDriverName.trim();
    const cleanedCar = draftCarNumber.trim().toUpperCase();
    const cleanedTime = draftDepartureTime.trim();

    const updatedTrip = buildTripRecord(
      chosenRoute,
      {
        driverName: cleanedDriver,
        carNumber: cleanedCar,
        departure: cleanedTime,
        totalSeats: clampedSeats
      },
      clampedSeats
    );

    const existingList = normalizeDispatchedBusesList(dispatchedBuses, clampedSeats);
    const filtered = existingList.filter((item) => item.id !== updatedTrip.id);
    const nextActiveBuses = [updatedTrip, ...filtered].slice(0, MAX_ACTIVE_DISPATCHED_BUSES);

    try {
      await Promise.all([
        setDoc(
          doc(db, "routeSchedules", chosenRoute.id),
          {
            routeId: chosenRoute.id,
            driverName: cleanedDriver,
            carNumber: cleanedCar,
            departure: cleanedTime,
            totalSeats: clampedSeats,
            updatedAt: new Date().toISOString()
          },
          { merge: true }
        ),
        setDoc(
          doc(db, "system_settings", "bus_capacity"),
          {
            totalSeats: clampedSeats,
            minSeats: MIN_BUS_SEATS,
            maxSeats: MAX_BUS_SEATS,
            updatedAt: new Date().toISOString()
          },
          { merge: true }
        ),
        setDoc(
          doc(db, "system_settings", "active_buses"),
          {
            buses: nextActiveBuses,
            maxBuses: MAX_ACTIVE_DISPATCHED_BUSES,
            updatedAt: new Date().toISOString()
          },
          { merge: true }
        ),
        setDoc(
          doc(db, "system_settings", "active_trip"),
          {
            routeId: chosenRoute.id,
            from: chosenRoute.from,
            to: chosenRoute.to,
            bus: chosenRoute.bus,
            driverName: cleanedDriver,
            carNumber: cleanedCar,
            departure: cleanedTime,
            price: chosenRoute.price,
            terminal: chosenRoute.terminal,
            totalSeats: clampedSeats,
            updatedAt: new Date().toISOString()
          },
          { merge: true }
        )
      ]);

      onUpdateTotalSeats(clampedSeats);
      onSyncDispatchedBuses(nextActiveBuses);
      onSelectActiveTrip(updatedTrip);
      setLiveTripRouteId(chosenRoute.id);
      setLiveTripTime24(to24Hour(cleanedTime));
      setPendingDispatchConfirm(false);
      setDispatchSavedMsg(
        `Dispatched ${chosenRoute.from} → ${chosenRoute.to} (${clampedSeats} seats • Driver: ${cleanedDriver} • Car: ${cleanedCar} • Time: ${cleanedTime}). Active buses: ${nextActiveBuses.length}/${MAX_ACTIVE_DISPATCHED_BUSES}.`
      );
    } catch (err) {
      setDispatchErrorMsg(err?.message || "Failed to dispatch trip to Firestore.");
    } finally {
      setSavingDispatch(false);
    }
  };

  const handleRemoveDispatchedBus = async (routeIdToRemove) => {
    const currentList = normalizeDispatchedBusesList(dispatchedBuses, totalSeats);
    const nextList = currentList.filter((b) => b.id !== routeIdToRemove);
    try {
      await setDoc(
        doc(db, "system_settings", "active_buses"),
        {
          buses: nextList,
          maxBuses: MAX_ACTIVE_DISPATCHED_BUSES,
          updatedAt: new Date().toISOString()
        },
        { merge: true }
      );
      onSyncDispatchedBuses(nextList);
      if (activeTrip?.id === routeIdToRemove && nextList.length > 0) {
        onSelectActiveTrip(nextList[0]);
      }
    } catch (err) {
      console.error("Failed to remove active bus:", err);
    }
  };

  const handleSelectLiveTripOption = (routeItem) => {
    setLiveTripRouteId(routeItem.id);
    const matchedActive = (dispatchedBuses || []).find((b) => b.id === routeItem.id);
    const nextDeparture =
      matchedActive?.departure ||
      (activeTrip?.id === routeItem.id && activeTrip?.departure) ||
      routeItem.departure;
    setLiveTripTime24(to24Hour(nextDeparture));
    setLiveDropdownOpen(false);
    setPendingLiveTripConfirm(false);
    setLiveTripErrorMsg("");
  };

  const formattedLiveTime = to12Hour(liveTripTime24);

  const handleConfirmLiveTripUpdate = async () => {
    setSavingLiveTrip(true);
    setLiveTripErrorMsg("");
    setLiveTripSavedMsg("");

    const chosen = ROUTES.find((r) => r.id === liveTripRouteId) || ROUTES[0];
    const matchedActive = (dispatchedBuses || []).find((b) => b.id === chosen.id);
    const updatedTrip = buildTripRecord(
      chosen,
      {
        driverName: matchedActive?.driverName ?? (activeTrip?.id === chosen.id ? activeTrip?.driverName : chosen.driverName),
        carNumber: matchedActive?.carNumber ?? (activeTrip?.id === chosen.id ? activeTrip?.carNumber : chosen.carNumber),
        totalSeats: matchedActive?.totalSeats ?? totalSeats,
        departure: formattedLiveTime
      },
      totalSeats
    );

    const currentList = normalizeDispatchedBusesList(dispatchedBuses, totalSeats);
    const existsInList = currentList.some((b) => b.id === updatedTrip.id);
    const nextList = existsInList
      ? currentList.map((b) => (b.id === updatedTrip.id ? updatedTrip : b))
      : [updatedTrip, ...currentList].slice(0, MAX_ACTIVE_DISPATCHED_BUSES);

    try {
      await Promise.all([
        setDoc(
          doc(db, "system_settings", "active_trip"),
          {
            routeId: updatedTrip.id,
            from: updatedTrip.from,
            to: updatedTrip.to,
            bus: updatedTrip.bus,
            driverName: updatedTrip.driverName || "",
            carNumber: updatedTrip.carNumber || "",
            departure: updatedTrip.departure,
            price: updatedTrip.price,
            terminal: updatedTrip.terminal,
            totalSeats: updatedTrip.totalSeats,
            updatedAt: new Date().toISOString()
          },
          { merge: true }
        ),
        setDoc(
          doc(db, "system_settings", "active_buses"),
          {
            buses: nextList,
            maxBuses: MAX_ACTIVE_DISPATCHED_BUSES,
            updatedAt: new Date().toISOString()
          },
          { merge: true }
        )
      ]);

      onSyncDispatchedBuses(nextList);
      onSelectActiveTrip(updatedTrip);
      setPendingLiveTripConfirm(false);
      setLiveTripSavedMsg(
        `Confirmed current live trip: ${updatedTrip.from} → ${updatedTrip.to} (${updatedTrip.departure})`
      );
    } catch (err) {
      setLiveTripErrorMsg(err?.message || "Failed to update current live trip.");
    } finally {
      setSavingLiveTrip(false);
    }
  };

  const handleTogglePaymentStatus = async (booking) => {
    const isCurrentlyPaid = (booking.paymentStatus || "Pending Verification") === "Paid";
    const nextPaymentStatus = isCurrentlyPaid ? "Pending Verification" : "Paid";
    const nextBookingStatus = isCurrentlyPaid ? "Awaiting Admin Confirmation" : "Confirmed";
    try {
      await updateDoc(doc(db, "bookings", booking.id), {
        paymentStatus: nextPaymentStatus,
        status: nextBookingStatus,
        confirmedAt: isCurrentlyPaid ? null : new Date().toISOString()
      });
    } catch (err) {
      console.error("Payment status update failed:", err);
    }
  };

  const handleAdminDeleteBooking = async (booking) => {
    const isPaid = (booking.paymentStatus || "").toLowerCase() === "paid";
    try {
      if (isPaid) {
        const now = new Date();
        const retainUntil = new Date(now.getTime() + THIRTY_DAYS_MS);
        await updateDoc(doc(db, "bookings", booking.id), {
          archivedForCustomer: true,
          archivedAt: now.toISOString(),
          customerRetainUntil: retainUntil.toISOString()
        });
      } else {
        await deleteDoc(doc(db, "bookings", booking.id));
      }
    } catch (err) {
      console.error("Delete failed:", err);
    }
  };

  const coordinatorCode = slugifyCoordinator(coordinatorName);
  const generatedReferralUrl = coordinatorCode
    ? `${window.location.origin}${window.location.pathname}?ref=${encodeURIComponent(coordinatorCode)}`
    : "";

  const handleCopyReferral = async () => {
    if (!generatedReferralUrl) return;
    try {
      await navigator.clipboard.writeText(generatedReferralUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  if (checkingAdmin) {
    return (
      <div className="page-container container admin-center-state">
        <div className="admin-login-card">
          <h2>Verifying Executive Access...</h2>
          <p>Checking authorized admin account credentials.</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page-container container admin-center-state">
        <div className="admin-login-card">
          <h2>Executive Sign-In Required</h2>
          <p>Sign in with your authorized Oases Transit &amp; Freight admin account to access operations.</p>
          <button type="button" className="primary-button" onClick={onOpenAuth}>
            Sign In with Admin Account
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="page-container container admin-center-state">
        <div className="admin-login-card">
          <h2>Access Restricted</h2>
          <p>
            The account <strong>{user.email}</strong> is not authorized for admin access.
          </p>
        </div>
      </div>
    );
  }

  const dispatchRouteObj = ROUTES.find((r) => r.id === dispatchRouteId) || ROUTES[0];
  const liveTripObj = ROUTES.find((r) => r.id === liveTripRouteId) || ROUTES[0];
  const activeBusList = normalizeDispatchedBusesList(dispatchedBuses, totalSeats);
  const activeAdminBookings = bookings.filter((b) => !b.archivedForCustomer);
  const paidAdminBookingsCount = activeAdminBookings.filter(
    (b) => (b.paymentStatus || "").toLowerCase() === "paid"
  ).length;
  const capacityOptions = Array.from(
    { length: MAX_BUS_SEATS - MIN_BUS_SEATS + 1 },
    (_, i) => MIN_BUS_SEATS + i
  );

  return (
    <div className="page-container container admin-portal-page">
      <div className="section-heading">
        <div>
          <span className="small-heading">Operations Console</span>
          <h2>Oases Transit &amp; Freight Admin Dashboard</h2>
        </div>
        <span className="admin-luggage-count-pill">
          Signed in: {user.email}
        </span>
      </div>

      <div className="admin-side-by-side-row">
        <section className="admin-section-card admin-split-card">
          <div className="admin-section-head">
            <div>
              <span className="small-heading">All Executive Buses &amp; Trips</span>
              <h3>Available Dates</h3>
              <p>
                Select available travel dates below. Confirmed dates automatically apply across all buses and trips (Circle, Tema &amp; Kasoa).
              </p>
            </div>
            <span className="admin-luggage-count-pill">
              {draftDates.length} {draftDates.length === 1 ? "Date" : "Dates"} • All Trips
            </span>
          </div>

          <div className="admin-calendar-inline">
            <DatePicker
              selected={calendarCursor}
              onChange={handleToggleDraftDate}
              highlightDates={draftDates.map(parseDateKey).filter(Boolean)}
              inline
            />
          </div>

          <div className="admin-selected-dates-box">
            <div className="admin-selected-dates-header">
              <span>Selected Dates ({draftDates.length})</span>
              {draftDates.length > 0 && (
                <button
                  type="button"
                  className="admin-clear-dates-btn"
                  onClick={() => {
                    setDraftDates([]);
                    setPendingDatesConfirm(false);
                  }}
                >
                  Clear All
                </button>
              )}
            </div>

            {draftDates.length === 0 ? (
              <p className="admin-no-dates-hint">
                Tap dates on the calendar to mark them as available for all buses and trips.
              </p>
            ) : (
              <div className="admin-date-chips">
                {draftDates.map((dKey) => (
                  <span key={dKey} className="admin-date-chip">
                    <span>{formatDisplayDate(dKey)}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveDraftDate(dKey)}
                      aria-label={`Remove ${dKey}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {datesErrorMsg && <div className="booking-error">{datesErrorMsg}</div>}

          {!pendingDatesConfirm ? (
            <button
              type="button"
              className="primary-button admin-confirm-trigger-btn"
              disabled={savingDates}
              onClick={() => {
                setDatesErrorMsg("");
                setDatesSavedMsg("");
                setPendingDatesConfirm(true);
              }}
            >
              Confirm Available Dates (All Trips)
            </button>
          ) : (
            <div className="admin-confirm-box">
              <div className="admin-confirm-summary">
                <strong>Confirm Available Dates for All Buses &amp; Trips</strong>
                <span>
                  Applies to: <b>Kumasi → Circle, Kumasi → Tema &amp; Kumasi → Kasoa</b>
                </span>
                <span>
                  Dates ({draftDates.length}):{" "}
                  <b>
                    {draftDates.length > 0
                      ? draftDates.map(formatDisplayDate).join(", ")
                      : "None (All upcoming dates open)"}
                  </b>
                </span>
              </div>
              <div className="admin-confirm-actions">
                <button
                  type="button"
                  className="primary-button"
                  disabled={savingDates}
                  onClick={handleConfirmAvailableDates}
                >
                  {savingDates ? "Saving Dates..." : "Yes, Confirm for All Trips"}
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={savingDates}
                  onClick={() => setPendingDatesConfirm(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {datesSavedMsg && <p className="active-trip-saved-msg">✓ {datesSavedMsg}</p>}
        </section>

        <form
          className="admin-section-card admin-split-card"
          onSubmit={handleRequestDispatchConfirm}
        >
          <div className="admin-section-head">
            <div>
              <span className="small-heading">Up to 3 Active Buses</span>
              <h3>Trip Dispatch</h3>
              <p>
                Dispatch up to 3 active buses (Circle, Tema, Kasoa) with coach seats, driver name, car number, and departure time.
              </p>
            </div>
            <span className="admin-luggage-count-pill">
              Active: {activeBusList.length}/{MAX_ACTIVE_DISPATCHED_BUSES}
            </span>
          </div>

          <label className="admin-field-label">
            Trip to Dispatch
            <select
              className="otf-route-select"
              value={dispatchRouteId}
              onChange={(e) => setDispatchRouteId(e.target.value)}
            >
              {ROUTES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.from} → {r.to} • {r.bus} (GHC {r.price})
                </option>
              ))}
            </select>
          </label>

          <div className="seat-capacity-box">
            <div className="seat-capacity-top">
              <div className="seat-capacity-readout">
                <strong>{clampBusSeats(draftSeats)} Seats</strong>
                <span>Executive coach capacity ({MIN_BUS_SEATS}–{MAX_BUS_SEATS} seats)</span>
              </div>

              <div className="seat-capacity-stepper">
                <button
                  type="button"
                  className="stepper-btn"
                  disabled={clampBusSeats(draftSeats) <= MIN_BUS_SEATS}
                  onClick={() => {
                    setDraftSeats((prev) => clampBusSeats(prev - 1));
                    setPendingDispatchConfirm(false);
                  }}
                  aria-label="Decrease seats"
                >
                  −
                </button>
                <span className="seat-capacity-value">{clampBusSeats(draftSeats)}</span>
                <button
                  type="button"
                  className="stepper-btn"
                  disabled={clampBusSeats(draftSeats) >= MAX_BUS_SEATS}
                  onClick={() => {
                    setDraftSeats((prev) => clampBusSeats(prev + 1));
                    setPendingDispatchConfirm(false);
                  }}
                  aria-label="Increase seats"
                >
                  +
                </button>
              </div>
            </div>

            <div className="seat-capacity-pills">
              {capacityOptions.map((count) => (
                <button
                  key={count}
                  type="button"
                  className={`seat-cap-pill ${clampBusSeats(draftSeats) === count ? "is-active" : ""}`}
                  onClick={() => {
                    setDraftSeats(count);
                    setPendingDispatchConfirm(false);
                  }}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>

          <div className="admin-dispatch-inputs">
            <label className="admin-field-label">
              Driver Name
              <input
                type="text"
                className="admin-text-input"
                value={draftDriverName}
                onChange={(e) => {
                  setDraftDriverName(e.target.value);
                  setPendingDispatchConfirm(false);
                }}
                placeholder="Enter driver full name"
                required
              />
            </label>

            <label className="admin-field-label">
              Car Number
              <input
                type="text"
                className="admin-text-input"
                value={draftCarNumber}
                onChange={(e) => {
                  setDraftCarNumber(e.target.value);
                  setPendingDispatchConfirm(false);
                }}
                placeholder="e.g., AS-2041-24"
                required
              />
            </label>

            <label className="admin-field-label admin-full-span">
              Departure Time
              <input
                type="text"
                className="admin-text-input"
                value={draftDepartureTime}
                onChange={(e) => {
                  setDraftDepartureTime(e.target.value);
                  setPendingDispatchConfirm(false);
                }}
                placeholder="e.g., 06:30 AM"
                required
              />
            </label>
          </div>

          {dispatchErrorMsg && <div className="booking-error">{dispatchErrorMsg}</div>}

          {!pendingDispatchConfirm ? (
            <button
              type="submit"
              className="primary-button admin-confirm-trigger-btn"
              disabled={savingDispatch}
            >
              Confirm Trip Dispatch
            </button>
          ) : (
            <div className="admin-confirm-box">
              <div className="admin-confirm-summary">
                <strong>Confirm Dispatch Only</strong>
                <span>
                  Trip: <b>{dispatchRouteObj.from} → {dispatchRouteObj.to}</b> • Seats: <b>{clampBusSeats(draftSeats)}</b>
                </span>
                <span>
                  Driver: <b>{draftDriverName.trim()}</b> • Car: <b>{draftCarNumber.trim().toUpperCase()}</b> • Time: <b>{draftDepartureTime.trim()}</b>
                </span>
              </div>
              <div className="admin-confirm-actions">
                <button
                  type="button"
                  className="primary-button"
                  disabled={savingDispatch}
                  onClick={handleConfirmDispatch}
                >
                  {savingDispatch ? "Dispatching..." : "Yes, Dispatch Trip"}
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={savingDispatch}
                  onClick={() => setPendingDispatchConfirm(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {dispatchSavedMsg && <p className="active-trip-saved-msg">✓ {dispatchSavedMsg}</p>}
        </form>
      </div>

      <section className="admin-section-card">
        <div className="admin-section-head">
          <div>
            <span className="small-heading">Active Fleet Roster</span>
            <h3>Currently Active Dispatched Buses ({activeBusList.length} / {MAX_ACTIVE_DISPATCHED_BUSES})</h3>
            <p>Passengers see these active buses on Home and Booking and can choose any one of them.</p>
          </div>
        </div>

        {activeBusList.length === 0 ? (
          <div className="admin-empty-box">
            No active buses dispatched yet. Use Trip Dispatch above to dispatch up to 3 buses.
          </div>
        ) : (
          <div className="admin-luggage-bookings-list">
            {activeBusList.map((busItem) => (
              <div key={busItem.id} className="admin-luggage-booking-card">
                <div className="admin-luggage-booking-top">
                  <div>
                    <strong>
                      {busItem.from} → {busItem.to} • {normalizeExecutiveBusName(busItem.bus)}
                      {busItem.carNumber ? ` (${busItem.carNumber})` : ""}
                    </strong>
                    <span className="admin-luggage-sub">
                      Departs {busItem.departure} • GHC {busItem.price} • {busItem.totalSeats || totalSeats} Seats
                      {busItem.driverName ? ` • Driver: ${busItem.driverName}` : ""}
                    </span>
                  </div>
                  <div className="admin-row-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      style={{ padding: "8px 14px" }}
                      onClick={() => {
                        onSelectActiveTrip(busItem);
                        setLiveTripRouteId(busItem.id);
                        setLiveTripTime24(to24Hour(busItem.departure));
                      }}
                    >
                      Set Featured
                    </button>
                    {activeBusList.length > 1 && (
                      <button
                        type="button"
                        className="logout-btn"
                        onClick={() => handleRemoveDispatchedBus(busItem.id)}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="otf-live-card" aria-labelledby="live-trip-heading">
        <div className="otf-live-header">
          <div className="otf-live-titles">
            <span className="otf-step-tag">LIVE TRIP STATUS</span>
            <h3 id="live-trip-heading" className="otf-live-title">
              Update Current Featured Live Trip
            </h3>
            <p className="otf-live-subtitle">
              Choose the featured Executive trip on the Home hero card, adjust departure time if needed, then confirm before it updates.
            </p>
          </div>

          <div className="otf-live-badge" title="Currently active trip">
            <span className="otf-live-dot" aria-hidden="true" />
            <span>
              Featured: {activeTrip?.from} → {activeTrip?.to} ({activeTrip?.departure})
            </span>
          </div>
        </div>

        <div className="otf-live-controls">
          <div className="otf-field-group otf-dropdown-col" ref={liveDropdownRef}>
            <span
              className="otf-field-label"
              onClick={() => setLiveDropdownOpen((prev) => !prev)}
            >
              Select Featured Trip
            </span>

            <button
              type="button"
              className={`otf-select-trigger ${liveDropdownOpen ? "is-open" : ""}`}
              onClick={() => setLiveDropdownOpen((prev) => !prev)}
              aria-expanded={liveDropdownOpen}
            >
              <div className="otf-trigger-main">
                <span className="otf-route-pill">
                  {liveTripObj.from} → {liveTripObj.to}
                </span>
                <span className="otf-bus-meta">
                  {liveTripObj.bus} • <strong>GHC {liveTripObj.price}</strong>
                </span>
              </div>
              <span className="otf-chevron" aria-hidden="true">▾</span>
            </button>

            {liveDropdownOpen && (
              <ul className="otf-dropdown-menu" role="listbox">
                {ROUTES.map((routeItem) => {
                  const isCurrentOption = routeItem.id === liveTripObj.id;
                  return (
                    <li
                      key={routeItem.id}
                      role="option"
                      aria-selected={isCurrentOption}
                      className={`otf-dropdown-item ${isCurrentOption ? "is-selected" : ""}`}
                      onClick={() => handleSelectLiveTripOption(routeItem)}
                    >
                      <div className="otf-item-top">
                        <span className="otf-item-route">
                          {routeItem.from} → {routeItem.to}
                        </span>
                        <span className="otf-item-fare">GHC {routeItem.price}</span>
                      </div>
                      <div className="otf-item-sub">
                        <span>{routeItem.bus}</span>
                        <span>Default: {routeItem.departure}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="otf-field-group otf-time-col">
            <label htmlFor="otf-departure-time" className="otf-field-label">
              Departure Time
            </label>
            <div className="otf-time-box">
              <input
                id="otf-departure-time"
                type="time"
                value={liveTripTime24}
                onChange={(e) => {
                  setLiveTripTime24(e.target.value);
                  setPendingLiveTripConfirm(false);
                }}
                className="otf-time-input"
              />
              <span className="otf-time-preview">{formattedLiveTime}</span>
            </div>
          </div>

          <div className="otf-action-col">
            {!pendingLiveTripConfirm ? (
              <button
                type="button"
                className="otf-update-btn"
                onClick={() => {
                  setLiveTripErrorMsg("");
                  setLiveTripSavedMsg("");
                  setPendingLiveTripConfirm(true);
                }}
              >
                Update Live Trip
              </button>
            ) : (
              <div className="admin-inline-confirm">
                <button
                  type="button"
                  className="otf-update-btn"
                  disabled={savingLiveTrip}
                  onClick={handleConfirmLiveTripUpdate}
                >
                  {savingLiveTrip ? "Updating..." : `Confirm (${formattedLiveTime})`}
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  style={{ padding: "12px 14px" }}
                  onClick={() => setPendingLiveTripConfirm(false)}
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {liveTripErrorMsg && <div className="booking-error" style={{ marginTop: "12px" }}>{liveTripErrorMsg}</div>}

        {pendingLiveTripConfirm && (
          <div className="admin-confirm-box" style={{ marginTop: "14px" }}>
            <div className="admin-confirm-summary">
              <strong>Confirm Current Live Trip Update</strong>
              <span>
                Trip: <b>{liveTripObj.from} → {liveTripObj.to}</b> ({liveTripObj.bus}) • Departure Time: <b>{formattedLiveTime}</b>
              </span>
            </div>
          </div>
        )}

        {liveTripSavedMsg && <p className="active-trip-saved-msg">✓ {liveTripSavedMsg}</p>}
      </section>

      <div className="admin-section-card" style={{ marginTop: "24px" }}>
        <div className="admin-section-head">
          <div>
            <h3>Luggage Tickets &amp; Tags</h3>
            <p>View and print baggage tags for bookings with checked luggage.</p>
          </div>
          <span className="admin-luggage-count-pill">
            {luggageTickets.length} Luggage Records
          </span>
        </div>

        {luggageTickets.length === 0 ? (
          <div className="admin-empty-box">
            No checked luggage tickets recorded yet.
          </div>
        ) : (
          <div className="admin-luggage-bookings-list">
            {luggageTickets.map((item) => (
              <div key={item.id} className="admin-luggage-booking-card">
                <div className="admin-luggage-booking-top">
                  <div>
                    <strong>{item.passengerName} • {item.bookingRef}</strong>
                    <span className="admin-luggage-sub">
                      {item.routeLabel} • {item.travelDateDisplay || item.travelDate} • {item.luggageCount} {item.luggageCount === 1 ? "Bag" : "Bags"}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="primary-button admin-print-luggage-btn"
                    onClick={() => setActiveLuggageModal(item)}
                  >
                    View &amp; Print Tags
                  </button>
                </div>
                <div className="admin-luggage-chip-row">
                  {(item.luggageIds || []).map((bagId) => (
                    <span key={bagId} className="admin-luggage-id-chip">{bagId}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="admin-section-card">
        <div className="admin-section-head">
          <div>
            <h3>Coordinator Referral Link Generator</h3>
            <p>Generate unique referral links for coordinators to track referred bookings.</p>
          </div>
        </div>

        <div className="coordinator-generator-card otf-coord-white-box">
          <label className="otf-coord-field-label">
            Coordinator Name
            <div className="otf-coord-input-wrap">
              <input
                type="text"
                className="otf-coord-white-input"
                value={coordinatorName}
                onChange={(e) => setCoordinatorName(e.target.value)}
                placeholder="Enter coordinator name"
              />
              {coordinatorName && (
                <button
                  type="button"
                  className="otf-coord-clear-btn"
                  onClick={() => setCoordinatorName("")}
                  aria-label="Clear coordinator name"
                >
                  ✕
                </button>
              )}
            </div>
          </label>

          <div className="otf-coord-presets">
            <span className="otf-coord-presets-title">Quick fill:</span>
            {COORDINATOR_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`otf-coord-preset-chip ${coordinatorName === preset ? "is-selected" : ""}`}
                onClick={() => setCoordinatorName(preset)}
              >
                {preset}
              </button>
            ))}
          </div>

          {coordinatorCode && (
            <div className="coordinator-link-output">
              <span className="coordinator-code-badge">Code: {coordinatorCode}</span>
              <div className="coordinator-url-row">
                <input type="text" readOnly value={generatedReferralUrl} />
                <button
                  type="button"
                  className="primary-button"
                  onClick={handleCopyReferral}
                >
                  {copiedLink ? "Copied ✓" : "Copy Link"}
                </button>
              </div>
              <small>
                Share this link with {coordinatorName || "the coordinator"}. Bookings opened from this link log under {coordinatorCode}.
              </small>
            </div>
          )}
        </div>
      </div>

      <div className="admin-section-card">
        <div className="admin-section-head">
          <div>
            <h3>Coordinator Referral Registrations</h3>
            <p>Bookings attributed to coordinator referral links.</p>
          </div>
          <span className="admin-luggage-count-pill">
            {referrals.length} Referred Bookings
          </span>
        </div>

        {referrals.length === 0 ? (
          <p className="admin-empty-note">No coordinator referral bookings recorded yet.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th>Coordinator</th>
                  <th>Passenger</th>
                  <th>Route</th>
                  <th>Date</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {referrals.map((r) => (
                  <tr key={r.id}>
                    <td><span className="admin-coord-badge">{r.coordinatorCode}</span></td>
                    <td>{r.passengerName}</td>
                    <td>{r.routeLabel}</td>
                    <td>{r.travelDate}</td>
                    <td>GHC {r.amount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="admin-section-card">
        <div className="admin-section-head">
          <div>
            <h3>Recent Passenger Bookings &amp; Payment Confirmation</h3>
            <p>
              Verify MoMo receipts, click the payment status button to confirm payment so riders can print tickets on My Bookings, export paid bookings to Excel, or delete when ready (paid bookings stay on the customer&apos;s page for 30 days).
            </p>
          </div>
          <div className="admin-row-actions">
            <button
              type="button"
              className="primary-button"
              onClick={() => {
                const count = exportPaidBookingsToExcel(activeAdminBookings);
                if (count === 0) {
                  window.alert("There are no paid bookings to export right now.");
                }
              }}
            >
              Export Paid to Excel ({paidAdminBookingsCount})
            </button>
            <span className="admin-luggage-count-pill">
              {activeAdminBookings.length} Total Bookings
            </span>
          </div>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-data-table">
            <thead>
              <tr>
                <th>Ref</th>
                <th>Passenger</th>
                <th>Route &amp; Date</th>
                <th>Seats</th>
                <th>Payment Confirmation</th>
                <th>Total</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {activeAdminBookings.map((b) => {
                const rawPay = b.paymentStatus || "Pending Verification";
                const isPaid = rawPay === "Paid";
                const isPending = rawPay === "Pending Verification";
                return (
                  <tr key={b.id}>
                    <td>{b.bookingRef || b.id}</td>
                    <td>{b.passengerName}</td>
                    <td>{b.routeLabel} • {b.travelDateDisplay || b.travelDate}</td>
                    <td>{Array.isArray(b.seats) ? b.seats.join(", ") : b.seat}</td>
                    <td>
                      <button
                        type="button"
                        className={`admin-pay-toggle ${
                          isPaid ? "is-paid" : isPending ? "is-pending" : "is-unpaid"
                        }`}
                        onClick={() => handleTogglePaymentStatus(b)}
                        title="Click to confirm or unconfirm payment"
                      >
                        {isPaid ? "Confirmed (Paid)" : isPending ? "Confirm Payment ✓" : "Unpaid (Confirm)"}
                      </button>
                    </td>
                    <td>GHC {b.amount}</td>
                    <td>
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="secondary-button"
                          style={{ padding: "8px 12px" }}
                          onClick={() => onViewTicket(b)}
                        >
                          Ticket
                        </button>
                        <button
                          type="button"
                          className="logout-btn admin-remove-freight-btn"
                          onClick={() => handleAdminDeleteBooking(b)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {activeLuggageModal && (
        <div
          className="ticket-overlay luggage-print-overlay"
          onClick={() => setActiveLuggageModal(null)}
        >
          <div className="luggage-modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="close-ticket no-print"
              onClick={() => setActiveLuggageModal(null)}
            >
              ✕
            </button>
            <div className="luggage-modal-header">
              <span className="small-heading">Checked Baggage Tags</span>
              <h3>{activeLuggageModal.passengerName} ({activeLuggageModal.bookingRef})</h3>
              <p>
                {activeLuggageModal.routeLabel} • {activeLuggageModal.travelDateDisplay || activeLuggageModal.travelDate}
              </p>
            </div>

            <div className="luggage-tags-print-grid">
              {(activeLuggageModal.luggageIds || []).map((bagId, i) => (
                <div key={bagId} className="luggage-tag-slip">
                  <div className="luggage-tag-top">
                    <div>
                      <strong>OTF TRANSIT</strong>
                      <small>Oases Transit &amp; Freight</small>
                    </div>
                    <span className="luggage-bag-counter">
                      BAG {i + 1} / {activeLuggageModal.luggageCount}
                    </span>
                  </div>
                  <div className="luggage-tag-code-box">
                    <span>TAG ID</span>
                    <strong>{bagId}</strong>
                  </div>
                  <div className="luggage-tag-details">
                    <div>
                      <span>PASSENGER</span>
                      <strong>{activeLuggageModal.passengerName}</strong>
                    </div>
                    <div>
                      <span>PHONE</span>
                      <strong>{activeLuggageModal.passengerPhone || "N/A"}</strong>
                    </div>
                    <div>
                      <span>ROUTE</span>
                      <strong>{activeLuggageModal.routeLabel}</strong>
                    </div>
                    <div>
                      <span>DATE</span>
                      <strong>{activeLuggageModal.travelDateDisplay || activeLuggageModal.travelDate}</strong>
                    </div>
                  </div>
                  <div className="luggage-tag-foot">
                    Attach securely to checked luggage before loading.
                  </div>
                </div>
              ))}
            </div>

            <div className="ticket-actions no-print" style={{ marginTop: "20px" }}>
              <button
                type="button"
                className="download-ticket-button"
                onClick={() => window.print()}
              >
                Print Luggage Tags
              </button>
              <button
                type="button"
                className="done-ticket-button"
                style={{ border: "1px solid #cbd5e1" }}
                onClick={() => setActiveLuggageModal(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// FOOTER (ADMIN HIDDEN)
// ==========================================
function Footer({ onNavigate }) {
  const go = (e, path) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <footer className="no-print">
      <div className="footer-top">
        <BrandLogo isFooter onClick={() => onNavigate("/")} />
        <p>Oases Transit &amp; Freight • Executive Coaches • KNUST Parade Grounds • Circle • Tema • Kasoa</p>
      </div>

      <div className="footer-links">
        <a href="#/" onClick={(e) => go(e, "/")}>Home</a>
        <a href="#/book" onClick={(e) => go(e, "/book")}>Book Seats</a>
        <a href="#/freight" onClick={(e) => go(e, "/freight")}>Freight</a>
        <a href="#/about" onClick={(e) => go(e, "/about")}>About</a>
        <a href="#/faq" onClick={(e) => go(e, "/faq")}>FAQ</a>
        <a href="#/contact" onClick={(e) => go(e, "/contact")}>Contact</a>
        <a href="#/my-bookings" onClick={(e) => go(e, "/my-bookings")}>My Bookings</a>
        <a
          href={WHATSAPP_GROUP_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          WhatsApp Group
        </a>
      </div>

      <div className="footer-copy">
        © {new Date().getFullYear()} Oases Transit &amp; Freight (OTF). All rights reserved.
      </div>
    </footer>
  );
}

// ==========================================
// ROOT APP WITH HASH ROUTING & FIRESTORE SYNC
// ==========================================
const VALID_ROUTES = ["/", "/book", "/freight", "/about", "/faq", "/contact", "/my-bookings", "/admin"];

const readRouteFromHash = () => {
  const raw = window.location.hash.replace(/^#/, "") || "/";
  const clean = raw.split("?")[0] || "/";
  return VALID_ROUTES.includes(clean) ? clean : "/";
};

// Night surface palette from 6:00 PM (18:00) to 5:59 AM; Day surface palette from 6:00 AM to 5:59 PM
const isNightTimeOfDay = (date = new Date()) => {
  const hour = date.getHours();
  return hour >= 18 || hour < 6;
};

export default function App() {
  const [currentRoute, setCurrentRoute] = useState(readRouteFromHash);
  const [user, setUser] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const [isNightTheme, setIsNightTheme] = useState(() => isNightTimeOfDay(new Date()));

  const [activeTrip, setActiveTrip] = useState(ROUTES[0]);
  const [dispatchedBuses, setDispatchedBuses] = useState(ROUTES);
  const [selectedRoute, setSelectedRoute] = useState(ROUTES[0]);
  const [totalSeats, setTotalSeats] = useState(DEFAULT_BUS_SEATS);
  const [availableDates, setAvailableDates] = useState([]);
  const [activeTicketBooking, setActiveTicketBooking] = useState(null);
  const [referralCode] = useState(getInitialReferralCode);

  useEffect(() => {
    const syncTimeOfDay = () => {
      setIsNightTheme(isNightTimeOfDay(new Date()));
    };

    syncTimeOfDay();
    const clockTimer = setInterval(syncTimeOfDay, 60000);
    return () => clearInterval(clockTimer);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setCurrentRoute(readRouteFromHash());
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const navigate = (path) => {
    const target = VALID_ROUTES.includes(path) ? path : "/";
    if (window.location.hash !== `#${target}`) {
      window.location.hash = target;
    }
    setCurrentRoute(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser || null);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsubTrip = onSnapshot(doc(db, "system_settings", "active_trip"), (snap) => {
      if (snap.exists()) {
        const merged = buildTripRecord(ROUTES[0], snap.data(), DEFAULT_BUS_SEATS);
        setActiveTrip(merged);
        setSelectedRoute(merged);
      }
    });

    const unsubActiveBuses = onSnapshot(doc(db, "system_settings", "active_buses"), (snap) => {
      if (snap.exists() && Array.isArray(snap.data().buses)) {
        const list = normalizeDispatchedBusesList(snap.data().buses, DEFAULT_BUS_SEATS);
        if (list.length > 0) {
          setDispatchedBuses(list);
        }
      }
    });

    const unsubSeats = onSnapshot(doc(db, "system_settings", "bus_capacity"), (snap) => {
      if (snap.exists() && snap.data().totalSeats !== undefined) {
        setTotalSeats(clampBusSeats(snap.data().totalSeats));
      }
    });

    let globalDatesSet = false;
    const unsubGlobalDates = onSnapshot(doc(db, "system_settings", "available_dates"), (snap) => {
      if (snap.exists() && Array.isArray(snap.data().dates)) {
        globalDatesSet = true;
        setAvailableDates([...snap.data().dates].sort());
      }
    });

    const unsubSchedules = onSnapshot(collection(db, "routeSchedules"), (snap) => {
      if (globalDatesSet) return;
      const mergedDates = new Set();
      snap.forEach((d) => {
        const data = d.data();
        if (Array.isArray(data.dates)) {
          data.dates.forEach((dt) => mergedDates.add(dt));
        }
      });
      if (mergedDates.size > 0) {
        setAvailableDates(Array.from(mergedDates).sort());
      }
    });

    return () => {
      unsubTrip();
      unsubActiveBuses();
      unsubSeats();
      unsubGlobalDates();
      unsubSchedules();
    };
  }, []);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      if (currentRoute === "/my-bookings" || currentRoute === "/admin") {
        navigate("/");
      }
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  return (
    <div
      className={`app ${isNightTheme ? "night-theme-active" : "day-theme-active"}`}
    >
      <Navbar
        currentRoute={currentRoute}
        onNavigate={navigate}
        user={user}
        onOpenAuth={() => setShowAuthModal(true)}
        onLogout={handleLogout}
      />

      <main className="otf-main-shell">
        {currentRoute === "/" && (
          <HomePage
            activeTrip={activeTrip}
            dispatchedBuses={dispatchedBuses}
            totalSeats={totalSeats}
            selectedRoute={selectedRoute}
            onSelectRoute={(r) => setSelectedRoute(r)}
            onNavigate={navigate}
          />
        )}

        {currentRoute === "/book" && (
          <BookingPage
            selectedRoute={selectedRoute}
            onSelectRoute={(r) => setSelectedRoute(r)}
            dispatchedBuses={dispatchedBuses}
            totalSeats={totalSeats}
            user={user}
            onOpenAuth={() => setShowAuthModal(true)}
            onBookingCompleted={(completedBooking) => {
              setActiveTicketBooking(completedBooking);
            }}
            onNavigateToBookings={() => navigate("/my-bookings")}
            referralCode={referralCode}
            availableDates={availableDates}
          />
        )}

        {currentRoute === "/freight" && <FreightPage user={user} />}

        {currentRoute === "/about" && (
          <AboutPage totalSeats={totalSeats} onNavigate={navigate} />
        )}

        {currentRoute === "/faq" && <FaqPage onNavigate={navigate} />}

        {currentRoute === "/contact" && <ContactPage />}

        {currentRoute === "/my-bookings" && (
          <MyBookingsPage
            user={user}
            onOpenAuth={() => setShowAuthModal(true)}
            onViewTicket={(b) => setActiveTicketBooking(b)}
            onNavigate={navigate}
          />
        )}

        {currentRoute === "/admin" && (
          <AdminPage
            user={user}
            onOpenAuth={() => setShowAuthModal(true)}
            activeTrip={activeTrip}
            dispatchedBuses={dispatchedBuses}
            onSyncDispatchedBuses={(list) => setDispatchedBuses(normalizeDispatchedBusesList(list, totalSeats))}
            onSelectActiveTrip={(t) => {
              setActiveTrip(t);
              setSelectedRoute(t);
            }}
            totalSeats={totalSeats}
            onUpdateTotalSeats={(n) => setTotalSeats(clampBusSeats(n))}
            availableDates={availableDates}
            onSaveAvailableDates={(datesArr) => setAvailableDates(datesArr)}
            onViewTicket={(b) => setActiveTicketBooking(b)}
          />
        )}
      </main>

      <Footer onNavigate={navigate} />

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onSuccess={(loggedInUser) => setUser(loggedInUser)}
        />
      )}

      {activeTicketBooking && (
        <TicketModal
          booking={activeTicketBooking}
          onClose={() => setActiveTicketBooking(null)}
        />
      )}
    </div>
  );
}