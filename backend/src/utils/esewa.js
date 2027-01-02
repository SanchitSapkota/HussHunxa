const crypto = require('crypto');

/**
 * eSewa ePay v2 requires an HMAC-SHA256 signature (base64) over an exact
 * comma-joined "field=value" string, in the same order as signed_field_names.
 * For payment initiation the signed fields are always:
 *   total_amount,transaction_uuid,product_code
 */
function signMessage(message, secretKey) {
  return crypto.createHmac('sha256', secretKey).update(message).digest('base64');
}

function buildInitiationSignature({ total_amount, transaction_uuid, product_code }, secretKey) {
  const message = `total_amount=${total_amount},transaction_uuid=${transaction_uuid},product_code=${product_code}`;
  return signMessage(message, secretKey);
}

/**
 * Verifies the base64 "data" query param eSewa appends to the success redirect.
 * Recomputes the signature from the fields eSewa says it signed, and compares.
 */
function verifyCallback(base64Data, secretKey) {
  const decoded = JSON.parse(Buffer.from(base64Data, 'base64').toString('utf-8'));
  const fields = decoded.signed_field_names.split(',');
  const message = fields.map((f) => `${f}=${decoded[f]}`).join(',');
  const expected = signMessage(message, secretKey);
  const valid = expected === decoded.signature;
  return { valid, decoded };
}

// Proves a failure link was created by this server for this order
function buildFailureToken(orderId, secretKey) {
  return crypto.createHmac('sha256', secretKey).update(`failure:${orderId}`).digest('hex');
}

module.exports = { buildInitiationSignature, verifyCallback, buildFailureToken };
