const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 4000;
const DB_FILE = path.join(__dirname, '../data/api_db.json');

app.use(cors());
app.use(bodyParser.json());

// Ensure DB file exists
if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify([], null, 2));
}

function readDb() {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

function writeDb(data) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// GET all
app.get('/employees', (req, res) => {
    const employees = readDb();
    res.json(employees);
});

// POST new
app.post('/employees', (req, res) => {
    const employees = readDb();
    const newEmployee = { id: String(Date.now()), ...req.body };
    employees.push(newEmployee);
    writeDb(employees);
    res.status(201).json(newEmployee);
});

// PATCH update
app.patch('/employees/:id', (req, res) => {
    const employees = readDb();
    const index = employees.findIndex(e => e.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Not found' });

    employees[index] = { ...employees[index], ...req.body };
    writeDb(employees);
    res.json(employees[index]);
});

// DELETE
app.delete('/employees/:id', (req, res) => {
    const employees = readDb();
    const newEmployees = employees.filter(e => e.id !== req.params.id);
    if (employees.length === newEmployees.length) return res.status(404).json({ error: 'Not found' });

    writeDb(newEmployees);
    res.json({ success: true });
});

app.listen(PORT, () => {
    console.log(`Mock API Server running at http://localhost:${PORT}`);
});
