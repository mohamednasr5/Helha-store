/**
 * Firebase Configuration for Helha (حِلها) Store
 * ------------------------------------------------
 * Public client config for the Realtime Database. Security is enforced by
 * database.rules.json (public read of products, admin-only writes), not by
 * hiding this config.
 *
 * NOTE: Demo products were removed. The storefront loads only real products
 * from the database; when none exist it shows an honest empty state.
 */

const firebaseConfig = {
  apiKey: "AIzaSyCIXBok0UcPXB6KF8jdHAZroEcVr-8Ztjs",
  authDomain: "hani-b15d1.firebaseapp.com",
  databaseURL: "https://hani-b15d1-default-rtdb.firebaseio.com",
  projectId: "hani-b15d1",
  storageBucket: "hani-b15d1.firebasestorage.app",
  messagingSenderId: "442361130664",
  appId: "1:442361130664:web:1015043645205e6cf4dc9d",
  measurementId: "G-239EH33MVY"
};

// Initialize Firebase if loaded
let db = null;
let auth = null;
let isFirebaseConnected = false;

try {
  if (typeof firebase !== "undefined") {
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    db = firebase.database();
    if (typeof firebase.auth === "function") {
      auth = firebase.auth();
    }
    isFirebaseConnected = true;
    console.log("✅ Firebase connected successfully.");
  } else {
    console.warn("⚠️ Firebase SDK not loaded yet.");
  }
} catch (error) {
  console.error("❌ Firebase initialization error:", error);
}
