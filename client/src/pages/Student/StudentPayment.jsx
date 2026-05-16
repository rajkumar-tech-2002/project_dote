import { useState, useEffect, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import MainLayout from '../../components/layout/MainLayout';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
  Wallet,
  Loader,
  ArrowLeft,
  ShieldCheck,
  Lock,
  ExternalLink,
  CreditCard,
  Building2,
  AlertCircle,
} from 'lucide-react';

const MERCHANT_LABEL = 'DOTE — Tamil Nadu Admission';

function formatInr(n) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.max(0, Math.round(Number(n) || 0)));
}

const StudentPayment = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const state = location.state || {};
  const amountInr = Math.max(0, Math.round(Number(state.amountInr) || 0));
  const fullName = state.fullName || 'Applicant';
  const community = state.community || '';
  const noFeeCommunities = Array.isArray(state.noFeeCommunities) ? state.noFeeCommunities : [];
  const isAddonMode = !!state.isAddonMode;
  const newColleges = Array.isArray(state.newColleges) ? state.newColleges : [];
  const alreadyPaid = Number(state.alreadyPaid) || 0;

  const [checking, setChecking] = useState(true);
  const [orderId] = useState(() => `ORD${Date.now().toString(36).toUpperCase()}`);

  const feeLabel = useMemo(() => formatInr(amountInr), [amountInr]);
  const communityUpper = community.trim().toUpperCase();
  const isStatutoryFree = noFeeCommunities.includes(communityUpper);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await axios.get('/api/student/me', {
          withCredentials: true,
          validateStatus: (status) => status === 200 || status === 404,
        });
        if (cancelled) return;
        if (res.status === 404) {
          toast.error('No student application found. Please log in again.');
          navigate('/login', { replace: true });
          return;
        }
        /* 
        Removing this check to allow payments for "Update College" mode 
        even if the application is already submitted.
        */
        /*
        if (res.data?.isSubmitted) {
          toast.info('Your application is already submitted.');
          navigate('/student/my-application', { replace: true });
          return;
        }
        */
        if (isStatutoryFree) {
          toast.info('No payment is required for your community. Confirm submission from step 9 of the application.');
          navigate('/student/apply', { replace: true });
          return;
        }
        if (amountInr <= 0) {
          toast.error('Invalid payment session. Use Confirm submission on the application review step.');
          navigate('/student/apply', { replace: true });
          return;
        }
      } catch {
        navigate('/login', { replace: true });
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [amountInr, navigate, isStatutoryFree]);

  const handleProceedToPayment = () => {
    // Redirect to the backend endpoint which will handle encryption and CCAvenue redirect
    let url = `${axios.defaults.baseURL || ''}/api/payment/initiate?amount=${amountInr}&orderId=${orderId}`;
    if (isAddonMode) {
      url += `&isAddon=true&newColleges=${newColleges.join(',')}`;
    }
    window.location.href = url;
  };

  if (checking) {
    return (
      <MainLayout role="student">
        <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3 text-slate-500">
          <Loader className="animate-spin text-blue-600" size={36} />
          <p className="text-[10px] font-black uppercase tracking-[0.2em]">Preparing Payment Session…</p>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout role="student">
      <div className="max-w-4xl mx-auto px-4 py-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <Link
          to="/student/apply"
          className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-blue-600 hover:text-blue-700 mb-8"
        >
          <ArrowLeft size={16} strokeWidth={2.5} />
          Back to review
        </Link>

        <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="bg-slate-900 px-5 py-6 sm:px-8 sm:py-8 text-white relative">
            <div className="absolute top-0 right-0 p-8 opacity-10">
                <CreditCard size={120} />
            </div>
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
                  <Lock size={18} className="text-white" />
                </div>
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-400">
                  Secure Checkout Process
                </p>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tighter">
                {isAddonMode ? 'Addon College Payment' : 'Application Payment'}
              </h2>
              <p className="text-slate-400 text-sm font-medium mt-1">Merchant: {MERCHANT_LABEL}</p>
            </div>
          </div>

          <div className="p-4 sm:p-8 md:p-12">
            <div className="grid md:grid-cols-2 gap-8 md:gap-12">
              {/* Left Column: Summary */}
              <div className="space-y-8">
                <div>
                  <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-4">
                    Payment Order Summary
                  </h3>
                  <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100">
                    <div className="flex justify-between items-start mb-6">
                      <span className="text-sm font-bold text-slate-500 uppercase">Net Balance to Pay</span>
                      <Wallet className="text-blue-600" size={24} />
                    </div>
                    <p className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight mb-2">
                      {feeLabel}
                    </p>
                    {alreadyPaid > 0 && (
                      <div className="mt-4 space-y-1 border-t border-slate-200 pt-4">
                        <div className="flex justify-between text-[10px] font-bold uppercase text-slate-400 tracking-widest">
                          <span>Total Required</span>
                          <span>{formatInr(amountInr + alreadyPaid)}</span>
                        </div>
                        <div className="flex justify-between text-[10px] font-bold uppercase text-emerald-600 tracking-widest">
                          <span>Already Paid</span>
                          <span>- {formatInr(alreadyPaid)}</span>
                        </div>
                      </div>
                    )}
                    <p className="text-xs text-slate-500 leading-relaxed font-medium mt-4">
                      {isAddonMode 
                        ? `Payment for adding ${newColleges.length} new college(s) to your existing application.`
                        : 'Total payable amount including all selected college preferences and base community fees.'}
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                    <div className="flex justify-between items-center py-3 border-b border-slate-100">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Order Reference</span>
                        <span className="text-sm font-mono font-bold text-slate-800">{orderId}</span>
                    </div>
                    <div className="flex justify-between items-center py-3 border-b border-slate-100">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Applicant Name</span>
                        <span className="text-sm font-bold text-slate-800">{fullName}</span>
                    </div>
                    {community && (
                        <div className="flex justify-between items-center py-3 border-b border-slate-100">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Community</span>
                            <span className="text-sm font-bold text-slate-800">{community}</span>
                        </div>
                    )}
                </div>
              </div>

              {/* Right Column: CTA */}
              <div className="flex flex-col justify-center">
                <div className="mb-8 p-6 bg-blue-50 border border-blue-100 rounded-2xl">
                    <div className="flex gap-3 mb-4">
                        <ShieldCheck className="text-blue-600 shrink-0" size={20} />
                        <h4 className="text-sm font-black text-blue-900 uppercase">Secure Redirect</h4>
                    </div>
                    <p className="text-xs text-blue-700 leading-relaxed font-medium">
                        You are about to be redirected to the CCAvenue secure payment gateway. Your payment information is encrypted and never stored on our servers.
                    </p>
                </div>

                <button
                  onClick={handleProceedToPayment}
                  className="group w-full bg-blue-600 hover:bg-blue-700 text-white py-5 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl shadow-blue-200 transition-all flex items-center justify-center gap-3 active:scale-[0.98]"
                >
                  Proceed to Payment
                  <ExternalLink size={18} className="group-hover:translate-x-1 transition-transform" />
                </button>

                <div className="mt-8 flex flex-col items-center gap-4">
                    <div className="flex items-center gap-6 opacity-40 grayscale">
                        <CreditCard size={32} />
                        <Building2 size={32} />
                        <Wallet size={32} />
                    </div>
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                        <Lock size={12} />
                        256-bit SSL Protected Transaction
                    </p>
                </div>
              </div>
            </div>

            {/* Note Section */}
            <div className="mt-12 pt-8 border-t border-slate-100">
                <div className="flex items-start gap-4 p-4 bg-amber-50 rounded-xl border border-amber-100">
                    <AlertCircle className="text-amber-600 shrink-0 mt-0.5" size={18} />
                    <div>
                        <h5 className="text-[10px] font-black text-amber-900 uppercase mb-1">Important Note</h5>
                        <p className="text-[11px] text-amber-800 leading-relaxed">
                            Please do not close this window or use the back button while the payment is being processed. 
                            If your payment is successful but you are not redirected back, please check your email for the payment confirmation.
                        </p>
                    </div>
                </div>
            </div>
          </div>
        </div>
        
        <p className="mt-8 text-center text-[10px] text-slate-400 font-bold uppercase tracking-widest">
            Official Admission Portal • Directorate of Technical Education (DOTE) 2026
        </p>
      </div>
    </MainLayout>
  );
};

export default StudentPayment;
