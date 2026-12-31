// Purpose: Composes global providers and defines all application routes.
// frontend/src/App.jsx
// Main app component with all providers and route configuration

import React, { lazy, Suspense } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigationType,
} from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AnimatePresence, motion } from "framer-motion";
import { AuthProvider } from "./context/AuthContext";
import { SocketProvider } from "./context/SocketContext";
import { AdminAuthProvider } from "./context/AdminAuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { LanguageProvider } from "./context/LanguageContext";
import ProtectedRoute from "./routes/ProtectedRoute";
import AdminProtectedRoute from "./routes/AdminProtectedRoute";
import Header from "./components/common/Header";
import AdminHeader from "./components/admin/AdminHeader";
import Footer from "./components/common/Footer";
import MobileTabBar from "./components/common/MobileTabBar";
import Loader from "./components/common/Loader";

// Lazy load pages for better performance
const Home = lazy(() => import("./pages/Home"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Search = lazy(() => import("./pages/Search"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const WorkerSetup = lazy(() => import("./pages/WorkerSetup"));
const WorkerProfile = lazy(() => import("./pages/WorkerProfile"));
const JobDetails = lazy(() => import("./pages/JobDetails"));
const MyApplications = lazy(() => import("./pages/MyApplications"));
const PostJob = lazy(() => import("./pages/PostJob"));
const MyJobs = lazy(() => import("./pages/MyJobs"));
const Messenger = lazy(() => import("./pages/Messenger"));
const Profile = lazy(() => import("./pages/Profile"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const AdminLogin = lazy(() => import("./pages/admin/AdminLogin"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const ManageUsers = lazy(() => import("./pages/admin/ManageUsers"));
const ManageJobs = lazy(() => import("./pages/admin/ManageJobs"));

const SHELL =
  "app-shell w-full bg-[#f6f7f9] dark:bg-[#0b0e14] transition-colors duration-300";

const Layout = () => {
  const location = useLocation();
  const isAdminPanel = location.pathname.startsWith('/admin') && location.pathname !== '/admin/login';
  const isAdminLogin = location.pathname === '/admin/login';
  const isAuthPage = ['/login', '/register', '/forgot-password', '/reset-password'].some(
    (p) => location.pathname === p || location.pathname.startsWith(p + '/')
  );

  const toaster = (
    <Toaster
      position="top-right"
      containerStyle={{ top: "calc(var(--header-h) + 0.5rem)" }}
      toastOptions={{
        duration: 4000,
        style: {
          background: "var(--toast-bg)",
          color: "var(--toast-text)",
        },
      }}
    />
  );

  // Admin panel — dedicated header, no marketplace nav/footer/tabbar
  if (isAdminPanel) {
    return (
      <div className={`${SHELL} admin-shell`}>
        <AdminHeader />
        <main className="flex flex-1 flex-col">
          <Suspense fallback={<Loader />}>
            <AnimatedRoutes />
          </Suspense>
        </main>
        {toaster}
      </div>
    );
  }

  // Admin login — standalone page, no shell at all
  if (isAdminLogin) {
    return (
      <div className={`${SHELL} admin-shell`}>
        <main className="flex flex-1 flex-col">
          <Suspense fallback={<Loader />}>
            <AnimatedRoutes />
          </Suspense>
        </main>
        {toaster}
      </div>
    );
  }

  // Marketplace layout. Page space is decided in components/common/Page.jsx, not here.
  return (
    <div className={SHELL}>
      <Header />
      <main className="flex flex-1 min-h-0 flex-col">
        <Suspense fallback={<Loader />}>
          <AnimatedRoutes />
        </Suspense>
      </main>
      {/* Computers only. Sign-in pages leave it out, so they fit without scrolling. */}
      {!isAuthPage && <Footer />}
      {/* Native-app-style bottom navigation — mobile only. */}
      <MobileTabBar />
      {toaster}
    </div>
  );
};

// All chats are one page, so switching between them does not load the messenger again.
const pageKey = (pathname) =>
  pathname.startsWith("/messages") ? "/messages" : pathname;

const AnimatedRoutes = () => {
  const location = useLocation();
  const navigationType = useNavigationType();

  // A new page opens at its top. After Back, the browser finds the old place itself.
  const startAtTop = () => {
    if (navigationType !== "POP") window.scrollTo({ top: 0, behavior: "instant" });
  };

  return (
    <AnimatePresence mode="wait" onExitComplete={startAtTop}>
      <motion.div
        key={pageKey(location.pathname)}
        className="flex flex-1 min-h-0 flex-col"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
      >
        {/* The page that is fading out keeps its own address. Without this it would
            already show, and load, the next page. */}
        <Routes location={location}>
          {/* Public Routes */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/search" element={<Search />} />
          <Route path="/jobs" element={<Search />} />
          <Route path="/jobs/:id" element={<JobDetails />} />
          <Route path="/worker/:id" element={<WorkerProfile />} />

          {/* Protected Routes */}
          <Route element={<ProtectedRoute />}>
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/worker-dashboard"
              element={
                <ProtectedRoute allowedRoles={['worker']}>
                  <WorkerSetup />
                </ProtectedRoute>
              }
            />
            <Route
              path="/worker/dashboard"
              element={
                <ProtectedRoute allowedRoles={['worker']}>
                  <WorkerSetup />
                </ProtectedRoute>
              }
            />
            <Route
              path="/worker-profile"
              element={
                <ProtectedRoute allowedRoles={['worker']}>
                  <WorkerSetup />
                </ProtectedRoute>
              }
            />
            <Route
              path="/hirer-dashboard"
              element={
                <ProtectedRoute>
                  <Navigate to="/dashboard" replace />
                </ProtectedRoute>
              }
            />
            <Route
              path="/hirer/dashboard"
              element={
                <ProtectedRoute>
                  <Navigate to="/dashboard" replace />
                </ProtectedRoute>
              }
            />
            <Route
              path="/post-job"
              element={
                <ProtectedRoute allowedRoles={['hirer']}>
                  <PostJob />
                </ProtectedRoute>
              }
            />
            <Route
              path="/hirer/post-job"
              element={
                <ProtectedRoute allowedRoles={['hirer']}>
                  <PostJob />
                </ProtectedRoute>
              }
            />
            <Route
              path="/jobs/:id/edit"
              element={
                <ProtectedRoute allowedRoles={['hirer']}>
                  <PostJob />
                </ProtectedRoute>
              }
            />
            <Route
              path="/worker/setup"
              element={
                <ProtectedRoute allowedRoles={['worker']}>
                  <WorkerSetup />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-jobs"
              element={
                <ProtectedRoute allowedRoles={['hirer']}>
                  <MyJobs />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-applications"
              element={
                <ProtectedRoute allowedRoles={['worker']}>
                  <MyApplications />
                </ProtectedRoute>
              }
            />
            <Route
              path="/messages/:conversationId?"
              element={
                <ProtectedRoute>
                  <Messenger />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />
          </Route>

          {/* Admin — separate auth (AdminAuthContext), not the marketplace guard */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route
            path="/admin"
            element={
              <AdminProtectedRoute>
                <AdminDashboard />
              </AdminProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <AdminProtectedRoute>
                <ManageUsers />
              </AdminProtectedRoute>
            }
          />
          <Route
            path="/admin/jobs"
            element={
              <AdminProtectedRoute>
                <ManageJobs />
              </AdminProtectedRoute>
            }
          />

          {/* 404 */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
};

function App() {
  return (
    <Router>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <SocketProvider>
              <AdminAuthProvider>
                <Layout />
              </AdminAuthProvider>
            </SocketProvider>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </Router>
  );
}

export default App;
