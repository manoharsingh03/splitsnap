const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');

function sanitizeNote(note) {
  return encodeURIComponent(note?.substring(0, 50) || 'SplitSnap bill split');
}

function roundAmount(amount) {
  return Math.round(amount * 100) / 100;
}

function generateUPILink({ upiId, name, amount, note, currency = 'INR', referenceId }) {
  const amt = roundAmount(amount);
  const params = new URLSearchParams({
    pa: upiId,
    pn: name || 'SplitSnap',
    am: amt.toString(),
    cu: currency,
    tn: note || 'Bill Split via SplitSnap',
  });
  if (referenceId) params.set('tr', referenceId);
  return `upi://pay?${params.toString()}`;
}

function generateGPayLink(upiParams) {
  const base = generateUPILink(upiParams);
  // GPay intent URI
  return `intent://pay?${new URLSearchParams({
    pa: upiParams.upiId,
    pn: upiParams.name || 'SplitSnap',
    am: roundAmount(upiParams.amount).toString(),
    cu: 'INR',
    tn: upiParams.note || 'Bill Split',
  }).toString()}#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;end`;
}

function generatePhonePeLink(upiParams) {
  return `intent://pay?${new URLSearchParams({
    pa: upiParams.upiId,
    pn: upiParams.name || 'SplitSnap',
    am: roundAmount(upiParams.amount).toString(),
    cu: 'INR',
    tn: upiParams.note || 'Bill Split',
  }).toString()}#Intent;scheme=upi;package=com.phonepe.app;end`;
}

function generatePaytmLink(upiParams) {
  return `intent://pay?${new URLSearchParams({
    pa: upiParams.upiId,
    pn: upiParams.name || 'SplitSnap',
    am: roundAmount(upiParams.amount).toString(),
    cu: 'INR',
    tn: upiParams.note || 'Bill Split',
  }).toString()}#Intent;scheme=upi;package=net.one97.paytm;end`;
}

function generateBHIMLink(upiParams) {
  return `intent://pay?${new URLSearchParams({
    pa: upiParams.upiId,
    pn: upiParams.name || 'SplitSnap',
    am: roundAmount(upiParams.amount).toString(),
    cu: 'INR',
    tn: upiParams.note || 'Bill Split',
  }).toString()}#Intent;scheme=upi;package=in.org.npci.upiapp;end`;
}

async function generateQRCode(upiLink) {
  try {
    const qrDataUrl = await QRCode.toDataURL(upiLink, {
      errorCorrectionLevel: 'M',
      type: 'image/png',
      width: 300,
      margin: 2,
      color: { dark: '#000000', light: '#ffffff' },
    });
    return qrDataUrl;
  } catch {
    return null;
  }
}

function generatePaymentToken() {
  return crypto.randomBytes(32).toString('hex');
}

function generateShareUrl(token) {
  const baseUrl = process.env.APP_BASE_URL || 'https://splitsnap.app';
  return `${baseUrl}/pay/${token}`;
}

async function buildPaymentLinks({ payeeUpiId, payeeName, amount, note, referenceId }) {
  if (!payeeUpiId) return null;

  const params = { upiId: payeeUpiId, name: payeeName, amount, note, referenceId };
  const upiLink = generateUPILink(params);
  const qrCode = await generateQRCode(upiLink);

  return {
    upi_deep_link: upiLink,
    gpay_link: generateGPayLink(params),
    phonepe_link: generatePhonePeLink(params),
    paytm_link: generatePaytmLink(params),
    bhim_link: generateBHIMLink(params),
    qr_code_url: qrCode,
  };
}

// Calculate equal split with optimized rounding
function calculateEqualSplit(total, participantCount) {
  const base = Math.floor((total * 100) / participantCount) / 100;
  const remainder = Math.round((total - base * participantCount) * 100);
  const amounts = Array(participantCount).fill(base);
  for (let i = 0; i < remainder; i++) amounts[i] += 0.01;
  return amounts;
}

// Distribute tax/service proportionally
function distributeProportionally(total, amounts) {
  const sumAmounts = amounts.reduce((s, a) => s + a, 0);
  if (sumAmounts === 0) return amounts.map(() => 0);
  return amounts.map(a => parseFloat(((a / sumAmounts) * total).toFixed(2)));
}

module.exports = {
  generateUPILink,
  generateGPayLink,
  generatePhonePeLink,
  generatePaytmLink,
  generateBHIMLink,
  generateQRCode,
  generatePaymentToken,
  generateShareUrl,
  buildPaymentLinks,
  calculateEqualSplit,
  distributeProportionally,
  roundAmount,
};
