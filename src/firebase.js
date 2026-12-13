
import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";
import {
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
} from "firebase/auth";

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAlc3D48BvOdpioNNJB2uNKcmjeWgflwMk",
  authDomain: "logorush-cf9e0.firebaseapp.com",
  databaseURL: "https://logorush-cf9e0-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "logorush-cf9e0",
  storageBucket: "logorush-cf9e0.firebasestorage.app",
  messagingSenderId: "656359326715",
  appId: "1:656359326715:web:d4a7ce0e55b15c37ae015e",
  measurementId: "G-9L06CBYY7Q"
};

const app = initializeApp(firebaseConfig);

export const database = getDatabase(app);
export const auth = getAuth(app);

export const authReady = new Promise((resolve, reject) => {
  const unsubscribe = onAuthStateChanged(
    auth,
    async (user) => {
      unsubscribe();

      if (user) {
        resolve(user);
        return;
      }

      try {
        const credential = await signInAnonymously(auth);
        resolve(credential.user);
      } catch (error) {
        reject(error);
      }
    },
    reject
  );
});
