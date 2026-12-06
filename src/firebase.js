import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getFunctions } from "firebase/functions"; // ADDED THIS

const firebaseConfig = {
  apiKey: "AIzaSyDYg3s5Co7Nn-woZMtDyNXQbRL12V8MER0",
  authDomain: "oasis-transport-6d791.firebaseapp.com",
  projectId: "oasis-transport-6d791",
  storageBucket: "oasis-transport-6d791.firebasestorage.app",
  messagingSenderId: "575103418371",
  appId: "1:575103418371:web:3352a054c3cc9c1a048e36",
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
export const functions = getFunctions(app); // ADDED THIS