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
// FIREBASE CONFIGURATION (OTF / OASIS TRANSIT)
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

const PAYSTACK_PUBLIC_KEY =
  import.meta.env.VITE_PAYSTACK_PUBLIC_KEY ||
  "pk_test_624f1964fbc50c0ed4700303e3a5413a0f73b062";

const WHATSAPP_GROUP_URL =
  "https://chat.whatsapp.com/Gvz4y3GrFMzBbw75pgyTJz?s=cl&p=i&iam=2";

const SUPPORT_EMAIL = "info@oasestransit.org";

const AUTHORIZED_ADMIN_EMAILS = [
  "oasistransit.frieght@gmail.com",
  "oasistransit.freight@gmail.com"
];

// ==========================================
// DATA & CONSTANTS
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
    bus: "OTF Sprinter 02",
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
    bus: "OTF Express 03",
    departure: "07:00 AM",
    driverName: "Kojo Asare",
    carNumber: "AS-7730-25",
    terminal: "KNUST Parade Grounds"
  }
];

const FREIGHT_ITEMS = [
  { id: "small-parcel", name: "Small Parcel / Document Envelope", weight: "Up to 2 kg", rate: 25 },
  { id: "medium-box", name: "Medium Carton / Market Bag", weight: "2 kg – 10 kg", rate: 55 },
  { id: "large-luggage", name: "Large Suitcase / Travel Trunk", weight: "10 kg – 25 kg", rate: 95 },
  { id: "bulk-sack", name: "Commercial Sack / Trade Bale", weight: "25 kg – 50 kg", rate: 140 }
];

const PROMO_CODES = {
  OASIS10: { discountPercent: 10, label: "10% Oasis Welcome Discount" },
  KNUST5: { discountPercent: 5, label: "5% Campus Rider Discount" }
};

const COORDINATOR_PRESETS = ["Kofi Mensah", "Ama Serwaa", "Kwabena Boateng", "Akosua Frimpong"];

const FAQ_ITEMS = [
  {
    category: "Booking & Tickets",
    q: "How do I book a seat and get my landscape boarding pass?",
    a: "Choose your route, click any seat to pick your travel date on the calendar pop-up, select your seat(s) on the bus layout, enter passenger details, and choose either Pay Now or Reserve Without Paying. Your landscape boarding pass opens immediately."
  },
  {
    category: "Booking & Tickets",
    q: "What are the current fares and departure location?",
    a: "All departures leave from KNUST Parade Grounds in Kumasi: Kumasi to Circle is GHC 200, Kumasi to Tema is GHC 230, and Kumasi to Kasoa is GHC 230."
  },
  {
    category: "Luggage & Freight",
    q: "How do luggage tags and freight shipments work?",
    a: "When you book a trip with checked luggage bags or submit a freight shipment, unique tracking IDs are generated and stored so dispatchers can view and print luggage tags."
  },
  {
    category: "Coordinators & Payments",
    q: "Can I reserve a seat without paying immediately?",
    a: "Yes. Select 'Reserve Seat Without Paying (Pay Later)' during checkout to record your seat as Confirmed with an Unpaid status, or choose Paystack to pay immediately."
  }
];

const MIN_BUS_SEATS = 32;
const MAX_BUS_SEATS = 40;
const DEFAULT_BUS_SEATS = 36;

const clampBusSeats = (val) => {
  const num = Number(val);
  if (Number.isNaN(num)) return DEFAULT_BUS_SEATS;
  return Math.min(MAX_BUS_SEATS, Math.max(MIN_BUS_SEATS, Math.round(num)));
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
      const availableWidth = viewportEl.clientWidth || window.innerWidth - 24;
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
    window.addEventListener("resize", updateLayout);

    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener("resize", updateLayout);
    };
  }, []);

  return { viewportRef, ticketRef, scale, scaledHeight };
}

function loadPaystackScript() {
  return new Promise((resolve) => {
    if (window.PaystackPop) {
      resolve(true);
      return;
    }
    const existing = document.querySelector('script[src="https://js.paystack.co/v1/inline.js"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://js.paystack.co/v1/inline.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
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
        <small>Oasis Transit &amp; Freight</small>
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

      {mobileOpen && (
        <div className="mobile-dropdown-menu">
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
                <span>→</span>
              </a>
            );
          })}

          <a
            href="#/book"
            onClick={(e) => handleNav(e, "/book")}
            className="mobile-dropdown-cta"
          >
            Reserve a Seat
          </a>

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
              className="primary-button"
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
              New to OTF Transit?{" "}
              <span onClick={() => setIsRegister(true)}>Create Account</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ==========================================
// LANDSCAPE BOARDING PASS TICKET MODAL
// ==========================================
function TicketModal({ booking, onClose }) {
  const { viewportRef, ticketRef, scale, scaledHeight } = useLandscapeTicketScale();

  if (!booking) return null;

  const seats = Array.isArray(booking.seats) ? booking.seats : [booking.seat || "01"];
  const routeObj =
    ROUTES.find((r) => r.id === booking.routeId) ||
    ROUTES.find((r) => `${r.from} → ${r.to}` === booking.routeLabel) ||
    ROUTES[0];

  const bookingRef = booking.bookingRef || booking.id || "OTF-88421";
  const travelDateLabel = booking.travelDateDisplay || formatDisplayDate(booking.travelDate) || "Upcoming";
  const departureTime = booking.departureTime || routeObj.departure;
  const busName = booking.busName || routeObj.bus;
  const carNumber = booking.carNumber || routeObj.carNumber || "";
  const driverName = booking.driverName || routeObj.driverName || "";
  const terminal = booking.terminal || routeObj.terminal;
  const passengerName = booking.passengerName || "Passenger";
  const luggageIds = Array.isArray(booking.luggageIds) ? booking.luggageIds : [];
  const paymentStatus = booking.paymentStatus || "Paid";

  return (
    <div
      className="ticket-overlay boarding-print-overlay"
      onClick={onClose}
    >
      <div className="ticket-modal-wrapper" onClick={(e) => e.stopPropagation()}>
        <div className="ticket-mode-switcher no-print">
          <button type="button" className="mode-btn active">
            Landscape Boarding Pass ({seats.length} {seats.length === 1 ? "Seat" : "Seats"})
          </button>
          <button type="button" className="mode-btn" onClick={onClose}>
            Close Preview
          </button>
        </div>

        <div className="tickets-print-area">
          {seats.map((seatNum, idx) => (
            <div
              key={`${bookingRef}-${seatNum}-${idx}`}
              ref={idx === 0 ? viewportRef : null}
              className="ticket-landscape-viewport"
              style={{ height: `${scaledHeight}px` }}
            >
              <div
                ref={idx === 0 ? ticketRef : null}
                className="boarding-pass physical-ticket otf-landscape-ticket"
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
                        <span>OASIS TRANSIT &amp; FREIGHT</span>
                      </div>
                    </div>
                    <div className="star-alliance">{paymentStatus.toUpperCase()}</div>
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
                      <span>BUS</span>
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
                      <span>OASIS TRANSIT</span>
                      <strong>{paymentStatus.toUpperCase()}</strong>
                      <span>CONFIRMED</span>
                    </div>
                  </div>

                  <div className="ticket-footer">
                    <div className="footer-left">
                      <span>TICKET ID: <strong>{bookingRef}-{seatNum}</strong></span>
                      <span>Please arrive at KNUST Parade Grounds 30 minutes before departure.</span>
                    </div>
                    <div className="footer-right">
                      <span>oasestransit.org</span>
                      <span>Seat {idx + 1} of {seats.length}</span>
                    </div>
                  </div>

                  <div className="ticket-warning">
                    Present this boarding pass with a valid ID at boarding
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="ticket-actions no-print">
          <button
            type="button"
            className="download-ticket-button"
            onClick={() => window.print()}
          >
            Print / Save Ticket PDF
          </button>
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
function HomePage({ activeTrip, totalSeats, onSelectRoute, onNavigate }) {
  const featuredRoute = activeTrip || ROUTES[0];

  return (
    <div className="page-container home-video-page">
      <section className="hero">
        <div className="hero-video-wrapper" aria-hidden="true">
          <video
            className="hero-bg-video"
            autoPlay
            muted
            loop
            playsInline
          >
            <source src="/bus-hero.mp4" type="video/mp4" />
          </video>
          <div className="hero-video-overlay" />
        </div>

        <div className="hero-content">
          <span className="hero-badge">Intercity Passenger &amp; Freight</span>
          <h1>
            Move Across Ghana <span>With Confidence</span>
          </h1>
          <p>
            Reserve your seat on scheduled departures from KNUST Parade Grounds in Kumasi to Circle, Tema, and Kasoa—or ship parcels and luggage with dependable Oasis Transit &amp; Freight Services.
          </p>

          <div className="hero-actions">
            <button
              type="button"
              className="primary-button"
              onClick={() => onNavigate("/book")}
            >
              Book a Seat
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => onNavigate("/freight")}
            >
              Send Freight
            </button>
          </div>

          <div className="hero-stats">
            <div>
              <strong>GHC 200</strong>
              <span>Kumasi → Circle</span>
            </div>
            <div>
              <strong>GHC 230</strong>
              <span>Kumasi → Tema / Kasoa</span>
            </div>
            <div>
              <strong>{totalSeats} Seats</strong>
              <span>Per Coach</span>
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
          <div className="glass-shine" />
          <div className="glass-header">
            <span className="live-dot" />
            <p>
              Current Active Trip • {featuredRoute.bus}
              {featuredRoute.carNumber ? ` (${featuredRoute.carNumber})` : ""}
            </p>
          </div>

          <div className="glass-route">
            <div className="route-point">
              <span className="dot origin" />
              <p>{featuredRoute.from}</p>
              <small>{featuredRoute.departure}</small>
            </div>

            <div className="route-line-animation">
              <div className="line" />
              <span className="bus-icon">🚌</span>
            </div>

            <div className="route-point">
              <span className="dot destination" />
              <p>{featuredRoute.to}</p>
              <small>{featuredRoute.driverName ? `Driver: ${featuredRoute.driverName}` : featuredRoute.duration}</small>
            </div>
          </div>

          <div className="glass-footer">
            <div>
              <small>Standard Fare</small>
              <strong>GHC {featuredRoute.price}</strong>
            </div>
            <div>
              <small>Coach Capacity</small>
              <strong>{totalSeats} Seats</strong>
            </div>
          </div>

          <div className="explore-hint">Tap to pick a seat &amp; select date →</div>
        </div>
      </section>

      <section className="container">
        <div className="section-heading">
          <div>
            <span className="small-heading">Popular Routes</span>
            <h2>Scheduled Corridors</h2>
          </div>
          <p>All departures are from KNUST Parade Grounds. Select a route to reserve your seat.</p>
        </div>

        <div className="route-grid">
          {ROUTES.map((route) => {
            const isSelected = featuredRoute.id === route.id;
            return (
              <div
                key={route.id}
                className={`route-card ${isSelected ? "active-route" : ""}`}
                onClick={() => {
                  onSelectRoute(route);
                  onNavigate("/book");
                }}
              >
                <div className="route-card-top">
                  <div className="route-icon">🚌</div>
                  <div className="route-price">GHC {route.price}</div>
                </div>
                <h3>{route.from} → {route.to}</h3>
                <p>{route.bus} • Departs {route.departure} ({route.duration})</p>
                <div className="route-card-bottom">
                  <span>{totalSeats}-Seat Coach</span>
                  <span>Select Seat →</span>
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
// SEAT BOOKING PAGE (DATE-FIRST CALENDAR + 32–40 SEATS)
// ==========================================
function BookingPage({
  selectedRoute,
  onSelectRoute,
  totalSeats,
  user,
  onOpenAuth,
  onBookingCompleted,
  referralCode,
  availableDatesByRoute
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
  const [paymentChoice, setPaymentChoice] = useState("paystack");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      if (!passengerName && user.displayName) setPassengerName(user.displayName);
      if (!passengerEmail && user.email) setPassengerEmail(user.email);
    }
  }, [user, passengerName, passengerEmail]);

  useEffect(() => {
    setSelectedSeats((prev) => prev.filter((s) => s >= 1 && s <= totalSeats));
  }, [totalSeats]);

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
      where("routeId", "==", selectedRoute.id),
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
          pendingSeatAfterDate <= totalSeats &&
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
  }, [selectedRoute.id, dateKey, totalSeats]);

  const configuredDates = availableDatesByRoute?.[selectedRoute.id] || [];
  const hasConfiguredDates = Array.isArray(configuredDates) && configuredDates.length > 0;

  const isDateAllowed = (date) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const check = new Date(date);
    check.setHours(0, 0, 0, 0);
    if (check < today) return false;
    if (!hasConfiguredDates) return true;
    return configuredDates.includes(formatDateKey(check));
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

  const seatCount = selectedSeats.length;
  const baseFareTotal = seatCount * selectedRoute.price;
  const subtotal = baseFareTotal;
  const discountAmount = appliedPromo
    ? Math.round((subtotal * appliedPromo.discountPercent) / 100)
    : 0;
  const finalAmount = Math.max(0, subtotal - discountAmount);

  const takenWithinCapacity = bookedSeats.filter((s) => s >= 1 && s <= totalSeats);
  const isBusFull = takenWithinCapacity.length >= totalSeats;

  const finalizeBookingInFirestore = async (paymentRef, paymentChannel, paymentStatus) => {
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
      routeId: selectedRoute.id,
      routeLabel: `${selectedRoute.from} → ${selectedRoute.to}`,
      busName: selectedRoute.bus,
      busCapacity: totalSeats,
      departureTime: selectedRoute.departure,
      driverName: selectedRoute.driverName || "",
      carNumber: selectedRoute.carNumber || "",
      terminal: selectedRoute.terminal,
      travelDate: dateKey,
      travelDateDisplay: formatDisplayDate(travelDate),
      seats: selectedSeats,
      seatCount,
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
      status: "Confirmed",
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
        seatCount,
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
    if (selectedSeats.length === 0) {
      setErrorMsg("Please select at least one available seat on the bus.");
      return;
    }
    if (!passengerName.trim() || !passengerPhone.trim()) {
      setErrorMsg("Please enter passenger full name and phone number.");
      return;
    }

    setSubmitting(true);

    try {
      if (paymentChoice === "paystack") {
        const loaded = await loadPaystackScript();
        if (!loaded || !window.PaystackPop) {
          setErrorMsg("Could not load Paystack checkout. Check your internet connection.");
          setSubmitting(false);
          return;
        }

        const emailForPaystack =
          passengerEmail.trim() || user?.email || "passenger@oasestransit.org";
        const txRef = `OTF-PS-${Date.now()}`;

        const handler = window.PaystackPop.setup({
          key: PAYSTACK_PUBLIC_KEY,
          email: emailForPaystack,
          amount: Math.max(100, Math.round(finalAmount * 100)),
          currency: "GHS",
          ref: txRef,
          metadata: {
            custom_fields: [
              { display_name: "Passenger", variable_name: "passenger", value: passengerName.trim() },
              { display_name: "Route", variable_name: "route", value: `${selectedRoute.from} -> ${selectedRoute.to}` },
              { display_name: "Seats", variable_name: "seats", value: selectedSeats.join(", ") }
            ]
          },
          callback: (response) => {
            finalizeBookingInFirestore(response.reference || txRef, "Paystack", "Paid")
              .then((completed) => {
                setSubmitting(false);
                setSelectedSeats([]);
                onBookingCompleted(completed);
              })
              .catch((err) => {
                setSubmitting(false);
                setErrorMsg(err.message || "Failed to save booking after payment.");
              });
          },
          onClose: () => {
            setSubmitting(false);
            setErrorMsg("Payment window closed before completion.");
          }
        });

        handler.openIframe();
      } else {
        const unpaidRef = `OTF-UNPAID-${Date.now().toString().slice(-6)}`;
        const completed = await finalizeBookingInFirestore(
          unpaidRef,
          "Pay Later (Unpaid Reservation)",
          "Unpaid"
        );
        setSubmitting(false);
        setSelectedSeats([]);
        onBookingCompleted(completed);
      }
    } catch (err) {
      setSubmitting(false);
      setErrorMsg(err.message || "Unable to complete booking.");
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
              Choose your departure date for <strong>{selectedRoute.from} → {selectedRoute.to}</strong> to see available seats.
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

      <div className="booking-header">
        <span className="small-heading">Seat &amp; Luggage Reservation</span>
        <h2>Reserve Your Seat</h2>
        <p>
          {travelDate
            ? `${selectedRoute.from} → ${selectedRoute.to} on ${formatDisplayDate(travelDate)} (${selectedRoute.departure} • ${totalSeats}-Seat Coach)`
            : `Click any seat on the ${totalSeats}-seat bus to choose your travel date and see live seat availability.`}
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
            FRONT OF BUS • {selectedRoute.bus.toUpperCase()} ({totalSeats} SEATS)
          </div>

          {travelDate && isBusFull ? (
            <div className="bus-full-alert">
              <h3>Bus Fully Booked</h3>
              <p>All {totalSeats} seats on {formatDisplayDate(travelDate)} are taken. Try another date.</p>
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
            <div className="bus-seat-layout">
              <div className="driver-area">DRIVER</div>
              <div className="seat-grid">
                {Array.from({ length: totalSeats }, (_, idx) => {
                  const seatNum = idx + 1;
                  const isBooked = Boolean(travelDate) && bookedSeats.includes(seatNum);
                  const isSelected = selectedSeats.includes(seatNum);
                  return (
                    <button
                      key={seatNum}
                      type="button"
                      disabled={isBooked}
                      onClick={() => toggleSeat(seatNum)}
                      className={`seat ${isBooked ? "booked-seat" : ""} ${isSelected ? "selected-seat" : ""}`}
                    >
                      {seatNum}
                    </button>
                  );
                })}
              </div>
              <div className="seat-legend">
                <span><i className="legend available" /> Available</span>
                <span><i className="legend selected" /> Selected</span>
                <span><i className="legend booked" /> Booked</span>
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
              Have an account? <span onClick={onOpenAuth}>Sign in</span> to keep Paid &amp; Unpaid tickets linked to your profile.
            </div>
          )}

          {errorMsg && <div className="booking-error">{errorMsg}</div>}

          <div className="booking-form-group">
            <div className="booking-group-label">Route &amp; Date</div>
            <div className="route-date-row">
              <label>
                Route &amp; Fare
                <div className="otf-route-select-wrap">
                  <select
                    className="otf-route-select"
                    value={selectedRoute.id}
                    onChange={(e) => {
                      const found = ROUTES.find((r) => r.id === e.target.value);
                      if (found) onSelectRoute(found);
                    }}
                  >
                    {ROUTES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.from} → {r.to} (GHC {r.price})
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
              <div className="snack-icon-wrapper">🥤</div>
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
                className={`payment-radio-card ${paymentChoice === "paystack" ? "selected" : ""}`}
              >
                <input
                  type="radio"
                  name="payChoice"
                  value="paystack"
                  checked={paymentChoice === "paystack"}
                  onChange={() => setPaymentChoice("paystack")}
                />
                <div className="radio-content">
                  <strong>Pay Now (Paystack)</strong>
                  <span>Complete payment now and mark ticket as Paid</span>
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
                  <span>Confirm your seat now and keep status as Unpaid until payment</span>
                </div>
              </label>
            </div>
          </div>

          <div className="booking-summary">
            <div>
              <span>Selected Seats</span>
              <strong>{seatCount > 0 ? selectedSeats.join(", ") : "None"}</strong>
            </div>
            <div>
              <span>Seat Fare ({seatCount} × GHC {selectedRoute.price})</span>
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

          <button
            type="submit"
            className="payment-button"
            disabled={submitting || seatCount === 0}
          >
            {submitting
              ? "Processing..."
              : paymentChoice === "paystack"
              ? `Pay GHC ${finalAmount} via Paystack`
              : `Confirm Unpaid Reservation (GHC ${finalAmount})`}
          </button>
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
                <p>Oasis Transit &amp; Freight Services</p>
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
              <strong>{receipt.corridorLabel}</strong>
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
          Ship parcels, suitcases, and trade goods from KNUST Parade Grounds in Kumasi to Circle, Tema, and Kasoa on scheduled Oasis Transit coaches.
        </p>
      </div>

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
              className="otf-route-select"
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
        </div>

        <div className="freight-total">
          <span>Estimated Freight Charge</span>
          <strong>GHC {totalCost}</strong>
          <small>{selectedItems.length} item category selected</small>
        </div>

        <button
          type="submit"
          className="freight-submit-button"
          disabled={saving || totalCost === 0}
        >
          {saving ? "Generating Waybill..." : `Confirm Freight (GHC ${totalCost})`}
        </button>
      </form>
    </div>
  );
}

// ==========================================
// MY BOOKINGS PAGE (PAID & UNPAID SECTIONS)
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
        setBookings(list);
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
          <p>Access your Paid and Unpaid boarding passes and travel history anytime.</p>
          <button type="button" className="primary-button" onClick={onOpenAuth}>
            Sign In Now
          </button>
        </div>
      </div>
    );
  }

  const paidBookings = bookings.filter((b) => (b.paymentStatus || "Paid") === "Paid");
  const unpaidBookings = bookings.filter((b) => b.paymentStatus === "Unpaid");

  const visibleBookings =
    filterTab === "paid"
      ? paidBookings
      : filterTab === "unpaid"
      ? unpaidBookings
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
          className={filterTab === "paid" ? "primary-button" : "secondary-button"}
          onClick={() => setFilterTab("paid")}
        >
          Paid ({paidBookings.length})
        </button>
        <button
          type="button"
          className={filterTab === "unpaid" ? "primary-button" : "secondary-button"}
          onClick={() => setFilterTab("unpaid")}
        >
          Unpaid Reservations ({unpaidBookings.length})
        </button>
      </div>

      {loading ? (
        <div className="empty-state">
          <h3>Loading your tickets...</h3>
        </div>
      ) : visibleBookings.length === 0 ? (
        <div className="empty-state">
          <h3>No {filterTab === "all" ? "" : filterTab.toUpperCase()} Bookings Yet</h3>
          <p>Reserve a seat on any route and your landscape boarding pass will appear here.</p>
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
            const isPaid = (b.paymentStatus || "Paid") === "Paid";
            return (
              <div key={b.id} className="booking-history-card">
                <div className="bh-header">
                  <div className="bh-badges">
                    <span className="bh-status">{b.status || "Confirmed"}</span>
                    <span className={`bh-payment-badge ${isPaid ? "is-paid" : "is-unpaid"}`}>
                      {isPaid ? "Paid" : "Unpaid"}
                    </span>
                  </div>
                  <span className="bh-date">{b.travelDateDisplay || b.travelDate}</span>
                </div>
                <div className="bh-body">
                  <h3>{b.routeLabel}</h3>
                  <p><strong>Ref:</strong> {b.bookingRef || b.id}</p>
                  <p><strong>Passenger:</strong> {b.passengerName}</p>
                  <p><strong>Seats:</strong> {seats}</p>
                  <p><strong>Fare:</strong> GHC {b.amount} ({isPaid ? "Paid" : "Unpaid"})</p>
                </div>
                <button
                  type="button"
                  className="primary-button"
                  style={{ marginTop: "16px", width: "100%" }}
                  onClick={() => onViewTicket(b)}
                >
                  Open Landscape Ticket
                </button>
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
        <div className="about-hero-glow about-glow-1" />
        <div className="about-hero-glow about-glow-2" />
        <div className="about-hero-inner">
          <span className="about-pill-badge">Oasis Transit &amp; Freight Services</span>
          <h1>
            Dependable Intercity Travel <span>Built for Reliability</span>
          </h1>
          <p>
            OTF connects KNUST Parade Grounds in Kumasi with Circle, Tema, and Kasoa through scheduled departures, clear seat selection, luggage tracking, and parcel delivery.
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
            <span>Core Corridors</span>
          </div>
          <div className="about-metric-item">
            <strong>{totalSeats}</strong>
            <span>Seats per Coach</span>
          </div>
          <div className="about-metric-item">
            <strong>GHC 200–230</strong>
            <span>Transparent Fares</span>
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
          <h2>Structured, Transparent Intercity Mobility</h2>
          <p>
            Passengers and businesses deserve predictable departure times from KNUST Parade Grounds, transparent fares, and verifiable tickets without last-minute guesswork.
          </p>
          <p>
            Every booking updates seat availability in real time and generates a printable landscape boarding pass plus luggage tag identifiers when checked bags are included.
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
                <p>Select your departure date on the pop-up calendar.</p>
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
                <strong>Pay Now or Reserve Unpaid</strong>
                <p>Pay via Paystack or reserve your seat to pay later.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="about-section-title">
          <span className="small-heading">Active Routes</span>
          <h2>Corridor Overview</h2>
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
        <p>Find quick answers about seat reservations, fares, luggage tags, and payments.</p>
        <div className="faq-search-box">
          <span className="faq-search-icon">🔍</span>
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
          _subject: `New OTF Transit Inquiry from ${payload.name}`,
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
        `Could not send email automatically right now. You can email ${SUPPORT_EMAIL} or call 0543316340.`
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
          <h2>Contact Oasis Transit &amp; Freight</h2>
        </div>
        <p>Call our dispatch lines, send a message directly to {SUPPORT_EMAIL}, or join our official passenger WhatsApp group.</p>
      </div>

      <div className="contact-grid">
        <div className="contact-info-col">
          <div className="contact-card">
            <h3>Departure Hub</h3>
            <p><strong>KNUST Parade Grounds</strong></p>
            <p>Kumasi, Ashanti Region, Ghana</p>
            <p>Corridors: Circle • Tema • Kasoa</p>
          </div>

          <div className="contact-card">
            <h3>Phone &amp; Email Support</h3>
            <p><strong>Phone 1:</strong> <a href="tel:0543316340">0543316340</a></p>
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
              className="primary-button"
              style={{ display: "inline-block", marginTop: "12px", textDecoration: "none" }}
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
// ADMIN PORTAL:
// 1. SIDE-BY-SIDE CARDS: AVAILABLE DATES (OWN CONFIRMATION) + TRIP DISPATCH (OWN CONFIRMATION)
// 2. UPDATE CURRENT LIVE TRIP (CUSTOM DROPDOWN + TIME + CONFIRMATION)
// 3. LUGGAGE TICKETS, REFERRAL GENERATOR, REFERRAL LOGS, RECENT BOOKINGS
// ==========================================
function AdminPage({
  user,
  onOpenAuth,
  activeTrip,
  onSelectActiveTrip,
  totalSeats,
  onUpdateTotalSeats,
  availableDatesByRoute,
  onSaveDatesForRoute,
  onViewTicket
}) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(true);

  const initialRouteId = activeTrip?.id || ROUTES[0].id;
  const initialRouteObj = ROUTES.find((r) => r.id === initialRouteId) || ROUTES[0];

  // --- SECTION A: AVAILABLE DATES (Independent Confirmation) ---
  const [datesRouteId, setDatesRouteId] = useState(initialRouteId);
  const [draftDates, setDraftDates] = useState(() => availableDatesByRoute?.[initialRouteId] || []);
  const [calendarCursor, setCalendarCursor] = useState(null);
  const [pendingDatesConfirm, setPendingDatesConfirm] = useState(false);
  const [datesErrorMsg, setDatesErrorMsg] = useState("");
  const [datesSavedMsg, setDatesSavedMsg] = useState("");
  const [savingDates, setSavingDates] = useState(false);

  // --- SECTION B: TRIP DISPATCH (Independent Confirmation) ---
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

  // --- SECTION C: UPDATE CURRENT LIVE TRIP (Custom Dropdown + Time + Confirmation) ---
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

  // --- SECTION D+: REMAINING ADMIN SECTIONS ---
  const [coordinatorName, setCoordinatorName] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [bookings, setBookings] = useState([]);
  const [referrals, setReferrals] = useState([]);
  const [luggageTickets, setLuggageTickets] = useState([]);
  const [activeLuggageModal, setActiveLuggageModal] = useState(null);

  useEffect(() => {
    setDraftDates(availableDatesByRoute?.[datesRouteId] || []);
    setPendingDatesConfirm(false);
    setDatesErrorMsg("");
  }, [datesRouteId, availableDatesByRoute]);

  useEffect(() => {
    const rObj = ROUTES.find((r) => r.id === dispatchRouteId) || ROUTES[0];
    setDraftDriverName(
      activeTrip?.id === rObj.id && activeTrip?.driverName ? activeTrip.driverName : rObj.driverName || ""
    );
    setDraftCarNumber(
      activeTrip?.id === rObj.id && activeTrip?.carNumber ? activeTrip.carNumber : rObj.carNumber || ""
    );
    setDraftDepartureTime(
      activeTrip?.id === rObj.id && activeTrip?.departure ? activeTrip.departure : rObj.departure || "06:30 AM"
    );
    setPendingDispatchConfirm(false);
    setDispatchErrorMsg("");
  }, [dispatchRouteId, activeTrip]);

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

    const chosenRoute = ROUTES.find((r) => r.id === datesRouteId) || ROUTES[0];
    const sortedDates = [...draftDates].sort();

    try {
      await setDoc(
        doc(db, "routeSchedules", chosenRoute.id),
        {
          routeId: chosenRoute.id,
          dates: sortedDates,
          updatedAt: new Date().toISOString()
        },
        { merge: true }
      );
      onSaveDatesForRoute(chosenRoute.id, sortedDates);
      setPendingDatesConfirm(false);
      setDatesSavedMsg(
        `Confirmed ${sortedDates.length} available date${sortedDates.length === 1 ? "" : "s"} for ${chosenRoute.from} → ${chosenRoute.to}.`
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

    const updatedTrip = {
      ...chosenRoute,
      driverName: cleanedDriver,
      carNumber: cleanedCar,
      departure: cleanedTime
    };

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
      onSelectActiveTrip(updatedTrip);
      setLiveTripRouteId(chosenRoute.id);
      setLiveTripTime24(to24Hour(cleanedTime));
      setPendingDispatchConfirm(false);
      setDispatchSavedMsg(
        `Dispatched ${chosenRoute.from} → ${chosenRoute.to} (${clampedSeats} seats • Driver: ${cleanedDriver} • Car: ${cleanedCar} • Time: ${cleanedTime}).`
      );
    } catch (err) {
      setDispatchErrorMsg(err?.message || "Failed to dispatch trip to Firestore.");
    } finally {
      setSavingDispatch(false);
    }
  };

  const handleSelectLiveTripOption = (routeItem) => {
    setLiveTripRouteId(routeItem.id);
    const nextDeparture =
      activeTrip?.id === routeItem.id && activeTrip?.departure
        ? activeTrip.departure
        : routeItem.departure;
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
    const updatedTrip = {
      ...chosen,
      driverName:
        activeTrip?.id === chosen.id && activeTrip?.driverName
          ? activeTrip.driverName
          : chosen.driverName,
      carNumber:
        activeTrip?.id === chosen.id && activeTrip?.carNumber
          ? activeTrip.carNumber
          : chosen.carNumber,
      departure: formattedLiveTime
    };

    try {
      await setDoc(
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
          updatedAt: new Date().toISOString()
        },
        { merge: true }
      );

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
    const nextStatus = (booking.paymentStatus || "Paid") === "Paid" ? "Unpaid" : "Paid";
    try {
      await updateDoc(doc(db, "bookings", booking.id), {
        paymentStatus: nextStatus
      });
    } catch (err) {
      console.error("Payment status update failed:", err);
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
      <div className="page-container container" style={{ display: "grid", placeItems: "center" }}>
        <div className="admin-login-card">
          <h2>Verifying Executive Access...</h2>
          <p>Checking authorized admin account credentials.</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page-container container" style={{ display: "grid", placeItems: "center" }}>
        <div className="admin-login-card">
          <h2>Executive Sign-In Required</h2>
          <p>Sign in with your authorized OTF admin account to access operations.</p>
          <button type="button" className="primary-button" onClick={onOpenAuth}>
            Sign In with Admin Account
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="page-container container" style={{ display: "grid", placeItems: "center" }}>
        <div className="admin-login-card">
          <h2>Access Restricted</h2>
          <p>
            The account <strong>{user.email}</strong> is not authorized for admin access.
          </p>
        </div>
      </div>
    );
  }

  const datesRouteObj = ROUTES.find((r) => r.id === datesRouteId) || ROUTES[0];
  const dispatchRouteObj = ROUTES.find((r) => r.id === dispatchRouteId) || ROUTES[0];
  const liveTripObj = ROUTES.find((r) => r.id === liveTripRouteId) || ROUTES[0];
  const capacityOptions = Array.from(
    { length: MAX_BUS_SEATS - MIN_BUS_SEATS + 1 },
    (_, i) => MIN_BUS_SEATS + i
  );

  return (
    <div className="page-container container admin-portal-page">
      <div className="section-heading">
        <div>
          <span className="small-heading">Operations Console</span>
          <h2>OTF Admin Dashboard</h2>
        </div>
        <span className="admin-luggage-count-pill">
          Signed in: {user.email}
        </span>
      </div>

      <div className="admin-side-by-side-row">
        <section className="admin-section-card admin-split-card">
          <div className="admin-section-head">
            <div>
              <span className="small-heading">Client Calendar Dates</span>
              <h3>Available Dates</h3>
              <p>
                Choose available dates for a trip and confirm them separately from trip dispatch.
              </p>
            </div>
            <span className="admin-luggage-count-pill">
              {draftDates.length} {draftDates.length === 1 ? "Date" : "Dates"}
            </span>
          </div>

          <label className="admin-field-label">
            Trip for Available Dates
            <select
              className="otf-route-select"
              value={datesRouteId}
              onChange={(e) => setDatesRouteId(e.target.value)}
            >
              {ROUTES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.from} → {r.to} • {r.bus} (GHC {r.price})
                </option>
              ))}
            </select>
          </label>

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
                Tap dates on the calendar to mark them as available for clients.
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
              Confirm Available Dates
            </button>
          ) : (
            <div className="admin-confirm-box">
              <div className="admin-confirm-summary">
                <strong>Confirm Available Dates Only</strong>
                <span>
                  Trip: <b>{datesRouteObj.from} → {datesRouteObj.to}</b>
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
                  {savingDates ? "Saving Dates..." : "Yes, Confirm Dates"}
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
              <span className="small-heading">Coach, Driver &amp; Time</span>
              <h3>Trip Dispatch</h3>
              <p>
                Set coach seats, driver name, car number, and departure time, then confirm dispatch separately.
              </p>
            </div>
            <span className="admin-luggage-count-pill">
              {clampBusSeats(draftSeats)} Seats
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
                <span>Coach capacity ({MIN_BUS_SEATS}–{MAX_BUS_SEATS} seats)</span>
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

      <section className="otf-live-card" aria-labelledby="live-trip-heading">
        <div className="otf-live-header">
          <div className="otf-live-titles">
            <span className="otf-step-tag">LIVE TRIP STATUS</span>
            <h3 id="live-trip-heading" className="otf-live-title">
              Update Current Live Trip
            </h3>
            <p className="otf-live-subtitle">
              Choose the trip currently live on the Home &amp; Booking screens, adjust departure time if needed, then confirm before it updates.
            </p>
          </div>

          <div className="otf-live-badge" title="Currently active trip">
            <span className="otf-live-dot" aria-hidden="true" />
            <span>
              Live Now: {activeTrip?.from} → {activeTrip?.to} ({activeTrip?.departure})
            </span>
          </div>
        </div>

        <div className="otf-live-controls">
          <div className="otf-field-group otf-dropdown-col" ref={liveDropdownRef}>
            <span
              className="otf-field-label"
              onClick={() => setLiveDropdownOpen((prev) => !prev)}
            >
              Select Live Trip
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
            <h3>Recent Passenger Bookings</h3>
            <p>Live passenger reservations (Paid &amp; Unpaid) across all corridors.</p>
          </div>
          <span className="admin-luggage-count-pill">
            {bookings.length} Total Bookings
          </span>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-data-table">
            <thead>
              <tr>
                <th>Ref</th>
                <th>Passenger</th>
                <th>Route &amp; Date</th>
                <th>Seats</th>
                <th>Payment</th>
                <th>Total</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => {
                const isPaid = (b.paymentStatus || "Paid") === "Paid";
                return (
                  <tr key={b.id}>
                    <td>{b.bookingRef || b.id}</td>
                    <td>{b.passengerName}</td>
                    <td>{b.routeLabel} • {b.travelDateDisplay || b.travelDate}</td>
                    <td>{Array.isArray(b.seats) ? b.seats.join(", ") : b.seat}</td>
                    <td>
                      <button
                        type="button"
                        className={`admin-pay-toggle ${isPaid ? "is-paid" : "is-unpaid"}`}
                        onClick={() => handleTogglePaymentStatus(b)}
                      >
                        {isPaid ? "Paid" : "Unpaid"}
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
                          onClick={async () => {
                            try {
                              await deleteDoc(doc(db, "bookings", b.id));
                            } catch (err) {
                              console.error("Delete failed:", err);
                            }
                          }}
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
                      <small>Oasis Transit &amp; Freight</small>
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
        <p>Oasis Transit &amp; Freight Services • KNUST Parade Grounds • Circle • Tema • Kasoa</p>
      </div>

      <div className="footer-links">
        <a href="#/" onClick={(e) => go(e, "/")}>Home</a>
        <a href="#/book" onClick={(e) => go(e, "/book")}>Book Seats</a>
        <a href="#/freight" onClick={(e) => go(e, "/freight")}>Freight</a>
        <a href="#/about" onClick={(e) => go(e, "/about")}>About</a>
        <a href="#/faq" onClick={(e) => go(e, "/faq")}>FAQ</a>
        <a href="#/contact" onClick={(e) => go(e, "/contact")}>Contact</a>
      </div>

      <div className="footer-copy">
        © {new Date().getFullYear()} Oasis Transit and Freight Services (OTF). All rights reserved.
      </div>
    </footer>
  );
}

// ==========================================
// ROOT APP
// ==========================================
export default function App() {
  const getInitialRoute = () => {
    const hashPath = window.location.hash.replace(/^#/, "");
    if (hashPath) return hashPath;
    if (window.location.pathname === "/admin") return "/admin";
    return "/";
  };

  const [currentRoute, setCurrentRoute] = useState(getInitialRoute);
  const [selectedRoute, setSelectedRoute] = useState(ROUTES[0]);
  const [activeTrip, setActiveTrip] = useState(ROUTES[0]);
  const [totalSeats, setTotalSeats] = useState(DEFAULT_BUS_SEATS);
  const [user, setUser] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [activeTicket, setActiveTicket] = useState(null);
  const [referralCode] = useState(getInitialReferralCode);
  const [availableDatesByRoute, setAvailableDatesByRoute] = useState({});

  useEffect(() => {
    const onHashChange = () => setCurrentRoute(getInitialRoute());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    const unsubSchedules = onSnapshot(
      collection(db, "routeSchedules"),
      (snap) => {
        const map = {};
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.routeId && Array.isArray(data.dates)) {
            map[data.routeId] = data.dates;
          }
        });
        setAvailableDatesByRoute(map);
      },
      (err) => {
        console.error("Schedule sync warning:", err);
      }
    );
    return () => unsubSchedules();
  }, []);

  useEffect(() => {
    const unsubActiveTrip = onSnapshot(
      doc(db, "system_settings", "active_trip"),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        const found = ROUTES.find((r) => r.id === data.routeId);
        if (found) {
          const merged = {
            ...found,
            driverName: data.driverName ?? found.driverName ?? "",
            carNumber: data.carNumber ?? found.carNumber ?? "",
            departure: data.departure || found.departure
          };
          setActiveTrip(merged);
          setSelectedRoute(merged);
        }
      },
      (err) => {
        console.error("Active trip sync warning:", err);
      }
    );
    return () => unsubActiveTrip();
  }, []);

  useEffect(() => {
    const unsubCapacity = onSnapshot(
      doc(db, "system_settings", "bus_capacity"),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        if (typeof data.totalSeats === "number") {
          setTotalSeats(clampBusSeats(data.totalSeats));
        }
      },
      (err) => {
        console.error("Bus capacity sync warning:", err);
      }
    );
    return () => unsubCapacity();
  }, []);

  const navigate = (path) => {
    setCurrentRoute(path);
    if (window.location.hash !== `#${path}`) {
      window.location.hash = `#${path}`;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      if (currentRoute === "/my-bookings") {
        navigate("/");
      }
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  const handleSaveDatesForRoute = (routeId, datesArray) => {
    setAvailableDatesByRoute((prev) => ({
      ...prev,
      [routeId]: datesArray
    }));
  };

  const renderPage = () => {
    switch (currentRoute) {
      case "/book":
        return (
          <BookingPage
            selectedRoute={selectedRoute}
            onSelectRoute={setSelectedRoute}
            totalSeats={totalSeats}
            user={user}
            onOpenAuth={() => setShowAuthModal(true)}
            onBookingCompleted={(completedBooking) => setActiveTicket(completedBooking)}
            referralCode={referralCode}
            availableDatesByRoute={availableDatesByRoute}
          />
        );
      case "/freight":
        return <FreightPage user={user} />;
      case "/my-bookings":
        return (
          <MyBookingsPage
            user={user}
            onOpenAuth={() => setShowAuthModal(true)}
            onViewTicket={(b) => setActiveTicket(b)}
            onNavigate={navigate}
          />
        );
      case "/about":
        return <AboutPage totalSeats={totalSeats} onNavigate={navigate} />;
      case "/faq":
        return <FaqPage onNavigate={navigate} />;
      case "/contact":
        return <ContactPage />;
      case "/admin":
        return (
          <AdminPage
            user={user}
            onOpenAuth={() => setShowAuthModal(true)}
            activeTrip={activeTrip}
            onSelectActiveTrip={(trip) => {
              setActiveTrip(trip);
              setSelectedRoute(trip);
            }}
            totalSeats={totalSeats}
            onUpdateTotalSeats={setTotalSeats}
            availableDatesByRoute={availableDatesByRoute}
            onSaveDatesForRoute={handleSaveDatesForRoute}
            onViewTicket={(b) => setActiveTicket(b)}
          />
        );
      case "/":
      default:
        return (
          <HomePage
            activeTrip={activeTrip}
            totalSeats={totalSeats}
            onSelectRoute={setSelectedRoute}
            onNavigate={navigate}
          />
        );
    }
  };

  return (
    <div className="app">
      <Navbar
        currentRoute={currentRoute}
        onNavigate={navigate}
        user={user}
        onOpenAuth={() => setShowAuthModal(true)}
        onLogout={handleLogout}
      />

      {renderPage()}

      <Footer onNavigate={navigate} />

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onSuccess={() => {}}
        />
      )}

      {activeTicket && (
        <TicketModal
          booking={activeTicket}
          onClose={() => setActiveTicket(null)}
        />
      )}
    </div>
  );
}