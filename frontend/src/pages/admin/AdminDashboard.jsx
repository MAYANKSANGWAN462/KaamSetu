// AdminDashboard.jsx — platform overview, analytics, system health, management links.
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import adminService from '../../services/adminService'
import { useAdminAuth } from '../../context/AdminAuthContext'
import Page from '../../components/common/Page'
import {
  ActivePersonIcon, ApplicationIcon, DoneIcon, HirerIcon, JobIcon, NewPersonIcon, PeopleIcon,
  WorkerIcon,
} from '../../components/common/icons'

const stagger = (i) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.07, duration: 0.45, ease: [0.16, 1, 0.3, 1] }
})

const StatCard = ({ label, value, Icon, color, delay }) => (
  <motion.div
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
    className="bg-white dark:bg-white/[0.04] rounded-2xl border border-[#e6e8ec] dark:border-white/8 p-4 sm:p-6 shadow-sm"
  >
    <Icon className={`w-6 h-6 mb-2 sm:mb-3 ${color}`} />
    <p className={`text-2xl sm:text-3xl font-black ${color}`}>{value ?? '—'}</p>
    <p className="text-sm font-bold text-gray-600 dark:text-gray-400 mt-1 leading-tight">{label}</p>
  </motion.div>
)

const AdminDashboard = () => {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { admin } = useAdminAuth()

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const res = await adminService.getStats()
        if (active) setStats(res?.data || res)
      } catch (err) {
        if (active) setError(typeof err === 'string' ? err : 'Failed to load stats.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [])

  const statItems = [
    { label: 'Total Users',   value: stats?.totalUsers,       Icon: PeopleIcon, color: 'text-brand' },
    { label: 'Workers',       value: stats?.totalWorkers,     Icon: WorkerIcon, color: 'text-emerald-800 dark:text-emerald-400' },
    { label: 'Hirers',        value: stats?.totalHirers,      Icon: HirerIcon, color: 'text-blue-600 dark:text-blue-400' },
    { label: 'Active Users',  value: stats?.activeUsers,      Icon: ActivePersonIcon, color: 'text-emerald-800 dark:text-emerald-400' },
    { label: 'Total Jobs',    value: stats?.totalJobs,        Icon: JobIcon, color: 'text-violet-600 dark:text-violet-400' },
    { label: 'Open Jobs',     value: stats?.activeJobs,       Icon: DoneIcon, color: 'text-emerald-800 dark:text-emerald-400' },
    { label: 'Worker Posts',  value: stats?.totalWorkerPosts, Icon: ApplicationIcon, color: 'text-brand' },
    { label: 'New (7 days)',  value: stats?.recentRegistrations, Icon: NewPersonIcon, color: 'text-blue-600 dark:text-blue-400' },
  ]

  return (
    <Page width="5xl">

      <motion.div {...stagger(0)} className="mb-8">
        <h1 className="text-3xl font-black text-gray-900 dark:text-white">Dashboard</h1>
        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Welcome back, {admin?.name || admin?.email}.</p>
      </motion.div>

      <AnimatePresence>
        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex items-center gap-3 bg-red-50 dark:bg-red-500/10 border border-red-200/70 dark:border-red-500/20 text-red-700 dark:text-red-400 px-4 py-3 rounded-2xl text-xs font-semibold mb-6">
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4 mb-8">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="bg-white dark:bg-white/[0.04] rounded-2xl border border-[#e6e8ec] dark:border-white/8 p-4 sm:p-6 animate-pulse">
              <div className="h-5 w-5 sm:h-6 sm:w-6 bg-[#e6e8ec] dark:bg-white/10 rounded-lg mb-2 sm:mb-3" />
              <div className="h-6 sm:h-8 w-12 sm:w-16 bg-[#e6e8ec] dark:bg-white/10 rounded-lg mb-2" />
              <div className="h-2.5 sm:h-3 w-16 sm:w-20 bg-[#e6e8ec] dark:bg-white/10 rounded-lg" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4 mb-8">
          {statItems.map(({ label, value, Icon, color }, i) => (
            <StatCard key={label} label={label} value={value} Icon={Icon} color={color} delay={i * 0.05} />
          ))}
        </div>
      )}

      {/* System health */}
      {stats?.health && (
        <motion.div {...stagger(1)} className="mb-8 bg-white dark:bg-white/[0.04] rounded-2xl border border-[#e6e8ec] dark:border-white/8 p-5">
          <p className="text-sm font-bold text-gray-600 dark:text-gray-400 mb-3">System Health</p>
          <div className="flex flex-wrap gap-6 text-sm">
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${stats.health.db === 'connected' ? 'bg-emerald-500' : 'bg-red-500'}`} />
              <span className="text-gray-700 dark:text-gray-300">Database: <b>{stats.health.db}</b></span>
            </div>
            <div className="text-gray-700 dark:text-gray-300">Uptime: <b>{Math.floor((stats.health.uptimeSeconds || 0) / 60)}m</b></div>
            <div className="text-gray-700 dark:text-gray-300">Env: <b>{stats.health.nodeEnv}</b></div>
          </div>
        </motion.div>
      )}

      {/* Recent registrations */}
      {stats?.recentUsers?.length > 0 && (
        <motion.div {...stagger(2)} className="mb-8 bg-white dark:bg-white/[0.04] rounded-2xl border border-[#e6e8ec] dark:border-white/8 p-5">
          <p className="text-sm font-bold text-gray-600 dark:text-gray-400 mb-3">Recent Registrations</p>
          <div className="divide-y divide-[#e6e8ec] dark:divide-white/8">
            {stats.recentUsers.map((u) => (
              <div key={u._id} className="flex items-center justify-between py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{u.name}</p>
                  <p className="text-xs text-gray-600 dark:text-gray-400 truncate">{u.email}</p>
                </div>
                <span className="text-xs text-gray-600 dark:text-gray-400 flex-shrink-0 ml-3">
                  {new Date(u.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Management links */}
      <motion.div {...stagger(3)}>
        <p className="text-sm font-bold text-gray-600 dark:text-gray-400 mb-4">Management</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { to: '/admin/users', Icon: PeopleIcon, title: 'Manage Users', desc: 'View, suspend, activate, and delete accounts', color: 'text-blue-600 dark:text-blue-400' },
            { to: '/admin/jobs',  Icon: JobIcon, title: 'Manage Jobs',  desc: 'View and moderate all job listings', color: 'text-emerald-800 dark:text-emerald-400' },
          ].map(({ to, Icon, title, desc, color }) => (
            <Link key={to} to={to}>
              <motion.div whileHover={{ scale: 1.02, y: -2 }} whileTap={{ scale: 0.98 }}
                className="bg-white dark:bg-white/[0.04] rounded-2xl border border-[#e6e8ec] dark:border-white/8 p-6 transition-all duration-300 hover:shadow-md">
                <div className="flex items-start gap-4">
                  <Icon className={`w-7 h-7 flex-shrink-0 ${color}`} />
                  <div>
                    <h2 className="font-black text-gray-900 dark:text-white mb-1">{title}</h2>
                    <p className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed">{desc}</p>
                  </div>
                </div>
              </motion.div>
            </Link>
          ))}
        </div>
      </motion.div>
    </Page>
  )
}

export default AdminDashboard
