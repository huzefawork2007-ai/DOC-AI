import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
  };

  return (
    <div className="min-h-screen bg-[#F5F8FC] text-[#102A43] flex items-center justify-center p-4 antialiased">
      <div className="w-full max-w-md bg-white rounded-xl shadow-[0_2px_12px_rgba(11,42,74,0.08)] border border-[#D9E3EE] p-6 md:p-8">
        <div className="text-center mb-6">
          <div className="w-12 h-12 bg-[#0B2A4A] text-white rounded-xl flex items-center justify-center mx-auto mb-3 shadow-xs">
            <span className="material-symbols-outlined text-2xl">lock_reset</span>
          </div>
          <h1 className="text-xl font-extrabold text-[#102A43]">Reset Password</h1>
          <p className="text-xs text-[#52667A] mt-1">
            Enter your email or phone registered with CarePoint Operations to receive password recovery instructions.
          </p>
        </div>

        {sent ? (
          <div className="text-center space-y-4">
            <div className="p-4 bg-[#EEF4FA] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] font-medium">
              Reset link sent! Please check your email or SMS inbox for instructions.
            </div>
            <button
              onClick={() => navigate('/login')}
              className="w-full py-2.5 bg-[#0B2A4A] text-white text-xs font-bold rounded-lg hover:bg-[#123B63] transition-colors shadow-xs"
            >
              Back to Sign In
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">Email or Phone</label>
              <input
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="patient@carepoint.demo"
                required
                className="w-full h-10 px-3 border border-[#D9E3EE] rounded-lg bg-[#F8FAFC] text-xs text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A] focus:border-[#0B2A4A]"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-[#0B2A4A] text-white text-xs font-bold rounded-lg hover:bg-[#123B63] transition-colors shadow-xs"
            >
              Send Reset Link
            </button>
            <div className="text-center">
              <Link to="/login" className="text-xs text-[#0B2A4A] font-bold hover:underline">
                Return to Login
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

