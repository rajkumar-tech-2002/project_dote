import { useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import MainLayout from '../../components/layout/MainLayout';
import { CheckCircle2, XCircle, ArrowRight, RefreshCcw, Clock, Download } from 'lucide-react';
import { downloadOfficialPDF } from '../../utils/pdfDownload';

const PaymentStatus = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const query = new URLSearchParams(location.search);

  // Read URL params
  const initialStatus = query.get('status');
  const initialAppNo = query.get('appNo');
  const initialTrackingId = query.get('trackingId');
  const orderId = query.get('orderId');
  const isAddon = query.get('addon') === 'true';
  const addonCount = query.get('count') || '0';

  // Local state
  const [status, setStatus] = useState(initialStatus);
  const [appNo, setAppNo] = useState(initialAppNo);
  const [trackingId, setTrackingId] = useState(initialTrackingId);
  const [isChecking, setIsChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [countdown, setCountdown] = useState(15);

  const isSuccess = status === 'Success' || status === 'Successful';
  const isAwaited = status === 'Awaited' || status === 'Pending';

  // Manual trigger to check status via API
  const handleCheckStatus = async () => {
    if (!orderId) {
      setErrorMsg('No Order ID found to check status.');
      return;
    }
    
    setIsChecking(true);
    setErrorMsg('');
    try {
      const res = await axios.get(`/api/payment/status/${orderId}`, { withCredentials: true });
      const apiStatus = res.data?.data?.Order_Status_Result;
      
      if (apiStatus && (apiStatus.order_status === 'Successful' || apiStatus.order_status === 'Success')) {
        setStatus('Success');
        setTrackingId(apiStatus.reference_no || apiStatus.tracking_id);
        if (apiStatus.application_no) {
          setAppNo(apiStatus.application_no);
        }
      } else if (apiStatus) {
        setStatus(apiStatus.order_status);
      } else {
        setErrorMsg('Could not retrieve updated status from gateway.');
      }
    } catch (error) {
      console.error('Status check error:', error);
      setErrorMsg('Failed to fetch payment status from the server.');
    } finally {
      setIsChecking(false);
    }
  };

  // Auto-download PDF on success (once)
  const downloadTriggered = useRef(false);
  useEffect(() => {
    if (isSuccess && appNo && !downloadTriggered.current) {
      downloadTriggered.current = true;
      // Small delay to let the page render first
      const t = setTimeout(() => {
        downloadOfficialPDF(appNo).catch(err => console.error('[Auto PDF Download]', err));
      }, 1500);
      return () => clearTimeout(t);
    }
  }, [isSuccess, appNo]);

  // Auto-redirect on success
  useEffect(() => {
    let timer;
    if (isSuccess) {
      timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            navigate('/student/my-application', { replace: true, state: null });
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isSuccess, navigate]);

  return (
    <MainLayout role="student">
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-100">
          <div className={`p-5 sm:p-8 flex flex-col items-center justify-center text-center ${isSuccess ? 'bg-[#088395]' : isAwaited ? 'bg-amber-500' : 'bg-rose-600'} text-white`}>
            {isSuccess ? (
              <CheckCircle2 size={64} className="mb-4 text-emerald-200" />
            ) : isAwaited ? (
              <Clock size={64} className="mb-4 text-amber-100" />
            ) : (
              <XCircle size={64} className="mb-4 text-rose-200" />
            )}
            <h1 className="text-xl sm:text-3xl font-black tracking-tight mb-2">
              {isSuccess ? 'Payment Successful' : isAwaited ? 'Payment Status Awaited' : 'Payment Failed / Aborted'}
            </h1>
            <p className="text-opacity-80">
              {isSuccess 
                ? (isAddon ? `Your ${addonCount} new college choices have been added successfully.` : 'Your application has been submitted successfully.') 
                : isAwaited ? 'We are waiting for confirmation from your bank. Our system will continuously check and update this automatically.' : 'There was an issue processing your payment.'}
            </p>
            {isSuccess && (
              <p className="mt-4 text-[10px] font-black uppercase tracking-widest bg-white/20 px-4 py-2 rounded-full">
                Redirecting to home in {countdown}s...
              </p>
            )}
          </div>

          <div className="p-4 sm:p-8 space-y-6">
            {isSuccess ? (
              <div className="bg-emerald-50 rounded-xl p-6 border-2 border-emerald-100">
                <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider mb-1">Application Number</p>
                <p className="text-3xl font-black text-emerald-950">{appNo}</p>
                <p className="text-xs text-emerald-700 mt-2 font-mono">Tracking ID: {trackingId}</p>
              </div>
            ) : isAwaited ? (
              <div className="bg-amber-50 rounded-xl p-6 border-2 border-amber-200 text-amber-950">
                <p className="font-bold mb-2">Transaction Status: {status}</p>
                {orderId && <p className="font-mono text-sm">Order ID: {orderId}</p>}
                <p className="mt-4 text-sm font-medium">Please do not initiate another payment right now. You can click "Check Status" to ping the bank again, or check your email later.</p>
              </div>
            ) : (
              <div className="bg-rose-50 rounded-xl p-6 border-2 border-rose-100 text-rose-950">
                <p className="font-bold mb-2">Transaction Status: {status}</p>
                {orderId && <p className="font-mono text-sm">Order ID: {orderId}</p>}
                <p className="mt-4 text-sm">Please try initiating the payment again.</p>
              </div>
            )}

            <div className="flex gap-4 justify-center mt-8">
              {isSuccess ? (
                <div className="flex flex-col sm:flex-row gap-4">
                  <button
                    onClick={() => navigate('/student/my-application', { replace: true, state: null })}
                    className="bg-[#0a4d68] text-white px-6 py-3 rounded-xl font-bold uppercase tracking-wider text-sm flex items-center gap-2 hover:bg-[#063251] transition-colors"
                  >
                    {isAddon ? 'Return to Home' : 'Return to Home'} <ArrowRight size={18} />
                  </button>
                  <button
                    onClick={() => downloadOfficialPDF(appNo)}
                    className="bg-emerald-600 text-white px-6 py-3 rounded-xl font-bold uppercase tracking-wider text-sm flex items-center gap-2 hover:bg-emerald-700 transition-colors"
                  >
                    <Download size={18} /> Download Application PDF
                  </button>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row gap-4">
                  {orderId && (
                    <button
                      onClick={handleCheckStatus}
                      disabled={isChecking}
                      className="bg-slate-200 text-slate-800 px-6 py-3 rounded-xl font-bold uppercase tracking-wider text-sm flex items-center justify-center gap-2 hover:bg-slate-300 transition-colors disabled:opacity-50"
                    >
                      <RefreshCcw size={18} className={isChecking ? 'animate-spin' : ''} />
                      {isChecking ? 'Checking...' : 'Check Status'}
                    </button>
                  )}
                  <button
                    onClick={() => navigate('/student/payment', { replace: true })}
                    className="bg-rose-600 text-white px-6 py-3 rounded-xl font-bold uppercase tracking-wider text-sm flex items-center justify-center gap-2 hover:bg-rose-800 transition-colors"
                  >
                    Retry Payment
                  </button>
                </div>
              )}
            </div>
            
            {errorMsg && (
              <p className="text-center text-rose-600 text-sm font-semibold mt-4">{errorMsg}</p>
            )}
          </div>
        </div>
      </div>
    </MainLayout>
  );
};

export default PaymentStatus;
