const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const validateId = require('../middleware/validateId');
const c = require('../controllers/monitorController');

const router = express.Router();

router.get('/', asyncHandler(c.listMonitors));
router.post('/', asyncHandler(c.createMonitor));
// must come before '/:id', or "summary" would be read as an id
router.get('/summary', asyncHandler(c.getSummary));

router.get('/:id', validateId, asyncHandler(c.getMonitor));
router.put('/:id', validateId, asyncHandler(c.updateMonitor));
router.delete('/:id', validateId, asyncHandler(c.deleteMonitor));
router.post('/:id/check', validateId, asyncHandler(c.checkNow));

module.exports = router;
