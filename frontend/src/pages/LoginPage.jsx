import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Shield, Lock, Mail, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError, healthApi, isDemoMode } from '../api/client';
import { AlertBanner } from '../components/Feedback';

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectPath = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [health, setHealth] = useState(null);

  useEffect(() => {
    healthApi
      .check()
      .then((res) => setHealth(res))
      .catch(() => setHealth({ status: 'unreachable', database_connected: false }));
  }, []);

  if (isAuthenticated) {
    return <Navigate to={redirectPath} replace />;
  }

  const validateForm = () => {
    if (!email.trim()) return 'Email address is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Enter a valid email address.';
    if (!password) return 'Password is required.';
    if (password.length < 8) return 'Password must be at least 8 characters.';
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      toast.success('Signed in successfully.');
      navigate(redirectPath, { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="inline-flex p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 mb-3">
            <Shield className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">ShieldStack</h1>
          <p className="text-sm text-slate-400 mt-1">
            AI-Driven Software Security &amp; Reliability Platform
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-6 sm:p-8 shadow-xl space-y-5">
          <div>
            <h2 className="text-lg font-semibold text-white">Sign in to your workspace</h2>
            <p className="text-xs text-slate-400 mt-1">
              Analyze repositories, inspect scanner findings, and track remediation.
            </p>
          </div>

          {error && <AlertBanner type="error" message={error} />}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="developer@shieldstack.dev"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-10 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-10 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 font-semibold py-2.5 px-4 text-sm transition-colors"
            >
              <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {!isDemoMode && (
            <div className="pt-2 border-t border-slate-800 text-center text-sm text-slate-400">
              Don&apos;t have an account?{' '}
              <Link to="/register" className="text-cyan-400 hover:text-cyan-300 font-medium">
                Create an account
              </Link>
            </div>
          )}
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
          <span
            className={`w-2 h-2 rounded-full ${
              health === null
                ? 'bg-slate-600'
                : health.status === 'ok' && health.database_connected
                  ? 'bg-emerald-400'
                  : 'bg-amber-400'
            }`}
          />
          <span>
            {health === null
              ? 'Checking backend API...'
              : health.status === 'ok'
                ? `Backend API Online · PostgreSQL ${health.database_connected ? 'Connected' : 'Disconnected'}`
                : 'Backend API Unreachable'}
          </span>
        </div>
      </div>
    </div>
  );
}
