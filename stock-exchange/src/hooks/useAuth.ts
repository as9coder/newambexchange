import { useState, useEffect } from 'react'
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from 'firebase/auth'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { auth, db } from '../lib/firebase'
import type { User } from '../types'

async function fetchProfile(userId: string, email?: string | null): Promise<User | null> {
  const snap = await getDoc(doc(db, 'profiles', userId))
  if (!snap.exists()) return null
  const data = snap.data()
  const isAdmin = data.isAdmin === true || email === 'admin@admin.com'
  return {
    id: userId,
    email: data.email,
    password: '',
    balance: data.balance ?? 100,
    holdings: (data.holdings as Record<string, number>) || {},
    createdAt: data.createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
    isAdmin,
  }
}

async function createProfile(user: FirebaseUser) {
  await setDoc(
    doc(db, 'profiles', user.uid),
    {
      email: user.email,
      balance: 100,
      holdings: {},
      isAdmin: false,
      createdAt: serverTimestamp(),
    },
    { merge: true }
  )
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        let profile = await fetchProfile(firebaseUser.uid, firebaseUser.email)
        if (!profile) {
          await createProfile(firebaseUser)
          profile = await fetchProfile(firebaseUser.uid, firebaseUser.email)
        }
        setUser(profile)
      } else {
        setUser(null)
      }
      setLoading(false)
    })
    return () => unsub()
  }, [])

  const signUp = async (email: string, password: string) => {
    const { user: firebaseUser } = await createUserWithEmailAndPassword(auth, email, password)
    if (firebaseUser) {
      await createProfile(firebaseUser)
      const profile = await fetchProfile(firebaseUser.uid, firebaseUser.email)
      setUser(profile)
    }
  }

  const signIn = async (email: string, password: string) => {
    const { user: firebaseUser } = await signInWithEmailAndPassword(auth, email, password)
    if (firebaseUser) {
      const profile = await fetchProfile(firebaseUser.uid, firebaseUser.email)
      setUser(profile)
    }
  }

  const signOut = async () => {
    await firebaseSignOut(auth)
    setUser(null)
  }

  return { user, loading, signUp, signIn, signOut }
}
