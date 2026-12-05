const { OAuth2Client } = require("google-auth-library");
const { googleClientId } = require("../config/env");

let client = null;

function isGoogleSignInEnabled() {
  return Boolean(googleClientId);
}

// Checks the ID token's signature against Google's keys, its expiry, its issuer and that
// it was issued for our client ID, then returns its claims (sub, email, email_verified,
// name, picture, hd).
async function verifyGoogleIdToken(idToken) {
  client ??= new OAuth2Client();
  const ticket = await client.verifyIdToken({ idToken, audience: googleClientId });
  return ticket.getPayload();
}

module.exports = { isGoogleSignInEnabled, verifyGoogleIdToken };
