// Purpose: Displays a job summary card with contextual actions for workers and hirers.
// frontend/src/components/hirer/JobCard.jsx

import React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import toast from "react-hot-toast";
import { motion } from "framer-motion";

import { useAuth } from "../../context/AuthContext";
import {
  AddIcon, CheckIcon, LocationIcon, MoneyIcon, PeopleIcon, TimeIcon, ViewIcon, categoryIcon,
} from "../common/icons";

const STATUS_CONFIG = {
  open: {
    label: "Open",
    dot: "bg-emerald-400",
    badge:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-700",
  },
  filled: {
    label: "Filled",
    dot: "bg-sky-400",
    badge:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/30 dark:text-sky-300 dark:border-sky-700",
  },
  "in-progress": {
    label: "In Progress",
    dot: "bg-amber-400",
    badge:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-700",
  },
  completed: {
    label: "Completed",
    dot: "bg-sky-400",
    badge:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/30 dark:text-sky-300 dark:border-sky-700",
  },
  cancelled: {
    label: "Cancelled",
    dot: "bg-rose-400",
    badge:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-700",
  },
};

const JobCard = ({ job, onApply, onView }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const loc = useLocation();

  if (!job) return null;

  const {
    _id,
    title,
    description,
    budget,
    location,
    salary,
    wage,
    category,
    status,
    workersRequired,
    applications = [],
    createdAt,
    hirer,
  } = job;

  const wageAmount =
    wage?.amount ?? salary?.fixed ?? salary?.recommended ?? budget ?? 0;
  const wageUnit = wage?.unit || "daily";
  const salaryLabel = job.wage
    ? `₹${Number(wageAmount).toLocaleString("en-IN")}${
        wageUnit === "hourly" ? "/hr" : wageUnit === "job" ? " (job)" : "/day"
      }`
    : salary?.mode === "range"
      ? `₹${(salary.min || 0).toLocaleString("en-IN")} – ₹${(salary.max || 0).toLocaleString("en-IN")}`
      : `₹${(salary?.fixed || salary?.recommended || budget || 0).toLocaleString("en-IN")}`;

  const locationLabel =
    typeof location === "string"
      ? location
      : location?.address || location?.city || job.locationText || "";

  const statusCfg = STATUS_CONFIG[status] || STATUS_CONFIG.open;

  const getStatusText = () => statusCfg.label;

  const hasApplied =
    Boolean(user?.activeMode === "worker") &&
    applications.some((app) => {
      const workerId =
        typeof app.workerId === "string" ? app.workerId : app.workerId?._id;
      return workerId === user._id;
    });

  const CategoryPicture = categoryIcon(category);

  const daysAgo = createdAt
    ? Math.floor((Date.now() - new Date(createdAt)) / 86400000)
    : null;

  const postedLabel =
    daysAgo === 0
      ? "Today"
      : daysAgo === 1
        ? "Yesterday"
        : daysAgo != null
          ? `${daysAgo}d ago`
          : "";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -5, boxShadow: "0 20px 48px rgba(0,0,0,0.12)" }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      className="relative bg-white dark:bg-white/[0.04] rounded-2xl border border-[#e6e8ec] dark:border-white/8 shadow-sm overflow-hidden flex flex-col group h-full"
    >
      {/* Card body */}
      <div className="p-5 flex flex-col flex-1">
        {/* Header row */}
        <div className="flex items-start justify-between gap-3 mb-3">
          {/* Category icon + title */}
          <div className="flex items-start gap-3 min-w-0">
            <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-[#f6f7f9] dark:bg-white/[0.06] border border-[#e6e8ec] dark:border-white/10 flex items-center justify-center">
              <CategoryPicture className="w-5 h-5 text-[#c8933a]" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-gray-900 dark:text-white text-base leading-tight line-clamp-2">
                {title}
              </h3>
              {category && (
                <span className="text-xs text-[#6b7280] capitalize mt-0.5 block truncate">
                  {category}
                </span>
              )}
            </div>
          </div>

          {/* Status badge */}
          <span
            className={`flex-shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${statusCfg.badge}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
            {getStatusText()}
          </span>
        </div>

        {/* Description */}
        <p className="text-sm text-[#6b7280] dark:text-gray-400 leading-relaxed line-clamp-2 mb-4 min-h-[2.5rem]">
          {description}
        </p>

        {/* Meta row */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          {/* Salary — brand wage highlight */}
          <div className="flex items-center gap-2 bg-amber-50 dark:bg-amber-500/10 border border-amber-200/60 dark:border-amber-500/20 rounded-xl px-3 py-2 min-w-0">
            <MoneyIcon className="w-4 h-4 flex-shrink-0 text-[#c8933a]" />
            <div className="min-w-0">
              <p className="text-xs text-[#c8933a]/80 font-medium leading-none mb-0.5">
                Pay
              </p>
              <p className="text-sm font-bold text-[#c8933a] leading-tight break-words">
                {salaryLabel}
              </p>
            </div>
          </div>

          {/* Location */}
          <div className="flex items-center gap-2 bg-[#f6f7f9] dark:bg-white/[0.04] rounded-xl px-3 py-2 min-w-0">
            <LocationIcon className="w-4 h-4 flex-shrink-0 text-[#6b7280]" />
            <div className="min-w-0">
              <p className="text-xs text-[#6b7280] font-medium leading-none mb-0.5">
                Location
              </p>
              <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 leading-tight break-words">
                {locationLabel || "—"}
              </p>
            </div>
          </div>

          {/* Workers */}
          <div className="flex items-center gap-2 bg-[#f6f7f9] dark:bg-white/[0.04] rounded-xl px-3 py-2 min-w-0">
            <PeopleIcon className="w-4 h-4 flex-shrink-0 text-[#6b7280]" />
            <div className="min-w-0">
              <p className="text-xs text-[#6b7280] font-medium leading-none mb-0.5">
                Workers needed
              </p>
              <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 leading-none">
                {workersRequired ?? applications.length}
              </p>
            </div>
          </div>

          {/* Posted */}
          {postedLabel && (
            <div className="flex items-center gap-2 bg-[#f6f7f9] dark:bg-white/[0.04] rounded-xl px-3 py-2 min-w-0">
              <TimeIcon className="w-4 h-4 flex-shrink-0 text-[#6b7280]" />
              <div className="min-w-0">
                <p className="text-xs text-[#6b7280] font-medium leading-none mb-0.5">
                  Posted
                </p>
                <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 leading-tight break-words">
                  {postedLabel}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Action buttons */}
        <div className="flex gap-2.5 pt-1">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              onView?.(_id);
              navigate(`/jobs/${_id}`);
            }}
            className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#e6e8ec] dark:border-white/10 text-[#6b7280] hover:text-[#c8933a] hover:border-[#c8933a]/50 hover:bg-amber-50 dark:hover:bg-amber-500/5 text-sm font-semibold transition-all duration-200"
          >
            <ViewIcon className="w-4 h-4" />
            View
          </motion.button>

          {status === "open" && !hasApplied && (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                if (!user) {
                  const target = `${loc.pathname}${loc.search || ""}`;
                  navigate(`/login?redirect=${encodeURIComponent(target)}`);
                  return;
                }
                if (user?.activeMode !== "worker") {
                  toast.error("Switch to Worker mode to apply");
                  return;
                }
                onApply?.(_id);
              }}
              className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-br from-[#d4963e] to-[#b86e2a] text-white text-sm font-semibold shadow-md shadow-[#c8833a]/25 hover:shadow-lg hover:shadow-[#c8833a]/40 transition-all duration-200"
            >
              <AddIcon className="w-4 h-4" />
              Apply
            </motion.button>
          )}

          {hasApplied && (
            <div className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-400 text-sm font-semibold cursor-not-allowed">
              <CheckIcon className="w-4 h-4" />
              Applied
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};

export default JobCard;
