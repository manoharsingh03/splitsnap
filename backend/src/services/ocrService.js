const Tesseract = require('node-tesseract-ocr');
const Jimp = require('jimp');
const path = require('path');
const fs = require('fs');

const OCR_CONFIG = {
  lang: 'eng',
  oem: 1,
  psm: 4,
  tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,/:- ₹%()&@',
};

async function preprocessImage(imagePath) {
  const processedPath = imagePath.replace(/\.[^.]+$/, '_processed.png');
  const image = await Jimp.read(imagePath);
  
  // Auto-enhance for receipt OCR
  image
    .resize(Math.min(image.getWidth() * 2, 2400), Jimp.AUTO)
    .greyscale()
    .contrast(0.3)
    .brightness(0.1)
    .sharpen();

  await image.writeAsync(processedPath);
  return processedPath;
}

async function extractTextFromImage(imagePath) {
  const processedPath = await preprocessImage(imagePath);
  try {
    const text = await Tesseract.recognize(processedPath, OCR_CONFIG);
    fs.unlinkSync(processedPath);
    return text;
  } catch (err) {
    if (fs.existsSync(processedPath)) fs.unlinkSync(processedPath);
    throw err;
  }
}

function parseReceiptText(rawText) {
  const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
  
  const items = [];
  const taxKeywords = /\b(tax|gst|cgst|sgst|igst|vat|cess|surcharge|levy)\b/i;
  const serviceKeywords = /\b(service charge|service fee|packaging|delivery)\b/i;
  const discountKeywords = /\b(discount|offer|promo|coupon|cashback)\b/i;
  const totalKeywords = /\b(total|grand total|amount due|net amount|to pay|payable)\b/i;
  const subtotalKeywords = /\b(subtotal|sub total|sub-total|net total)\b/i;
  const junkKeywords = /\b(thank you|wifi|password|address|gst no|cin:|tel:|mob:|fax:|www\.|gstin|receipt|invoice|bill no|table|order|server|cashier|reg no|welcome|visit us)\b/i;

  let subtotal = 0;
  let tax = 0;
  let serviceCharge = 0;
  let discount = 0;
  let total = 0;
  let merchantName = '';
  let confidence = 0;
  let extractedCount = 0;

  // Try to get merchant name from top lines
  for (let i = 0; i < Math.min(5, lines.length); i++) {
    if (lines[i].length > 3 && !/\d/.test(lines[i]) && !junkKeywords.test(lines[i])) {
      merchantName = lines[i];
      break;
    }
  }

  const pricePattern = /(?:₹|Rs\.?|INR)?\s*(\d{1,6}(?:[.,]\d{1,2})?)/;

  for (const line of lines) {
    if (junkKeywords.test(line)) continue;
    if (line.length < 2) continue;

    const priceMatch = line.match(pricePattern);
    if (!priceMatch) continue;

    const price = parseFloat(priceMatch[1].replace(',', ''));
    if (isNaN(price) || price <= 0 || price > 100000) continue;

    const lineLower = line.toLowerCase();

    if (totalKeywords.test(line) && !subtotalKeywords.test(line)) {
      if (price > total) total = price;
      extractedCount++;
      continue;
    }
    if (subtotalKeywords.test(line)) {
      subtotal = price;
      extractedCount++;
      continue;
    }
    if (taxKeywords.test(line)) {
      tax += price;
      extractedCount++;
      continue;
    }
    if (serviceKeywords.test(line)) {
      serviceCharge += price;
      extractedCount++;
      continue;
    }
    if (discountKeywords.test(line)) {
      discount += price;
      extractedCount++;
      continue;
    }

    // Extract item name (text before price)
    const itemName = line
      .replace(priceMatch[0], '')
      .replace(/[\d\s.,]+$/, '')
      .replace(/^[\s\-_|]+|[\s\-_|]+$/g, '')
      .trim();

    if (itemName.length >= 2) {
      // Try to detect quantity x price
      const qtyMatch = line.match(/(\d+)\s*[xX]\s*(\d+(?:\.\d+)?)/);
      const qty = qtyMatch ? parseFloat(qtyMatch[1]) : 1;
      const unitPrice = qtyMatch ? parseFloat(qtyMatch[2]) : price;
      
      items.push({
        name: itemName.substring(0, 100),
        quantity: qty,
        unit_price: unitPrice,
        total_price: price,
      });
      extractedCount++;
    }
  }

  // Auto-derive missing values
  if (!total && items.length) {
    total = items.reduce((s, i) => s + i.total_price, 0) + tax + serviceCharge - discount;
  }
  if (!subtotal && items.length) {
    subtotal = items.reduce((s, i) => s + i.total_price, 0);
  }

  // Deduplicate items by similar name
  const dedupedItems = deduplicateItems(items);

  // Confidence: based on what we found
  confidence = Math.min(1, extractedCount / Math.max(lines.length * 0.3, 5));
  if (total > 0) confidence = Math.max(confidence, 0.5);
  if (dedupedItems.length > 0 && total > 0) confidence = Math.max(confidence, 0.7);

  return {
    merchant_name: merchantName,
    items: dedupedItems,
    subtotal: parseFloat(subtotal.toFixed(2)),
    tax: parseFloat(tax.toFixed(2)),
    service_charge: parseFloat(serviceCharge.toFixed(2)),
    discount: parseFloat(discount.toFixed(2)),
    total: parseFloat(total.toFixed(2)),
    confidence: parseFloat(confidence.toFixed(3)),
    raw_lines: lines.length,
  };
}

function deduplicateItems(items) {
  const seen = new Map();
  for (const item of items) {
    const key = item.name.toLowerCase().replace(/\s+/g, '');
    if (seen.has(key)) {
      const existing = seen.get(key);
      existing.quantity += item.quantity;
      existing.total_price += item.total_price;
    } else {
      seen.set(key, { ...item });
    }
  }
  return Array.from(seen.values());
}

module.exports = { extractTextFromImage, parseReceiptText, preprocessImage };
