const { isAuthenticated, exchangeCodeForToken, logout, saveToken } = require('./src/oauth_flow');
const fs = require('fs');
const path = require('path');

// Manually test the file logic since we can't export saveToken easily (it's internal, wait, I didn't export it in the fix? Let me check)
// I actually didn't export saveToken in the last edit. I only exported setup, generate, exchange, logout, isAuth.
// But exchangeCodeForToken calls saveToken.

// Trace:
// 1. Check Auth (Should be false)
console.log("1. Initial Auth Check:", isAuthenticated());

// 2. Simulate Login (Write file manually since we can't call exchangeCode without a real code)
const TOKEN_FILE = path.join(__dirname, '.token');
console.log("Writing fake token to:", TOKEN_FILE);
fs.writeFileSync(TOKEN_FILE, "fake-token", 'utf8');

// 3. Check Auth (Should be true)
console.log("3. Post-Write Auth Check:", isAuthenticated());

// 4. Logout
logout();

// 5. Check Auth (Should be false)
console.log("5. Post-Logout Auth Check:", isAuthenticated());
console.log("Done.");
