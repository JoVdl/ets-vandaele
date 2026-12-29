import { initializeApp } from 'firebase/app';
import { initializeFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyDt4gTL-KqWyBPC2777wH4s-t6cAmGoEwY",
  authDomain: "ets-vandaele.firebaseapp.com",
  projectId: "ets-vandaele",
  storageBucket: "ets-vandaele.firebasestorage.app",
  messagingSenderId: "1027752944412",
  appId: "1:1027752944412:web:8242cf5452db79bac810d9",
};

export const app = initializeApp(firebaseConfig);
// Empty optional fields (undefined) are dropped instead of making the whole write fail
export const db = initializeFirestore(app, { ignoreUndefinedProperties: true });
// Test builds only (VITE_EMULATOR=1): local database, never the real one
if (import.meta.env.VITE_EMULATOR) connectFirestoreEmulator(db, '127.0.0.1', 8080);
export const storage = getStorage(app);
