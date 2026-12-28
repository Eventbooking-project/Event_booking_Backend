const router = require('express').Router();
const ctrl = require('../controllers/booking.controller');
const { authenticate, requireAdmin } = require('../middlewares/auth.middleware');

router.use(authenticate);

router.post('/', ctrl.create);
router.post('/:id/qr', ctrl.qr);
router.get('/my', ctrl.mine);
router.patch('/:id/cancel', ctrl.cancel);
router.get('/', requireAdmin, ctrl.all);

module.exports = router;
