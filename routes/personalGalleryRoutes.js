const express = require('express');
const checkLogin = require('../src/checkLogin');

const router = express.Router();
router.use(checkLogin.isLogin);

const {
	personalGalleryHome,
	personalGalleryEdit,
	personalGalleryUpdate,
	personalGalleryPage
	} = require('../controllers/personalGalleryControllers');

router.route('/').get(personalGalleryHome);

router.route('/edit/:id').get(personalGalleryEdit);

router.route('/edit/:id').post(personalGalleryUpdate);

router.route('/:page').get(personalGalleryPage);

module.exports = router;