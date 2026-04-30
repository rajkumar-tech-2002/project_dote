const express = require('express');
const router = express.Router();
const { getMasterData, getCollegeList, getQuickLinks } = require('../controllers/master.controller');

router.get('/', getMasterData);
router.get('/colleges', getCollegeList);
router.get('/quick-links', getQuickLinks);

module.exports = router;
