const express = require('express');
const { getDashboardStats, getAllApplications, updateApplicationStatus, getStudentApplicationReport } = require('../controllers/college.controller');
const { getCollegeApplicationReports, getUnifiedCollegeReport, exportCollegeApplicationReport, getDetailedCollegeReport, exportDetailedCollegeReport } = require('../controllers/collegeReports.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const router = express.Router();

router.use(protect);
router.use(authorize('college'));

router.get('/dashboard/stats', getDashboardStats);
router.get('/applications', getAllApplications);
router.get('/applications/:id/report', getStudentApplicationReport);
router.put('/applications/:id/status', updateApplicationStatus);

router.get('/reports', getCollegeApplicationReports);
router.get('/reports/unified', getUnifiedCollegeReport);
router.get('/reports/export', exportCollegeApplicationReport);

// Detailed College Report (Student-wise list)
router.get('/college-report', protect, authorize('college'), getDetailedCollegeReport);
router.get('/college-report/export', protect, authorize('college'), exportDetailedCollegeReport);

module.exports = router;
