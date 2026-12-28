const router = require('express').Router();
const ctrl = require('../controllers/event.controller');
const { authenticate, requireAdmin } = require('../middlewares/auth.middleware');
const eventImage = require('../middlewares/event-image.middleware');

// Public
router.get('/', ctrl.list);
router.get('/explore', ctrl.explore);
router.get('/categories', ctrl.categories);

// Admin (declared before "/:id" so "manage" is not treated as an id)
router.get('/manage/all', authenticate, requireAdmin, ctrl.manageAll);

router.get('/:id', ctrl.get);
router.post('/', authenticate, requireAdmin, eventImage.single, eventImage.validateSignature, ctrl.create);
router.put('/:id', authenticate, requireAdmin, eventImage.single, eventImage.validateSignature, ctrl.update);
router.delete('/:id', authenticate, requireAdmin, ctrl.remove);

module.exports = router;
