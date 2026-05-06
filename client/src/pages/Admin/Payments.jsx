import React, { useEffect, useState } from 'react';
import MainLayout from '../../components/layout/MainLayout';
import DataTable from '../../components/DataTable';
import axios from 'axios';
import { toast } from 'react-toastify';
import { RefreshCw, Search, CheckCircle, XCircle, CreditCard, AlertCircle, FileText, Settings } from 'lucide-react';

const AdminPayments = () => {
  // Tabs: 'list' (All Payments & Refunds) or 'pending' (Pending Orders & Lookup)
  const [activeTab, setActiveTab] = useState('list');
  
  // Tab 1 state
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [refundPayload, setRefundPayload] = useState({ trackingId: '', amount: '', orderId: '', reason: '' });

  // Tab 2 state
  const [pendingLoading, setPendingLoading] = useState(false);
  const [pendingOrders, setPendingOrders] = useState([]);
  const [searchOrderId, setSearchOrderId] = useState('');
  const [searchedOrder, setSearchedOrder] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);

  // Fetch functions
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

  const fetchPendingOrders = async () => {
    try {
      setPendingLoading(true);
      const res = await axios.get('/api/payment/pending-orders', { withCredentials: true });
      if (res.data.success) {
        setPendingOrders(res.data.data?.orderStatusResult?.orderStatusTracker || []);
      } else {
        toast.error(res.data.message || 'Failed to fetch pending orders');
      }
    } catch (err) {
      toast.error('Failed to fetch pending orders');
      console.error(err);
    } finally {
      setPendingLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'list') {
      fetchPayments();
    } else {
      fetchPendingOrders();
    }
  }, [activeTab]);

  // Tab 1 Actions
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
      orderId: row.payment_order_id || '',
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

  // Tab 2 Actions
  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchOrderId.trim()) return;
    try {
      setSearchLoading(true);
      const res = await axios.get(`/api/payment/order/${searchOrderId.trim()}`, { withCredentials: true });
      if (res.data.success) {
        setSearchedOrder(res.data.data?.orderStatusResult?.orderStatusTracker?.[0] || null);
        if (!res.data.data?.orderStatusResult?.orderStatusTracker?.length) {
          toast.info('No order found with this ID in CCAvenue');
        }
      } else {
        toast.error(res.data.message || 'Error looking up order');
      }
    } catch (err) {
      toast.error('Error looking up order');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleConfirmOrder = async (orderId, amount) => {
    if (!window.confirm(`Are you sure you want to MANUALLY CONFIRM order ${orderId}? This cannot be undone.`)) return;
    try {
      setPendingLoading(true);
      const res = await axios.post('/api/payment/confirm', { orderId, amount }, { withCredentials: true });
      if (res.data.success) {
        toast.success(`Order ${orderId} confirmed successfully`);
        fetchPendingOrders();
        if (searchedOrder?.order_no === orderId) setSearchedOrder(null);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to confirm order');
    } finally {
      setPendingLoading(false);
    }
  };

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm(`Are you sure you want to CANCEL order ${orderId}?`)) return;
    try {
      setPendingLoading(true);
      const res = await axios.post('/api/payment/cancel', { orderId }, { withCredentials: true });
      if (res.data.success) {
        toast.success(`Order ${orderId} cancelled successfully`);
        fetchPendingOrders();
        if (searchedOrder?.order_no === orderId) setSearchedOrder(null);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel order');
    } finally {
      setPendingLoading(false);
    }
  };

  const OrderCard = ({ order }) => (
    <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm">
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="text-lg font-bold text-slate-800">Order #{order.order_no}</h3>
          <p className="text-xs text-slate-500">Ref: {order.reference_no}</p>
        </div>
        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
          order.order_status === 'Successful' ? 'bg-green-100 text-green-700' :
          order.order_status === 'Aborted' || order.order_status === 'Unsuccessful' ? 'bg-red-100 text-red-700' :
          'bg-amber-100 text-amber-700'
        }`}>
          {order.order_status}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-4 mb-5 text-sm">
        <div>
          <p className="text-slate-500 mb-1 text-xs font-bold uppercase tracking-wider">Amount</p>
          <p className="font-semibold text-slate-800">{order.order_currncy} {order.order_amt}</p>
        </div>
        <div>
          <p className="text-slate-500 mb-1 text-xs font-bold uppercase tracking-wider">Date</p>
          <p className="font-semibold text-slate-800">{order.order_date_time}</p>
        </div>
        <div className="col-span-2">
          <p className="text-slate-500 mb-1 text-xs font-bold uppercase tracking-wider">Customer Details</p>
          <p className="font-semibold text-slate-800">{order.order_bill_name}</p>
          <p className="text-xs text-slate-600">{order.order_bill_email}</p>
          <p className="text-xs text-slate-600">{order.order_bill_tel}</p>
        </div>
      </div>
      <div className="flex gap-2 border-t border-slate-100 pt-4">
        {order.order_status !== 'Successful' && (
          <button
            onClick={() => handleConfirmOrder(order.order_no, order.order_amt)}
            disabled={pendingLoading}
            className="flex-1 bg-green-600 hover:bg-green-700 text-white py-2 rounded font-semibold text-xs transition-colors flex items-center justify-center gap-1 disabled:opacity-50"
          >
            <CheckCircle size={14} /> Confirm
          </button>
        )}
        {order.order_status !== 'Aborted' && order.order_status !== 'Successful' && (
          <button
            onClick={() => handleCancelOrder(order.order_no)}
            disabled={pendingLoading}
            className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 rounded font-semibold text-xs transition-colors flex items-center justify-center gap-1 disabled:opacity-50"
          >
            <XCircle size={14} /> Cancel
          </button>
        )}
      </div>
    </div>
  );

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
        <button onClick={(e) => { e.stopPropagation(); handleReconcile(row.payment_order_id || row.payment_id); }} className="px-2 py-1 rounded bg-blue-50 text-blue-600 text-xs font-semibold hover:bg-blue-100 transition-colors">Reconcile</button>
        <button onClick={(e) => { e.stopPropagation(); openRefund(row); }} className="px-2 py-1 rounded bg-rose-50 text-rose-600 text-xs font-semibold hover:bg-rose-100 transition-colors">Refund</button>
      </div>
    ) }
  ];

  return (
    <MainLayout role="admin">
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-blue-950 flex items-center gap-2">
              <CreditCard className="text-blue-600" />
              Refund & Status Management
            </h1>
            <p className="text-sm text-slate-500">View student payment transactions, perform manual reconcile check, initiate refunds, or check live pending order status.</p>
          </div>
          <button
            onClick={activeTab === 'list' ? fetchPayments : fetchPendingOrders}
            disabled={activeTab === 'list' ? loading : pendingLoading}
            className="flex self-start md:self-auto items-center gap-2 text-sm font-semibold text-blue-600 hover:bg-blue-50 px-3 py-1.5 rounded-lg transition-colors border border-blue-200"
          >
            <RefreshCw size={16} className={(activeTab === 'list' ? loading : pendingLoading) ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>

        {/* Tab Selection */}
        <div className="flex border-b border-slate-200">
          <button
            onClick={() => setActiveTab('list')}
            className={`px-4 py-2.5 font-bold text-sm border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'list'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileText size={16} /> All Payments & Refunds
          </button>
          <button
            onClick={() => setActiveTab('pending')}
            className={`px-4 py-2.5 font-bold text-sm border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'pending'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <AlertCircle size={16} /> Pending Orders Lookup
          </button>
        </div>

        {/* Tab Contents */}
        {activeTab === 'list' ? (
          <div className="bg-white rounded-2xl border p-4 shadow-sm">
            <DataTable
              rowKey="id"
              data={payments}
              columns={columns}
              isLoading={loading}
              emptyMessage="No payments found"
              pageSizeOptions={[10, 25, 50, 100]}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Lookup Order Tool */}
            <div className="lg:col-span-1">
              <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm">
                <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <Search size={20} className="text-blue-600" /> Order Lookup
                </h2>
                <form onSubmit={handleSearch} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter Order ID (e.g., ORDDOTE...)"
                    value={searchOrderId}
                    onChange={(e) => setSearchOrderId(e.target.value)}
                    className="flex-1 border border-slate-300 rounded px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
                  />
                  <button
                    type="submit"
                    disabled={searchLoading || !searchOrderId.trim()}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded font-semibold text-sm transition-colors disabled:opacity-50"
                  >
                    {searchLoading ? '...' : 'Search'}
                  </button>
                </form>

                {searchedOrder && (
                  <div className="mt-6 border-t border-slate-100 pt-6">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-4">Search Result</h3>
                    <OrderCard order={searchedOrder} />
                  </div>
                )}
              </div>
            </div>

            {/* Pending Orders List */}
            <div className="lg:col-span-2">
              <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm h-full">
                <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <AlertCircle size={20} className="text-amber-500" /> Pending Orders
                </h2>
                
                {pendingLoading && pendingOrders.length === 0 ? (
                  <div className="text-center py-10 text-slate-500 text-sm">Loading pending orders...</div>
                ) : pendingOrders.length === 0 ? (
                  <div className="text-center py-10 text-slate-500 text-sm border-2 border-dashed border-slate-200 rounded-lg">
                    No pending orders found in CCAvenue.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {pendingOrders.map(order => (
                      <OrderCard key={order.order_no} order={order} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Refund Modal */}
        {showRefundModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="bg-white rounded-xl p-6 w-full max-w-lg">
              <h3 className="font-bold text-lg mb-2">Initiate Refund</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-sm font-semibold">Tracking ID</label>
                  <input value={refundPayload.trackingId} onChange={(e) => setRefundPayload(p => ({ ...p, trackingId: e.target.value }))} className="border border-slate-300 rounded px-3 py-2 w-full text-sm outline-none" />
                </div>
                <div>
                  <label className="text-sm font-semibold">Amount</label>
                  <input type="number" value={refundPayload.amount} onChange={(e) => setRefundPayload(p => ({ ...p, amount: e.target.value }))} className="border border-slate-300 rounded px-3 py-2 w-full text-sm outline-none" />
                </div>
                <div>
                  <label className="text-sm font-semibold">Reason (optional)</label>
                  <input value={refundPayload.reason} onChange={(e) => setRefundPayload(p => ({ ...p, reason: e.target.value }))} className="border border-slate-300 rounded px-3 py-2 w-full text-sm outline-none" />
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
