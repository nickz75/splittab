import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'
import { calculateSettlements } from './settleDebts'
import { Plus, Trash2, Users, ArrowRight, LogOut, Share2, Check } from 'lucide-react'

export default function App() {
  const [session, setSession] = useState(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [loading, setLoading] = useState(false)

  const [trips, setTrips] = useState([])
  const [activeTrip, setActiveTrip] = useState(null)
  const [expenses, setExpenses] = useState([])
  const [copied, setCopied] = useState(false)

  const [newTripName, setNewTripName] = useState('')
  const [newMembers, setNewMembers] = useState('')

  const [desc, setDesc] = useState('')
  const [amount, setAmount] = useState('')
  const [paidBy, setPaidBy] = useState('')
  const [splitBetween, setSplitBetween] = useState([])

  const params = new URLSearchParams(window.location.search)
  const sharedTripId = params.get('tripId')

  useEffect(() => {
    if (sharedTripId) {
      loadSharedTrip(sharedTripId)
      return
    }
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session) fetchTrips(session.user.id)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      if (session) fetchTrips(session.user.id)
    })
    return () => subscription.unsubscribe()
  }, [])

  async function loadSharedTrip(id) {
    const { data: trip } = await supabase.from('trips').select('*').eq('id', id).single()
    if (trip) {
      setActiveTrip(trip)
      fetchExpenses(trip.id)
    }
  }

  async function handleAuth(type) {
    setLoading(true)
    setAuthError('')
    const { error } =
      type === 'signup'
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password })
    if (error) setAuthError(error.message)
    setLoading(false)
  }

  async function handleDemoLogin() {
    setLoading(true)
    setAuthError('')
    const demoEmail = 'demo@splittab.app'
    const demoPass = 'DemoPass123!'
    let { data, error } = await supabase.auth.signInWithPassword({ email: demoEmail, password: demoPass })
    if (error) {
      const signUpRes = await supabase.auth.signUp({ email: demoEmail, password: demoPass })
      data = signUpRes.data
    }
    if (data?.user) {
      const { data: existing } = await supabase.from('trips').select('*').eq('user_id', data.user.id)
      if (!existing || existing.length === 0) {
        const { data: trip } = await supabase
          .from('trips')
          .insert([{ user_id: data.user.id, name: 'Miami Weekend Trip', members: ['Alex', 'Jordan', 'Sam', 'Taylor'] }])
          .select()
          .single()
        if (trip) {
          await supabase.from('expenses').insert([
            { trip_id: trip.id, description: 'Airbnb Villa (3 Nights)', amount: 640, paid_by: 'Alex', split_between: ['Alex', 'Jordan', 'Sam', 'Taylor'] },
            { trip_id: trip.id, description: 'Uber XL from Airport', amount: 68, paid_by: 'Jordan', split_between: ['Alex', 'Jordan', 'Sam', 'Taylor'] },
            { trip_id: trip.id, description: 'Seafood Dinner & Drinks', amount: 185, paid_by: 'Sam', split_between: ['Alex', 'Jordan', 'Sam'] },
            { trip_id: trip.id, description: 'Groceries & Beach Snacks', amount: 92, paid_by: 'Alex', split_between: ['Alex', 'Jordan', 'Sam', 'Taylor'] },
          ])
        }
      }
      fetchTrips(data.user.id)
    }
    setLoading(false)
  }

  async function fetchTrips(userId) {
    const { data } = await supabase.from('trips').select('*').eq('user_id', userId).order('created_at', { ascending: false })
    if (data && data.length > 0) {
      setTrips(data)
      selectTrip(data[0])
    }
  }

  function selectTrip(trip) {
    setActiveTrip(trip)
    setPaidBy(trip.members[0] || '')
    setSplitBetween(trip.members || [])
    fetchExpenses(trip.id)
  }

  async function fetchExpenses(tripId) {
    const { data } = await supabase.from('expenses').select('*').eq('trip_id', tripId).order('created_at', { ascending: false })
    setExpenses(data || [])
  }

  async function createTrip(e) {
    e.preventDefault()
    if (!newTripName.trim() || !session) return
    const memberList = newMembers.split(',').map((m) => m.trim()).filter(Boolean)
    const { data } = await supabase
      .from('trips')
      .insert([{ user_id: session.user.id, name: newTripName.trim(), members: memberList }])
      .select()
      .single()
    if (data) {
      setTrips([data, ...trips])
      selectTrip(data)
      setNewTripName('')
    }
  }

  async function addExpense(e) {
    e.preventDefault()
    if (!desc.trim() || !amount || !activeTrip || splitBetween.length === 0) return
    const { data } = await supabase
      .from('expenses')
      .insert([{
        trip_id: activeTrip.id,
        description: desc.trim(),
        amount: parseFloat(amount),
        paid_by: paidBy,
        split_between: splitBetween,
      }])
      .select()
      .single()
    if (data) {
      setExpenses([data, ...expenses])
      setDesc('')
      setAmount('')
    }
  }

  async function deleteExpense(id) {
    await supabase.from('expenses').delete().eq('id', id)
    setExpenses(expenses.filter((ex) => ex.id !== id))
  }

  function toggleSplitMember(member) {
    setSplitBetween((prev) =>
      prev.includes(member) ? prev.filter((m) => m !== member) : [...prev, member]
    )
  }

  function copyShareLink() {
    const url = `${window.location.origin}/?tripId=${activeTrip.id}`
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!session && !sharedTripId) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <h1 className="text-2xl font-bold text-slate-900">SplitTab</h1>
          <p className="text-slate-500 text-sm mt-1">Zero-friction group expense splitting & debt simplification.</p>

          <div className="mt-6 space-y-4">
            <input
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm"
            />
            <input
              type="password"
              placeholder="Password (min 6 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm"
            />
            {authError && <p className="text-red-600 text-xs">{authError}</p>}

            <div className="flex gap-3">
              <button
                onClick={() => handleAuth('login')}
                disabled={loading}
                className="flex-1 bg-slate-900 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-slate-800 cursor-pointer"
              >
                Sign In
              </button>
              <button
                onClick={() => handleAuth('signup')}
                disabled={loading}
                className="flex-1 bg-slate-100 text-slate-800 py-2.5 rounded-lg text-sm font-medium hover:bg-slate-200 cursor-pointer"
              >
                Sign Up
              </button>
            </div>

            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200" /></div>
              <div className="relative flex justify-center text-xs"><span className="bg-white px-2 text-slate-400">Instant Evaluator Access</span></div>
            </div>

            <button
              onClick={handleDemoLogin}
              disabled={loading}
              className="w-full bg-emerald-600 text-white py-2.5 rounded-lg text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
            >
              {loading ? 'Loading Demo...' : 'Launch Pre-Loaded Demo Trip'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  const { settlements } = activeTrip ? calculateSettlements(activeTrip.members, expenses) : { settlements: [] }
  const totalSpend = expenses.reduce((sum, e) => sum + parseFloat(e.amount || 0), 0)

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-xl font-bold text-emerald-600">SplitTab</span>
          {sharedTripId && <span className="text-xs bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full font-medium">Guest View</span>}
        </div>
        {session && (
          <button
            onClick={() => supabase.auth.signOut()}
            className="flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        )}
      </header>

      <main className="max-w-6xl mx-auto p-6 space-y-6">
        {session && (
          <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 flex-wrap">
              {trips.map((t) => (
                <button
                  key={t.id}
                  onClick={() => selectTrip(t)}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${
                    activeTrip?.id === t.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {t.name}
                </button>
              ))}
            </div>

            <form onSubmit={createTrip} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="New trip name..."
                value={newTripName}
                onChange={(e) => setNewTripName(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
              />
              <input
                type="text"
                placeholder="Members (comma separated)"
                value={newMembers}
                onChange={(e) => setNewMembers(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm w-56"
              />
              <button type="submit" className="bg-emerald-600 text-white px-3.5 py-1.5 rounded-lg text-sm font-medium hover:bg-emerald-700 cursor-pointer">
                + Create Trip
              </button>
            </form>
          </div>
        )}

        {activeTrip && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold">{activeTrip.name}</h2>
                <p className="text-sm text-slate-500 flex items-center gap-1.5 mt-1">
                  <Users className="w-4 h-4" /> {activeTrip.members.join(', ')} • Total Spend: <strong className="text-slate-900">${totalSpend.toFixed(2)}</strong>
                </p>
              </div>
              <button
                onClick={copyShareLink}
                className="flex items-center gap-2 bg-white border border-slate-300 px-4 py-2 rounded-lg text-sm font-medium hover:bg-slate-50 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4" />}
                {copied ? 'Guest Link Copied!' : 'Copy No-Login Guest Link'}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="bg-white p-5 rounded-xl border border-slate-200 h-fit">
                <h3 className="font-semibold text-base mb-4">Add Shared Expense</h3>
                <form onSubmit={addExpense} className="space-y-3.5">
                  <div>
                    <label className="text-xs font-medium text-slate-600">Description</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Dinner, Uber, Groceries"
                      value={desc}
                      onChange={(e) => setDesc(e.target.value)}
                      className="w-full mt-1 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-600">Amount ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="w-full mt-1 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-600">Paid By</label>
                    <select
                      value={paidBy}
                      onChange={(e) => setPaidBy(e.target.value)}
                      className="w-full mt-1 px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                    >
                      {activeTrip.members.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-600 block mb-1.5">Split Between</label>
                    <div className="flex flex-wrap gap-2">
                      {activeTrip.members.map((m) => (
                        <button
                          type="button"
                          key={m}
                          onClick={() => toggleSplitMember(m)}
                          className={`px-3 py-1 rounded-full text-xs font-medium border cursor-pointer ${
                            splitBetween.includes(m)
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                              : 'bg-white border-slate-300 text-slate-500'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full bg-slate-900 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-slate-800 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add Expense
                  </button>
                </form>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <h3 className="font-semibold text-base mb-4">Expense Ledger ({expenses.length})</h3>
                <div className="space-y-3">
                  {expenses.length === 0 && <p className="text-sm text-slate-400">No expenses logged yet.</p>}
                  {expenses.map((ex) => (
                    <div key={ex.id} className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm">{ex.description}</p>
                        <p className="text-xs text-slate-500">
                          Paid by <strong>{ex.paid_by}</strong> • Split {ex.split_between.length} ways
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-sm">${parseFloat(ex.amount).toFixed(2)}</span>
                        <button onClick={() => deleteExpense(ex.id)} className="text-slate-400 hover:text-red-600 cursor-pointer">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-emerald-200 h-fit">
                <h3 className="font-semibold text-base text-emerald-900 mb-1">Simplified Settlements</h3>
                <p className="text-xs text-slate-500 mb-4">Minimum transactions required to settle all balances</p>
                <div className="space-y-2.5">
                  {settlements.length === 0 && (
                    <p className="text-sm text-slate-500 bg-slate-50 p-3 rounded-lg">All settled up! No payments owed.</p>
                  )}
                  {settlements.map((s, idx) => (
                    <div key={idx} className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm font-medium">
                        <span className="text-slate-900">{s.from}</span>
                        <ArrowRight className="w-4 h-4 text-emerald-600" />
                        <span className="text-slate-900">{s.to}</span>
                      </div>
                      <span className="font-bold text-emerald-700">${s.amount}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
