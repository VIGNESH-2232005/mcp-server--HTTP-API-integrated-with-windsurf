const { Client } = require("@modelcontextprotocol/sdk/client/index.js");
const { SSEClientTransport } = require("@modelcontextprotocol/sdk/client/sse.js");
global.EventSource = require("eventsource");
const http = require('http');

function checkServerUp() {
    return new Promise((resolve, reject) => {
        console.log("Checking basic HTTP connectivity...");
        const req = http.get("http://127.0.0.1:3000/sse", (res) => {
            console.log(`Server responded with status: ${res.statusCode}`);
            res.destroy(); // We just wanted to check it exists
            resolve(true);
        });
        req.on('error', (e) => {
            console.error(`HTTP check failed: ${e.message}`);
            resolve(false);
        });
    });
}

async function testConnection() {
    const isUp = await checkServerUp();
    if (!isUp) {
        console.error("Server appears down or unreachable.");
        process.exit(1);
    }

    console.log("Testing connection to http://127.0.0.1:3000/sse...");
    try {
        const transport = new SSEClientTransport(
            new URL("http://127.0.0.1:3000/sse"),
        );
        const client = new Client({ name: "test-client", version: "1.0.0" }, { capabilities: {} });

        console.log("Initiating client.connect()...");
        await client.connect(transport);
        console.log("Successfully connected!");

        console.log("Calling list_employees...");
        const result = await client.callTool({ name: "list_employees", arguments: {} });
        console.log("Result:", JSON.stringify(result, null, 2));

        process.exit(0);
    } catch (error) {
        console.error("Connection Failed:", error);
        process.exit(1);
    }
}

testConnection();
