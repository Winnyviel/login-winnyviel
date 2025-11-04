import express from "express";
import pg from "pg";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const app = express();
const { Pool } = pg;

// 🔹 Configurar ruta absoluta (para que funcione también en Render)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Middleware
app.use(express.json());
app.use(cors());

// 🔹 Servir archivos estáticos (HTML, CSS, JS) desde la carpeta public
app.use(express.static(path.join(__dirname, "public")));

// 🔹 Conexión a PostgreSQL (Render)
const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://login_db_lm4a_user:UEeksgyXxuqTDQbAWLSJQ8x8QtRkB0SQ@dpg-d44c5dfgi27c73d8euag-a.oregon-postgres.render.com/login_db_lm4a",
  ssl: {
    rejectUnauthorized: false
  }
});

// Crear tabla si no existe
(async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS usuarios (
        id SERIAL PRIMARY KEY,
        nombre VARCHAR(100) NOT NULL,
        correo VARCHAR(150) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        creado TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log("✅ Tabla 'usuarios' lista");
  } catch (err) {
    console.error("❌ Error al crear la tabla:", err);
  }
})();

// Ruta principal
app.get("/", (req, res) => {
  res.send("Servidor funcionando correctamente 🚀");
});

// REGISTRO
app.post("/registro", async (req, res) => {
  try {
    const { nombre, correo, password } = req.body;

    if (!nombre || !correo || !password)
      return res.status(400).send("Faltan datos");

    const hashed = await bcrypt.hash(password, 10);
    await pool.query(
      "INSERT INTO usuarios (nombre, correo, password) VALUES ($1, $2, $3)",
      [nombre, correo, hashed]
    );

    res.send("Usuario registrado correctamente ✅");
  } catch (error) {
    if (error.code === "23505") {
      res.status(400).send("❌ El correo ya está registrado");
    } else {
      console.error(error);
      res.status(500).send("Error al registrar usuario");
    }
  }
});

// LOGIN
app.post("/login", async (req, res) => {
  try {
    const { correo, password } = req.body;

    const result = await pool.query(
      "SELECT * FROM usuarios WHERE correo = $1",
      [correo]
    );

    if (result.rows.length === 0)
      return res.status(400).send("❌ Usuario no encontrado");

    const user = result.rows[0];
    const match = await bcrypt.compare(password, user.password);

    if (!match) return res.status(401).send("❌ Contraseña incorrecta");

    res.send(`✅ Bienvenido, ${user.nombre}`);
  } catch (error) {
    console.error(error);
    res.status(500).send("Error al iniciar sesión");
  }
});

// 🔹 Iniciar servidor
app.listen(process.env.PORT || 3000, () => {
  console.log(`🚀 Servidor corriendo en puerto ${process.env.PORT || 3000}`);
});
