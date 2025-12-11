const express = require('express');
const { McpServer, ResourceTemplate } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { SSEServerTransport } = require('@modelcontextprotocol/sdk/server/sse.js');
const { z } = require('zod');
const cors = require('cors');
const bodyParser = require('body-parser');
const dotenv = require('dotenv');
const employees = require('./employees');
const { setupOAuth, login, isAuthenticated, handleCallback } = require('./oauth_flow');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
// app.use(bodyParser.json()); // Conflict with MCP SDK

// Initialize OAuth
setupOAuth(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    'http://localhost:3000/oauth2callback'
);

// Initialize MCP Server
const server = new McpServer({
    name: "employee-server",
    version: "1.0.0"
});

// Helper to ensure auth
// Now strictly checks status, does not trigger flow
// Helper to ensure auth
// Now strictly checks status, does not trigger flow
function ensureAuth() {
    return isAuthenticated();
}

// Register Resources
server.resource(
    "all-employees",
    "employee://all",
    async (uri) => {
        if (!ensureAuth()) {
            return {
                contents: [{
                    uri: uri.href,
                    text: "Authentication Required. Please use the 'login' tool to authenticate first."
                }]
            };
        }
        const list = await employees.list();
        return {
            contents: [{
                uri: uri.href,
                text: JSON.stringify(list, null, 2)
            }]
        };
    }
);

// Register Tools
server.tool(
    "login",
    {},
    async () => {
        if (isAuthenticated()) {
            return {
                content: [{ type: "text", text: "Already authenticated." }]
            };
        }
        await login();
        return {
            content: [{ type: "text", text: "Authentication successful." }]
        };
    }
);

server.tool(
    "list_employees",
    {},
    async () => {
        if (!ensureAuth()) {
            return {
                isError: false,
                content: [{ type: "text", text: "Authentication required. Please use the 'login' tool to authenticate first." }]
            };
        }
        const list = await employees.list();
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
            return {
                isError: false,
                content: [{ type: "text", text: "Authentication required. Please use the 'login' tool to authenticate first." }]
            };
        }
        const newEmployee = await employees.add(name, role, email);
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
            return {
                isError: false,
                content: [{ type: "text", text: "Authentication required. Please use the 'login' tool to authenticate first." }]
            };
        }
        const updated = await employees.update(id, updates);
        if (!updated) {
            return {
                isError: true,
                content: [{ type: "text", text: `Employee with ID ${id} not found.` }]
            };
        }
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
            return {
                isError: true,
                content: [{ type: "text", text: "Authentication required. Please use the 'login' tool to authenticate first." }]
            };
        }
        const success = await employees.delete(id);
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

// MCP SSE Transport Setup
let transport;

app.get('/sse', async (req, res) => {
    console.log("New SSE connection attempt...");
    transport = new SSEServerTransport("/messages", res);
    console.log("Transport created, connecting server...");
    await server.connect(transport);
    console.log("Server connected to transport.");
});

app.post('/messages', async (req, res) => {
    if (!transport) {
        return res.status(500).json({ error: "Transport not initialized" });
    }
    await transport.handlePostMessage(req, res);
});

// OAuth Callback Endpoint
app.get('/oauth2callback', (req, res) => {
    const code = req.query.code;
    if (code) {
        if (handleCallback(code)) {
            res.send('Authentication successful! You can close this tab and return to the application.');
        } else {
            res.status(400).send('Authentication failed or expired.');
        }
    } else {
        res.status(400).send('No code provided.');
    }
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`MCP endpoints at /sse and /messages`);
});
