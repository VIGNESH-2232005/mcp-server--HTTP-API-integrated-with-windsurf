const employees = require('./src/employees');

async function test() {
    console.log("Testing employees.list()...");
    try {
        const list = await employees.list();
        console.log("Success! Employees found:", list.length);
        console.log(JSON.stringify(list, null, 2));
    } catch (e) {
        console.error("Failed:", e);
    }
}

test();
