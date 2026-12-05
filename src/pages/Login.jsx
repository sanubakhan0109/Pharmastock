import { useState } from 'react';
import { ArrowRight, Building2, LockKeyhole, Mail, Pill, ShieldCheck, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [pharmacyName, setPharmacyName] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await signIn(email.trim(), password);
        navigate('/', { replace: true });
      } else {
        const result = await signUp({
          email: email.trim(),
          password,
          fullName: fullName.trim(),
          pharmacyName: pharmacyName.trim(),
        });
        if (result.session) {
          navigate('/', { replace: true });
        } else {
          setMessage('Registration successful. Check your email to confirm your account, then sign in.');
          setMode('login');
          setPassword('');
        }
      }
    } catch (submitError) {
      setError(submitError.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setMessage('');
  };

  return (
    <main className="min-h-screen bg-[#F3F7F4] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl min-h-[620px] bg-white rounded-3xl shadow-xl border border-emerald-950/5 overflow-hidden grid lg:grid-cols-2">
        <section className="hidden lg:flex flex-col justify-between bg-[#174C35] text-white p-10 xl:p-14 relative overflow-hidden">
          <div className="absolute -right-24 -top-20 w-80 h-80 rounded-full border border-white/10" />
          <div className="absolute -right-12 -top-8 w-56 h-56 rounded-full border border-white/10" />
          <div className="relative">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#2E8054] flex items-center justify-center border border-white/15">
                <Pill className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xl font-bold tracking-tight">PharmaStock</div>
                <div className="text-xs text-emerald-100/75">Pharmacy Inventory Management</div>
              </div>
            </div>
          </div>

          <div className="relative max-w-md">
            <div className="w-12 h-1 rounded-full bg-emerald-300 mb-6" />
            <h1 className="text-4xl xl:text-5xl font-bold leading-tight tracking-tight">
              Everything your pharmacy needs, in one place.
            </h1>
            <p className="mt-5 text-emerald-100/80 leading-relaxed">
              Keep products, batches, suppliers, expiry dates and daily operations organized from one secure dashboard.
            </p>
          </div>

          <div className="relative flex items-center gap-2 text-sm text-emerald-100/80">
            <ShieldCheck className="w-4 h-4" />
            <span>Secure access for your pharmacy team</span>
          </div>
        </section>

        <section className="flex items-center justify-center p-6 sm:p-10 lg:p-12">
          <div className="w-full max-w-md">
            <div className="lg:hidden flex items-center gap-3 mb-10">
              <div className="w-11 h-11 rounded-xl bg-[#174C35] flex items-center justify-center text-white">
                <Pill className="w-5 h-5" />
              </div>
              <div className="text-lg font-bold text-[#174C35]">PharmaStock</div>
            </div>

            <div className="mb-8">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#2E8054]">
                Admin Portal
              </p>
              <h2 className="mt-2 text-3xl font-bold text-[#202A25]">
                {mode === 'login' ? 'Welcome back' : 'Create your account'}
              </h2>
              <p className="mt-2 text-sm text-[#7B8580]">
                {mode === 'login'
                  ? 'Sign in to manage your pharmacy inventory.'
                  : 'Register an administrator profile for your pharmacy.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F3F7F4] mb-6">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  mode === 'login' ? 'bg-white text-[#174C35] shadow-sm' : 'text-[#7B8580]'
                }`}
              >
                Admin Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  mode === 'signup' ? 'bg-white text-[#174C35] shadow-sm' : 'text-[#7B8580]'
                }`}
              >
                Register
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <>
                  <label className="block">
                    <span className="block text-xs font-semibold text-[#46524B] mb-1.5">Full Name</span>
                    <span className="relative block">
                      <UserRound className="w-4 h-4 text-[#89938D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        autoComplete="name"
                        value={fullName}
                        onChange={(event) => setFullName(event.target.value)}
                        placeholder="Your name"
                        required
                        className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-gray-200 text-sm outline-none focus:border-[#2E8054] focus:ring-2 focus:ring-[#2E8054]/15"
                      />
                    </span>
                  </label>
                  <label className="block">
                    <span className="block text-xs font-semibold text-[#46524B] mb-1.5">Pharmacy Name</span>
                    <span className="relative block">
                      <Building2 className="w-4 h-4 text-[#89938D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={pharmacyName}
                        onChange={(event) => setPharmacyName(event.target.value)}
                        placeholder="Your pharmacy"
                        className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-gray-200 text-sm outline-none focus:border-[#2E8054] focus:ring-2 focus:ring-[#2E8054]/15"
                      />
                    </span>
                  </label>
                </>
              )}

              <label className="block">
                <span className="block text-xs font-semibold text-[#46524B] mb-1.5">Email Address</span>
                <span className="relative block">
                  <Mail className="w-4 h-4 text-[#89938D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="admin@example.com"
                    required
                    className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-gray-200 text-sm outline-none focus:border-[#2E8054] focus:ring-2 focus:ring-[#2E8054]/15"
                  />
                </span>
              </label>

              <label className="block">
                <span className="block text-xs font-semibold text-[#46524B] mb-1.5">Password</span>
                <span className="relative block">
                  <LockKeyhole className="w-4 h-4 text-[#89938D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    minLength={6}
                    required
                    className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-gray-200 text-sm outline-none focus:border-[#2E8054] focus:ring-2 focus:ring-[#2E8054]/15"
                  />
                </span>
              </label>

              {error && (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
                  {error}
                </p>
              )}
              {message && (
                <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800">
                  {message}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#2E8054] hover:bg-[#174C35] text-white py-3.5 text-sm font-semibold shadow-sm transition-colors disabled:opacity-60"
              >
                {submitting
                  ? mode === 'login' ? 'Signing in...' : 'Creating account...'
                  : mode === 'login' ? 'Sign In to Dashboard' : 'Create Admin Account'}
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            <p className="mt-7 text-center text-xs text-[#89938D]">
              Protected by Supabase Authentication and PostgreSQL RLS policies.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
