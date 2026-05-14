const express = require('express');
const { 
  getDashboardStats, 
  getAllColleges, 
  addCollege, 
  updateCollege, 
  deleteCollege, 
  bulkDeleteColleges,
  getMasterData,
  addMasterEntry,
  deleteMasterEntry,
  updateFeesMasterEntry,
  getStudentApplications,
  getStudentApplicationReport,
  uploadQuickLink,
  deleteQuickLink
  , reconcilePayments
  , listPayments, getPaymentDetail
} = require('../controllers/admin.controller');
const { 
  getApplicationReports, 
  getUnifiedReport, 
  exportApplicationReport,
  getConsolidatedPolytechnicReport,
  getConsolidatedCollegeWiseReport,
  getDetailedCollegeReport,
  exportDetailedCollegeReport
} = require('../controllers/adminReports.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const multer = require('multer');
const path = require('path');
const router = express.Router();

// Multer Config for Quick Links
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/tnpa-quick-links');
  },
  filename: function (req, file, cb) {
    // Keep original name but sanitize
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.originalname); // User wants to keep names readable, but we can add suffix if needed.
    // For this specific case, keeping original name is better as the user refers to them by name.
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'), false);
    }
  }
});

router.use(protect);
router.use(authorize('admin'));

router.get('/dashboard/stats', getDashboardStats);
router.get('/colleges', getAllColleges);
router.post('/add-college', addCollege);
router.put('/college/:insCode', updateCollege);
router.delete('/college/:insCode', deleteCollege);
router.post('/colleges/bulk-delete', bulkDeleteColleges);

router.get('/master-data', getMasterData);
router.post('/master-data', addMasterEntry);
router.put('/master-data/fees/:id', updateFeesMasterEntry);
router.delete('/master-data/:type/:id', deleteMasterEntry);
router.get('/student-applications', getStudentApplications);
router.get('/student-applications/:id/report', getStudentApplicationReport);

// Payments admin
router.get('/payments', listPayments);
router.get('/payments/:orderId', getPaymentDetail);

// Quick Links Management
router.post('/quick-links/upload', upload.single('file'), uploadQuickLink);
router.delete('/quick-links/:filename', deleteQuickLink);

router.get('/reports', getApplicationReports);
router.get('/reports/unified', getUnifiedReport);
router.get('/reports/export', exportApplicationReport);
router.get('/reports/consolidated-polytechnic', getConsolidatedPolytechnicReport);
router.get('/reports/consolidated-college-wise', getConsolidatedCollegeWiseReport);

// Payments: manual reconcile endpoint
router.post('/payments/reconcile', reconcilePayments);

// Detailed College Report (Student-wise list)
router.get('/college-report', protect, authorize('admin'), getDetailedCollegeReport);
router.get('/college-report/export', protect, authorize('admin'), exportDetailedCollegeReport);

module.exports = router;
