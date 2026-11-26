const mysql = require('mysql2/promise');

//@desc Photogallery opening page
//@route GET /personalGallery
//@access private

const personalGalleryHome = (req, res) => {
	res.redirect('/personalGallery/1');
};

//@desc Photogallery opening page
//@route GET /personalGallery/edit/:id
//@access private

const personalGalleryEdit = async (req, res) => {
	const photoId = parseInt(req.params.id);
	const userId = req.session.userId;
	let conn;
	if(photoId < 1 || isNaN(photoId)){
		return res.redirect('/personalGallery/1');
	}
	try {
		conn = await mysql.createConnection({
			host: process.env.DB_HOST,
			user: process.env.DB_USER,
			password: process.env.DB_PASS,
			database: process.env.DB_NAME
		});
		const sqlReq = 'SELECT id, file_name, alt_text, privacy FROM galleryphotos WHERE id = ? AND user_id = ? AND deleted IS NULL';
		const [photos] = await conn.execute(sqlReq, [photoId, userId]);
		if(photos.length === 0){
			return res.redirect('/personalGallery/1');
		}
		const photo = photos[0];
		res.render('personalGalleryEdit', {photo: photo, imagehref: process.env.GALLERY_NORMAL_URL});
	}
	catch (err) {
		console.log('Viga: ' + err);
		res.redirect('/personalGallery/1');
	}
	finally {
		if(conn){
			await conn.end();
		}
	}
}

//@desc Photogallery opening page
//@route GET /personalGallery/edit
//@access private
const personalGalleryUpdate = async (req, res) => {
	const photoId = parseInt(req.params.id);
	const userId = req.session.userId;
	const privacy = Number(req.body.privacyInput);
	const altText = req.body.altInput;
	let conn;
	if(photoId < 1 || isNaN(photoId)){
		return res.redirect('/personalGallery/1');
	}
	
	try {
		conn = await mysql.createConnection({
			host: process.env.DB_HOST,
			user: process.env.DB_USER,
			password: process.env.DB_PASS,
			database: process.env.DB_NAME
		});
		if(req.body.photoDelete){
			const sqlReq = 'UPDATE galleryphotos SET deleted = NOW() WHERE id = ? AND user_id = ? AND deleted IS NULL';
			const [result] = await conn.execute(sqlReq, [photoId, userId]);
			if(result.affectedRows === 0){
				return res.redirect('/personalGallery/1');
			}
		}
		else {
			if(![1, 2, 3].includes(privacy)){
			return res.redirect('/personalGallery/1');
			}
			
			const sqlReq = 'UPDATE galleryphotos SET privacy = ?, alt_text = ? WHERE id = ? AND user_id = ? AND deleted IS NULL';
			const [result] = await conn.execute(sqlReq, [privacy, altText, photoId, userId]);
		}
		if(result.affectedRows === 0){
			return res.redirect('/personalGallery/1');
		}
		res.redirect('/personalGallery/1');
	}
	catch (err) {
		console.log('Viga: ' + err);
		res.redirect('/personalGallery/1');
	}
	finally {
		if(conn){
			await conn.end();
		}
	}
}


//@desc Photogallery
//@route GET /personalGallery/:page
//@access private

const personalGalleryPage = async (req, res) => {
	let page = parseInt(req.params.page);
	let conn;
	let skip = 0;
	const limit = 5;
	const privacy = 3;
	const userId = req.session.userId;
	if(page < 1 || isNaN(page)){
		page = 1;
	}
	try {
		conn = await mysql.createConnection({
			host: process.env.DB_HOST,
			user: process.env.DB_USER,
			password: process.env.DB_PASS,
			database: process.env.DB_NAME
		});
		
		//peab ka lisama AND privacy >= ? pärast WHERE osa
		let sqlReq = 'SELECT count(id) AS photos FROM galleryphotos WHERE user_id = ? AND deleted IS NULL';
		const [countResult] = await conn.execute(sqlReq, [userId]);
		const photoCount = countResult[0].photos;
		//kui leheküljenumber on liiga suur
		if((page - 1) * limit >= photoCount){
			//valin kõige viimase võimaliku lehekülje, ceil ümardab üles
			page = Math.max(1, Math.ceil(photoCount / limit));
		}
		skip = (page - 1) * limit;
		
		//teeme navigatsioonilingid back-endis
		let personalGalleryLinks;
		//tagasi liikumiseks
		if(page === 1){
			personalGalleryLinks = 'Eelmine leht &nbsp;&nbsp;&nbsp; | &nbsp;&nbsp;&nbsp;';
		} else {
			personalGalleryLinks = `<a href="/personalGallery/${page - 1}">Eelmine leht</a> &nbsp;&nbsp;&nbsp; | &nbsp;&nbsp;&nbsp;`;
		}
		//edasi liikumiseks
		if(page * limit >= photoCount){
			personalGalleryLinks += 'Järgmine leht';
		} else {
			personalGalleryLinks += `<a href="/personalGallery/${page + 1}">Järgmine leht</a>`;
		}
		
		sqlReq = 'SELECT id, file_name, alt_text, privacy FROM galleryphotos WHERE user_id = ? AND deleted IS NULL LIMIT ?,?';
		
		const [photos] = await conn.execute(sqlReq, [userId, skip, limit]);
		let galleryData = [];
		for (let i = 0; i < photos.length; i ++){
			let altText = "Galeriipilt";
			if (photos[i].alt_text) {
				altText = photos[i].alt_text;
			}
			galleryData.push({src: photos[i].file_name, alt: altText, id: photos[i].id, privacy: photos[i].privacy});
		}
		res.render('personalGallery', {galleryData: galleryData, imagehref: process.env.GALLERY_THUMBNAIL_URL, personalLinks: personalGalleryLinks});
	}
	catch (err) {
		console.log('Viga: ' + err);
		personalGalleryLinks = 'Eelmine leht &nbsp;&nbsp;&nbsp; | &nbsp;&nbsp;&nbsp; Järgmine leht';
		res.render('personalGallery', {galleryData: [], imagehref: process.env.GALLERY_THUMBNAIL_URL, personalLinks: personalGalleryLinks});
	}
	finally {
		if(conn){
			await conn.end();
		}
	}
};

module.exports = {
	personalGalleryHome,
	personalGalleryEdit,
	personalGalleryUpdate,
	personalGalleryPage
}