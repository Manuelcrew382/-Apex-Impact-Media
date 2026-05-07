const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();
const cookieParser = require('cookie-parser');
const { v4: uuidv4 } = require('uuid');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY || 'sk_test_mock');

const app = express();
const PORT = 5001;
const DB_PATH = path.resolve(__dirname, 'database.sqlite');

const db = new sqlite3.Database(DB_PATH);

app.use(cors());
app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// Basic UA Parser
function parseUA(ua) {
    let browser = "Desconocido";
    let os = "Desconocido";
    let device = "Desktop";
    if (/chrome|crios/i.test(ua)) browser = "Chrome";
    else if (/firefox|iceweasel/i.test(ua)) browser = "Firefox";
    else if (/safari/i.test(ua)) browser = "Safari";
    if (/windows/i.test(ua)) os = "Windows";
    else if (/android/i.test(ua)) { os = "Android"; device = "Mobile"; }
    else if (/iphone|ipad/i.test(ua)) { os = "iOS"; device = "Mobile"; }
    else if (/mac/i.test(ua)) os = "macOS";
    return { browser, os, device };
}

// Tracking Middleware
app.use((req, res, next) => {
    let visitorId = req.cookies.visitor_id;
    if (!visitorId) {
        visitorId = uuidv4();
        res.cookie('visitor_id', visitorId, { maxAge: 365 * 24 * 60 * 60 * 1000, httpOnly: true });
    }
    const ua = req.headers['user-agent'];
    const { browser, os, device } = parseUA(ua);
    const pathName = req.path;
    if (!pathName.includes('.') && !pathName.startsWith('/api')) {
        db.run(`INSERT OR IGNORE INTO visitors (user_id, browser, os, device_type) VALUES (?, ?, ?, ?)`, 
            [visitorId, browser, os, device]);
        db.run(`UPDATE visitors SET last_visit = CURRENT_TIMESTAMP, visit_count = visit_count + 1 WHERE user_id = ?`, [visitorId]);
        db.run(`INSERT INTO metrics (type, user_id, path, user_agent) VALUES (?, ?, ?, ?)`, 
            ['page_view', visitorId, pathName, ua]);
    }
    next();
});

// --- BLOG ENDPOINTS ---
app.get('/api/blog', (req, res) => {
    db.all('SELECT * FROM posts ORDER BY created_at DESC', (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.get('/api/blog/:slug', (req, res) => {
    db.get('SELECT * FROM posts WHERE slug = ?', [req.params.slug], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'Post no encontrado' });
        res.json(row);
    });
});

app.delete('/api/blog/:id', (req, res) => {
    db.run('DELETE FROM posts WHERE id = ?', [req.params.id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// AI Blog Generation (Mock)
app.post('/api/admin/blog/generate', (req, res) => {
    const { topic } = req.body;
    
    // 1. Variedad de Títulos según el tema
    const templates = [
        `La Guía Definitiva de ${topic}: Cómo dominar el mercado`,
        `Por qué ${topic} es el futuro de las marcas de elite`,
        `${topic} en 2026: Lo que nadie te está contando`,
        `Transformando tu negocio con estrategias de ${topic}`
    ];
    const title = templates[Math.floor(Math.random() * templates.length)];
    
    // 2. Slug Limpio
    const slug = title.toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');

    // 3. Imagen Dinámica (Picsum Photos - El más fiable)
    const randomId = Math.floor(Math.random() * 1000);
    const imageUrl = `https://picsum.photos/1200/800?random=${randomId}`;

    // 4. Contenido dinámico
    const content = `
        <h2>El impacto real de ${topic}</h2>
        <p>En el panorama digital actual, dominar <strong>${topic}</strong> no es solo una ventaja, es una necesidad competitiva. Apex Impact Media ha analizado cómo esta disciplina está cambiando las reglas del juego.</p>
        <h3>Estrategias clave para 2026</h3>
        <p>No basta con conocer ${topic}, hay que saber implementarlo con un enfoque en la conversión y la experiencia de usuario. Nuestro equipo de expertos destaca que la personalización será el pilar fundamental.</p>
        <p>Si buscas escalar tu presencia digital, entender a fondo ${topic} será tu mayor activo estratégico este año.</p>
    `;

    db.run(`INSERT INTO posts (title, slug, content, excerpt, image, tags, is_ai_generated) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [title, slug, content, `Un análisis detallado sobre el poder de ${topic} en la era moderna.`, imageUrl, topic, 1], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, post: { id: this.lastID, title, slug } });
        });
});

// Settings Endpoint
app.get('/api/settings', (req, res) => {
    db.get('SELECT value FROM settings WHERE key = "pricing"', (err, row) => {
        if (row) res.json({ pricing: JSON.parse(row.value) });
        else res.json({ pricing: { basePrice: 500, currency: '€' } });
    });
});

app.put('/api/settings', (req, res) => {
    const { pricing } = req.body;
    db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', 
        ['pricing', JSON.stringify(pricing)], (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        });
});

// --- PAYMENT ENDPOINTS (Stripe Checkout) ---
app.post('/api/payments/create-session', async (req, res) => {
    console.log('--- PETICIÓN DE PAGO RECIBIDA ---', req.body);
    const { planName, price } = req.body;
    try {
        const session = await stripe.checkout.sessions.create({
            payment_method_types: ['card'],
            line_items: [{
                price_data: {
                    currency: 'eur',
                    product_data: { name: `Plan ${planName} - Apex Impact Media` },
                    unit_amount: price * 100,
                },
                quantity: 1,
            }],
            mode: 'payment',
            success_url: `${req.headers.origin}/success.html?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${req.headers.origin}/pricing.html`,
        });

        db.run(`INSERT INTO orders (stripe_session_id, plan_name, amount, currency) VALUES (?, ?, ?, ?)`,
            [session.id, planName, price, 'EUR']);

        res.json({ id: session.id });
    } catch (e) {
        console.error('STRIPE ERROR:', e.message);
        res.status(500).json({ error: e.message });
    }
});

// Webhook for Stripe (Update order status)
app.post('/api/payments/webhook', (req, res) => {
    const event = req.body;
    if (event.type === 'checkout.session.completed') {
        const session = event.data.object;
        db.run(`UPDATE orders SET status = 'completed', customer_email = ? WHERE stripe_session_id = ?`,
            [session.customer_details.email, session.id]);
    }
    res.json({ received: true });
});

// --- AUTH & PROJECTS ---
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    if (username.toLowerCase() === 'admin' && password === 'admin123') {
        res.json({ success: true, token: 'fake-jwt-token' });
    } else {
        res.status(401).json({ success: false, message: 'Credenciales incorrectas' });
    }
});

app.get('/api/projects', (req, res) => {
    db.all('SELECT * FROM projects ORDER BY id DESC', (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows || []);
    });
});

app.post('/api/projects', (req, res) => {
    const { title, description, tag, image } = req.body;
    db.run('INSERT INTO projects (title, description, tag, image) VALUES (?, ?, ?, ?)',
        [title, description, tag, image], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, id: this.lastID });
        });
});

app.put('/api/projects/:id', (req, res) => {
    const { title, description, tag, image } = req.body;
    db.run('UPDATE projects SET title = ?, description = ?, tag = ?, image = ? WHERE id = ?',
        [title, description, tag, image, req.params.id], (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        });
});

app.delete('/api/projects/:id', (req, res) => {
    db.run('DELETE FROM projects WHERE id = ?', [req.params.id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

const https = require('https');

// Configuración de Resend (Crea tu API Key en resend.com)
const RESEND_API_KEY = 're_123456789'; // <--- PEGA TU API KEY AQUÍ

function sendEmail(to, subject, html) {
    if (RESEND_API_KEY === 're_123456789') {
        console.log('📧 Email simulado (Configura tu API Key de Resend):', { to, subject });
        return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
        const data = JSON.stringify({
            from: 'Apex Impact <onboarding@resend.dev>',
            to: [to],
            subject: subject,
            html: html
        });

        const options = {
            hostname: 'api.resend.com',
            path: '/emails',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${RESEND_API_KEY}`
            }
        };

        const req = https.request(options, (res) => {
            if (res.statusCode >= 200 && res.statusCode < 300) resolve();
            else reject(new Error(`Resend Error: ${res.statusCode}`));
        });

        req.on('error', reject);
        req.write(data);
        req.end();
    });
}

app.post('/api/contact', (req, res) => {
    const { name, email, message } = req.body;
    
    // 1. Guardar en DB (opcional, pero recomendado)
    db.run('INSERT INTO metrics (type, details, timestamp) VALUES (?, ?, ?)',
        ['contact_form', `De: ${name} (${email}) - Msg: ${message}`, new Date().toISOString()]);

    // 2. Enviar Email Real
    sendEmail('tu-email@ejemplo.com', '🚀 Nuevo Lead: Apex Impact Media', `
        <div style="font-family: sans-serif; padding: 20px; color: #333;">
            <h2 style="color: #6366f1;">¡Nuevo Lead de Apex Impact!</h2>
            <p><strong>Nombre:</strong> ${name}</p>
            <p><strong>Email:</strong> ${email}</p>
            <p><strong>Mensaje:</strong></p>
            <div style="background: #f4f4f4; padding: 15px; border-radius: 8px;">${message}</div>
            <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
            <p style="font-size: 12px; color: #999;">Enviado automáticamente por el servidor de Apex Impact Media.</p>
        </div>
    `)
    .then(() => {
        res.json({ success: true, message: '¡Mensaje recibido! Nos pondremos en contacto contigo pronto.' });
    })
    .catch(err => {
        console.error('Error enviando email:', err);
        // Respondemos success de todas formas para no frustrar al usuario, pero logueamos el error
        res.json({ success: true, message: 'Mensaje guardado. (Error de envío de email)' });
    });
});

app.post('/api/metrics', (req, res) => {
    const { type, details } = req.body;
    const visitorId = req.cookies.visitor_id;
    db.run(`INSERT INTO metrics (type, user_id, details) VALUES (?, ?, ?)`, 
        [type, visitorId, JSON.stringify(details)], (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        });
});

// --- ANALYTICS & ADMIN ---
app.get('/api/admin/stats', (req, res) => {
    const stats = {};
    db.get('SELECT COUNT(*) as count FROM visitors', (err, row) => {
        stats.totalVisitors = row ? row.count : 0;
        db.get('SELECT COUNT(*) as count FROM metrics WHERE type = "page_view"', (err, row) => {
            stats.totalPageViews = row ? row.count : 0;
            db.all('SELECT * FROM contacts ORDER BY timestamp DESC LIMIT 10', (err, rows) => {
                stats.recentContacts = rows || [];
                db.all('SELECT type, COUNT(*) as count FROM metrics GROUP BY type', (err, rows) => {
                    stats.interactionsByType = rows || [];
                    db.all('SELECT device_type, COUNT(*) as count FROM visitors GROUP BY device_type', (err, rows) => {
                        stats.devices = rows || [];
                        res.json(stats);
                    });
                });
            });
        });
    });
});

app.get('/api/admin/heatmap', (req, res) => {
    db.all('SELECT details FROM metrics WHERE type IN ("click", "heatmap_point")', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows.map(r => r.details));
    });
});

app.post('/api/admin/generate-report', (req, res) => {
    const { exec } = require('child_process');
    const reportPath = path.join(__dirname, 'reporte-elite.pdf');
    exec('node generate-report.js', (err, stdout, stderr) => {
        if (err) return res.status(500).json({ error: 'Error al generar el PDF' });
        if (fs.existsSync(reportPath)) res.download(reportPath, 'reporte-elite-manuel.pdf');
        else res.status(500).json({ error: 'Archivo no generado' });
    });
});

app.get('/api/admin/sales', (req, res) => {
    db.all('SELECT * FROM orders ORDER BY created_at DESC', (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows || []);
    });
});

app.get(/^(?!\/api).*/, (req, res) => {
    if (!req.path.includes('.')) res.sendFile(path.join(__dirname, 'public', 'index.html'));
    else res.status(404).end();
});

app.listen(PORT, () => {
    console.log(`🚀 SERVIDOR APEX IMPACT MEDIA: http://localhost:${PORT}`);
});
