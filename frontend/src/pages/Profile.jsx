import { useMemo, useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import { JOB_CATEGORY_GROUPS } from "../utils/constants";
import { workerService } from "../services";
import Page from '../components/common/Page'
import {
  CameraIcon, CheckIcon, CloseIcon, DoneIcon, EditIcon, EmailIcon, ExpandIcon, HirerIcon,
  LoadingIcon, LocationIcon, PhoneIcon, ProfileIcon, WorkerIcon,
} from '../components/common/icons';

const stagger = (i) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.07, duration: 0.5, ease: [0.16, 1, 0.3, 1] },
});

const Field = ({ label, children }) => (
  <div>
    <label className="block text-sm font-bold text-[#6b7280] dark:text-gray-500 mb-2 ml-0.5">
      {label}
    </label>
    {children}
  </div>
);

const inputCls = (editing) =>
  `w-full rounded-2xl px-4 py-3.5 text-base font-medium outline-none transition-all duration-300 ${
    editing
      ? "bg-[#f6f7f9] dark:bg-white/[0.06] border border-[#e6e8ec] dark:border-white/10 text-gray-800 dark:text-gray-200 focus:border-[#c8933a] dark:focus:border-[#c8933a] focus:shadow-[0_0_0_3px_rgba(200,147,58,0.15)] focus:bg-white dark:focus:bg-white/[0.09]"
      : "bg-transparent border border-transparent text-gray-800 dark:text-gray-200 cursor-default select-none"
  } placeholder:text-[#94a3b8] dark:placeholder:text-gray-600`;

// The server sends { city, area, lat, lng }. Older saved logins may still hold plain text.
const cityOf = (location) =>
  typeof location === "string" ? location : location?.city || "";

const Profile = () => {
  const { user, updateProfile } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [form, setForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    city: cityOf(user?.location),
    address: user?.address || "",
    bio: user?.bio || "",
    activeMode: user?.activeMode || "hirer",
    workerCategory: user?.workerProfile?.category || "",
    workerCustomCategory: user?.workerProfile?.customCategory || "",
    profileImage: user?.profileImage || "",
  });

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      name: user?.name || prev.name,
      email: user?.email || prev.email,
      phone: user?.phone || prev.phone,
      activeMode: user?.activeMode || prev.activeMode,
    }));
  }, [user?.activeMode, user?.name]);

  const workerOptions = useMemo(
    () => JOB_CATEGORY_GROUPS.flatMap((g) => g.options),
    [],
  );

  const onFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () =>
      setForm((p) => ({ ...p, profileImage: String(reader.result || "") }));
    reader.readAsDataURL(file);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      name: form.name,
      email: form.email,
      phone: form.phone,
      // An unchanged city keeps its place on the map. A new one is sent as plain text.
      location:
        form.city === cityOf(user?.location) ? user?.location : form.city,
      address: form.address,
      bio: form.bio,
      activeMode: form.activeMode,
      profileImage: form.profileImage,
    };
    const result = await updateProfile(payload);
    if (result.success && form.activeMode === "worker" && user?.workerProfile) {
      await workerService.createWorkerProfile({
        ...user.workerProfile,
        category: form.workerCategory || user.workerProfile.category,
        customCategory:
          form.workerCategory === "Other" ? form.workerCustomCategory : "",
        serviceAreas: user.workerProfile.serviceAreas || [
          form.city || "",
        ],
      });
    }
    setSaving(false);
    if (result.success) {
      setIsEditing(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    }
  };

  const initial = (form.name || "U")[0].toUpperCase();

  return (
    <Page width="3xl">
      {/* Success toast */}
      <AnimatePresence>
        {saveSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.96 }}
            className="fixed top-[calc(var(--header-h)+0.75rem)] left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-emerald-500 text-white px-5 py-3 rounded-2xl shadow-xl shadow-emerald-500/25 text-sm font-semibold"
          >
            <DoneIcon className="w-4 h-4" />
            Profile saved successfully
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <motion.div
        {...stagger(0)}
        className="flex items-center justify-between mb-8"
      >
        <div>
          <h1 className="text-3xl font-black text-gray-900 dark:text-white">
            My Profile
          </h1>
        </div>
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          type="button"
          onClick={() => setIsEditing((p) => !p)}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl font-bold text-sm transition-all duration-300 ${
            isEditing
              ? "bg-[#f6f7f9] dark:bg-white/[0.06] border border-[#e6e8ec] dark:border-white/10 text-[#6b7280] hover:border-[#c8933a]/40 hover:text-[#c8933a]"
              : "bg-gradient-to-br from-[#d4963e] to-[#b86e2a] text-white shadow-lg shadow-[#c8833a]/25 hover:shadow-[#c8833a]/40"
          }`}
        >
          {isEditing ? (
            <>
              <CloseIcon className="w-4 h-4" />
              Cancel
            </>
          ) : (
            <>
              <EditIcon className="w-4 h-4" />
              Edit Profile
            </>
          )}
        </motion.button>
      </motion.div>

      <form onSubmit={handleSave}>
        {/* Avatar card */}
        <motion.div
          {...stagger(1)}
          className="bg-white dark:bg-white/[0.04] rounded-3xl border border-[#e6e8ec] dark:border-white/8 p-7 shadow-sm mb-5"
        >
          <div className="flex items-center gap-5">
            <div className="relative flex-shrink-0">
              <div className="w-20 h-20 rounded-3xl overflow-hidden bg-gradient-to-br from-[#d4963e] to-[#b86e2a] flex items-center justify-center shadow-md shadow-[#c8833a]/20">
                {form.profileImage ? (
                  <img
                    src={form.profileImage}
                    alt="Profile"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-white font-black text-3xl">
                    {initial}
                  </span>
                )}
              </div>
              {isEditing && (
                <label className="absolute -bottom-1 -right-1 w-7 h-7 rounded-xl bg-white dark:bg-[#141824] border border-[#e6e8ec] dark:border-white/10 flex items-center justify-center cursor-pointer shadow-sm hover:border-[#c8933a]/50 transition-colors duration-200">
                  <CameraIcon className="w-3.5 h-3.5 text-[#c8933a]" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={onFileChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <div>
              <p className="font-black text-xl text-gray-900 dark:text-white">
                {form.name || "Your Name"}
              </p>
              <p className="text-sm text-[#6b7280] mt-0.5">{form.email}</p>
              <div className="flex items-center gap-2 mt-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold capitalize ${
                    user?.activeMode === "worker"
                      ? "bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400"
                      : "bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400"
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                  {user?.activeMode || "No mode set"}
                </span>
                {user?.isVerified && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold">
                    <DoneIcon className="w-3 h-3" />
                    Verified
                  </span>
                )}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Personal Info */}
        <motion.div
          {...stagger(2)}
          className="bg-white dark:bg-white/[0.04] rounded-3xl border border-[#e6e8ec] dark:border-white/8 p-7 shadow-sm mb-5"
        >
          <h2 className="text-sm font-bold text-[#6b7280] mb-5">
            Personal Information
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Full Name">
              <div className="relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none">
                  <ProfileIcon className={`w-4 h-4 transition-colors duration-300 ${focusedField === "name" ? "text-[#c8933a]" : "text-[#94a3b8] dark:text-gray-600"}`} />
                </div>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, name: e.target.value }))
                  }
                  onFocus={() => setFocusedField("name")}
                  onBlur={() => setFocusedField(null)}
                  disabled={!isEditing}
                  className={inputCls(isEditing) + " pl-11"}
                  placeholder="Your full name"
                />
              </div>
            </Field>

            <Field label="Email Address">
              <div className="relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none">
                  <EmailIcon className={`w-4 h-4 transition-colors duration-300 ${focusedField === "email" ? "text-[#c8933a]" : "text-[#94a3b8] dark:text-gray-600"}`} />
                </div>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, email: e.target.value }))
                  }
                  onFocus={() => setFocusedField("email")}
                  onBlur={() => setFocusedField(null)}
                  disabled={!isEditing}
                  className={inputCls(isEditing) + " pl-11"}
                  placeholder="you@example.com"
                />
              </div>
            </Field>

            <Field label="Phone Number">
              <div className="relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none">
                  <PhoneIcon className={`w-4 h-4 transition-colors duration-300 ${focusedField === "phone" ? "text-[#c8933a]" : "text-[#94a3b8] dark:text-gray-600"}`} />
                </div>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, phone: e.target.value }))
                  }
                  onFocus={() => setFocusedField("phone")}
                  onBlur={() => setFocusedField(null)}
                  disabled={!isEditing}
                  className={inputCls(isEditing) + " pl-11"}
                  placeholder="+91 98765 43210"
                />
              </div>
            </Field>

            <Field label="City / Area">
              <div className="relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none">
                  <LocationIcon className={`w-4 h-4 transition-colors duration-300 ${focusedField === "location" ? "text-[#c8933a]" : "text-[#94a3b8] dark:text-gray-600"}`} />
                </div>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, city: e.target.value }))
                  }
                  onFocus={() => setFocusedField("location")}
                  onBlur={() => setFocusedField(null)}
                  disabled={!isEditing}
                  className={inputCls(isEditing) + " pl-11"}
                  placeholder="Delhi, Mumbai, Bengaluru…"
                />
              </div>
            </Field>

            <Field label="Full Address">
              <div className="md:col-span-2 relative">
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, address: e.target.value }))
                  }
                  onFocus={() => setFocusedField("address")}
                  onBlur={() => setFocusedField(null)}
                  disabled={!isEditing}
                  className={inputCls(isEditing)}
                  placeholder="Street, locality, city…"
                />
              </div>
            </Field>
          </div>
        </motion.div>

        {/* Mode & Worker Settings */}
        <motion.div
          {...stagger(3)}
          className="bg-white dark:bg-white/[0.04] rounded-3xl border border-[#e6e8ec] dark:border-white/8 p-7 shadow-sm mb-5"
        >
          <h2 className="text-sm font-bold text-[#6b7280] mb-5">
            Mode & Role
          </h2>

          <Field label="Active Mode">
            <div className="flex gap-3">
              {["worker", "hirer"].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  disabled={!isEditing}
                  onClick={() =>
                    isEditing && setForm((p) => ({ ...p, activeMode: mode }))
                  }
                  className={`flex-1 py-3 rounded-2xl text-sm font-bold capitalize transition-all duration-300 ${
                    form.activeMode === mode
                      ? "bg-gradient-to-br from-[#d4963e] to-[#b86e2a] text-white shadow-md shadow-[#c8833a]/20"
                      : "bg-[#f6f7f9] dark:bg-white/[0.04] border border-[#e6e8ec] dark:border-white/10 text-[#6b7280] hover:border-[#c8933a]/40"
                  } ${!isEditing ? "cursor-default" : "cursor-pointer"}`}
                >
                  <span className="inline-flex items-center justify-center gap-2">
                    {mode === "worker" ? <WorkerIcon className="w-4 h-4" /> : <HirerIcon className="w-4 h-4" />}
                    {mode === "worker" ? "Worker" : "Hirer"}
                  </span>
                </button>
              ))}
            </div>
          </Field>

          <AnimatePresence>
            {form.activeMode === "worker" && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                className="mt-4 overflow-hidden"
              >
                <Field label="Worker Category">
                  <div className="relative">
                    <select
                      value={form.workerCategory}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          workerCategory: e.target.value,
                        }))
                      }
                      disabled={!isEditing}
                      className={
                        inputCls(isEditing) + " appearance-none pr-10"
                      }
                    >
                      <option value="">Select a category</option>
                      {workerOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none">
                      <ExpandIcon className="w-4 h-4 text-[#94a3b8]" />
                    </div>
                  </div>
                </Field>

                <AnimatePresence>
                  {form.workerCategory === "Other" && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-4 overflow-hidden"
                    >
                      <Field label="Custom Category">
                        <input
                          type="text"
                          value={form.workerCustomCategory}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              workerCustomCategory: e.target.value,
                            }))
                          }
                          disabled={!isEditing}
                          className={inputCls(isEditing)}
                          placeholder="Describe your work…"
                        />
                      </Field>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Bio */}
        <motion.div
          {...stagger(4)}
          className="bg-white dark:bg-white/[0.04] rounded-3xl border border-[#e6e8ec] dark:border-white/8 p-7 shadow-sm mb-6"
        >
          <h2 className="text-sm font-bold text-[#6b7280] mb-5">
            About You
          </h2>
          <Field label="Bio / Description">
            <div className="relative">
              <textarea
                value={form.bio}
                onChange={(e) =>
                  setForm((p) => ({ ...p, bio: e.target.value }))
                }
                onFocus={() => setFocusedField("bio")}
                onBlur={() => setFocusedField(null)}
                disabled={!isEditing}
                rows={4}
                maxLength={300}
                className={`${inputCls(isEditing)} resize-none`}
                placeholder="Tell hirers or workers about yourself…"
              />
              {isEditing && (
                <p className="text-[10px] text-[#94a3b8] dark:text-gray-600 text-right mt-1">
                  {form.bio.length}/300
                </p>
              )}
            </div>
          </Field>
        </motion.div>

        {/* Save Button */}
        <AnimatePresence>
          {isEditing && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.3 }}
            >
              <motion.button
                whileHover={{ scale: 1.01, y: -1 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={saving}
                className="w-full rounded-2xl py-4 font-bold text-sm text-white bg-gradient-to-br from-[#d4963e] to-[#b86e2a] shadow-lg shadow-[#c8833a]/25 hover:shadow-xl hover:shadow-[#c8833a]/35 transition-all duration-300 disabled:opacity-60"
              >
                <AnimatePresence mode="wait">
                  {saving ? (
                    <motion.span
                      key="saving"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex items-center justify-center gap-2.5"
                    >
                      <LoadingIcon className="animate-spin w-4 h-4" />
                      Saving…
                    </motion.span>
                  ) : (
                    <motion.span
                      key="save"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex items-center justify-center gap-2.5"
                    >
                      <CheckIcon className="w-4 h-4" />
                      Save Profile
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </form>
    </Page>
  );
};

export default Profile;
