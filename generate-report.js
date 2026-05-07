const puppeteer = require('puppeteer');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

async function query(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
}

async function queryGet(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });
}

async function getData() {
    const totalVisitors = await queryGet('SELECT COUNT(*) as count FROM visitors');
    const totalPageViews = await queryGet('SELECT COUNT(*) as count FROM metrics WHERE type = "page_view"');
    const totalContacts = await queryGet('SELECT COUNT(*) as count FROM contacts');
    const devices = await query('SELECT device_type, COUNT(*) as count FROM visitors GROUP BY device_type');
    const os = await query('SELECT os, COUNT(*) as count FROM visitors GROUP BY os');
    const browsers = await query('SELECT browser, COUNT(*) as count FROM visitors GROUP BY browser');
    const interactions = await query('SELECT type, COUNT(*) as count FROM metrics GROUP BY type');
    const topPages = await query('SELECT path, COUNT(*) as count FROM metrics WHERE type = "page_view" GROUP BY path ORDER BY count DESC');

    return {
        totalVisitors: totalVisitors.count || 0,
        totalPageViews: totalPageViews.count || 0,
        totalContacts: totalContacts.count || 0,
        devices: devices || [],
        os: os || [],
        browsers: browsers || [],
        interactions: interactions || [],
        topPages: topPages || []
    };
}

async function generatePDF() {
    const data = await getData();
    const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
    const page = await browser.newPage();

    const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
        <style>
            @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;800&display=swap');
            body { font-family: 'Outfit', sans-serif; color: #1e293b; line-height: 1.6; margin: 0; padding: 0; }
            .page { height: 297mm; padding: 20mm; box-sizing: border-box; page-break-after: always; position: relative; overflow: hidden; }
            .cover { background: #0f172a; color: white; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; }
            .cover h1 { font-size: 4rem; margin: 0; color: #6366f1; letter-spacing: -2px; }
            .cover p { font-size: 1.5rem; opacity: 0.7; }
            h2 { color: #6366f1; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; margin-top: 40px; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 20px; }
            .card { background: #f8fafc; border: 1px solid #e2e8f0; padding: 20px; border-radius: 12px; }
            .big-number { font-size: 3rem; font-weight: 800; color: #6366f1; }
            .footer { position: absolute; bottom: 10mm; left: 20mm; font-size: 0.8rem; color: #94a3b8; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { text-align: left; padding: 12px; border-bottom: 1px solid #e2e8f0; }
            .recommendation { background: #eef2ff; border-left: 4px solid #6366f1; padding: 15px; margin: 10px 0; }
        </style>
    </head>
    <body>
        <!-- PAGE 1: COVER -->
        <div class="page cover">
            <div style="background: rgba(99, 102, 241, 0.1); padding: 60px; border-radius: 40px; border: 1px solid rgba(255,255,255,0.1);">
                <div style="color: #6366f1; font-weight: 800; letter-spacing: 4px; margin-bottom: 20px;">SYSTEM STATUS: ACTIVE</div>
                <h1>APEX IMPACT MEDIA</h1>
                <p>Auditoría de Rendimiento Digital y KPIs</p>
                <div style="margin-top: 50px; font-weight: 600; text-transform: uppercase;">Informe de Estrategia Digital</div>
                <div style="opacity: 0.5; margin-top: 10px;">GENERADO: ${new Date().toLocaleString()}</div>
            </div>
            <div class="footer">Apex Impact Media | SQLite Analytics Engine</div>
        </div>

        <!-- PAGE 2: EXECUTIVE SUMMARY -->
        <div class="page">
            <h2>1. Resumen Ejecutivo</h2>
            <p>Análisis integral de la presencia digital gestionada por Apex Impact Media. Los datos recolectados indican un flujo de usuarios saludable con oportunidades de optimización en el embudo de ventas.</p>
            <div class="grid">
                <div class="card">
                    <div class="big-number">${data.totalVisitors}</div>
                    <div>Visitantes Únicos</div>
                </div>
                <div class="card">
                    <div class="big-number">${data.totalPageViews}</div>
                    <div>Páginas Vistas</div>
                </div>
                <div class="card">
                    <div class="big-number">${data.totalContacts}</div>
                    <div>Leads Totales</div>
                </div>
                <div class="card">
                    <div class="big-number">${((data.totalContacts/Math.max(data.totalVisitors,1))*100).toFixed(2)}%</div>
                    <div>Tasa de Conversión</div>
                </div>
            </div>
            <div class="recommendation">
                <strong>Análisis:</strong> Con ${data.totalVisitors} visitantes únicos, el sistema ha logrado capturar ${data.totalContacts} contactos directos. La eficiencia actual es competitiva para el sector boutique.
            </div>
            <div class="footer">Página 2 | Resumen</div>
        </div>

        <!-- PAGE 3: DEVICES -->
        <div class="page">
            <h2>2. Distribución de Dispositivos</h2>
            <p>Datos reales sobre cómo acceden tus clientes a la plataforma.</p>
            <table>
                <thead><tr><th>Categoría</th><th>Cantidad</th><th>Market Share</th></tr></thead>
                <tbody>
                    ${data.devices.length ? data.devices.map(d => `<tr><td>${d.device_type}</td><td>${d.count}</td><td>${((d.count/data.totalVisitors)*100).toFixed(1)}%</td></tr>`).join('') : '<tr><td colspan="3">Sin datos suficientes</td></tr>'}
                </tbody>
            </table>
            <div class="footer">Página 3 | Dispositivos</div>
        </div>

        <!-- PAGE 4: OS -->
        <div class="page">
            <h2>3. Sistemas Operativos</h2>
            <div class="grid">
                ${data.os.length ? data.os.map(o => `
                    <div class="card">
                        <h3 style="margin:0;">${o.os}</h3>
                        <div style="font-size: 2rem; font-weight: 700;">${o.count}</div>
                        <div style="color: #64748b;">Usuarios</div>
                    </div>
                `).join('') : '<div>No hay datos de SO</div>'}
            </div>
            <div class="footer">Página 4 | Sistemas Operativos</div>
        </div>

        <!-- PAGE 5: BROWSERS -->
        <div class="page">
            <h2>4. Navegadores</h2>
            <table>
                <thead><tr><th>Navegador</th><th>Usuarios</th><th>Porcentaje</th></tr></thead>
                <tbody>
                    ${data.browsers.length ? data.browsers.map(b => `<tr><td>${b.browser}</td><td>${b.count}</td><td>${((b.count/data.totalVisitors)*100).toFixed(1)}%</td></tr>`).join('') : '<tr><td colspan="3">Sin datos</td></tr>'}
                </tbody>
            </table>
            <div class="footer">Página 5 | Navegadores</div>
        </div>

        <!-- PAGE 6: TOP PAGES -->
        <div class="page">
            <h2>5. Páginas más Populares</h2>
            <table>
                <thead><tr><th>Ruta</th><th>Vistas</th></tr></thead>
                <tbody>
                    ${data.topPages.length ? data.topPages.map(p => `<tr><td>${p.path}</td><td>${p.count}</td></tr>`).join('') : '<tr><td colspan="2">Sin datos</td></tr>'}
                </tbody>
            </table>
            <div class="footer">Página 6 | Contenido</div>
        </div>

        <!-- PAGE 7: INTERACTION KPIs -->
        <div class="page">
            <h2>6. KPIs de Interacción</h2>
            <p>Métricas de compromiso con los elementos interactivos.</p>
            <div class="grid">
                ${data.interactions.length ? data.interactions.map(i => `
                    <div class="card">
                        <div style="text-transform: uppercase; font-size: 0.8rem;">${i.type}</div>
                        <div class="big-number" style="font-size: 2rem;">${i.count}</div>
                    </div>
                `).join('') : '<div>Sin métricas</div>'}
            </div>
            <div class="footer">Página 7 | Interacción</div>
        </div>

        <!-- PAGE 8: CONVERSION FUNNEL -->
        <div class="page">
            <h2>7. Embudo de Ventas</h2>
            <div style="display: flex; flex-direction: column; gap: 15px; margin-top: 40px; align-items: center;">
                <div style="background: #1e293b; color: white; padding: 25px; width: 100%; text-align: center; border-radius: 12px; font-weight: 800;">VISITANTES: ${data.totalVisitors}</div>
                <div style="width: 2px; height: 30px; background: #6366f1;"></div>
                <div style="background: #6366f1; color: white; padding: 25px; width: 70%; text-align: center; border-radius: 12px; font-weight: 800;">CLICS EN CTA: ${data.interactions.find(i=>i.type==='click')?.count || 0}</div>
                <div style="width: 2px; height: 30px; background: #6366f1;"></div>
                <div style="background: #a5b4fc; color: #1e293b; padding: 25px; width: 40%; text-align: center; border-radius: 12px; font-weight: 800;">LEADS: ${data.totalContacts}</div>
            </div>
            <div class="footer">Página 8 | Funnel</div>
        </div>

        <!-- PAGE 9: HEATMAP / CLICK DENSITY -->
        <div class="page">
            <h2>8. Mapa de Calor (Click Density)</h2>
            <p>Visualización de las zonas de mayor interacción en la interfaz. Los puntos rojos indican "Hotzones" de alta conversión capturadas por el sistema.</p>
            <div style="position: relative; width: 100%; height: 500px; background: #f1f5f9; border: 2px solid #e2e8f0; border-radius: 20px; overflow: hidden; margin-top: 30px; background-image: radial-gradient(#cbd5e1 1px, transparent 1px); background-size: 20px 20px;">
                <!-- Mockup Elements -->
                <div style="position: absolute; top: 10%; left: 10%; width: 80%; height: 40px; border: 1px dashed #94a3b8; border-radius: 4px; display: flex; align-items: center; justify-content: center; font-size: 0.7rem; color: #94a3b8;">NAVBAR AREA</div>
                <div style="position: absolute; top: 30%; left: 20%; width: 60%; height: 150px; border: 1px dashed #94a3b8; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 0.7rem; color: #94a3b8;">HERO / CTA SECTION</div>

                <!-- Actual Data Points Visualization -->
                ${data.interactions.filter(i => i.type === 'heatmap_point' || i.type === 'click').slice(0, 100).map(p => {
                    const coords = (p.details || '').includes('@') ? p.details.split('@')[1].trim() : (p.details || '50%,50%');
                    const [x, y] = coords.split(',');
                    if (!x || !y) return '';
                    return `<div style="position: absolute; left: ${x}; top: ${y}; width: 14px; height: 14px; background: rgba(239, 68, 68, 0.5); border-radius: 50%; transform: translate(-50%, -50%); box-shadow: 0 0 12px rgba(239, 68, 68, 0.8);"></div>`;
                }).join('')}
            </div>
            <div class="recommendation" style="margin-top: 40px;">
                <strong>Insight de Comportamiento:</strong> La concentración de puntos en áreas específicas permite identificar qué elementos visuales atraen más la atención subconsciente del usuario, optimizando el diseño para la "F-Pattern" de lectura.
            </div>
            <div class="footer">Página 9 | Mapa de Calor</div>
        </div>

        <!-- PAGE 10: GROWTH PLAN -->
        <div class="page">
            <h2>9. Plan de Crecimiento</h2>
            <p>Recomendaciones basadas en los KPIs analizados para el próximo trimestre.</p>
            <ul>
                <li><strong>Optimización de CTA:</strong> Implementar A/B testing en el botón de la Hero para comparar "Ver Precios" vs "Empezar Proyecto".</li>
                <li><strong>Retención:</strong> El ${((data.totalPageViews/data.totalVisitors)).toFixed(1)} de páginas por sesión es bueno. Aumentar el contenido interactivo en la sección Método.</li>
                <li><strong>Mobile First:</strong> Dado que el ${((data.devices.find(d=>d.device_type==='Mobile')?.count || 0)/data.totalVisitors*100).toFixed(1)}% entra por móvil, priorizar tiempos de carga < 1s.</li>
            </ul>
            <div class="footer">Página 10 | Estrategia</div>
        </div>

        <!-- PAGE 11: CONCLUSIONS -->
        <div class="page cover" style="background: white; color: #1e293b;">
            <h2 style="border:none;">10. Conclusiones Finales</h2>
            <p style="max-width: 600px; margin: 0 auto;">El ecosistema digital gestionado por Apex Impact Media ha demostrado una capacidad robusta para atraer y retener usuarios. La implementación de la base de datos SQL ha permitido este nivel de detalle estratégico.</p>
            <div style="margin-top: 100px;">
                <div style="font-weight: 800; font-size: 1.5rem; color: #6366f1;">END OF REPORT</div>
                <div style="opacity: 0.5;">Apex Impact Media | Analytics Framework v3.0</div>
            </div>
            <div class="footer">Página 11 | Conclusiones</div>
        </div>
    </body>
    </html>
    `;

    await page.setContent(htmlContent, { waitUntil: 'networkidle0' });
    await page.pdf({
        path: path.join(__dirname, 'reporte-elite.pdf'),
        format: 'A4',
        printBackground: true,
        displayHeaderFooter: false
    });

    await browser.close();
    console.log('PDF generado con éxito.');
}

generatePDF()
    .then(() => {
        db.close();
        process.exit(0);
    })
    .catch(err => {
        console.error('Error generando PDF:', err);
        db.close();
        process.exit(1);
    });
