import { initializeApp } from 'firebase/app'
import { getFirestore, doc, setDoc, serverTimestamp } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: 'AIzaSyDZUzzYCw70MrPyWe_LWYNG0ybALrYoK9c',
  authDomain: 'newambexchange.firebaseapp.com',
  projectId: 'newambexchange',
  storageBucket: 'newambexchange.firebasestorage.app',
  messagingSenderId: '260714993004',
  appId: '1:260714993004:web:26b2d392820d986a300f49',
}

const app = initializeApp(firebaseConfig)
const db = getFirestore(app)

const ADMIN_UID = 'OOqJBXPSXnfG7xBBNrpbU7eMGVt2'

async function setupAdminProfile() {
  await setDoc(doc(db, 'profiles', ADMIN_UID), {
    email: 'admin@admin.com',
    balance: 1000000,
    holdings: {},
    isAdmin: true,
    createdAt: serverTimestamp(),
  }, { merge: true })
  
  console.log('Admin profile created/updated successfully')
  console.log('UID:', ADMIN_UID)
  console.log('Email: admin@admin.com')
  console.log('Password: adminadmin123')
  process.exit(0)
}

setupAdminProfile().catch((err) => {
  console.error(err)
  process.exit(1)
})
