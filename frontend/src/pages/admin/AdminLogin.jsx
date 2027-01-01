import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useAdminAuth } from "../../context/AdminAuthContext";
import Page from '../../components/common/Page'
import { SafeIcon } from '../../components/common/icons';

const AdminLogin = () => {
  const { login, isAdmin } = useAdminAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isAdmin) navigate("/admin", { replace: true });
  }, [isAdmin, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(email.trim(), password);
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(typeof err === "string" ? err : "Login failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page width="md" center>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-sm mx-auto bg-white dark:bg-white/[0.04] rounded-3xl border border-[#e6e8ec] dark:border-white/8 p-8 shadow-sm"
      >
        <div className="flex items-center gap-3 mb-6">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#a8601f] to-[#8a4b16] flex items-center justify-center">
            <SafeIcon className="w-4.5 h-4.5 w-[18px] h-[18px] text-white" />
          </div>
          <div>
            <p className="text-sm font-bold text-brand">KaamSetu</p>
            <h1 className="text-xl font-black text-gray-900 dark:text-white">Admin Login</h1>
          </div>
        </div>

        {error && (
          <div className="mb-4 bg-red-50 dark:bg-red-500/10 border border-red-200/70 dark:border-red-500/20 text-red-700 dark:text-red-400 px-4 py-2.5 rounded-xl text-xs font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-1.5">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="username"
              className="w-full rounded-2xl bg-[#f6f7f9] dark:bg-white/[0.06] border border-[#e6e8ec] dark:border-white/10 px-4 py-3 text-base text-gray-800 dark:text-gray-200 outline-none focus:border-[#c8933a]/60 transition-all"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-1.5">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="w-full rounded-2xl bg-[#f6f7f9] dark:bg-white/[0.06] border border-[#e6e8ec] dark:border-white/10 px-4 py-3 text-base text-gray-800 dark:text-gray-200 outline-none focus:border-[#c8933a]/60 transition-all"
            />
          </div>
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="submit"
            disabled={busy || !email || !password}
            className="w-full py-3 rounded-2xl bg-gradient-to-br from-[#a8601f] to-[#8a4b16] text-white font-bold text-sm shadow-lg shadow-[#c8833a]/25 disabled:opacity-50 transition-all"
          >
            {busy ? "Signing in…" : "Sign in as Admin"}
          </motion.button>
        </form>

        <p className="text-center text-xs text-gray-600 dark:text-gray-400 mt-5">
          Restricted area — administrator accounts only.
        </p>
      </motion.div>
    </Page>
  );
};

export default AdminLogin;
