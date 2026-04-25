import { initializeApp } from 'firebase/app'
import { getFirestore, doc, updateDoc } from 'firebase/firestore'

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

async function updateNames() {
  await updateDoc(doc(db, 'stocks', 'SWEET'), { name: 'SweetAk Limited' })
  console.log('Updated SWEET -> SweetAk Limited')
  
  await updateDoc(doc(db, 'stocks', 'MIBE'), { name: 'Mineberry Corps' })
  console.log('Updated MIBE -> Mineberry Corps')
  
  console.log('Done!')
  process.exit(0)
}

updateNames().catch((err) => {
  console.error(err)
  process.exit(1)
})
