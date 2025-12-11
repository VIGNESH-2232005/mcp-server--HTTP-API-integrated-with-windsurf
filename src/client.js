const { Client } = require("@modelcontextprotocol/sdk/client/index.js");
const { SSEClientTransport } = require("@modelcontextprotocol/sdk/client/sse.js");
const { OAuth2Client } = require('google-auth-library');
const http = require('http');
const url = require('url');
const dotenv = require('dotenv');
// Polyfill EventSource for Node.js
global.EventSource = require('eventsource');

dotenv.config();

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const REDIRECT_URI = 'http://localhost:3001/oauth2callback';

if (!CLIENT_ID || CLIENT_ID === 'YOUR_GOOGLE_CLIENT_ID') {
    console.error('Error: GOOGLE_CLIENT_ID not set in .env');
    console.error('Please get credentials from Google Cloud Console.');
    process.exit(1);
}

async function getAccessToken() {
    const oAuth2Client = new OAuth2Client(CLIENT_ID, CLIENT_SECRET, REDIRECT_URI);

    // Generate the url that will be used for the consent dialog.
    const authorizeUrl = oAuth2Client.generateAuthUrl({
        access_type: 'offline',
        scope: ['https://www.googleapis.com/auth/userinfo.email', 'openid'],
    });

    return new Promise((resolve, reject) => {
        const server = http.createServer(async (req, res) => {
            try {
                if (req.url.startsWith('/oauth2callback')) {
                    const qs = new url.URL(req.url, 'http://localhost:3001').searchParams;
                    const code = qs.get('code');

                    res.end('Authentication successful! You can close this tab.');
                    server.close();

                    const { tokens } = await oAuth2Client.getToken(code);
                    resolve(tokens.id_token);
                }
            } catch (e) {
                reject(e);
            }
        }).listen(3001, async () => {
            // Open the browser to the authorize url to start the workflow
            const { default: open } = await import('open');
            await open(authorizeUrl, { wait: false });
            console.log('Opened browser for authentication...');
        });
    });
}

async function main() {
    try {
        console.log("Starting authentication flow...");
        const idToken = await getAccessToken();
        console.log("Successfully authenticated!");

        const transport = new SSEClientTransport(
            new URL("http://localhost:3000/sse"),
            {
                eventSourceInit: {
                    headers: { 'Authorization': `Bearer ${idToken}` }
                }
            }
        );

        const client = new Client({
            name: "employee-client",
            version: "1.0.0",
        }, {
            capabilities: {}
        });

        console.log("Connecting to MCP Server...");
        await client.connect(transport);
        console.log("Connected!");

        // List initial employees
        console.log("\n--- Listing Employees ---");
        const listResult = await client.callTool({
            name: "list_employees",
            arguments: {}
        });
        console.log(listResult.content[0].text);

    } catch (error) {
        console.error("Error Details:", error.message || error);
        if (error.stack) console.error("Stack:", error.stack);
        process.exit(1);
    }
}

main();
