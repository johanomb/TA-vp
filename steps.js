const express = require('express');
const fs = require('fs').promises;
const bodyparser = require('body-parser');
const mysql = require('mysql2/promise');
require('dotenv').config();
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);

const dateET = require('./src/dateTimeET');
const app = express();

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
		maxAge: 1000 * 60 * 60 * 1
	}
}));

app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(bodyparser.urlencoded({extended: true}));
app.use(express.urlencoded({extended: true }));

//marsruudid
app.get('/', async (req, res)=>{
	const dateNow = dateET.fullDate();
	const timeNow = dateET.fullTime();
	
	const now = new Date();
	let year = now.getFullYear();
	let month = now.getMonth() + 1;
	let day = now.getDate();
	if (month < 10){
		month = '0' + month;
	}
	if (day < 10){
		day = '0' + day;
	}
	const todayDate = year + '-' + month + '-' + day;
	let conn;
	try {
		let imgFile = 'pic/vp_logo_small.png';
		conn = await mysql.createConnection({
			host: process.env.DB_HOST,
			user: process.env.DB_USER,
			password: process.env.DB_PASS,
			database: process.env.DB_NAME
		});
		let sqlReq = 'SELECT participant_number, MAX(step_count) AS maxSteps FROM steps GROUP BY participant_number ORDER BY MAX(step_count) DESC LIMIT 3';
		const [topResults] = await conn.execute(sqlReq);
		
		res.render('steps', {notice: 'Ootan andmeid!', dateNow: dateNow, timeNow: timeNow, todayDate: todayDate, topResults: topResults, participantResults: null, imgFile: imgFile, participantNumberInput: '', dateInput: '', stepInput: ''});
	}
	catch (err) {
		console.log(err);
		res.render('steps', {notice: 'Andmete salvestus ebaõnnestus!', dateNow: dateNow, timeNow: timeNow, todayDate: todayDate, topResults: topResults, imgFile: 'pic/vp_logo_small.png'});
	}
	finally {
		if(conn){
			await conn.end();
		}
	}
});

app.post('/', async(req, res)=>{
	const dateNow = dateET.fullDate();
	const timeNow = dateET.fullTime();
	
	//date andmed oleks alati tänase kuupäeva formaadis
	const now = new Date();
	let year = now.getFullYear();
	let month = now.getMonth() + 1;
	let day = now.getDate();
	if (month < 10){
			month = '0' + month;
	}
	if (day < 10){
			day = '0' + day;
	}
	const todayDate = year + '-' + month + '-' + day;
	let conn;

	try {
		conn = await mysql.createConnection({
			host: process.env.DB_HOST,
			user: process.env.DB_USER,
			password: process.env.DB_PASS,
			database: process.env.DB_NAME
		});
		
		let sqlReq = 'SELECT * FROM steps WHERE participant_number = ? AND date = ?';
		const [rows] = await conn.execute(sqlReq, [
			req.body.participantNumberInput, 
			req.body.dateInput
		]);
		
		
		if (rows.length > 0){
			//kui on juba olemas sama kuupäeva ja osaleja sammude arv
			sqlReq = 'UPDATE steps SET step_count = ? WHERE participant_number = ? AND date = ?';
			await conn.execute(sqlReq, [
				req.body.stepInput,
				req.body.participantNumberInput,
				req.body.dateInput
			]);
		}
		else {
			//kui ei ole juba olemas sama kuupäeva ja osaleja sammude arv
			
			sqlReq = 'INSERT INTO steps (participant_number, date, step_count) VALUES (?, ?, ?)';
			await conn.execute(sqlReq, [
				req.body.participantNumberInput,
				req.body.dateInput,
				req.body.stepInput
			]);
		}
		sqlReq = 'SELECT participant_number, MAX(step_count) AS maxSteps FROM steps GROUP BY participant_number ORDER BY MAX(step_count) DESC LIMIT 3';
		const [topResults] = await conn.execute(sqlReq);
		
		sqlReq = 'SELECT date, step_count FROM steps WHERE participant_number = ? ORDER BY date DESC';
		const [participantResults] = await conn.execute(sqlReq, [
			req.body.participantNumberInput
		]);
		
		const dateInput = new Date(req.body.dateInput);	
		
		let imgFile = 'pic/vp_logo_small.png';
		res.render('steps', {notice: 'Andmed salvestati!', dateNow: dateNow, timeNow: timeNow, todayDate: todayDate, topResults: topResults, participantResults: participantResults, imgFile: imgFile, participantNumberInput: '', dateInput: '', stepInput: ''});
	}
	catch (err) {
		console.log(err);
		res.render('steps', {notice: 'Andmete salvestus ebaõnnestus!', dateNow: dateNow, timeNow: timeNow, todayDate: todayDate, topResults: topResults, participantResults: participantResults, imgFile: 'pic/vp_logo_small.png'});
	}
	finally {
		if(conn){
			await conn.end();
		}
	}
});

app.listen(5111);