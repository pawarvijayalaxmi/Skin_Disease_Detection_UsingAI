// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyC3Kr85YotCx-GjkJEfcgEM7ORoCBLI_No",
  authDomain: "skin-disease-f3858.firebaseapp.com",
  databaseURL: "https://skin-disease-f3858-default-rtdb.firebaseio.com",
  projectId: "skin-disease-f3858",
  storageBucket: "skin-disease-f3858.firebasestorage.app",
  messagingSenderId: "52221688743",
  appId: "1:52221688743:web:b528c82c1cc09e3d421482"
};

// Initialize Firebase asynchronously
let firebaseApp, firebaseAuth, firebaseDatabase;
let firebaseAuthMethods, firebaseDatabaseMethods;

// Load Firebase modules dynamically
async function initializeFirebase() {
  try {
    // Import Firebase modules
    const { initializeApp } = await import("https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js");
    const { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged } = await import("https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js");
    const { getDatabase, ref, set, get, push, update, remove, query, orderByChild, equalTo, limitToLast, startAt, endAt, onValue } = await import("https://www.gstatic.com/firebasejs/12.4.0/firebase-database.js");

    // Initialize Firebase
    firebaseApp = initializeApp(firebaseConfig);
    firebaseAuth = getAuth(firebaseApp);
    firebaseDatabase = getDatabase(firebaseApp);

    // Set up methods
    firebaseAuthMethods = {
      signInWithEmailAndPassword,
      createUserWithEmailAndPassword,
      signOut,
      onAuthStateChanged
    };

    firebaseDatabaseMethods = {
      ref,
      set,
      get,
      push,
      update,
      remove,
      query,
      orderByChild,
      equalTo,
      limitToLast,
      startAt,
      endAt,
      onValue
    };

    // Export for use in other files
    window.firebaseAuth = firebaseAuth;
    window.firebaseDatabase = firebaseDatabase;
    window.firebaseAuthMethods = firebaseAuthMethods;
    window.firebaseDatabaseMethods = firebaseDatabaseMethods;

    console.log("Firebase initialized successfully");
    
    // Dispatch custom event to notify other scripts that Firebase is ready
    window.dispatchEvent(new CustomEvent('firebaseReady'));
    
  } catch (error) {
    console.error("Error initializing Firebase:", error);
  }
}

// Initialize Firebase when the script loads
initializeFirebase();


