const express = require('express');
const multer = require('multer');
const fs = require('fs');
const { TelegramClient } = require('telegram');
const { StringSession } = require('telegram/sessions');
const db = require('../database');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();
const upload = multer({ dest: 'uploads/' }); // Temp storage before sending to Telegram

// Helper function to boot up a user's Telegram client from the database
const getUserClient = async (userId) => {
  return new Promise((resolve, reject) => {
    db.get(`SELECT session_string FROM users WHERE id = ?`, [userId], async (err, row) => {
      if (err || !row) return reject('User not found');
      
      const client = new TelegramClient(
        new StringSession(row.session_string), 
        parseInt(process.env.TELEGRAM_API_ID), 
        process.env.TELEGRAM_API_HASH, 
        { connectionRetries: 5 }
      );
      
      await client.connect();
      resolve(client);
    });
  });
};

// 1. Upload File
router.post('/upload', authMiddleware, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file provided' });

  let client;
  try {
    client = await getUserClient(req.user.id);
    
    // Upload exactly to "Saved Messages" (me)
    const uploadedMsg = await client.sendFile('me', {
      file: req.file.path,
      caption: `Uploaded via TeleCloud: ${req.file.originalname}`
    });

    // Save the record so the dashboard knows it exists
    db.run(
      `INSERT INTO files (user_id, file_name, telegram_msg_id, size) VALUES (?, ?, ?, ?)`,
      [req.user.id, req.file.originalname, uploadedMsg.id, req.file.size],
      function(err) {
        if (err) throw err;
        res.json({ success: true, fileId: this.lastID, message: 'Uploaded successfully to Telegram!' });
      }
    );

  } catch (error) {
    console.error('Upload Error:', error);
    res.status(500).json({ error: 'Failed to upload file to Telegram' });
  } finally {
    // ALWAYS clean up the temporary disk file
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    if (client) await client.disconnect();
  }
});

// 2. Get User's Files
router.get('/', authMiddleware, (req, res) => {
  db.all(`SELECT id, file_name, size, created_at FROM files WHERE user_id = ? ORDER BY created_at DESC`, [req.user.id], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json(rows);
  });
});

// 3. Download File
router.get('/download/:id', authMiddleware, async (req, res) => {
  db.get(`SELECT file_name, telegram_msg_id FROM files WHERE id = ? AND user_id = ?`, [req.params.id, req.user.id], async (err, file) => {
    if (err || !file) return res.status(404).json({ error: 'File not found' });

    let client;
    try {
      client = await getUserClient(req.user.id);
      
      // Fetch the specific message containing the file from Telegram
      const messages = await client.getMessages('me', { ids: [file.telegram_msg_id] });
      
      if (!messages.length || !messages[0].media) {
        return res.status(404).json({ error: 'Media missing from Telegram' });
      }

      // Download it from Telegram's servers directly to a buffer
      const buffer = await client.downloadMedia(messages[0]);
      
      // Serve the buffer back to the user's browser as a file download
      res.setHeader('Content-disposition', `attachment; filename="${file.file_name}"`);
      res.setHeader('Content-type', 'application/octet-stream');
      res.send(buffer);

    } catch (error) {
      console.error('Download Error:', error);
      res.status(500).json({ error: 'Failed to stream from Telegram' });
    } finally {
      if (client) await client.disconnect();
    }
  });
});

module.exports = router;