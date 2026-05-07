const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
    console.log('--- INICIANDO REPARACIÓN DE IMÁGENES ---');
    
    db.run("UPDATE posts SET image = 'https://picsum.photos/1200/800?random=' || id", (err) => {
        if (err) {
            console.error('Error al actualizar imágenes:', err.message);
        } else {
            console.log('✅ Base de datos actualizada con Picsum Photos.');
        }
    });

    db.close(() => {
        console.log('--- REPARACIÓN FINALIZADA ---');
    });
});
