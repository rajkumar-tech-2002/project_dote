import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { RefreshCw, Search, CheckCircle, XCircle, CreditCard, ExternalLink, AlertCircle } from 'lucide-react';
import DataTable from '../../components/DataTable';

const PaymentManagement = () => {
  const [loading, setLoading] = useState(false);
  const [pendingOrders, setPendingOrders] = useState([]);
  const [searchOrderId, setSearchOrderId] = useState('');
  const [searchedOrder, setSearchedOrder] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);

  useEffect(() => {
    fetchPendingOrders();
  }, []);

  const fetchPendingOrders = async () => {
    try {
      setLoading(true);
      const res = await axios.get('/api/payment/pending-orders', { withCredentials: true });
      if (res.data.success) {
        setPendingOrders(res.data.data?.orderStatusResult?.orderStatusTracker || []);
      }
    } catch (err) {
      toast.error('Failed to fetch pending orders');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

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
      setLoading(true);
      const res = await axios.post('/api/payment/confirm', { orderId, amount }, { withCredentials: true });
      if (res.data.success) {
        toast.success(`Order ${orderId} confirmed successfully`);
        fetchPendingOrders();
        if (searchedOrder?.order_no === orderId) setSearchedOrder(null);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to confirm order');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm(`Are you sure you want to CANCEL order ${orderId}?`)) return;
    try {
      setLoading(true);
      const res = await axios.post('/api/payment/cancel', { orderId }, { withCredentials: true });
      if (res.data.success) {
        toast.success(`Order ${orderId} cancelled successfully`);
        fetchPendingOrders();
        if (searchedOrder?.order_no === orderId) setSearchedOrder(null);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel order');
    } finally {
      setLoading(false);
    }
  };

  const OrderCard = ({ order }) => (
    <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm">
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="text-lg font-bold text-slate-800">Order #{order.order_no}</h3>
          <p className="text-sm text-slate-500">Ref: {order.reference_no}</p>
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
          <p className="text-slate-600">{order.order_bill_email}</p>
          <p className="text-slate-600">{order.order_bill_tel}</p>
        </div>
      </div>
      <div className="flex gap-2 border-t border-slate-100 pt-4">
        {order.order_status !== 'Successful' && (
          <button
            onClick={() => handleConfirmOrder(order.order_no, order.order_amt)}
            disabled={loading}
            className="flex-1 bg-green-600 hover:bg-green-700 text-white py-2 rounded font-semibold text-sm transition-colors flex items-center justify-center gap-1 disabled:opacity-50"
          >
            <CheckCircle size={16} /> Confirm
          </button>
        )}
        {order.order_status !== 'Aborted' && order.order_status !== 'Successful' && (
          <button
            onClick={() => handleCancelOrder(order.order_no)}
            disabled={loading}
            className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 rounded font-semibold text-sm transition-colors flex items-center justify-center gap-1 disabled:opacity-50"
          >
            <XCircle size={16} /> Cancel
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black tracking-tight text-blue-950 flex items-center gap-2">
          <CreditCard className="text-blue-600" />
          Payment Management
        </h1>
        <button
          onClick={fetchPendingOrders}
          disabled={loading}
          className="flex items-center gap-2 text-sm font-semibold text-blue-600 hover:bg-blue-50 px-3 py-1.5 rounded-lg transition-colors border border-blue-200"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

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
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-4">Search Result</h3>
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
            
            {loading && pendingOrders.length === 0 ? (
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
    </div>
  );
};

export default PaymentManagement;
