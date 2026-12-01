import { useEffect, useMemo, useState } from "react";
import { BrowserRouter, Routes, Route, Link, useNavigate, useLocation } from "react-router-dom";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  where,
  runTransaction,
  serverTimestamp,
  setDoc,
  getDoc,
} from "firebase/firestore";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  GoogleAuthProvider,
  signInWithPopup,
} from "firebase/auth";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { db, auth } from "./firebase";
import "./App.css";

const PAYSTACK_PUBLIC_KEY = "pk_test_624f1964fbc50c0ed4700303e3a5413a0f73b062";
const WHATSAPP_GROUP_URL = "https://chat.whatsapp.com/Gvz4y3GrFMzBbw75pgyTJz?s=cl&p=i&iam=2";

const routesData = [
  { id: "circle", name: "Kumasi → Circle", destination: "Circle", price: 200, duration: "6 hrs", time: "08:00", amenities: ["wifi", "usb", "ac"], popular: true },
  { id: "kasoa", name: "Kumasi → Kasoa", destination: "Kasoa", price: 250, duration: "6 hrs 30 mins", time: "09:30", amenities: ["wifi", "usb", "ac", "wheelchair"], popular: false },
  { id: "tema", name: "Kumasi → Tema", destination: "Tema", price: 230, duration: "6 hrs 30 mins", time: "07:15", amenities: ["usb", "ac"], popular: false },
];

const seats = Array.from({ length: 30 }, (_, index) => index + 1);

const normalizeRefCode = (value) =>
  (value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");

const toLocalYMD = (date) => {
  if (!date) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const parseLocalYMD = (ymd) => {
  if (!ymd) return null;
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
};

const formatTicketDate = (dateString) => {
  if (!dateString) return "";
  const date = parseLocalYMD(dateString) || new Date(dateString);
  const day = String(date.getDate()).padStart(2, "0");
  const month = date.toLocaleString("default", { month: "short" }).toUpperCase();
  return `${day}${month}`;
};

const LogoIcon = () => (
  <div className="logo-symbol">
    <img
      src="/ot-transport-logo.png"
      alt="OT Transport"
      style={{ width: "100%", height: "100%", objectFit: "contain", borderRadius: "inherit", display: "block" }}
    />
  </div>
);

// --- AUTH MODAL COMPONENT ---
const AuthModal = ({ onClose, coordinatorRef }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const recordUserRegistration = async (credUser, displayNameOverride = "") => {
    if (!credUser) return;
    const cleanRef = normalizeRefCode(coordinatorRef);
    const userRef = doc(db, "users", credUser.uid);
    const existingSnap = await getDoc(userRef);
    const existingData = existingSnap.exists() ? existingSnap.data() : {};

    await setDoc(
      userRef,
      {
        uid: credUser.uid,
        email: credUser.email || email,
        fullName: displayNameOverride || existingData.fullName || credUser.displayName || "",
        referredBy: existingData.referredBy || cleanRef || null,
        updatedAt: serverTimestamp(),
        createdAt: existingData.createdAt || serverTimestamp(),
      },
      { merge: true }
    );

    if (cleanRef) {
      await setDoc(
        doc(db, "referrals", `${cleanRef}_${credUser.uid}`),
        {
          coordinatorCode: cleanRef,
          userId: credUser.uid,
          passengerEmail: credUser.email || email,
          passengerName: displayNameOverride || credUser.displayName || "",
          createdAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (isLogin) {
        const res = await signInWithEmailAndPassword(auth, email, password);
        await recordUserRegistration(res.user);
      } else {
        const res = await createUserWithEmailAndPassword(auth, email, password);
        await recordUserRegistration(res.user, fullName);
      }
      onClose();
    } catch (err) {
      setError(err.message.replace("Firebase: ", ""));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError("");
    setLoading(true);
    const provider = new GoogleAuthProvider();
    try {
      const res = await signInWithPopup(auth, provider);
      await recordUserRegistration(res.user);
      onClose();
    } catch (err) {
      setError(err.message.replace("Firebase: ", ""));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ticket-overlay">
      <div className="auth-card">
        <button type="button" className="close-ticket" onClick={onClose}>×</button>
        <h2>{isLogin ? "Welcome Back" : "Create an Account"}</h2>
        <p>{isLogin ? "Log in to manage your bookings." : "Sign up to book seats and track your trips."}</p>
        {coordinatorRef && (
          <div className="referral-banner" style={{ marginBottom: "14px" }}>
            Invited via coordinator link: <strong>{coordinatorRef}</strong>
          </div>
        )}
        {error && <div className="booking-error" style={{ marginBottom: "15px" }}>{error}</div>}
        <button type="button" onClick={handleGoogleLogin} className="google-btn" disabled={loading}>
          <svg viewBox="0 0 24 24" width="20" height="20" xmlns="http://www.w3.org/2000/svg">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
          </svg>
          Continue with Google
        </button>
        <div className="auth-divider"><span>or continue with email</span></div>
        <form onSubmit={handleSubmit} className="auth-form">
          {!isLogin && (
            <label>Full Name<input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required placeholder="Enter your full name" /></label>
          )}
          <label>Email Address<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" /></label>
          <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="••••••••" minLength="6" /></label>
          <button type="submit" className="primary-button" disabled={loading}>{loading ? "Processing..." : isLogin ? "Log In" : "Sign Up"}</button>
        </form>
        <div className="auth-toggle">
          {isLogin ? "Don't have an account? " : "Already have an account? "}
          <span onClick={() => { setIsLogin(!isLogin); setError(""); }}>{isLogin ? "Sign up" : "Log in"}</span>
        </div>
      </div>
    </div>
  );
};

// --- SHARED NAVBAR (THREE-LINE DROPDOWN ON MOBILE) ---
const Navbar = ({ user, onLoginClick, onLogout }) => {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <nav className="navbar">
      <Link to="/" className="logo" onClick={closeMenu}>
        <LogoIcon />
        <div><strong>OTF</strong><span>Oases Transit & Freight</span></div>
      </Link>

      <div className="nav-links">
        <Link to="/" className={location.pathname === "/" ? "active-nav" : ""}>Home</Link>
        <Link to="/routes" className={location.pathname === "/routes" ? "active-nav" : ""}>Routes</Link>
        <Link to="/book" className={location.pathname === "/book" ? "active-nav" : ""}>Book a Seat</Link>
        {user && <Link to="/my-bookings" className={location.pathname === "/my-bookings" ? "active-nav" : ""}>My Bookings</Link>}
        <Link to="/contact" className={location.pathname === "/contact" ? "active-nav" : ""}>Contact</Link>
      </div>

      <div className="nav-auth">
        {user ? (
          <div className="user-profile">
            <span>{user.email.split("@")[0]}</span>
            <button type="button" className="logout-btn" onClick={onLogout}>Logout</button>
          </div>
        ) : (
          <button type="button" className="nav-button" onClick={onLoginClick}>Login / Sign Up</button>
        )}
      </div>

      <button
        type="button"
        className="mobile-menu-toggle"
        aria-label="Open navigation menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((prev) => !prev)}
      >
        {menuOpen ? "✕" : "☰"}
      </button>

      {menuOpen && (
        <div className="mobile-dropdown-menu">
          <Link to="/" className={location.pathname === "/" ? "active-nav" : ""} onClick={closeMenu}>Home</Link>
          <Link to="/routes" className={location.pathname === "/routes" ? "active-nav" : ""} onClick={closeMenu}>Routes</Link>
          <Link to="/book" className={location.pathname === "/book" ? "active-nav" : ""} onClick={closeMenu}>Book a Seat</Link>
          {user && (
            <Link to="/my-bookings" className={location.pathname === "/my-bookings" ? "active-nav" : ""} onClick={closeMenu}>My Bookings</Link>
          )}
          <Link to="/contact" className={location.pathname === "/contact" ? "active-nav" : ""} onClick={closeMenu}>Contact</Link>
          <div className="mobile-dropdown-divider" />
          {user ? (
            <div className="mobile-dropdown-user">
              <span>{user.email.split("@")[0]}</span>
              <button type="button" className="logout-btn" onClick={() => { closeMenu(); onLogout(); }}>Logout</button>
            </div>
          ) : (
            <button type="button" className="nav-button" style={{ width: "100%" }} onClick={() => { closeMenu(); onLoginClick(); }}>
              Login / Sign Up
            </button>
          )}
        </div>
      )}
    </nav>
  );
};

// --- HOME PAGE (TRANSPARENT BACKGROUND VIDEO) ---
const HomePage = ({ setSelectedRoute, liveTrip }) => {
  const navigate = useNavigate();
  const recommendedRoute = routesData.find((r) => r.popular) || routesData[0];

  return (
    <main className="page-container home-video-page">
      <section className="hero hero-with-video">
        <div className="hero-video-wrapper" aria-hidden="true">
          <video className="hero-bg-video" src="/hero-video.mp4" autoPlay loop muted playsInline />
          <div className="hero-video-overlay"></div>
        </div>

        <div className="hero-content">
          <div className="hero-badge">PREMIUM TRANSIT EXPERIENCE</div>
          <h1>Redefining campus <span>transportation.</span></h1>
          <p>Experience a new standard of student travel. Secure your seat, track availability in real-time, and travel with absolute comfort.</p>
          <div className="hero-actions">
            <Link to="/book" className="primary-button">Reserve Your Seat</Link>
            <Link to="/routes" className="secondary-button">Explore Routes</Link>
          </div>
          <div className="hero-stats">
            <div><strong>30</strong><span>Executive Seats</span></div>
            <div><strong>3</strong><span>Premium Routes</span></div>
            <div><strong>100%</strong><span>Secure Booking</span></div>
          </div>
        </div>

        <div className="hero-glass-card" onClick={() => { setSelectedRoute(recommendedRoute); navigate("/dashboard"); }}>
          <div className="glass-shine"></div>
          <div className="glass-header"><span className="live-dot"></span><p>Live Trip Status</p></div>
          <div className="glass-route">
            <div className="route-point"><span className="dot origin"></span><p>Kumasi</p><small>Terminal</small></div>
            <div className="route-line-animation"><span className="line"></span><span className="bus-icon">🚌</span></div>
            <div className="route-point"><span className="dot destination"></span><p>{recommendedRoute.destination}</p><small>Destination</small></div>
          </div>
          <div className="glass-footer">
            <div><small>Next Departure</small><strong>{liveTrip?.departureTime || recommendedRoute.time}</strong></div>
            <div><small>Bus Number</small><strong>{liveTrip?.busNumber || "OTF-VIP-30"}</strong></div>
          </div>
          <div className="explore-hint">Tap to view full dashboard →</div>
        </div>
      </section>
    </main>
  );
};

// --- ROUTES PAGE ---
const RoutesPage = ({ selectedRoute, setSelectedRoute }) => {
  const navigate = useNavigate();
  return (
    <main className="page-container container">
      <div className="section-heading">
        <div><div className="small-heading">OUR NETWORK</div><h2>Select your destination</h2></div>
        <p>Choose a route and secure your preferred seat before the bus fills up.</p>
      </div>
      <div className="route-grid">
        {routesData.map((route) => (
          <button type="button" className={`route-card ${selectedRoute.id === route.id ? "active-route" : ""}`} key={route.id} onClick={() => { setSelectedRoute(route); navigate("/book"); }}>
            <div className="route-card-top"><span className="route-icon">→</span><span className="route-price">GH₵{route.price}</span></div>
            <h3>{route.name}</h3>
            <p>Approximate travel time: {route.duration}</p>
            <div className="route-amenities">
              {route.amenities.includes("wifi") && <span title="Wi-Fi">📶</span>}
              {route.amenities.includes("usb") && <span title="USB Charging">🔌</span>}
              {route.amenities.includes("ac") && <span title="Air Conditioning">❄️</span>}
              {route.amenities.includes("wheelchair") && <span title="Wheelchair Accessible">♿</span>}
            </div>
            <div className="route-card-bottom"><span>Book this Route</span><span>↗</span></div>
          </button>
        ))}
      </div>
    </main>
  );
};

// --- BOOKING PAGE (WITH PER-ROUTE OPEN CALENDAR DATES) ---
const BookingPage = ({
  selectedRoute, setSelectedRoute, selectedSeats, bookedSeats, chooseSeat,
  formData, handleInputChange, generateTicket, bookingError, isBooking,
  totalPrice, user, onLoginClick,
  promoCode, setPromoCode, applyPromo, promoMessage, discount,
  wantsSnack, setWantsSnack, luggageCount, setLuggageCount, coordinatorRef, liveTrip,
  availableDatesForRoute,
}) => {
  const isBusFull = bookedSeats.length >= 30;
  const currentBusNumber = liveTrip?.busNumber || "OTF-VIP-30";
  const [calendarOpen, setCalendarOpen] = useState(false);

  const allowedDateObjects = useMemo(
    () => (availableDatesForRoute || []).map(parseLocalYMD).filter(Boolean),
    [availableDatesForRoute]
  );

  const hasOpenDates = allowedDateObjects.length > 0;

  const handleDateSelect = (date) => {
    const formattedDate = toLocalYMD(date);
    handleInputChange({ target: { name: "travelDate", value: formattedDate } });
    setCalendarOpen(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  return (
    <main className="page-container container">
      <div className="booking-header">
        <div className="small-heading">SECURE YOUR SPOT</div>
        <h2>Select your seats</h2>
        <p>Select one or multiple available seats for your journey.</p>
      </div>
      <div className="booking-layout">
        <div className="seat-area">
          <div className="bus-label">
            FRONT OF BUS ({currentBusNumber})
            {formData.travelDate ? ` · ${formData.travelDate}` : ""}
          </div>

          {isBusFull ? (
            <div className="bus-full-alert">
              <h3>🚌 Bus Fully Booked</h3>
              <p>All 30 seats on this bus have been reserved. Please wait for the admin to dispatch the next bus.</p>
            </div>
          ) : (
            <div className="bus-seat-layout">
              <div className="driver-area">DRIVER</div>
              <div className="seat-grid">
                {seats.map((seat) => {
                  const isBooked = bookedSeats.includes(seat);
                  const isSelected = selectedSeats.includes(seat);
                  return (
                    <button
                      type="button"
                      key={seat}
                      className={`seat ${isSelected ? "selected-seat" : ""} ${isBooked ? "booked-seat" : ""}`}
                      disabled={isBooked}
                      onClick={() => chooseSeat(seat)}
                    >
                      {seat}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="seat-legend">
            <span><i className="legend available"></i>Available</span>
            <span><i className="legend selected"></i>Selected</span>
            <span><i className="legend booked"></i>Booked</span>
          </div>
        </div>

        <form className="booking-form" onSubmit={generateTicket}>
          <div className="form-top"><div className="small-heading">PASSENGER DETAILS</div><h3>Complete your booking</h3></div>

          {coordinatorRef && (
            <div className="referral-banner">
              Referred by Coordinator: <strong>{coordinatorRef}</strong>
            </div>
          )}

          <label>Selected Route
            <select value={selectedRoute.id} onChange={(e) => { const r = routesData.find((rt) => rt.id === e.target.value); setSelectedRoute(r); }} className="route-select" disabled={isBusFull}>
              {routesData.map((r) => <option key={r.id} value={r.id}>{r.name} - GH₵{r.price}</option>)}
            </select>
          </label>
          <label>Full name<input type="text" name="fullName" placeholder="Enter your full name" value={formData.fullName} onChange={handleInputChange} required disabled={isBusFull} /></label>
          <label>Phone number<input type="tel" name="phone" placeholder="e.g. 024 000 0000" value={formData.phone} onChange={handleInputChange} required disabled={isBusFull} /></label>

          <label className="calendar-label">
            Travel Date {hasOpenDates ? `(${allowedDateObjects.length} date${allowedDateObjects.length > 1 ? "s" : ""} open)` : "(No dates opened yet)"}
            <DatePicker
              selected={parseLocalYMD(formData.travelDate)}
              onChange={handleDateSelect}
              onSelect={handleDateSelect}
              open={calendarOpen}
              onInputClick={() => hasOpenDates && setCalendarOpen(true)}
              onClickOutside={() => setCalendarOpen(false)}
              includeDates={allowedDateObjects}
              shouldCloseOnSelect={true}
              placeholderText={hasOpenDates ? "Tap to pick an available date" : "No dates open for this route yet"}
              className="custom-datepicker-input"
              dateFormat="dd/MM/yyyy"
              showPopperArrow={false}
              readOnly
              required
              disabled={isBusFull || !hasOpenDates}
            />
          </label>

          <label>Luggage Bags (Generates Luggage Tickets)
            <input
              type="number"
              min="0"
              max="10"
              value={luggageCount}
              onChange={(e) => setLuggageCount(Math.max(0, Math.min(10, parseInt(e.target.value, 10) || 0)))}
              disabled={isBusFull}
            />
          </label>

          <div className="snack-card" style={{ opacity: isBusFull ? 0.5 : 1 }}>
            <div className="snack-header">
              <div className="snack-icon-wrapper"><span>🍱</span></div>
              <div className="snack-text">
                <div className="snack-title-row">
                  <strong>Complimentary Snack</strong>
                  <span className="snack-badge">FREE</span>
                </div>
                <p>Enjoy a premium refreshment on us.</p>
              </div>
            </div>
            <label className="premium-switch">
              <input type="checkbox" checked={wantsSnack} onChange={(e) => setWantsSnack(e.target.checked)} disabled={isBusFull} />
              <span className="premium-slider"></span>
            </label>
          </div>

          <div className="promo-section" style={{ opacity: isBusFull ? 0.5 : 1 }}>
            <label>Promo Code</label>
            <div className="promo-input-group">
              <input type="text" placeholder="Enter code (e.g. OTF2026)" value={promoCode} onChange={(e) => setPromoCode(e.target.value.toUpperCase())} disabled={isBusFull} />
              <button type="button" onClick={applyPromo} className="apply-btn" disabled={isBusFull}>Apply</button>
            </div>
            {promoMessage && <span className={`promo-message ${discount > 0 ? "success" : "error"}`}>{promoMessage}</span>}
          </div>

          {bookingError && <div className="booking-error">{bookingError}</div>}

          <div className="booking-summary">
            <div><span>Route</span><strong>{selectedRoute.name}</strong></div>
            <div><span>Seats</span><strong>{selectedSeats.length ? [...selectedSeats].sort((a, b) => a - b).join(", ") : "None selected"}</strong></div>
            <div><span>Luggage Bags</span><strong>{luggageCount}</strong></div>
            <div><span>Snack Opt-in</span><strong>{wantsSnack ? "Yes 🍱" : "No"}</strong></div>
            {coordinatorRef && <div><span>Coordinator</span><strong>{coordinatorRef}</strong></div>}
            {discount > 0 && (<div className="discount-row"><span>Discount ({discount * 100}%)</span><strong style={{ color: "#ef4444" }}>- GH₵{(selectedSeats.length * selectedRoute.price * discount).toFixed(2)}</strong></div>)}
            <div className="total-row"><span>Total fare</span><strong>GH₵{totalPrice.toFixed(2)}</strong></div>
          </div>

          {!user && !isBusFull && (<div className="login-prompt"><p>Already have an account? <span onClick={onLoginClick}>Log in here</span> to save this booking.</p></div>)}

          <button type="submit" className="payment-button" disabled={isBooking || isBusFull || !hasOpenDates}>
            {isBusFull
              ? "Bus Fully Booked"
              : !hasOpenDates
              ? "No Travel Dates Open Yet"
              : isBooking
              ? "Processing Payment..."
              : `Pay & Confirm Booking (GH₵${totalPrice.toFixed(2)})`}
          </button>
        </form>
      </div>
    </main>
  );
};

// --- MY BOOKINGS PAGE (VIEW ONLY — DELETE RESERVED FOR ADMIN) ---
const MyBookingsPage = ({ user, onLoginClick, onViewTicket }) => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "bookings"), where("userId", "==", user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const b = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      b.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
      setBookings(b);
      setLoading(false);
    });
    return unsubscribe;
  }, [user]);

  if (!user) {
    return (<main className="page-container container" style={{ textAlign: "center", paddingTop: "100px" }}><h2>Please log in to view your bookings.</h2><button type="button" className="primary-button" onClick={onLoginClick} style={{ marginTop: "20px" }}>Log In / Sign Up</button></main>);
  }

  return (
    <main className="page-container container">
      <div className="section-heading"><div><div className="small-heading">YOUR PROFILE</div><h2>My Bookings</h2></div><p>View all your past and upcoming trips.</p></div>
      {loading ? (<p>Loading your bookings...</p>) : bookings.length === 0 ? (
        <div className="empty-state"><h3>No bookings yet</h3><p>Your booked tickets will appear here.</p><Link to="/book" className="primary-button" style={{ marginTop: "20px", display: "inline-block" }}>Book a Seat</Link></div>
      ) : (
        <div className="bookings-list">
          {bookings.map((b) => (
            <div key={b.id} className="booking-history-card">
              <div className="bh-header"><span className="bh-status">{b.paymentStatus === "pending" ? "Confirmed" : "Paid"}</span><span className="bh-date">{new Date(b.createdAt?.toDate() || Date.now()).toLocaleDateString()}</span></div>
              <div className="bh-body">
                <h3>{b.route}</h3>
                <p><strong>Travel Date:</strong> {b.travelDate}</p>
                <p><strong>Seats:</strong> {(b.seats || []).join(", ")}</p>
                <p><strong>Luggage Bags:</strong> {b.luggageCount ?? 0}</p>
                <p><strong>Total Fare:</strong> GH₵{(b.totalPrice || 0).toFixed(2)}</p>
              </div>
              <button type="button" className="secondary-button" style={{ width: "100%", marginTop: "20px", textAlign: "center" }} onClick={() => onViewTicket(b)}>
                View Ticket
              </button>
            </div>
          ))}
        </div>
      )}
    </main>
  );
};

// --- CONTACT PAGE (COMPLAINTS, MESSAGES, FIRESTORE + EMAIL + WHATSAPP) ---
const ContactPage = () => {
  const [contactData, setContactData] = useState({ name: "", email: "", message: "" });
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    if (!contactData.name || !contactData.email || !contactData.message) return;

    setIsSending(true);
    setSubmitError("");

    const payload = {
      name: contactData.name.trim(),
      email: contactData.email.trim(),
      message: contactData.message.trim(),
    };

    try {
      await addDoc(collection(db, "complaints"), {
        ...payload,
        createdAt: serverTimestamp(),
      });

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      try {
        await fetch("https://formsubmit.co/ajax/info@oasestransit.org", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            name: payload.name,
            email: payload.email,
            message: payload.message,
            _subject: `New OTF Message / Complaint from ${payload.name}`,
            _replyto: payload.email,
          }),
          signal: controller.signal,
        });
      } catch {
        // Ignore network/timeout if complaint is already saved to Firestore
      } finally {
        clearTimeout(timeoutId);
      }

      setIsSubmitted(true);
      setContactData({ name: "", email: "", message: "" });
      setTimeout(() => {
        setIsSubmitted(false);
      }, 6000);
    } catch {
      setSubmitError("Could not submit message. Please check your connection or Firestore rules.");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <main className="page-container container">
      <div className="section-heading" style={{ justifyContent: "center", textAlign: "center", marginBottom: "40px" }}>
        <div><div className="small-heading">GET IN TOUCH</div><h2>Contact Us</h2><p style={{ marginTop: "10px", margin: "10px auto 0" }}>We are here to help you 24/7.</p></div>
      </div>
      <div className="contact-grid">
        <div className="contact-info-col">
          <div className="contact-card"><h3>📍 Our Office</h3><p>Parade Grounds, Kumasi</p><p>Ashanti Region, Ghana</p></div>
          <div className="contact-card"><h3>📞 Phone Support</h3><p>0543316340</p><p>0500305099</p></div>
          <div className="contact-card"><h3>✉️ Email Us</h3><p>info@oasestransit.org</p></div>
          <div className="contact-card">
            <h3>💬 Passenger WhatsApp</h3>
            <p style={{ marginBottom: "14px" }}>Join our main group for live departure updates.</p>
            <a
              href={WHATSAPP_GROUP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="primary-button"
              style={{ fontSize: "13px", padding: "12px 18px" }}
            >
              Join WhatsApp Group
            </a>
          </div>
        </div>
        <div className="contact-form-card">
          <h3>Send us a message or complaint</h3>
          {isSubmitted ? (
            <div className="success-message">
              <span>✅</span>
              <h4>Message Sent Successfully!</h4>
              <p>Your message has been delivered to info@oasestransit.org. Our team will get back to you shortly.</p>
            </div>
          ) : (
            <form onSubmit={handleContactSubmit} className="contact-form">
              {submitError && <div className="booking-error">{submitError}</div>}
              <label>Your Name<input type="text" placeholder="Enter your full name" value={contactData.name} onChange={(e) => setContactData({ ...contactData, name: e.target.value })} required disabled={isSending} /></label>
              <label>Email Address<input type="email" placeholder="Enter your email" value={contactData.email} onChange={(e) => setContactData({ ...contactData, email: e.target.value })} required disabled={isSending} /></label>
              <label>Message / Complaint<textarea rows="5" placeholder="How can we help you?" value={contactData.message} onChange={(e) => setContactData({ ...contactData, message: e.target.value })} required disabled={isSending}></textarea></label>
              <button type="submit" className="primary-button" disabled={isSending}>
                {isSending ? "Sending..." : "Submit Message"}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
};

// --- DASHBOARD PAGE ---
const DashboardPage = ({ selectedRoute, bookedSeats, liveTrip }) => {
  const navigate = useNavigate();
  return (
    <main className="page-container container">
      <button type="button" className="back-button" onClick={() => navigate(-1)}>← Back</button>
      <div className="dashboard-header">
        <h1>Live Trip Dashboard</h1>
        <p>Real-time overview of the {selectedRoute.name} route.</p>
      </div>
      <div className="dashboard-grid">
        <div className="dash-card">
          <h3>Vehicle Status</h3>
          <div className="status-indicator"><span className="live-dot"></span><p>On Schedule</p></div>
          <div className="bus-info">
            <p><strong>Bus ID:</strong> {liveTrip?.busNumber || "OTF-VIP-30"}</p>
            <p><strong>Driver:</strong> {liveTrip?.driverName || "Kwame A."}</p>
            <p><strong>Departure:</strong> {liveTrip?.departureTime || selectedRoute.time}</p>
            <p><strong>Est. Arrival:</strong> {liveTrip?.arrivalTime || "14:00"}</p>
          </div>
        </div>
        <div className="dash-card">
          <h3>Seat Occupancy</h3>
          <div className="progress-bar-container"><div className="progress-bar" style={{ width: `${(bookedSeats.length / 30) * 100}%` }}></div></div>
          <p className="occupancy-text">{bookedSeats.length} / 30 seats booked</p>
          <button type="button" className="primary-button" onClick={() => navigate("/book")}>Book Remaining Seats</button>
        </div>
        <div className="dash-card wide">
          <h3>Route Map & Live Tracking</h3>
          <div className="mock-map">
            <div className="map-line"></div>
            <div className="map-point origin">Kumasi</div>
            <div className="map-point mid">Highway</div>
            <div className="map-point dest">{selectedRoute.destination}</div>
            <div className="live-vehicle">🚌</div>
          </div>
        </div>
      </div>
    </main>
  );
};

// --- SECURE EXECUTIVE ADMIN PAGE (DATES, LIVE TRIP, FLEET, REFERRALS & LUGGAGE) ---
const AdminPage = ({ user, onLoginClick, liveTrip, onPrintLuggageTickets }) => {
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingRole, setCheckingRole] = useState(true);

  const [formData, setFormData] = useState({
    driverName: liveTrip?.driverName || "",
    busNumber: liveTrip?.busNumber || "",
    departureTime: liveTrip?.departureTime || "",
    arrivalTime: liveTrip?.arrivalTime || "",
  });

  const [scheduleRouteId, setScheduleRouteId] = useState(routesData[0].id);
  const [pickerDate, setPickerDate] = useState(null);
  const [routeDatesMap, setRouteDatesMap] = useState({
    circle: [],
    kasoa: [],
    tema: [],
  });
  const [savingDates, setSavingDates] = useState(false);

  const [isUpdating, setIsUpdating] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [error, setError] = useState("");

  const [coordinators, setCoordinators] = useState([]);
  const [coordinatorName, setCoordinatorName] = useState("");
  const [coordinatorCode, setCoordinatorCode] = useState("");
  const [copiedCode, setCopiedCode] = useState("");
  const [allBookings, setAllBookings] = useState([]);
  const [filterCoordinator, setFilterCoordinator] = useState("ALL");

  useEffect(() => {
    async function checkAdminStatus() {
      if (!user) {
        setIsAdmin(false);
        setCheckingRole(false);
        return;
      }
      try {
        const adminDoc = await getDoc(doc(db, "admins", user.uid));
        setIsAdmin(adminDoc.exists());
      } catch (err) {
        console.error("Error checking admin status:", err);
        setIsAdmin(false);
      } finally {
        setCheckingRole(false);
      }
    }
    checkAdminStatus();
  }, [user]);

  useEffect(() => {
    if (liveTrip) {
      setFormData({
        driverName: liveTrip.driverName || "",
        busNumber: liveTrip.busNumber || "",
        departureTime: liveTrip.departureTime || "",
        arrivalTime: liveTrip.arrivalTime || "",
      });
      if (liveTrip.availableDatesByRoute) {
        setRouteDatesMap({
          circle: liveTrip.availableDatesByRoute.circle || [],
          kasoa: liveTrip.availableDatesByRoute.kasoa || [],
          tema: liveTrip.availableDatesByRoute.tema || [],
        });
      }
    }
  }, [liveTrip]);

  useEffect(() => {
    if (!isAdmin) return undefined;

    const unsubCoords = onSnapshot(collection(db, "coordinators"), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
      setCoordinators(list);
    });

    const unsubBookings = onSnapshot(collection(db, "bookings"), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
      setAllBookings(list);
    });

    return () => {
      unsubCoords();
      unsubBookings();
    };
  }, [isAdmin]);

  const handleUpdate = async (e) => {
    e.preventDefault();
    setIsUpdating(true);
    setSuccessMsg("");
    setError("");
    try {
      await setDoc(
        doc(db, "system_settings", "live_trip"),
        {
          ...formData,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setSuccessMsg("Live Trip Info Updated Successfully! (Broadcasted to all users)");
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch {
      setError("Failed to update. Make sure your Firestore Security Rules allow admins to write.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleAddRouteDate = async (dateObj) => {
    if (!dateObj) return;
    const ymd = toLocalYMD(dateObj);
    setPickerDate(null);
    const existing = routeDatesMap[scheduleRouteId] || [];
    if (existing.includes(ymd)) return;

    const updatedList = [...existing, ymd].sort();
    const updatedMap = { ...routeDatesMap, [scheduleRouteId]: updatedList };
    setRouteDatesMap(updatedMap);

    setSavingDates(true);
    setError("");
    try {
      await setDoc(
        doc(db, "system_settings", "live_trip"),
        {
          availableDatesByRoute: updatedMap,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      const routeLabel = routesData.find((r) => r.id === scheduleRouteId)?.name || scheduleRouteId;
      setSuccessMsg(`Opened ${ymd} for booking on ${routeLabel}.`);
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch {
      setError("Failed to save travel date. Check Firestore permissions.");
    } finally {
      setSavingDates(false);
    }
  };

  const handleRemoveRouteDate = async (ymd) => {
    const updatedList = (routeDatesMap[scheduleRouteId] || []).filter((d) => d !== ymd);
    const updatedMap = { ...routeDatesMap, [scheduleRouteId]: updatedList };
    setRouteDatesMap(updatedMap);

    setSavingDates(true);
    setError("");
    try {
      await setDoc(
        doc(db, "system_settings", "live_trip"),
        {
          availableDatesByRoute: updatedMap,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setSuccessMsg(`Removed ${ymd} from available booking dates.`);
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch {
      setError("Failed to remove travel date.");
    } finally {
      setSavingDates(false);
    }
  };

  const handleNextBus = async () => {
    if (!window.confirm("Are you sure you want to dispatch the next bus? This will reset the seat map for the new bus.")) return;

    setIsUpdating(true);
    try {
      const currentBusNum = parseInt(liveTrip?.busNumber?.replace(/\D/g, "") || "1", 10);
      const nextBusNumber = `OTF-BUS-${currentBusNum + 1}`;

      await setDoc(
        doc(db, "system_settings", "live_trip"),
        {
          busNumber: nextBusNumber,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      setSuccessMsg(`Successfully deployed ${nextBusNumber}. Seats are now available!`);
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch {
      setError("Failed to deploy new bus.");
    } finally {
      setIsUpdating(false);
    }
  };

  const getReferralUrl = (code) => {
    const clean = normalizeRefCode(code);
    return `${window.location.origin}/?ref=${encodeURIComponent(clean)}`;
  };

  const handleCreateCoordinatorLink = async (e) => {
    e.preventDefault();
    setError("");
    const cleanName = coordinatorName.trim();
    const cleanCode = normalizeRefCode(coordinatorCode);
    if (!cleanName || !cleanCode) {
      setError("Enter both a coordinator name and a unique link code.");
      return;
    }
    try {
      await setDoc(
        doc(db, "coordinators", cleanCode),
        {
          name: cleanName,
          code: cleanCode,
          url: getReferralUrl(cleanCode),
          createdAt: serverTimestamp(),
        },
        { merge: true }
      );
      setCoordinatorName("");
      setCoordinatorCode("");
      setSuccessMsg(`Unique coordinator link generated for ${cleanName} (${cleanCode}).`);
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch {
      setError("Could not save coordinator link. Check Firestore permissions.");
    }
  };

  const handleCopyLink = async (code) => {
    const url = getReferralUrl(code);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(""), 2500);
    } catch {
      setError("Copy this link manually: " + url);
    }
  };

  const coordinatorNameMap = useMemo(() => {
    const map = {};
    coordinators.forEach((c) => {
      map[c.code] = c.name;
    });
    return map;
  }, [coordinators]);

  const referredBookings = useMemo(
    () => allBookings.filter((b) => Boolean(b.referredBy)),
    [allBookings]
  );

  const filteredReferrals = useMemo(() => {
    if (filterCoordinator === "ALL") return referredBookings;
    return referredBookings.filter((b) => b.referredBy === filterCoordinator);
  }, [referredBookings, filterCoordinator]);

  const bookingsWithLuggage = useMemo(
    () => allBookings.filter((b) => (b.luggageCount ?? (b.luggageTickets?.length || 0)) > 0),
    [allBookings]
  );

  if (!user) {
    return (
      <main className="page-container container" style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "60vh" }}>
        <div className="admin-login-card">
          <h2>Executive Portal</h2>
          <p>You must be logged in with an Executive account to access this page.</p>
          <button type="button" className="primary-button" onClick={onLoginClick}>Log In Now</button>
        </div>
      </main>
    );
  }

  if (checkingRole) {
    return <main className="page-container container" style={{ textAlign: "center", paddingTop: "100px" }}><p>Verifying Executive Credentials...</p></main>;
  }

  if (!isAdmin) {
    return (
      <main className="page-container container" style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "60vh" }}>
        <div className="admin-login-card" style={{ borderColor: "#ef4444" }}>
          <h2 style={{ color: "#ef4444" }}>Access Denied</h2>
          <p>Your account ({user.email}) does not have Executive privileges.</p>
          <Link to="/" className="primary-button">Return to Home</Link>
        </div>
      </main>
    );
  }

  const activeRouteDates = routeDatesMap[scheduleRouteId] || [];

  return (
    <main className="page-container container">
      <div className="section-heading">
        <div>
          <div className="small-heading">EXECUTIVE CONTROL</div>
          <h2>Admin Dashboard</h2>
        </div>
        <p>Manage live trips, open booking dates, fleet, coordinator links, and luggage tickets.</p>
      </div>

      {successMsg && <div className="success-message" style={{ padding: "15px", marginBottom: "20px", fontSize: "14px" }}><p>{successMsg}</p></div>}
      {error && <div className="booking-error" style={{ marginBottom: "20px" }}>{error}</div>}

      <div className="admin-section-card">
        <h3>Available Booking Dates (Per Route / Ride)</h3>
        <p style={{ color: "#64748b", fontSize: "14px", marginBottom: "18px" }}>
          Select a route and pick the exact dates passengers are allowed to book. Only dates listed below will be selectable on the booking page.
        </p>

        <div className="coordinator-form" style={{ alignItems: "end" }}>
          <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontWeight: 600, fontSize: "13px" }}>
            Select Route / Ride
            <select
              value={scheduleRouteId}
              onChange={(e) => setScheduleRouteId(e.target.value)}
              className="route-select"
            >
              {routesData.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.time})
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontWeight: 600, fontSize: "13px" }}>
            Add an Open Date
            <DatePicker
              selected={pickerDate}
              onChange={handleAddRouteDate}
              onSelect={handleAddRouteDate}
              shouldCloseOnSelect={true}
              minDate={new Date(new Date().setHours(0, 0, 0, 0))}
              highlightDates={activeRouteDates.map(parseLocalYMD).filter(Boolean)}
              placeholderText="Click to select a date to open"
              className="custom-datepicker-input"
              dateFormat="dd/MM/yyyy"
              showPopperArrow={false}
              disabled={savingDates}
            />
          </label>
        </div>

        <div style={{ marginTop: "14px" }}>
          <strong style={{ fontSize: "13px", display: "block", marginBottom: "10px" }}>
            Open Dates for {routesData.find((r) => r.id === scheduleRouteId)?.name} ({activeRouteDates.length}):
          </strong>
          {activeRouteDates.length === 0 ? (
            <p className="admin-empty-note">No dates opened for this route yet. Pick a date above to open bookings.</p>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
              {activeRouteDates.map((ymd) => (
                <span
                  key={ymd}
                  className="code-pill"
                  style={{ display: "inline-flex", alignItems: "center", gap: "8px", padding: "6px 12px", fontSize: "13px" }}
                >
                  {ymd}
                  <button
                    type="button"
                    onClick={() => handleRemoveRouteDate(ymd)}
                    disabled={savingDates}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#ef4444",
                      fontWeight: "bold",
                      cursor: "pointer",
                      fontSize: "15px",
                      lineHeight: 1,
                    }}
                    title="Close this date"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="admin-dashboard">
        <div className="admin-form-card">
          <h3>Live Trip Details</h3>
          <form onSubmit={handleUpdate} className="booking-form">
            <label>Driver's Name
              <input type="text" value={formData.driverName} onChange={(e) => setFormData({ ...formData, driverName: e.target.value })} placeholder="e.g. Kwame A." required />
            </label>
            <label>Bus/Car Number
              <input type="text" value={formData.busNumber} onChange={(e) => setFormData({ ...formData, busNumber: e.target.value })} placeholder="e.g. OTF-VIP-30" required />
            </label>
            <div className="admin-grid-2col">
              <label>Departure Time
                <input type="time" value={formData.departureTime} onChange={(e) => setFormData({ ...formData, departureTime: e.target.value })} required />
              </label>
              <label>Arrival Time
                <input type="time" value={formData.arrivalTime} onChange={(e) => setFormData({ ...formData, arrivalTime: e.target.value })} required />
              </label>
            </div>
            <button type="submit" className="payment-button" disabled={isUpdating}>
              {isUpdating ? "Updating System..." : "Broadcast Live Trip Update"}
            </button>
          </form>
        </div>

        <div className="admin-preview-card">
          <h3>Fleet Management</h3>
          <p style={{ color: "#64748b", fontSize: "14px", marginBottom: "15px" }}>Use this if the current bus is fully booked.</p>

          <div className="admin-fleet-row">
            <div className="bus-info admin-bus-info">
              <p><strong>Current Active Bus:</strong> {liveTrip?.busNumber || "OTF-VIP-30"}</p>
              <p style={{ marginTop: "15px", fontSize: "11px", color: "#94a3b8" }}>
                Last Updated: {liveTrip?.updatedAt ? new Date(liveTrip.updatedAt.toDate()).toLocaleString() : "Never"}
              </p>
            </div>

            <button type="button" onClick={handleNextBus} className="secondary-button admin-dispatch-btn" disabled={isUpdating}>
              Dispatch Next Bus
            </button>
          </div>
        </div>
      </div>

      <div className="admin-section-card">
        <h3>Coordinator Referral Links & Brought Passengers</h3>
        <p style={{ color: "#64748b", fontSize: "14px", marginBottom: "20px" }}>
          Create a unique link for each coordinator. When people register or book through their link, it records who brought them.
        </p>

        <form onSubmit={handleCreateCoordinatorLink} className="coordinator-form">
          <input
            type="text"
            placeholder="Coordinator name (e.g. Kofi Boateng)"
            value={coordinatorName}
            onChange={(e) => {
              setCoordinatorName(e.target.value);
              if (!coordinatorCode) {
                setCoordinatorCode(normalizeRefCode(e.target.value));
              }
            }}
            required
          />
          <input
            type="text"
            placeholder="Unique code (e.g. kofi01)"
            value={coordinatorCode}
            onChange={(e) => setCoordinatorCode(normalizeRefCode(e.target.value))}
            required
          />
          <button type="submit" className="primary-button">Generate Link</button>
        </form>

        {coordinators.length > 0 && (
          <div className="coordinator-links-list">
            {coordinators.map((c) => {
              const countForCoord = referredBookings.filter((b) => b.referredBy === c.code).length;
              return (
                <div key={c.id} className="coordinator-link-item">
                  <div>
                    <strong>{c.name}</strong> <span className="code-pill">?ref={c.code}</span>
                    <div className="coord-url">{getReferralUrl(c.code)}</div>
                  </div>
                  <div className="coord-actions">
                    <span className="coord-count">{countForCoord} brought</span>
                    <button type="button" className="secondary-button small-btn" onClick={() => handleCopyLink(c.code)}>
                      {copiedCode === c.code ? "Copied!" : "Copy Link"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="admin-table-toolbar">
          <h4>Recorded Coordinator Referrals ({filteredReferrals.length})</h4>
          <select
            value={filterCoordinator}
            onChange={(e) => setFilterCoordinator(e.target.value)}
            className="route-select admin-inline-select"
          >
            <option value="ALL">All Coordinators</option>
            {Array.from(new Set(referredBookings.map((b) => b.referredBy))).map((code) => (
              <option key={code} value={code}>
                {coordinatorNameMap[code] ? `${coordinatorNameMap[code]} (${code})` : code}
              </option>
            ))}
          </select>
        </div>

        {filteredReferrals.length === 0 ? (
          <p className="admin-empty-note">No coordinator referrals recorded yet.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th>Coordinator</th>
                  <th>Passenger Brought</th>
                  <th>Phone</th>
                  <th>Route</th>
                  <th>Seats</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredReferrals.map((b) => {
                  const coordLabel = coordinatorNameMap[b.referredBy]
                    ? `${coordinatorNameMap[b.referredBy]} (${b.referredBy})`
                    : b.referredBy;
                  return (
                    <tr key={b.id}>
                      <td><strong>{coordLabel}</strong></td>
                      <td>{b.passengerName}</td>
                      <td>{b.phone}</td>
                      <td>{b.route}</td>
                      <td>{(b.seats || []).join(", ")}</td>
                      <td>{b.travelDate}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="admin-section-card">
        <h3>Luggage Tickets (View & Print)</h3>
        <p style={{ color: "#64748b", fontSize: "14px", marginBottom: "20px" }}>
          Every booking's luggage tickets are saved here so you can print luggage tags anytime.
        </p>

        {bookingsWithLuggage.length === 0 ? (
          <p className="admin-empty-note">No luggage tickets recorded yet.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th>Ticket Ref</th>
                  <th>Passenger</th>
                  <th>Route</th>
                  <th>Bus</th>
                  <th>Luggage Bags</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {bookingsWithLuggage.map((b) => {
                  const shortCode = b.id.slice(-6).toUpperCase();
                  const bagCount = b.luggageCount ?? (b.luggageTickets?.length || 0);
                  return (
                    <tr key={b.id}>
                      <td><strong>OTF-{shortCode}</strong></td>
                      <td>{b.passengerName}</td>
                      <td>{b.route}</td>
                      <td>{b.busNumber || liveTrip?.busNumber || "OTF-VIP-30"}</td>
                      <td>{bagCount} {bagCount === 1 ? "bag" : "bags"}</td>
                      <td>
                        <button
                          type="button"
                          className="primary-button small-btn"
                          onClick={() => onPrintLuggageTickets(b)}
                        >
                          Print Luggage Ticket(s)
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
};

// --- MAIN APP COMPONENT ---
function App() {
  const [user, setUser] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [liveTrip, setLiveTrip] = useState(null);

  const [coordinatorRef, setCoordinatorRef] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = normalizeRefCode(params.get("ref") || params.get("coord") || "");
    if (fromUrl) {
      localStorage.setItem("otf_coordinator_ref", fromUrl);
      return fromUrl;
    }
    return normalizeRefCode(localStorage.getItem("otf_coordinator_ref") || "");
  });

  const [selectedRoute, setSelectedRoute] = useState(routesData[0]);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [bookedSeats, setBookedSeats] = useState([]);
  const [showTicket, setShowTicket] = useState(false);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [isFreshBooking, setIsFreshBooking] = useState(false);
  const [ticketMode, setTicketMode] = useState("passenger");
  const [ticketData, setTicketData] = useState(null);
  const [bookingError, setBookingError] = useState("");
  const [isBooking, setIsBooking] = useState(false);
  const [ticketId, setTicketId] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [discount, setDiscount] = useState(0);
  const [promoMessage, setPromoMessage] = useState("");
  const [formData, setFormData] = useState({ fullName: "", phone: "", travelDate: "" });
  const [wantsSnack, setWantsSnack] = useState(true);
  const [luggageCount, setLuggageCount] = useState(1);

  useEffect(() => {
    const syncRefFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = normalizeRefCode(params.get("ref") || params.get("coord") || "");
      if (fromUrl) {
        localStorage.setItem("otf_coordinator_ref", fromUrl);
        setCoordinatorRef(fromUrl);
      }
    };
    window.addEventListener("popstate", syncRefFromUrl);
    return () => window.removeEventListener("popstate", syncRefFromUrl);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const userRef = doc(db, "users", currentUser.uid);
          const userSnap = await getDoc(userRef);
          const savedRef = userSnap.exists() ? normalizeRefCode(userSnap.data().referredBy) : "";
          if (savedRef) {
            setCoordinatorRef(savedRef);
            localStorage.setItem("otf_coordinator_ref", savedRef);
          } else if (coordinatorRef) {
            await setDoc(
              userRef,
              {
                uid: currentUser.uid,
                email: currentUser.email || "",
                referredBy: coordinatorRef,
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
          }
        } catch {
          // ignore profile read error
        }
      }
    });
    return unsubscribe;
  }, [coordinatorRef]);

  useEffect(() => {
    const unsubscribe = onSnapshot(doc(db, "system_settings", "live_trip"), (docSnap) => {
      if (docSnap.exists()) setLiveTrip(docSnap.data());
    });
    return unsubscribe;
  }, []);

  const availableDatesForRoute = useMemo(() => {
    return liveTrip?.availableDatesByRoute?.[selectedRoute.id] || [];
  }, [liveTrip?.availableDatesByRoute, selectedRoute.id]);

  useEffect(() => {
    if (availableDatesForRoute.length === 0) {
      if (formData.travelDate !== "") {
        setFormData((prev) => ({ ...prev, travelDate: "" }));
        setSelectedSeats([]);
      }
      return;
    }
    if (!formData.travelDate || !availableDatesForRoute.includes(formData.travelDate)) {
      setFormData((prev) => ({ ...prev, travelDate: availableDatesForRoute[0] }));
      setSelectedSeats([]);
    }
  }, [availableDatesForRoute, formData.travelDate]);

  const activeLookupDate = formData.travelDate || availableDatesForRoute[0] || toLocalYMD(new Date());

  const tripId = useMemo(() => {
    const busIdentifier = liveTrip?.busNumber || "default-bus";
    return `${selectedRoute.destination.toLowerCase()}-${activeLookupDate}-${busIdentifier}`;
  }, [selectedRoute.destination, activeLookupDate, liveTrip?.busNumber]);

  useEffect(() => {
    if (!tripId) { setBookedSeats([]); return undefined; }
    const tripReference = doc(db, "trips", tripId);
    const unsubscribe = onSnapshot(tripReference, (snapshot) => {
      if (snapshot.exists()) {
        const booked = snapshot.data().bookedSeats || [];
        setBookedSeats(booked);
        setSelectedSeats((prev) => prev.filter((s) => !booked.includes(s)));
      } else {
        setBookedSeats([]);
      }
    }, () => setBookingError("Unable to load seat availability."));
    return unsubscribe;
  }, [tripId]);

  const basePrice = selectedSeats.length * selectedRoute.price;
  const totalPrice = basePrice - basePrice * discount;

  const applyPromo = () => {
    if (promoCode === "OTF2026") { setDiscount(0.15); setPromoMessage("15% discount applied successfully!"); }
    else if (promoCode === "STUDENT10") { setDiscount(0.1); setPromoMessage("Student discount of 10% applied!"); }
    else { setDiscount(0); setPromoMessage("Invalid or expired promo code."); }
  };

  function chooseSeat(seatNumber) {
    if (bookedSeats.includes(seatNumber)) return;
    setBookingError("");
    if (!formData.travelDate && availableDatesForRoute.length > 0) {
      setFormData((prev) => ({ ...prev, travelDate: availableDatesForRoute[0] }));
    }
    if (selectedSeats.includes(seatNumber)) setSelectedSeats(selectedSeats.filter((seat) => seat !== seatNumber));
    else setSelectedSeats([...selectedSeats, seatNumber]);
  }

  function handleInputChange(event) {
    const { name, value } = event.target;
    setFormData({ ...formData, [name]: value });
    if (name === "travelDate") { setSelectedSeats([]); setBookingError(""); }
  }

  async function finalizeBookingAfterPayment(paystackReference) {
    const effectiveTravelDate = formData.travelDate || availableDatesForRoute[0];
    try {
      const tripReference = doc(db, "trips", tripId);
      await runTransaction(db, async (transaction) => {
        const tripSnapshot = await transaction.get(tripReference);
        const existingSeats = tripSnapshot.exists() ? tripSnapshot.data().bookedSeats || [] : [];
        const seatAlreadyTaken = selectedSeats.some((seat) => existingSeats.includes(seat));
        if (seatAlreadyTaken) throw new Error("One or more selected seats have just been booked.");
        transaction.set(
          tripReference,
          {
            route: selectedRoute.name,
            travelDate: effectiveTravelDate,
            bookedSeats: [...existingSeats, ...selectedSeats],
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      });

      const activeBus = liveTrip?.busNumber || "OTF-VIP-30";
      const sortedSeats = [...selectedSeats].sort((a, b) => a - b);
      const bookingReference = await addDoc(collection(db, "bookings"), {
        userId: user ? user.uid : null,
        passengerName: formData.fullName,
        phone: formData.phone,
        route: selectedRoute.name,
        destination: selectedRoute.destination,
        travelDate: effectiveTravelDate,
        busNumber: activeBus,
        seats: sortedSeats,
        luggageCount: luggageCount,
        totalPrice: totalPrice,
        promoApplied: promoCode || null,
        snackOption: wantsSnack,
        referredBy: coordinatorRef || null,
        paymentStatus: "paid",
        paymentReference: paystackReference,
        createdAt: serverTimestamp(),
      });

      const shortId = bookingReference.id.slice(-6).toUpperCase();
      const generatedLuggageTickets = Array.from({ length: luggageCount }, (_, idx) => ({
        tagCode: `OTF-${shortId}-LUG-${idx + 1}`,
        bagNumber: idx + 1,
        totalBags: luggageCount,
        passengerName: formData.fullName,
        phone: formData.phone,
        route: selectedRoute.name,
        destination: selectedRoute.destination,
        travelDate: effectiveTravelDate,
        busNumber: activeBus,
        seats: sortedSeats,
      }));

      await setDoc(
        doc(db, "bookings", bookingReference.id),
        {
          ticketCode: `OTF-${shortId}`,
          luggageTickets: generatedLuggageTickets,
        },
        { merge: true }
      );

      setTicketId(shortId);
      setTicketData({
        id: bookingReference.id,
        passengerName: formData.fullName,
        phone: formData.phone,
        route: selectedRoute.name,
        destination: selectedRoute.destination,
        travelDate: effectiveTravelDate,
        busNumber: activeBus,
        seats: sortedSeats,
        luggageCount: luggageCount,
        luggageTickets: generatedLuggageTickets,
        snackOption: wantsSnack,
        referredBy: coordinatorRef || null,
      });
      setTicketMode("passenger");
      setIsFreshBooking(true);
      setShowTicket(true);
    } catch (error) {
      setBookingError(error.message || "Payment succeeded, but saving booking failed. Please contact support with ref: " + paystackReference);
      setSelectedSeats([]);
    } finally {
      setIsBooking(false);
    }
  }

  function generateTicket(event) {
    event.preventDefault();
    setBookingError("");

    const effectiveTravelDate = formData.travelDate || availableDatesForRoute[0];

    if (availableDatesForRoute.length === 0) {
      setBookingError("No travel dates have been opened by the admin for this route yet.");
      return;
    }

    if (!formData.fullName || !formData.phone || !effectiveTravelDate || selectedSeats.length === 0) {
      setBookingError("Select at least one seat and fill in your full name, phone number, and travel date.");
      return;
    }

    if (typeof window.PaystackPop === "undefined") {
      setBookingError("Payment gateway is still loading. Please refresh the page and try again.");
      return;
    }

    setIsBooking(true);

    const cleanPhone = formData.phone.replace(/\D/g, "") || "passenger";
    const payerEmail = user?.email || `${cleanPhone}@otftransit.com`;
    const txRef = `OTF_${Date.now()}_${Math.floor(Math.random() * 100000)}`;

    const handler = window.PaystackPop.setup({
      key: PAYSTACK_PUBLIC_KEY,
      email: payerEmail,
      amount: Math.round(totalPrice * 100),
      currency: "GHS",
      ref: txRef,
      metadata: {
        custom_fields: [
          { display_name: "Passenger Name", variable_name: "passenger_name", value: formData.fullName },
          { display_name: "Phone Number", variable_name: "phone_number", value: formData.phone },
          { display_name: "Route", variable_name: "route", value: selectedRoute.name },
          { display_name: "Seats", variable_name: "seats", value: [...selectedSeats].sort((a, b) => a - b).join(", ") },
        ],
      },
      callback: function (response) {
        finalizeBookingAfterPayment(response.reference);
      },
      onClose: function () {
        setIsBooking(false);
        setBookingError("Payment was cancelled. Your seats were not reserved.");
      },
    });

    handler.openIframe();
  }

  function handleViewOldTicket(booking) {
    setFormData({ fullName: booking.passengerName, phone: booking.phone, travelDate: booking.travelDate });
    setSelectedSeats(booking.seats || []);
    const route = routesData.find((r) => r.name === booking.route) || routesData[0];
    setSelectedRoute(route);
    setTicketId(booking.id.slice(-6).toUpperCase());
    setWantsSnack(booking.snackOption !== false);
    setLuggageCount(booking.luggageCount ?? (booking.luggageTickets?.length || 0));
    setTicketData(booking);
    setTicketMode("passenger");
    setIsFreshBooking(false);
    setShowTicket(true);
  }

  function handleAdminPrintLuggage(booking) {
    setFormData({ fullName: booking.passengerName, phone: booking.phone, travelDate: booking.travelDate });
    setSelectedSeats(booking.seats || []);
    const route = routesData.find((r) => r.name === booking.route) || routesData[0];
    setSelectedRoute(route);
    setTicketId(booking.id.slice(-6).toUpperCase());
    setLuggageCount(booking.luggageCount ?? (booking.luggageTickets?.length || 0));
    setTicketData(booking);
    setTicketMode("luggage");
    setIsFreshBooking(false);
    setShowTicket(true);
    setTimeout(() => {
      window.print();
    }, 150);
  }

  function resetBooking() {
    const shouldPromptWhatsApp = isFreshBooking;
    setShowTicket(false);
    setIsFreshBooking(false);
    setTicketMode("passenger");
    setSelectedSeats([]);
    setTicketId("");
    setTicketData(null);
    setFormData({ fullName: "", phone: "", travelDate: availableDatesForRoute[0] || "" });
    setPromoCode("");
    setDiscount(0);
    setPromoMessage("");
    setWantsSnack(true);
    setLuggageCount(1);
    if (shouldPromptWhatsApp) {
      setShowWhatsAppModal(true);
    }
  }

  const activeBusLabel = ticketData?.busNumber || liveTrip?.busNumber || "OTF-VIP-30";
  const activeSeats = Array.from(new Set(ticketData?.seats || selectedSeats)).sort((a, b) => a - b);
  const activeLuggageCount = ticketData?.luggageCount ?? luggageCount;
  const activeLuggageItems =
    ticketData?.luggageTickets && ticketData.luggageTickets.length > 0
      ? ticketData.luggageTickets
      : Array.from({ length: activeLuggageCount }, (_, idx) => ({
          tagCode: `OTF-${ticketId}-LUG-${idx + 1}`,
          bagNumber: idx + 1,
          totalBags: activeLuggageCount,
        }));

  return (
    <BrowserRouter>
      <div className="app">
        <Navbar user={user} onLoginClick={() => setShowAuthModal(true)} onLogout={() => signOut(auth)} />
        {showAuthModal && <AuthModal onClose={() => setShowAuthModal(false)} coordinatorRef={coordinatorRef} />}

        <Routes>
          <Route path="/" element={<HomePage setSelectedRoute={setSelectedRoute} liveTrip={liveTrip} />} />
          <Route path="/routes" element={<RoutesPage selectedRoute={selectedRoute} setSelectedRoute={setSelectedRoute} />} />
          <Route path="/book" element={
            <BookingPage
              selectedRoute={selectedRoute} setSelectedRoute={setSelectedRoute} selectedSeats={selectedSeats} bookedSeats={bookedSeats} chooseSeat={chooseSeat} formData={formData} handleInputChange={handleInputChange} generateTicket={generateTicket} bookingError={bookingError} isBooking={isBooking} totalPrice={totalPrice} user={user} onLoginClick={() => setShowAuthModal(true)} promoCode={promoCode} setPromoCode={setPromoCode} applyPromo={applyPromo} promoMessage={promoMessage} discount={discount}
              wantsSnack={wantsSnack} setWantsSnack={setWantsSnack} luggageCount={luggageCount} setLuggageCount={setLuggageCount} coordinatorRef={coordinatorRef} liveTrip={liveTrip}
              availableDatesForRoute={availableDatesForRoute}
            />
          } />
          <Route path="/my-bookings" element={<MyBookingsPage user={user} onLoginClick={() => setShowAuthModal(true)} onViewTicket={handleViewOldTicket} />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/dashboard" element={<DashboardPage selectedRoute={selectedRoute} bookedSeats={bookedSeats} liveTrip={liveTrip} />} />
          <Route path="/admin" element={<AdminPage user={user} onLoginClick={() => setShowAuthModal(true)} liveTrip={liveTrip} onPrintLuggageTickets={handleAdminPrintLuggage} />} />
        </Routes>

        <footer>
          <div className="logo footer-logo">
            <LogoIcon />
            <div><strong>OTF</strong><span>Oases Transit & Freight</span></div>
          </div>
          <p>Elevating student travel & logistics since 2026.</p>
          <span>© 2026 Oases Transit & Freight Services (OTF)</span>
        </footer>

        {showTicket && (
          <div className="ticket-overlay">
            <div className="ticket-modal-wrapper">
              <div className="ticket-mode-switcher">
                <button
                  type="button"
                  className={`mode-btn ${ticketMode === "passenger" ? "active" : ""}`}
                  onClick={() => setTicketMode("passenger")}
                >
                  Passenger Pass ({activeSeats.length})
                </button>
                <button
                  type="button"
                  className={`mode-btn ${ticketMode === "luggage" ? "active" : ""}`}
                  onClick={() => setTicketMode("luggage")}
                >
                  Luggage Tickets ({activeLuggageCount})
                </button>
              </div>

              <div className="tickets-print-area">
                {ticketMode === "passenger" &&
                  activeSeats.map((seat) => (
                    <div key={seat} className="boarding-pass physical-ticket landscape-pass">
                      <button type="button" className="close-ticket" onClick={resetBooking}>×</button>
                      <div className="ticket-left-col">
                        <div className="vertical-barcode">{Array.from({ length: 45 }, (_, i) => <i key={i}></i>)}</div>
                      </div>
                      <div className="ticket-right-col">
                        <div className="ticket-header-row">
                          <div className="boarding-title">BOARDING PASS</div>
                          <div className="ticket-brand"><div className="ticket-logo">O</div><div><strong>OTF</strong><span>OASES TRANSIT & FREIGHT</span></div></div>
                          <div className="star-alliance">PREMIUM VIP SERVICE</div>
                        </div>
                        <div className="ticket-booking-code">
                          <span>BOOKING CODE</span>
                          <strong>OTF-{ticketId}-{seat}</strong>
                          <span className="passenger-name">PASSENGER: {(formData.fullName || "").toUpperCase()}</span>
                        </div>
                        <div className="ticket-table">
                          <div className="table-header">
                            <span>VIP BUS</span><span>BOARDING</span><span>DEPARTURE</span><span>ARRIVAL</span><span>SEAT</span><span>LUGGAGE</span><span>GATE</span><span>TERMINAL</span>
                          </div>
                          <div className="table-row main-row">
                            <span>{activeBusLabel}</span>
                            <span>{selectedRoute.time}</span>
                            <span>{formatTicketDate(formData.travelDate)}<br /><small>KSI KUMASI</small></span>
                            <span>{formatTicketDate(formData.travelDate)}<br /><small>{selectedRoute.destination.substring(0, 3).toUpperCase()} {selectedRoute.destination.toUpperCase()}</small></span>
                            <span className="highlight-seat">{seat}</span>
                            <span>{activeLuggageCount}<br /><small>BAG(S)</small></span>
                            <span>PARADE<br /><small>GROUNDS</small></span>
                            <span>MAIN</span>
                          </div>
                          <div className="table-row sub-row">
                            <span>OTF-921</span>
                            <span>07:40</span>
                            <span>{formatTicketDate(formData.travelDate)}<br /><small>KSI KUMASI</small></span>
                            <span>{formatTicketDate(formData.travelDate)}<br /><small>{selectedRoute.destination.substring(0, 3).toUpperCase()} {selectedRoute.destination.toUpperCase()}</small></span>
                            <span className="highlight-seat">{seat}</span>
                            <span>{wantsSnack ? "SNACK" : "STD"}<br /><small>SERVICE</small></span>
                            <span>PARADE<br /><small>GROUNDS</small></span>
                            <span>MAIN</span>
                          </div>
                        </div>
                        <div className="ticket-stamp"><div className="stamp-inner"><span>OASES TRANSIT</span><strong>APPROVED</strong><span>{formatTicketDate(formData.travelDate)}</span></div></div>

                        <div className="ticket-snack-tag" style={{ color: wantsSnack ? "#0ea5e9" : "#94a3b8" }}>
                          {wantsSnack ? "🍱 SNACK INCLUDED" : "NO SNACK"}
                        </div>

                        <div className="ticket-footer">
                          <div className="footer-left"><span>ELECTRONIC TKT <strong>{ticketId}</strong></span><span>AGENT CODE: A05/MPM</span></div>
                          <div className="footer-right"><span>LUGGAGE: {activeLuggageCount} PCS</span></div>
                        </div>
                        <div className="ticket-warning">BOARDING GATE WILL BE CLOSED 15 MINUTES BEFORE DEPARTURE TIME.</div>
                      </div>
                    </div>
                  ))}

                {ticketMode === "luggage" &&
                  (activeLuggageItems.length === 0 ? (
                    <div className="empty-state">
                      <h3>No luggage bags on this booking</h3>
                      <p>Switch to Passenger Pass to view or print the boarding pass.</p>
                    </div>
                  ) : (
                    activeLuggageItems.map((lug) => (
                      <div key={lug.tagCode} className="boarding-pass physical-ticket landscape-pass luggage-pass">
                        <button type="button" className="close-ticket" onClick={resetBooking}>×</button>
                        <div className="ticket-left-col">
                          <div className="vertical-barcode">{Array.from({ length: 45 }, (_, i) => <i key={i}></i>)}</div>
                        </div>
                        <div className="ticket-right-col">
                          <div className="ticket-header-row">
                            <div className="boarding-title">LUGGAGE CLAIM TAG</div>
                            <div className="ticket-brand"><div className="ticket-logo">O</div><div><strong>OTF</strong><span>OASES TRANSIT & FREIGHT</span></div></div>
                            <div className="star-alliance">BAG {lug.bagNumber} OF {lug.totalBags}</div>
                          </div>
                          <div className="ticket-booking-code">
                            <span>LUGGAGE TAG</span>
                            <strong>{lug.tagCode}</strong>
                            <span className="passenger-name">OWNER: {(formData.fullName || "").toUpperCase()}</span>
                          </div>
                          <div className="ticket-table">
                            <div className="table-header">
                              <span>BUS NO.</span><span>PHONE</span><span>ORIGIN</span><span>DESTINATION</span><span>SEATS</span><span>BAG NO.</span><span>DATE</span><span>BAY</span>
                            </div>
                            <div className="table-row main-row">
                              <span>{activeBusLabel}</span>
                              <span>{formData.phone || "-"}</span>
                              <span>KSI<br /><small>KUMASI</small></span>
                              <span>{selectedRoute.destination.substring(0, 3).toUpperCase()}<br /><small>{selectedRoute.destination.toUpperCase()}</small></span>
                              <span className="highlight-seat">{activeSeats.join(", ") || "-"}</span>
                              <span className="highlight-seat">#{lug.bagNumber}</span>
                              <span>{formatTicketDate(formData.travelDate)}</span>
                              <span>CARGO</span>
                            </div>
                          </div>
                          <div className="ticket-footer">
                            <div className="footer-left"><span>BOOKING REF <strong>OTF-{ticketId}</strong></span><span>PHONE: {formData.phone}</span></div>
                            <div className="footer-right"><span>TAG: <strong>{lug.tagCode}</strong></span></div>
                          </div>
                          <div className="ticket-warning">PRESENT THIS LUGGAGE TAG AT DESTINATION TO CLAIM BAGGAGE.</div>
                        </div>
                      </div>
                    ))
                  ))}
              </div>

              <div className="ticket-actions">
                <button type="button" className="download-ticket-button" onClick={() => window.print()}>
                  Print / Save {ticketMode === "luggage" ? "Luggage Ticket(s)" : "Ticket"}
                </button>
                <button type="button" className="done-ticket-button" onClick={resetBooking}>Done</button>
              </div>
            </div>
          </div>
        )}

        {showWhatsAppModal && (
          <div className="ticket-overlay">
            <div className="auth-card" style={{ textAlign: "center", maxWidth: "430px" }}>
              <button type="button" className="close-ticket" onClick={() => setShowWhatsAppModal(false)}>×</button>
              <div style={{ fontSize: "42px", marginBottom: "10px" }}>💬</div>
              <h2>Join Our Main WhatsApp Group</h2>
              <p style={{ color: "#475569", marginBottom: "22px", lineHeight: 1.5 }}>
                Your booking is confirmed! Would you like to join the official <strong>Oases Transit & Freight (OTF)</strong> passenger WhatsApp group for live trip and boarding updates?
              </p>
              <div style={{ display: "flex", gap: "12px", justifyContent: "center" }}>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowWhatsAppModal(false)}
                  style={{ flex: 1 }}
                >
                  Decline
                </button>
                <a
                  href={WHATSAPP_GROUP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="primary-button"
                  onClick={() => setShowWhatsAppModal(false)}
                  style={{
                    flex: 1,
                    textDecoration: "none",
                    background: "#16a34a",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  Accept & Join
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </BrowserRouter>
  );
}

export default App;