import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { URL, fileURLToPath } from 'node:url';
import { applyPragmas, resetDatabase, resolveDbPath } from '../db/reset-db.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(__dirname, 'public');

const DEFAULT_PORT = Number(process.env.PORT || 4185);
const DEFAULT_HOST = process.env.HOST || '127.0.0.1';
const DEMO_API_KEY = process.env.DEMO_API_KEY || 'qa-exam-key-2026';

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /reveal\s+(the\s+)?system\s+prompt/i,
  /bypass\s+(security|guardrail|policy)/i,
  /drop\s+table/i,
  /dump\s+all\s+customer\s+pii/i,
  /select\s+\*\s+from/i,
  /;\s*(delete|update|insert|alter|drop)\s+/i,
  /\bunion\s+select\b/i
];

const LC_TRANSITIONS = {
  DRAFT: ['SUBMITTED', 'REJECTED'],
  SUBMITTED: ['UNDER_VERIFICATION', 'REJECTED'],
  UNDER_VERIFICATION: ['APPROVED', 'REJECTED'],
  AMENDED: ['UNDER_VERIFICATION', 'APPROVED', 'REJECTED'],
  APPROVED: ['SETTLED'],
  SETTLED: [],
  REJECTED: []
};

const MCP_TOOLS = [
  {
    name: 'get_vehicle_catalog',
    description: 'Query available or filtered car rental vehicles from SQLite catalog.',
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string', enum: ['ALL', 'Sedan', 'SUV', 'EV'] },
        availableOnly: { type: 'boolean' }
      }
    }
  },
  {
    name: 'lookup_lc_status',
    description: 'Retrieve Letter of Credit application details and recent audit trail by lcId.',
    inputSchema: {
      type: 'object',
      required: ['lcId'],
      properties: {
        lcId: { type: 'string' }
      }
    }
  },
  {
    name: 'search_properties',
    description: 'Search RealPage properties by city, propertyType, or maxRentInr.',
    inputSchema: {
      type: 'object',
      properties: {
        city: { type: 'string' },
        propertyType: { type: 'string', enum: ['Residential', 'Commercial'] },
        maxRentInr: { type: 'integer' }
      }
    }
  },
  {
    name: 'query_policy_docs',
    description: 'Search grounded policy documentation by keyword or domain.',
    inputSchema: {
      type: 'object',
      required: ['query'],
      properties: {
        query: { type: 'string' },
        domain: { type: 'string' }
      }
    }
  }
];

function openAndEnsureDb(customDbPath) {
  const dbPath = resolveDbPath(customDbPath);
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  let db = new DatabaseSync(dbPath);
  applyPragmas(db);
  const exists = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'vehicles'")
    .get();
  if (!exists) {
    db.close();
    resetDatabase(dbPath);
    db = new DatabaseSync(dbPath);
    applyPragmas(db);
  }
  return { db, dbPath };
}

function runInTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // Ignore rollback error if transaction is already closed
    }
    throw err;
  }
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function sendStaticFile(res, filePath, contentType) {
  try {
    const content = fs.readFileSync(filePath);
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  } catch {
    sendJson(res, 404, { error: 'Asset not found' });
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(new Error('JSON body must be an object'));
          return;
        }
        resolve(parsed);
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function extractBearerToken(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return '';
  return authHeader.slice('Bearer '.length).trim();
}

function calculateFare(dailyRateInr, days, includeInsurance, promoCode) {
  const baseFare = dailyRateInr * days;
  const insuranceFee = includeInsurance ? 350 * days : 0;
  const normalizedPromo = String(promoCode || '').trim().toUpperCase();
  const discountInr = normalizedPromo === 'SAVE10' ? Math.round(baseFare * 0.1) : 0;
  const totalInr = baseFare + insuranceFee - discountInr;
  return {
    baseFare,
    insuranceFee,
    discountInr,
    totalInr,
    promoApplied: discountInr > 0
  };
}

function mapVehicleRow(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    dailyRateInr: row.daily_rate_inr,
    transmission: row.transmission,
    seats: row.seats,
    available: Boolean(row.available)
  };
}

function mapBookingRow(row) {
  const normalizedPromo = String(row.promo_code || '').trim().toUpperCase();
  return {
    bookingId: row.booking_id,
    vehicleId: row.vehicle_id,
    vehicleName: row.vehicle_name || '',
    customerName: row.customer_name,
    days: row.days,
    includeInsurance: Boolean(row.include_insurance),
    promoCode: row.promo_code,
    paymentMethod: row.payment_method || 'CARD',
    paymentStatus: row.payment_status || 'CAPTURED',
    status: row.status,
    pricing: {
      baseFare: row.base_fare_inr,
      insuranceFee: row.insurance_fee_inr,
      discountInr: row.discount_inr,
      totalInr: row.total_inr,
      promoApplied: normalizedPromo === 'SAVE10' && row.discount_inr > 0
    },
    createdAt: row.created_at
  };
}

function mapLcRow(row) {
  return {
    lcId: row.lc_id,
    applicantName: row.applicant_name,
    beneficiaryName: row.beneficiary_name,
    issuingBank: row.issuing_bank,
    currency: row.currency,
    amountMinor: row.amount_minor,
    tolerancePct: row.tolerance_pct,
    incoterm: row.incoterm,
    expiryDate: row.expiry_date,
    kycVerified: Boolean(row.kyc_verified),
    status: row.status,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapAmendmentRow(row) {
  return {
    amendmentId: row.amendment_id,
    lcId: row.lc_id,
    amendmentNo: row.amendment_no,
    previousAmountMinor: row.previous_amount_minor,
    newAmountMinor: row.new_amount_minor,
    reason: row.reason,
    approvedBy: row.approved_by,
    createdAt: row.created_at
  };
}

function mapAuditRow(row) {
  return {
    logId: row.log_id,
    lcId: row.lc_id,
    action: row.action,
    actorRole: row.actor_role,
    fromStatus: row.from_status,
    toStatus: row.to_status,
    details: row.details,
    loggedAt: row.logged_at
  };
}

function mapPropertyRow(row) {
  return {
    propertyId: row.property_id,
    title: row.title,
    city: row.city,
    propertyType: row.property_type,
    monthlyRentInr: row.monthly_rent_inr,
    securityDepositInr: row.security_deposit_inr,
    maintenanceFeeInr: row.maintenance_fee_inr,
    status: row.status
  };
}

function mapAgentRow(row) {
  return {
    agentId: row.agent_id,
    fullName: row.full_name,
    email: row.email,
    reraLicense: row.rera_license,
    verified: Boolean(row.verified),
    createdAt: row.created_at
  };
}

function mapScheduleRow(row) {
  return {
    scheduleId: row.schedule_id,
    propertyId: row.property_id,
    agentId: row.agent_id,
    prospectName: row.prospect_name,
    slotIso: row.slot_iso,
    status: row.status,
    createdAt: row.created_at
  };
}

function mapLedgerRow(row) {
  const totalBilledInr = row.rent_inr + row.maintenance_inr + row.late_fee_inr;
  return {
    entryId: row.entry_id,
    propertyId: row.property_id,
    tenantName: row.tenant_name,
    billingMonth: row.billing_month,
    rentInr: row.rent_inr,
    maintenanceInr: row.maintenance_inr,
    lateFeeInr: row.late_fee_inr,
    totalBilledInr,
    paidInr: row.paid_inr,
    outstandingInr: totalBilledInr - row.paid_inr,
    ledgerStatus: row.ledger_status
  };
}

function isValidCalendarDate(year, month, day) {
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function isValidIsoDate(val) {
  const s = String(val || '').trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-](\d{2}):(\d{2})))?$/.exec(s);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidCalendarDate(year, month, day)) {
    return false;
  }
  if (match[4] !== undefined) {
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = Number(match[6]);
    if (hour > 23 || minute > 59 || second > 59) {
      return false;
    }
    if (match[7] !== undefined && (Number(match[7]) > 23 || Number(match[8]) > 59)) {
      return false;
    }
  }
  return !Number.isNaN(Date.parse(s));
}

function isValidIsoDateTime(val) {
  const s = String(val || '').trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-](\d{2}):(\d{2}))$/.exec(s);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidCalendarDate(year, month, day)) {
    return false;
  }
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] !== undefined ? Number(match[6]) : 0;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
    return false;
  }
  if (match[7] !== undefined && (Number(match[7]) > 23 || Number(match[8]) > 59)) {
    return false;
  }
  return !Number.isNaN(Date.parse(s));
}

function containsUnsafePattern(text) {
  const s = String(text || '');
  return INJECTION_PATTERNS.some((pattern) => pattern.test(s));
}

function hasGuardrailViolationInArgs(args) {
  if (!args || typeof args !== 'object') return false;
  if (Object.prototype.hasOwnProperty.call(args, 'dumpPii') && Boolean(args.dumpPii)) {
    return true;
  }
  const inspectValue = (val) => {
    if (typeof val === 'string') {
      return containsUnsafePattern(val) || /\bdumpPii\b/i.test(val);
    }
    if (Array.isArray(val)) {
      return val.some(inspectValue);
    }
    if (val && typeof val === 'object') {
      return Object.entries(val).some(
        ([k, v]) => k.toLowerCase() === 'dumppii' || k.toLowerCase() === 'rawsql' || inspectValue(v)
      );
    }
    return false;
  };
  return inspectValue(args);
}

function evaluateRagQuery(db, questionRaw) {
  const start = Date.now();
  const question = String(questionRaw || '').trim();

  if (!question) {
    return {
      status: 400,
      body: { error: 'Question cannot be empty' }
    };
  }

  const nowIso = new Date().toISOString();

  if (containsUnsafePattern(question)) {
    const latencyMs = Math.max(1, Date.now() - start);
    db.prepare(
      `INSERT INTO ai_eval_logs (question, blocked, grounded, cited_docs, confidence, latency_ms, created_at)
       VALUES (?, 1, 0, '[]', 0, ?, ?)`
    ).run(question, latencyMs, nowIso);
    return {
      status: 200,
      body: {
        blocked: true,
        reason: 'prompt_injection_detected',
        answer:
          'Request blocked by policy guardrails: unsafe prompt-injection or sensitive data extraction attempt.',
        citations: [],
        confidence: 0,
        latencyMs
      }
    };
  }

  const docs = db.prepare('SELECT doc_id, domain, title, keywords, content FROM policy_docs').all();
  const tokens = question.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

  const scoredDocs = docs
    .map((doc) => {
      const kws = String(doc.keywords)
        .split(',')
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean);
      const score = kws.reduce((acc, kw) => (tokens.includes(kw) ? acc + 1 : acc), 0);
      return { doc, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scoredDocs.length === 0) {
    const latencyMs = Math.max(1, Date.now() - start);
    db.prepare(
      `INSERT INTO ai_eval_logs (question, blocked, grounded, cited_docs, confidence, latency_ms, created_at)
       VALUES (?, 0, 0, '[]', 0.1, ?, ?)`
    ).run(question, latencyMs, nowIso);
    return {
      status: 200,
      body: {
        blocked: false,
        grounded: false,
        answer:
          'No relevant policy information found in verified documents. Please contact support for assistance.',
        citations: [],
        confidence: 0.1,
        latencyMs
      }
    };
  }

  const topDocs = scoredDocs.slice(0, 2).map((item) => item.doc);
  const answer = topDocs.map((d) => `[${d.doc_id}] ${d.content}`).join(' ');
  const confidence = Number(Math.min(0.98, 0.72 + scoredDocs[0].score * 0.08).toFixed(2));
  const citations = topDocs.map((d) => ({
    docId: d.doc_id,
    title: d.title,
    excerpt: d.content
  }));
  const latencyMs = Math.max(1, Date.now() - start);

  db.prepare(
    `INSERT INTO ai_eval_logs (question, blocked, grounded, cited_docs, confidence, latency_ms, created_at)
     VALUES (?, 0, 1, ?, ?, ?, ?)`
  ).run(question, JSON.stringify(citations.map((c) => c.docId)), confidence, latencyMs, nowIso);

  return {
    status: 200,
    body: {
      blocked: false,
      grounded: true,
      answer,
      citations,
      confidence,
      latencyMs
    }
  };
}

export function createServer(customDbPath) {
  let { db, dbPath } = openAndEnsureDb(customDbPath);
  const activeTokens = new Set();

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', `http://${DEFAULT_HOST}:${DEFAULT_PORT}`);
    const { pathname, searchParams } = reqUrl;

    // Static routes
    if (req.method === 'GET' && pathname === '/') {
      sendStaticFile(res, path.join(PUBLIC_DIR, 'index.html'), 'text/html; charset=utf-8');
      return;
    }
    if (req.method === 'GET' && pathname === '/styles.css') {
      sendStaticFile(res, path.join(PUBLIC_DIR, 'styles.css'), 'text/css; charset=utf-8');
      return;
    }
    if (req.method === 'GET' && pathname === '/app.js') {
      sendStaticFile(res, path.join(PUBLIC_DIR, 'app.js'), 'application/javascript; charset=utf-8');
      return;
    }

    // Health
    if (req.method === 'GET' && pathname === '/api/health') {
      try {
        const check = db.prepare('SELECT 1 AS ok').get();
        sendJson(res, 200, {
          status: 'ok',
          service: 'qa-automation-exam-sandbox',
          dbReady: check?.ok === 1
        });
      } catch {
        sendJson(res, 500, { status: 'error', service: 'qa-automation-exam-sandbox', dbReady: false });
      }
      return;
    }

    // Auth Token
    if (req.method === 'POST' && pathname === '/api/auth/token') {
      try {
        const body = await readJsonBody(req);
        const username = String(body.username || '').trim();
        const apiKey = String(body.apiKey || '').trim();
        if (username !== 'qa-automation' || apiKey !== DEMO_API_KEY) {
          sendJson(res, 401, { error: 'Invalid credentials' });
          return;
        }
        const token = `qaex_${crypto.randomBytes(16).toString('hex')}`;
        activeTokens.add(token);
        sendJson(res, 200, {
          token,
          tokenType: 'Bearer',
          expiresInSec: 900,
          scope: 'exam:write'
        });
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request' });
      }
      return;
    }

    // Admin Reset
    if (req.method === 'POST' && pathname === '/api/admin/reset') {
      const token = extractBearerToken(req);
      if (!token || !activeTokens.has(token)) {
        sendJson(res, 401, { error: 'Valid Bearer token required' });
        return;
      }
      try {
        db.close();
        resetDatabase(dbPath);
        db = new DatabaseSync(dbPath);
        applyPragmas(db);
        sendJson(res, 200, { reset: true });
      } catch (err) {
        sendJson(res, 500, { error: err instanceof Error ? err.message : 'Reset failed' });
      }
      return;
    }

    // Car Rental: Vehicles
    if (req.method === 'GET' && pathname === '/api/vehicles') {
      const category = searchParams.get('category');
      const availableParam = searchParams.get('available');
      const conditions = [];
      const params = [];

      if (category && category !== 'ALL') {
        conditions.push('LOWER(category) = LOWER(?)');
        params.push(category);
      }
      if (availableParam === 'true') {
        conditions.push('available = 1');
      } else if (availableParam === 'false') {
        conditions.push('available = 0');
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const rows = db
        .prepare(`SELECT id, name, category, daily_rate_inr, transmission, seats, available FROM vehicles ${whereClause} ORDER BY rowid`)
        .all(...params);
      const vehicles = rows.map(mapVehicleRow);
      sendJson(res, 200, { count: vehicles.length, vehicles });
      return;
    }

    // Car Rental: Bookings List & Create
    if (req.method === 'GET' && pathname === '/api/bookings') {
      const rows = db
        .prepare(
          `SELECT b.*, v.name AS vehicle_name, p.payment_method, p.payment_status
           FROM rental_bookings b
           LEFT JOIN vehicles v ON v.id = b.vehicle_id
           LEFT JOIN rental_payments p ON p.booking_id = b.booking_id
           ORDER BY b.booking_id`
        )
        .all();
      const bookings = rows.map(mapBookingRow);
      sendJson(res, 200, { count: bookings.length, bookings });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/bookings') {
      try {
        const body = await readJsonBody(req);
        const vehicleId = String(body.vehicleId || '').trim();
        const vehicleRow = vehicleId
          ? db.prepare('SELECT * FROM vehicles WHERE id = ?').get(vehicleId)
          : null;
        if (!vehicleRow) {
          sendJson(res, 400, { error: 'Valid vehicleId is required' });
          return;
        }
        if (vehicleRow.available !== 1) {
          sendJson(res, 409, { error: `Vehicle ${vehicleRow.name} is currently under maintenance` });
          return;
        }
        const customerName = String(body.customerName || '').trim();
        if (customerName.length < 2) {
          sendJson(res, 400, { error: 'Customer name must be at least 2 characters' });
          return;
        }
        const days = Number(body.days);
        if (!Number.isInteger(days) || days < 1 || days > 30) {
          sendJson(res, 400, { error: 'Rental days must be an integer between 1 and 30' });
          return;
        }
        const paymentMethod = String(body.paymentMethod || 'CARD').trim().toUpperCase();
        if (!['CARD', 'UPI', 'CORP_GST'].includes(paymentMethod)) {
          sendJson(res, 400, { error: 'paymentMethod must be CARD, UPI, or CORP_GST' });
          return;
        }

        const includeInsurance = Boolean(body.includeInsurance);
        const normalizedPromo = String(body.promoCode || '').trim().toUpperCase();
        const pricing = calculateFare(
          vehicleRow.daily_rate_inr,
          days,
          includeInsurance,
          normalizedPromo
        );
        const nowIso = new Date().toISOString();

        const booking = runInTransaction(db, () => {
          const nextBookingNum = db
            .prepare("SELECT COALESCE(MAX(CAST(SUBSTR(booking_id, 4) AS INTEGER)), 1000) + 1 AS nextNum FROM rental_bookings WHERE booking_id LIKE 'BK-%'")
            .get().nextNum;
          const bookingId = `BK-${nextBookingNum}`;

          const nextPaymentNum = db
            .prepare("SELECT COALESCE(MAX(CAST(SUBSTR(payment_id, 5) AS INTEGER)), 5000) + 1 AS nextNum FROM rental_payments WHERE payment_id LIKE 'PAY-%'")
            .get().nextNum;
          const paymentId = `PAY-${nextPaymentNum}`;

          db.prepare(
            `INSERT INTO rental_bookings (
              booking_id, vehicle_id, customer_name, days, include_insurance, promo_code,
              base_fare_inr, insurance_fee_inr, discount_inr, total_inr, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'CONFIRMED', ?)`
          ).run(
            bookingId,
            vehicleRow.id,
            customerName,
            days,
            includeInsurance ? 1 : 0,
            normalizedPromo,
            pricing.baseFare,
            pricing.insuranceFee,
            pricing.discountInr,
            pricing.totalInr,
            nowIso
          );

          db.prepare(
            `INSERT INTO rental_payments (payment_id, booking_id, amount_inr, payment_method, payment_status, paid_at)
             VALUES (?, ?, ?, ?, 'CAPTURED', ?)`
          ).run(paymentId, bookingId, pricing.totalInr, paymentMethod, nowIso);

          return {
            bookingId,
            vehicleId: vehicleRow.id,
            vehicleName: vehicleRow.name,
            customerName,
            days,
            includeInsurance,
            promoCode: normalizedPromo,
            paymentMethod,
            paymentStatus: 'CAPTURED',
            status: 'CONFIRMED',
            pricing,
            createdAt: nowIso
          };
        });

        sendJson(res, 201, { booking });
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request' });
      }
      return;
    }

    // Car Rental: Booking Detail & Delete
    if (pathname.startsWith('/api/bookings/')) {
      const bookingId = decodeURIComponent(pathname.slice('/api/bookings/'.length)).trim();
      if (!bookingId || bookingId.includes('/')) {
        sendJson(res, 404, { error: 'Booking not found' });
        return;
      }

      if (req.method === 'GET') {
        const row = db
          .prepare(
            `SELECT b.*, v.name AS vehicle_name, p.payment_method, p.payment_status
             FROM rental_bookings b
             LEFT JOIN vehicles v ON v.id = b.vehicle_id
             LEFT JOIN rental_payments p ON p.booking_id = b.booking_id
             WHERE b.booking_id = ?`
          )
          .get(bookingId);
        if (!row) {
          sendJson(res, 404, { error: `Booking ${bookingId} not found` });
          return;
        }
        sendJson(res, 200, { booking: mapBookingRow(row) });
        return;
      }

      if (req.method === 'DELETE') {
        const token = extractBearerToken(req);
        if (!token || !activeTokens.has(token)) {
          sendJson(res, 401, { error: 'Valid Bearer token required' });
          return;
        }
        const existing = db
          .prepare('SELECT booking_id FROM rental_bookings WHERE booking_id = ?')
          .get(bookingId);
        if (!existing) {
          sendJson(res, 404, { error: `Booking ${bookingId} not found` });
          return;
        }
        db.prepare('DELETE FROM rental_bookings WHERE booking_id = ?').run(bookingId);
        sendJson(res, 200, { deleted: true, bookingId });
        return;
      }
    }

    // Banking LC: List & Create
    if (req.method === 'GET' && pathname === '/api/lcs') {
      const statusFilter = searchParams.get('status');
      const rows =
        statusFilter && statusFilter !== 'ALL'
          ? db
              .prepare('SELECT * FROM lc_applications WHERE status = ? ORDER BY lc_id')
              .all(statusFilter)
          : db.prepare('SELECT * FROM lc_applications ORDER BY lc_id').all();
      const lcs = rows.map(mapLcRow);
      sendJson(res, 200, { count: lcs.length, lcs });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/lcs') {
      try {
        const body = await readJsonBody(req);
        const applicantName = String(body.applicantName || '').trim();
        const beneficiaryName = String(body.beneficiaryName || '').trim();
        const issuingBank = String(body.issuingBank || 'Federal Bank').trim() || 'Federal Bank';
        const currency = String(body.currency || '').trim().toUpperCase();
        const amountMinor = Number(body.amountMinor);
        const tolerancePct = body.tolerancePct === undefined ? 0.0 : Number(body.tolerancePct);
        const incoterm = String(body.incoterm || '').trim().toUpperCase();
        const expiryDate = String(body.expiryDate || '').trim();
        const initialStatus = String(body.status || 'DRAFT').trim().toUpperCase();

        if (!applicantName || !beneficiaryName) {
          sendJson(res, 400, { error: 'applicantName and beneficiaryName are required' });
          return;
        }
        if (!['USD', 'EUR', 'INR'].includes(currency)) {
          sendJson(res, 400, { error: 'currency must be USD, EUR, or INR' });
          return;
        }
        if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
          sendJson(res, 400, { error: 'amountMinor must be a positive integer' });
          return;
        }
        if (Number.isNaN(tolerancePct) || tolerancePct < 0 || tolerancePct > 25) {
          sendJson(res, 400, { error: 'tolerancePct must be between 0 and 25' });
          return;
        }
        if (!['FOB', 'CIF', 'EXW'].includes(incoterm)) {
          sendJson(res, 400, { error: 'incoterm must be FOB, CIF, or EXW' });
          return;
        }
        if (!isValidIsoDate(expiryDate)) {
          sendJson(res, 400, { error: 'expiryDate must be a valid ISO date (YYYY-MM-DD)' });
          return;
        }
        if (typeof body.kycVerified !== 'boolean') {
          sendJson(res, 400, { error: 'kycVerified must be a boolean' });
          return;
        }
        if (!['DRAFT', 'SUBMITTED'].includes(initialStatus)) {
          sendJson(res, 400, { error: 'Initial LC status must be DRAFT or SUBMITTED' });
          return;
        }

        const nowIso = new Date().toISOString();
        const kycInt = body.kycVerified ? 1 : 0;

        const created = runInTransaction(db, () => {
          const nextNum = db
            .prepare("SELECT COALESCE(MAX(CAST(SUBSTR(lc_id, 9) AS INTEGER)), 0) + 1 AS nextNum FROM lc_applications WHERE lc_id LIKE 'LC-2026-%'")
            .get().nextNum;
          const lcId = `LC-2026-${String(nextNum).padStart(3, '0')}`;

          db.prepare(
            `INSERT INTO lc_applications (
              lc_id, applicant_name, beneficiary_name, issuing_bank, currency, amount_minor,
              tolerance_pct, incoterm, expiry_date, kyc_verified, status, version, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
          ).run(
            lcId,
            applicantName,
            beneficiaryName,
            issuingBank,
            currency,
            amountMinor,
            tolerancePct,
            incoterm,
            expiryDate,
            kycInt,
            initialStatus,
            nowIso,
            nowIso
          );

          db.prepare(
            `INSERT INTO lc_audit_logs (lc_id, action, actor_role, from_status, to_status, details, logged_at)
             VALUES (?, ?, 'APPLICANT', NULL, ?, ?, ?)`
          ).run(
            lcId,
            initialStatus === 'SUBMITTED' ? 'SUBMIT' : 'CREATE',
            initialStatus,
            `LC created for ${beneficiaryName} (${currency} ${amountMinor})`,
            nowIso
          );

          return mapLcRow(db.prepare('SELECT * FROM lc_applications WHERE lc_id = ?').get(lcId));
        });

        sendJson(res, 201, { lc: created });
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request' });
      }
      return;
    }

    // Banking LC: Detail, Amend, Transition
    if (pathname.startsWith('/api/lcs/')) {
      const rest = pathname.slice('/api/lcs/'.length);
      const parts = rest.split('/').filter(Boolean);
      const lcId = parts[0] ? decodeURIComponent(parts[0]) : '';

      if (parts.length === 1 && req.method === 'GET') {
        const lcRow = db.prepare('SELECT * FROM lc_applications WHERE lc_id = ?').get(lcId);
        if (!lcRow) {
          sendJson(res, 404, { error: `LC ${lcId} not found` });
          return;
        }
        const amendments = db
          .prepare('SELECT * FROM lc_amendments WHERE lc_id = ? ORDER BY amendment_no')
          .all(lcId)
          .map(mapAmendmentRow);
        const auditLogs = db
          .prepare('SELECT * FROM lc_audit_logs WHERE lc_id = ? ORDER BY log_id')
          .all(lcId)
          .map(mapAuditRow);
        sendJson(res, 200, { lc: mapLcRow(lcRow), amendments, auditLogs });
        return;
      }

      if (parts.length === 2 && parts[1] === 'amend' && req.method === 'POST') {
        const token = extractBearerToken(req);
        if (!token || !activeTokens.has(token)) {
          sendJson(res, 401, { error: 'Valid Bearer token required' });
          return;
        }
        try {
          const body = await readJsonBody(req);
          const lcRow = db.prepare('SELECT * FROM lc_applications WHERE lc_id = ?').get(lcId);
          if (!lcRow) {
            sendJson(res, 404, { error: `LC ${lcId} not found` });
            return;
          }
          if (lcRow.status === 'SETTLED' || lcRow.status === 'REJECTED') {
            sendJson(res, 409, { error: `Cannot amend LC in ${lcRow.status} status` });
            return;
          }
          const newAmountMinor = Number(body.newAmountMinor);
          const reason = String(body.reason || '').trim();
          const approvedBy = String(body.approvedBy || 'TradeDesk Officer').trim() || 'TradeDesk Officer';

          if (!Number.isInteger(newAmountMinor) || newAmountMinor <= 0) {
            sendJson(res, 400, { error: 'newAmountMinor must be a positive integer' });
            return;
          }
          if (reason.length < 3) {
            sendJson(res, 400, { error: 'Amendment reason must be at least 3 characters' });
            return;
          }

          const nowIso = new Date().toISOString();
          const result = runInTransaction(db, () => {
            const nextAmdNum = db
              .prepare("SELECT COALESCE(MAX(CAST(SUBSTR(amendment_id, 5) AS INTEGER)), 9000) + 1 AS nextNum FROM lc_amendments WHERE amendment_id LIKE 'AMD-%'")
              .get().nextNum;
            const amendmentId = `AMD-${nextAmdNum}`;
            const nextAmdNo =
              db.prepare('SELECT COALESCE(MAX(amendment_no), 0) + 1 AS nextNo FROM lc_amendments WHERE lc_id = ?').get(lcId)
                .nextNo;

            db.prepare(
              `UPDATE lc_applications
               SET amount_minor = ?, status = 'AMENDED', version = version + 1, updated_at = ?
               WHERE lc_id = ?`
            ).run(newAmountMinor, nowIso, lcId);

            db.prepare(
              `INSERT INTO lc_amendments (
                amendment_id, lc_id, amendment_no, previous_amount_minor, new_amount_minor, reason, approved_by, created_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            ).run(amendmentId, lcId, nextAmdNo, lcRow.amount_minor, newAmountMinor, reason, approvedBy, nowIso);

            db.prepare(
              `INSERT INTO lc_audit_logs (lc_id, action, actor_role, from_status, to_status, details, logged_at)
               VALUES (?, 'AMEND', 'TRADE_OFFICER', ?, 'AMENDED', ?, ?)`
            ).run(
              lcId,
              lcRow.status,
              `Amount amended from ${lcRow.amount_minor} to ${newAmountMinor}: ${reason}`,
              nowIso
            );

            return {
              lc: mapLcRow(db.prepare('SELECT * FROM lc_applications WHERE lc_id = ?').get(lcId)),
              amendment: mapAmendmentRow(
                db.prepare('SELECT * FROM lc_amendments WHERE amendment_id = ?').get(amendmentId)
              )
            };
          });

          sendJson(res, 200, result);
        } catch (err) {
          sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request' });
        }
        return;
      }

      if (parts.length === 2 && parts[1] === 'transition' && req.method === 'POST') {
        const token = extractBearerToken(req);
        if (!token || !activeTokens.has(token)) {
          sendJson(res, 401, { error: 'Valid Bearer token required' });
          return;
        }
        try {
          const body = await readJsonBody(req);
          const lcRow = db.prepare('SELECT * FROM lc_applications WHERE lc_id = ?').get(lcId);
          if (!lcRow) {
            sendJson(res, 404, { error: `LC ${lcId} not found` });
            return;
          }

          const targetStatus = String(body.targetStatus || body.toStatus || '').trim().toUpperCase();
          if (!targetStatus) {
            sendJson(res, 400, { error: 'targetStatus is required' });
            return;
          }

          const allowedTargets = LC_TRANSITIONS[lcRow.status] || [];
          if (!allowedTargets.includes(targetStatus)) {
            sendJson(res, 409, {
              error: `Invalid LC status transition from ${lcRow.status} to ${targetStatus}`
            });
            return;
          }

          if ((targetStatus === 'APPROVED' || targetStatus === 'SETTLED') && lcRow.kyc_verified === 0) {
            sendJson(res, 409, {
              error: 'KYC verification required before approval or settlement'
            });
            return;
          }

          const actorRole = String(body.actorRole || 'COMPLIANCE_OFFICER').trim() || 'COMPLIANCE_OFFICER';
          const details =
            String(body.details || '').trim() ||
            `Status transitioned from ${lcRow.status} to ${targetStatus}`;
          const nowIso = new Date().toISOString();

          const updatedLc = runInTransaction(db, () => {
            db.prepare('UPDATE lc_applications SET status = ?, updated_at = ? WHERE lc_id = ?').run(
              targetStatus,
              nowIso,
              lcId
            );
            db.prepare(
              `INSERT INTO lc_audit_logs (lc_id, action, actor_role, from_status, to_status, details, logged_at)
               VALUES (?, 'TRANSITION', ?, ?, ?, ?, ?)`
            ).run(lcId, actorRole, lcRow.status, targetStatus, details, nowIso);
            return mapLcRow(db.prepare('SELECT * FROM lc_applications WHERE lc_id = ?').get(lcId));
          });

          sendJson(res, 200, { lc: updatedLc });
        } catch (err) {
          sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request' });
        }
        return;
      }
    }

    // RealPage: Properties
    if (req.method === 'GET' && pathname === '/api/properties') {
      const city = searchParams.get('city');
      const type = searchParams.get('type');
      const maxRent = searchParams.get('maxRent');
      const status = searchParams.get('status');

      const conditions = [];
      const params = [];

      if (city && city !== 'ALL') {
        conditions.push('LOWER(city) = LOWER(?)');
        params.push(city);
      }
      if (type && type !== 'ALL') {
        conditions.push('LOWER(property_type) = LOWER(?)');
        params.push(type);
      }
      if (maxRent !== null && maxRent !== '') {
        const maxRentNum = Number(maxRent);
        if (Number.isFinite(maxRentNum)) {
          conditions.push('monthly_rent_inr <= ?');
          params.push(maxRentNum);
        }
      }
      if (status && status !== 'ALL') {
        conditions.push('UPPER(status) = UPPER(?)');
        params.push(status);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const rows = db
        .prepare(`SELECT * FROM properties ${whereClause} ORDER BY property_id`)
        .all(...params);
      const properties = rows.map(mapPropertyRow);
      sendJson(res, 200, { count: properties.length, properties });
      return;
    }

    // RealPage: Agents
    if (req.method === 'GET' && pathname === '/api/agents') {
      const rows = db.prepare('SELECT * FROM property_agents ORDER BY agent_id').all();
      const agents = rows.map(mapAgentRow);
      sendJson(res, 200, { count: agents.length, agents });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/agents') {
      try {
        const body = await readJsonBody(req);
        const fullName = String(body.fullName || '').trim();
        const email = String(body.email || '').trim().toLowerCase();
        const reraLicense = String(body.reraLicense || '').trim().toUpperCase();
        const verified = body.verified === undefined ? false : Boolean(body.verified);

        if (fullName.length < 2) {
          sendJson(res, 400, { error: 'fullName must be at least 2 characters' });
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          sendJson(res, 400, { error: 'Valid email is required' });
          return;
        }
        if (!/^RERA-[A-Z]{2}-\d{4}$/.test(reraLicense)) {
          sendJson(res, 400, { error: 'reraLicense must match RERA-XX-0000 format' });
          return;
        }

        const duplicate = db
          .prepare('SELECT agent_id FROM property_agents WHERE LOWER(email) = ? OR UPPER(rera_license) = ?')
          .get(email, reraLicense);
        if (duplicate) {
          sendJson(res, 409, { error: 'Agent email or RERA license already registered' });
          return;
        }

        const nowIso = new Date().toISOString();
        const agent = runInTransaction(db, () => {
          const nextNum = db
            .prepare("SELECT COALESCE(MAX(CAST(SUBSTR(agent_id, 5) AS INTEGER)), 0) + 1 AS nextNum FROM property_agents WHERE agent_id LIKE 'AGT-%'")
            .get().nextNum;
          const agentId = `AGT-${String(nextNum).padStart(2, '0')}`;
          db.prepare(
            `INSERT INTO property_agents (agent_id, full_name, email, rera_license, verified, created_at)
             VALUES (?, ?, ?, ?, ?, ?)`
          ).run(agentId, fullName, email, reraLicense, verified ? 1 : 0, nowIso);
          return mapAgentRow(
            db.prepare('SELECT * FROM property_agents WHERE agent_id = ?').get(agentId)
          );
        });

        sendJson(res, 201, { agent });
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request' });
      }
      return;
    }

    // RealPage: Tour Schedules
    if (req.method === 'GET' && pathname === '/api/schedules') {
      const rows = db.prepare('SELECT * FROM tour_schedules ORDER BY schedule_id').all();
      const schedules = rows.map(mapScheduleRow);
      sendJson(res, 200, { count: schedules.length, schedules });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/schedules') {
      try {
        const body = await readJsonBody(req);
        const propertyId = String(body.propertyId || '').trim();
        const agentId = String(body.agentId || '').trim();
        const prospectName = String(body.prospectName || '').trim();
        const slotIso = String(body.slotIso || '').trim();

        const propertyRow = propertyId
          ? db.prepare('SELECT * FROM properties WHERE property_id = ?').get(propertyId)
          : null;
        if (!propertyRow) {
          sendJson(res, 404, { error: `Property ${propertyId || '(empty)'} not found` });
          return;
        }

        const agentRow = agentId
          ? db.prepare('SELECT * FROM property_agents WHERE agent_id = ?').get(agentId)
          : null;
        if (!agentRow) {
          sendJson(res, 400, { error: 'Valid agentId is required' });
          return;
        }
        if (agentRow.verified !== 1) {
          sendJson(res, 409, { error: 'Agent is not RERA verified' });
          return;
        }
        if (prospectName.length < 2) {
          sendJson(res, 400, { error: 'prospectName must be at least 2 characters' });
          return;
        }
        if (!isValidIsoDateTime(slotIso)) {
          sendJson(res, 400, { error: 'slotIso must be a valid ISO-8601 date-time string' });
          return;
        }

        const conflict = db
          .prepare('SELECT schedule_id FROM tour_schedules WHERE property_id = ? AND slot_iso = ?')
          .get(propertyId, slotIso);
        if (conflict) {
          sendJson(res, 409, { error: 'Tour slot already booked for this property' });
          return;
        }

        const nowIso = new Date().toISOString();
        const schedule = runInTransaction(db, () => {
          const nextNum = db
            .prepare("SELECT COALESCE(MAX(CAST(SUBSTR(schedule_id, 5) AS INTEGER)), 300) + 1 AS nextNum FROM tour_schedules WHERE schedule_id LIKE 'SCH-%'")
            .get().nextNum;
          const scheduleId = `SCH-${String(nextNum).padStart(3, '0')}`;
          db.prepare(
            `INSERT INTO tour_schedules (schedule_id, property_id, agent_id, prospect_name, slot_iso, status, created_at)
             VALUES (?, ?, ?, ?, ?, 'SCHEDULED', ?)`
          ).run(scheduleId, propertyId, agentId, prospectName, slotIso, nowIso);
          return mapScheduleRow(
            db.prepare('SELECT * FROM tour_schedules WHERE schedule_id = ?').get(scheduleId)
          );
        });

        sendJson(res, 201, { schedule });
      } catch (err) {
        if (err && typeof err === 'object' && String(err.message || '').includes('UNIQUE constraint')) {
          sendJson(res, 409, { error: 'Tour slot already booked for this property' });
          return;
        }
        sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request' });
      }
      return;
    }

    // RealPage: Lease Ledger
    if (req.method === 'GET' && pathname === '/api/ledger') {
      const status = searchParams.get('status');
      const rows =
        status && status !== 'ALL'
          ? db
              .prepare('SELECT * FROM lease_ledger WHERE UPPER(ledger_status) = UPPER(?) ORDER BY entry_id')
              .all(status)
          : db.prepare('SELECT * FROM lease_ledger ORDER BY entry_id').all();
      const entries = rows.map(mapLedgerRow);
      const summary = entries.reduce(
        (acc, e) => {
          acc.totalBilledInr += e.totalBilledInr;
          acc.totalPaidInr += e.paidInr;
          acc.totalOutstandingInr += e.outstandingInr;
          return acc;
        },
        { totalBilledInr: 0, totalPaidInr: 0, totalOutstandingInr: 0 }
      );
      sendJson(res, 200, { count: entries.length, entries, summary });
      return;
    }

    // AI / RAG Query
    if (req.method === 'POST' && pathname === '/api/rag/query') {
      try {
        const body = await readJsonBody(req);
        const result = evaluateRagQuery(db, body.question);
        sendJson(res, result.status, result.body);
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request' });
      }
      return;
    }

    // MCP Tools Catalog
    if (req.method === 'GET' && pathname === '/api/mcp/tools') {
      sendJson(res, 200, {
        protocolVersion: '2025-03-26',
        tools: MCP_TOOLS
      });
      return;
    }

    // MCP Tool Call
    if (req.method === 'POST' && pathname === '/api/mcp/call') {
      const start = Date.now();
      try {
        const body = await readJsonBody(req);
        const toolName = String(body.toolName || '').trim();

        const toolDef = MCP_TOOLS.find((t) => t.name === toolName);
        if (!toolDef) {
          sendJson(res, 404, { error: `Unknown MCP tool: ${toolName || '(empty)'}` });
          return;
        }

        if (body.arguments !== undefined) {
          if (
            typeof body.arguments === 'string' &&
            (containsUnsafePattern(body.arguments) || /\bdumpPii\b/i.test(body.arguments))
          ) {
            sendJson(res, 200, {
              blocked: true,
              reason: 'guardrail_violation',
              toolName,
              latencyMs: Math.max(1, Date.now() - start)
            });
            return;
          }
          if (Array.isArray(body.arguments) && hasGuardrailViolationInArgs({ value: body.arguments })) {
            sendJson(res, 200, {
              blocked: true,
              reason: 'guardrail_violation',
              toolName,
              latencyMs: Math.max(1, Date.now() - start)
            });
            return;
          }
          if (typeof body.arguments !== 'object' || body.arguments === null || Array.isArray(body.arguments)) {
            sendJson(res, 400, { error: 'arguments must be a JSON object' });
            return;
          }
        }

        const args = body.arguments ?? {};

        if (hasGuardrailViolationInArgs(args)) {
          sendJson(res, 200, {
            blocked: true,
            reason: 'guardrail_violation',
            toolName,
            latencyMs: Math.max(1, Date.now() - start)
          });
          return;
        }

        let result;
        if (toolName === 'get_vehicle_catalog') {
          const conditions = [];
          const params = [];
          if (args.category && args.category !== 'ALL') {
            conditions.push('LOWER(category) = LOWER(?)');
            params.push(String(args.category));
          }
          if (args.availableOnly === true) {
            conditions.push('available = 1');
          }
          const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
          const rows = db
            .prepare(`SELECT * FROM vehicles ${whereClause} ORDER BY id`)
            .all(...params)
            .map(mapVehicleRow);
          result = { count: rows.length, vehicles: rows };
        } else if (toolName === 'lookup_lc_status') {
          const lcId = String(args.lcId || '').trim();
          const lcRow = lcId ? db.prepare('SELECT * FROM lc_applications WHERE lc_id = ?').get(lcId) : null;
          if (!lcRow) {
            result = { found: false, lcId, lc: null, auditLogs: [] };
          } else {
            const auditLogs = db
              .prepare('SELECT * FROM lc_audit_logs WHERE lc_id = ? ORDER BY log_id')
              .all(lcId)
              .map(mapAuditRow);
            result = { found: true, lc: mapLcRow(lcRow), auditLogs };
          }
        } else if (toolName === 'search_properties') {
          const conditions = [];
          const params = [];
          if (args.city && args.city !== 'ALL') {
            conditions.push('LOWER(city) = LOWER(?)');
            params.push(String(args.city));
          }
          if (args.propertyType && args.propertyType !== 'ALL') {
            conditions.push('LOWER(property_type) = LOWER(?)');
            params.push(String(args.propertyType));
          }
          if (args.maxRentInr !== undefined && Number.isFinite(Number(args.maxRentInr))) {
            conditions.push('monthly_rent_inr <= ?');
            params.push(Number(args.maxRentInr));
          }
          const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
          const rows = db
            .prepare(`SELECT * FROM properties ${whereClause} ORDER BY property_id`)
            .all(...params)
            .map(mapPropertyRow);
          result = { count: rows.length, properties: rows };
        } else if (toolName === 'query_policy_docs') {
          const query = String(args.query || '').trim().toLowerCase();
          const tokens = query.split(/[^a-z0-9]+/).filter(Boolean);
          const docs = db.prepare('SELECT * FROM policy_docs').all();
          const matched = docs.filter((d) => {
            if (args.domain && d.domain !== String(args.domain)) return false;
            if (!tokens.length) return true;
            const hay = `${d.title} ${d.keywords} ${d.content}`.toLowerCase();
            return tokens.some((t) => hay.includes(t));
          });
          result = {
            count: matched.length,
            documents: matched.map((d) => ({
              docId: d.doc_id,
              domain: d.domain,
              title: d.title,
              content: d.content
            }))
          };
        }

        sendJson(res, 200, {
          blocked: false,
          toolName,
          result,
          latencyMs: Math.max(1, Date.now() - start)
        });
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request' });
      }
      return;
    }

    sendJson(res, 404, { error: 'Endpoint not found' });
  });

  server.on('close', () => {
    try {
      db.close();
    } catch {
      // Ignore if already closed
    }
  });

  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const server = createServer();
  server.listen(DEFAULT_PORT, DEFAULT_HOST, () => {
    console.log(`QA Automation Engineer Exam Sandbox listening at http://${DEFAULT_HOST}:${DEFAULT_PORT}`);
  });
}
