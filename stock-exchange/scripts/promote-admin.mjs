import { initializeApp } from 'firebase/app'
import { getFirestore, collection, getDocs, query, where, doc, updateDoc } from 'firebase/firestore'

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

async function promoteAdmin() {
  const q = query(collection(db, 'profiles'), where('email', '==', 'admin@admin.com'))
  const snap = await getDocs(q)
  
  if (snap.empty) {
    console.log('No profile found for admin@admin.com')
    console.log('Please sign up with email: admin@admin.com and password: adminadmin123 first, then run this script again.')
    process.exit(1)
  }
  
  for (const d of snap.docs) {
    await updateDoc(doc(db, 'profiles', d.id), { isAdmin: true })
    console.log(`Promoted ${d.data().email} (${d.id}) to admin`)
  }
  
  console.log('Done!')
  process.exit(0)
}

promoteAdmin().catch((err) => {
  console.error(err)
  process.exit(1)
})
