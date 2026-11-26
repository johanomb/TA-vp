const express = require('express');
const fs = require('fs').promises;
//moodul URL-i lahtiharutamiseks, et saaks POST osad ka kätte
const bodyparser = require('body-parser');
//moodul andmebaasiga suhtlemiseks, promises osaga async programmeeerimise jaoks
const mysql = require('mysql2/promise');
//moodul .env faili lugemiseks, keskkonnamuutujate parsimiseks
require('dotenv').config();
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);

const checkLogin = require('./src/checkLogin');
const dateET = require('./src/dateTimeET');

const textRef = 'public/txt/vanasonad.txt';
const regTextRef = 'public/txt/visits.txt';

//käivitan express.js funktsiooni ja annan nimeks "app"
const app = express();
//võtan kasutusele sessiooni
/* app.use(session({
	secret: process.env.SES_SECRET,
	saveUninitialized: false,
	resave: false
})); */
const sessionStore = new MySQLStore({
	host: process.env.DB_HOST,
	user: process.env.DB_USER,
	password: process.env.DB_PASS,
	database: process.env.DB_NAME
});
app.use(session({
	secret: process.env.SES_SECRET,
	store: sessionStore,
	saveUninitialized: false,
	resave: false,
	cookie: {
		maxAge: 1000 * 60 * 60 * 1 //sessiooni küpsiste aegumisaeg, tund aega
	}
}));

//määrame veebilehtedele mallide renderdamise mootori
app.set('view engine', 'ejs');
//määran ühe päris kataloogi virtuaalses serveris kättesaadavaks
app.use(express.static('public'));
app.use(bodyparser.urlencoded({extended: true})); //kui vormidest ainult tekst, siis "false"
app.use(express.urlencoded({extended: true }));

//loon andmebaasiühenduse, connectioni
//const conn = mysql.createConnection({
	//host: 'localhost',
	//user: 'if26',
	//password: 'ifikas26',
	//database: 'if26_johanna'
//});

//marsruudid
app.get('/', async (req, res)=>{
	//res.send('Express.js läks käima ja serveerib meile veebi.');
	//const dayNow = dateET.day();
	const dateNow = dateET.fullDate();
	const timeNow = dateET.fullTime();
	let conn;
	try {
		let sqlReq = 'SELECT file_name, alt_text FROM galleryphotos WHERE id = (SELECT MAX(id) FROM galleryphotos WHERE privacy = ? AND deleted IS NULL)';
		const privacy = 3;
		conn = await mysql.createConnection({
				host: process.env.DB_HOST,
				user: process.env.DB_USER,
				password: process.env.DB_PASS,
				database: process.env.DB_NAME
		});
		
		const [rows] = await conn.execute(sqlReq, [privacy]);

		let imgAlt = "Avalik foto";
		let imgFile = 'pic/vp_logo_small.png';

		if (rows.length > 0) {
			if (rows[0].alt_text !== "") {
				imgAlt = rows[0].alt_text;
			}

			imgFile = process.env.GALLERY_NORMAL_URL + rows[0].file_name;
		}
		res.render('index', {dateNow: dateNow, timeNow: timeNow, imgFile: imgFile, imgAlt: imgAlt});
	}
	catch (err) {
		console.log(err);
		res.render('index', {dateNow: dateNow, timeNow: timeNow, imgFile: 'pic/vp_logo_small.png', imgAlt: 'VP logo'});
	}
	finally {
		if(conn){
			await conn.end();
		}
	}
});

//sisseloginud kasutajate avaleht
app.get('/home', checkLogin.isLogin, (req, res)=>{
	res.render('home');
});

//väljalogimine
app.get('/logout', (req, res)=>{
	res.redirect('/');
});

app.get('/vanasona', async (req, res)=>{
	try {
		const data = await fs.readFile(textRef, 'utf8');
		let folkWisdom = data.split(';');
		res.render('vanasona', {wisdom: folkWisdom[Math.round(Math.random() * (folkWisdom.length - 1))]});
	}
	catch (err) {
		console.log(err);
		res.render('vanasona', {wisdom: 'Ei leidnud ühtegi vanasõna!'});
	}
});

app.get('/marsruut', (req, res)=>{
	res.render('marsruut');
});

//Külastuse marsruudid
const külastusRouter = require('./routes/külastusRoutes');
app.use('/regvisit', külastusRouter);

//Eesti filmi marsruudid
const eestifilmRouter = require('./routes/eestifilmRoutes');
app.use('/eestifilm', eestifilmRouter);

//Galeriipiltide üleslaadimine
const galleryPhotoUploadRouter = require('./routes/galleryPhotoUploadRoutes')
app.use('/galleryPhotoUpload', galleryPhotoUploadRouter);

//avalik galerii
const galleryRouter = require('./routes/galleryRoutes')
app.use('/gallery', galleryRouter);



/* Dünaamilise parameetri abil luua üks leht oma üleslaetud fotode andmete muutmiseks.

Lisage galerii, mis näitab vaid sisseloginud kasutaja oma pilte (kellel pole veel olemas).

Tehke nii, et iga pilt oleks lingiks ja viiks lehele aadressiga ...omagalerii .../edit/:id
Kus id on foto id

Sellel "edit" lehel tuleb fotot näidata ning lisaks peab olema vorm, kus saab valida privacy ja alt-teksti. Vormis tuleb senised väärtused juba valmis panna.

Submit nupu vajutamisel tuleb post marsruudis teha andmetabelis andmete muutmine - UPDATE käsk. Seejuures tuleks enne muutmist kontrollida, kas see pilt ikka tõesti on teie oma. Ehk siis andmebaasist user_id ja sessioonimuutuja userId peavad kattuma. Veel parem, võõrast pilti isegi ei üritata näidata.

Andmeid muudab SQL käsk UPDATE, näiteks: UPDATE galleryphotos SET privacy = ?, alttext=? WHERE id=?

Võimaldage ka foto "kustutamist". Selleks tuleb andmebaasis "deleted" väljale panna kustutamise hetke aeg. Seda teeb SQL funktsioon NOW(). Seega on see muutus vaja SQL lausesse kirjutada. See tähendab, et lihtsalt andmete muutmisel on vaja üht SQL lauset ja kustutamisel teist. Võite andmete vormi lisada näiteks märkeruudu "deleted", mille märkimise puhul valitakse kustutamise lause. Võite ka teha teise vormi samale lehele, kus on vaid submit nupp nimega näiteks "photoDelete". Kontrolleris saate siis IF lausega uurida, kumba nuppu vajutati (muutmine või kustutamine).

Kustutab näiteks käsk: UPDATE galleryphotos SET deleted = NOW() WHERE id=? */

//isiklik galerii
const personalGalleryRouter = require('./routes/personalGalleryRoutes')
app.use('/personalGallery', personalGalleryRouter);

//kasutajakonto loomise marsruut
const signupRouter = require('./routes/signupRoutes')
app.use('/signup', signupRouter);

//sisselogimise marsruut
const signinRouter = require('./routes/signinRoutes')
app.use('/signin', signinRouter);

app.listen(5111);