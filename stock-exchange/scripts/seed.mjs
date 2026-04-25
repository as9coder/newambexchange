import { initializeApp } from 'firebase/app'
import { getFirestore, collection, doc, setDoc } from 'firebase/firestore'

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

const stocks = [
  {
    symbol: 'COAL',
    name: 'Coalie Industries',
    ipoed: true,
    sharesOutstanding: 100000000,
    sharesFloat: 20000000,
    ipoPrice: 1.00,
    prevDayClose: 2.11,
    currentPrice: 3.50,
    change: 1.39,
    changePercent: 65.88,
    marketCap: '$350.0M',
    volume: '124.0K',
    volatility: 0.04,
  },
  {
    symbol: 'SWEET',
    name: 'SweetAk Limited',
    ipoed: false,
    sharesOutstanding: 0,
    sharesFloat: 0,
    ipoPrice: 0,
    prevDayClose: 0,
    currentPrice: 0,
    change: 0,
    changePercent: 0,
    marketCap: '—',
    volume: '—',
    volatility: 0,
  },
  {
    symbol: 'MIBE',
    name: 'Mineberry Corps',
    ipoed: false,
    sharesOutstanding: 0,
    sharesFloat: 0,
    ipoPrice: 0,
    prevDayClose: 0,
    currentPrice: 0,
    change: 0,
    changePercent: 0,
    marketCap: '—',
    volume: '—',
    volatility: 0,
  },
  {
    symbol: 'PICK',
    name: 'Pickaxe Mining',
    ipoed: false,
    sharesOutstanding: 0,
    sharesFloat: 0,
    ipoPrice: 0,
    prevDayClose: 0,
    currentPrice: 0,
    change: 0,
    changePercent: 0,
    marketCap: '—',
    volume: '—',
    volatility: 0,
  },
]

async function seed() {
  for (const stock of stocks) {
    await setDoc(doc(collection(db, 'stocks'), stock.symbol), stock)
    console.log(`Seeded ${stock.symbol}`)
  }
  console.log('Done!')
  process.exit(0)
}

seed().catch((err) => {
  console.error(err)
  process.exit(1)
})
