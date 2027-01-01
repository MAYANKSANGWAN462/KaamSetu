// ManageUsers.jsx — admin view: list, filter, suspend/activate, delete users.
import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import adminService from '../../services/adminService'
import Page from '../../components/common/Page'
import AskBox from '../../components/common/AskBox'
import { PeopleIcon, SearchIcon } from '../../components/common/icons'

const stagger = (i) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.07, duration: 0.45, ease: [0.16, 1, 0.3, 1] }
})

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'worker', label: 'Wants work', key: 'mode' },
  { value: 'hirer', label: 'Wants workers', key: 'mode' },
  { value: 'none', label: 'Not chosen yet', key: 'mode' },
  { value: 'suspended', label: 'Suspended', key: 'status' },
  { value: 'admin', label: 'Admins', key: 'role' },
]

// What the person chose on their home screen. It allows or forbids nothing.
const CHOICE_WORDS = { worker: 'Wants work', hirer: 'Wants workers' }

const ManageUsers = () => {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [askId, setAskId] = useState(null) // the person who is about to be deleted

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    try {
      setError('')
      const params = {}
      const f = FILTERS.find((x) => x.value === filter)
      if (f?.key) params[f.key] = filter
      if (search.trim()) params.q = search.trim()
      const res = await adminService.getUsers(params)
      setUsers(res?.data || [])
    } catch (err) {
      setError(typeof err === 'string' ? err : 'Failed to load users.')
    } finally {
      setLoading(false)
    }
  }, [filter, search])

  useEffect(() => {
    const t = setTimeout(fetchUsers, 300)
    return () => clearTimeout(t)
  }, [fetchUsers])

  const handleToggle = async (u) => {
    setBusyId(u._id)
    try {
      await adminService.setUserStatus(u._id, !u.isActive)
      toast.success(u.isActive ? 'User suspended' : 'User activated')
      setUsers((prev) => prev.map((x) => (x._id === u._id ? { ...x, isActive: !u.isActive } : x)))
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to update status')
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (u) => {
    setBusyId(u._id)
    try {
      // Someone with past work is closed, not deleted. The server says which one happened.
      const res = await adminService.deleteUser(u._id)
      toast.success(res?.message || 'User deleted', { duration: 8000 })
      setAskId(null)
      setUsers((prev) => prev.filter((x) => x._id !== u._id))
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to delete user')
    } finally {
      setBusyId(null)
    }
  }

  const modeColor = (mode) => ({
    worker: 'bg-amber-100 dark:bg-amber-500/15 text-amber-900 dark:text-amber-400',
    hirer: 'bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400',
  }[mode] || 'bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-400')

  return (
    <Page width="5xl">
      <motion.div {...stagger(0)} className="mb-7">
        <h1 className="text-3xl font-black text-gray-900 dark:text-white">Manage Users</h1>
      </motion.div>

      <motion.div {...stagger(1)} className="flex flex-col sm:flex-row flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-0 sm:min-w-48">
          <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none">
            <SearchIcon className="w-4 h-4 text-gray-600 dark:text-gray-400" />
          </div>
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email…"
            className="w-full rounded-2xl bg-white dark:bg-white/[0.04] border border-[#e6e8ec] dark:border-white/10 pl-11 pr-4 py-3 text-base text-gray-800 dark:text-gray-200 placeholder:text-gray-500 outline-none focus:border-[#c8933a]/60 transition-all duration-300" />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {FILTERS.map((f) => (
            <button key={f.value} onClick={() => setFilter(f.value)}
              className={`min-h-12 px-4 rounded-xl text-sm font-bold transition-all duration-200 ${
                filter === f.value
                  ? 'bg-gradient-to-br from-[#a8601f] to-[#8a4b16] text-white shadow-sm'
                  : 'bg-white dark:bg-white/[0.04] border border-[#e6e8ec] dark:border-white/10 text-gray-600 dark:text-gray-400 hover:border-[#c8933a]/50 hover:text-[#95541a]'
              }`}>{f.label}</button>
          ))}
        </div>
      </motion.div>

      <AnimatePresence>
        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex items-center gap-3 bg-red-50 dark:bg-red-500/10 border border-red-200/70 dark:border-red-500/20 text-red-700 dark:text-red-400 px-4 py-3 rounded-2xl text-sm font-semibold mb-5">
            {error} <button onClick={fetchUsers} className="ml-auto min-h-12 px-3 underline">Try again</button>
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <div className="space-y-2">{[...Array(5)].map((_, i) => (
          <div key={i} className="flex items-center gap-4 bg-white dark:bg-white/[0.04] rounded-2xl border border-[#e6e8ec] dark:border-white/8 px-5 py-4 animate-pulse">
            <div className="w-10 h-10 rounded-full bg-[#e6e8ec] dark:bg-white/10" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-1/3 bg-[#e6e8ec] dark:bg-white/10 rounded-lg" />
              <div className="h-3 w-1/2 bg-[#e6e8ec] dark:bg-white/10 rounded-lg" />
            </div>
            <div className="h-8 w-20 bg-[#e6e8ec] dark:bg-white/10 rounded-xl" />
          </div>
        ))}</div>
      ) : users.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="text-center py-16 bg-white dark:bg-white/[0.04] rounded-3xl border border-[#e6e8ec] dark:border-white/8">
          <PeopleIcon className="w-10 h-10 mx-auto mb-3 text-brand" />
          <p className="font-bold text-gray-600 dark:text-gray-400">No users found</p>
        </motion.div>
      ) : (
        <div className="space-y-2">
          {users.map((u, i) => {
            const initial = (u.name || 'U')[0].toUpperCase()
            return (
              <motion.div key={u._id}
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.03, 0.25), duration: 0.4 }}
                className={`flex flex-wrap items-center gap-4 rounded-2xl border px-5 py-4 shadow-sm transition-all duration-200 ${
                  u.isActive
                    ? 'bg-white dark:bg-white/[0.04] border-[#e6e8ec] dark:border-white/8'
                    : 'bg-red-50/50 dark:bg-red-500/[0.05] border-red-200/50 dark:border-red-500/15'
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#a8601f] to-[#8a4b16] flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                  {initial}
                </div>
                <div className="flex-1 min-w-0 basis-40">
                  <div className="flex flex-wrap items-center gap-2 mb-0.5">
                    <p className="font-bold text-sm text-gray-900 dark:text-white">{u.name}</p>
                    {u.role === 'admin' && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#c8933a]/15 text-brand">Admin</span>
                    )}
                    {u.googleId && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-sky-100 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400">Google</span>
                    )}
                    {u.activeMode && (
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${modeColor(u.activeMode)}`}>
                        {CHOICE_WORDS[u.activeMode]}
                      </span>
                    )}
                    {!u.activeMode && u.role !== 'admin' && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-400">Not chosen yet</span>
                    )}
                    {!u.isActive && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-400">Suspended</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-600 dark:text-gray-400 [overflow-wrap:anywhere]">{u.email}</p>
                </div>
                <div className="flex w-full items-center gap-2 sm:w-auto sm:flex-shrink-0">
                  <button
                    onClick={() => handleToggle(u)}
                    disabled={busyId === u._id}
                    className={`flex-1 sm:flex-none min-h-12 px-4 rounded-xl text-sm whitespace-nowrap font-bold transition-all duration-300 disabled:opacity-50 ${
                      u.isActive
                        ? 'border border-red-200/70 dark:border-red-500/20 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10'
                        : 'border border-emerald-200/70 dark:border-emerald-500/20 text-emerald-800 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10'
                    }`}
                  >
                    {u.isActive ? 'Suspend' : 'Activate'}
                  </button>
                  <button
                    onClick={() => setAskId(u._id)}
                    disabled={busyId === u._id}
                    className="flex-1 sm:flex-none min-h-12 px-4 rounded-xl text-sm whitespace-nowrap font-bold border border-[#e6e8ec] dark:border-white/10 text-gray-600 dark:text-gray-400 hover:text-red-500 hover:border-red-300 transition-all disabled:opacity-50"
                  >
                    Delete
                  </button>
                </div>
                {askId === u._id && (
                  <AskBox
                    question={`Delete ${u.name}?`}
                    note="Their name, phone, email and photo are removed for ever. Records of past work and payments stay."
                    yes="Yes, delete"
                    busy={busyId === u._id}
                    onNo={() => setAskId(null)}
                    onYes={() => handleDelete(u)}
                  />
                )}
              </motion.div>
            )
          })}
        </div>
      )}
    </Page>
  )
}

export default ManageUsers
