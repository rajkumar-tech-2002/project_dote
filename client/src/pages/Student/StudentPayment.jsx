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
  CheckCircle2,
  Printer,
} from 'lucide-react';

/** Same rule as ApplicationForm — these communities submit from step 9 without visiting this page. */
const STATUTORY_NO_FEE_COMMUNITIES = ['SC', 'SCA', 'ST'];

const MERCHANT_LABEL = 'DOTE — Tamil Nadu Admission';
const GATEWAY_STYLE = 'Secure Application Payment';

function formatInr(n) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.max(0, Math.round(Number(n) || 0)));
}

function buildTrackingId() {
  const t = Date.now().toString(36).toUpperCase();
  const r = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${t}${r}`;
}

function PaymentReceiptBlock({
  orderId,
  trackingId,
  bankRef,
  amountLabel,
  fullName,
  community,
  applicationNo,
  paymentModeLabel,
  onPrint,
}) {
  return (
    <div className="print-shadow rounded-2xl border border-slate-200 bg-white overflow-hidden print:border-0 print:shadow-none">
      <div className="bg-linear-to-r from-[#0a4d68] to-[#088395] px-6 py-4 text-white flex items-center justify-between gap-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.25em] text-teal-100/90">
            Payment successful
          </p>
          <p className="text-lg font-black tracking-tight">Transaction receipt</p>
        </div>
        <CheckCircle2 className="shrink-0 text-emerald-300" size={40} strokeWidth={2} />
      </div>
      <div className="p-6 md:p-8 space-y-5 text-sm">
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-4">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Order ID</p>
            <p className="font-mono font-bold text-slate-900 break-all">{orderId}</p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-4">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Tracking ID</p>
            <p className="font-mono font-bold text-slate-900 break-all">{trackingId}</p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-4">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Bank reference</p>
            <p className="font-mono font-bold text-slate-900">{bankRef}</p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-4">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Paid on</p>
            <p className="font-bold text-slate-900">
              {new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
            </p>
          </div>
        </div>
        <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/80 p-5">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-800 mb-2">
            Application number (generated after successful payment)
          </p>
          <p className="text-2xl md:text-3xl font-black tracking-wider text-emerald-950">{applicationNo}</p>
          <p className="text-xs text-emerald-900/80 mt-2">
            {fullName}
            {community ? (
              <>
                {' '}
                · Community <span className="font-bold">{community}</span>
              </>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap gap-4 justify-between items-end border-t border-slate-100 pt-5">
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Amount paid</p>
            <p className="text-2xl font-black text-slate-900">{amountLabel}</p>
            <p className="text-xs text-slate-500 mt-1">
              Via <span className="font-semibold text-slate-700">{paymentModeLabel}</span> (simulated)
            </p>
          </div>
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-black uppercase tracking-wider text-slate-700 hover:bg-slate-50 print:hidden"
          >
            <Printer size={16} />
            Print receipt
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Redirects to CCAvenue hosted checkout after basic session validation.
 */
const StudentPayment = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const state = location.state || {};
  const amountInr = Math.max(0, Math.round(Number(state.amountInr) || 10));
  const fullName = state.fullName || 'Applicant';
  const community = state.community || '';

  const [phase, setPhase] = useState('pay'); // pay | processing
  const [checking, setChecking] = useState(true);
  const [paying, setPaying] = useState(false);
  const [orderId] = useState(() => `ORD${Date.now().toString(36).toUpperCase()}`);

  const feeLabel = useMemo(() => formatInr(amountInr), [amountInr]);

  const communityUpper = community.trim().toUpperCase();
  const isStatutoryFree = STATUTORY_NO_FEE_COMMUNITIES.includes(communityUpper);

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
        if (res.data?.isSubmitted) {
          toast.info('Your application is already submitted.');
          navigate('/student/my-application', { replace: true });
          return;
        }
        if (isStatutoryFree) {
          toast.info(
            'No payment is required for your community. Confirm submission from step 9 of the application.'
          );
          navigate('/student/apply', { replace: true });
          return;
        }
        if (amountInr <= 0) {
          toast.error(
            'Invalid payment session. Use Confirm submission on the application review step.'
          );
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

  const handlePaymentInitiation = () => {
    setPaying(true);
    setPhase('processing');
    // Redirect to server endpoint which serves the CCAvenue auto-submitting form.
    window.location.href = `/api/payment/initiate?amount=${amountInr}`;
  };

  if (checking) {
    return (
      <MainLayout role="student">
        <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3 text-slate-500">
          <Loader className="animate-spin text-[#088395]" size={36} />
          <p className="text-[10px] font-black uppercase tracking-[0.2em]">Connecting to secure checkout…</p>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout role="student">
      <div className="max-w-5xl mx-auto px-4 py-6 md:py-10 print:py-4">
        <Link
          to="/student/apply"
          className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-[#0a4d68] hover:text-[#088395] mb-6 print:hidden"
        >
          <ArrowLeft size={16} strokeWidth={2.5} />
          Back to application
        </Link>

        {/* Gateway-style top bar */}
        <div className="rounded-t-2xl bg-linear-to-r from-[#063251] via-[#0a4d68] to-[#088395] px-5 py-4 md:px-8 flex flex-wrap items-center justify-between gap-4 text-white print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0 border border-white/20">
              <Lock size={22} className="text-teal-200" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.25em] text-teal-100/90 truncate">
                {GATEWAY_STYLE}
              </p>
              <p className="text-lg md:text-xl font-black tracking-tight truncate">{MERCHANT_LABEL}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold text-teal-100/95">
            <ShieldCheck size={18} />
            <span>256-bit SSL · PCI DSS ready</span>
          </div>
        </div>

        <div className="rounded-b-2xl border border-t-0 border-slate-200 bg-[#f4f8fb] shadow-xl overflow-hidden print:border print:shadow-none print:bg-white">
          {phase === 'processing' && (
            <div className="flex flex-col items-center justify-center py-24 px-6 text-center">
              <Loader className="animate-spin text-[#088395] mb-6" size={48} />
              <p className="text-lg font-black text-slate-800 mb-2">Processing your request...</p>
              <p className="text-sm text-slate-500 max-w-md">
                Please do not refresh. You are being securely redirected to CCAvenue...
              </p>
            </div>
          )}

          {phase === 'pay' && (
            <div className="flex flex-col md:flex-row items-stretch min-h-[400px]">
              {/* Order summary */}
              <aside className="w-full xl:w-5/12 p-8 md:p-12 bg-white border-b md:border-b-0 md:border-r border-slate-100 flex flex-col items-center justify-center text-center">
                <div className="w-20 h-20 rounded-full bg-slate-50 border border-slate-200 flex items-center justify-center mb-6 shadow-xs">
                  <Wallet className="text-[#088395]" strokeWidth={1.5} size={36} />
                </div>
                <p className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-2">
                  Total Payable
                </p>
                <p className="text-5xl font-black tracking-tight text-slate-800 mb-8">{feeLabel}</p>

                <div className="w-full text-left space-y-5 border-t-2 border-dashed border-slate-100 pt-8">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 font-bold uppercase tracking-wider text-[11px]">Order ID</span>
                    <span className="font-mono font-bold text-slate-800">{orderId}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 font-bold uppercase tracking-wider text-[11px]">Applicant Name</span>
                    <span className="font-bold text-slate-800 uppercase text-[13px]">{fullName}</span>
                  </div>
                  {community ? (
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-slate-500 font-bold uppercase tracking-wider text-[11px]">Community</span>
                      <span className="font-bold text-slate-800 tracking-wider text-sm">{community}</span>
                    </div>
                  ) : null}
                  {state.collegeCount ? (
                    <div className="flex justify-between items-center text-sm border-t border-slate-100 pt-3">
                      <span className="text-slate-500 font-bold uppercase tracking-wider text-[11px]">Selected Colleges</span>
                      <span className="font-bold text-slate-800">{state.collegeCount}</span>
                    </div>
                  ) : null}
                  {state.baseFee ? (
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-slate-500 font-bold uppercase tracking-wider text-[11px]">Fee per College</span>
                      <span className="font-bold text-slate-800">{formatInr(state.baseFee)}</span>
                    </div>
                  ) : null}
                </div>
              </aside>

              {/* Action area */}
              <section className="w-full xl:w-7/12 p-8 md:p-12 flex flex-col justify-center items-center bg-[#fafcfd]">
                <div className="max-w-md w-full text-center">
                  <h2 className="text-3xl font-black tracking-tight text-slate-800 mb-4">Ready to Pay?</h2>
                  <p className="text-[15px] font-medium text-slate-500 mb-10 leading-relaxed max-w-sm mx-auto">
                    You will be securely redirected to the CCAvenue payment gateway to complete your
                    transaction. You can pay using Credit Card, Debit Card, Net Banking, or UPI.
                  </p>

                  <button
                    onClick={handlePaymentInitiation}
                    disabled={paying}
                    className="group relative w-full flex items-center justify-center overflow-hidden rounded-2xl bg-slate-900 px-8 py-5 text-sm font-black uppercase tracking-[0.15em] text-white shadow-xl hover:bg-black focus:outline-hidden active:scale-95 transition-all disabled:opacity-50 disabled:pointer-events-none mb-6"
                  >
                    <span className="relative z-10 flex items-center gap-3">
                      Proceed to Pay Securely
                    </span>
                  </button>

                  <div className="flex items-center justify-center gap-3 opacity-50">
                    <Lock size={14} className="text-slate-400" />
                    <span className="text-xs font-bold uppercase tracking-widest text-slate-500">
                      100% Encrypted Connection
                    </span>
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>

        <p className="mt-6 text-center text-[10px] text-slate-400 print:hidden">
          Facilitated through a payment-gateway-style UI inspired by common Indian PG layouts (e.g.{' '}
          <a
            href="https://www.ccavenue.com/"
            target="_blank"
            rel="noreferrer"
            className="text-[#088395] font-semibold hover:underline"
          >
            CCAvenue
          </a>
          ). Replace with live merchant + API once credentials are available.
        </p>
      </div>
    </MainLayout>
  );
};

export default StudentPayment;