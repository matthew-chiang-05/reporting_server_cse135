const express = require('express');
const router = express.Router();

const { requireAuth, requireRole } = require('../auth');
const pool = require('../db');

// GET /api/reports/pageviews?days=7
router.get('/pageviews', requireAuth, requireRole('analyst'), async (req, res) => {
    const days = parseInt(req.params.days) || 7;
    try {
        const [rows] = await pool.query(
            `SELECT
                DATE_FORMAT(DATE(received_at), '%Y-%m-%d') AS date,
                COUNT(*) AS count
             FROM pageview
             WHERE received_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
             GROUP BY date
             ORDER BY date ASC`,
            [days]
        );
        res.json(rows);
    } catch (err) {
        console.error('GET /pageviews error:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// GET /api/reports/top-urls?limit=10
router.get('/top-urls', requireAuth, requireRole('analyst'), async (req, res) => {
    const limit = parseInt(req.params.limit) || 10;
    try {
        const [rows] = await pool.query(
            `SELECT
                url,
                COUNT(*) AS count
             FROM pageview
             GROUP BY url
             ORDER BY count DESC
             LIMIT ?`,
            [limit]
        );
        res.json(rows);
    } catch (err) {
        console.error('GET /top-urls error:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// GET /api/reports/avg-time
router.get('/avg-time', requireAuth, requireRole('analyst'), async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT
                url,
                ROUND(AVG(totalTime / 1000), 1) AS avg_seconds,
                COUNT(*) AS sessions
             FROM page_exit
             WHERE totalTime > 0
             GROUP BY url
             ORDER BY avg_seconds DESC
             LIMIT 10`
        );
        res.json(rows);
    } catch (err) {
        console.error('GET /avg-time error:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// GET /api/reports/traffic/kpis
router.get('/traffic/kpis', requireAuth, requireRole('analyst'), async (req, res) => {
    try {
        const [[pageviews]] = await pool.query(
            `SELECT COUNT(*) AS total FROM pageview`
        );
        const [[urls]] = await pool.query(
            `SELECT COUNT(DISTINCT url) AS total FROM pageview`
        );
        const [[avgTime]] = await pool.query(
            `SELECT ROUND(AVG(totalTime / 1000), 1) AS avg_seconds
             FROM page_exit WHERE totalTime > 0`
        );
        res.json({
            total_pageviews: pageviews.total,
            unique_urls: urls.total,
            avg_time_seconds: avgTime.avg_seconds || 0
        });
    } catch (err) {
        console.error('GET /kpis error:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// GET /api/reports/behavior/kpis
router.get('/behavior/kpis', requireAuth, requireRole('analyst'), async (req, res) => {
    try {
        const [[clicks]] = await pool.query(
            `SELECT COUNT(*) AS total FROM click`
        );
        const [[pages]] = await pool.query(
            `SELECT COUNT(DISTINCT url) AS total FROM click`
        );
        const [[scroll]] = await pool.query(
            `SELECT ROUND(AVG(percent), 1) AS avg_depth FROM scroll_depth`
        );
        res.json({
            total_clicks: clicks.total,
            unique_pages: pages.total,
            avg_scroll_depth: scroll.avg_depth || 0
        });
    } catch (err) {
        console.error('GET /behavior/kpis error:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// GET /api/reports/behavior/scroll-depth
// Sessions that reached each scroll milestone (25/50/75/100)
router.get('/behavior/scroll-depth', requireAuth, requireRole('analyst'), async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT
                percent,
                COUNT(DISTINCT session) AS sessions
             FROM scroll_depth
             WHERE percent IN (25, 50, 75, 100)
             GROUP BY percent
             ORDER BY percent ASC`
        );
        res.json(rows);
    } catch (err) {
        console.error('GET /behavior/scroll-depth error:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// GET /api/reports/behavior/top-elements
// Most clicked elements by tag + text
router.get('/behavior/top-elements', requireAuth, requireRole('analyst'), async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT
                tag,
                LEFT(text, 50) AS text,
                COUNT(*) AS clicks
             FROM click
             WHERE tag IS NOT NULL
             GROUP BY tag, LEFT(text, 50)
             ORDER BY clicks DESC
             LIMIT 10`
        );
        res.json(rows);
    } catch (err) {
        console.error('GET /behavior/top-elements error:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// GET /api/reports/behavior/clicks-by-page
router.get('/behavior/clicks-by-page', requireAuth, requireRole('analyst'), async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT
                url,
                COUNT(*) AS clicks
             FROM click
             GROUP BY url
             ORDER BY clicks DESC
             LIMIT 10`
        );
        res.json(rows);
    } catch (err) {
        console.error('GET /behavior/clicks-by-page error:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// ── Add these routes to your reports.js ──────────────────────

// GET /api/reports/performance/kpis
router.get('/performance/kpis', requireAuth, requireRole('analyst'), async (req, res) => {
    try {
        const [[perf]] = await pool.query(
            `SELECT
                ROUND(AVG(ttfb), 1) AS avg_ttfb,
                ROUND(AVG(load_event), 1) AS avg_load
             FROM performance`
        );
        const [[errors]] = await pool.query(
            `SELECT COUNT(*) AS total FROM \`js-error\``
        );
        res.json({
            avg_ttfb: perf.avg_ttfb || 0,
            avg_load: perf.avg_load || 0,
            total_errors: errors.total
        });
    } catch (err) {
        console.error('GET /performance/kpis error:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// GET /api/reports/performance/breakdown
// Average value for each timing metric across all records
router.get('/performance/breakdown', requireAuth, requireRole('analyst'), async (req, res) => {
    try {
        const [[row]] = await pool.query(
            `SELECT
                ROUND(AVG(ttfb), 1)            AS ttfb,
                ROUND(AVG(dns_lookup), 1)       AS dns_lookup,
                ROUND(AVG(tcp_connect), 1)      AS tcp_connect,
                ROUND(AVG(tls_handshake), 1)    AS tls_handshake,
                ROUND(AVG(download), 1)         AS download,
                ROUND(AVG(dom_interactive), 1)  AS dom_interactive,
                ROUND(AVG(dom_complete), 1)     AS dom_complete,
                ROUND(AVG(load_event), 1)       AS load_event
             FROM performance`
        );
        res.json(row);
    } catch (err) {
        console.error('GET /performance/breakdown error:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// GET /api/reports/performance/by-url
// Average load time per URL
router.get('/performance/by-url', requireAuth, requireRole('analyst'), async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT
                url,
                ROUND(AVG(load_event), 1) AS avg_load,
                COUNT(*) AS samples
             FROM performance
             GROUP BY url
             ORDER BY avg_load DESC
             LIMIT 10`
        );
        res.json(rows);
    } catch (err) {
        console.error('GET /performance/by-url error:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// GET /api/reports/performance/errors
// Top errors by frequency
router.get('/performance/errors', requireAuth, requireRole('analyst'), async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT
                url,
                message,
                error_type,
                COUNT(*) AS count
             FROM \`js-error\`
             GROUP BY url, message, error_type
             ORDER BY count DESC
             LIMIT 10`
        );
        res.json(rows);
    } catch (err) {
        console.error('GET /performance/errors error:', err.message);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

module.exports = router;