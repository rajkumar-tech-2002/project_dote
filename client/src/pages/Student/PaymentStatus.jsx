import { useLocation, Link, useNavigate } from 'react-router-dom';
import MainLayout from '../../components/layout/MainLayout';
import { CheckCircle2, XCircle, ArrowRight } from 'lucide-react';

const PaymentStatus = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const query = new URLSearchParams(location.search);

  const status = query.get('status');
  const appNo = query.get('appNo');
  const trackingId = query.get('trackingId');
  const orderId = query.get('orderId');

  const isSuccess = status === 'Success';

  return (
    <MainLayout role="student">
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-100">
          <div className={`p-8 flex flex-col items-center justify-center text-center ${isSuccess ? 'bg-[#088395]' : 'bg-rose-600'} text-white`}>
            {isSuccess ? (
              <CheckCircle2 size={64} className="mb-4 text-emerald-200" />
            ) : (
              <XCircle size={64} className="mb-4 text-rose-200" />
            )}
            <h1 className="text-3xl font-black tracking-tight mb-2">
              {isSuccess ? 'Payment Successful' : 'Payment Failed / Aborted'}
            </h1>
            <p className="text-opacity-80">
              {isSuccess ? 'Your application has been submitted successfully.' : 'There was an issue processing your payment.'}
            </p>
          </div>

          <div className="p-8 space-y-6">
            {isSuccess ? (
              <div className="bg-emerald-50 rounded-xl p-6 border-2 border-emerald-100">
                <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider mb-1">Application Number</p>
                <p className="text-3xl font-black text-emerald-950">{appNo}</p>
                <p className="text-xs text-emerald-700 mt-2 font-mono">Tracking ID: {trackingId}</p>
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
                <button
                  onClick={() => navigate('/student/my-application', { replace: true })}
                  className="bg-[#0a4d68] text-white px-6 py-3 rounded-xl font-bold uppercase tracking-wider text-sm flex items-center gap-2 hover:bg-[#063251] transition-colors"
                >
                  View Application <ArrowRight size={18} />
                </button>
              ) : (
                <button
                  onClick={() => navigate('/student/payment', { replace: true })}
                  className="bg-rose-600 text-white px-6 py-3 rounded-xl font-bold uppercase tracking-wider text-sm flex items-center gap-2 hover:bg-rose-800 transition-colors"
                >
                  Retry Payment
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
};

export default PaymentStatus;
