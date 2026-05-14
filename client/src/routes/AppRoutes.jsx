import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import Home from '../pages/Home';
import Login from '../pages/Auth/Login';
import Register from '../pages/Auth/Register';
import AdminDashboard from '../pages/Admin/Dashboard';
import ManageColleges from '../pages/Admin/ManageColleges';
import MasterData from '../pages/Admin/MasterData';
import AdminPayments from '../pages/Admin/Payments';
import ManageQuickLinks from '../pages/Admin/ManageQuickLinks';
import CommonReports from '../pages/Common/Reports';
import StudentApplications from '../pages/Admin/StudentApplications';
import StudentApplicationReport from '../pages/Admin/StudentApplicationReport';
import CommonReportPreview from '../pages/Common/ReportPreview';
import ConsolidatedPolytechnicReport from '../pages/Admin/Reports/ConsolidatedPolytechnicReport';
import ConsolidatedCollegeWiseReport from '../pages/Admin/Reports/ConsolidatedCollegeWiseReport';
import CollegeDashboard from '../pages/College/Dashboard';
import ApplicationsList from '../pages/College/ApplicationsList';
import ApplicationDetail from '../pages/College/ApplicationDetail';
import ApplicationForm from '../pages/Student/ApplicationForm';
import StudentPayment from '../pages/Student/StudentPayment';
import PaymentStatus from '../pages/Student/PaymentStatus';
import MyApp from '../pages/Student/MyApp';
import QuickLinks from '../pages/Common/QuickLinks';
import AdminCollegeReport from '../pages/Admin/Reports/CollegeReport';
import CollegePanelCollegeReport from '../pages/College/CollegeReport';

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/quick-links" element={<QuickLinks />} />
      <Route path="/login" element={<Login />} />
      <Route path="/student-register" element={<Register />} />

      {/* Admin Routes */}
      <Route element={<ProtectedRoute role="admin" />}>
        <Route path="/admin/dashboard" element={<AdminDashboard />} />
        <Route path="/admin/colleges" element={<ManageColleges />} />
        <Route path="/admin/student-applications" element={<StudentApplications />} />
        <Route path="/admin/student-applications/:id/report" element={<StudentApplicationReport />} />
        <Route path="/admin/quick-links" element={<ManageQuickLinks />} />
        <Route path="/admin/master-data" element={<MasterData />} />
        <Route path="/admin/payments" element={<AdminPayments />} />
        <Route path="/admin/reports" element={<CommonReports role="admin" />} />
        <Route path="/admin/reports/preview" element={<CommonReportPreview role="admin" />} />
        <Route path="/admin/reports/polytechnic" element={<ConsolidatedPolytechnicReport />} />
        <Route path="/admin/reports/college-wise" element={<ConsolidatedCollegeWiseReport />} />
        <Route path="/admin/college-report" element={<AdminCollegeReport />} />
      </Route>

      {/* College Routes */}
      <Route element={<ProtectedRoute role="college" />}>
        <Route path="/college/dashboard" element={<CollegeDashboard />} />
        <Route path="/college/applications" element={<ApplicationsList />} />
        <Route path="/college/applications/:id" element={<ApplicationDetail />} />
        <Route path="/college/reports" element={<CommonReports role="college" />} />
        <Route path="/college/reports/preview" element={<CommonReportPreview role="college" />} />
        <Route path="/college/college-report" element={<CollegePanelCollegeReport />} />
      </Route>

      {/* Student Routes */}
      <Route element={<ProtectedRoute role="student" />}>
        <Route path="/student/apply" element={<ApplicationForm />} />
        <Route path="/student/payment" element={<StudentPayment />} />
        <Route path="/student/payment-status" element={<PaymentStatus />} />
        <Route path="/student/my-application" element={<MyApp />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default AppRoutes;
