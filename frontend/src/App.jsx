// Purpose: Composes global providers and defines all application routes.
// frontend/src/App.jsx
// Main app component with all providers and route configuration

import React, { lazy, Suspense, useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigationType,
} from "react-router-dom";
import toast, { Toaster, useToasterStore } from "react-hot-toast";
import { AnimatePresence, motion } from "framer-motion";
import { QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./context/AuthContext";
import { SocketProvider } from "./context/SocketContext";
import LiveUpdates from "./context/LiveUpdates";
import queryClient from "./services/queryClient";
import { AdminAuthProvider } from "./context/AdminAuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { LanguageProvider, useLanguage } from "./context/LanguageContext";
import { ChoiceProvider, useChoice } from "./context/ChoiceContext";
import ProtectedRoute from "./routes/ProtectedRoute";
import AdminProtectedRoute from "./routes/AdminProtectedRoute";
import Header from "./components/common/Header";
import AdminHeader from "./components/admin/AdminHeader";
import Footer from "./components/common/Footer";
import MobileTabBar from "./components/common/MobileTabBar";
import OfflineLine from "./components/common/OfflineLine";
import Loader from "./components/common/Loader";
import LanguageScreen from "./components/common/LanguageScreen";

// Lazy load pages for better performance
const Home = lazy(() => import("./pages/Home"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Search = lazy(() => import("./pages/Search"));
const WorkerSetup = lazy(() => import("./pages/WorkerSetup"));
const WorkerMore = lazy(() => import("./pages/WorkerMore"));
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
  const { chosen } = useLanguage();
  const isAdminPanel = location.pathname.startsWith('/admin') && location.pathname !== '/admin/login';
  const isAdminLogin = location.pathname === '/admin/login';
  const isAuthPage = ['/login', '/register', '/forgot-password', '/reset-password'].some(
    (p) => location.pathname === p || location.pathname.startsWith(p + '/')
  );

  // One message at a time. Several of them cover half of a phone.
  const { toasts } = useToasterStore();
  useEffect(() => {
    toasts.filter((t) => t.visible).slice(1).forEach((t) => toast.dismiss(t.id));
  }, [toasts]);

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

  // The first visit. The address stays, so the page the person came for opens after one tap.
  if (!chosen) {
    return (
      <div className={SHELL}>
        <LanguageScreen />
        {toaster}
      </div>
    );
  }

  // Marketplace layout. Page space is decided in components/common/Page.jsx, not here.
  return (
    <div className={SHELL}>
      <Header />
      <OfflineLine />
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

// Keeps what follows the "?", so an old link still opens the right list
const GoTo = ({ path }) => {
  const { search } = useLocation();
  return <Navigate to={path + search} replace />;
};

// /search is an old address. It shows what the person came for.
const OldSearch = () => {
  const { wantsWorker } = useChoice();
  return <GoTo path={wantsWorker ? "/workers" : "/jobs"} />;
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
          <Route path="/jobs" element={<Search key="jobs" kind="jobs" />} />
          <Route path="/workers" element={<Search key="workers" kind="workers" />} />
          <Route path="/jobs/:id" element={<JobDetails />} />
          <Route path="/worker/:id" element={<WorkerProfile />} />

          {/* Everyone signed in may open these, whatever they chose at home */}
          <Route element={<ProtectedRoute />}>
            <Route path="/worker/setup" element={<WorkerSetup />} />
            <Route path="/worker/more" element={<WorkerMore />} />
            <Route path="/post-job" element={<PostJob />} />
            <Route path="/jobs/:id/edit" element={<PostJob />} />
            <Route path="/my-jobs" element={<MyJobs />} />
            <Route path="/my-applications" element={<MyApplications />} />
            <Route path="/messages/:conversationId?" element={<Messenger />} />
            <Route path="/profile" element={<Profile />} />
          </Route>

          {/* Old addresses, so saved links keep working */}
          <Route path="/search" element={<OldSearch />} />
          {["/dashboard", "/hirer-dashboard", "/hirer/dashboard"].map((path) => (
            <Route key={path} path={path} element={<Navigate to="/" replace />} />
          ))}
          {["/worker-dashboard", "/worker/dashboard", "/worker-profile"].map((path) => (
            <Route key={path} path={path} element={<Navigate to="/worker/setup" replace />} />
          ))}
          <Route path="/hirer/post-job" element={<Navigate to="/post-job" replace />} />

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
        <AuthProvider>
          <LanguageProvider>
            <ChoiceProvider>
              <SocketProvider>
                <QueryClientProvider client={queryClient}>
                  <LiveUpdates />
                  <AdminAuthProvider>
                    <Layout />
                  </AdminAuthProvider>
                </QueryClientProvider>
              </SocketProvider>
            </ChoiceProvider>
          </LanguageProvider>
        </AuthProvider>
      </ThemeProvider>
    </Router>
  );
}

export default App;
