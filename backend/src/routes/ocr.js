const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { authenticate } = require('../middleware/auth');
const { extractTextFromImage, parseReceiptText } = require('../services/ocrService');

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = 'uploads/bills';
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${Math.random().toString(36).substr(2, 9)}${path.extname(file.originalname)}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];
    cb(null, allowed.includes(file.mimetype));
  },
});

// Process bill image with OCR
router.post('/process', authenticate, upload.single('bill'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No image uploaded' });

  const imagePath = req.file.path;
  const imageUrl = `${process.env.API_BASE_URL || ''}/uploads/bills/${req.file.filename}`;

  try {
    const rawText = await extractTextFromImage(imagePath);
    const parsed = parseReceiptText(rawText);

    res.json({
      success: true,
      image_url: imageUrl,
      ocr_result: parsed,
      raw_text: rawText,
    });
  } catch (err) {
    console.error('OCR error:', err);
    // Return partial result even on failure
    res.json({
      success: false,
      image_url: imageUrl,
      ocr_result: { items: [], total: 0, tax: 0, confidence: 0 },
      error: 'OCR processing failed - please enter manually',
    });
  }
});

// Reprocess with manual corrections
router.post('/reprocess', authenticate, async (req, res) => {
  const { raw_text } = req.body;
  if (!raw_text) return res.status(400).json({ error: 'raw_text required' });
  
  try {
    const parsed = parseReceiptText(raw_text);
    res.json({ ocr_result: parsed });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
