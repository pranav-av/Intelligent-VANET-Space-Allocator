const express = require('express');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { verifyToken, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// Synchronize node profile (Register)
router.post('/register', (req, res) => {
  const { email, password, name, rfid, avatar } = req.body;

  if (!email || !password || !name) {
    return res.status(400).json({ error: "Missing required fields." });
  }

  const existing = db.findUserByEmail(email);
  if (existing) {
    return res.status(409).json({ error: "Node already exists in repository." });
  }

  const newUser = {
    email,
    password, // Plain string for simplicity in sandbox database, but mirrors crypt in prod
    name,
    role: "USER",
    rfid: rfid || 'RFID-NEXUS-' + Math.floor(1000 + Math.random() * 9000),
    balance: 50.00,
    avatar: avatar || name.replace(/\s+/g, '')
  };

  db.addUser(newUser);
  return res.status(201).json({ message: "Node synchronized successfully.", user: { email, name, role: newUser.role } });
});

// Establish Session (Login)
router.post('/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "Email and passcode required." });
  }

  const user = db.findUserByEmail(email);
  if (!user || user.password !== password) {
    return res.status(401).json({ error: "Security decryption failed: Invalid credentials." });
  }

  // Generate Session Token
  const token = jwt.sign(
    { email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '24h' }
  );

  return res.json({
    message: "Handshake established.",
    token,
    user: {
      email: user.email,
      name: user.name,
      role: user.role,
      rfid: user.rfid,
      balance: user.balance,
      avatar: user.avatar
    }
  });
});

// Get User Profile
router.get('/profile', verifyToken, (req, res) => {
  const user = db.findUserByEmail(req.user.email);
  if (!user) {
    return res.status(404).json({ error: "User profile not found." });
  }

  return res.json({
    email: user.email,
    name: user.name,
    role: user.role,
    rfid: user.rfid,
    balance: user.balance,
    avatar: user.avatar
  });
});

// Recharge transponder balance
router.post('/recharge', verifyToken, (req, res) => {
  const amount = parseFloat(req.body.amount || 20);
  const user = db.findUserByEmail(req.user.email);
  
  if (!user) {
    return res.status(404).json({ error: "User profile not found." });
  }

  const updatedUser = db.updateUser(user.email, { balance: user.balance + amount });
  return res.json({
    message: "Transponder wallet recharged.",
    balance: updatedUser.balance
  });
});

module.exports = router;
