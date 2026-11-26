const express = require('express');
const checkLogin = require('../src/checkLogin');

const router = express.Router();
router.use(checkLogin.isLogin);

const {
	galleryHome,
	galleryPage
	} = require('../controllers/galleryControllers');

router.route('/').get(galleryHome);
//alati parameetriga nt :page on viimane nimekirjas, muide edasi ei jõua
router.route('/:page').get(galleryPage);


module.exports = router;