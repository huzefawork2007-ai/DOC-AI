import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AuthService } from '../../services/authService';
import { ApiError } from '../../services/apiClient';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [gender, setGender] = useState('male');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setRequestId(null);

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter your password.');
      return;
    }
    if (!consent) {
      setErrorMessage('Please agree to the terms to proceed with registration.');
      return;
    }
    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    setIsLoading(true);

    try {
      // 1. Register with backend as PATIENT
      await AuthService.register({
        email: email.trim().toLowerCase(),
        password,
        full_name: fullName.trim(),
        phone: mobile.trim() || undefined,
        dob: dob || undefined,
        gender: gender.toUpperCase(),
        role: 'PATIENT',
      });

      // 2. Automatically log in to obtain JWT session
      await AuthService.login({
        email: email.trim().toLowerCase(),
        password,
      });

      navigate('/patient/dashboard', { replace: true });
    } catch (err: any) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message || 'Registration failed. Please verify your details.');
        setRequestId(err.requestId || null);
      } else {
        setErrorMessage(err?.message || 'An unexpected error occurred during registration. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F8FC] text-[#102A43] flex items-center justify-center p-4 sm:p-6 antialiased">
      <div className="w-full max-w-lg bg-white rounded-xl shadow-[0_2px_12px_rgba(11,42,74,0.08)] border border-[#D9E3EE] overflow-hidden">
        {/* Header */}
        <div className="bg-[#EEF4FA] p-6 border-b border-[#D9E3EE] text-center">
          <div className="w-12 h-12 bg-[#0B2A4A] rounded-xl flex items-center justify-center mx-auto mb-3 shadow-xs">
            <span className="material-symbols-outlined text-white text-2xl">local_hospital</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#102A43]">Patient Registration</h1>
          <p className="text-xs text-[#52667A] mt-1">
            Create your CarePoint account to manage appointments and medical records.
          </p>
        </div>

        {/* Error Banner */}
        {errorMessage && (
          <div className="m-6 mb-0 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start gap-2">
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
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#102A43]" htmlFor="fullName">
                Full Name <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="fullName"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jane Doe"
                required
                className="w-full h-10 px-3 border border-[#D9E3EE] rounded-lg bg-[#F8FAFC] text-[#102A43] focus:outline-none focus:border-[#0B2A4A] focus:ring-1 focus:ring-[#0B2A4A] text-xs placeholder:text-[#94A3B8]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#102A43]" htmlFor="dob">
                Date of Birth
              </label>
              <input
                id="dob"
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full h-10 px-3 border border-[#D9E3EE] rounded-lg bg-[#F8FAFC] text-[#102A43] focus:outline-none focus:border-[#0B2A4A] focus:ring-1 focus:ring-[#0B2A4A] text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#102A43]" htmlFor="email">
                Email Address <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="patient@example.com"
                required
                className="w-full h-10 px-3 border border-[#D9E3EE] rounded-lg bg-[#F8FAFC] text-[#102A43] focus:outline-none focus:border-[#0B2A4A] focus:ring-1 focus:ring-[#0B2A4A] text-xs placeholder:text-[#94A3B8]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#102A43]" htmlFor="mobile">
                Mobile Number
              </label>
              <input
                id="mobile"
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="(555) 000-0000"
                className="w-full h-10 px-3 border border-[#D9E3EE] rounded-lg bg-[#F8FAFC] text-[#102A43] focus:outline-none focus:border-[#0B2A4A] focus:ring-1 focus:ring-[#0B2A4A] text-xs placeholder:text-[#94A3B8]"
              />
            </div>
          </div>

          {/* Gender */}
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-[#102A43]">
              Gender
            </label>
            <div className="flex gap-4 mt-2">
              <label className="flex items-center gap-2 text-xs cursor-pointer text-[#102A43]">
                <input
                  type="radio"
                  name="gender"
                  value="male"
                  checked={gender === 'male'}
                  onChange={() => setGender('male')}
                  className="text-[#0B2A4A] focus:ring-[#0B2A4A] w-4 h-4"
                />
                <span>Male</span>
              </label>
              <label className="flex items-center gap-2 text-xs cursor-pointer text-[#102A43]">
                <input
                  type="radio"
                  name="gender"
                  value="female"
                  checked={gender === 'female'}
                  onChange={() => setGender('female')}
                  className="text-[#0B2A4A] focus:ring-[#0B2A4A] w-4 h-4"
                />
                <span>Female</span>
              </label>
              <label className="flex items-center gap-2 text-xs cursor-pointer text-[#102A43]">
                <input
                  type="radio"
                  name="gender"
                  value="other"
                  checked={gender === 'other'}
                  onChange={() => setGender('other')}
                  className="text-[#0B2A4A] focus:ring-[#0B2A4A] w-4 h-4"
                />
                <span>Other</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#102A43]" htmlFor="password">
                Password <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 characters"
                required
                className="w-full h-10 px-3 border border-[#D9E3EE] rounded-lg bg-[#F8FAFC] text-[#102A43] focus:outline-none focus:border-[#0B2A4A] focus:ring-1 focus:ring-[#0B2A4A] text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#102A43]" htmlFor="confirmPassword">
                Confirm Password <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                required
                className="w-full h-10 px-3 border border-[#D9E3EE] rounded-lg bg-[#F8FAFC] text-[#102A43] focus:outline-none focus:border-[#0B2A4A] focus:ring-1 focus:ring-[#0B2A4A] text-xs"
              />
            </div>
          </div>

          {/* Consent */}
          <div className="pt-2 border-t border-[#D9E3EE]">
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                id="consent"
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                required
                className="mt-0.5 text-[#0B2A4A] focus:ring-[#0B2A4A] w-4 h-4 rounded border-[#D9E3EE]"
              />
              <span className="text-xs text-[#52667A]">
                I agree to the <a href="#terms" className="text-[#0B2A4A] font-semibold hover:underline">Terms of Service</a> and{' '}
                <a href="#privacy" className="text-[#0B2A4A] font-semibold hover:underline">Privacy Policy</a>, and consent to the processing of my health data. <span className="text-[#DC2626]">*</span>
              </span>
            </label>
          </div>

          {/* Actions */}
          <div className="pt-2 flex flex-col sm:flex-row gap-3 sm:justify-end">
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full sm:w-auto px-4 h-10 rounded-lg border border-[#D9E3EE] bg-white text-[#102A43] text-xs font-semibold hover:bg-[#EEF4FA] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full sm:w-auto px-6 h-10 rounded-lg bg-[#0B2A4A] text-white text-xs font-bold hover:bg-[#123B63] transition-colors shadow-xs disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  <span>Creating Account...</span>
                </>
              ) : (
                'Register'
              )}
            </button>
          </div>

          <p className="text-center text-xs text-[#52667A] mt-2">
            Already have an account?{' '}
            <Link to="/login" className="text-[#0B2A4A] font-bold hover:underline">
              Log in
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};
