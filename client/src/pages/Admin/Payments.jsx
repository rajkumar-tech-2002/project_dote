import React, { useEffect, useState } from 'react';
import MainLayout from '../../components/layout/MainLayout';
import DataTable from '../../components/DataTable';
import axios from 'axios';
import { toast } from 'react-toastify';

const AdminPayments = () => {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState([]);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [refundPayload, setRefundPayload] = useState({ trackingId: '', amount: '', orderId: '', reason: '' });

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/admin/payments', { withCredentials: true });
      if (res.data && res.data.success) {
        setPayments(res.data.payments || []);
      } else {
        toast.error('Failed to load payments');
      }
    } catch (err) {
      console.error(err);
      toast.error('Error fetching payments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPayments(); }, []);

  const handleReconcile = async (orderId) => {
    if (!orderId) return toast.error('Order ID required');
    try {
      const res = await axios.post('/api/admin/payments/reconcile', { orderId }, { withCredentials: true });
      if (res.data && res.data.success) {
        toast.success(`Reconcile result for ${orderId}`);
        fetchPayments();
      } else {
        toast.error('Reconcile failed');
      }
    } catch (err) {
      console.error(err);
      toast.error('Reconcile error');
    }
  };

  const openRefund = (row) => {
    setRefundPayload({
      trackingId: row.payment_id || '',
      amount: row.payment_amount || '',
      orderId: row.payment_order_id || '' ,
      reason: ''
    });
    setShowRefundModal(true);
  };

  const submitRefund = async () => {
    const { trackingId, amount, orderId, reason } = refundPayload;
    if (!trackingId || !amount) return toast.error('Tracking ID and amount required');
    try {
      const res = await axios.post('/api/payment/refund', { trackingId, amount, orderId, reason }, { withCredentials: true });
      if (res.data && res.data.success) {
        toast.success('Refund initiated');
        setShowRefundModal(false);
        fetchPayments();
      } else {
        toast.error(res.data.message || 'Refund failed');
      }
    } catch (err) {
      console.error(err);
      toast.error('Refund error');
    }
  };

  const columns = [
    { header: 'Order ID', accessor: 'payment_order_id', render: v => <span className="font-mono text-sm">{v || '-'}</span>, sortable: true },
    { header: 'Student', accessor: 'student_name', render: v => <strong>{v || '—'}</strong>, sortable: true },
    { header: 'Application No', accessor: 'application_no', render: v => v || 'Draft' },
    { header: 'Amount', accessor: 'payment_amount', render: v => v ? `₹${Number(v).toFixed(2)}` : '-' },
    { header: 'Payment ID', accessor: 'payment_id', render: v => <span className="text-xs font-mono">{v || '-'}</span> },
    { header: 'Status', accessor: 'application_status', render: v => <StatusBadge status={v} /> },
    { header: 'Latest Refund', accessor: 'latest_refund', render: v => v ? `${v.status} (${v.refund_amount})` : '-' },
    { header: 'Actions', accessor: 'actions', render: (_v, row) => (
      <div className="flex items-center gap-2">
        <button onClick={(e) => { e.stopPropagation(); handleReconcile(row.payment_order_id || row.payment_id); }} className="px-2 py-1 rounded bg-blue-50 text-blue-600 text-xs font-semibold">Reconcile</button>
        <button onClick={(e) => { e.stopPropagation(); openRefund(row); }} className="px-2 py-1 rounded bg-rose-50 text-rose-600 text-xs font-semibold">Refund</button>
      </div>
    ) }
  ];

  return (
    <MainLayout role="admin">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Payments</h1>
            <p className="text-sm text-slate-500">View and manage payment reconciliations and refunds.</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border p-4 shadow-sm">
          <DataTable
            rowKey="id"
            data={payments}
            columns={columns}
            isLoading={loading}
            emptyMessage="No payments found"
            pageSizeOptions={[10,25,50,100]}
          />
        </div>

        {showRefundModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="bg-white rounded-xl p-6 w-full max-w-lg">
              <h3 className="font-bold text-lg mb-2">Initiate Refund</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-sm font-semibold">Tracking ID</label>
                  <input value={refundPayload.trackingId} onChange={(e) => setRefundPayload(p => ({ ...p, trackingId: e.target.value }))} className="input-field w-full" />
                </div>
                <div>
                  <label className="text-sm font-semibold">Amount</label>
                  <input type="number" value={refundPayload.amount} onChange={(e) => setRefundPayload(p => ({ ...p, amount: e.target.value }))} className="input-field w-full" />
                </div>
                <div>
                  <label className="text-sm font-semibold">Reason (optional)</label>
                  <input value={refundPayload.reason} onChange={(e) => setRefundPayload(p => ({ ...p, reason: e.target.value }))} className="input-field w-full" />
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 mt-4">
                <button onClick={() => setShowRefundModal(false)} className="px-4 py-2 rounded bg-slate-50">Cancel</button>
                <button onClick={submitRefund} className="px-4 py-2 rounded bg-rose-600 text-white">Submit Refund</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
};

const StatusBadge = ({ status }) => {
  const s = (status || '').toLowerCase();
  const map = {
    submitted: 'bg-emerald-50 text-emerald-700',
    draft: 'bg-slate-50 text-slate-600',
    failed: 'bg-rose-50 text-rose-600',
  };
  const cls = map[s] || 'bg-slate-50 text-slate-600';
  return <span className={`px-2 py-1 rounded text-xs font-bold ${cls}`}>{status || 'Unknown'}</span>;
};

export default AdminPayments;
