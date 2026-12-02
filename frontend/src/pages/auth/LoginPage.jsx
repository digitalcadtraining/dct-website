import { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { catiaLoginDestination } from "../../utils/catiaResume.mjs";
import { useAuth } from "../../context/AuthContext.jsx";
import { authApi } from "../../services/api.js";
import { Button } from "../../components/ui/index.jsx";
import AuthHero from "../../components/shared/AuthHero.jsx";
import StudentIdentityInput, { loginIdentifier } from "../../components/shared/StudentIdentityInput.jsx";
import { motion } from "framer-motion";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [emailOrPhone, setEmailOrPhone] = useState("");
  const [country, setCountry] = useState("IN");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setErr("");

    // Read what the browser actually submitted, including password-manager autofill.
    const fields = new FormData(e.currentTarget);
    const submittedIdentity = String(fields.get("username") ?? emailOrPhone);
    const submittedPassword = String(fields.get("password") ?? password);
    const submittedCountry = String(fields.get("country") ?? country);
    if (!submittedIdentity.trim() || !submittedPassword) {
      return setErr("Please enter email/phone and password.");
    }

    setLoading(true);

    try {
      const res = await authApi.login(loginIdentifier(submittedIdentity, submittedCountry), submittedPassword);
      const role = String(res.data?.user?.role || "student").toLowerCase();

      if (role === "admin") return setErr("Please use the admin login portal.");
      if (role === "tutor") return setErr("This is a tutor account. Please use Tutor Login below.");
      if (role !== "student") return setErr("This login is only for students.");

      login(res.data, role);
      navigate(catiaLoginDestination(location.state?.from), { replace: true });
    } catch (e) {
      setErr(e.message || "Login failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-screen flex">
      <motion.div
        className="flex-1 flex flex-col items-center justify-center px-6 sm:px-12 bg-white overflow-y-auto"
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="w-full max-w-sm">
          <Link to="/" className="flex flex-col items-center mb-8">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center font-black text-2xl text-white mb-3 shadow-lg"
              style={{ background: "linear-gradient(135deg, #007BBF, #003C6E)" }}
            >
              D
            </div>
            <p className="text-sm font-bold tracking-widest text-dct-dark">
              <span className="font-black">DIGITAL</span>
              <span className="text-dct-primary font-black">CAD</span>
            </p>
          </Link>

          <h1 className="text-2xl font-bold text-dct-dark mb-1 text-center">Student Login</h1>
          <p className="text-sm text-dct-lightgray text-center mb-6">Sign in to continue learning</p>

          <form onSubmit={handleLogin} className="space-y-4">
            <StudentIdentityInput value={emailOrPhone} onChange={setEmailOrPhone} country={country} onCountryChange={setCountry} disabled={loading} />
            <div className="w-full">
              <label htmlFor="dct-student-password" className="block text-sm font-semibold text-dct-dark mb-1.5">Password</label>
              <div className="relative">
                <input id="dct-student-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" autoCapitalize="none" spellCheck={false} placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)} className="dct-input pr-16" />
                <button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-dct-primary">{showPassword ? "Hide" : "Show"}</button>
              </div>
            </div>

            {err && <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3"><p className="text-red-600 text-sm text-center">{err}</p></div>}

            <div className="flex justify-end">
              <button type="button" onClick={() => navigate("/auth/forgot-password")} className="text-sm font-semibold text-dct-primary hover:underline bg-transparent border-0 cursor-pointer">
                Forgot Password?
              </button>
            </div>

            <Button type="submit" fullWidth size="lg" disabled={loading}>{loading ? "Signing in…" : "Sign In"}</Button>
          </form>

          <p className="text-center text-sm text-dct-gray mt-5">
            New student? <Link to="/auth/register" className="text-dct-primary font-bold hover:underline">Create Account</Link>
          </p>

          <div className="mt-5 pt-5 border-t border-gray-100 text-center">
            <p className="text-xs text-dct-lightgray mb-2">Are you a tutor?</p>
            <Link to="/auth/tutor-login" className="inline-flex justify-center items-center w-full rounded-xl border border-dct-primary px-4 py-3 text-sm font-bold text-dct-primary hover:bg-blue-50 transition-colors">
              Tutor Login
            </Link>
          </div>
        </div>
      </motion.div>
      <AuthHero />
    </div>
  );
}
