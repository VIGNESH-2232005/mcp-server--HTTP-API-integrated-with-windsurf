const { OAuth2Client } = require('google-auth-library');
const open = require('open');
const fs = require('fs');
const path = require('path');

const DEBUG_LOG = path.join(__dirname, '../bridge_debug.log');
const TOKEN_FILE = path.join(__dirname, '../.token');

let cachedToken = null;
let oAuth2Client = null;

function logDebug(msg) {
    try {
        fs.appendFileSync(DEBUG_LOG, `[${new Date().toISOString()}] [PID:${process.pid}] ${msg}\n`);
    } catch (e) { }
}

function saveToken(token) {
    try {
        fs.writeFileSync(TOKEN_FILE, token, 'utf8');
        logDebug("Token saved to file.");
    } catch (e) {
        logDebug(`Error saving token: ${e.message}`);
    }
}

function loadToken() {
    try {
        if (fs.existsSync(TOKEN_FILE)) {
            const token = fs.readFileSync(TOKEN_FILE, 'utf8');
            logDebug("Token loaded from file.");
            return token.trim();
        }
    } catch (e) {
        logDebug(`Error loading token: ${e.message}`);
    }
    return null;
}

function logout() {
    try {
        if (fs.existsSync(TOKEN_FILE)) {
            fs.unlinkSync(TOKEN_FILE);
            logDebug("Token file deleted (logout).");
        }
    } catch (e) { }
    cachedToken = null;
    return true;
}

function isAuthenticated() {
    const token = loadToken();
    const isAuth = !!token;
    logDebug(`isAuthenticated check: ${isAuth}`);
    return isAuth;
}

function setupOAuth(clientId, clientSecret, redirectUri) {
    oAuth2Client = new OAuth2Client(clientId, clientSecret, redirectUri);
    logDebug("OAuth initialized");
}

function generateAuthUrl() {
    if (!oAuth2Client) {
        throw new Error("OAuth client not initialized");
    }
    logDebug("Generating Auth URL");
    return oAuth2Client.generateAuthUrl({
        access_type: 'offline',
        scope: ['https://www.googleapis.com/auth/userinfo.email', 'openid'],
    });
}

async function exchangeCodeForToken(code) {
    if (!oAuth2Client) {
        throw new Error("OAuth client not initialized");
    }
    logDebug("Exchanging code for token...");
    const { tokens } = await oAuth2Client.getToken(code);
    const token = tokens.id_token;
    saveToken(token);
    logDebug("Token exchanged and saved successfully.");
    console.log("Authentication successful.");
    return token;
}

module.exports = {
    setupOAuth,
    generateAuthUrl,
    exchangeCodeForToken,
    logout,
    isAuthenticated
};
