import React, { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { AuthService } from '../../services/authService';
import { ApiError } from '../../services/apiClient';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);
    setRequestId(null);

    try {
      await AuthService.login({
        email: email.trim().toLowerCase(),
        password,
      });

      const user = await AuthService.getMe();
      const role = (user.role || 'PATIENT').toLowerCase();
      
      const from = (location.state as any)?.from?.pathname;
      if (from && from !== '/login') {
        navigate(from, { replace: true });
      } else {
        navigate(`/${role}/dashboard`, { replace: true });
      }
    } catch (err: any) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message || 'Authentication failed. Please check your credentials.');
        setRequestId(err.requestId || null);
      } else {
        setErrorMessage(err?.message || 'An unexpected error occurred during login. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F8FC] text-[#102A43] antialiased flex items-center justify-center p-4 md:p-8">
      {/* Login Container */}
      <main className="w-full max-w-[1000px] bg-white rounded-xl shadow-[0_2px_12px_rgba(11,42,74,0.08)] border border-[#D9E3EE] flex overflow-hidden">
        {/* Left Side: Form */}
        <section className="w-full lg:w-1/2 p-6 md:p-12 flex flex-col justify-center">
          {/* Branding */}
          <div className="mb-6 flex items-center gap-3">
            <div className="w-10 h-10 bg-[#0B2A4A] rounded-lg flex items-center justify-center shadow-xs">
              <span className="material-symbols-outlined text-white text-2xl">local_hospital</span>
            </div>
            <h1 className="text-xl font-extrabold text-[#0B2A4A] tracking-tight">CarePoint Operations</h1>
          </div>

          {/* Header */}
          <div className="mb-6">
            <h2 className="text-2xl md:text-3xl font-extrabold text-[#102A43] mb-1">Welcome back</h2>
            <p className="text-xs text-[#52667A]">
              Enter your clinical credentials to sign in to your portal.
            </p>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div className="mb-6 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start gap-2">
              <span className="material-symbols-outlined text-rose-600 text-sm mt-0.5">error</span>
              <div className="flex-1">
                <p className="font-semibold">{errorMessage}</p>
                {requestId && (
                  <p className="text-[10px] text-rose-600 mt-1">Request ID: {requestId}</p>
                )}
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4 w-full">
            {/* Email Field */}
            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1.5" htmlFor="email">
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <span className="material-symbols-outlined text-[#718096] text-lg">mail</span>
                </div>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@clinic.com"
                  className="block w-full pl-10 pr-3 py-2 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-sm text-[#102A43] focus:ring-2 focus:ring-[#0B2A4A] focus:border-[#0B2A4A] transition-colors placeholder:text-[#94A3B8]"
                  required
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1.5" htmlFor="password">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <span className="material-symbols-outlined text-[#718096] text-lg">lock</span>
                </div>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="block w-full pl-10 pr-3 py-2 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-sm text-[#102A43] focus:ring-2 focus:ring-[#0B2A4A] focus:border-[#0B2A4A] transition-colors"
                  required
                />
              </div>
            </div>

            {/* Actions Row */}
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center">
                <input
                  id="remember-me"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-[#D9E3EE] text-[#0B2A4A] focus:ring-[#0B2A4A] cursor-pointer"
                />
                <label htmlFor="remember-me" className="ml-2 text-[#52667A] cursor-pointer">
                  Remember me
                </label>
              </div>
              <Link to="/forgot-password" className="text-[#0B2A4A] hover:underline font-semibold">
                Forgot password?
              </Link>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex justify-center items-center py-2.5 px-4 rounded-lg shadow-xs text-xs font-bold text-white bg-[#0B2A4A] hover:bg-[#123B63] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0B2A4A] transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  <span>Signing in...</span>
                </span>
              ) : (
                'Sign in to Portal'
              )}
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-[#52667A] space-y-1">
            <p>
              Don't have an account?{' '}
              <Link to="/register" className="text-[#0B2A4A] hover:underline font-bold">
                Register as Patient
              </Link>
            </p>
            <p>
              Need help?{' '}
              <a href="#support" className="text-[#0B2A4A] hover:underline font-medium">
                Contact Clinic IT Support
              </a>
            </p>
          </div>
        </section>

        {/* Right Side: Healthcare Visual Section */}
        <section className="hidden lg:block w-1/2 relative bg-[#0B2A4A] overflow-hidden">
          <img
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuCve2a7KtV4juG6IdDWN5mfBPULjeQk8EWQ71Cq0Cn5appw6ll0W0r1pQ_T2ofplRtf2yJoGJz7vaH16t_1ar-b7ulqJoFQsqbHIDelPO6PD4Ih-I2MCWRtsmiTfOK5GUWQOLOL60oJPUK-au_e7izas_W4gg2l0vC3biAbSPYFGQIsuueYYbQH78oSoiJpaP7mlKEzWL_OUIxjAdm_I0RfezsQ3yl5_xmXr6zyRa7jiiHu_RHK2BSx"
            alt="Clinic Interior"
            className="absolute inset-0 w-full h-full object-cover opacity-35Mix mix-blend-overlay"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#071D33] via-[#0B2A4A]/80 to-transparent"></div>
          <div className="absolute bottom-0 left-0 p-10 w-full text-white">
            <blockquote className="text-sm font-medium leading-relaxed text-white/90 italic mb-6">
              "Streamlining patient care through intuitive technology. Empowering providers to focus on what matters most."
            </blockquote>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white/20 overflow-hidden flex-shrink-0 border border-white/30">
                <img
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuCi7HYnBvxNSApG7XZyW7kh2u71Zh4lqnGQmZsyBRuqop7aZy_kn8it3UdqfFyUrPJlcRyv-cSP9ZKGmdNkXh-9z9HNvuw-pcxOz75YXKFbuSrgFGGbt2ocNa5GiS6HsJJMdV57VO2zxs5LYkoL3k9DXDGRzsdufsPr1iU0VwE1oKSFZEl3Ho3VIUXyKpFX2ehSluCQ_e2b8LFLLXb_eElbUrrI6lZMLdM4T1-I55EENbImEbhODCxe"
                  alt="Dr. Sarah Jenkins"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <p className="text-xs font-bold text-white">Dr. Sarah Jenkins</p>
                <p className="text-[10px] text-white/80">Chief Medical Officer</p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
