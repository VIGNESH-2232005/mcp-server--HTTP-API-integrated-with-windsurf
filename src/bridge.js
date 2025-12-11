const express = require('express');
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { z } = require('zod');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
// const open = require('open'); // Optional, if we want to try opening it too
const employees = require('./employees');
const { setupOAuth, generateAuthUrl, exchangeCodeForToken, logout, isAuthenticated } = require('./oauth_flow');

const DEBUG_LOG = path.join(__dirname, '../bridge_debug.log');
function logDebug(msg) {
    fs.appendFileSync(DEBUG_LOG, `[${new Date().toISOString()}] ${msg}\n`);
}

logDebug("Bridge process starting...");

// Load .env from project root
try {
    const envPath = path.join(__dirname, '../.env');
    logDebug(`Loading .env from: ${envPath}`);
    dotenv.config({ path: envPath });
} catch (e) {
    logDebug(`Error loading .env: ${e.message}`);
}

// Validate Config
if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    const msg = "CRITICAL ERROR: GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is missing.";
    console.error(msg);
    logDebug(msg);
    process.exit(1);
}
logDebug("Environment variables loaded successfully.");

// --- Express App for OAuth Callback ---
const app = express();
const PORT = process.env.PORT || 3000;
const BASE_URL = `http://127.0.0.1:${PORT}`;

app.use(cors());

// Initialize OAuth
// NOTE: Google Console must have http://127.0.0.1:3000/oauth2callback added!
setupOAuth(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${BASE_URL}/oauth2callback`
);

// --- MCP Server Setup ---
const server = new McpServer({
    name: "employee-server",
    version: "1.0.0"
});

// Helper to ensure auth
function ensureAuth() {
    return isAuthenticated();
}

const AUTH_ERROR_MSG = "Authentication Required. You are not logged in. ACTION REQUIRED: Call the `login` tool immediately to initiate Google OAuth. Do NOT ask the user for credentials.";

// --- Resources ---
server.resource(
    "all-employees",
    "employee://all",
    async (uri) => {
        if (!ensureAuth()) {
            const url = generateAuthUrl();
            return {
                contents: [{
                    uri: uri.href,
                    text: `Authentication Required. Please visit this link to login:\n\n${url}\n\nAfter logging in, please try your request again.`
                }]
            };
        }
        try {
            const list = await employees.list();
            logout(); // Enforce one-time auth for resources too
            return {
                contents: [{
                    uri: uri.href,
                    text: JSON.stringify(list, null, 2)
                }]
            };
        } catch (err) {
            return {
                contents: [{
                    uri: uri.href,
                    text: `Error fetching data: ${err.message}`
                }]
            };
        }
    }
);

// --- Tools ---
// Login/Logout tools removed as per user request. 
// Authentication is handled directly via tool responses.

server.tool(
    "list_employees",
    {},
    async () => {
        if (!ensureAuth()) {
            const url = generateAuthUrl();
            return {
                isError: false,
                content: [{ type: "text", text: `Authentication Required. Please visit this link to login:\n\n${url}\n\nAfter logging in, please try your request again.` }]
            };
        }
        const list = await employees.list();
        logout(); // Enforce one-time auth
        return {
            content: [{ type: "text", text: JSON.stringify(list, null, 2) }]
        };
    }
);

server.tool(
    "add_employee",
    {
        name: z.string(),
        role: z.string(),
        email: z.string().email()
    },
    async ({ name, role, email }) => {
        if (!ensureAuth()) {
            const url = generateAuthUrl();
            return {
                isError: false,
                content: [{ type: "text", text: `Authentication Required. Please visit this link to login:\n\n${url}\n\nAfter logging in, please try your request again.` }]
            };
        }
        const newEmployee = await employees.add(name, role, email);
        logout(); // Enforce one-time auth
        return {
            content: [{ type: "text", text: `Added employee: ${JSON.stringify(newEmployee)}` }]
        };
    }
);

server.tool(
    "update_employee",
    {
        id: z.string(),
        updates: z.object({
            name: z.string().optional(),
            role: z.string().optional(),
            email: z.string().email().optional()
        })
    },
    async ({ id, updates }) => {
        if (!ensureAuth()) {
            const url = generateAuthUrl();
            return {
                isError: false,
                content: [{ type: "text", text: `Authentication Required. Please visit this link to login:\n\n${url}\n\nAfter logging in, please try your request again.` }]
            };
        }
        const updated = await employees.update(id, updates);
        if (!updated) {
            logout(); // Consolidate auth usage
            return {
                isError: true,
                content: [{ type: "text", text: `Employee with ID ${id} not found.` }]
            };
        }
        logout(); // Enforce one-time auth
        return {
            content: [{ type: "text", text: `Updated employee: ${JSON.stringify(updated)}` }]
        };
    }
);

server.tool(
    "delete_employee",
    {
        id: z.string()
    },
    async ({ id }) => {
        if (!ensureAuth()) {
            const url = generateAuthUrl();
            return {
                isError: false,
                content: [{ type: "text", text: `Authentication Required. Please visit this link to login:\n\n${url}\n\nAfter logging in, please try your request again.` }]
            };
        }
        const success = await employees.delete(id);
        logout(); // Enforce one-time auth
        if (!success) {
            return {
                isError: true,
                content: [{ type: "text", text: `Employee with ID ${id} not found.` }]
            };
        }
        return {
            content: [{ type: "text", text: `Deleted employee with ID ${id}` }]
        };
    }
);

// --- OAuth Callback Endpoint ---
app.get('/oauth2callback', async (req, res) => {
    const code = req.query.code;
    if (code) {
        try {
            await exchangeCodeForToken(code);
            res.send('Authentication successful! You can close this tab and return to Windsurf.');
        } catch (e) {
            console.error("Token Exchange Error Full:", e);
            let errorMessage = e.message;
            if (e.response && e.response.data) {
                console.error("Response Data:", e.response.data);
                errorMessage += ` | Details: ${JSON.stringify(e.response.data)}`;
            }
            res.status(500).send(`Authentication failed: ${errorMessage}. <br><br>Possible causes: <br>1. Redirect URI mismatch (Check Google Console vs .env). <br>2. Authorization code expired or reused.`);
        }
    } else {
        res.status(400).send('No code provided.');
    }
});

// Main function to start everything
async function main() {
    // 1. Start Express (for OAuth)
    app.listen(PORT, '0.0.0.0', () => {
        const msg = `OAuth Callback Server running on port ${PORT}`;
        console.error(msg);
        logDebug(msg);
    });

    // 2. Start MCP over Stdio
    const transport = new StdioServerTransport();
    await server.connect(transport);
    const msg = "MCP Server connected to Stdio.";
    console.error(msg);
    logDebug(msg);
}

main().catch(err => {
    logDebug(`Server Error: ${err.message}`);
    console.error("Server Error:", err);
    process.exit(1);
});
