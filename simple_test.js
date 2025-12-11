const http = require('http');

console.log("Testing basic HTTP to 127.0.0.1:3000...");

const req = http.get("http://127.0.0.1:3000/sse", (res) => {
    console.log(`STATUS: ${res.statusCode}`);
    console.log(`HEADERS: ${JSON.stringify(res.headers)}`);
    res.setEncoding('utf8');
    res.on('data', (chunk) => {
        console.log(`BODY: ${chunk}`);
        res.destroy(); // End after first chunk
    });
});

req.on('error', (e) => {
    console.log(`problem with request: ${e.message}`);
});
