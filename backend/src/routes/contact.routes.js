const router = require('express').Router();
const ctrl = require('../controllers/contact.controller');
const { authenticate, requireAdmin } = require('../middlewares/auth.middleware');

router.post('/', ctrl.create);
router.get('/', authenticate, requireAdmin, ctrl.list);
router.patch('/:id', authenticate, requireAdmin, ctrl.markRead);

module.exports = router;
