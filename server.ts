import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, {type NextFunction, type Request, type Response} from 'express';
import nodemailer from 'nodemailer';
import {
  ADVANCE_BKASH_DELIVERY_FEE,
  PRODUCTS,
  type Product,
} from './src/data/catalog.ts';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const ORDERS_FILE = path.resolve(DATA_DIR, 'orders.json');
const STORE_FILE = path.resolve(DATA_DIR, 'store.json');
const PRODUCTS_FILE = path.resolve(DATA_DIR, 'products.json');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

const DEFAULT_RECEIVER_EMAIL = 'bdraselsikder@gmail.com';
const DEFAULT_BKASH_NUMBER = '01714831813';
const SELLER_ADMIN_EMAIL = (
  process.env.SELLER_ADMIN_EMAIL || DEFAULT_RECEIVER_EMAIL
)
  .trim()
  .toLowerCase();

function loadFirebaseProjectId(): string {
  try {
    const raw = fs.readFileSync(
      path.resolve(process.cwd(), 'firebase-applet-config.json'),
      'utf8',
    );
    const parsed = JSON.parse(raw) as {projectId?: string};
    return parsed.projectId || '';
  } catch {
    return '';
  }
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^(\+?88)?01[3-9]\d{8}$/;

interface OrderItemInput {
  productId: string;
  size: string;
  quantity: number;
}

interface StoredOrderItem {
  productId: string;
  name: string;
  colorName: string;
  size: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

interface StoredOrder {
  orderId: string;
  createdAt: string;
  customerName: string;
  phone: string;
  customerEmail: string;
  address: string;
  deliveryZone: 'dhaka' | 'outside';
  note: string;
  items: StoredOrderItem[];
  subtotal: number;
  deliveryFee: number;
  advancePaid: number;
  dueOnDelivery: number;
  total: number;
  bkashSenderNumber: string;
  bkashTrxId: string;
  paymentMethod: 'BKASH_ADVANCE_COD' | 'COD';
  emailStatus: string;
  emailRecipient: string;
}

interface StoreConfig {
  receiverEmail: string;
  bkashNumber?: string;
  sellerPasswordHash?: string;
  sellerPasswordSalt?: string;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
}

function safeDataPath(targetFile: string): string {
  const resolved = path.resolve(targetFile);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  return resolved;
}

function readStoreConfig(): StoreConfig {
  ensureDataDir();
  const safePath = safeDataPath(STORE_FILE);
  const envEmail = process.env.ORDER_RECEIVER_EMAIL?.trim();
  const fallbackEmail =
    envEmail && EMAIL_REGEX.test(envEmail) ? envEmail : DEFAULT_RECEIVER_EMAIL;
  const envBkash = process.env.BKASH_NUMBER?.trim().replace(/[\s-]/g, '');
  const validEnvBkash = envBkash && PHONE_REGEX.test(envBkash) ? envBkash : '';

  if (!fs.existsSync(safePath)) {
    return {
      receiverEmail: fallbackEmail,
      bkashNumber: validEnvBkash || DEFAULT_BKASH_NUMBER,
    };
  }
  try {
    const raw = fs.readFileSync(safePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreConfig>;
    const parsedBkash =
      typeof parsed.bkashNumber === 'string'
        ? parsed.bkashNumber.trim().replace(/[\s-]/g, '')
        : '';
    return {
      receiverEmail:
        envEmail && EMAIL_REGEX.test(envEmail)
          ? envEmail
          : parsed.receiverEmail && EMAIL_REGEX.test(parsed.receiverEmail)
            ? parsed.receiverEmail
            : fallbackEmail,
      bkashNumber:
        validEnvBkash ||
        (PHONE_REGEX.test(parsedBkash) ? parsedBkash : DEFAULT_BKASH_NUMBER),
      sellerPasswordHash: parsed.sellerPasswordHash,
      sellerPasswordSalt: parsed.sellerPasswordSalt,
    };
  } catch {
    return {
      receiverEmail: fallbackEmail,
      bkashNumber: validEnvBkash || DEFAULT_BKASH_NUMBER,
    };
  }
}

function writeStoreConfig(config: StoreConfig): void {
  ensureDataDir();
  const safePath = safeDataPath(STORE_FILE);
  fs.writeFileSync(safePath, JSON.stringify(config, null, 2), 'utf8');
}

function readOrders(): StoredOrder[] {
  ensureDataDir();
  const safePath = safeDataPath(ORDERS_FILE);
  if (!fs.existsSync(safePath)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(safePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredOrder[]) : [];
  } catch {
    return [];
  }
}

function appendOrder(order: StoredOrder): void {
  const existing = readOrders();
  const updated = [order, ...existing].slice(0, 500);
  ensureDataDir();
  const safePath = safeDataPath(ORDERS_FILE);
  fs.writeFileSync(safePath, JSON.stringify(updated, null, 2), 'utf8');
}

function readProducts(): Product[] {
  ensureDataDir();
  const safePath = safeDataPath(PRODUCTS_FILE);
  if (!fs.existsSync(safePath)) {
    fs.writeFileSync(safePath, JSON.stringify(PRODUCTS, null, 2), 'utf8');
    return PRODUCTS;
  }
  try {
    const raw = fs.readFileSync(safePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as Product[]) : PRODUCTS;
  } catch {
    return PRODUCTS;
  }
}

function writeProducts(products: Product[]): void {
  ensureDataDir();
  const safePath = safeDataPath(PRODUCTS_FILE);
  fs.writeFileSync(safePath, JSON.stringify(products, null, 2), 'utf8');
}

function isSafeProductImageUrl(url: string): boolean {
  if (url.startsWith('/src/assets/') || url.startsWith('/api/uploads/')) {
    return !url.includes('..');
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function saveUploadedProductImage(dataUrl: string): string {
  const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    throw new Error('কেবল JPG, PNG বা WebP ছবি আপলোড করা যাবে।');
  }
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 2 * 1024 * 1024) {
    throw new Error('ছবির সাইজ ২ মেগাবাইটের কম হতে হবে।');
  }

  let ext: 'jpg' | 'png' | 'webp' | null = null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    ext = 'jpg';
  } else if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    ext = 'png';
  } else if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    ext = 'webp';
  }

  if (!ext) {
    throw new Error('বৈধ ছবি ফাইল নির্বাচন করুন।');
  }

  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, {recursive: true});
  }
  const filename = `${crypto.randomUUID()}.${ext}`;
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid upload path');
  }
  fs.writeFileSync(resolved, buffer);
  return `/api/uploads/${filename}`;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

let cachedGoogleCerts: {certs: Record<string, string>; expiresAt: number} | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  if (cachedGoogleCerts && Date.now() < cachedGoogleCerts.expiresAt) {
    return cachedGoogleCerts.certs;
  }
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
    {signal: AbortSignal.timeout(6000)},
  );
  if (!res.ok) {
    throw new Error('Failed to fetch Google public certificates');
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/.exec(cacheControl);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  const certs = (await res.json()) as Record<string, string>;
  cachedGoogleCerts = {
    certs,
    expiresAt: Date.now() + Math.max(60_000, ttlMs),
  };
  return certs;
}

async function verifyFirebaseOwnerToken(
  idToken: string,
): Promise<{ok: true; email: string} | {ok: false; status: number; message: string}> {
  if (!FIREBASE_PROJECT_ID) {
    return {ok: false, status: 500, message: 'Firebase কনফিগারেশন পাওয়া যায়নি।'};
  }
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    return {ok: false, status: 401, message: 'অবৈধ টোকেন ফরম্যাট।'};
  }
  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) {
    return {ok: false, status: 401, message: 'অবৈধ টোকেন।'};
  }

  let header: {alg?: string; kid?: string};
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
  };
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return {ok: false, status: 401, message: 'টোকেন ডিকোড করা যায়নি।'};
  }

  if (header.alg !== 'RS256' || !header.kid) {
    return {ok: false, status: 401, message: 'অননুমোদিত টোকেন অ্যালগরিদম।'};
  }

  const certs = await getGooglePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    return {ok: false, status: 401, message: 'টোকেন স্বাক্ষর যাচাই করা যায়নি।'};
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const sigValid = verifier.verify(certPem, Buffer.from(sigB64, 'base64url'));
  if (!sigValid) {
    return {ok: false, status: 401, message: 'টোকেন স্বাক্ষর সঠিক নয়।'};
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
    typeof payload.sub !== 'string' ||
    payload.sub.length === 0 ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300 ||
    typeof payload.auth_time !== 'number' ||
    payload.auth_time > nowSec + 300
  ) {
    return {ok: false, status: 401, message: 'সেশনের মেয়াদ শেষ হয়েছে। পুনরায় সাইন-ইন করুন।'};
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  if (payload.email_verified !== true || email !== SELLER_ADMIN_EMAIL) {
    return {
      ok: false,
      status: 403,
      message: 'অননুমোদিত অ্যাকাউন্ট! কেবল স্টোরের মালিক প্রবেশ করতে পারবেন।',
    };
  }

  return {ok: true, email};
}

async function requireSellerAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({error: 'অননুমোদিত প্রবেশ। স্টোর মালিক হিসেবে Google সাইন-ইন করুন।'});
    return;
  }
  const token = authHeader.slice(7).trim();
  try {
    const result = await verifyFirebaseOwnerToken(token);
    if (!result.ok) {
      res.status(result.status).json({error: result.message});
      return;
    }
    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(401).json({error: 'প্রমাণীকরণ যাচাই করা যায়নি।'});
  }
}

function getConfiguredTransportMode(): 'smtp' | 'resend' | 'formsubmit' {
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    return 'smtp';
  }
  if (process.env.RESEND_API_KEY) {
    return 'resend';
  }
  return 'formsubmit';
}

function buildOrderEmailHtml(order: StoredOrder): string {
  const itemRows = order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;">
          ${escapeHtml(item.name)}<br/>
          <span style="font-size:12px;color:#64748b;">সাইজ: ${escapeHtml(item.size)} · রঙ: ${escapeHtml(item.colorName)}</span>
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:center;color:#0f172a;">${item.quantity}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;color:#0f172a;">৳ ${item.lineTotal.toLocaleString('en-US')}</td>
      </tr>`,
    )
    .join('');

  return `
  <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
    <div style="background:#0f172a;color:#ffffff;padding:20px 24px;">
      <p style="margin:0;font-size:12px;letter-spacing:1px;color:#cbd5e1;">Sikder Fassion — উইন্টার কালেকশন</p>
      <h2 style="margin:6px 0 0;font-size:20px;">নতুন অর্ডার এসেছে (#${escapeHtml(order.orderId)})</h2>
    </div>
    <div style="padding:24px;">
      <p style="margin:0 0 16px;color:#334155;font-size:14px;">সময়: ${escapeHtml(new Date(order.createdAt).toLocaleString('bn-BD', {timeZone: 'Asia/Dhaka'}))}</p>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:16px;margin-bottom:20px;">
        <p style="margin:0 0 6px;font-size:14px;"><strong>ক্রেতার নাম:</strong> ${escapeHtml(order.customerName)}</p>
        <p style="margin:0 0 6px;font-size:14px;"><strong>মোবাইল:</strong> ${escapeHtml(order.phone)}</p>
        ${order.customerEmail ? `<p style="margin:0 0 6px;font-size:14px;"><strong>ক্রেতার ইমেইল:</strong> ${escapeHtml(order.customerEmail)}</p>` : ''}
        <p style="margin:0 0 6px;font-size:14px;"><strong>ডেলিভারি এলাকা:</strong> ${order.deliveryZone === 'dhaka' ? 'ঢাকার ভেতরে' : 'ঢাকার বাইরে'}</p>
        <p style="margin:0;font-size:14px;"><strong>ঠিকানা:</strong> ${escapeHtml(order.address)}</p>
        ${order.note ? `<p style="margin:8px 0 0;font-size:13px;color:#475569;"><strong>নোট:</strong> ${escapeHtml(order.note)}</p>` : ''}
      </div>
      <div style="background:#fdf2f8;border:1px solid #fbcfe8;border-radius:6px;padding:14px 16px;margin-bottom:20px;">
        <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#9d174d;">বিকাশ অগ্রিম ডেলিভারি চার্জ যাচাই তথ্য</p>
        <p style="margin:0 0 4px;font-size:14px;color:#0f172a;"><strong>বিকাশ প্রেরক নম্বর:</strong> ${escapeHtml(order.bkashSenderNumber || '-')}</p>
        <p style="margin:0 0 4px;font-size:14px;color:#0f172a;"><strong>Transaction ID (TrxID):</strong> ${escapeHtml(order.bkashTrxId || '-')}</p>
        <p style="margin:0;font-size:14px;color:#9d174d;"><strong>অগ্রিম পরিশোধিত:</strong> ৳ ${order.advancePaid.toLocaleString('en-US')}</p>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="padding:10px 12px;text-align:left;color:#475569;font-weight:600;">পণ্য</th>
            <th style="padding:10px 12px;text-align:center;color:#475569;font-weight:600;">পরিমাণ</th>
            <th style="padding:10px 12px;text-align:right;color:#475569;font-weight:600;">মূল্য</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>
      <div style="border-top:1px solid #cbd5e1;padding-top:12px;text-align:right;font-size:14px;color:#334155;">
        <p style="margin:0 0 4px;">পণ্যের মূল্য (সাবটোটাল): ৳ ${order.subtotal.toLocaleString('en-US')}</p>
        <p style="margin:0 0 4px;">ডেলিভারি চার্জ (অগ্রিম বিকাশ): ৳ ${order.deliveryFee.toLocaleString('en-US')}</p>
        <p style="margin:0 0 6px;">সর্বমোট বিল: ৳ ${order.total.toLocaleString('en-US')}</p>
        <p style="margin:0 0 4px;color:#9d174d;font-weight:600;">অগ্রিম পরিশোধিত (বিকাশ): -৳ ${order.advancePaid.toLocaleString('en-US')}</p>
        <p style="margin:0;font-size:18px;font-weight:700;color:#0f5132;">ডেলিভারিতে আদায়যোগ্য (COD): ৳ ${order.dueOnDelivery.toLocaleString('en-US')}</p>
      </div>
    </div>
  </div>`;
}

function buildOrderPlainText(order: StoredOrder): string {
  const lines = [
    `নতুন অর্ডার - Sikder Fassion উইন্টার কালেকশন`,
    `অর্ডার আইডি: #${order.orderId}`,
    `ক্রেতার নাম: ${order.customerName}`,
    `মোবাইল: ${order.phone}`,
    order.customerEmail ? `ক্রেতার ইমেইল: ${order.customerEmail}` : '',
    `ডেলিভারি জোন: ${order.deliveryZone === 'dhaka' ? 'ঢাকার ভেতরে' : 'ঢাকার বাইরে'}`,
    `ঠিকানা: ${order.address}`,
    order.note ? `নোট: ${order.note}` : '',
    `--- বিকাশ অগ্রিম পেমেন্ট ---`,
    `বিকাশ প্রেরক নম্বর: ${order.bkashSenderNumber || '-'}`,
    `Transaction ID (TrxID): ${order.bkashTrxId || '-'}`,
    `অগ্রিম পরিশোধিত: ৳ ${order.advancePaid}`,
    `--- পণ্য তালিকা ---`,
    ...order.items.map(
      (i) => `- ${i.name} (${i.size}) x ${i.quantity} = ৳ ${i.lineTotal}`,
    ),
    `পণ্যের মূল্য (সাবটোটাল): ৳ ${order.subtotal}`,
    `ডেলিভারি চার্জ: ৳ ${order.deliveryFee}`,
    `সর্বমোট বিল: ৳ ${order.total}`,
    `ডেলিভারিতে আদায়যোগ্য (COD): ৳ ${order.dueOnDelivery}`,
  ].filter(Boolean);
  return lines.join('\n');
}

async function dispatchOrderEmail(
  order: StoredOrder,
  receiverEmail: string,
): Promise<{status: 'sent' | 'relay_pending' | 'stored_only'; method: string; detail: string}> {
  if (!EMAIL_REGEX.test(receiverEmail)) {
    return {
      status: 'stored_only',
      method: 'none',
      detail: 'অর্ডারটি সার্ভারে সংরক্ষিত হয়েছে।',
    };
  }

  const subject = `নতুন শীতের অর্ডার #${order.orderId} — ${order.customerName} (৳ ${order.total})`;
  const html = buildOrderEmailHtml(order);
  const text = buildOrderPlainText(order);

  // 1. SMTP (Nodemailer) if configured
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const host = process.env.SMTP_HOST || 'smtp.gmail.com';
      const port = Number(process.env.SMTP_PORT || 465);
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: `"Sikder Fassion" <${process.env.SMTP_USER}>`,
        to: receiverEmail,
        replyTo: order.customerEmail || undefined,
        subject,
        text,
        html,
      });

      // Send optional confirmation copy to customer if they entered an email
      if (order.customerEmail && EMAIL_REGEX.test(order.customerEmail)) {
        await transporter
          .sendMail({
            from: `"Sikder Fassion" <${process.env.SMTP_USER}>`,
            to: order.customerEmail,
            subject: `আপনার অর্ডার কনফার্মেশন (#${order.orderId}) — Sikder Fassion`,
            text: `ধন্যবাদ ${order.customerName},\nআপনার অর্ডারটি (#${order.orderId}) সফলভাবে গৃহীত হয়েছে।\n\n${text}`,
            html,
          })
          .catch(() => undefined);
      }

      return {
        status: 'sent',
        method: 'smtp',
        detail: `অর্ডারটি সরাসরি ${receiverEmail} ইমেইলে পাঠানো হয়েছে।`,
      };
    } catch (err) {
      console.error('SMTP send failed:', err);
    }
  }

  // 2. Resend API if configured
  if (process.env.RESEND_API_KEY) {
    try {
      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'Sikder Fassion <onboarding@resend.dev>',
          to: [receiverEmail],
          reply_to: order.customerEmail || undefined,
          subject,
          html,
          text,
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (resendRes.ok) {
        return {
          status: 'sent',
          method: 'resend',
          detail: `অর্ডারটি সরাসরি ${receiverEmail} ইমেইলে পাঠানো হয়েছে।`,
        };
      }
    } catch (err) {
      console.error('Resend send failed:', err);
    }
  }

  // 3. Zero-config FormSubmit.co AJAX relay to merchant email
  try {
    const appOrigin = process.env.APP_URL || `http://localhost:${PORT}`;
    const formRes = await fetch(
      `https://formsubmit.co/ajax/${encodeURIComponent(receiverEmail)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Origin: appOrigin,
          Referer: `${appOrigin}/`,
        },
        body: JSON.stringify({
          _subject: subject,
          _template: 'table',
          _captcha: 'false',
          অর্ডার_আইডি: `#${order.orderId}`,
          ক্রেতার_নাম: order.customerName,
          মোবাইল: order.phone,
          ক্রেতার_ইমেইল: order.customerEmail || 'দেওয়া হয়নি',
          ডেলিভারি_এলাকা: order.deliveryZone === 'dhaka' ? 'ঢাকার ভেতরে' : 'ঢাকার বাইরে',
          ঠিকানা: order.address,
          পণ্য_তালিকা: order.items
            .map((i) => `${i.name} (${i.size}) x ${i.quantity} = ৳${i.lineTotal}`)
            .join(' | '),
          বিকাশ_নম্বর: order.bkashSenderNumber || '-',
          বিকাশ_TrxID: order.bkashTrxId || '-',
          অগ্রিম_বিকাশ_ডেলিভারি: `৳ ${order.advancePaid}`,
          ডেলিভারিতে_আদায়যোগ্য_COD: `৳ ${order.dueOnDelivery}`,
          সর্বমোট_বিল: `৳ ${order.total}`,
          নোট: order.note || '-',
        }),
        signal: AbortSignal.timeout(8000),
      },
    );

    if (formRes.ok) {
      const payload = (await formRes.json().catch(() => ({}))) as {
        success?: string | boolean;
        message?: string;
      };
      if (payload.success === true || payload.success === 'true') {
        return {
          status: 'sent',
          method: 'formsubmit',
          detail: `অর্ডারটি ${receiverEmail} ইমেইলে প্রেরণ করা হয়েছে।`,
        };
      }
      return {
        status: 'relay_pending',
        method: 'formsubmit',
        detail: `অর্ডারটি ${receiverEmail} এ প্রেরণ করা হয়েছে (প্রথমবার ইমেইল ভেরিফিকেশন প্রয়োজন হতে পারে)।`,
      };
    }
  } catch (err) {
    console.error('FormSubmit relay error:', err);
  }

  return {
    status: 'stored_only',
    method: 'local_inbox',
    detail: 'অর্ডারটি নিরাপদে সার্ভারে সংরক্ষিত হয়েছে এবং বিক্রেতা প্যানেলে দেখা যাবে।',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '4mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true});
  });

  app.get('/api/products', (_req, res) => {
    res.json({products: readProducts()});
  });

  app.get('/api/uploads/:filename', (req, res) => {
    const filename = req.params.filename;
    if (!/^[a-f0-9-]+\.(jpg|png|webp)$/.test(filename)) {
      res.status(404).end();
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved);
  });

  app.get('/api/store-info', (_req, res) => {
    const config = readStoreConfig();
    res.json({
      advanceDeliveryFee: ADVANCE_BKASH_DELIVERY_FEE,
      supportEmail: config.receiverEmail,
      bkashNumber: config.bkashNumber || '',
    });
  });

  app.post('/api/orders', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const customerName =
        typeof body.customerName === 'string' ? body.customerName.trim() : '';
      const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
      const cleanPhone = rawPhone.replace(/[\s-]/g, '');
      const customerEmail =
        typeof body.customerEmail === 'string' ? body.customerEmail.trim() : '';
      const address = typeof body.address === 'string' ? body.address.trim() : '';
      const deliveryZone = body.deliveryZone === 'outside' ? 'outside' : 'dhaka';
      const note = typeof body.note === 'string' ? body.note.trim().slice(0, 300) : '';
      const rawBkashSender =
        typeof body.bkashSenderNumber === 'string' ? body.bkashSenderNumber.trim() : '';
      const cleanBkashSender = rawBkashSender.replace(/[\s-]/g, '');
      const bkashTrxId =
        typeof body.bkashTrxId === 'string'
          ? body.bkashTrxId.trim().toUpperCase()
          : '';
      const rawItems = Array.isArray(body.items) ? body.items : [];

      if (customerName.length < 2 || customerName.length > 100) {
        res.status(400).json({error: 'অনুগ্রহ করে আপনার সঠিক পূর্ণ নাম লিখুন।'});
        return;
      }
      if (!PHONE_REGEX.test(cleanPhone)) {
        res.status(400).json({
          error: 'অনুগ্রহ করে সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।',
        });
        return;
      }
      if (customerEmail && (!EMAIL_REGEX.test(customerEmail) || customerEmail.length > 120)) {
        res.status(400).json({error: 'প্রদত্ত ইমেইল ঠিকানাটি সঠিক নয়।'});
        return;
      }
      if (address.length < 6 || address.length > 300) {
        res.status(400).json({error: 'অনুগ্রহ করে সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন।'});
        return;
      }
      if (!PHONE_REGEX.test(cleanBkashSender)) {
        res.status(400).json({
          error: 'অনুগ্রহ করে যে বিকাশ নম্বর থেকে ১৩০ টাকা পাঠিয়েছেন, সেই সঠিক ১১ ডিজিটের নম্বরটি লিখুন।',
        });
        return;
      }
      if (!/^[A-Z0-9]{6,20}$/.test(bkashTrxId)) {
        res.status(400).json({
          error: 'অনুগ্রহ করে বিকাশের সঠিক Transaction ID (TrxID) লিখুন (কমপক্ষে ৬ অক্ষরের ইংরেজি অক্ষর ও সংখ্যা)।',
        });
        return;
      }
      if (rawItems.length === 0 || rawItems.length > 20) {
        res.status(400).json({error: 'অর্ডার করার জন্য অন্তত একটি পণ্য নির্বাচন করুন।'});
        return;
      }

      const currentProducts = readProducts();
      const verifiedItems: StoredOrderItem[] = [];
      for (const rawItem of rawItems) {
        if (!rawItem || typeof rawItem !== 'object') {
          res.status(400).json({error: 'পণ্যের তথ্য সঠিক নয়।'});
          return;
        }
        const candidate = rawItem as Partial<OrderItemInput>;
        const product = currentProducts.find((p) => p.id === candidate.productId);
        if (!product) {
          res.status(400).json({error: 'নির্বাচিত পণ্যটি খুঁজে পাওয়া যায়নি।'});
          return;
        }
        const size =
          typeof candidate.size === 'string' && product.sizes.includes(candidate.size)
            ? candidate.size
            : product.sizes[0];
        const qty = Number(candidate.quantity);
        if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
          res.status(400).json({error: 'পণ্যের পরিমাণ ১ থেকে ২০ এর মধ্যে হতে হবে।'});
          return;
        }
        verifiedItems.push({
          productId: product.id,
          name: product.name,
          colorName: product.colorName,
          size,
          quantity: qty,
          unitPrice: product.price,
          lineTotal: product.price * qty,
        });
      }

      const subtotal = verifiedItems.reduce((sum, item) => sum + item.lineTotal, 0);
      const deliveryFee = ADVANCE_BKASH_DELIVERY_FEE;
      const advancePaid = ADVANCE_BKASH_DELIVERY_FEE;
      const dueOnDelivery = subtotal;
      const total = subtotal + deliveryFee;

      const orderId = `SHW-${crypto.randomInt(1000, 9999)}`;
      const config = readStoreConfig();

      const order: StoredOrder = {
        orderId,
        createdAt: new Date().toISOString(),
        customerName,
        phone: cleanPhone,
        customerEmail,
        address,
        deliveryZone,
        note,
        items: verifiedItems,
        subtotal,
        deliveryFee,
        advancePaid,
        dueOnDelivery,
        total,
        bkashSenderNumber: cleanBkashSender,
        bkashTrxId,
        paymentMethod: 'BKASH_ADVANCE_COD',
        emailStatus: 'pending',
        emailRecipient: config.receiverEmail,
      };

      const emailResult = await dispatchOrderEmail(order, config.receiverEmail);
      order.emailStatus = `${emailResult.status}:${emailResult.method}`;
      appendOrder(order);

      res.status(201).json({
        success: true,
        order,
        emailDelivery: emailResult,
      });
    } catch (err) {
      console.error('Order creation error:', err);
      res.status(500).json({error: 'অর্ডার সম্পন্ন করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'});
    }
  });

  // Seller Panel Management Endpoints (strictly protected by Firebase Owner Auth)
  app.get('/api/seller/orders', requireSellerAuth, (_req, res) => {
    const config = readStoreConfig();
    const orders = readOrders();
    res.json({
      orders,
      receiverEmail: config.receiverEmail,
      envLockedEmail: Boolean(process.env.ORDER_RECEIVER_EMAIL?.trim()),
      bkashNumber: config.bkashNumber || '',
      envLockedBkash: Boolean(process.env.BKASH_NUMBER?.trim()),
      transportMode: getConfiguredTransportMode(),
    });
  });

  app.patch('/api/seller/settings', requireSellerAuth, (req, res) => {
    const config = readStoreConfig();
    const envEmail = process.env.ORDER_RECEIVER_EMAIL?.trim();
    const envBkash = process.env.BKASH_NUMBER?.trim();

    let nextReceiverEmail = config.receiverEmail;
    if (req.body?.receiverEmail !== undefined) {
      const candidateEmail =
        typeof req.body.receiverEmail === 'string'
          ? req.body.receiverEmail.trim()
          : '';
      if (envEmail && candidateEmail !== config.receiverEmail) {
        res.status(400).json({
          error:
            'ORDER_RECEIVER_EMAIL সার্ভার সিক্রেটে সেট করা আছে, তাই এখান থেকে পরিবর্তন করা যাবে না।',
        });
        return;
      }
      if (!envEmail) {
        if (!EMAIL_REGEX.test(candidateEmail) || candidateEmail.length > 120) {
          res.status(400).json({error: 'অনুগ্রহ করে সঠিক ইমেইল ঠিকানা লিখুন।'});
          return;
        }
        nextReceiverEmail = candidateEmail;
      }
    }

    let nextBkashNumber = config.bkashNumber || '';
    if (req.body?.bkashNumber !== undefined) {
      const cleanBkash =
        typeof req.body.bkashNumber === 'string'
          ? req.body.bkashNumber.trim().replace(/[\s-]/g, '')
          : '';
      if (envBkash && cleanBkash !== nextBkashNumber) {
        res.status(400).json({
          error:
            'BKASH_NUMBER সার্ভার সিক্রেটে সেট করা আছে, তাই এখান থেকে পরিবর্তন করা যাবে না।',
        });
        return;
      }
      if (!envBkash) {
        if (cleanBkash && !PHONE_REGEX.test(cleanBkash)) {
          res.status(400).json({
            error:
              'অনুগ্রহ করে সঠিক ১১ ডিজিটের বিকাশ নম্বর লিখুন (যেমন: 017XXXXXXXX)।',
          });
          return;
        }
        nextBkashNumber = cleanBkash;
      }
    }

    writeStoreConfig({
      ...config,
      receiverEmail: nextReceiverEmail,
      bkashNumber: nextBkashNumber,
    });
    res.json({
      receiverEmail: nextReceiverEmail,
      bkashNumber: nextBkashNumber,
    });
  });

  app.post('/api/seller/test-email', requireSellerAuth, async (_req, res) => {
    const config = readStoreConfig();
    const sampleOrder: StoredOrder = {
      orderId: `TEST-${crypto.randomInt(100, 999)}`,
      createdAt: new Date().toISOString(),
      customerName: 'পরীক্ষামূলক অর্ডার (Test)',
      phone: '01700000000',
      customerEmail: '',
      address: 'ধানমন্ডি, ঢাকা ১২০৯',
      deliveryZone: 'dhaka',
      note: 'ইমেইল ডেলিভারি টেস্ট',
      items: [
        {
          productId: PRODUCTS[0].id,
          name: PRODUCTS[0].name,
          colorName: PRODUCTS[0].colorName,
          size: 'L',
          quantity: 1,
          unitPrice: PRODUCTS[0].price,
          lineTotal: PRODUCTS[0].price,
        },
      ],
      subtotal: PRODUCTS[0].price,
      deliveryFee: ADVANCE_BKASH_DELIVERY_FEE,
      advancePaid: ADVANCE_BKASH_DELIVERY_FEE,
      dueOnDelivery: PRODUCTS[0].price,
      total: PRODUCTS[0].price + ADVANCE_BKASH_DELIVERY_FEE,
      bkashSenderNumber: '01700000000',
      bkashTrxId: 'TEST9A8B7C',
      paymentMethod: 'BKASH_ADVANCE_COD',
      emailStatus: 'testing',
      emailRecipient: config.receiverEmail,
    };

    const result = await dispatchOrderEmail(sampleOrder, config.receiverEmail);
    res.json({result, receiverEmail: config.receiverEmail});
  });

  app.get('/api/seller/products', requireSellerAuth, (_req, res) => {
    res.json({products: readProducts()});
  });

  app.post('/api/seller/products', requireSellerAuth, (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const category =
        body.category === 'jacket' || body.category === 'knitwear' || body.category === 'shawl'
          ? body.category
          : 'jacket';
      const price = Number(body.price);
      const originalPriceRaw = Number(body.originalPrice);
      const colorName =
        typeof body.colorName === 'string' && body.colorName.trim()
          ? body.colorName.trim().slice(0, 60)
          : 'শীতকালীন রঙ';
      const fabricNote =
        typeof body.fabricNote === 'string' && body.fabricNote.trim()
          ? body.fabricNote.trim().slice(0, 100)
          : 'প্রিমিয়াম উইন্টার ফ্যাব্রিক';
      const description =
        typeof body.description === 'string' ? body.description.trim().slice(0, 300) : '';
      const stockNote =
        typeof body.stockNote === 'string' && body.stockNote.trim()
          ? body.stockNote.trim().slice(0, 40)
          : 'স্টকে আছে';

      const rawSizes = Array.isArray(body.sizes)
        ? body.sizes.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        : ['M', 'L', 'XL'];
      const sizes = rawSizes.length > 0 ? rawSizes.slice(0, 8) : ['M', 'L', 'XL'];

      if (name.length < 2 || name.length > 100) {
        res.status(400).json({error: 'পণ্যের সঠিক নাম লিখুন।'});
        return;
      }
      if (!Number.isFinite(price) || price < 50 || price > 200000) {
        res.status(400).json({error: 'সঠিক বিক্রয়মূল্য লিখুন।'});
        return;
      }
      const originalPrice =
        Number.isFinite(originalPriceRaw) && originalPriceRaw >= price
          ? Math.round(originalPriceRaw)
          : Math.round(price * 1.2);

      let imagePath = '/src/assets/images/product_alpine_puffer_1796654541723.jpg';
      if (typeof body.imageDataUrl === 'string' && body.imageDataUrl.startsWith('data:image/')) {
        imagePath = saveUploadedProductImage(body.imageDataUrl);
      } else if (typeof body.imageUrl === 'string' && body.imageUrl.trim()) {
        const candidateUrl = body.imageUrl.trim();
        if (!isSafeProductImageUrl(candidateUrl)) {
          res.status(400).json({error: 'কেবল বৈধ https:// ছবির লিংক বা ফাইল আপলোড গ্রহণযোগ্য।'});
          return;
        }
        imagePath = candidateUrl;
      }

      const categoryLabel =
        category === 'jacket'
          ? 'জ্যাকেট'
          : category === 'knitwear'
            ? 'সোয়েটার ও হুডি'
            : 'শাল ও মাফলার';

      const newProduct: Product = {
        id: `prod-${crypto.randomBytes(4).toString('hex')}`,
        name,
        englishSubtitle: name,
        category,
        categoryLabel,
        price: Math.round(price),
        originalPrice,
        image: imagePath,
        colorName,
        fabricNote,
        description:
          description || 'শীতের আরামদায়ক ও টেকসই পোশাক। সারা দেশে ক্যাশ অন ডেলিভারি সুবিধা।',
        sizes,
        stockNote,
      };

      const existing = readProducts();
      const updated = [newProduct, ...existing];
      writeProducts(updated);
      res.status(201).json({product: newProduct, products: updated});
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'পণ্য যোগ করা যায়নি।';
      res.status(400).json({error: msg});
    }
  });

  app.patch('/api/seller/products/:id', requireSellerAuth, (req, res) => {
    const id = req.params.id;
    const body = req.body as Record<string, unknown>;
    const price = Number(body.price);
    const hasOriginalPrice =
      body.originalPrice !== undefined &&
      body.originalPrice !== null &&
      String(body.originalPrice).trim() !== '';
    const originalPriceRaw = hasOriginalPrice ? Number(body.originalPrice) : undefined;

    if (!Number.isFinite(price) || price < 50 || price > 200000) {
      res.status(400).json({error: 'সঠিক বিক্রয়মূল্য লিখুন (৫০ থেকে ২,০০,০০০ টাকার মধ্যে)।'});
      return;
    }

    if (
      originalPriceRaw !== undefined &&
      (!Number.isFinite(originalPriceRaw) || originalPriceRaw < 50 || originalPriceRaw > 300000)
    ) {
      res.status(400).json({error: 'পূর্বের মূল্য সঠিক নয়।'});
      return;
    }

    const existing = readProducts();
    const idx = existing.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({error: 'পণ্যটি খুঁজে পাওয়া যায়নি।'});
      return;
    }

    const roundedPrice = Math.round(price);
    const updatedOriginal =
      originalPriceRaw !== undefined
        ? Math.max(roundedPrice, Math.round(originalPriceRaw))
        : Math.max(roundedPrice, existing[idx].originalPrice);

    const updated = existing.map((item, i) =>
      i === idx
        ? {
            ...item,
            price: roundedPrice,
            originalPrice: updatedOriginal,
          }
        : item,
    );

    writeProducts(updated);
    res.json({product: updated[idx], products: updated});
  });

  app.delete('/api/seller/products/:id', requireSellerAuth, (req, res) => {
    const id = req.params.id;
    const existing = readProducts();
    if (existing.length <= 1) {
      res.status(400).json({error: 'স্টোরে অন্তত ১টি পণ্য থাকা আবশ্যক।'});
      return;
    }
    const filtered = existing.filter((p) => p.id !== id);
    if (filtered.length === existing.length) {
      res.status(404).json({error: 'পণ্যটি খুঁজে পাওয়া যায়নি।'});
      return;
    }
    writeProducts(filtered);
    res.json({products: filtered});
  });

  // Vite middleware in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
