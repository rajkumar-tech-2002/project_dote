const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { protect, authorize } = require('../middleware/auth.middleware');
const { 
  getMe, 
  getApplicationData,
  saveStep, 
  uploadDocument, 
  submitApplication, 
  downloadApplicationPDF,
  addonPaymentSuccess
} = require('../controllers/student.controller');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Temporary directory inside uploads - getMe handles folder creation later
    const uploadPath = path.join(__dirname, '../uploads/temp');
    if (!fs.existsSync(uploadPath)) fs.mkdirSync(uploadPath, { recursive: true });
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    cb(null, `temp-${Date.now()}${path.extname(file.originalname)}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
});

const router = express.Router();

router.use(protect, authorize('student'));

router.get('/me', getMe);
router.get('/application-data', getApplicationData);
router.put('/step/:step', saveStep);
router.post('/upload', upload.single('file'), uploadDocument);
router.post('/submit', submitApplication);
router.get('/download-pdf', downloadApplicationPDF);
router.post('/addon-payment-success', addonPaymentSuccess);

module.exports = router;
