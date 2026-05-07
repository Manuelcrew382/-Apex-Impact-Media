const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

const dbJsonPath = path.join(__dirname, 'db.json');
const dbJson = JSON.parse(fs.readFileSync(dbJsonPath, 'utf8'));

db.serialize(() => {
    // 1. Projects Table
    db.run(`CREATE TABLE IF NOT EXISTS projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT,
        description TEXT,
        tag TEXT,
        image TEXT
    )`);

    // 2. Settings Table (Key-Value)
    db.run(`CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT
    )`);

    // 3. Metrics Table (Enhanced)
    db.run(`CREATE TABLE IF NOT EXISTS metrics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT, -- page_view, click, scroll_depth, session_end
        user_id TEXT,
        path TEXT,
        details TEXT, -- For extra data like scroll %, button text, etc
        user_agent TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // 4. Contacts Table
    db.run(`CREATE TABLE IF NOT EXISTS contacts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        email TEXT,
        message TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // 5. Visitors Table (Enhanced)
    db.run(`CREATE TABLE IF NOT EXISTS visitors (
        user_id TEXT PRIMARY KEY,
        first_visit DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_visit DATETIME DEFAULT CURRENT_TIMESTAMP,
        visit_count INTEGER DEFAULT 1,
        browser TEXT,
        os TEXT,
        device_type TEXT -- Mobile, Desktop, Tablet
    )`);

    // 6. Sessions Table (Existing)
    db.run(`CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT,
        start_time DATETIME DEFAULT CURRENT_TIMESTAMP,
        end_time DATETIME,
        duration_seconds INTEGER
    )`);

    // 7. Blog Posts Table
    db.run(`CREATE TABLE IF NOT EXISTS posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT,
        slug TEXT UNIQUE,
        content TEXT,
        excerpt TEXT,
        image TEXT,
        tags TEXT,
        is_ai_generated INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // 8. Orders Table (Payments)
    db.run(`CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        stripe_session_id TEXT UNIQUE,
        customer_email TEXT,
        plan_name TEXT,
        amount INTEGER,
        currency TEXT,
        status TEXT DEFAULT 'pending', -- pending, completed, cancelled
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Migration logic
    console.log('Migrating data from db.json...');

    // Migrate Projects
    const insertProject = db.prepare(`INSERT INTO projects (title, description, tag, image) VALUES (?, ?, ?, ?)`);
    dbJson.projects.forEach(p => {
        insertProject.run(p.title, p.description, p.tag, p.image);
    });
    insertProject.finalize();

    // Migrate Settings
    const insertSetting = db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)`);
    insertSetting.run('pricing', JSON.stringify(dbJson.settings.pricing));
    insertSetting.finalize();

    console.log('Database initialized successfully.');
});

db.close();
