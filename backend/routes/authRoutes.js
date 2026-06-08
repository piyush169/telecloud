const express = require('express');
const { Api, TelegramClient } = require('telegram');
const { StringSession } = require('telegram/sessions');
const jwt = require('jsonwebtoken');
const db = require('../database');

const router = express.Router();

// Temporary memory store to hold the client while waiting for the OTP
const pendingClients = new Map();

// Step 1: Send the OTP to the user's phone
router.post('/send-code', async (req, res) => {
  const { phone } = req.body;
  if (!phone) return res.status(400).json({ error: 'Phone number is required' });

  try {
    const session = new StringSession('');
    const client = new TelegramClient(session, parseInt(process.env.TELEGRAM_API_ID), process.env.TELEGRAM_API_HASH, { connectionRetries: 5 });
    
    await client.connect();
    
    const result = await client.sendCode({
      apiId: parseInt(process.env.TELEGRAM_API_ID),
      apiHash: process.env.TELEGRAM_API_HASH
    }, phone);

    // Save client state temporarily to verify the code next
    pendingClients.set(phone, { client, phoneCodeHash: result.phoneCodeHash });

    res.json({ success: true, message: 'OTP sent to Telegram app' });
  } catch (error) {
    console.error('Send Code Error:', error);
    res.status(500).json({ error: error.message || 'Failed to send OTP' });
  }
});

// Step 2: Verify the OTP and save the Session String
router.post('/verify-code', async (req, res) => {
  const { phone, code } = req.body;
  
  if (!pendingClients.has(phone)) {
    return res.status(400).json({ error: 'Session expired or not found. Request a new code.' });
  }

  const { client, phoneCodeHash } = pendingClients.get(phone);

  try {
    // Log in to Telegram MTProto
    await client.invoke(new Api.auth.SignIn({
      phoneNumber: phone,
      phoneCodeHash: phoneCodeHash,
      phoneCode: code
    }));

    // Extract the magical session string that lets us bypass login in the future
    const sessionString = client.session.save();

    // Save or update the user in SQLite
    db.get(`SELECT id FROM users WHERE phone = ?`, [phone], (err, row) => {
      if (err) throw err;

      if (row) {
        db.run(`UPDATE users SET session_string = ? WHERE phone = ?`, [sessionString, phone]);
        finishLogin(res, row.id, phone, client);
      } else {
        db.run(`INSERT INTO users (phone, session_string) VALUES (?, ?)`, [phone, sessionString], function(err) {
          if (err) throw err;
          finishLogin(res, this.lastID, phone, client);
        });
      }
    });

  } catch (error) {
    console.error('Verify Code Error:', error);
    res.status(400).json({ error: 'Invalid code or 2FA is enabled (disable 2FA for this to work).' });
  }
});

function finishLogin(res, userId, phone, client) {
  const token = jwt.sign({ id: userId, phone }, process.env.JWT_SECRET, { expiresIn: '30d' });
  pendingClients.delete(phone); // Clear from memory
  client.disconnect(); // Free up resources
  res.json({ success: true, token });
}

module.exports = router;