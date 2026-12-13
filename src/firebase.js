
import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyAlc3D48BvOdpioNNJB2uNKcmjeWgflwMk",
  authDomain: "logorush-cf9e0.firebaseapp.com",
  projectId: "logorush-cf9e0",
  storageBucket: "logorush-cf9e0.firebasestorage.app",
  databaseURL: "https://logorush-cf9e0-default-rtdb.asia-southeast1.firebasedatabase.app",
  messagingSenderId: "656359326715",
  appId: "1:656359326715:web:d4a7ce0e55b15c37ae015e"
};

const app = initializeApp(firebaseConfig);

export const database = getDatabase(app);
console.log("Firebase connected: - firebase.js:18", database);