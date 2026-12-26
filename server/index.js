/**
 * Indoor Navigation AI — Release Management Backend Server
 * Microsoft TechFest 2026
 *
 * Provides authenticated release management, server-side Dropbox integration,
 * SHA-256 cryptographic verification, and public update feeds for Android clients.
 */

import express from 'express';
import cors from 'cors';
import 'dotenv/config';

import adminRoutes from './routes/admin.js';
import releaseRoutes from './routes/releases.js';
import { dropboxService } from './services/dropboxService.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Middlewares
app.use(cors({
  origin: '*', // Allows local dev Vite server (5173), Capacitor WebView, and production
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    service: 'Indoor Navigation AI Release Manager',
    time: new Date().toISOString(),
    version: '1.0.1',
    dropboxConfigured: dropboxService.isConfigured(),
  });
});

// Mount Routes
app.use('/api/admin', adminRoutes);
app.use('/api/releases', releaseRoutes);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint Not Found', path: req.originalUrl });
});

// Error handling middleware
app.use((err, req, res, _next) => {
  console.error('Unhandled Server Error:', err);
  res.status(err.status || 500).json({
    error: 'Internal Server Error',
    message: err.message || 'An unexpected server error occurred.',
  });
});

// Start Server if run directly
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`Release Management Server listening on http://localhost:${PORT}`);
    console.log(`Dropbox Storage Status: ${dropboxService.isConfigured() ? 'LIVE (Configured)' : 'MOCK MODE (Local Staging)'}`);
  });
}

export default app;
