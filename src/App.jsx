import { useEffect, useMemo, useState } from "react";
import { Routes, Route, Link, useNavigate, useLocation } from "react-router-dom";
import {
  addDoc, collection, deleteDoc, doc, onSnapshot, query, where, orderBy, runTransaction, serverTimestamp, setDoc, getDoc, updateDoc,
} from "firebase/firestore";
import {
  onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, GoogleAuthProvider, signInWithPopup, signInWithRedirect,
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

const freightItems = [
  { id: "smallGhana", name: "Small Ghana Must Go", price: 10 },
  { id: "mediumGhana", name: "Medium Ghana Must Go", price: 20 },
  { id: "bigGhana", name: "Big Ghana Must Go", price: 30 },
  { id: "fridge", name: "Fridge", price: 40 },
  { id: "duffle", name: "Duffle Bag", price: 15 },
  { id: "breakable", name: "Breakable Items", price: 35 },
  { id: "smallSuitcase", name: "Small Suitcase", price: 15 },
  { id: "mediumSuitcase", name: "Medium Suitcase", price: 25 },
  { id: "bigSuitcase", name: "Big Suitcase", price: 35 },
];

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

const normalizeRefCode = (value) => (value || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");

const buildLuggageTags = ({ shortCode, count, passengerName, phone, route, destination, travelDate, busNumber, seats }) => {
  const safeCount = Math.max(0, Math.min(10, Number(count) || 0));
  return Array.from({ length: safeCount }, (_, idx) => ({
    tagNumber: idx + 1,
    totalBags: safeCount,
    tagCode: `OTF-${shortCode}-BAG-${idx + 1}`,
    passengerName,
    phone,
    route,
    destination,
    travelDate,
    busNumber: busNumber || "OTF-VIP-30",
    seats: seats || [],
  }));
};

const openPaystackCheckout = ({ email, amountGHS, reference, metadata, onSuccess, onClose }) => {
  if (!window.PaystackPop) {
    alert("Paystack script failed to load. Please refresh the page and check your internet connection.");
    return;
  }
  const handler = window.PaystackPop.setup({
    key: PAYSTACK_PUBLIC_KEY,
    email: email || "passenger@oasestransit.org",
    amount: Math.round(Number(amountGHS) * 100),
    currency: "GHS",
    ref: reference || `OTF-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    metadata: metadata || {},
    callback: (response) => {
      if (onSuccess) onSuccess(response);
    },
    onClose: () => {
      if (onClose) onClose();
    },
  });
  handler.openIframe();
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

// --- PRINTABLE LUGGAGE TAGS MODAL ---
const LuggageTicketsModal = ({ tags, bookingSummary, onClose }) => {
  if (!tags || tags.length === 0) return null;
  return (
    <div className="ticket-overlay luggage-print-overlay" onClick={onClose}>
      <div className="luggage-modal-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="close-ticket no-print" onClick={onClose}>×</button>
        <div className="luggage-modal-header no-print">
          <span className="about-pill-badge">BAGGAGE CLAIM &amp; TAGS</span>
          <h3>Luggage Tickets ({tags.length})</h3>
          <p>
            Passenger: <strong>{bookingSummary?.passengerName}</strong> · Route: <strong>{bookingSummary?.route}</strong> · Date: <strong>{bookingSummary?.travelDate}</strong>
          </p>
        </div>

        <div className="luggage-tags-print-grid">
          {tags.map((bag, i) => (
            <div key={bag.tagCode || i} className="luggage-tag-slip">
              <div className="luggage-tag-top">
                <div>
                  <strong>OTF BAGGAGE TAG</strong>
                  <small>Oases Transit &amp; Freight · Kumasi</small>
                </div>
                <span className="luggage-bag-counter">
                  BAG {bag.tagNumber || i + 1} OF {bag.totalBags || tags.length}
                </span>
              </div>

              <div className="luggage-tag-code-box">
                <span>TAG ID</span>
                <strong>{bag.tagCode}</strong>
              </div>

              <div className="luggage-tag-details">
                <div><span>PASSENGER</span><strong>{bag.passengerName}</strong></div>
                <div><span>PHONE</span><strong>{bag.phone}</strong></div>
                <div><span>ROUTE</span><strong>{bag.route}</strong></div>
                <div><span>TRAVEL DATE</span><strong>{bag.travelDate}</strong></div>
                <div><span>BUS</span><strong>{bag.busNumber || "OTF-VIP-30"}</strong></div>
                <div><span>SEAT(S)</span><strong>{(bag.seats || []).join(", ") || "—"}</strong></div>
              </div>

              <div className="luggage-tag-foot">
                Present this luggage tag + boarding ticket at terminal baggage release.
              </div>
            </div>
          ))}
        </div>

        <div className="ticket-actions no-print" style={{ marginTop: "20px" }}>
          <button type="button" className="download-ticket-button" onClick={() => window.print()}>
            Print Luggage Tickets
          </button>
          <button type="button" className="done-ticket-button" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

// --- REUSABLE FREIGHT RECEIPT COMPONENT ---
const FreightReceipt = ({ data, onClose }) => {
  if (!data) return null;
  return (
    <div className="freight-receipt-container">
      <div className="freight-receipt" id="printable-freight-receipt">
        <div className="freight-receipt-header">
          <div>
            <h2>OASES TRANSIT &amp; FREIGHT</h2>
            <p>Parade Grounds, Kumasi</p>
            <p>0543316340 / 0500305099</p>
          </div>
          <div className="freight-receipt-ref">
            <span>REFERENCE</span>
            <strong>{data.reference}</strong>
            <small>{new Date(data.createdAt?.toDate() || Date.now()).toLocaleDateString()}</small>
          </div>
        </div>
        <div className="freight-receipt-divider"></div>
        <div className="freight-receipt-parties">
          <div><span>SENDER</span><strong>{data.senderName}</strong><p>{data.senderPhone}</p></div>
          <div><span>RECIPIENT</span><strong>{data.recipientName}</strong><p>{data.recipientPhone}</p></div>
        </div>
        <div className="freight-receipt-dest">
          <div><span>DESTINATION</span><strong>{data.destination}</strong></div>
          <div><span>ASSIGNED BUS</span><strong>{data.assignedBus}</strong></div>
        </div>
        <table className="freight-receipt-table">
          <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
          <tbody>
            {data.items.map((item, idx) => (
              <tr key={idx}>
                <td>{item.name}</td>
                <td>{item.quantity}</td>
                <td>GH₵{item.price.toFixed(2)}</td>
                <td>GH₵{item.total.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="freight-receipt-total">
          <span>TOTAL AMOUNT</span>
          <strong>GH₵{data.totalPrice.toFixed(2)}</strong>
        </div>
        <div className="freight-receipt-footer">
          <p>Status: <strong>{data.status || "Pending Drop-off"}</strong></p>
          <p>Please present this receipt when dropping off your items at the terminal.</p>
        </div>
      </div>
      <div className="freight-receipt-actions no-print">
        <button type="button" className="secondary-button" onClick={() => window.print()}>Print / Save Receipt</button>
        {onClose && <button type="button" className="primary-button" onClick={onClose}>Close Receipt</button>}
      </div>
    </div>
  );
};

// --- FREIGHT PAGE ---
const FreightPage = ({ user, liveTrip }) => {
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [receiptData, setReceiptData] = useState(null);
  const [senderName, setSenderName] = useState("");
  const [senderPhone, setSenderPhone] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [destination, setDestination] = useState("");
  const [quantities, setQuantities] = useState({});

  const selectedItemsList = freightItems
    .filter((item) => (quantities[item.id] || 0) > 0)
    .map((item) => ({ ...item, quantity: quantities[item.id], total: item.price * quantities[item.id] }));
  const totalPrice = selectedItemsList.reduce((total, item) => total + item.total, 0);

  const updateQuantity = (id, value) => {
    const quantity = Math.max(0, Math.floor(Number(value) || 0));
    setQuantities((previous) => ({ ...previous, [id]: quantity }));
  };

  const proceedToSummary = (e) => {
    e.preventDefault();
    if (!senderName.trim() || !senderPhone.trim() || !recipientName.trim() || !recipientPhone.trim() || !destination) {
      setBookingError("Please fill in all contact and destination details.");
      return;
    }
    if (selectedItemsList.length === 0) {
      setBookingError("Please select at least one item to send.");
      return;
    }
    setBookingError("");
    setStep(2);
  };

  const submitFreightBooking = async () => {
    setIsSubmitting(true);
    setBookingError("");
    try {
      const refCode = `OTF-FR-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const assignedBus = liveTrip?.busNumber || "OTF-BUS-NEXT";
      const docRef = await addDoc(collection(db, "freight_bookings"), {
        reference: refCode,
        userId: user ? user.uid : null,
        senderName,
        senderPhone,
        recipientName,
        recipientPhone,
        destination,
        items: selectedItemsList,
        totalPrice,
        assignedBus,
        status: "Pending Drop-off",
        archivedInAdmin: false,
        createdAt: serverTimestamp(),
      });
      setReceiptData({
        id: docRef.id,
        reference: refCode,
        senderName,
        senderPhone,
        recipientName,
        recipientPhone,
        destination,
        items: selectedItemsList,
        totalPrice,
        assignedBus,
        status: "Pending Drop-off",
        createdAt: new Date(),
      });
      setStep(3);
    } catch (error) {
      setBookingError(`Error: ${error.message || "Failed to submit freight booking."}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetFreightForm = () => {
    setSenderName("");
    setSenderPhone("");
    setRecipientName("");
    setRecipientPhone("");
    setDestination("");
    setQuantities({});
    setStep(1);
    setReceiptData(null);
  };

  if (step === 1) {
    return (
      <main className="freight-page">
        <section className="freight-hero">
          <span className="freight-tag">OASES TRANSIT &amp; FREIGHT SERVICES</span>
          <h1>Send Your Packages With Us</h1>
          <p>You do not need to travel with your package. Bring your items to Oases Transit and we will send them to your chosen destination.</p>
        </section>
        <section className="freight-form-section">
          <h2>Freight Booking Details</h2>
          <p>Enter the sender and recipient information below.</p>
          <form onSubmit={proceedToSummary}>
            <div className="freight-form-grid">
              <label>Sender&apos;s Full Name<input type="text" value={senderName} onChange={(e) => setSenderName(e.target.value)} required placeholder="Enter sender's name" /></label>
              <label>Sender&apos;s Phone Number<input type="tel" value={senderPhone} onChange={(e) => setSenderPhone(e.target.value)} required placeholder="Enter sender's phone number" /></label>
              <label>Recipient&apos;s Full Name<input type="text" value={recipientName} onChange={(e) => setRecipientName(e.target.value)} required placeholder="Enter recipient's name" /></label>
              <label>Recipient&apos;s Phone Number<input type="tel" value={recipientPhone} onChange={(e) => setRecipientPhone(e.target.value)} required placeholder="Enter recipient's phone number" /></label>
              <label className="freight-full-width">
                Destination
                <select value={destination} onChange={(e) => setDestination(e.target.value)} required>
                  <option value="">Choose destination</option>
                  {routesData.map((route) => <option key={route.id} value={route.destination}>{route.name}</option>)}
                </select>
              </label>
            </div>
            <div className="freight-items-section">
              <h2>Select Your Packages</h2>
              <p>Select the items you want to send and enter the quantity.</p>
              <div className="freight-items-list">
                {freightItems.map((item) => (
                  <div className="freight-item-row" key={item.id}>
                    <div className="freight-item-info">
                      <strong>{item.name}</strong>
                      <span>GH₵{item.price.toFixed(2)} each</span>
                    </div>
                    <div className="freight-quantity-stepper">
                      <button type="button" className="stepper-btn" onClick={() => updateQuantity(item.id, (quantities[item.id] || 0) - 1)}>−</button>
                      <input type="number" min="0" step="1" value={quantities[item.id] || ""} onChange={(e) => updateQuantity(item.id, e.target.value)} placeholder="0" />
                      <button type="button" className="stepper-btn" onClick={() => updateQuantity(item.id, (quantities[item.id] || 0) + 1)}>+</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="freight-total">
              <span>Estimated Freight Total</span>
              <strong>GH₵{totalPrice.toFixed(2)}</strong>
              <small>Final price is subject to confirmation by Oases Transit.</small>
            </div>
            {bookingError && <div className="booking-error" style={{ marginBottom: "20px" }}>{bookingError}</div>}
            <button type="submit" className="freight-submit-button" disabled={totalPrice <= 0}>Review Freight Booking</button>
          </form>
        </section>
      </main>
    );
  }

  if (step === 2) {
    return (
      <main className="freight-page">
        <section className="freight-hero">
          <span className="freight-tag">REVIEW YOUR DETAILS</span>
          <h1>Confirm Freight Booking</h1>
          <p>Please review your package details before submitting.</p>
        </section>
        <section className="freight-form-section">
          <div className="freight-summary-block">
            <h3>Sender &amp; Recipient</h3>
            <div className="summary-grid">
              <div><span>From (Sender):</span> <strong>{senderName} ({senderPhone})</strong></div>
              <div><span>To (Recipient):</span> <strong>{recipientName} ({recipientPhone})</strong></div>
              <div className="full-width-summary"><span>Destination:</span> <strong>{destination}</strong></div>
            </div>
          </div>
          <div className="freight-summary-block">
            <h3>Selected Packages</h3>
            <ul className="summary-item-list">
              {selectedItemsList.map((item) => (
                <li key={item.id}>
                  <span>{item.quantity}x {item.name}</span>
                  <strong>GH₵{item.total.toFixed(2)}</strong>
                </li>
              ))}
            </ul>
            <div className="summary-total-row">
              <span>Total Freight Cost</span>
              <strong>GH₵{totalPrice.toFixed(2)}</strong>
            </div>
          </div>
          {bookingError && <div className="booking-error" style={{ marginBottom: "20px" }}>{bookingError}</div>}
          <div className="summary-actions">
            <button type="button" className="secondary-button" onClick={() => setStep(1)} disabled={isSubmitting}>Go Back</button>
            <button type="button" className="freight-submit-button" onClick={submitFreightBooking} disabled={isSubmitting}>
              {isSubmitting ? "Submitting..." : "Confirm & Submit Freight"}
            </button>
          </div>
        </section>
      </main>
    );
  }

  if (step === 3 && receiptData) {
    return (
      <main className="freight-page receipt-page-wrapper">
        <FreightReceipt data={receiptData} onClose={resetFreightForm} />
      </main>
    );
  }
  return null;
};

const seats = Array.from({ length: 30 }, (_, index) => index + 1);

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
    await setDoc(userRef, {
      uid: credUser.uid,
      email: credUser.email || email,
      fullName: displayNameOverride || existingData.fullName || credUser.displayName || "",
      referredBy: existingData.referredBy || cleanRef || null,
      updatedAt: serverTimestamp(),
      createdAt: existingData.createdAt || serverTimestamp(),
    }, { merge: true });
    if (cleanRef) {
      await setDoc(doc(db, "referrals", `${cleanRef}_${credUser.uid}`), {
        coordinatorCode: cleanRef,
        userId: credUser.uid,
        passengerEmail: credUser.email || email,
        passengerName: displayNameOverride || credUser.displayName || "",
        createdAt: serverTimestamp(),
      }, { merge: true });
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
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      const res = await signInWithPopup(auth, provider);
      await recordUserRegistration(res.user);
      onClose();
    } catch (err) {
      if (err.code === "auth/popup-blocked" || err.code === "auth/cancelled-popup-request") {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectErr) {
          setError(redirectErr.message.replace("Firebase: ", ""));
        }
      } else {
        setError(`${err.code || ""}: ${err.message.replace("Firebase: ", "")}`);
      }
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
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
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
          <button type="submit" className="primary-button" disabled={loading}>
            {loading ? "Processing..." : isLogin ? "Log In" : "Sign Up"}
          </button>
        </form>
        <div className="auth-toggle">
          {isLogin ? "Don't have an account? " : "Already have an account? "}
          <span onClick={() => { setIsLogin(!isLogin); setError(""); }}>{isLogin ? "Sign up" : "Log in"}</span>
        </div>
      </div>
    </div>
  );
};

// --- CLEAN LINEAR NAVBAR ---
const Navbar = ({ user, onLoginClick, onLogout }) => {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const navItems = [
    { to: "/", label: "Home" },
    { to: "/routes", label: "Routes" },
    { to: "/freight", label: "Freight" },
    ...(user ? [{ to: "/my-bookings", label: "My Bookings" }] : []),
    { to: "/about", label: "About" },
    { to: "/faq", label: "FAQ" },
    { to: "/contact", label: "Contact" },
  ];

  return (
    <header className="linear-nav-header">
      <div className="linear-nav-inner">
        <Link to="/" className="linear-brand" onClick={closeMenu}>
          <LogoIcon />
          <span className="linear-brand-text">
            <strong>OTF</strong>
            <small>Oases Transit &amp; Freight</small>
          </span>
        </Link>

        <nav className="linear-nav-links" aria-label="Primary navigation">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`linear-nav-link ${location.pathname === item.to ? "is-active" : ""}`}
              onClick={closeMenu}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="linear-nav-actions">
          <Link to="/book" className="linear-cta-btn" onClick={closeMenu}>
            Book Seat
          </Link>
          {user ? (
            <div className="linear-user-chip">
              <span className="user-avatar-badge">{user.email[0].toUpperCase()}</span>
              <span className="linear-user-name">{user.email.split("@")[0]}</span>
              <button type="button" className="logout-btn" onClick={onLogout}>
                Logout
              </button>
            </div>
          ) : (
            <button type="button" className="nav-button" onClick={onLoginClick}>
              Login
            </button>
          )}
        </div>

        <button
          type="button"
          className="mobile-menu-toggle"
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? "✕" : "☰"}
        </button>
      </div>

      {menuOpen && (
        <div className="mobile-dropdown-menu">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={location.pathname === item.to ? "active-nav" : ""}
              onClick={closeMenu}
            >
              <span>{item.label}</span>
              <span>›</span>
            </Link>
          ))}
          <Link
            to="/book"
            className={`mobile-dropdown-cta ${location.pathname === "/book" ? "active-nav" : ""}`}
            onClick={closeMenu}
          >
            Book Seat Now
          </Link>
          <div className="mobile-dropdown-divider" />
          {user ? (
            <div className="mobile-dropdown-user">
              <span>{user.email.split("@")[0]}</span>
              <button type="button" className="logout-btn" onClick={() => { closeMenu(); onLogout(); }}>
                Logout
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="nav-button"
              style={{ width: "100%" }}
              onClick={() => { closeMenu(); onLoginClick(); }}
            >
              Login / Sign Up
            </button>
          )}
        </div>
      )}
    </header>
  );
};

// --- HOME PAGE ---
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
          <button
            type="button"
            className={`route-card ${selectedRoute.id === route.id ? "active-route" : ""}`}
            key={route.id}
            onClick={() => { setSelectedRoute(route); navigate("/book"); }}
          >
            <div className="route-card-top">
              <span className="route-icon">→</span>
              <span className="route-price">GH₵{route.price}</span>
            </div>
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

// --- BOOKING PAGE ---
const BookingPage = ({
  selectedRoute, setSelectedRoute, selectedSeats, bookedSeats, chooseSeat, formData, handleInputChange, generateTicket, bookingError, isBooking, totalPrice, user, onLoginClick, promoCode, setPromoCode, applyPromo, promoMessage, discount, wantsSnack, setWantsSnack, luggageCount, setLuggageCount, coordinatorRef, liveTrip, availableDatesForRoute,
  paymentOption, setPaymentOption, isProcessingPayment, seatPromptNotice, setSeatPromptNotice
}) => {
  const isBusFull = bookedSeats.length >= 30;
  const currentBusNumber = liveTrip?.busNumber || "OTF-VIP-30";
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [pendingSeatNumber, setPendingSeatNumber] = useState(null);
  const [luggageInputText, setLuggageInputText] = useState(luggageCount > 0 ? String(luggageCount) : "");

  useEffect(() => {
    if (luggageCount === 0 && luggageInputText === "0") return;
    if (String(luggageCount) !== luggageInputText && !(luggageCount === 0 && luggageInputText === "")) {
      setLuggageInputText(luggageCount > 0 ? String(luggageCount) : "");
    }
  }, [luggageCount]);

  const openDateSet = useMemo(() => new Set(availableDatesForRoute || []), [availableDatesForRoute]);
  const hasOpenDates = openDateSet.size > 0;
  const hasSelectedDate = Boolean(formData.travelDate);

  const isDateAvailable = (date) => openDateSet.has(toLocalYMD(date));

  const handleLuggageTextChange = (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, "");
    if (digitsOnly === "") {
      setLuggageInputText("");
      setLuggageCount(0);
      return;
    }
    const clamped = Math.min(10, Math.max(0, parseInt(digitsOnly, 10) || 0));
    setLuggageInputText(String(clamped));
    setLuggageCount(clamped);
  };

  const handleDateSelect = (date) => {
    if (!date) return;
    const pickedYMD = toLocalYMD(date);
    handleInputChange({ target: { name: "travelDate", value: pickedYMD } });
    setSeatPromptNotice(false);
    setIsCalendarOpen(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (pendingSeatNumber !== null) {
      const seatToBook = pendingSeatNumber;
      setPendingSeatNumber(null);
      setTimeout(() => {
        chooseSeat(seatToBook);
      }, 0);
    }
  };

  const handleSeatClick = (seatNumber) => {
    if (!formData.travelDate) {
      setPendingSeatNumber(seatNumber);
      setSeatPromptNotice(true);
      setIsCalendarOpen(false);
      return;
    }
    setSeatPromptNotice(false);
    chooseSeat(seatNumber);
  };

  return (
    <main className="page-container container">
      <div className="booking-header">
        <div className="small-heading">SECURE YOUR SPOT</div>
        <h2>Select your seats</h2>
        <p>Choose your route and an available travel date first to see live seat availability.</p>
      </div>

      {seatPromptNotice && !formData.travelDate && (
        <div
          className="seat-date-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="seat-date-modal-title"
          onClick={() => {
            setSeatPromptNotice(false);
            setPendingSeatNumber(null);
          }}
        >
          <div className="seat-date-modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="seat-date-modal-close"
              aria-label="Close calendar prompt"
              onClick={() => {
                setSeatPromptNotice(false);
                setPendingSeatNumber(null);
              }}
            >
              ✕
            </button>

            <div className="seat-date-modal-badge">
              {pendingSeatNumber ? `SEAT ${pendingSeatNumber} SELECTED` : "SELECT TRAVEL DATE"}
            </div>
            <h3 id="seat-date-modal-title">Pick your travel date first</h3>
            <p>
              {hasOpenDates
                ? `Tap an open date below for ${selectedRoute.name}. Your seat will lock in automatically.`
                : `No travel dates are open yet for ${selectedRoute.name}. Please check back soon or choose another route.`}
            </p>

            {hasOpenDates && !isBusFull ? (
              <div className="seat-date-modal-calendar">
                <DatePicker
                  selected={parseLocalYMD(formData.travelDate)}
                  onChange={handleDateSelect}
                  filterDate={isDateAvailable}
                  minDate={new Date()}
                  inline
                />
              </div>
            ) : (
              <button
                type="button"
                className="primary-button"
                style={{ width: "100%", marginTop: "12px" }}
                onClick={() => {
                  setSeatPromptNotice(false);
                  setPendingSeatNumber(null);
                }}
              >
                Got It
              </button>
            )}
          </div>
        </div>
      )}

      <div className="booking-layout">
        <div className={`seat-area ${!hasSelectedDate ? "seat-area-awaiting-date" : ""}`}>
          <div className="bus-label">
            FRONT OF BUS ({currentBusNumber}){formData.travelDate ? ` · ${formData.travelDate}` : " · Select a date to view seats"}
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
                      className={`seat ${isSelected ? "selected-seat" : ""} ${isBooked ? "booked-seat" : ""} ${!hasSelectedDate ? "seat-locked-date" : ""}`}
                      disabled={isBooked}
                      onClick={() => handleSeatClick(seat)}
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

        <form className="booking-form upgraded-booking-form" onSubmit={generateTicket}>
          <div className="form-top">
            <div className="small-heading">PASSENGER DETAILS</div>
            <h3>Complete your booking</h3>
          </div>

          {coordinatorRef && (
            <div className="referral-banner">
              Referred by Coordinator: <strong>{coordinatorRef}</strong>
            </div>
          )}

          <div className="booking-form-group">
            <div className="booking-group-label">Trip Schedule</div>
            <div className="booking-fields-grid">
              <label>
                Selected Route
                <select
                  value={selectedRoute.id}
                  onChange={(e) => {
                    const r = routesData.find((rt) => rt.id === e.target.value);
                    setSelectedRoute(r);
                    handleInputChange({ target: { name: "travelDate", value: "" } });
                    setPendingSeatNumber(null);
                    setSeatPromptNotice(false);
                    setIsCalendarOpen(false);
                  }}
                  className="route-select"
                  disabled={isBusFull}
                >
                  {routesData.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} - GH₵{r.price}
                    </option>
                  ))}
                </select>
              </label>

              <label className="calendar-label">
                Travel Date {hasOpenDates ? `(${openDateSet.size} open)` : "(None open)"}
                <DatePicker
                  selected={parseLocalYMD(formData.travelDate)}
                  open={isCalendarOpen}
                  onInputClick={() => {
                    if (!isBusFull && hasOpenDates) setIsCalendarOpen(true);
                  }}
                  onClickOutside={() => setIsCalendarOpen(false)}
                  onChange={handleDateSelect}
                  filterDate={isDateAvailable}
                  shouldCloseOnSelect={true}
                  placeholderText={hasOpenDates ? "Tap to pick date" : "No dates open yet"}
                  className="custom-datepicker-input"
                  dateFormat="dd/MM/yyyy"
                  showPopperArrow={false}
                  onKeyDown={(e) => e.preventDefault()}
                  required
                  disabled={isBusFull || !hasOpenDates}
                />
              </label>
            </div>
          </div>

          <div className="booking-form-group">
            <div className="booking-group-label">Passenger Information</div>
            <div className="booking-fields-grid">
              <label>
                Full name
                <input
                  type="text"
                  name="fullName"
                  placeholder="Enter your full name"
                  value={formData.fullName}
                  onChange={handleInputChange}
                  required
                  disabled={isBusFull}
                />
              </label>
              <label>
                Phone number
                <input
                  type="tel"
                  name="phone"
                  placeholder="e.g. 024 000 0000"
                  value={formData.phone}
                  onChange={handleInputChange}
                  required
                  disabled={isBusFull}
                />
              </label>
            </div>
          </div>

          <div className="booking-form-group">
            <div className="booking-group-label">Extras &amp; Promo</div>
            <label>
              Luggage Bags (Generates Luggage Tickets)
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="0 (tap to enter 1, 2...)"
                value={luggageInputText}
                onChange={handleLuggageTextChange}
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
                <input
                  type="checkbox"
                  checked={wantsSnack}
                  onChange={(e) => setWantsSnack(e.target.checked)}
                  disabled={isBusFull}
                />
                <span className="premium-slider"></span>
              </label>
            </div>

            <div className="promo-section" style={{ opacity: isBusFull ? 0.5 : 1 }}>
              <label>Promo Code</label>
              <div className="promo-input-group">
                <input
                  type="text"
                  placeholder="Enter code (e.g. OTF2026)"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  disabled={isBusFull}
                />
                <button type="button" onClick={applyPromo} className="apply-btn" disabled={isBusFull}>
                  Apply
                </button>
              </div>
              {promoMessage && (
                <span className={`promo-message ${discount > 0 ? "success" : "error"}`}>{promoMessage}</span>
              )}
            </div>
          </div>

          <div className="booking-form-group">
            <div className="booking-group-label">Payment Method</div>
            <div className="payment-options-section">
              <div className="payment-radio-group">
                <label className={`payment-radio-card ${paymentOption === "pay_now" ? "selected" : ""}`}>
                  <input
                    type="radio"
                    value="pay_now"
                    checked={paymentOption === "pay_now"}
                    onChange={() => setPaymentOption("pay_now")}
                    disabled={isBusFull}
                  />
                  <div className="radio-content">
                    <strong>Pay Now (Paystack)</strong>
                    <span>Pay securely via Paystack popup (MoMo or Card).</span>
                  </div>
                </label>
                <label className={`payment-radio-card ${paymentOption === "pay_later" ? "selected" : ""}`}>
                  <input
                    type="radio"
                    value="pay_later"
                    checked={paymentOption === "pay_later"}
                    onChange={() => setPaymentOption("pay_later")}
                    disabled={isBusFull}
                  />
                  <div className="radio-content">
                    <strong>Reserve &amp; Pay Later</strong>
                    <span>Lock your seat now; come back to My Bookings anytime to pay with Paystack.</span>
                  </div>
                </label>
              </div>
            </div>
          </div>

          {bookingError && <div className="booking-error">{bookingError}</div>}

          <div className="booking-summary">
            <div><span>Route</span><strong>{selectedRoute.name}</strong></div>
            <div><span>Travel Date</span><strong>{formData.travelDate || "Not selected"}</strong></div>
            <div><span>Seats</span><strong>{selectedSeats.length ? [...selectedSeats].sort((a, b) => a - b).join(", ") : "None selected"}</strong></div>
            <div><span>Luggage Bags</span><strong>{luggageCount}</strong></div>
            <div><span>Snack Opt-in</span><strong>{wantsSnack ? "Yes 🍱" : "No"}</strong></div>
            {coordinatorRef && <div><span>Coordinator</span><strong>{coordinatorRef}</strong></div>}
            {discount > 0 && (
              <div className="discount-row">
                <span>Discount ({discount * 100}%)</span>
                <strong style={{ color: "#ef4444" }}>
                  - GH₵{(selectedSeats.length * selectedRoute.price * discount).toFixed(2)}
                </strong>
              </div>
            )}
            <div className="total-row">
              <span>Total fare</span>
              <strong>GH₵{totalPrice.toFixed(2)}</strong>
            </div>
          </div>

          {!user && !isBusFull && (
            <div className="login-prompt">
              <p>Already have an account? <span onClick={onLoginClick}>Log in here</span> to save and pay for this booking later.</p>
            </div>
          )}

          <button
            type="submit"
            className="payment-button"
            disabled={isBooking || isBusFull || !hasOpenDates || isProcessingPayment}
          >
            {isBusFull
              ? "Bus Fully Booked"
              : !hasOpenDates
              ? "No Travel Dates Open Yet"
              : isProcessingPayment
              ? "Opening Paystack..."
              : isBooking
              ? "Processing..."
              : `Confirm & ${paymentOption === "pay_now" ? "Pay with Paystack" : "Reserve Seat"} (GH₵${totalPrice.toFixed(2)})`}
          </button>
        </form>
      </div>
    </main>
  );
};

// --- MY BOOKINGS PAGE ---
const MyBookingsPage = ({ user, onLoginClick, onViewTicket }) => {
  const [bookings, setBookings] = useState([]);
  const [freightBookings, setFreightBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedFreightReceipt, setSelectedFreightReceipt] = useState(null);
  const [payingTicketId, setPayingTicketId] = useState(null);

  useEffect(() => {
    if (!user) return;
    const qBookings = query(collection(db, "bookings"), where("userId", "==", user.uid));
    const unsubBookings = onSnapshot(qBookings, (snapshot) => {
      const b = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
      b.sort((a, bItem) => (bItem.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
      setBookings(b);
    });

    const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
    const qFreight = query(collection(db, "freight_bookings"), where("userId", "==", user.uid));
    const unsubFreight = onSnapshot(qFreight, (snapshot) => {
      const now = Date.now();
      const activeItems = [];
      snapshot.docs.forEach((docSnap) => {
        const data = { id: docSnap.id, ...docSnap.data() };
        const anchorMs =
          data.adminArchivedAt?.toMillis?.() ||
          data.createdAt?.toMillis?.() ||
          now;
        const isExpired = now - anchorMs > THIRTY_DAYS_MS;
        if (isExpired) {
          deleteDoc(doc(db, "freight_bookings", docSnap.id)).catch(() => {});
        } else {
          activeItems.push(data);
        }
      });
      activeItems.sort((a, bItem) => (bItem.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
      setFreightBookings(activeItems);
      setLoading(false);
    });
    return () => {
      unsubBookings();
      unsubFreight();
    };
  }, [user]);

  const handlePayNow = (booking) => {
    setPayingTicketId(booking.id);
    openPaystackCheckout({
      email: user.email || "passenger@oasestransit.org",
      amountGHS: booking.totalPrice,
      reference: `OTF-LATER-${booking.id}-${Date.now()}`,
      metadata: {
        bookingId: booking.id,
        passengerName: booking.passengerName,
        phone: booking.phone,
        route: booking.route,
      },
      onSuccess: async (response) => {
        try {
          await updateDoc(doc(db, "bookings", booking.id), {
            paymentMethod: "pay_now",
            paymentStatus: "paid",
            paystackReference: response.reference,
            paidAt: serverTimestamp(),
          });
        } catch (err) {
          alert(`Payment received (${response.reference}), but could not update status: ${err.message}`);
        } finally {
          setPayingTicketId(null);
        }
      },
      onClose: () => {
        setPayingTicketId(null);
      },
    });
  };

  if (!user) {
    return (
      <main className="page-container container" style={{ textAlign: "center", paddingTop: "100px" }}>
        <h2>Please log in to view your bookings.</h2>
        <button type="button" className="primary-button" onClick={onLoginClick} style={{ marginTop: "20px" }}>
          Log In / Sign Up
        </button>
      </main>
    );
  }
  if (loading) return <main className="page-container container"><p>Loading your history...</p></main>;

  return (
    <main className="page-container container">
      <div className="section-heading">
        <div><div className="small-heading">YOUR TRIPS</div><h2>Passenger Tickets</h2></div>
        <p>View all your past and upcoming bus trips, or complete payment for reserved seats.</p>
      </div>
      {bookings.length === 0 ? (
        <div className="empty-state" style={{ marginBottom: "40px" }}>
          <h3>No tickets yet</h3>
          <p>Your booked passenger tickets will appear here.</p>
          <Link to="/book" className="primary-button" style={{ marginTop: "20px", display: "inline-block" }}>Book a Seat</Link>
        </div>
      ) : (
        <div className="bookings-list" style={{ marginBottom: "50px" }}>
          {bookings.map((b) => (
            <div key={b.id} className="booking-history-card">
              <div className="bh-header">
                <span
                  className="bh-status"
                  style={{
                    background: b.paymentStatus === "paid" ? "#dcfce7" : "#fef3c7",
                    color: b.paymentStatus === "paid" ? "#166534" : "#92400e",
                  }}
                >
                  {b.paymentStatus === "paid" ? "PAID" : "PAY LATER / UNPAID"}
                </span>
                <span className="bh-date">{new Date(b.createdAt?.toDate() || Date.now()).toLocaleDateString()}</span>
              </div>
              <div className="bh-body">
                <h3>{b.route}</h3>
                <p><strong>Travel Date:</strong> {b.travelDate}</p>
                <p><strong>Seats:</strong> {(b.seats || []).join(", ")}</p>
                <p><strong>Total Fare:</strong> GH₵{(b.totalPrice || 0).toFixed(2)}</p>
              </div>
              <div style={{ display: "flex", gap: "10px", marginTop: "20px" }}>
                {b.paymentStatus !== "paid" && (
                  <button
                    type="button"
                    className="primary-button"
                    style={{ flex: 1, textAlign: "center" }}
                    disabled={payingTicketId === b.id}
                    onClick={() => handlePayNow(b)}
                  >
                    {payingTicketId === b.id ? "Opening Paystack..." : "Pay Now (Paystack)"}
                  </button>
                )}
                <button type="button" className="secondary-button" style={{ flex: 1, textAlign: "center" }} onClick={() => onViewTicket(b)}>
                  View Ticket
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="section-heading" style={{ marginTop: "40px" }}>
        <div><div className="small-heading">YOUR SHIPMENTS</div><h2>Freight Receipts</h2></div>
        <p>View your sent packages (retained for 30 days) and their current status.</p>
      </div>
      {freightBookings.length === 0 ? (
        <div className="empty-state">
          <h3>No freight bookings yet</h3>
          <p>Your sent packages will appear here for up to 30 days.</p>
          <Link to="/freight" className="primary-button" style={{ marginTop: "20px", display: "inline-block" }}>Send a Package</Link>
        </div>
      ) : (
        <div className="bookings-list">
          {freightBookings.map((fb) => (
            <div key={fb.id} className="booking-history-card">
              <div className="bh-header">
                <span
                  className="bh-status"
                  style={{
                    background: fb.status === "Delivered" ? "#dcfce7" : fb.status === "In Transit" ? "#fef3c7" : "#e0f2fe",
                    color: fb.status === "Delivered" ? "#166534" : fb.status === "In Transit" ? "#92400e" : "#0284c7",
                  }}
                >
                  {fb.status}
                </span>
                <span className="bh-date">{new Date(fb.createdAt?.toDate() || Date.now()).toLocaleDateString()}</span>
              </div>
              <div className="bh-body">
                <h3>To: {fb.recipientName}</h3>
                <p><strong>Reference:</strong> {fb.reference}</p>
                <p><strong>Destination:</strong> {fb.destination}</p>
                <p><strong>Total Cost:</strong> GH₵{(fb.totalPrice || 0).toFixed(2)}</p>
              </div>
              <button
                type="button"
                className="secondary-button"
                style={{ width: "100%", marginTop: "20px", textAlign: "center" }}
                onClick={() => setSelectedFreightReceipt(fb)}
              >
                View Receipt
              </button>
            </div>
          ))}
        </div>
      )}

      {selectedFreightReceipt && (
        <div className="ticket-overlay" onClick={() => setSelectedFreightReceipt(null)}>
          <div onClick={(e) => e.stopPropagation()}>
            <FreightReceipt data={selectedFreightReceipt} onClose={() => setSelectedFreightReceipt(null)} />
          </div>
        </div>
      )}
    </main>
  );
};

// --- ABOUT PAGE ---
const AboutPage = () => {
  const pillars = [
    {
      icon: "🛰️",
      tag: "PRECISION",
      title: "Real-Time Seat Mapping",
      desc: "Pick your exact window or aisle seat on a live 30-seat bus blueprint—no terminal queues or guesswork.",
    },
    {
      icon: "🛡️",
      tag: "SAFETY FIRST",
      title: "Vetted Highway Captains",
      desc: "Every OTF bus is driven by professionally certified long-distance drivers with strict departure checks.",
    },
    {
      icon: "⚡",
      tag: "EXECUTIVE COMFORT",
      title: "VIP Coaches & Onboard Power",
      desc: "Full climate control, high-speed Wi-Fi, USB charging ports, and spacious legroom from Kumasi to Greater Accra.",
    },
    {
      icon: "🍱",
      tag: "HOSPITALITY",
      title: "Complimentary Refreshments",
      desc: "Enjoy curated snacks and chilled water on board—included free with every seat reservation.",
    },
  ];

  const networkStops = [
    {
      code: "KSI → CIR",
      route: "Kumasi to Circle",
      fare: "GH₵200",
      duration: "~6 hrs",
      highlight: "Most Popular Student Express",
    },
    {
      code: "KSI → TEM",
      route: "Kumasi to Tema",
      fare: "GH₵230",
      duration: "~6 hrs 30 mins",
      highlight: "Direct Harbour & Community Access",
    },
    {
      code: "KSI → KAS",
      route: "Kumasi to Kasoa",
      fare: "GH₵250",
      duration: "~6 hrs 30 mins",
      highlight: "Wheelchair Accessible VIP Coach",
    },
  ];

  return (
    <main className="page-container container about-modern-page">
      <section className="about-hero-card">
        <div className="about-hero-glow about-glow-1" aria-hidden="true" />
        <div className="about-hero-glow about-glow-2" aria-hidden="true" />
        <div className="about-hero-inner">
          <span className="about-pill-badge">OASES TRANSIT &amp; FREIGHT • EST. 2026</span>
          <h1>
            Built for smooth journeys, <span>engineered for trust.</span>
          </h1>
          <p>
            Oases Transit &amp; Freight (OTF) transforms intercity student and executive travel out of Kumasi—combining instant digital seat booking, Paystack checkout, and reliable same-day parcel freight.
          </p>
          <div className="about-hero-cta-row">
            <Link to="/book" className="primary-button">Reserve Your Seat</Link>
            <Link to="/freight" className="about-ghost-btn">Send Freight Package →</Link>
          </div>
        </div>

        <div className="about-metrics-strip">
          <div className="about-metric-item">
            <strong>30</strong>
            <span>Executive Seats / Coach</span>
          </div>
          <div className="about-metric-item">
            <strong>3</strong>
            <span>Direct Accra Corridors</span>
          </div>
          <div className="about-metric-item">
            <strong>30 min</strong>
            <span>Pre-Departure Boarding</span>
          </div>
          <div className="about-metric-item">
            <strong>24/7</strong>
            <span>Parade Grounds Support</span>
          </div>
        </div>
      </section>

      <section className="about-story-grid">
        <div className="about-story-card">
          <div className="small-heading">OUR MISSION</div>
          <h2>Eliminating travel stress for students &amp; professionals</h2>
          <p>
            Peak vacation weeks and weekend commutes shouldn&apos;t mean scrambling at crowded stations. We designed OTF around certainty: you see open dates released by dispatch, lock your exact seat number, and board at Parade Grounds, Kumasi with a digital boarding pass.
          </p>
          <p>
            Whether you are traveling home or sending luggage and parcels ahead to family in Circle, Tema, or Kasoa, every trip is tracked from terminal check-in to arrival.
          </p>
        </div>

        <div className="about-timeline-card">
          <div className="small-heading">HOW OTF WORKS</div>
          <h3>Three steps from screen to seat</h3>
          <div className="about-steps-list">
            <div className="about-step-row">
              <span className="about-step-num">01</span>
              <div>
                <strong>Choose Route &amp; Open Date</strong>
                <p>Select your destination and pick an active departure date from the live calendar.</p>
              </div>
            </div>
            <div className="about-step-row">
              <span className="about-step-num">02</span>
              <div>
                <strong>Lock Your Seat &amp; Pay Your Way</strong>
                <p>Pay immediately via Paystack or reserve your seat and complete payment later in My Bookings.</p>
              </div>
            </div>
            <div className="about-step-row">
              <span className="about-step-num">03</span>
              <div>
                <strong>Board &amp; Enjoy VIP Transit</strong>
                <p>Arrive 30 minutes early at Parade Grounds with your digital boarding pass and complimentary snack.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="about-pillars-section">
        <div className="about-section-title">
          <div className="small-heading">THE OTF STANDARD</div>
          <h2>Why passengers ride with us</h2>
        </div>
        <div className="about-pillars-grid">
          {pillars.map((item, idx) => (
            <article
              key={item.title}
              className="about-pillar-card"
              style={{ animationDelay: `${idx * 90}ms` }}
            >
              <div className="about-pillar-top">
                <span className="about-pillar-icon">{item.icon}</span>
                <span className="about-pillar-tag">{item.tag}</span>
              </div>
              <h3>{item.title}</h3>
              <p>{item.desc}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="about-corridors-section">
        <div className="about-section-title">
          <div className="small-heading">OUR NETWORK</div>
          <h2>Active Kumasi – Greater Accra Corridors</h2>
        </div>
        <div className="about-corridors-grid">
          {networkStops.map((stop) => (
            <div key={stop.code} className="about-corridor-card">
              <div className="about-corridor-head">
                <span className="about-corridor-code">{stop.code}</span>
                <strong className="about-corridor-fare">{stop.fare}</strong>
              </div>
              <h3>{stop.route}</h3>
              <p>{stop.highlight}</p>
              <div className="about-corridor-foot">
                <span>⏱ {stop.duration}</span>
                <Link to="/book">Select Route →</Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
};

// --- FAQ PAGE ---
const FAQPage = () => {
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [openIndex, setOpenIndex] = useState(0);

  const faqs = [
    {
      category: "Booking",
      q: "How do I book a seat on OTF?",
      a: "Go to the 'Book Seat' page, select your route (Circle, Tema, or Kasoa), choose an open travel date on the calendar, tap your preferred seat number on the 30-seat bus map, and confirm with Paystack or Reserve & Pay Later.",
    },
    {
      category: "Booking",
      q: "Can I choose my exact window or aisle seat?",
      a: "Yes. Our interactive bus map shows real-time availability. White seats are open, blue seats are your current selection, and gray seats are already booked by other passengers.",
    },
    {
      category: "Payments",
      q: "How do I pay for my ticket—and what if I want to pay later?",
      a: "You can pay immediately using Mobile Money or Card through our secure Paystack checkout, or choose 'Reserve & Pay Later' to lock your seat and complete payment anytime from your 'My Bookings' dashboard.",
    },
    {
      category: "Travel & Boarding",
      q: "Where is the boarding terminal and when should I arrive?",
      a: "Buses depart from Parade Grounds, Kumasi. Please arrive at least 30 minutes before your scheduled departure time; boarding gates close 15 minutes prior to departure.",
    },
    {
      category: "Travel & Boarding",
      q: "What happens if a bus reaches all 30 seats?",
      a: "Once all 30 seats on an active coach are booked, that bus locks automatically. Our dispatch team then deploys the next coach (e.g., OTF-BUS-2), which immediately opens fresh seats on the booking page.",
    },
    {
      category: "Freight & Luggage",
      q: "How much luggage can I bring, and can I send parcels without traveling?",
      a: "Each passenger is entitled to up to 2 large luggage bags (declare your bag count during booking to generate luggage tags). If you aren't traveling, use our 'Freight' page to send packages directly to Circle, Tema, or Kasoa.",
    },
    {
      category: "Payments",
      q: "What is your rescheduling and refund policy?",
      a: "Tickets are generally non-refundable for missed buses, but if an emergency comes up, reach out to our support team at least 48 hours before departure to arrange a reschedule. If OTF cancels a trip, you receive a 100% refund.",
    },
    {
      category: "Travel & Boarding",
      q: "Are snacks and Wi-Fi really included?",
      a: "Yes! Every passenger receives complimentary refreshments on board—just leave the 'Complimentary Snack' toggle switched on during checkout—along with onboard Wi-Fi and USB charging ports.",
    },
  ];

  const categories = ["All", "Booking", "Payments", "Travel & Boarding", "Freight & Luggage"];

  const filteredFaqs = faqs.filter((item) => {
    const matchesCategory = activeCategory === "All" || item.category === activeCategory;
    const qLower = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !qLower ||
      item.q.toLowerCase().includes(qLower) ||
      item.a.toLowerCase().includes(qLower) ||
      item.category.toLowerCase().includes(qLower);
    return matchesCategory && matchesSearch;
  });

  const toggleFaq = (idx) => {
    setOpenIndex((prev) => (prev === idx ? -1 : idx));
  };

  return (
    <main className="page-container container faq-modern-page">
      <section className="faq-hero-banner">
        <span className="about-pill-badge">PASSENGER HELP CENTER</span>
        <h1>Frequently Asked Questions</h1>
        <p>Instant answers on seat reservations, Paystack checkout, boarding times, and parcel freight.</p>

        <div className="faq-search-box">
          <span className="faq-search-icon">🔍</span>
          <input
            type="text"
            placeholder="Search questions (e.g. Paystack, Parade Grounds, luggage, refund)..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setOpenIndex(0);
            }}
          />
          {searchQuery && (
            <button
              type="button"
              className="faq-clear-search"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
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
              className={`faq-cat-pill ${activeCategory === cat ? "active" : ""}`}
              onClick={() => {
                setActiveCategory(cat);
                setOpenIndex(0);
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      <section className="faq-accordion-container">
        {filteredFaqs.length === 0 ? (
          <div className="faq-empty-card">
            <h3>No matching questions found</h3>
            <p>Try a different keyword or reach out directly to our Kumasi dispatch desk.</p>
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setSearchQuery("");
                setActiveCategory("All");
              }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          filteredFaqs.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={faq.q}
                className={`faq-accordion-card ${isOpen ? "is-open" : ""}`}
                style={{ animationDelay: `${index * 60}ms` }}
              >
                <button
                  type="button"
                  className="faq-accordion-trigger"
                  aria-expanded={isOpen}
                  onClick={() => toggleFaq(index)}
                >
                  <div className="faq-trigger-left">
                    <span className="faq-item-badge">{faq.category}</span>
                    <h3>{faq.q}</h3>
                  </div>
                  <span className={`faq-plus-icon ${isOpen ? "rotated" : ""}`}>+</span>
                </button>

                <div className="faq-accordion-body-wrap">
                  <div className="faq-accordion-body">
                    <p>{faq.a}</p>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </section>

      <section className="faq-support-banner">
        <div>
          <div className="small-heading">STILL HAVE QUESTIONS?</div>
          <h3>Talk directly with our Kumasi dispatch team</h3>
          <p>Available via phone (0543316340 / 0500305099), WhatsApp group, or our 24/7 contact desk.</p>
        </div>
        <div className="faq-support-actions">
          <Link to="/contact" className="primary-button">Contact Support</Link>
          <a
            href={WHATSAPP_GROUP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="secondary-button"
          >
            Join WhatsApp Group
          </a>
        </div>
      </section>
    </main>
  );
};

// --- FEEDBACK PAGE ---
const FeedbackPage = () => {
  const reviews = [
    { name: "Ama K.", route: "Kumasi → Circle", text: "The booking process was so smooth! I loved that I could pick my exact window seat and the bus was incredibly comfortable. The free snack was a nice touch." },
    { name: "Kwame O.", route: "Kumasi → Kasoa", text: "I used to dread the long journey, but the Wi-Fi and charging ports made it feel like a VIP experience. The driver was very professional and we arrived safely." },
    { name: "Sarah M.", route: "Kumasi → Tema", text: "OTF has changed the game for student travel. No more scrambling for tickets at the station. The real-time seat tracking is brilliant." },
  ];
  return (
    <main className="page-container container">
      <div className="section-heading" style={{ justifyContent: "center", textAlign: "center", marginBottom: "40px" }}>
        <div><div className="small-heading">WHAT THEY SAY</div><h2>Customer Feedback</h2></div>
      </div>
      <div className="feedback-grid">
        {reviews.map((rev, index) => (
          <div key={index} className="feedback-card">
            <div className="feedback-stars">⭐⭐⭐⭐⭐</div>
            <p className="feedback-text">&quot;{rev.text}&quot;</p>
            <div className="feedback-author">
              <strong>{rev.name}</strong>
              <span>{rev.route}</span>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
};

// --- TERMS OF SERVICE PAGE ---
const TermsPage = () => (
  <main className="page-container container">
    <div className="section-heading" style={{ marginBottom: "30px" }}>
      <div><div className="small-heading">LEGAL</div><h2>Terms of Service</h2></div>
    </div>
    <div className="legal-page">
      <p><strong>Last Updated: {new Date().toLocaleDateString()}</strong></p>
      <h3>1. Acceptance of Terms</h3>
      <p>By accessing and using the Oases Transit &amp; Freight (OTF) website and services, you agree to comply with and be bound by these Terms of Service.</p>
      <h3>2. Booking and Payment</h3>
      <p>Passengers may pay immediately via Paystack or reserve a seat and complete payment prior to departure. Your boarding pass displays your current payment status.</p>
      <h3>3. Passenger Responsibilities</h3>
      <p>Passengers must arrive at the boarding terminal at least 30 minutes before the scheduled departure time. OTF reserves the right to deny boarding to passengers who arrive late or appear to be under the influence of alcohol or illegal substances.</p>
      <h3>4. Luggage Policy</h3>
      <p>Each passenger is allowed a maximum of 2 large luggage bags. Additional luggage may be subject to extra charges. OTF is not responsible for valuables left in the luggage compartment.</p>
      <h3>5. Changes and Cancellations</h3>
      <p>OTF reserves the right to change bus schedules or cancel trips due to unforeseen circumstances (e.g., mechanical failure, bad weather). In such cases, passengers will be notified and offered an alternative bus or a full refund.</p>
    </div>
  </main>
);

// --- REFUND POLICY PAGE ---
const RefundPage = () => (
  <main className="page-container container">
    <div className="section-heading" style={{ marginBottom: "30px" }}>
      <div><div className="small-heading">LEGAL</div><h2>Refund Policy</h2></div>
    </div>
    <div className="legal-page">
      <p><strong>Last Updated: {new Date().toLocaleDateString()}</strong></p>
      <h3>1. General Policy</h3>
      <p>All ticket sales are final. We do not offer cash refunds for missed buses or voluntary cancellations. However, we understand that emergencies happen.</p>
      <h3>2. Cancellations by the Passenger</h3>
      <p>If you need to cancel your trip, you must contact our support team at least <strong>48 hours</strong> before the scheduled departure time. Depending on the circumstances, we may offer a voucher for a future trip or allow you to transfer your ticket to another person.</p>
      <h3>3. Cancellations by OTF</h3>
      <p>If OTF cancels a trip due to mechanical issues, severe weather, or insufficient passengers, you will be entitled to a <strong>100% refund</strong> of your fare. Refunds will be processed back to the original payment account within 3-5 business days.</p>
      <h3>4. How to Request a Refund</h3>
      <p>To request a refund or reschedule, please contact us via the Contact page or email us directly at <strong>info@oasestransit.org</strong> with your Booking Code.</p>
    </div>
  </main>
);

// --- CONTACT PAGE ---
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
    try {
      await addDoc(collection(db, "complaints"), { ...contactData, createdAt: serverTimestamp() });

      const response = await fetch("https://formsubmit.co/ajax/info@oasestransit.org", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          name: contactData.name,
          email: contactData.email,
          message: contactData.message,
          _subject: `New OTF Contact Message from ${contactData.name}`,
        }),
      });

      if (!response.ok) {
        throw new Error("Email delivery failed");
      }

      setIsSubmitted(true);
      setContactData({ name: "", email: "", message: "" });
      setTimeout(() => setIsSubmitted(false), 6000);
    } catch {
      setSubmitError("Could not send email. Please check your connection or try again.");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <main className="page-container container">
      <div className="section-heading" style={{ justifyContent: "center", textAlign: "center", marginBottom: "40px" }}>
        <div>
          <div className="small-heading">GET IN TOUCH</div>
          <h2>Contact Us</h2>
          <p style={{ marginTop: "10px", margin: "10px auto 0" }}>We are here to help you 24/7.</p>
        </div>
      </div>
      <div className="contact-grid">
        <div className="contact-info-col">
          <div className="contact-card"><h3>📍 Our Office</h3><p>Parade Grounds, Kumasi</p><p>Ashanti Region, Ghana</p></div>
          <div className="contact-card"><h3>📞 Phone Support</h3><p>0543316340</p><p>0500305099</p></div>
          <div className="contact-card"><h3>✉️ Email Us</h3><p>info@oasestransit.org</p></div>
          <div className="contact-card">
            <h3>💬 Passenger WhatsApp</h3>
            <p style={{ marginBottom: "14px" }}>Join our main group for live departure updates.</p>
            <a href={WHATSAPP_GROUP_URL} target="_blank" rel="noopener noreferrer" className="primary-button" style={{ fontSize: "13px", padding: "12px 18px" }}>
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
              <p>Our team will get back to you shortly.</p>
            </div>
          ) : (
            <form onSubmit={handleContactSubmit} className="contact-form">
              {submitError && <div className="booking-error">{submitError}</div>}
              <label>Your Name<input type="text" placeholder="Enter your full name" value={contactData.name} onChange={(e) => setContactData({ ...contactData, name: e.target.value })} required disabled={isSending} /></label>
              <label>Email Address<input type="email" placeholder="Enter your email" value={contactData.email} onChange={(e) => setContactData({ ...contactData, email: e.target.value })} required disabled={isSending} /></label>
              <label>Message / Complaint<textarea rows="5" placeholder="How can we help you?" value={contactData.message} onChange={(e) => setContactData({ ...contactData, message: e.target.value })} required disabled={isSending}></textarea></label>
              <button type="submit" className="primary-button" disabled={isSending}>{isSending ? "Sending..." : "Submit Message"}</button>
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
          <div className="progress-bar-container">
            <div className="progress-bar" style={{ width: `${(bookedSeats.length / 30) * 100}%` }}></div>
          </div>
          <p className="occupancy-text">{bookedSeats.length} / 30 seats booked</p>
          <button type="button" className="primary-button" onClick={() => navigate("/book")}>Book Remaining Seats</button>
        </div>
        <div className="dash-card wide">
          <h3>Route Map &amp; Live Tracking</h3>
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

// --- ADMIN PAGE ---
const AdminPage = ({ user, onLoginClick, liveTrip }) => {
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingRole, setCheckingRole] = useState(true);
  const [formData, setFormData] = useState({
    driverName: liveTrip?.driverName || "",
    busNumber: liveTrip?.busNumber || "",
    departureTime: liveTrip?.departureTime || "",
    arrivalTime: liveTrip?.arrivalTime || "",
  });
  const [isUpdating, setIsUpdating] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [error, setError] = useState("");

  const [scheduleRouteId, setScheduleRouteId] = useState(routesData[0].id);
  const [selectedDates, setSelectedDates] = useState([]);
  const [savingDates, setSavingDates] = useState(false);

  const [freightBookings, setFreightBookings] = useState([]);
  const [updatingFreightId, setUpdatingFreightId] = useState(null);
  const [activeBookedCount, setActiveBookedCount] = useState(0);

  const [coordNameInput, setCoordNameInput] = useState("");
  const [copiedCoordLink, setCopiedCoordLink] = useState(false);

  const [allBookings, setAllBookings] = useState([]);
  const [allReferrals, setAllReferrals] = useState([]);
  const [activeLuggageModal, setActiveLuggageModal] = useState(null);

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
      } catch {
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

      if (liveTrip.availableDatesByRoute && liveTrip.availableDatesByRoute[scheduleRouteId]) {
        const dates = liveTrip.availableDatesByRoute[scheduleRouteId].map(parseLocalYMD).filter(Boolean);
        setSelectedDates(dates);
      } else {
        setSelectedDates([]);
      }
    }
  }, [liveTrip, scheduleRouteId]);

  useEffect(() => {
    if (!isAdmin) return;
    const q = query(collection(db, "freight_bookings"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const visible = snapshot.docs
        .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
        .filter((item) => !item.archivedInAdmin);
      setFreightBookings(visible);
    });
    return unsubscribe;
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return undefined;
    const busIdentifier = liveTrip?.busNumber || "default-bus";
    const activeDates = Object.values(liveTrip?.availableDatesByRoute || {}).flat();
    const uniqueDates = Array.from(new Set(activeDates));

    if (uniqueDates.length === 0) {
      setActiveBookedCount(0);
      return undefined;
    }

    const qTrips = query(collection(db, "trips"));
    const unsubscribe = onSnapshot(qTrips, (snapshot) => {
      let maxBooked = 0;
      snapshot.docs.forEach((docSnap) => {
        const data = docSnap.data();
        const isCurrentBus =
          docSnap.id.endsWith(`-${busIdentifier}`) ||
          (busIdentifier === "default-bus" && docSnap.id.endsWith("-default-bus"));
        if (isCurrentBus && Array.isArray(data.bookedSeats)) {
          if (data.bookedSeats.length > maxBooked) {
            maxBooked = data.bookedSeats.length;
          }
        }
      });
      setActiveBookedCount(maxBooked);
    });

    return unsubscribe;
  }, [isAdmin, liveTrip]);

  useEffect(() => {
    if (!isAdmin) return undefined;
    const qBookings = query(collection(db, "bookings"), orderBy("createdAt", "desc"));
    const unsubBookings = onSnapshot(qBookings, (snapshot) => {
      setAllBookings(snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
    });

    const qReferrals = query(collection(db, "referrals"), orderBy("createdAt", "desc"));
    const unsubReferrals = onSnapshot(qReferrals, (snapshot) => {
      setAllReferrals(snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
    });

    return () => {
      unsubBookings();
      unsubReferrals();
    };
  }, [isAdmin]);

  const isCurrentBusFull = activeBookedCount >= 30;

  const cleanCoordCode = normalizeRefCode(coordNameInput);
  const generatedCoordLink = cleanCoordCode
    ? `https://oasestransit.org/?ref=${cleanCoordCode}`
    : "";

  const handleCopyCoordLink = async () => {
    if (!generatedCoordLink) return;
    try {
      await navigator.clipboard.writeText(generatedCoordLink);
      setCopiedCoordLink(true);
      setTimeout(() => setCopiedCoordLink(false), 3000);
    } catch {
      alert(`Copy this link: ${generatedCoordLink}`);
    }
  };

  const toggleAdminDate = (clickedDate) => {
    if (!clickedDate) return;
    const clickedYMD = toLocalYMD(clickedDate);
    setSelectedDates((prev) => {
      const exists = prev.some((d) => toLocalYMD(d) === clickedYMD);
      if (exists) {
        return prev.filter((d) => toLocalYMD(d) !== clickedYMD);
      }
      return [...prev, clickedDate];
    });
  };

  const removeAdminDate = (ymdToRemove) => {
    setSelectedDates((prev) => prev.filter((d) => toLocalYMD(d) !== ymdToRemove));
  };

  const handleClearRouteDates = () => {
    setSelectedDates([]);
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setIsUpdating(true);
    setSuccessMsg("");
    setError("");
    try {
      await setDoc(doc(db, "system_settings", "live_trip"), { ...formData, updatedAt: serverTimestamp() }, { merge: true });
      setSuccessMsg("Live Trip Info Updated Successfully! (Broadcasted to all users)");
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch {
      setError("Failed to update. Make sure your Firestore Security Rules allow admins to write.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSaveDates = async () => {
    setSavingDates(true);
    setSuccessMsg("");
    setError("");
    try {
      const dateStrings = Array.from(new Set(selectedDates.map((d) => toLocalYMD(d)).filter(Boolean))).sort();

      const updatedAvailableDatesByRoute = {
        ...(liveTrip?.availableDatesByRoute || {}),
        [scheduleRouteId]: dateStrings,
      };

      await setDoc(doc(db, "system_settings", "live_trip"), {
        availableDatesByRoute: updatedAvailableDatesByRoute,
        updatedAt: serverTimestamp(),
      }, { merge: true });

      setSuccessMsg(`Successfully updated available dates for ${routesData.find((r) => r.id === scheduleRouteId)?.name}.`);
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch {
      setError("Failed to save dates. Check your connection.");
    } finally {
      setSavingDates(false);
    }
  };

  const handleNextBus = async () => {
    if (!window.confirm("Are you sure you want to dispatch the next batch? This will reset the seat map for the new bus.")) return;
    setIsUpdating(true);
    try {
      const currentBusNum = parseInt(liveTrip?.busNumber?.replace(/\D/g, "") || "1", 10);
      const nextBusNumber = `OTF-BUS-${currentBusNum + 1}`;
      await setDoc(doc(db, "system_settings", "live_trip"), { busNumber: nextBusNumber, updatedAt: serverTimestamp() }, { merge: true });
      setSuccessMsg(`Successfully deployed ${nextBusNumber}. Seats are now available!`);
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch {
      setError("Failed to deploy new bus.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleFreightStatusChange = async (id, newStatus) => {
    setUpdatingFreightId(id);
    try {
      await updateDoc(doc(db, "freight_bookings", id), { status: newStatus });
    } catch {
      alert("Failed to update freight status.");
    } finally {
      setUpdatingFreightId(null);
    }
  };

  const handleRemoveFreightFromAdmin = async (id) => {
    if (!window.confirm("Remove this freight record from the Admin portal? The customer can still view it for 30 days.")) return;
    setUpdatingFreightId(id);
    try {
      await updateDoc(doc(db, "freight_bookings", id), {
        archivedInAdmin: true,
        adminArchivedAt: serverTimestamp(),
      });
    } catch {
      alert("Failed to remove freight record.");
    } finally {
      setUpdatingFreightId(null);
    }
  };

  const getBookingLuggageTags = (booking) => {
    if (Array.isArray(booking.luggageTags) && booking.luggageTags.length > 0) {
      return booking.luggageTags;
    }
    const count = Number(booking.luggageCount || 0);
    if (count <= 0) return [];
    return buildLuggageTags({
      shortCode: (booking.id || "TICKET").slice(-6).toUpperCase(),
      count,
      passengerName: booking.passengerName || "Passenger",
      phone: booking.phone || "",
      route: booking.route || "",
      destination: booking.destination || "",
      travelDate: booking.travelDate || "",
      busNumber: booking.busNumber || "OTF-VIP-30",
      seats: booking.seats || [],
    });
  };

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

  const sortedSelectedYMDs = Array.from(
    new Set(selectedDates.map((d) => toLocalYMD(d)).filter(Boolean))
  ).sort();

  const referredBookings = allBookings.filter((b) => Boolean(b.referredBy));

  const bookingsWithLuggage = allBookings
    .map((b) => ({ booking: b, tags: getBookingLuggageTags(b) }))
    .filter((entry) => entry.tags.length > 0);

  const coordinatorStats = Object.values(
    referredBookings.reduce((acc, b) => {
      const code = b.referredBy;
      if (!acc[code]) {
        acc[code] = {
          code,
          signups: 0,
          totalBookings: 0,
          paidBookings: 0,
          paidRevenue: 0,
        };
      }
      acc[code].totalBookings += 1;
      if (b.paymentStatus === "paid") {
        acc[code].paidBookings += 1;
        acc[code].paidRevenue += Number(b.totalPrice || 0);
      }
      return acc;
    }, {})
  );

  allReferrals.forEach((refItem) => {
    const code = refItem.coordinatorCode;
    if (!code) return;
    const existing = coordinatorStats.find((c) => c.code === code);
    if (existing) {
      existing.signups += 1;
    } else {
      coordinatorStats.push({
        code,
        signups: 1,
        totalBookings: 0,
        paidBookings: 0,
        paidRevenue: 0,
      });
    }
  });

  return (
    <main className="page-container container">
      <div className="section-heading">
        <div><div className="small-heading">EXECUTIVE CONTROL</div><h2>Admin Dashboard</h2></div>
        <p>Manage live trips, open booking dates, fleet, luggage tickets, coordinator links, and freight.</p>
      </div>
      {successMsg && <div className="success-message" style={{ padding: "15px", marginBottom: "20px", fontSize: "14px" }}><p>{successMsg}</p></div>}
      {error && <div className="booking-error" style={{ marginBottom: "20px" }}>{error}</div>}

      <div className="admin-dashboard">
        <div className="admin-form-card">
          <h3>Live Trip Details</h3>
          <form onSubmit={handleUpdate} className="booking-form">
            <label>Driver&apos;s Name<input type="text" value={formData.driverName} onChange={(e) => setFormData({ ...formData, driverName: e.target.value })} placeholder="e.g. Kwame A." required /></label>
            <label>Bus/Car Number<input type="text" value={formData.busNumber} onChange={(e) => setFormData({ ...formData, busNumber: e.target.value })} placeholder="e.g. OTF-VIP-30" required /></label>
            <div className="admin-grid-2col">
              <label>Departure Time<input type="time" value={formData.departureTime} onChange={(e) => setFormData({ ...formData, departureTime: e.target.value })} required /></label>
              <label>Arrival Time<input type="time" value={formData.arrivalTime} onChange={(e) => setFormData({ ...formData, arrivalTime: e.target.value })} required /></label>
            </div>
            <button type="submit" className="payment-button" disabled={isUpdating}>
              {isUpdating ? "Updating System..." : "Broadcast Live Trip Update"}
            </button>
          </form>
        </div>

        <div className={`admin-preview-card ${isCurrentBusFull ? "admin-bus-full-card" : ""}`}>
          <h3>Fleet Management</h3>
          <p style={{ color: "#64748b", fontSize: "14px", marginBottom: "15px" }}>
            Current batch occupancy: <strong>{activeBookedCount} / 30 seats</strong> booked.
          </p>

          {isCurrentBusFull && (
            <div className="admin-bus-full-prompt" role="alert">
              <span className="admin-bus-full-dot" aria-hidden="true" />
              <div>
                <strong>Bus is full (30 / 30 seats booked)!</strong>
                <p>Dispatch the next batch now to open fresh seats for waiting passengers.</p>
              </div>
            </div>
          )}

          <div className="admin-fleet-row">
            <div className="bus-info admin-bus-info">
              <p><strong>Current Active Bus:</strong> {liveTrip?.busNumber || "OTF-VIP-30"}</p>
              <p style={{ marginTop: "15px", fontSize: "11px", color: "#94a3b8" }}>
                Last Updated: {liveTrip?.updatedAt ? new Date(liveTrip.updatedAt.toDate()).toLocaleString() : "Never"}
              </p>
            </div>
            <button
              type="button"
              onClick={handleNextBus}
              className={`${isCurrentBusFull ? "primary-button" : "secondary-button"} admin-dispatch-btn`}
              disabled={isUpdating}
            >
              {isCurrentBusFull ? "Dispatch Next Batch" : "Dispatch Next Bus"}
            </button>
          </div>
        </div>
      </div>

      {/* --- LUGGAGE TICKETS FROM PASSENGER SEAT BOOKINGS --- */}
      <div className="admin-section-card" style={{ marginBottom: "30px" }}>
        <div className="admin-section-head">
          <div>
            <h3>Luggage Tickets (Passenger Baggage)</h3>
            <p>
              Automatically generated per luggage bag selected during seat booking. Print and keep each passenger&apos;s luggage tickets ready for baggage drop-off and claim.
            </p>
          </div>
          <span className="admin-luggage-count-pill">
            {bookingsWithLuggage.reduce((sum, item) => sum + item.tags.length, 0)} Luggage Tags
          </span>
        </div>

        {bookingsWithLuggage.length === 0 ? (
          <div className="admin-empty-box">
            No passenger luggage tickets generated yet. When a passenger enters 1 or more luggage bags while booking a seat, their luggage tickets appear here for printing.
          </div>
        ) : (
          <div className="admin-luggage-bookings-list">
            {bookingsWithLuggage.map(({ booking, tags }) => (
              <div key={booking.id} className="admin-luggage-booking-card">
                <div className="admin-luggage-booking-top">
                  <div>
                    <strong>{booking.passengerName}</strong>
                    <span className="admin-luggage-sub">
                      {booking.phone} · {booking.route} · {booking.travelDate} · Seats: {(booking.seats || []).join(", ")}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="primary-button admin-print-luggage-btn"
                    onClick={() => setActiveLuggageModal({ tags, bookingSummary: booking })}
                  >
                    🖨 Print {tags.length} Luggage {tags.length === 1 ? "Ticket" : "Tickets"}
                  </button>
                </div>

                <div className="admin-luggage-chip-row">
                  {tags.map((bag, idx) => (
                    <span key={bag.tagCode || idx} className="admin-luggage-id-chip">
                      {bag.tagCode} ({bag.tagNumber || idx + 1}/{bag.totalBags || tags.length})
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="admin-section-card" style={{ marginBottom: "30px" }}>
        <h3>Manage Available Travel Dates</h3>
        <p style={{ color: "#64748b", fontSize: "14px", marginBottom: "20px" }}>
          Click any date on the calendar to <strong>select</strong> it, or click a highlighted date (or its chip below) to <strong>deselect</strong> it. Click <strong>Save Open Dates</strong> to publish changes.
        </p>

        <div className="admin-date-manager">
          <div className="admin-date-controls">
            <label>
              Select Route
              <select
                value={scheduleRouteId}
                onChange={(e) => setScheduleRouteId(e.target.value)}
                className="route-select"
              >
                {routesData.map((r) => {
                  const count = liveTrip?.availableDatesByRoute?.[r.id]?.length || 0;
                  return (
                    <option key={r.id} value={r.id}>
                      {r.name} ({count} date{count === 1 ? "" : "s"} open)
                    </option>
                  );
                })}
              </select>
            </label>

            <div className="admin-selected-dates-box">
              <div className="admin-selected-dates-header">
                <span>Selected Dates ({sortedSelectedYMDs.length})</span>
                {sortedSelectedYMDs.length > 0 && (
                  <button
                    type="button"
                    className="admin-clear-dates-btn"
                    onClick={handleClearRouteDates}
                  >
                    Clear All
                  </button>
                )}
              </div>

              {sortedSelectedYMDs.length === 0 ? (
                <p className="admin-no-dates-hint">
                  No dates selected for this route. Passengers will see &quot;No dates open yet&quot; until you select and save dates.
                </p>
              ) : (
                <div className="admin-date-chips">
                  {sortedSelectedYMDs.map((ymd) => (
                    <span key={ymd} className="admin-date-chip">
                      {ymd}
                      <button
                        type="button"
                        onClick={() => removeAdminDate(ymd)}
                        aria-label={`Deselect ${ymd}`}
                        title={`Deselect ${ymd}`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleSaveDates}
              className="primary-button"
              disabled={savingDates}
            >
              {savingDates ? "Saving Dates..." : "Save Open Dates"}
            </button>
          </div>

          <div className="admin-calendar-inline">
            <DatePicker
              selected={null}
              highlightDates={selectedDates}
              onChange={toggleAdminDate}
              minDate={new Date()}
              inline
            />
          </div>
        </div>
      </div>

      <div className="admin-section-card" style={{ marginBottom: "30px" }}>
        <h3>Generate Coordinator Link &amp; Track Referrals</h3>
        <p style={{ color: "#64748b", fontSize: "14px", marginBottom: "18px" }}>
          Create a referral link for a coordinator, copy it, and send it to them to share with their passengers.
        </p>

        <div className="coordinator-generator-card otf-coord-white-box" style={{ maxWidth: "100%", boxShadow: "none", marginBottom: "24px" }}>
          <label className="otf-coord-field-label">
            <span>Coordinator Name or Code</span>
            <div className="otf-coord-input-wrap">
              <input
                type="text"
                className="otf-coord-white-input"
                placeholder="e.g. kwame-mensah or coord01"
                value={coordNameInput}
                onChange={(e) => {
                  setCoordNameInput(e.target.value);
                  setCopiedCoordLink(false);
                }}
              />
              {coordNameInput && (
                <button
                  type="button"
                  className="otf-coord-clear-btn"
                  aria-label="Clear coordinator input"
                  onClick={() => {
                    setCoordNameInput("");
                    setCopiedCoordLink(false);
                  }}
                >
                  ✕
                </button>
              )}
            </div>
          </label>

          <div className="otf-coord-presets">
            <span className="otf-coord-presets-title">Quick codes:</span>
            {["coord-01", "coord-02", "knust-rep", "kumasi-lead"].map((preset) => (
              <button
                key={preset}
                type="button"
                className={`otf-coord-preset-chip ${cleanCoordCode === preset ? "is-selected" : ""}`}
                onClick={() => {
                  setCoordNameInput(preset);
                  setCopiedCoordLink(false);
                }}
              >
                {preset}
              </button>
            ))}
          </div>

          {cleanCoordCode && (
            <div className="coordinator-link-output">
              <span className="coordinator-code-badge">
                Coordinator Code: <strong>{cleanCoordCode}</strong>
              </span>
              <div className="coordinator-url-row">
                <input type="text" readOnly value={generatedCoordLink} />
                <button type="button" className="primary-button" onClick={handleCopyCoordLink}>
                  {copiedCoordLink ? "✓ Copied!" : "Copy Link"}
                </button>
              </div>
              <small>
                Send this link to <strong>{cleanCoordCode}</strong>. Sign-ups and paid bookings made through it will appear in the table below.
              </small>
            </div>
          )}
        </div>

        {coordinatorStats.length > 0 && (
          <div className="admin-coord-summary-grid">
            {coordinatorStats.map((stat) => (
              <div key={stat.code} className="admin-coord-stat-card">
                <div className="admin-coord-stat-top">
                  <span className="admin-coord-badge">{stat.code}</span>
                  <strong>GH₵{stat.paidRevenue.toFixed(2)}</strong>
                </div>
                <div className="admin-coord-stat-meta">
                  <span>Sign-ups: <strong>{stat.signups}</strong></span>
                  <span>Bookings: <strong>{stat.totalBookings}</strong></span>
                  <span style={{ color: "#166534" }}>Paid Trips: <strong>{stat.paidBookings}</strong></span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="admin-table-wrap">
          <table className="admin-data-table">
            <thead>
              <tr>
                <th>Coordinator Link</th>
                <th>Passenger</th>
                <th>Route &amp; Date</th>
                <th>Seats</th>
                <th>Amount</th>
                <th>Payment Status</th>
              </tr>
            </thead>
            <tbody>
              {referredBookings.length === 0 ? (
                <tr>
                  <td colSpan="6" className="admin-empty-note">
                    No bookings made via coordinator referral links yet.
                  </td>
                </tr>
              ) : (
                referredBookings.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <span className="admin-coord-badge">{b.referredBy}</span>
                    </td>
                    <td>
                      <strong>{b.passengerName}</strong>
                      <br />
                      <small style={{ color: "#64748b" }}>{b.phone}</small>
                    </td>
                    <td>
                      {b.route}
                      <br />
                      <small style={{ color: "#64748b" }}>{b.travelDate}</small>
                    </td>
                    <td>{(b.seats || []).join(", ")}</td>
                    <td><strong>GH₵{Number(b.totalPrice || 0).toFixed(2)}</strong></td>
                    <td>
                      <span
                        style={{
                          display: "inline-block",
                          padding: "4px 10px",
                          borderRadius: "999px",
                          fontSize: "12px",
                          fontWeight: "700",
                          background: b.paymentStatus === "paid" ? "#dcfce7" : "#fef3c7",
                          color: b.paymentStatus === "paid" ? "#166534" : "#92400e",
                        }}
                      >
                        {b.paymentStatus === "paid" ? "PAID VIA LINK" : "RESERVED / UNPAID"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="admin-section-card">
        <h3>Freight Bookings Management</h3>
        <p style={{ color: "#64748b", fontSize: "14px", marginBottom: "20px" }}>
          Update freight statuses or remove completed items from Admin (customers still see them for 30 days).
        </p>

        <div className="admin-table-wrap">
          <table className="admin-data-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Date</th>
                <th>Sender</th>
                <th>Recipient</th>
                <th>Destination</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status &amp; Action</th>
              </tr>
            </thead>
            <tbody>
              {freightBookings.length === 0 ? (
                <tr><td colSpan="8" className="admin-empty-note">No freight bookings yet.</td></tr>
              ) : (
                freightBookings.map((fb) => (
                  <tr key={fb.id}>
                    <td><strong>{fb.reference}</strong></td>
                    <td>{new Date(fb.createdAt?.toDate() || Date.now()).toLocaleDateString()}</td>
                    <td>{fb.senderName}<br /><small style={{ color: "#64748b" }}>{fb.senderPhone}</small></td>
                    <td>{fb.recipientName}<br /><small style={{ color: "#64748b" }}>{fb.recipientPhone}</small></td>
                    <td>{fb.destination}<br /><small style={{ color: "#0ea5e9" }}>{fb.assignedBus}</small></td>
                    <td>
                      <ul style={{ margin: 0, paddingLeft: "16px", fontSize: "12px" }}>
                        {fb.items.map((i, idx) => <li key={idx}>{i.quantity}x {i.name}</li>)}
                      </ul>
                    </td>
                    <td><strong>GH₵{fb.totalPrice.toFixed(2)}</strong></td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <select
                          className="admin-inline-select"
                          value={fb.status}
                          onChange={(e) => handleFreightStatusChange(fb.id, e.target.value)}
                          disabled={updatingFreightId === fb.id}
                          style={{
                            padding: "6px 10px",
                            fontSize: "12px",
                            borderRadius: "6px",
                            border: "1px solid #cbd5e1",
                            background: fb.status === "Delivered" ? "#dcfce7" : fb.status === "In Transit" ? "#fef3c7" : "#f1f5f9",
                            color: fb.status === "Delivered" ? "#166534" : fb.status === "In Transit" ? "#92400e" : "#334155",
                            fontWeight: "600",
                            cursor: "pointer",
                          }}
                        >
                          <option value="Pending Drop-off">Pending Drop-off</option>
                          <option value="Received at Terminal">Received at Terminal</option>
                          <option value="In Transit">In Transit</option>
                          <option value="Arrived at Destination">Arrived at Destination</option>
                          <option value="Delivered">Delivered</option>
                        </select>
                        <button
                          type="button"
                          className="admin-remove-freight-btn"
                          disabled={updatingFreightId === fb.id}
                          onClick={() => handleRemoveFreightFromAdmin(fb.id)}
                          title="Remove from Admin portal (keeps for customer for 30 days)"
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {activeLuggageModal && (
        <LuggageTicketsModal
          tags={activeLuggageModal.tags}
          bookingSummary={activeLuggageModal.bookingSummary}
          onClose={() => setActiveLuggageModal(null)}
        />
      )}
    </main>
  );
};

// --- MAIN APP COMPONENT ---
function App() {
  const [user, setUser] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [liveTrip, setLiveTrip] = useState(null);
  const [coordinatorRef, setCoordinatorRef] = useState("");

  const [selectedRoute, setSelectedRoute] = useState(routesData[0]);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [bookedSeats, setBookedSeats] = useState([]);
  const [seatPromptNotice, setSeatPromptNotice] = useState(false);
  const [showTicket, setShowTicket] = useState(false);
  const [ticketData, setTicketData] = useState(null);
  const [bookingError, setBookingError] = useState("");
  const [isBooking, setIsBooking] = useState(false);
  const [ticketId, setTicketId] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [discount, setDiscount] = useState(0);
  const [promoMessage, setPromoMessage] = useState("");
  const [formData, setFormData] = useState({ fullName: "", phone: "", travelDate: "" });
  const [wantsSnack, setWantsSnack] = useState(true);
  const [luggageCount, setLuggageCount] = useState(0);

  const [paymentOption, setPaymentOption] = useState("pay_now");
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const ref = params.get("ref");
    if (ref) {
      setCoordinatorRef(normalizeRefCode(ref));
      localStorage.setItem("otf_ref", normalizeRefCode(ref));
    } else {
      const storedRef = localStorage.getItem("otf_ref");
      if (storedRef) setCoordinatorRef(storedRef);
    }
  }, [location]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const userSnap = await getDoc(doc(db, "users", currentUser.uid));
          const savedRef = userSnap.exists() ? userSnap.data().referredBy : null;
          if (savedRef) {
            setCoordinatorRef((prev) => prev || normalizeRefCode(savedRef));
          }
        } catch {
          // Ignore profile fetch errors
        }
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const unsubscribe = onSnapshot(doc(db, "system_settings", "live_trip"), (docSnap) => {
      if (docSnap.exists()) setLiveTrip(docSnap.data());
    });
    return unsubscribe;
  }, []);

  const availableDatesForRoute = useMemo(() => {
    if (!liveTrip || !liveTrip.availableDatesByRoute) return [];
    return liveTrip.availableDatesByRoute[selectedRoute.id] || [];
  }, [liveTrip, selectedRoute.id]);

  const tripId = useMemo(() => {
    if (!formData.travelDate) return null;
    const busIdentifier = liveTrip?.busNumber || "default-bus";
    return `${selectedRoute.destination.toLowerCase()}-${formData.travelDate}-${busIdentifier}`;
  }, [selectedRoute.destination, formData.travelDate, liveTrip?.busNumber]);

  useEffect(() => {
    if (!tripId) {
      setBookedSeats([]);
      return undefined;
    }
    const tripReference = doc(db, "trips", tripId);
    const unsubscribe = onSnapshot(
      tripReference,
      (snapshot) => {
        if (snapshot.exists()) setBookedSeats(snapshot.data().bookedSeats || []);
        else setBookedSeats([]);
      },
      () => setBookingError("Unable to load seat availability.")
    );
    return unsubscribe;
  }, [tripId]);

  const basePrice = selectedSeats.length * selectedRoute.price;
  const totalPrice = basePrice - basePrice * discount;

  const applyPromo = () => {
    if (promoCode === "OTF2026") {
      setDiscount(0.15);
      setPromoMessage("15% discount applied successfully!");
    } else if (promoCode === "STUDENT10") {
      setDiscount(0.10);
      setPromoMessage("Student discount of 10% applied!");
    } else {
      setDiscount(0);
      setPromoMessage("Invalid or expired promo code.");
    }
  };

  function chooseSeat(seatNumber) {
    if (!formData.travelDate) {
      setSeatPromptNotice(true);
      return;
    }
    if (bookedSeats.includes(seatNumber)) return;
    setBookingError("");
    setSeatPromptNotice(false);
    if (selectedSeats.includes(seatNumber)) {
      setSelectedSeats(selectedSeats.filter((seat) => seat !== seatNumber));
    } else {
      setSelectedSeats([...selectedSeats, seatNumber]);
    }
  }

  function handleInputChange(event) {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (name === "travelDate") {
      setSelectedSeats([]);
      setBookingError("");
      if (value) setSeatPromptNotice(false);
    }
  }

  async function generateTicket(event) {
    event.preventDefault();
    setBookingError("");
    if (!formData.fullName || !formData.phone || !formData.travelDate || selectedSeats.length === 0) {
      if (!formData.travelDate) setSeatPromptNotice(true);
      setBookingError("Enter your details, choose a travel date, and select at least one seat.");
      return;
    }

    setIsBooking(true);
    if (paymentOption === "pay_now") setIsProcessingPayment(true);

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
            travelDate: formData.travelDate,
            bookedSeats: [...existingSeats, ...selectedSeats],
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      });

      const activeBusNo = liveTrip?.busNumber || "OTF-VIP-30";
      const bookingReference = await addDoc(collection(db, "bookings"), {
        userId: user ? user.uid : null,
        passengerName: formData.fullName,
        phone: formData.phone,
        route: selectedRoute.name,
        destination: selectedRoute.destination,
        travelDate: formData.travelDate,
        busNumber: activeBusNo,
        seats: selectedSeats,
        totalPrice: totalPrice,
        promoApplied: promoCode || null,
        snackOption: wantsSnack,
        luggageCount: luggageCount,
        luggageTags: [],
        referredBy: coordinatorRef || null,
        paymentMethod: paymentOption,
        paymentStatus: "unpaid",
        createdAt: serverTimestamp(),
      });

      const shortCode = bookingReference.id.slice(-6).toUpperCase();
      setTicketId(shortCode);

      const generatedTags = buildLuggageTags({
        shortCode,
        count: luggageCount,
        passengerName: formData.fullName,
        phone: formData.phone,
        route: selectedRoute.name,
        destination: selectedRoute.destination,
        travelDate: formData.travelDate,
        busNumber: activeBusNo,
        seats: selectedSeats,
      });

      if (generatedTags.length > 0) {
        await updateDoc(doc(db, "bookings", bookingReference.id), {
          luggageTags: generatedTags,
        }).catch(() => {});
      }

      if (paymentOption === "pay_now") {
        openPaystackCheckout({
          email: user?.email || "passenger@oasestransit.org",
          amountGHS: totalPrice,
          reference: `OTF-${shortCode}-${Date.now()}`,
          metadata: {
            bookingId: bookingReference.id,
            passengerName: formData.fullName,
            phone: formData.phone,
            route: selectedRoute.name,
          },
          onSuccess: async (response) => {
            try {
              await updateDoc(doc(db, "bookings", bookingReference.id), {
                paymentStatus: "paid",
                paystackReference: response.reference,
                paidAt: serverTimestamp(),
              });
            } catch {
              // Ticket still displays paid locally
            }
            setTicketData({ paymentStatus: "paid", luggageTags: generatedTags });
            setShowTicket(true);
            setIsBooking(false);
            setIsProcessingPayment(false);
          },
          onClose: () => {
            setTicketData({ paymentStatus: "unpaid", luggageTags: generatedTags });
            setShowTicket(true);
            setIsBooking(false);
            setIsProcessingPayment(false);
          },
        });
        return;
      }

      setTicketData({ paymentStatus: "unpaid", luggageTags: generatedTags });
      setShowTicket(true);
      setIsBooking(false);
      setIsProcessingPayment(false);
    } catch (error) {
      setBookingError(error.message || "Booking failed. Please try again.");
      setSelectedSeats([]);
      setIsBooking(false);
      setIsProcessingPayment(false);
    }
  }

  function handleViewOldTicket(booking) {
    setFormData({ fullName: booking.passengerName, phone: booking.phone, travelDate: booking.travelDate });
    setSelectedSeats(booking.seats);
    const route = routesData.find((r) => r.name === booking.route) || routesData[0];
    setSelectedRoute(route);
    setTicketId(booking.id.slice(-6).toUpperCase());
    setWantsSnack(booking.snackOption !== false);
    setTicketData(booking);
    setShowTicket(true);
  }

  function resetBooking() {
    setShowTicket(false);
    setSelectedSeats([]);
    setSeatPromptNotice(false);
    setTicketId("");
    setTicketData(null);
    setFormData({ fullName: "", phone: "", travelDate: "" });
    setPromoCode("");
    setDiscount(0);
    setPromoMessage("");
    setWantsSnack(true);
    setLuggageCount(0);
  }

  return (
    <div className="app">
      <Navbar user={user} onLoginClick={() => setShowAuthModal(true)} onLogout={() => signOut(auth)} />
      {showAuthModal && <AuthModal onClose={() => setShowAuthModal(false)} coordinatorRef={coordinatorRef} />}

      <Routes>
        <Route path="/" element={<HomePage setSelectedRoute={setSelectedRoute} liveTrip={liveTrip} />} />
        <Route path="/routes" element={<RoutesPage selectedRoute={selectedRoute} setSelectedRoute={setSelectedRoute} />} />
        <Route path="/freight" element={<FreightPage user={user} liveTrip={liveTrip} />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/faq" element={<FAQPage />} />
        <Route path="/feedback" element={<FeedbackPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/refund" element={<RefundPage />} />
        <Route
          path="/book"
          element={
            <BookingPage
              selectedRoute={selectedRoute}
              setSelectedRoute={setSelectedRoute}
              selectedSeats={selectedSeats}
              bookedSeats={bookedSeats}
              chooseSeat={chooseSeat}
              formData={formData}
              handleInputChange={handleInputChange}
              generateTicket={generateTicket}
              bookingError={bookingError}
              isBooking={isBooking}
              totalPrice={totalPrice}
              user={user}
              onLoginClick={() => setShowAuthModal(true)}
              promoCode={promoCode}
              setPromoCode={setPromoCode}
              applyPromo={applyPromo}
              promoMessage={promoMessage}
              discount={discount}
              wantsSnack={wantsSnack}
              setWantsSnack={setWantsSnack}
              luggageCount={luggageCount}
              setLuggageCount={setLuggageCount}
              coordinatorRef={coordinatorRef}
              liveTrip={liveTrip}
              availableDatesForRoute={availableDatesForRoute}
              paymentOption={paymentOption}
              setPaymentOption={setPaymentOption}
              isProcessingPayment={isProcessingPayment}
              seatPromptNotice={seatPromptNotice}
              setSeatPromptNotice={setSeatPromptNotice}
            />
          }
        />
        <Route path="/my-bookings" element={<MyBookingsPage user={user} onLoginClick={() => setShowAuthModal(true)} onViewTicket={handleViewOldTicket} />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/dashboard" element={<DashboardPage selectedRoute={selectedRoute} bookedSeats={bookedSeats} liveTrip={liveTrip} />} />
        <Route path="/admin" element={<AdminPage user={user} onLoginClick={() => setShowAuthModal(true)} liveTrip={liveTrip} />} />
      </Routes>

      <footer>
        <div className="footer-top">
          <div className="logo footer-logo"><LogoIcon /><div><strong>OTF</strong><span>Oases Transit &amp; Freight</span></div></div>
          <p>Elevating student travel &amp; logistics since 2026.</p>
        </div>
        <div className="footer-links">
          <Link to="/about">About Us</Link>
          <Link to="/faq">FAQ</Link>
          <Link to="/feedback">Customer Feedback</Link>
          <Link to="/terms">Terms of Service</Link>
          <Link to="/refund">Refund Policy</Link>
          <Link to="/contact">Contact Us</Link>
        </div>
        <span className="footer-copy">© 2026 Oases Transit &amp; Freight Services (OTF)</span>
      </footer>

      {showTicket && (
        <div className="ticket-overlay boarding-print-overlay">
          <div className="ticket-modal-wrapper">
            <div className="tickets-print-area">
              {Array.from(new Set(selectedSeats)).sort((a, b) => a - b).map((seat) => (
                <div key={seat} className="ticket-landscape-viewport">
                  <div className="boarding-pass physical-ticket otf-landscape-ticket">
                    <button type="button" className="close-ticket no-print" onClick={resetBooking}>×</button>
                    <div className="ticket-left-col">
                      <div className="vertical-barcode">
                        {Array.from({ length: 45 }, (_, i) => <i key={i}></i>)}
                      </div>
                    </div>
                    <div className="ticket-right-col">
                      <div className="ticket-header-row">
                        <div className="boarding-title">BOARDING PASS</div>
                        <div className="ticket-brand">
                          <div className="ticket-logo">O</div>
                          <div><strong>OTF</strong><span>OASES TRANSIT &amp; FREIGHT</span></div>
                        </div>
                        <div className="star-alliance">PREMIUM VIP SERVICE</div>
                      </div>
                      <div className="ticket-booking-code">
                        <span>BOOKING CODE</span>
                        <strong>OTF-{ticketId}-{seat}</strong>
                        <span className="passenger-name">PASSENGER: {formData.fullName.toUpperCase()}</span>
                      </div>
                      <div className="ticket-table">
                        <div className="table-header">
                          <span>VIP BUS</span><span>BOARDING</span><span>DEPARTURE</span><span>ARRIVAL</span><span>SEAT</span><span>CLASS</span><span>GATE</span><span>TERMINAL</span>
                        </div>
                        <div className="table-row main-row">
                          <span>{liveTrip?.busNumber || "OTF-VIP-30"}</span>
                          <span>{selectedRoute.time}</span>
                          <span>{formatTicketDate(formData.travelDate)}<br /><small>KSI KUMASI</small></span>
                          <span>{formatTicketDate(formData.travelDate)}<br /><small>{selectedRoute.destination.substring(0, 3).toUpperCase()} {selectedRoute.destination.toUpperCase()}</small></span>
                          <span className="highlight-seat">{seat}</span>
                          <span>Y<br /><small>ECONOMY</small></span>
                          <span>PARADE<br /><small>GROUNDS</small></span>
                          <span>MAIN</span>
                        </div>
                        <div className="table-row sub-row">
                          <span>OTF-921</span>
                          <span>07:40</span>
                          <span>{formatTicketDate(formData.travelDate)}<br /><small>KSI KUMASI</small></span>
                          <span>{formatTicketDate(formData.travelDate)}<br /><small>{selectedRoute.destination.substring(0, 3).toUpperCase()} {selectedRoute.destination.toUpperCase()}</small></span>
                          <span className="highlight-seat">{seat}</span>
                          <span>Y<br /><small>ECONOMY</small></span>
                          <span>PARADE<br /><small>GROUNDS</small></span>
                          <span>MAIN</span>
                        </div>
                      </div>
                      <div className="ticket-stamp">
                        <div className="stamp-inner">
                          <span>OASES TRANSIT</span>
                          <strong>APPROVED</strong>
                          <span>{formatTicketDate(formData.travelDate)}</span>
                        </div>
                      </div>
                      <div
                        style={{
                          position: "absolute",
                          bottom: "60px",
                          right: "40px",
                          fontSize: "12px",
                          fontWeight: "bold",
                          color: ticketData?.paymentStatus === "paid" ? "#10b981" : "#ef4444",
                        }}
                      >
                        {ticketData?.paymentStatus === "paid" ? "✅ PAID" : "❌ PAY LATER / UNPAID"}
                      </div>
                      <div
                        style={{
                          position: "absolute",
                          bottom: "45px",
                          left: "35px",
                          fontSize: "10px",
                          fontWeight: "bold",
                          color: wantsSnack ? "#0ea5e9" : "#94a3b8",
                        }}
                      >
                        {wantsSnack ? "🍱 SNACK INCLUDED" : "NO SNACK"}
                      </div>
                      <div className="ticket-footer">
                        <div className="footer-left">
                          <span>ELECTRONIC TKT <strong>{ticketId}</strong></span>
                          <span>AGENT CODE: A05/MPM</span>
                        </div>
                        <div className="footer-right">
                          <span>BAG PCS/WT: {String(luggageCount || (ticketData?.luggageTags?.length || 0)).padStart(2, "0")}/037</span>
                        </div>
                      </div>
                      <div className="ticket-warning">
                        BOARDING GATE WILL BE CLOSED 15 MINUTES BEFORE DEPARTURE TIME.
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="ticket-actions no-print">
              <button type="button" className="download-ticket-button" onClick={() => window.print()}>Print / Save Ticket</button>
              <button type="button" className="done-ticket-button" onClick={resetBooking}>Done</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;